import { D } from "@tenmon/core";
import { CHART_SECONDS, getDecemberCase } from "@/lib/case-dec8";
import { CASE_SYMBOLS, type CaseEvent } from "@/lib/case-dec8-core";
import { COINGECKO_ATTRIBUTION, type Candle } from "@tenmon/data/coingecko";
import "./case.css";

export const metadata = { title: "8 December market re-checks | ListGate" };
export const dynamic = "force-dynamic";

type Market = Awaited<ReturnType<typeof getDecemberCase>>["markets"][number];
const utc = (seconds: number) => new Date(seconds * 1000).toISOString().replace("T", " ").replace(".000Z", " UTC");
const repo = "https://github.com/Axlnd3r/ListGate";
const decisions = repo + "/blob/9e41f06/docs/DECISIONS.md#2026-12-08";
const commit = (sha: string) => repo + "/commit/" + sha;
const explorer = (signature: string) => `https://explorer.solana.com/tx/${signature}?cluster=devnet`;

function title(e: CaseEvent) {
  switch (e.prefix) {
    case "tenmon:market:v1": return "Market opened";
    case "tenmon:flag:v1": return "Earlier re-check · v1 flag";
    case "tenmon:flag:v2": return e.fields.verdict === "FAIL" ? "ListGate stopped new buys" :
      e.fields.verdict === "WARN" ? "Margin warning · buys stayed open" : "Market re-check";
    case "tenmon:noresolve:v1": return "Resolution refused";
    default: return "Market resolved" + (e.fields.outcome ? " · " + e.fields.outcome.toUpperCase() : "");
  }
}

const labels: Record<string, string> = {
  cost: "Modelled cost (USD)", safe: "Safe size (USD)", dep: "Deposit (test dollars)", basis: "Pricing basis",
  trades15m: "Trades / 15 min", strike: "Strike (USD)", end: "Scheduled end", vault: "Vault (test dollars)",
  verdict: "Verdict", median: "Median (USD)", outcome: "Outcome", n: "Samples", spacing: "Sample spacing (s)",
  reason: "Reason", candles: "Distinct candles", max_age: "Oldest sample age (s)", slot: "Slot", target_bps: "Move (bps)",
};

function Event({ event: e }: { event: CaseEvent }) {
  const keys = Object.keys(labels).filter(k => e.fields[k] !== undefined ||
    (e.prefix === "tenmon:market:v1" && ["basis", "trades15m"].includes(k)));
  return <li id={e.signature}>
    <time dateTime={new Date(e.time * 1000).toISOString()}>{utc(e.time)}</time><h4>{title(e)}</h4>
    {e.prefix === "tenmon:flag:v1" && <p>This version measured the current distance to the strike. ListGate has ignored v1 flags since 8 December.
      {" "}<a href={decisions}>Decision record</a></p>}
    <dl>{keys.map(k => <div key={k}><dt>{labels[k]}</dt><dd>{k === "end" && /^\d{1,10}$/.test(e.fields[k] ?? "")
      ? utc(Number(e.fields[k])) : e.fields[k] ?? "Unrecorded"}</dd></div>)}</dl>
    <p className="case-source">rpc · exact memo text · <a href={explorer(e.signature)}>Explorer (devnet)</a> · <a href={`/verify/${e.signature}`}>Verify record</a></p>
    <details><summary>Memo and signature</summary><code>{e.signature}</code><pre>{e.text}</pre></details>
  </li>;
}

function PriceChart({ market: m, candles }: { market: Market; candles: Candle[] }) {
  const start = Math.floor(m.open.time / 60) * 60;
  const end = m.open.time + CHART_SECONDS;
  const last = Math.max(end, ...m.events.map(e => e.time));
  // Keep the requested price window readable if resolution landed much later.
  const axisEnd = Math.min(last, end + 15 * 60);
  const x = (t: number) => 82 + 511 * (t - start) / (axisEnd - start);
  const low = Math.min(...candles.map(c => c.l)), high = Math.max(...candles.map(c => c.h));
  const y = (p: number) => high === low ? 83 : 130 - (p - low) / (high - low) * 96;
  return <figure><div className="case-chart"><svg viewBox="0 0 635 166" role="img" aria-label={`${m.sym} base token minute OHLC prices in USD, with memo markers`}>
    <path d="M82 29V131H594" fill="none" stroke="currentColor" opacity=".5"/>
    <text x="75" y="40" textAnchor="end">{high.toPrecision(3)}</text>
    <text x="75" y="129" textAnchor="end">{low.toPrecision(3)}</text>
    <text x="82" y="153">{utc(start).slice(11, 16)}</text><text x={x(end)} y="153" textAnchor="end">{utc(end).slice(11, 16)} UTC</text>
    {candles.map(c => <path key={c.t} stroke="var(--case-candle)" fill="none"
      d={`M${x(c.t)} ${y(c.h)}V${y(c.l)} M${x(c.t)-1.8} ${y(c.o)}h1.8 M${x(c.t)} ${y(c.c)}h1.8`}/>)}
    {m.events.filter(e => e.time <= axisEnd).map((e, i) => <a href={`#${e.signature}`} key={e.signature}>
      <title>{`${title(e)} · ${utc(e.time)}`}</title><path d={`M${x(e.time)} 26V131`} stroke="var(--case-event)" strokeDasharray="2 4"/>
      <text x={x(e.time)} y="18" textAnchor="middle">{i + 1}</text></a>)}
  </svg></div><figcaption>Base token in USD · coingecko · approx · read {m.candles.at}. Each bar spans the minute’s low and high.
    Left and right ticks give the open and close. Missing minutes have no bar.</figcaption>
    <ol className="case-markers">{m.events.map(e => <li key={e.signature}><a href={`#${e.signature}`}>{title(e)}</a>
      {e.time > axisEnd && " · after chart window"}</li>)}</ol></figure>;
}

function CostSummary({ market }: { market: Market }) {
  const flag = market.events.find(e => e.prefix === "tenmon:flag:v2" && e.fields.verdict === "FAIL");
  const atOpen = market.open.fields.cost;
  const atFlag = flag?.fields.cost;
  if (!flag || !atOpen || !atFlag || !/^\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(atFlag)) return null;
  const label = new D(atFlag).lt("0.01") ? "under one cent" : "$" + atFlag;
  return <p className="case-summary"><strong>{market.sym}</strong>{" · "}
    <a href={`#${market.open.signature}`}>${atOpen} at opening</a>{" → "}
    <a href={`#${flag.signature}`}>{label} at the FAIL re-check</a>.</p>;
}

function MarketHistory({ market: m }: { market: Market }) {
  const creation = m.creation.status === "ok" && m.creation.value ? Date.parse(m.creation.value) / 1000 : NaN;
  return <section className="case-market"><h2>{m.sym}</h2>
    <p>Pool <code>{m.pool}</code><br/>Market <code>{m.pda}</code> · <a href={explorer(m.open.signature)}>opening memo</a></p>
    {Number.isFinite(creation) ? <p>Pool created {utc(creation)}. Market opened {m.open.time - creation} s later.
      {" "}<a href="https://docs.coingecko.com/reference/pool-address">pool_created_at</a> · coingecko, read {m.creation.at} ·
      elapsed time computed from the memo block time, approx.</p> :
      <p>Pool creation time {m.creation.status === "ok" ? "absent from the CoinGecko response" : "unavailable from CoinGecko"} (read {m.creation.at}).</p>}
    <h3>Market timeline</h3>
    <ol className="case-timeline">{m.events.map(e => <Event key={e.signature} event={e}/>)}</ol>
    <h3>Pool price around opening</h3>
    {m.candles.status === "unavailable" ? <p>CoinGecko candle read unavailable (attempted {m.candles.at}).</p> :
      m.candles.value.length ? <PriceChart market={m} candles={m.candles.value}/> :
      <p>CoinGecko returned no candles for this pool in the opening window (read {m.candles.at}).</p>}
    <a href={COINGECKO_ATTRIBUTION.url}>{COINGECKO_ATTRIBUTION.text}</a>
  </section>;
}

export default async function DecemberCase() {
  let report;
  try { report = await getDecemberCase(); } catch {
    return <main className="page dec8"><h1>8 December market re-checks</h1><p>Devnet history could not be verified. The timeline is unavailable.</p></main>;
  }
  return <main className="page dec8"><h1>8 December market re-checks</h1>
    <p>Signed ListGate records for markets opened on Btqshld and AINEX on 8 December 2026 UTC.
      Cost and safe size are the gate’s estimates as recorded at each event.</p>
    <p className="case-source">Source: publisher memos on Solana devnet · rpc · read {report.at}</p>
    {report.markets.map(m => <CostSummary key={m.pda} market={m}/>)}
    {CASE_SYMBOLS.map(sym => {
      const count = report.markets.filter(m => m.sym === sym).length;
      if (count === 1) return null;
      return <p key={sym}>{count === 0 ? `No matching opening memo found for ${sym}.` : `${count} matching markets for ${sym} are shown below.`}</p>;
    })}
    {report.markets.map(m => <MarketHistory key={m.pda} market={m}/>)}
    {!!report.markets.length && <section className="case-market"><h2>What we changed after</h2><ul>
      <li>The keeper waits until a pool is at least one hour old and re-checks markets while they are open. <a href={commit("d0cbe2f")}>Age and re-check rules</a></li>
      <li>Quiet pools use the uncorrected price model. Each re-check prices the move used at opening. <a href={commit("7c83b1f")}>Pricing change</a></li>
      <li>The keeper selects one pool per ticker and skips tickers with an open market. <a href={commit("7c83b1f")}>Ticker selection</a></li>
      <li>Since 11 December the resolver leaves a market unresolved when its samples rely on too few distinct candles and are concentrated or stale. <a href={commit("8ee22c1")}>Thin-data rule</a></li>
    </ul></section>}
  </main>;
}
