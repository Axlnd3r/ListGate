import { notFound } from "next/navigation";
import { marketDetail } from "@/lib/markets-home";
import { PM_AMM_PROGRAM_ID } from "@/lib/markets";
import { MarketTrade } from "@/components/MarketTrade";
import { Countdown } from "@/components/markets/Countdown";
import { CoinAvatar } from "@/components/markets/CoinAvatar";
import { GateNow } from "@/components/markets/GateNow";
import { Info } from "@/components/markets/Info";
import { MarketChart } from "@/components/markets/MarketChart";
import { MarketEvidence, TradeHistory } from "@/components/markets/MarketEvidence";
import { explorer, number, pct, question, short, statusText, tradeStatsUnavailable, utc } from "@/components/markets/format";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function MarketPage({ params }: { params: Promise<{ pda: string }> }) {
  const { pda } = await params;
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(pda)) notFound();
  const m = await marketDetail(pda);
  if (!m) notFound();
  if (m.fixture) {
    const { default: recording } = await import("@/lib/fixtures/market-detail.json");
    if (recording.pda !== pda) return <section className="mx-panel">
      <h1>Recorded detail unavailable</h1>
      <p>The devnet fixture includes a detail recording for one market.</p>
      <a className="mx-link" href={`/markets/${recording.pda}`}>View recorded market →</a>
    </section>;
  }
  return <>
    <header className="mx-market-head">
      <div className="mx-head mx-context"><a href="/markets">← All markets</a><span>{m.fixture ? "Recorded devnet fixture" : "Solana devnet"}</span></div>
      <div className="mx-identity"><CoinAvatar image={m.image} symbol={m.sym}/><div>
        <div className="mx-meta"><strong>{m.sym}</strong><a className="mx-pool" href={`/pool/${m.pool}`} title="The exact pool this market follows (other pools may share the ticker)">pool {short(m.pool)}</a><span className="mx-status" data-live={!m.fixture && m.status==="open"}>{statusText[m.status]}</span></div>
        <h1>{question(m)}</h1></div></div>
      <dl className="mx-market-stats">
        <div><dt>{m.resolved ? "Outcome" : "YES %"}</dt><dd>{m.resolved ? m.winner?.toUpperCase() ?? "—" : pct(m.yesPrice)}</dd></div>
        <div><dt>Ends in</dt><dd><Countdown market={m} fixture={m.fixture} short/></dd></div>
        <div><dt>Liquidity cap</dt><dd>{number(m.dep)} <small>{m.collateral}</small></dd></div>
        <div><dt>Cost to fake</dt><dd>${m.cost}</dd></div>
        <div><dt>Trades</dt><dd>{tradeStatsUnavailable(m) ? "—" : number(m.stats.trades)}</dd></div>
      </dl>
      <div className="mx-head mx-head-source"><small>Devnet RPC · {utc(Date.parse(m.at)/1000)}
        <Info label="Market stats sources">YES price is computed from reserves and rounded. Liquidity cap is the recorded deposit. Cost is estimated at creation{m.createdAt && " · " + utc(m.createdAt)}. Confirmed trades exclude team wallets. Countdown in minutes:seconds. The end time is {utc(m.end)}.</Info></small>
        <details><summary>Explorer links</summary><div className="mx-links"><a href={explorer("address", m.pda)}>Market ↗</a><a href={explorer("address", PM_AMM_PROGRAM_ID.toBase58())}>pm-AMM program ↗</a>
          <a href={explorer("address",m.collateralMint)}>{m.collateral} mint ↗</a><a href={explorer("tx",m.createdSig)}>Creation memo ↗</a><a href={`/pool/${m.pool}`}>Coin pool ↗</a></div></details></div>
    </header>
    <GateNow m={m}/>
    <div className="mx-detail"><MarketChart market={m}/><MarketTrade key={m.pda} market={m} fixture={m.fixture} at={m.at}/></div>
    <MarketEvidence m={m}/><TradeHistory m={m}/>
  </>;
}
