"use client";

import { useState } from "react";
import type { MarketCard, MarketStatus } from "@/lib/markets-home";
import { number, question, quotePrice, statusText, tradeStatsUnavailable, utc } from "./format";

export function MarketList({ markets }: { markets: MarketCard[] }) {
  const [filter, setFilter] = useState<MarketStatus | "all">(markets.some(m => m.status === "open") ? "open" : "all");
  const rows = markets.filter(m => filter === "all" || m.status === filter);
  return <section>
    <div className="mx-head"><h2>Markets</h2>
      <div className="mx-tabs" aria-label="Filter markets">{(["open", "awaiting", "resolved", "all"] as const).map(s =>
        <button key={s} aria-pressed={s === filter} onClick={() => setFilter(s)}>{s === "all" ? "All" : statusText[s]}</button>)}</div>
    </div>
    <table className="mx-table mx-list"><thead><tr>
      {["Question", "YES / outcome", "Ends (UTC)", "Trades", "Volume", "Liquidity cap", "Cost to fake"].map(h => <th key={h}>{h}</th>)}
    </tr></thead><tbody>{rows.map(m => <tr key={m.pda}>
      <td><a href={`/markets/${m.pda}`}><small>{m.sym} · {statusText[m.status]}{tradeStatsUnavailable(m) && " · Trade history unavailable"}</small>{question(m)}</a></td>
      <td>{quotePrice(m)}</td><td><time title={utc(m.end)}>{utc(m.end).slice(5, 10)}<br/>{utc(m.end).slice(11, 16)}</time></td>
      <td>{tradeStatsUnavailable(m) ? "—" : number(m.stats.trades)}</td><td>{tradeStatsUnavailable(m) ? "—" : number(m.stats.volume) + " " + m.collateral}</td>
      <td>{number(m.dep)} {m.collateral}</td><td>${m.cost}</td>
    </tr>)}</tbody></table>
    {!rows.length && <p className="mx-note">No {filter === "all" ? "" : statusText[filter].toLowerCase() + " "}markets in this read.</p>}
  </section>;
}
