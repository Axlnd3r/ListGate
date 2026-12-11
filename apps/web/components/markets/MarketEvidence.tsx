import type { MarketDetail } from "@/lib/markets-home";
import { Info } from "./Info";
import { explorer, number, pct, short, tradeStatsUnavailable, utc } from "./format";

function EvidenceRow({ label, value, source }: { label: string; value: string; source: string }) {
  return <div><dt>{label}</dt><dd>{value} <Info label={label + " source"}>{source}</Info></dd></div>;
}

export function MarketEvidence({ m }: { m: MarketDetail }) {
  const r = m.resolution;
  const read = utc(Date.parse(m.at)/1000);
  const created = m.createdAt ? utc(m.createdAt) : "creation time unavailable";
  const estimate = "Computed estimate at creation · " + created;
  const memo = "Devnet resolution memo · recorded value · read " + read;
  return <div className="mx-pair">
    <section className="mx-panel"><h2>Sized by the gate</h2>
      <dl className="mx-ledger">
        <EvidenceRow label="Cost to fake" value={"$" + m.cost} source={estimate}/>
        <EvidenceRow label="Largest safe market" value={"$" + m.safe} source={estimate + ". Cost divided by three."}/>
        <EvidenceRow label="Opening deposit" value={number(m.dep) + " " + m.collateral} source={"Devnet creation memo · recorded amount · " + created}/>
        <EvidenceRow label="Vault at read" value={m.vaultTusd === null ? "Unavailable" : number(m.vaultTusd) + " " + m.collateral} source={"Devnet RPC · rounded for display · " + read}/>
        <EvidenceRow label="Gate hash" value={m.hash || "Unavailable"} source={"Devnet creation memo · exact stored digest · " + created}/>
      </dl><small className="mx-source">Devnet RPC · read {read} · <a href={`/verify/${m.createdSig}`}>Re-run this sizing</a>{m.flag && <> · <a href={`/verify/${m.flag.sig}`}>Re-run the flag</a></>}</small>
    </section>
    <section className="mx-panel"><h2>Resolution evidence</h2>
      <dl className="mx-ledger">
        <EvidenceRow label="Strike" value={"$" + (r?.strike || m.strike)} source={r ? memo : "Devnet creation memo · recorded strike · " + created}/>
        {r && <><EvidenceRow label="Median" value={"$" + r.median} source={memo + ". Computed from CoinGecko candle closes."}/>
          <EvidenceRow label="Samples" value={String(r.n)} source={memo}/>
          <EvidenceRow label="Outcome" value={r.outcome === "none" ? "No result (thin data: " + (r.refused?.candles ?? "?") + " candle(s), up to " + Math.round((r.refused?.maxAgeSec ?? 0) / 60) + " min old)" : r.outcome.toUpperCase()} source={r.outcome === "none" ? "Devnet refusal memo (tenmon:noresolve:v1) · ListGate does not resolve on thin data" : memo}/>
          <EvidenceRow label="Samples sha256" value={r.samplesHash || "Unavailable"} source={memo}/></>}
        <EvidenceRow label="Sample spacing" value="15 s" source={"Resolver configuration · exact interval for this market ending " + utc(m.end)}/>
      </dl>
      <small className="mx-source">{r ? <><a href={explorer("tx",r.sig)}>Resolution memo ↗</a> · <a href={`/verify/${r.sig}`}>{r.outcome === "none" ? "Re-run this refusal" : "Re-run this resolution"}</a></> : m.resolved ? "Memo unavailable" : "Awaiting resolution memo"} · Devnet RPC · {read}</small>
    </section></div>;
}

export function TradeHistory({ m }: { m: MarketDetail }) {
  return <section><h2>Recent trades</h2>
    {m.fills.length ? <div className="mx-scroll" tabIndex={0} aria-label="Recent trades, scroll for all columns"><table className="mx-table"><thead><tr>
      {["Time (UTC)", "Trade", "Size", "Collateral", "YES price", "Trader", "Receipt"].map(h => <th key={h}>{h}</th>)}
    </tr></thead><tbody>{m.fills.slice(-20).reverse().map(f => <tr key={f.sig}>
      <td>{f.t ? utc(f.t).slice(0,19) : "Unavailable"}</td><td>{f.kind} {f.side.toUpperCase()}</td>
      <td>{number(f.tokens)} {f.side.toUpperCase()}</td><td>{number(f.collateral)} {m.collateral}</td><td>{pct(f.yesPrice)}</td>
      <td><a href={explorer("address",f.trader)}>{short(f.trader)}</a> {f.team && <span className="mx-verdict">team</span>}</td>
      <td><a href={explorer("tx",f.sig)}>Tx ↗</a></td></tr>)}</tbody></table></div> :
      <p className="mx-note">{tradeStatsUnavailable(m) ? "Trade history unavailable." : "No confirmed swaps in this market yet."}</p>}
    <p className="mx-note">Devnet RPC · confirmed swaps · sizes rounded to six decimals. YES price is the computed average for the fill.</p>
  </section>;
}
