// CoinGecko on-chain client (PLAN Task 4). Routes, header and the PumpSwap dex id come from
// docs/research/verify/V-02-luna.md (CoinGecko docs read 2026-12-04) and were checked live by
// Claude on 2026-12-07 with the Analyst key: /onchain/networks/solana/tokens/{mint}/pools,
// /onchain/networks/solana/pools/{address}, /onchain/simple/networks/solana/token_price/{mints}.
import { D, type Decimal, type Dex, type Sourced } from "@tenmon/core";

export const COINGECKO_ATTRIBUTION = {
  text: "Data provided by CoinGecko",
  url: "https://www.coingecko.com/en/api",
} as const;

const DEX_MAP: Record<string, Dex> = {
  pumpswap: "pumpswap",
  "raydium-clmm": "raydium-clmm",
  "orca": "orca-whirlpool",
  "meteora-dlmm": "meteora-dlmm",
};

export interface CgPool {
  address: string;
  dex: Dex | null;
  dexId: string;
  name: string;
  baseMint: string;
  quoteMint: string;
  reserveUsd: Sourced<Decimal>;
  volume24hUsd: Sourced<Decimal>;
  priceUsd: Sourced<Decimal>; // base token price in USD
  quotePriceUsd: Sourced<Decimal>;
  endpoint: string;
  baseSymbol?: string;
  imageUrl?: string | null;
  createdAt?: string | null;
  change24hPct?: number | null; // CoinGecko price_change_percentage.h24
  trades15m?: number | null; // CoinGecko transactions.m15 buys + sells (null when absent)
  trades1h?: number | null; // CoinGecko transactions.h1 buys + sells (null when absent)
}

/** buys + sells from CoinGecko's `transactions.<window>`; null when the field is missing or not a number. */
function tradeCount(a: Record<string, unknown>, window: "m15" | "h1"): number | null {
  const t = (a.transactions as Record<string, { buys?: unknown; sells?: unknown } | undefined> | undefined)?.[window];
  const n = Number(t?.buys) + Number(t?.sells);
  return t && Number.isFinite(n) ? n : null;
}

// Raw execution fields used by the measurement. Default token orientation is base.
export type CgTrade = { block_timestamp: string; block_number: number } & (
  | { kind: "buy"; price_to_in_usd: string }
  | { kind: "sell"; price_from_in_usd: string }
);

export interface CoinGeckoClient {
  poolTrades?(pool: string): Promise<Sourced<CgTrade[]>>;
  tokenPools(mint: string): Promise<CgPool[]>;
  pool(address: string): Promise<CgPool>;
  tokenPriceUsd(mint: string): Promise<Sourced<Decimal>>;
  /** Top pools of one DEX (e.g. "pumpswap"), sorted by 24 h volume; base token symbol and image included. */
  dexPools(dexId: string, page?: number): Promise<CgPool[]>;
  /** Analyst-only pool screener (/onchain/pools/megafilter). Params are passed through as query. */
  megafilter(params: Record<string, string>): Promise<CgPool[]>;
  /** Pool candles in USD for the pool's base token, oldest first. Checked live 2026-12-07: second/minute/hour/day. */
  ohlcv(pool: string, timeframe: "second" | "minute" | "hour" | "day", aggregate: number, limit: number, beforeTs?: number): Promise<OhlcvSeries>;
  /** Token info: CoinGecko coin id, holders, authorities, honeypot flag, GeckoTerminal score (checked live 2026-12-10). */
  tokenInfo(mint: string): Promise<CgTokenInfo>;
  /** Up to 30 tokens in one call: coin id and total liquidity across their pools (checked live 2026-12-10). */
  tokensMulti(mints: string[]): Promise<CgToken[]>;
  /** Pool search on Solana (20 pools per page); returns the distinct tokens of the pools found. */
  searchTokens(query: string, page?: number): Promise<CgSearch>;
}

export type TriState = "yes" | "no" | "unknown";

export interface CgTokenInfo {
  mint: string;
  symbol: string;
  name: string;
  coingeckoCoinId: string | null;
  gtScore: number | null;
  holdersCount: number | null;
  top10Pct: Decimal | null;
  devHoldingPct: Decimal | null;
  mintAuthority: TriState;
  freezeAuthority: TriState;
  isHoneypot: TriState;
  categories: string[];
  at: string;
  endpoint: string;
}

export interface CgToken {
  mint: string;
  symbol: string;
  name: string;
  coingeckoCoinId: string | null;
  totalReserveUsd: Decimal | null;
  at: string;
  endpoint: string;
}

export interface CgSearch {
  tokens: { mint: string; symbol: string; name: string; coingeckoCoinId: string | null }[];
  pools: number;
  at: string;
  endpoint: string;
}

const tri = (v: unknown): TriState => (v === "yes" || v === true ? "yes" : v === "no" || v === false ? "no" : "unknown");
function dec(v: unknown): Decimal | null {
  if (v === null || v === undefined || v === "") return null;
  try {
    const d = new D(String(v));
    return d.isFinite() ? d : null;
  } catch {
    return null;
  }
}

export interface Candle {
  t: number; // unix seconds, candle open
  o: number;
  h: number;
  l: number;
  c: number;
  v: number; // volume in USD
}

export interface OhlcvSeries {
  candles: Candle[];
  source: "coingecko";
  at: string;
  endpoint: string;
  exactness: "approx";
}

export class CoinGeckoError extends Error {
  status: number;
  endpoint: string;
  constructor(status: number, endpoint: string, message: string) {
    super(message);
    this.name = "CoinGeckoError";
    this.status = status;
    this.endpoint = endpoint;
  }
}

interface RawPool {
  attributes: Record<string, unknown> & {
    address: string;
    name: string;
    base_token_price_usd: string | null;
    quote_token_price_usd: string | null;
    reserve_in_usd: string | null;
    volume_usd?: { h24?: string | null };
  };
  relationships: {
    base_token: { data: { id: string } };
    quote_token: { data: { id: string } };
    dex: { data: { id: string } };
  };
}

const stripNet = (id: string) => id.replace(/^solana_/, "");

/** CoinGecko returns some names and symbols HTML-escaped (e.g. "A&amp;M"); show them as text. */
export function unescapeHtml(x: string): string {
  return x
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCharCode(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function num(x: string | null | undefined, endpoint: string, field: string): Decimal {
  if (x === null || x === undefined || x === "") {
    throw new CoinGeckoError(200, endpoint, `CoinGecko returned no ${field}.`);
  }
  return new D(x);
}

export function createCoinGeckoClient(opts: {
  apiKey: string;
  baseUrl: string;
  /** "pro" (paid plans, pro-api host) or "demo" (free Demo key, api.coingecko.com). https://docs.coingecko.com/reference/authentication */
  plan?: "pro" | "demo";
  fetch?: typeof fetch;
  now?: () => Date;
  ttlMs?: number;
}): CoinGeckoClient & Required<Pick<CoinGeckoClient, "poolTrades">> {
  const f = opts.fetch ?? fetch;
  const now = opts.now ?? (() => new Date());
  const ttl = opts.ttlMs ?? 60_000;
  const base = opts.baseUrl.replace(/\/+$/, "");
  const cache = new Map<string, { t: number; at: string; body: unknown }>();
  const keyHeader = opts.plan === "demo" ? "x-cg-demo-api-key" : "x-cg-pro-api-key";

  async function get(path: string): Promise<{ body: unknown; at: string; endpoint: string }> {
    const endpoint = `/onchain${path}`;
    const hit = cache.get(endpoint);
    const t = now().getTime();
    if (hit && t - hit.t < ttl) return { body: hit.body, at: hit.at, endpoint };
    // No key (and the real fetch): fail every call with a plain reason, so pages show it instead of crashing.
    // An injected fetch (tests, recorded fixtures) needs no key.
    if (!opts.apiKey && !opts.fetch) throw new CoinGeckoError(0, endpoint, "CoinGecko API key not set (COINGECKO_API_KEY).");
    let res: Response;
    try {
      res = await f(`${base}${endpoint}`, {
        headers: { accept: "application/json", [keyHeader]: opts.apiKey },
      });
    } catch (e) {
      throw new CoinGeckoError(0, endpoint, `CoinGecko request failed: ${(e as Error).name}`);
    }
    if (!res.ok) {
      // Some endpoints and parameters are paid-only (error 10005 "Plan Restricted", https://docs.coingecko.com/docs/errors-and-rate-limits).
      const plan = opts.plan === "demo" && res.status >= 400 && res.status < 500 && res.status !== 429 ? " (a Demo key may not cover this endpoint; it needs a paid plan such as Analyst)" : "";
      throw new CoinGeckoError(res.status, endpoint, `CoinGecko returned HTTP ${res.status} for ${endpoint}${plan}`);
    }
    const body = (await res.json()) as unknown;
    const at = now().toISOString();
    cache.set(endpoint, { t, at, body });
    return { body, at, endpoint };
  }

  function toPool(p: RawPool, at: string, endpoint: string): CgPool {
    const a = p.attributes;
    const s = (v: Decimal): Sourced<Decimal> => ({ value: v, source: "coingecko", at, exactness: "approx" });
    const dexId = p.relationships.dex.data.id;
    return {
      address: a.address,
      dex: DEX_MAP[dexId] ?? null,
      dexId,
      name: unescapeHtml(a.name),
      baseMint: stripNet(p.relationships.base_token.data.id),
      quoteMint: stripNet(p.relationships.quote_token.data.id),
      reserveUsd: s(num(a.reserve_in_usd ?? "0", endpoint, "reserve_in_usd")),
      volume24hUsd: s(num(a.volume_usd?.h24 ?? "0", endpoint, "volume_usd.h24")),
      priceUsd: s(num(a.base_token_price_usd, endpoint, "base_token_price_usd")),
      quotePriceUsd: s(num(a.quote_token_price_usd, endpoint, "quote_token_price_usd")),
      endpoint,
      createdAt: typeof a.pool_created_at === "string" ? a.pool_created_at : null,
      change24hPct: (() => {
        const pc = a.price_change_percentage as { h24?: string | null } | undefined;
        const v = pc?.h24 == null ? NaN : Number(pc.h24);
        return Number.isFinite(v) ? v : null;
      })(),
      trades15m: tradeCount(a, "m15"),
      trades1h: tradeCount(a, "h1"),
    };
  }

  function withTokens({ body, at, endpoint }: { body: unknown; at: string; endpoint: string }): CgPool[] {
    const b = body as { data?: RawPool[]; included?: { id: string; attributes: { symbol?: string; image_url?: string | null } }[] };
    const tokens = new Map((b.included ?? []).map((t) => [t.id, t.attributes]));
    return (b.data ?? []).map((p) => {
      const out = toPool(p, at, endpoint);
      const t = tokens.get(p.relationships.base_token.data.id);
      if (t?.symbol) out.baseSymbol = unescapeHtml(t.symbol);
      out.imageUrl = t?.image_url && !t.image_url.includes("missing") ? t.image_url : null;
      return out;
    });
  }

  return {
    // https://docs.coingecko.com/reference/pool-trades-contract-address
    // One default page: up to 300 trades in 24 hours, base orientation.
    async poolTrades(pool) {
      const { body, at, endpoint } = await get(`/networks/solana/pools/${encodeURIComponent(pool)}/trades`);
      const rows = (body as { data?: unknown } | null)?.data;
      if (!Array.isArray(rows)) throw new CoinGeckoError(200, endpoint, "Missing trades array.");
      const value = rows.map((row): CgTrade => {
        const a = row?.attributes;
        const price = a?.kind === "buy" ? a.price_to_in_usd : a?.price_from_in_usd;
        if (!a || !["buy", "sell"].includes(a.kind) || typeof price !== "string" || !dec(price)?.gt(0)
          || !Number.isSafeInteger(a.block_number) || typeof a.block_timestamp !== "string"
          || !Number.isFinite(Date.parse(a.block_timestamp))) {
          throw new CoinGeckoError(200, endpoint, "Invalid trade in pool response.");
        }
        const block = { block_timestamp: a.block_timestamp, block_number: a.block_number };
        return a.kind === "buy" ? { ...block, kind: "buy", price_to_in_usd: price }
          : { ...block, kind: "sell", price_from_in_usd: price };
      });
      return { value, at, source: "coingecko", exactness: "approx", note: endpoint };
    },
    async tokenPools(mint) {
      const { body, at, endpoint } = await get(`/networks/solana/tokens/${encodeURIComponent(mint)}/pools?include=dex`);
      const data = (body as { data?: RawPool[] }).data ?? [];
      return data.map((p) => toPool(p, at, endpoint));
    },
    async pool(address) {
      const { body, at, endpoint } = await get(`/networks/solana/pools/${encodeURIComponent(address)}`);
      const p = (body as { data?: RawPool }).data;
      if (!p) throw new CoinGeckoError(404, endpoint, `CoinGecko has no pool ${address}.`);
      return toPool(p, at, endpoint);
    },
    async ohlcv(pool, timeframe, aggregate, limit, beforeTs) {
      const before = beforeTs && Number.isInteger(beforeTs) ? `&before_timestamp=${beforeTs}` : "";
      const q = `aggregate=${aggregate}&limit=${Math.min(1000, Math.max(1, limit))}&currency=usd&token=base${before}`;
      const { body, at, endpoint } = await get(`/networks/solana/pools/${encodeURIComponent(pool)}/ohlcv/${timeframe}?${q}`);
      const list = (body as { data?: { attributes?: { ohlcv_list?: number[][] } } }).data?.attributes?.ohlcv_list ?? [];
      const candles = list
        .filter((r) => r.length >= 6 && r.every((x) => Number.isFinite(x)))
        .map((r) => ({ t: r[0]!, o: r[1]!, h: r[2]!, l: r[3]!, c: r[4]!, v: r[5]! }))
        .sort((a, b) => a.t - b.t);
      return { candles, source: "coingecko", at, endpoint, exactness: "approx" };
    },
    async megafilter(params) {
      const q = new URLSearchParams({ ...params, include: "base_token" }).toString();
      return withTokens(await get(`/pools/megafilter?${q}`));
    },
    async tokenInfo(mint) {
      const { body, at, endpoint } = await get(`/networks/solana/tokens/${encodeURIComponent(mint)}/info`);
      const a = (body as { data?: { attributes?: Record<string, unknown> } }).data?.attributes;
      if (!a) throw new CoinGeckoError(404, endpoint, `CoinGecko has no token info for ${mint}.`);
      const holders = a.holders as { count?: unknown; distribution_percentage?: { top_10?: unknown } } | null | undefined;
      const count = Number(holders?.count);
      const score = Number(a.gt_score);
      return {
        mint,
        symbol: unescapeHtml(String(a.symbol ?? "")),
        name: unescapeHtml(String(a.name ?? "")),
        coingeckoCoinId: typeof a.coingecko_coin_id === "string" && a.coingecko_coin_id ? a.coingecko_coin_id : null,
        gtScore: a.gt_score === null || a.gt_score === undefined || !Number.isFinite(score) ? null : score,
        holdersCount: holders?.count === null || holders?.count === undefined || !Number.isFinite(count) ? null : count,
        top10Pct: dec(holders?.distribution_percentage?.top_10),
        devHoldingPct: dec(a.developer_holding_percentage),
        mintAuthority: tri(a.mint_authority),
        freezeAuthority: tri(a.freeze_authority),
        isHoneypot: tri(a.is_honeypot),
        categories: Array.isArray(a.categories) ? a.categories.filter((c): c is string => typeof c === "string") : [],
        at,
        endpoint,
      };
    },
    async tokensMulti(mints) {
      const list = [...new Set(mints)].slice(0, 30);
      if (list.length === 0) return [];
      const { body, at, endpoint } = await get(`/networks/solana/tokens/multi/${list.map(encodeURIComponent).join(",")}`);
      const data = (body as { data?: { attributes?: Record<string, unknown> }[] }).data ?? [];
      return data.flatMap((t) => {
        const a = t.attributes;
        if (!a || typeof a.address !== "string") return [];
        return [
          {
            mint: a.address,
            symbol: unescapeHtml(String(a.symbol ?? "")),
            name: unescapeHtml(String(a.name ?? "")),
            coingeckoCoinId: typeof a.coingecko_coin_id === "string" && a.coingecko_coin_id ? a.coingecko_coin_id : null,
            totalReserveUsd: dec(a.total_reserve_in_usd),
            at,
            endpoint,
          },
        ];
      });
    },
    async searchTokens(query, page = 1) {
      const q = new URLSearchParams({ query, network: "solana", include: "base_token,quote_token", page: String(page) }).toString();
      const { body, at, endpoint } = await get(`/search/pools?${q}`);
      const b = body as { data?: unknown[]; included?: { type?: string; attributes?: Record<string, unknown> }[] };
      const tokens = (b.included ?? []).flatMap((t) => {
        const a = t.attributes;
        if (!a || typeof a.address !== "string" || (t.type && t.type !== "token")) return [];
        return [
          {
            mint: a.address,
            symbol: unescapeHtml(String(a.symbol ?? "")),
            name: unescapeHtml(String(a.name ?? "")),
            coingeckoCoinId: typeof a.coingecko_coin_id === "string" && a.coingecko_coin_id ? a.coingecko_coin_id : null,
          },
        ];
      });
      return { tokens, pools: (b.data ?? []).length, at, endpoint };
    },
    async dexPools(dexId, page = 1) {
      return withTokens(
        await get(`/networks/solana/dexes/${encodeURIComponent(dexId)}/pools?sort=h24_volume_usd_desc&include=base_token&page=${page}`),
      );
    },
    async tokenPriceUsd(mint) {
      const { body, at, endpoint } = await get(`/simple/networks/solana/token_price/${encodeURIComponent(mint)}`);
      const prices = (body as { data?: { attributes?: { token_prices?: Record<string, string | null> } } }).data
        ?.attributes?.token_prices;
      const v = prices?.[mint];
      if (v === null || v === undefined) {
        throw new CoinGeckoError(200, endpoint, `CoinGecko has no USD price for ${mint}.`);
      }
      return { value: new D(v), source: "coingecko", at, exactness: "approx", note: endpoint };
    },
  };
}
