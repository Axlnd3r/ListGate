// Live sets of PumpSwap pools, each re-read on-chain (batched, one slot per pool) and priced.
//  - board:    active long-tail pools ($3k–$300k liquidity, real volume), cheapest to fake first;
//  - universe: the newest PumpSwap pools (every new coin as an asset), for the 3D sphere.
import "server-only";
import { D, type Decimal, type Sourced } from "@tenmon/core";
import type { CgPool, CoinGeckoClient } from "@tenmon/data/coingecko";
import { decodePool, fetchManyPumpSwapAccounts, parsePumpSwapPool } from "@tenmon/data/pumpswap";
import { coinIsQuote } from "./coin";
import { deps } from "./env";
import { evaluate, maxSafeSize } from "./snapshot";

export type V = "PASS" | "WARN" | "FAIL";

export interface BoardRow {
  address: string;
  name: string;
  symbol: string;
  image: string | null;
  createdAt: string | null;
  slot: number;
  volume24hUsd: Decimal;
  quoteDepthUsd: Decimal; // quote side of the pool, in USD (what percolator's $1,000 floor measures)
  cost10Keeper: Decimal;
  cost10Spot: Decimal;
  maxSafeKeeper: Decimal;
  verdict1k: V;
  priceUsd: Decimal; // spot from on-chain reserves × quote USD
  change24hPct: number | null; // CoinGecko
}

export interface Board {
  rows: BoardRow[];
  at: string;
  slot: number;
  scanned: number;
  belowFloor: number;
  quoteUsd: Decimal;
}

async function price(
  cands: CgPool[],
  cg: CoinGeckoClient,
  opts: { minDepthUsd: number },
): Promise<{ rows: BoardRow[]; below: number; slot: number }> {
  const { conn, now } = deps();
  const accs = await fetchManyPumpSwapAccounts(conn, cands.map((c) => c.address), now);
  const quoteCache = new Map<string, Promise<Sourced<Decimal>>>();
  const quoteUsd = (m: string) => {
    if (!quoteCache.has(m)) quoteCache.set(m, cg.tokenPriceUsd(m));
    return quoteCache.get(m)!;
  };
  let below = 0;
  const rows = (
    await Promise.all(
      cands.map(async (c): Promise<BoardRow | null> => {
        const acc = accs.get(c.address);
        if (!acc) return null;
        try {
          const dp = decodePool(acc.pool.data);
          const pool = parsePumpSwapPool(c.address, acc, await quoteUsd(dp.quoteMint));
          const reversed = coinIsQuote(dp.baseMint, dp.quoteMint);
          const quoteDepthUsd = pool.quoteReserve.value.times(pool.quoteUsd.value);
          if (quoteDepthUsd.lt(opts.minDepthUsd)) {
            below++;
            return null;
          }
          const size = new D(1000);
          const per = [500, 1000, 2500].map((m) => evaluate(pool, "KEEPER_MEDIAN", m, size).v);
          const verdict1k: V = per.some((v) => v.verdict === "FAIL") ? "FAIL" : per.some((v) => v.verdict === "WARN") ? "WARN" : "PASS";
          return {
            address: c.address,
            name: c.name,
            symbol: c.baseSymbol ?? c.name.split(" / ")[0] ?? "?",
            image: c.imageUrl ?? null,
            createdAt: c.createdAt ?? null,
            slot: pool.slot,
            volume24hUsd: c.volume24hUsd.value,
            quoteDepthUsd,
            cost10Keeper: evaluate(pool, "KEEPER_MEDIAN", 1000, size).range.headline.costUsd!,
            cost10Spot: evaluate(pool, "SPOT_AT_READ", 1000, size).range.headline.costUsd!,
            maxSafeKeeper: maxSafeSize(pool, "KEEPER_MEDIAN", [500, 1000, 2500]),
            verdict1k,
            priceUsd: reversed
              ? pool.baseReserve.value.div(pool.quoteReserve.value).times((await quoteUsd(dp.baseMint)).value)
              : pool.quoteReserve.value.div(pool.baseReserve.value).times(pool.quoteUsd.value),
            change24hPct: c.change24hPct ?? null,
          };
        } catch {
          return null; // a pool that fails to read or price is left out, never shown with made-up numbers
        }
      }),
    )
  ).filter((r): r is BoardRow => r !== null);
  return { rows, below, slot: Math.max(0, ...rows.map((r) => r.slot)) };
}

function dedupe(pages: CgPool[][], max: number): CgPool[] {
  const seen = new Set<string>();
  return pages.flat().filter((p) => !seen.has(p.address) && seen.add(p.address)).slice(0, max);
}

function cached<T>(ttlMs: number, build: () => Promise<T>): () => Promise<T> {
  let cache: { t: number; v: T } | null = null;
  let inflight: Promise<T> | null = null;
  return async () => {
    const t = Date.now();
    if (cache && t - cache.t < ttlMs) return cache.v;
    inflight ??= build().finally(() => {
      inflight = null;
    });
    const v = await inflight;
    cache = { t, v };
    return v;
  };
}

async function solUsd(cg: CoinGeckoClient): Promise<Decimal> {
  return (await cg.tokenPriceUsd("So11111111111111111111111111111111111111112").catch(() => null))?.value ?? new D(0);
}

/** Active long-tail pools. The top-volume list alone is mostly wash-traded pools that are empty on-chain. */
export const getBoard = cached(60_000, async (): Promise<Board> => {
  const { cg, now } = deps();
  const base = { networks: "solana", dexes: "pumpswap", reserve_in_usd_min: "3000", reserve_in_usd_max: "300000", h24_volume_usd_min: "5000" };
  const pages = await Promise.all(
    [
      { ...base, sort: "h24_volume_usd_desc", page: "1" },
      { ...base, sort: "h24_tx_count_desc", page: "1" },
    ].map((q) => cg.megafilter(q).catch(() => [] as CgPool[])),
  );
  const cands = dedupe(pages, 24);
  const { rows, below, slot } = await price(cands, cg, { minDepthUsd: 1000 });
  rows.sort((a, b) => a.cost10Keeper.cmp(b.cost10Keeper));
  return { rows, at: now().toISOString(), slot, scanned: cands.length, belowFloor: below, quoteUsd: await solUsd(cg) };
});

/** The newest PumpSwap pools with some liquidity: every new coin, priced as an asset. */
export const getUniverse = cached(120_000, async (): Promise<Board> => {
  const { cg, now } = deps();
  const q = { networks: "solana", dexes: "pumpswap", reserve_in_usd_min: "2000", sort: "pool_created_at_desc" };
  const pages = await Promise.all([1, 2, 3, 4, 5, 6, 7].map((page) => cg.megafilter({ ...q, page: String(page) }).catch(() => [] as CgPool[])));
  const cands = dedupe(pages, 140);
  const { rows, below, slot } = await price(cands, cg, { minDepthUsd: 200 });
  return { rows, at: now().toISOString(), slot, scanned: cands.length, belowFloor: below, quoteUsd: await solUsd(cg) };
});
