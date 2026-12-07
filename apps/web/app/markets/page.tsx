import { kickKeeper } from "@/lib/keeper";
import { marketViews, registry, type MarketView } from "@/lib/markets";

export const dynamic = "force-dynamic";

function left(s: number): string {
  if (s <= 0) return "ended";
  if (s < 120) return `${s} s left`;
  if (s < 7200) return `${Math.round(s / 60)} min left`;
  return `${Math.round(s / 3600)} h left`;
}

function status(m: MarketView): { label: string; cls: string } {
  if (m.resolved) return { label: `Resolved ${m.winner?.toUpperCase() ?? ""}`, cls: "PASS" };
  if (m.secondsLeft <= 0) return { label: "Awaiting resolution", cls: "WARN" };
  return { label: left(m.secondsLeft), cls: "FAIL" };
}

export default async function Markets() {
  kickKeeper(); // resolve ended markets and keep a few open (after the response); T-18 replaces this page
  let views: MarketView[] = [];
  let err: string | null = null;
  try {
    const reg = await registry();
    views = await marketViews(reg.markets.slice(0, 40), reg.resolutions);
  } catch (e) {
    err = (e as Error).message.replace(/api-key=[^&\s]+/g, "api-key=***");
  }
  const open = views.filter((m) => !m.resolved && m.secondsLeft > 0).length;

  return (
    <main className="page">
      <section className="sechd" style={{ padding: "24px 0 32px" }}>
        <h1 className="h2" data-reveal>
          TenMon Markets
          <span className="l2">that are expensive to fake</span>
        </h1>
        <p data-reveal style={{ ["--d" as string]: "150ms" }}>
          Price prediction markets on new Solana coins, running on PREDICT&apos;s pm-AMM. Each market&apos;s liquidity is capped
          by TenMon&apos;s gate, and TenMon resolves it from a 30-sample median of the coin&apos;s price, with the evidence on
          Solana. Devnet, test dollars (tUSD).
        </p>
      </section>

      <div className="mk-how">
        <div><b>1 · Sized by the gate</b><span>Deposit = what faking the resolution costs ÷ 3. If that is under $5, TenMon refuses to open it.</span></div>
        <div><b>2 · Traded on pm-AMM</b><span>A burner wallet in your browser buys YES or NO. Free test tUSD, one click.</span></div>
        <div><b>3 · Resolved by a median</b><span>30 prices, 15 s apart, before the end. A manipulator must hold 16 of them, about 4 minutes.</span></div>
      </div>

      {err ? <div className="err" style={{ marginTop: 24 }}>Devnet read failed: {err}</div> : null}
      {!err && views.length === 0 ? (
        <div className="card" style={{ marginTop: 24 }}>No markets yet. Open one from any coin&apos;s page: “Open a gated market”.</div>
      ) : null}

      {views.length > 0 ? (
        <>
          <p className="label sm muted" style={{ margin: "28px 0 10px" }}>
            {views.length} markets · {open} open · registry read from Solana devnet memos
          </p>
          <div className="mk-grid">
            {views.map((m) => {
              const st = status(m);
              return (
                <a key={m.pda} className="mk-card" href={`/markets/${m.pda}`}>
                  <div className="mk-top">
                    <span className={`pill ${st.cls}`}>{st.label}</span>
                    <span className="label sm muted">{m.sym}</span>
                  </div>
                  <div className="mk-q">{m.name || `Will ${m.sym} be above $${m.strike}?`}</div>
                  <div className="mk-nums">
                    <div><span>YES</span><b>{m.yesPrice !== null && !m.resolved ? `${Math.round(m.yesPrice * 100)}%` : m.resolved ? (m.winner === "yes" ? "won" : "lost") : "—"}</b></div>
                    <div><span>Liquidity cap</span><b>{m.dep} tUSD</b></div>
                    <div><span>To fake it</span><b>${m.cost}</b></div>
                  </div>
                </a>
              );
            })}
          </div>
        </>
      ) : null}
    </main>
  );
}
