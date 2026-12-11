import { D } from "@tenmon/core";
import type { CgTrade } from "@tenmon/data/coingecko";

export const DEFAULT_TAIL_SEC = 60;
type ReturnDelay = number | null | "too late";

export interface Dataset {
  version: 1;
  params: { pushBps: number; activeTrades15m: number; minLiquidityUsd: number; tailSec?: number };
  boardAt: string;
  pools: { address: string; readAt: string; trades: CgTrade[] }[];
}

export function measurePool(trades: CgTrade[], pushBps: number, tailSec = DEFAULT_TAIL_SEC) {
  // A buyer receives base, a seller spends base. Reverse the response for a
  // deterministic tie break when both timestamp and block are identical.
  const series = trades.slice().reverse().map(t => ({
    at: Date.parse(t.block_timestamp) / 1000,
    block: t.block_number,
    price: new D(t.kind === "buy" ? t.price_to_in_usd : t.price_from_in_usd),
  })).sort((a, b) => a.at - b.at || a.block - b.block);
  const last = series.at(-1)?.at ?? null;
  const delays: ReturnDelay[] = [];
  const returns = new Set<number>();
  for (let i = 1; i < series.length; i++) {
    if (returns.has(i)) continue;
    const prev = series[i - 1]!;
    const curr = series[i]!;
    const size = curr.price.minus(prev.price).abs();
    if (size.times(10000).lt(prev.price.times(pushBps))) continue;
    const midpoint = curr.price.plus(prev.price).div(2);
    const upward = curr.price.gt(prev.price);
    let delay: number | null = null;
    for (let j = i + 1; j < series.length; j++) {
      const next = series[j]!;
      if (upward ? next.price.lte(midpoint) : next.price.gte(midpoint)) {
        returns.add(j);
        delay = next.at - curr.at;
        break;
      }
    }
    const tooLate = delay === null && last! - curr.at < tailSec;
    delays.push(tooLate ? "too late" : delay);
  }
  const first = series[0]?.at ?? null;
  const activity = first !== null && last !== null && last > first ? 900 * series.length / (last - first) : null;
  return { trades: trades.length, first, last, activity, delays };
}

export function summarize(delays: ReturnDelay[]) {
  const observed = delays.filter((d): d is number => typeof d === "number").sort((a, b) => a - b);
  const n = observed.length;
  const median = n ? (observed[Math.floor((n - 1) / 2)]! + observed[Math.floor(n / 2)]!) / 2 : null;
  const tooLate = delays.filter(d => d === "too late").length;
  const eligible = delays.length - tooLate;
  const pct = (count: number) => eligible ? 100 * count / eligible : null;
  return { pushes: delays.length, tooLate, median, within7: pct(observed.filter(d => d <= 7).length),
    within15: pct(observed.filter(d => d <= 15).length), censored: pct(eligible - n) };
}

export function measurement(data: Dataset) {
  if (data.version !== 1) throw new Error("Unknown measurement version.");
  const params = { ...data.params, tailSec: data.params.tailSec ?? DEFAULT_TAIL_SEC };
  const pools = data.pools.map(p => ({ address: p.address, ...measurePool(p.trades, params.pushBps, params.tailSec) }));
  const groups = [true, false].map(busy => {
    const group = pools.filter(p => p.activity !== null && (p.activity >= data.params.activeTrades15m) === busy);
    return { busy, pools: group.length, trades: group.reduce((n, p) => n + p.trades, 0),
      ...summarize(group.flatMap(p => p.delays)) };
  });
  const first = pools.flatMap(p => p.first === null ? [] : [p.first]);
  const last = pools.flatMap(p => p.last === null ? [] : [p.last]);
  if (!first.length) throw new Error("No observed trades to lock.");
  return { params, pools: pools.map(({ delays, ...p }) => ({ ...p, ...summarize(delays) })), groups,
    trades: pools.reduce((n, p) => n + p.trades, 0), first: Math.min(...first), last: Math.max(...last) };
}
