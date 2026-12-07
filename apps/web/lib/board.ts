// The live board: the busiest PumpSwap pools on mainnet, each re-read at one slot and priced.
import "server-only";
import { D, type Decimal } from "@tenmon/core";
import type { CgPool } from "@tenmon/data/coingecko";
import { fetchPumpSwapAccounts, parsePumpSwapPool, decodePool } from "@tenmon/data/pumpswap";
import { deps } from "./env";
import { evaluate, maxSafeSize } from "./snapshot";

export interface BoardRow {
  address: string;
  name: string;
  symbol: string;
  image: string | null;
  slot: number;
  volume24hUsd: Decimal;
  quoteDepthUsd: Decimal; // quote side of the pool, in USD (what percolator's $1,000 floor measures)
  cost10Keeper: Decimal;
  cost10Spot: Decimal;
  maxSafeKeeper: Decimal;
  verdict1k: "PASS" | "WARN" | "FAIL";
}

export interface Board {
  rows: BoardRow[];
  at: string;
  slot: number;
  scanned: number;
  belowFloor: number;
  quoteUsd: Decimal;
}

const TTL_MS = 60_000;
let cache: { t: number; board: Board } | null = null;
let inflight: Promise<Board> | null = null;

async function build(): Promise<Board> {
  const { cg, conn, now } = deps();
  // CoinGecko's Analyst megafilter: PumpSwap pools with real trading and $3k–$300k of liquidity,
  // the range where perps and prediction markets list long-tail tokens. The top-volume list alone
  // is dominated by wash-traded pools that are empty on-chain, so liquidity is re-checked on-chain below.
  const base = { networks: "solana", dexes: "pumpswap", reserve_in_usd_min: "3000", reserve_in_usd_max: "300000", h24_volume_usd_min: "5000" };
  const pages = await Promise.all(
    [
      { ...base, sort: "h24_volume_usd_desc", page: "1" },
      { ...base, sort: "h24_tx_count_desc", page: "1" },
    ].map((q) => cg.megafilter(q).catch(() => [] as CgPool[])),
  );
  const seen = new Set<string>();
  const candidates = pages
    .flat()
    .filter((p) => !seen.has(p.address) && seen.add(p.address))
    .slice(0, 24);

  const quoteCache = new Map<string, Promise<import("@tenmon/core").Sourced<Decimal>>>();
  const quoteUsd = (m: string) => {
    if (!quoteCache.has(m)) quoteCache.set(m, cg.tokenPriceUsd(m));
    return quoteCache.get(m)!;
  };

  let drained = 0;
  const rows = (
    await Promise.all(
      candidates.map(async (c): Promise<BoardRow | null> => {
        try {
          const acc = await fetchPumpSwapAccounts(conn, c.address, now);
          const pool = parsePumpSwapPool(c.address, acc, await quoteUsd(decodePool(acc.pool.data).quoteMint));
          const quoteDepthUsd = pool.quoteReserve.value.times(pool.quoteUsd.value);
          // On-chain check: below percolator's $1,000 quote-depth floor the pool is not a listing candidate.
          if (quoteDepthUsd.lt(1000)) {
            drained++;
            return null;
          }
          const size = new D(1000);
          const keeper10 = evaluate(pool, "KEEPER_MEDIAN", 1000, size);
          const spot10 = evaluate(pool, "SPOT_AT_READ", 1000, size);
          const worst = [500, 1000, 2500].map((m) => evaluate(pool, "KEEPER_MEDIAN", m, size).v);
          const verdict1k = worst.some((v) => v.verdict === "FAIL") ? "FAIL" : worst.some((v) => v.verdict === "WARN") ? "WARN" : "PASS";
          return {
            address: c.address,
            name: c.name,
            symbol: c.baseSymbol ?? c.name.split(" / ")[0] ?? "?",
            image: c.imageUrl ?? null,
            slot: pool.slot,
            volume24hUsd: c.volume24hUsd.value,
            quoteDepthUsd,
            cost10Keeper: keeper10.range.headline.costUsd!,
            cost10Spot: spot10.range.headline.costUsd!,
            maxSafeKeeper: maxSafeSize(pool, "KEEPER_MEDIAN", [500, 1000, 2500]),
            verdict1k,
          };
        } catch {
          return null; // a pool that fails to read is left out, never shown with made-up numbers
        }
      }),
    )
  ).filter((r): r is BoardRow => r !== null);

  rows.sort((a, b) => a.cost10Keeper.cmp(b.cost10Keeper));
  const sol = await quoteUsd("So11111111111111111111111111111111111111112").catch(() => null);
  return {
    rows,
    at: now().toISOString(),
    slot: Math.max(0, ...rows.map((r) => r.slot)),
    scanned: candidates.length,
    belowFloor: drained,
    quoteUsd: sol?.value ?? new D(0),
  };
}

export async function getBoard(): Promise<Board> {
  const t = Date.now();
  if (cache && t - cache.t < TTL_MS) return cache.board;
  inflight ??= build().finally(() => {
    inflight = null;
  });
  const board = await inflight;
  cache = { t, board };
  return board;
}
