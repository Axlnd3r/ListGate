import type { MarketDetail } from "@/lib/markets-home";
import { explorer, number, pct, short, tradeStatsUnavailable, utc } from "./format";

export function MarketEvidence({ m }: { m: MarketDetail }) {
  const r = m.resolution;
  return <div className="mx-pair">
    <section className="mx-panel"><h2>Sized by the gate</h2>
      <dl className="mx-ledger"><div><dt>Cost to fake at creation</dt><dd>${m.cost}</dd></div>
        <div><dt>Largest safe market (cost ÷ 3)</dt><dd>${m.safe}</dd></div>
        <div><dt>Opening deposit</dt><dd>{number(m.dep)} {m.collateral}</dd></div>
        <div><dt>Vault at read</dt><dd>{m.vaultTusd === null ? "Unavailable" : number(m.vaultTusd) + " " + m.collateral}</dd></div>
        <div><dt>Gate hash</dt><dd>{m.hash || "Unavailable"}</dd></div></dl>
      <p className="mx-note">Cost and cap · computed estimates at creation{m.createdAt && " · " + utc(m.createdAt)}. Deposit and vault · devnet RPC.</p>
    </section>
    <section className="mx-panel"><h2>Resolution evidence</h2>
      <dl className="mx-ledger"><div><dt>Strike</dt><dd>${r?.strike || m.strike}</dd></div>
        {r && <><div><dt>Median</dt><dd>${r.median}</dd></div><div><dt>Samples</dt><dd>{r.n}</dd></div>
          <div><dt>Outcome</dt><dd>{r.outcome.toUpperCase()}</dd></div><div><dt>sha256 prefix</dt><dd>{r.samplesHash || "Unavailable"}</dd></div></>}
        <div><dt>Sample spacing</dt><dd>15 s</dd></div></dl>
      {r ? <a className="mx-link" href={explorer("tx",r.sig)}>Resolution memo on devnet ↗</a> :
        <p className="mx-note">{m.resolved ? "Resolution memo unavailable in this read." : "Waiting for the keeper’s resolution memo."}</p>}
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
