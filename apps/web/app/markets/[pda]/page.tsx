import { LiveChart } from "@/components/LiveChart";
import { MarketTrade } from "@/components/MarketTrade";
import { getMarket, PM_AMM_PROGRAM_ID, TUSD_MINT } from "@/lib/markets";

export const dynamic = "force-dynamic";

const ex = (kind: "tx" | "address", id: string) => `https://explorer.solana.com/${kind}/${id}?cluster=devnet`;

export default async function MarketPage({ params }: { params: Promise<{ pda: string }> }) {
  const { pda } = await params;
  let m;
  try {
    m = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(pda) ? await getMarket(pda) : null;
  } catch (e) {
    return (
      <main className="page">
        <div className="err">Devnet read failed: {(e as Error).message.replace(/api-key=[^&\s]+/g, "api-key=***")}</div>
      </main>
    );
  }
  if (!m) {
    return (
      <main className="page">
        <div className="err">Not a TenMon market. <a href="/markets">All markets →</a></div>
      </main>
    );
  }
  const ended = m.secondsLeft <= 0;
  const open = !ended && !m.resolved;
  const yes = m.yesPrice !== null ? Math.round(m.yesPrice * 100) : null;
  const strikeMult = m.targetBps; // bps distance from spot at creation

  return (
    <main className="page">
      <p className="label sm muted">
        <a href="/markets">TenMon Markets</a> · {m.sym} · devnet
      </p>
      <h1 className="mk-title">{m.name || `Will ${m.sym} be above $${m.strike}?`}</h1>
      <p className="xs muted mono" style={{ marginTop: 6 }}>
        market <a href={ex("address", m.pda)}>{m.pda.slice(0, 8)}…</a> · program <a href={ex("address", PM_AMM_PROGRAM_ID.toBase58())}>pm-AMM</a> · collateral{" "}
        <a href={ex("address", TUSD_MINT.toBase58())}>tUSD</a> · <a href={ex("tx", m.createdSig)}>created + announced</a>
      </p>

      <div className="heroGrid">
        <div className="card">
          <div className="mk-big">
            <div>
              <div className="label sm muted">YES chance</div>
              <div className="mk-pct">{m.resolved ? (m.winner === "yes" ? "YES won" : "NO won") : yes !== null ? `${yes}%` : "—"}</div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div className="label sm muted">{m.resolved ? "Resolved" : ended ? "Ended" : "Ends in"}</div>
              <div className="mk-left">
                {m.resolved || ended ? new Date(m.end * 1000).toISOString().slice(11, 16) + " UTC" : `${Math.floor(m.secondsLeft / 60)}m ${m.secondsLeft % 60}s`}
              </div>
            </div>
          </div>
          <MarketTrade pda={m.pda} open={open} ended={ended} resolved={m.resolved} winner={m.winner} />
        </div>

        <div className="card verdictBox">
          <div>
            <div className="label sm muted">Sized by TenMon&apos;s gate</div>
            <div className="kv"><span className="muted">Strike vs price at creation</span><span>{(strikeMult / 100).toFixed(1)}% away</span></div>
            <div className="kv"><span className="muted">Cost to fake the resolution</span><span className="lime">${m.cost}</span></div>
            <div className="kv"><span className="muted">Largest safe market (÷ 3)</span><span>${m.safe}</span></div>
            <div className="kv"><span className="muted">Liquidity deposited</span><span>{m.dep} tUSD</span></div>
            <div className="kv"><span className="muted">In the vault now</span><span>{m.vaultTusd !== null ? `${m.vaultTusd.toFixed(2)} tUSD` : "—"}</span></div>
            <div className="kv"><span className="muted">Gate hash</span><span className="mono xs">{m.hash}</span></div>
          </div>
          <div>
            <div className="label sm muted">Resolution</div>
            {m.resolution ? (
              <>
                <div className="kv"><span className="muted">Median of {m.resolution.n} samples</span><span>${m.resolution.median}</span></div>
                <div className="kv"><span className="muted">Strike</span><span>${m.resolution.strike}</span></div>
                <div className="kv"><span className="muted">Outcome</span><span className="lime">{m.resolution.outcome.toUpperCase()}</span></div>
                <div className="kv"><span className="muted">Evidence</span><span><a href={ex("tx", m.resolution.sig)}>memo on Solana</a></span></div>
              </>
            ) : (
              <p className="small fg2" style={{ margin: "8px 0 0" }}>
                After the end, TenMon samples the coin&apos;s price 30 times, 15 s apart, from CoinGecko 15-second candles of its
                PumpSwap pool (last completed candle at each time), takes the median, and resolves YES if it is above the
                strike. A manipulator must hold 16 of the 30 samples, about 4 minutes. The samples&apos; hash is written to Solana.
              </p>
            )}
          </div>
        </div>
      </div>

      <section style={{ paddingTop: 16 }}>
        <div className="card">
          <LiveChart pool={m.pool} bands={[]} />
          <p className="xs muted" style={{ margin: "10px 0 0" }}>
            The coin behind this market: <a href={`/pool/${m.pool}`}>full TenMon analysis of its pool →</a>
          </p>
        </div>
      </section>
    </main>
  );
}
