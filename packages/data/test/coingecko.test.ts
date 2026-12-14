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

  it("reads trade counts (buys + sells) for 15 minutes and 1 hour; null when absent", async () => {
    const withTx = {
      data: {
        ...POOLS.data[0]!,
        attributes: {
          ...POOLS.data[0]!.attributes,
          // Shape from a live Analyst response on 2026-12-08 (MOGMAS / SOL, values as read).
          transactions: { m15: { buys: 30, sells: 16, buyers: 20, sellers: 9 }, h1: { buys: 610, sells: 387, buyers: 300, sellers: 120 } },
        },
      },
    };
    const f = vi.fn(async () => ok(withTx));
    const cg = createCoinGeckoClient({ apiKey: KEY, baseUrl: "https://x", fetch: f as unknown as typeof fetch });
    const p = await cg.pool("GseMAnNDvntR5uFePZ51yZBXzNSn7GdFPkfHwfr6d77J");
    expect(p.trades15m).toBe(46);
    expect(p.trades1h).toBe(997);
    const bare = await createCoinGeckoClient({ apiKey: KEY, baseUrl: "https://y", fetch: (async () => ok({ data: POOLS.data[0] })) as unknown as typeof fetch }).pool("x");
    expect(bare.trades15m).toBeNull();
    expect(bare.trades1h).toBeNull();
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

// Shapes from live Analyst responses on 2026-12-10 (STRN, NVDAx, the BONK search), values shortened.
describe("CoinGecko client: real-token facts", () => {
  const client = (body: unknown) => {
    const f = vi.fn(async () => ok(body));
    return { f, cg: createCoinGeckoClient({ apiKey: KEY, baseUrl: "https://x", fetch: f as unknown as typeof fetch }) };
  };

  it("tokenInfo parses strings, tri-states and nulls without inventing values", async () => {
    const { cg, f } = client({
      data: {
        attributes: {
          symbol: "STRN",
          name: "A&amp;B",
          coingecko_coin_id: null,
          gt_score: 59.74,
          holders: { count: 1956, distribution_percentage: { top_10: "75.7623", "21_40": null } },
          developer_holding_percentage: "78.55",
          mint_authority: "no",
          freeze_authority: "yes",
          is_honeypot: "unknown",
          categories: ["Meme", 7],
        },
      },
    });
    const t = await cg.tokenInfo("BbDNAy6X1B9XpSaSt6NG5HiUvbaKjkWEZLPRn5ZdcgXG");
    expect(t.name).toBe("A&B");
    expect(t.coingeckoCoinId).toBeNull();
    expect(t.holdersCount).toBe(1956);
    expect(t.top10Pct?.toFixed()).toBe("75.7623");
    expect(t.devHoldingPct?.toFixed()).toBe("78.55");
    expect([t.mintAuthority, t.freezeAuthority, t.isHoneypot]).toEqual(["no", "yes", "unknown"]);
    expect(t.categories).toEqual(["Meme"]);
    expect((f.mock.calls[0] as unknown as [string])[0]).toContain("/onchain/networks/solana/tokens/BbDNAy6X1B9XpSaSt6NG5HiUvbaKjkWEZLPRn5ZdcgXG/info");

    const empty = client({ data: { attributes: { symbol: "X", name: "X", holders: null, gt_score: null } } });
    const e = await empty.cg.tokenInfo("m");
    expect([e.holdersCount, e.top10Pct, e.devHoldingPct, e.gtScore]).toEqual([null, null, null, null]);
    expect(e.mintAuthority).toBe("unknown");
  });

  it("tokensMulti keeps long decimal reserves exactly and caps at 30 mints", async () => {
    const { cg, f } = client({
      data: [{ attributes: { address: "m1", symbol: "Bonk", name: "Bonk", coingecko_coin_id: "bonk", total_reserve_in_usd: "1311912.84116267868202381304344557468185675620864833" } }],
    });
    const list = await cg.tokensMulti(Array.from({ length: 40 }, (_, i) => `m${i}`));
    expect(list[0]!.totalReserveUsd?.toFixed()).toBe("1311912.84116267868202381304344557468185675620864833");
    expect((f.mock.calls[0] as unknown as [string])[0].split("/multi/")[1]!.split(",")).toHaveLength(30);
  });

  it("searchTokens returns the distinct tokens of the pools found and the pool count", async () => {
    const { cg, f } = client({
      data: [{}, {}, {}],
      included: [
        { type: "token", attributes: { address: "DezX", symbol: "Bonk", name: "Bonk", coingecko_coin_id: "bonk" } },
        { type: "token", attributes: { address: "DNm9", symbol: "BONK", name: "bonkcoin", coingecko_coin_id: null } },
        { type: "dex", attributes: { name: "raydium" } },
      ],
    });
    const s = await cg.searchTokens("BONK");
    expect(s.pools).toBe(3);
    expect(s.tokens.map((t) => [t.mint, t.coingeckoCoinId])).toEqual([["DezX", "bonk"], ["DNm9", null]]);
    expect((f.mock.calls[0] as unknown as [string])[0]).toContain("/onchain/search/pools?query=BONK&network=solana");
  });
});

describe("poolTrades", () => {
  const block = { block_timestamp: "2026-12-11T00:00:00Z", block_number: 4 };
  it("keeps the base USD execution field for each direction and caches the read time", async () => {
    const f = vi.fn(async () => ok({ data: ["buy", "sell"].map(kind => ({
      attributes: { ...block, kind, price_to_in_usd: "2", price_from_in_usd: "3" },
    })) }));
    const cg = createCoinGeckoClient({ apiKey: KEY, baseUrl: "https://example.test", fetch: f });
    const result = await cg.poolTrades("P");
    expect(result.value).toEqual([{ ...block, kind: "buy", price_to_in_usd: "2" },
      { ...block, kind: "sell", price_from_in_usd: "3" }]);
    expect(result).toMatchObject({ source: "coingecko", exactness: "approx", note: "/onchain/networks/solana/pools/P/trades" });
    expect((await cg.poolTrades("P")).at).toBe(result.at);
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("rejects a missing price instead of silently omitting the execution", async () => {
    const cg = createCoinGeckoClient({ apiKey: KEY, baseUrl: "https://example.test",
      fetch: async () => ok({ data: [{ attributes: { ...block, kind: "buy" } }] }) });
    await expect(cg.poolTrades("P")).rejects.toBeInstanceOf(CoinGeckoError);
  });

  it("fails every call without a key, and never fetches", async () => {
    const f = vi.spyOn(globalThis, "fetch");
    const cg = createCoinGeckoClient({ apiKey: "", baseUrl: "https://x" });
    await expect(cg.tokenPools("m")).rejects.toThrow("CoinGecko API key not set (COINGECKO_API_KEY).");
    expect(f).not.toHaveBeenCalled();
    f.mockRestore();
  });

  it("sends the Demo header on the Demo plan and names the plan on a refused endpoint", async () => {
    const f = vi.fn(async (_u: string, init?: RequestInit) => {
      expect((init?.headers as Record<string, string>)["x-cg-demo-api-key"]).toBe(KEY);
      expect((init?.headers as Record<string, string>)["x-cg-pro-api-key"]).toBeUndefined();
      return new Response("{}", { status: 401 });
    });
    const cg = createCoinGeckoClient({ apiKey: KEY, baseUrl: "https://api.coingecko.com/api/v3", plan: "demo", fetch: f as unknown as typeof fetch });
    await expect(cg.megafilter({})).rejects.toThrow(/paid plan such as Analyst/);
    expect(f).toHaveBeenCalledOnce();
  });
});
