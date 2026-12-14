import type { MarketsHome, MarketCard } from "@/lib/markets-home";
import { VERDICT_WORD } from "@/lib/assets";
import { MarketTrade } from "@/components/MarketTrade";
import { CoinAvatar } from "./CoinAvatar";
import { CoinStrikeChart } from "./CoinStrikeChart";
import { Info } from "./Info";
import { Countdown } from "./Countdown";
import { GateNow } from "./GateNow";
import { explorer, number, pct, question, quotePrice, statusText, utc } from "./format";

export function Traction({ data }: { data: MarketsHome }) {
  const t = data.totals;
  const partial = "partial" in t && t.partial === true;
  const latest = data.markets.map(m => m.stats.lastFill).filter(f => f !== null).sort((a,b) => b.t - a.t)[0];
  return <section aria-label="Market activity" className="mx-traction">
    <dl className="mx-metrics">{[
      ["Trades", number(t.trades)], ["Traders", number(t.traders)],
      ["Volume", number(t.volume), t.collateral], ["Fees", number(t.fees), t.collateral]
    ].map(([label, value, unit]) => <div key={label}><dt>{label}</dt><dd>{value} <small>{unit}</small></dd></div>)}</dl>
    <div className="mx-meta"><span>{t.open} open · {t.awaiting} awaiting · {t.resolved} resolved · {t.refused} refused</span>
      {partial && <strong>Partial trade history · totals are lower bounds</strong>}
      {!partial && t.trades === 0 && <span>No outside trades yet — be the first.</span>}
      <span>Devnet RPC · {utc(Date.parse(data.at) / 1000)} <Info label="Traction sources">Exact confirmed counts for the markets read. Computed volume and fees are rounded.</Info></span>
      <details><summary>What is counted</summary>
        <p className="mx-note">{t.counted}</p>
        <p>Team test trades excluded: {t.teamTrades} · RPC counts, rounded amounts</p>
        {latest && <a className="mx-link" href={explorer("tx", latest.sig)}>Last fill · {utc(latest.t)}{latest.team ? " · team" : ""} ↗</a>}
      </details>
    </div>
  </section>;
}

export function Featured({ m, fixture, at }: { m: MarketCard | null; fixture?: boolean; at: string }) {
  if (!m) return <section className="mx-panel"><h2>Featured market</h2><p>No featured market in this read.</p></section>;
  return <section className="mx-panel mx-feature">
    <div className="mx-stack"><div className="mx-meta"><span className="mx-kicker">Featured market <Info label="Featured market sources">Devnet RPC · read {utc(Date.parse(at)/1000)}. YES odds are computed estimates. The creation memo records the deposit and estimated gate cost{m.createdAt && " at " + utc(m.createdAt)}.</Info></span><span className="mx-status" data-live={!fixture && m.status === "open"}>{statusText[m.status]}</span></div>
      <h2><a href={`/markets/${m.pda}`}>{question(m)}</a></h2>
      <div className="mx-note">Ends {utc(m.end)} · <Countdown market={m} fixture={fixture}/></div>
      <dl className="mx-feature-data"><div><dt>{m.resolved ? "Outcome" : "YES price"}</dt><dd>{quotePrice(m)}</dd></div>
        <div><dt>Liquidity cap</dt><dd>{number(m.dep)} {m.collateral}</dd></div><div><dt>Cost to fake · est.</dt><dd>${m.cost}</dd></div></dl>
      <GateNow m={m}/>
      <a className="mx-link" href={`/markets/${m.pda}`}>Market details & evidence →</a>
    </div>
    <CoinStrikeChart market={m} fixture={fixture} compact/>
    {m.status === "open" && <MarketTrade key={m.pda} market={m} compact fixture={fixture} at={at}/>}
  </section>;
}

export function Discovery({ data }: { data: MarketsHome }) {
  return <section><div className="mx-head"><h2>New on PumpSwap</h2><span className="mx-kicker">Mainnet</span></div>
    {data.coins.length ? <div className="mx-coins">{data.coins.slice(0, 6).map(c => {
      const open = c.markets[0];
      const delta = c.change24hPct;
      return <a key={c.pool} className="mx-coin" href={open ? `/markets/${open.pda}` : `/pool/${c.pool}`}>
        <div className="mx-head"><CoinAvatar image={c.image} symbol={c.symbol}/>
          <span className={`vb ${c.verdict}`}>{VERDICT_WORD[c.verdict]}</span></div>
        <strong>{c.symbol}</strong><span>${c.priceUsd.toLocaleString("en-US", {maximumSignificantDigits: 5})}</span>
        <small>{delta === null ? "24h unavailable" : `${delta > 0 ? "▲ +" : delta < 0 ? "▼ −" : ""}${number(Math.abs(delta))}% · 24h`}</small>
        <span className="mx-coin-foot">{open ? "YES " + pct(open.yesPrice) : "Open a market"} ↗</span>
      </a>;
    })}</div> : <p className="mx-note">{data.boardAt ? "No coins in this board read." : "Coin board unavailable."}</p>}
    <small className="mx-source"><a href="https://www.coingecko.com/en/api">Data provided by CoinGecko</a> · mainnet {data.boardSlot !== null && "· slot " + data.boardSlot}
      <Info label="Coin prices and verdict sources">Prices are approx, computed from mainnet reserves. Gate verdicts are computed estimates. CoinGecko supplies the 24h changes{data.boardAt && " · read " + utc(Date.parse(data.boardAt)/1000)}. YES odds are computed from devnet reserves at {utc(Date.parse(data.at)/1000)}.</Info></small>
  </section>;
}

export function GateNotes({ refusals }: Pick<MarketsHome, "refusals">) {
  return <div className="mx-pair"><details className="mx-panel"><summary>Refused by the gate</summary>
    {refusals.length ? <ul className="mx-refusals">{refusals.map(r => <li key={r.sig}>
      <strong>{r.sym}</strong><span>Est. cost to fake ${r.cost}</span>
      <a href={explorer("tx",r.sig)}>Devnet memo ↗</a>{r.at && <small>{utc(r.at)}</small>}
    </li>)}</ul> : <p className="mx-note">No refusals yet.</p>}</details>
    <details className="mx-panel mx-prose"><summary>Why pm-AMM</summary>
      <p>A new coin has no market makers to fill an order book. LMSR needs a subsidy for each market. Constant-product pools were designed for assets that keep trading, while outcome tokens settle at 0 or 1. A parimutuel pool gives no price until the end.</p>
      <p>PREDICT’s pm-AMM quotes both sides from one deposit as soon as a market opens. Liquidity scales with the square root of time left, L = L₀·√(T − t), following Moallemi & Robinson’s curve for outcome tokens.</p>
      <p>ListGate caps that deposit so the estimated cost to fake the answer is at least 3× what the market can pay out.</p>
    </details></div>;
}
