import { describe, expect, it, vi } from "vitest";
import { CoinGeckoError, createCoinGeckoClient, unescapeHtml } from "../src/coingecko/index";

// Shape taken from a live Analyst response on 2026-12-07 (values shortened).
const POOLS = {
  data: [
    {
      attributes: {
        address: "GseMAnNDvntR5uFePZ51yZBXzNSn7GdFPkfHwfr6d77J",
        name: "Figure / SOL",
        base_token_price_usd: "0.00001249753851",
        quote_token_price_usd: "61.4468502586688",
        reserve_in_usd: "17329.8685",
        volume_usd: { h24: "0.0" },
      },
      relationships: {
        base_token: { data: { id: "solana_7LSsEoJGhLeZzGvDofTdNg7M3JttxQqGWNLo6vWMpump" } },
        quote_token: { data: { id: "solana_So11111111111111111111111111111111111111112" } },
        dex: { data: { id: "pumpswap" } },
      },
    },
    {
      attributes: {
        address: "6nMYvh2KLBYm4bDWxLx3k8JjGmVWjgHjAsZPfYwmumNd",
        name: "Figure / USDC",
        base_token_price_usd: "0.0000125",
        quote_token_price_usd: "1.0",
        reserve_in_usd: "100",
        volume_usd: { h24: "1" },
      },
      relationships: {
        base_token: { data: { id: "solana_7LSsEoJGhLeZzGvDofTdNg7M3JttxQqGWNLo6vWMpump" } },
        quote_token: { data: { id: "solana_EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v" } },
        dex: { data: { id: "raydium-clmm" } },
      },
    },
  ],
};

const KEY = "CG-secret-test-key";
const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

describe("CoinGecko client", () => {
  it("parses token pools, labels them coingecko/approx, maps dex ids", async () => {
    const f = vi.fn(async () => ok(POOLS));
    const cg = createCoinGeckoClient({ apiKey: KEY, baseUrl: "https://pro-api.coingecko.com/api/v3", fetch: f as unknown as typeof fetch });
    const pools = await cg.tokenPools("7LSsEoJGhLeZzGvDofTdNg7M3JttxQqGWNLo6vWMpump");
    expect(pools).toHaveLength(2);
    expect(pools[0]!.dex).toBe("pumpswap");
    expect(pools[1]!.dex).toBe("raydium-clmm");
    expect(pools[0]!.quoteMint).toBe("So11111111111111111111111111111111111111112");
    for (const v of [pools[0]!.reserveUsd, pools[0]!.priceUsd, pools[0]!.volume24hUsd]) {
      expect(v.source).toBe("coingecko");
      expect(v.exactness).toBe("approx");
    }
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).not.toContain(KEY);
    expect((init.headers as Record<string, string>)["x-cg-pro-api-key"]).toBe(KEY);
  });

  it("caches within the TTL", async () => {
    const f = vi.fn(async () => ok(POOLS));
    const cg = createCoinGeckoClient({ apiKey: KEY, baseUrl: "https://x", fetch: f as unknown as typeof fetch });
    await cg.tokenPools("m");
    await cg.tokenPools("m");
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("429 throws CoinGeckoError without the key in the message (Review Focus 2)", async () => {
    const f = vi.fn(async () => new Response("rate limited", { status: 429 }));
    const cg = createCoinGeckoClient({ apiKey: KEY, baseUrl: "https://x", fetch: f as unknown as typeof fetch });
    const err = await cg.tokenPriceUsd("So11111111111111111111111111111111111111112").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(CoinGeckoError);
    expect((err as CoinGeckoError).status).toBe(429);
    expect((err as Error).message).not.toContain(KEY);
  });

  it("a missing price throws instead of returning a placeholder", async () => {
    const f = vi.fn(async () => ok({ data: { attributes: { token_prices: { X: null } } } }));
    const cg = createCoinGeckoClient({ apiKey: KEY, baseUrl: "https://x", fetch: f as unknown as typeof fetch });
    await expect(cg.tokenPriceUsd("X")).rejects.toBeInstanceOf(CoinGeckoError);
  });

  it("ohlcv parses candles oldest first and drops malformed rows", async () => {
    const body = { data: { attributes: { ohlcv_list: [[200, 2, 3, 1, 2.5, 10], [100, 1, 2, 0.5, 2, 5], [150, 1, null, 1, 1, 1]] } } };
    const f = vi.fn(async () => ok(body));
    const cg = createCoinGeckoClient({ apiKey: KEY, baseUrl: "https://x", fetch: f as unknown as typeof fetch });
    const s = await cg.ohlcv("P", "minute", 1, 3);
    expect(s.candles.map((c) => c.t)).toEqual([100, 200]);
    expect(s.candles[1]).toEqual({ t: 200, o: 2, h: 3, l: 1, c: 2.5, v: 10 });
    expect(s.source).toBe("coingecko");
    const [url] = f.mock.calls[0] as unknown as [string];
    expect(url).toContain("/onchain/networks/solana/pools/P/ohlcv/minute?aggregate=1&limit=3&currency=usd&token=base");
  });

  it("unescapes HTML entities in names and symbols", () => {
    expect(unescapeHtml("A&amp;M")).toBe("A&M");
    expect(unescapeHtml("&quot;X&quot; &lt;3 &#39;y&#39; &#65;")).toBe(`"X" <3 'y' A`);
  });
});
