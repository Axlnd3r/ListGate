import { notFound } from "next/navigation";
import { marketDetail } from "@/lib/markets-home";
import { PM_AMM_PROGRAM_ID } from "@/lib/markets";
import { MarketTrade } from "@/components/MarketTrade";
import { Countdown } from "@/components/markets/Countdown";
import { MarketChart } from "@/components/markets/MarketChart";
import { MarketEvidence, TradeHistory } from "@/components/markets/MarketEvidence";
import { explorer, question, quotePrice, statusText, utc } from "@/components/markets/format";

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
    <header className="mx-stack"><div className="mx-meta"><a href="/markets">← All markets</a><span>{m.sym}</span><span className="mx-status" data-live={!m.fixture && m.status === "open"}>{statusText[m.status]}</span></div>
      <h1>{question(m)}</h1>
      <div className="mx-meta"><strong>{m.resolved ? "Outcome" : "YES price"} {quotePrice(m)}</strong><span>Ends {utc(m.end)}</span><Countdown market={m} fixture={m.fixture}/></div>
      <div className="mx-links"><a href={explorer("address", m.pda)}>Market ↗</a><a href={explorer("address", PM_AMM_PROGRAM_ID.toBase58())}>pm-AMM program ↗</a>
        <a href={explorer("address",m.collateralMint)}>{m.collateral} mint ↗</a><a href={explorer("tx",m.createdSig)}>Creation memo ↗</a></div>
      <small>YES price · computed from devnet reserves · approx{"at" in m && typeof m.at === "string" && " · read " + utc(Date.parse(m.at) / 1000)}</small>
    </header>
    {m.fixture && <p className="mx-banner">Recorded devnet fixture · 7 Dec 2026</p>}
    <div className="mx-detail"><MarketTrade key={m.pda} market={m} fixture={m.fixture}/><MarketChart market={m}/></div>
    <MarketEvidence m={m}/><TradeHistory m={m}/>
  </>;
}
