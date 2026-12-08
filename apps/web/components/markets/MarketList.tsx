"use client";

import { useState } from "react";
import type { MarketCard, MarketsHome, MarketStatus } from "@/lib/markets-home";
import { CoinAvatar } from "./CoinAvatar";
import { Countdown } from "./Countdown";
import { Info } from "./Info";
import { buysPaused, number, pct, question, short, statusText, tradeStatsUnavailable, utc } from "./format";

function Probability({ market: m }: { market: MarketCard }) {
  const yes = m.resolved ? (m.winner === "yes" ? 1 : m.winner === "no" ? 0 : null) : m.yesPrice;
  return <div className="mx-prob">
    <div className="mx-head"><span>YES {pct(yes)}</span><span>NO {pct(yes === null ? null : 1 - yes)}</span></div>
    {yes !== null && <div className="mx-track"><span style={{width: (100*yes) + "%"}}/></div>}
  </div>;
}

export function MarketList({ markets, at, fixture }: Pick<MarketsHome, "markets" | "at" | "fixture">) {
  const [filter, setFilter] = useState<MarketStatus | "all">(markets.some(m => m.status === "open") ? "open" : "all");
  const rows = markets.filter(m => filter === "all" || m.status === filter);
  return <section>
    <div className="mx-head"><h2>Markets <Info label="Market card sources">Devnet RPC · read {utc(Date.parse(at)/1000)}. Open odds are computed reserve estimates. Settled bars show the recorded outcome. Volume sums confirmed outside trades, rounded. Gate costs are estimates at creation.</Info></h2>
      <div className="mx-tabs" aria-label="Filter markets">{(["open", "awaiting", "resolved", "all"] as const).map(s =>
        <button key={s} aria-pressed={s === filter} onClick={() => setFilter(s)}>{s === "all" ? "All" : statusText[s]}</button>)}</div>
    </div>
    <div className="mx-market-grid">{rows.map(m => <a key={m.pda} className="mx-market-card" href={`/markets/${m.pda}`}>
      <div className="mx-head"><div className="mx-card-symbol"><CoinAvatar image={m.image} symbol={m.sym}/><strong>{m.sym}</strong><small className="mx-pool">pool {short(m.pool)}</small></div>{m.status === "open" && buysPaused(m)
        ? <span className="mx-status" data-alert="true" title="The gate fails at today's liquidity; new buys are stopped">Gate fails · buys stopped</span>
        : <span className="mx-status" data-live={m.status === "open" && !fixture}>{statusText[m.status]}</span>}</div>
      <h3>{question(m)}</h3>
      <Probability market={m}/>
      <div className="mx-card-time">{m.resolved ? "Outcome · " + (m.winner?.toUpperCase() ?? "Unavailable") : <Countdown market={m} fixture={fixture}/>}</div>
      <dl><div><dt>Volume</dt><dd>{tradeStatsUnavailable(m) ? "Unavailable" : number(m.stats.volume) + " " + m.collateral}</dd></div>
        <div><dt>Cost to fake</dt><dd>${m.cost}</dd></div></dl>
    </a>)}</div>
    {!rows.length && <div className="mx-empty">No markets in this view.</div>}
    <small className="mx-source">Devnet RPC · read {utc(Date.parse(at)/1000)} · odds approx</small>
  </section>;
}
