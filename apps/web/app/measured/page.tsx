import { latestMeasurement } from "@/lib/measure-service";
import "./measured.css";

export const dynamic = "force-dynamic";

type Report = NonNullable<Awaited<ReturnType<typeof latestMeasurement>>>["report"];
const utc = (sec: number | null) => sec === null ? "—" : new Date(sec * 1000).toISOString().replace(".000Z", "Z");
const fmt = (v: number | null) => v === null ? "—" : v.toLocaleString("en-US", { maximumFractionDigits: 2 });
const metrics = ["Pushes", "Too late to tell", "Median return (s)", "≤7 s (%)", "≤15 s (%)", "Censored (%)"];
function Cells({ row }: { row: Report["groups"][number] | Report["pools"][number] }) {
  return <>{[row.pushes, row.tooLate, row.median, row.within7, row.within15, row.censored].map((v, i) => <td key={i}>{fmt(v)}</td>)}</>;
}

function Chart({ pools }: { pools: Report["pools"] }) {
  const points = pools.flatMap(p => p.activity !== null && p.median !== null
    ? [{ id: p.address, x: p.activity, y: p.median }] : []);
  if (!points.length) return <p>No pool has both an activity rate and an observed return.</p>;
  const maxX = Math.max(1, ...points.map(p => Math.ceil(p.x)));
  const maxY = Math.max(1, ...points.map(p => Math.ceil(p.y)));
  return <figure><svg viewBox="0 0 480 200" role="img" aria-label="Pool activity versus median observed return time">
    <path d="M55 20V158H450" fill="none" stroke="currentColor"/>
    <text x="50" y="22" textAnchor="end">{maxY}</text><text x="50" y="170">0</text>
    <text x="450" y="178" textAnchor="end">{maxX}</text>
    <text x="235" y="194" textAnchor="middle">Trades per 15 min</text>
    <text x="16" y="100" transform="rotate(-90 16 100)" textAnchor="middle">Median (s)</text>
    {points.map(p => <circle key={p.id} cx={55 + 395 * p.x / maxX} cy={158 - 138 * p.y / maxY} r="4" fill="currentColor">
      <title>{`${p.id} · ${fmt(p.x)} trades per 15 min · ${fmt(p.y)} seconds`}</title>
    </circle>)}
  </svg><figcaption>Each point represents one pool with an observed return.</figcaption></figure>;
}

export default async function Measured() {
  let locked;
  try {
    locked = await latestMeasurement();
  } catch {
    return <main className="page measurement"><h1>Measured price returns</h1><p>Could not verify the latest measurement.</p></main>;
  }
  if (!locked) return <main className="page measurement"><h1>Measured price returns</h1><p>No locked measurement yet.</p></main>;
  const { report } = locked;
  return <main className="page measurement"><h1>Measured price returns</h1>
    <p>{report.trades} trades across {report.pools.length} pools · {utc(report.first)} to {utc(report.last)}</p>
    <p>Source: computed from CoinGecko executions. Exactness: approx. All tables and the chart use the locked UTC window above.</p>
    <p>Devnet memo <code>{locked.signature}</code> · <a href={locked.rawUrl}>Download raw data</a> · <a href={`/verify/${locked.signature}`}>Re-run</a></p>
    <h2>Method</h2>
    <p>We sample the board and up to 40 newest PumpSwap pools with at least USD {fmt(report.params.minLiquidityUsd)} in liquidity.
      Buyers receive the base token (price_to_in_usd) and sellers spend it (price_from_in_usd).
      We order trades by timestamp, then block, then reverse response order for ties within a block.</p>
    <p>A push starts when consecutive executions differ by at least {fmt(report.params.pushBps / 100)}%.
      A return occurs when a later execution retraces at least half the move, including one that crosses the original price.
      A returning trade cannot start another push. An unresolved push with fewer than {report.params.tailSec} seconds of
      follow-up is counted as “too late to tell” and excluded from all percentages. Other unresolved pushes are censored.
      The median uses observed returns only.</p>
    <h2>Returns by activity</h2>
    <p>This page estimates activity from trades divided by their first-to-last span and scaled to 15 minutes,
      while the gate reads CoinGecko’s transactions.m15 count at evaluation time.
      Pools without a positive span have no activity estimate and appear only in the pool table.
      Group statistics pool the pushes within each group. A dash means insufficient observations.</p>
    <div className="measure-table"><table><thead><tr>{["Activity", "Pools", "Trades", ...metrics].map(h => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{report.groups.map(g => <tr key={String(g.busy)}><th>{g.busy ? "≥" : "<"} {report.params.activeTrades15m} trades / 15 min</th>
        <td>{g.pools}</td><td>{g.trades}</td><Cells row={g}/></tr>)}</tbody></table></div>
    <Chart pools={report.pools}/>
    <h2>Pool observations</h2>
    <div className="measure-table"><table><thead><tr>{["Pool", "Trades", "First (UTC)", "Last (UTC)", "Trades / 15 min", ...metrics].map(h => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{report.pools.map(p => <tr key={p.address}><th>{p.address}</th><td>{p.trades}</td><td>{utc(p.first)}</td>
        <td>{utc(p.last)}</td><td>{fmt(p.activity)}</td><Cells row={p}/></tr>)}</tbody></table></div>
    <h2>Limits</h2>
    <p>Swap size and fees affect execution prices, which can differ from the pool midpoint. Block timestamps have second-level resolution.
      The default trade feed covers up to 300 executions within the past 24 hours and filters anomalous trades by default.
      The sample covers surviving listed pools. Any trader can move the price back, so these observations cannot establish that arbitrage caused a return.</p>
    <a href="https://www.coingecko.com/en/api">Data provided by CoinGecko</a>
  </main>;
}
