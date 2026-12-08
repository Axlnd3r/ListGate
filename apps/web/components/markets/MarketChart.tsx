"use client";

import { useState } from "react";
import { LiveChart } from "@/components/LiveChart";
import type { MarketDetail } from "@/lib/markets-home";
import { pct, tradeStatsUnavailable, utc } from "./format";

function FillChart({ m }: { m: MarketDetail }) {
  if (tradeStatsUnavailable(m)) return <p className="mx-empty">Trade history unavailable.</p>;
  const points = [
    ...(m.createdAt === null ? [] : [{ t: m.createdAt, yesPrice: 0.5 }]),
    ...m.fills.filter(f => f.t > 0),
  ];
  const first = points[0], last = points[points.length - 1];
  if (!first || !last || !m.fills.some(f => f.t > 0)) return <p className="mx-empty">No timestamped fills yet.</p>;
  const x = (t: number) => 48 + 565 * (t - first.t) / Math.max(1, last.t - first.t);
  const y = (price: number) => 16 + 150 * (1 - price);
  const step = points.slice(1).map(p => `H ${x(p.t)} V ${y(p.yesPrice)}`).join(" ");
  return <>
    <div className="mx-head"><strong>YES fill price</strong><b className="mx-price">{pct(last.yesPrice)}</b></div>
    <svg className="mx-chart" viewBox="0 0 630 185" role="img" aria-label={`YES step chart. Latest average fill price ${pct(last.yesPrice)}. Trade details below.`}>
      {[1, 0.75, 0.5, 0.25, 0].map(p => <g key={p}><line x1="48" x2="615" y1={y(p)} y2={y(p)} stroke="#27272a"/><text x="40" y={y(p)+4} textAnchor="end">{pct(p)}</text></g>)}
      <path d={`M ${x(first.t)} ${y(first.yesPrice)} ${step}`} fill="none" stroke="currentColor" strokeWidth="2"/>
      <circle cx={x(last.t)} cy={y(last.yesPrice)} r="4" fill="currentColor"/>
    </svg>
    <div className="mx-head"><small>{utc(first.t)}</small><small>{utc(last.t)}</small></div>
  </>;
}

export function MarketChart({ market }: { market: MarketDetail }) {
  const [coin, setCoin] = useState(false);
  return <section className="mx-panel mx-chart-panel"><div className="mx-head"><h2>Price history</h2>
    <div className="mx-tabs"><button aria-pressed={!coin} onClick={() => setCoin(false)}>YES price</button><button aria-pressed={coin} onClick={() => setCoin(true)}>Coin price</button></div></div>
    {coin ? <><LiveChart pool={market.pool} bands={[]}/><p className="mx-note"><a href="https://www.coingecko.com/en/api">Data provided by CoinGecko</a></p></> :
      <><FillChart m={market}/><p className="mx-note">Average fill price of each trade · computed from devnet swaps · approx. Includes team trades.</p></>}
    <a className="mx-link" href={`/pool/${market.pool}`}>View {market.sym} pool →</a>
  </section>;
}
