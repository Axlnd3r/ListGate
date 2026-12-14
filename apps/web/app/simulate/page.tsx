import type { Metadata } from "next";
import { RiskSimulator } from "@/components/RiskSimulator";
import { TamperButton } from "@/components/TamperButton";
import record from "@/lib/fixtures/figure-verdict.json";
import { verifiedFigure } from "@/lib/simulation";

export const metadata: Metadata = { title: "Position simulator — ListGate" };

export default function SimulatorPage() {
  if (!verifiedFigure(record)) {
    return <main className="page"><h1>Replay unavailable</h1><p>The saved Figure record failed verification. No estimate is shown.</p></main>;
  }
  return (
    <main className="page">
      <div className="eyebrow">Historical replay · PumpSwap · 11 Dec 2026</div>
      <h1 style={{ margin: "10px 0", letterSpacing: "-.045em", fontSize: "clamp(30px, 4vw, 48px)", lineHeight: 1.1 }}>Figure / SOL position simulator</h1>
      <p className="fg2" style={{ maxWidth: 820 }}>
        Change the position limit or remove liquidity. Compare the cost of moving the reference price with the potential payout.
        This replay runs locally and cannot open or publish a market.
      </p>
      <RiskSimulator canonical={record.canonical} historical />
      <section style={{ paddingTop: 24 }}>
        <div className="card">
          <h3>Why does the original memo show a different cent?</h3>
          <p className="small fg2" data-source="computed" data-at="slot 480028573" data-exactness="assumed">
            The original keeper median estimate rounded to $603.73. At the saved depth, $603.72 still passes
            and $603.73 returns WARN. New verdicts round the limit down. The saved record stays unchanged.
          </p>
          <a href={`/verify/${record.signature}`} className="lime small">Verify the original on Solana devnet ↗</a>
          <h3 style={{ marginTop: 26 }}>Test the original evidence</h3>
          <TamperButton kind="verdict" memoText={record.memo} canonical={record.canonical} />
        </div>
      </section>
    </main>
  );
}
