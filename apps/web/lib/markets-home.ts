// Everything the /markets pages need, in one call (the data contract for the Markets UI, card T-18).
// Coins come from ListGate's live board of the newest PumpSwap pools (mainnet reads); markets, trades and
// resolutions come from Solana devnet (pm-AMM accounts and ListGate's memo registry). No database.
import "server-only";
import type { Board, BoardRow } from "./board";
import { getUniverse } from "./board";
import { marketViews, regateMarket, registry, type MarketView, type RefusalRecord, type Regate } from "./markets";
import { marketStats, totalsOf, type Fill, type MarketStats } from "./markets-stats";
import { kickKeeper } from "./keeper";
import fixtureDetail from "./fixtures/market-detail.json";
import fixtureHome from "./fixtures/markets-home.json";

/**
 * MARKETS_FIXTURE=1 (local development only, never on Vercel): return data recorded from the live API on
 * 7 Dec 2026 instead of reading the chain, so the UI can be built without keys. Responses say `fixture: true`.
 */
const FIXTURE = process.env.MARKETS_FIXTURE === "1" && !process.env.VERCEL;

export interface LiveCoin {
  pool: string;
  symbol: string;
  name: string;
  image: string | null;
  createdAt: string | null; // pool creation (CoinGecko)
  priceUsd: number; // spot from on-chain reserves × quote USD, at `slot` (mainnet)
  change24hPct: number | null; // CoinGecko
  volume24hUsd: number;
  depthUsd: number;
  verdict: "PASS" | "WARN" | "FAIL"; // a $1,000 market under percolator's keeper median
  cost10Usd: number; // cost to push +10% under the keeper median
  maxSafeUsd: number;
  slot: number;
  markets: { pda: string; yesPrice: number | null; secondsLeft: number }[]; // its open ListGate markets
}

export type MarketStatus = "open" | "awaiting" | "resolved";

export interface MarketCard extends MarketView {
  status: MarketStatus;
  image: string | null;
  stats: Omit<MarketStats, "fills"> & { lastFill: Fill | null };
  /** Open markets only: the gate re-run at the pool's liquidity now (mainnet read). null = not checked or failed. */
  regate?: Regate | null;
  regateError?: string;
}

/** New buys are stopped: ListGate flagged the market (memo), or the re-check now fails (same rule in components/markets/format.ts). */
const buysPaused = (m: Pick<MarketCard, "flag" | "regate">) => Boolean(m.flag) || m.regate?.ok === false;

const REGATE_TIMEOUT_MS = 8000;
async function withRegate<T extends MarketCard>(m: T): Promise<T> {
  if (m.status !== "open" || m.flag) return m;
  try {
    const regate = await Promise.race([
      regateMarket(m),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("re-check timed out")), REGATE_TIMEOUT_MS)),
    ]);
    return { ...m, regate };
  } catch (e) {
    return { ...m, regate: null, regateError: `Re-check failed: ${(e as Error).message.replace(/api-key=[^&\s]+/g, "api-key=***").slice(0, 160)}` };
  }
}

export interface MarketDetail extends MarketCard {
  fixture?: true;
  at: string; // ISO time of this read
  fills: Fill[]; // every trade on this market, oldest first (team trades flagged)
  coin: LiveCoin | null; // present while the coin is on the live board
}

export interface MarketsHome {
  fixture?: true; // recorded data (MARKETS_FIXTURE=1), not a live read
  at: string; // ISO time of this read
  boardAt: string | null; // when the coin board was read (mainnet)
  boardSlot: number | null;
  totals: {
    markets: number;
    open: number;
    awaiting: number;
    resolved: number;
    refused: number;
    trades: number; // excluding team test wallets
    traders: number;
    volume: number;
    fees: number;
    teamTrades: number;
    collateral: string; // display unit of volume and fees
    counted: string; // what is counted, in words
    partial?: true; // some markets' trade histories could not be read: the totals are a lower bound
  };
  featured: MarketCard | null;
  coins: LiveCoin[];
  markets: MarketCard[]; // open (most traded first), then awaiting, then resolved (newest first)
  refusals: RefusalRecord[]; // newest first
}

const n = (d: { toNumber(): number }) => d.toNumber();

function coinOf(r: BoardRow, open: MarketCard[]): LiveCoin {
  return {
    pool: r.address,
    symbol: r.symbol,
    name: r.name,
    image: r.image,
    createdAt: r.createdAt,
    priceUsd: n(r.priceUsd),
    change24hPct: r.change24hPct,
    volume24hUsd: n(r.volume24hUsd),
    depthUsd: n(r.quoteDepthUsd),
    verdict: r.verdict1k,
    cost10Usd: n(r.cost10Keeper),
    maxSafeUsd: n(r.maxSafeKeeper),
    slot: r.slot,
    markets: open.filter((m) => m.pool === r.address).map((m) => ({ pda: m.pda, yesPrice: m.yesPrice, secondsLeft: m.secondsLeft })),
  };
}

function statusOf(m: MarketView): MarketStatus {
  return m.resolved ? "resolved" : m.secondsLeft > 0 ? "open" : "awaiting";
}

async function inBatches<T, R>(items: T[], size: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size) out.push(...(await Promise.all(items.slice(i, i + size).map(fn))));
  return out;
}

async function cards(views: MarketView[], board: Board | null): Promise<{ cards: MarketCard[]; stats: MarketStats[] }> {
  const images = new Map((board?.rows ?? []).map((r) => [r.address, r.image]));
  const stats = await inBatches(views, 6, (v) =>
    marketStats(v.pda, { collateral: v.collateralMint, yes: v.yesMint, no: v.noMint }, v.resolved).catch(
      (e): MarketStats => ({ trades: 0, traders: 0, volume: 0, fees: 0, teamTrades: 0, lastTradeAt: null, fills: [], error: `Trade history read failed: ${(e as Error).message.replace(/api-key=[^&\s]+/g, "api-key=***").slice(0, 160)}` }),
    ),
  );
  const list = views.map((v, i) => {
    const { fills, ...rest } = stats[i]!;
    return { ...v, status: statusOf(v), image: images.get(v.pool) ?? null, stats: { ...rest, lastFill: fills[fills.length - 1] ?? null } };
  });
  return { cards: list, stats };
}

export async function marketsHome(): Promise<MarketsHome> {
  if (FIXTURE) return { ...(fixtureHome as unknown as MarketsHome), fixture: true };
  kickKeeper(); // resolve ended markets and keep a few open on the newest coins (after the response)
  const [reg, board] = await Promise.all([registry(), getUniverse().catch(() => null)]);
  const views = await marketViews(reg.markets.slice(0, 40), reg.resolutions, reg.flags);
  const { cards: plain, stats } = await cards(views, board);
  const all = await Promise.all(plain.map(withRegate));
  const rank = { open: 0, awaiting: 1, resolved: 2 } as const;
  all.sort((a, b) => rank[a.status] - rank[b.status] || (a.status === "open" ? Number(buysPaused(a)) - Number(buysPaused(b)) || b.stats.trades - a.stats.trades : 0) || (b.createdAt ?? 0) - (a.createdAt ?? 0));
  const open = all.filter((m) => m.status === "open");
  const featured = open.find((m) => !buysPaused(m)) ?? open[0] ?? all.find((m) => m.status === "resolved") ?? null;
  const t = totalsOf(stats);
  const collaterals = [...new Set(all.map((m) => m.collateral))];
  return {
    at: new Date().toISOString(),
    boardAt: board?.at ?? null,
    boardSlot: board?.slot ?? null,
    totals: {
      markets: all.length,
      open: open.length,
      awaiting: all.filter((m) => m.status === "awaiting").length,
      resolved: all.filter((m) => m.status === "resolved").length,
      refused: reg.refusals.length,
      ...t,
      collateral: collaterals.length === 1 ? collaterals[0]! : collaterals.join(" + ") || "tUSD",
      ...(stats.some((x) => x.error) ? { partial: true as const } : {}),
      counted: "Confirmed pm-AMM swaps on ListGate markets (buys and sells; not faucets, deposits, claims or keeper actions), excluding the team's test wallets. Fees are pm-AMM's 2%. Traders = distinct wallets; a burner wallet is free to create, so one person can appear as several.",
    },
    featured,
    coins: (board?.rows ?? []).slice(0, 24).map((r) => coinOf(r, open)),
    markets: all,
    refusals: reg.refusals.slice(0, 20),
  };
}

export async function marketDetail(pda: string): Promise<MarketDetail | null> {
  if (FIXTURE) return { ...(fixtureDetail as unknown as MarketDetail), pda, at: fixtureHome.at, fixture: true };
  kickKeeper();
  const reg = await registry();
  const rec = reg.markets.find((m) => m.pda === pda);
  if (!rec) return null;
  const [view] = await marketViews([rec], reg.resolutions, reg.flags);
  if (!view) return null;
  const board = await getUniverse().catch(() => null);
  const stats = await marketStats(view.pda, { collateral: view.collateralMint, yes: view.yesMint, no: view.noMint }, view.resolved);
  const { fills, ...rest } = stats;
  const row = board?.rows.find((r) => r.address === view.pool);
  const card: MarketCard = await withRegate({ ...view, status: statusOf(view), image: row?.image ?? null, stats: { ...rest, lastFill: fills[fills.length - 1] ?? null } });
  return { ...card, at: new Date().toISOString(), fills, coin: row ? coinOf(row, card.status === "open" ? [card] : []) : null };
}
