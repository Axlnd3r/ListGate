import { D } from "@tenmon/core";
import type { CgTrade } from "@tenmon/data/coingecko";

export interface Dataset {
  version: 1;
  params: { pushBps: number; activeTrades15m: number; minLiquidityUsd: number };
  boardAt: string;
  pools: { address: string; readAt: string; trades: CgTrade[] }[];
}

export function measurePool(trades: CgTrade[], pushBps: number) {
  // A buyer receives base, a seller spends base. Reverse the response for a
  // deterministic tie break when both timestamp and block are identical.
  const series = trades.slice().reverse().map(t => ({
    at: Date.parse(t.block_timestamp) / 1000,
    block: t.block_number,
    price: new D(t.kind === "buy" ? t.price_to_in_usd : t.price_from_in_usd),
  })).sort((a, b) => a.at - b.at || a.block - b.block);
  const delays: (number | null)[] = [];
  for (let i = 1; i < series.length; i++) {
    const prev = series[i - 1]!;
    const curr = series[i]!;
    const size = curr.price.minus(prev.price).abs();
    if (size.times(10000).lt(prev.price.times(pushBps))) continue;
    const half = size.div(2);
    let delay: number | null = null;
    for (let j = i + 1; j < series.length; j++) {
      const next = series[j]!;
      if (next.price.minus(prev.price).abs().lte(half)) {
        delay = next.at - curr.at;
        break;
      }
    }
    delays.push(delay);
  }
  const first = series[0]?.at ?? null;
  const last = series.at(-1)?.at ?? null;
  const activity = first !== null && last !== null && last > first ? 900 * series.length / (last - first) : null;
  return { trades: trades.length, first, last, activity, delays };
}

export function summarize(delays: (number | null)[]) {
  const observed = delays.filter((d): d is number => d !== null).sort((a, b) => a - b);
  const n = observed.length;
  const median = n ? (observed[Math.floor((n - 1) / 2)]! + observed[Math.floor(n / 2)]!) / 2 : null;
  const pct = (count: number) => delays.length ? 100 * count / delays.length : null;
  return { pushes: delays.length, median, within7: pct(observed.filter(d => d <= 7).length),
    within15: pct(observed.filter(d => d <= 15).length), censored: pct(delays.length - n) };
}

export function measurement(data: Dataset) {
  if (data.version !== 1) throw new Error("Unknown measurement version.");
  const pools = data.pools.map(p => ({ address: p.address, ...measurePool(p.trades, data.params.pushBps) }));
  const groups = [true, false].map(busy => {
    const group = pools.filter(p => p.activity !== null && (p.activity >= data.params.activeTrades15m) === busy);
    return { busy, pools: group.length, trades: group.reduce((n, p) => n + p.trades, 0),
      ...summarize(group.flatMap(p => p.delays)) };
  });
  const first = pools.flatMap(p => p.first === null ? [] : [p.first]);
  const last = pools.flatMap(p => p.last === null ? [] : [p.last]);
  if (!first.length) throw new Error("No observed trades to lock.");
  return { params: data.params, pools: pools.map(({ delays, ...p }) => ({ ...p, ...summarize(delays) })), groups,
    trades: pools.reduce((n, p) => n + p.trades, 0), first: Math.min(...first), last: Math.max(...last) };
}
