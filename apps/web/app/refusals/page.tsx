import type { Metadata } from "next";
import { COINGECKO_ATTRIBUTION } from "@tenmon/data/coingecko";
import { MIN_DEPOSIT, registry } from "@/lib/markets";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Refusals — ListGate" };

const utc = (t: number | null) => (t ? `${new Date(t * 1000).toISOString().replace("T", " ").slice(0, 16)} UTC` : "—");
const short = (s: string) => `${s.slice(0, 4)}…${s.slice(-4)}`;

// The ways ListGate says "no" without a memo. Each is a rule in the code, named so it can be checked.
const OTHER_NOS: { when: string; what: string; where: string }[] = [
  { when: "No safe size", what: "The gate finds the largest safe market below the minimum: /api/markets answers HTTP 422 with the cost and safe size, and the keeper publishes a refusal memo (listed above). No market, no rent.", where: "apps/web/lib/markets.ts (createGatedMarket)" },
  { when: "A data source fails", what: "Mainnet RPC or CoinGecko does not answer: HTTP 502 and no numbers at all. ListGate never falls back to stale or made-up data.", where: "apps/web/lib/gate-service.ts (GateSourceError)" },
  { when: "Pool younger than 1 hour", what: "The keeper does not open markets on pools under 60 minutes old (on 8 Dec two copy-ticker pools were drained within 90 minutes of creation). Age is a filter, not a guarantee; the re-check is the safety.", where: "KEEPER_MIN_POOL_AGE_SECS, apps/web/lib/keeper.ts" },
  { when: "Quiet pool", what: "When a market is sized: under 60 trades in the pool's last 15 minutes (CoinGecko), nobody may push a faked price back, so the gate prices one push held with no correction (the cost of faking a spot read), never the cheaper headline. The 60 is an assumed threshold: on 11 Dec, busy pools corrected 80% of 5%+ pushes within 7 s, but only 2 quiet pools were in the sample, too few to test where the line belongs (see /measured).", where: "ACTIVE_TRADES_15M, apps/web/lib/markets.ts (pricedGate)" },
  { when: "Copy tickers", what: "One pool per ticker: the keeper uses only the deepest pool of each symbol and never a symbol that already has an open market.", where: "apps/web/lib/keeper.ts" },
  { when: "Not a PumpSwap pool", what: "ListGate v1 prices constant-product PumpSwap pools only; any other pool gets HTTP 400 and no number.", where: "packages/data/src/pumpswap/reader.ts (NotPumpSwapPoolError)" },
];

export default async function RefusalsPage() {
  let reg: Awaited<ReturnType<typeof registry>> | null = null;
  let error: string | null = null;
  try {
    reg = await registry();
  } catch (e) {
    error = (e as Error).message.replace(/api-key=[^&\s]+/g, "api-key=***");
  }
  const bySym = new Map((reg?.markets ?? []).map((m) => [m.pda, m]));
  const refusals = [...(reg?.refusals ?? [])].sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
  const flags = [...(reg?.flags.values() ?? [])].sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
  const noResolve = [...(reg?.resolutions.values() ?? [])].filter((r) => r.outcome === "none");

  return (
    <main className="page">
      <div className="poolhead">
        <div>
          <div className="eyebrow">Refusals</div>
          <h1 style={{ marginTop: 8 }}>When ListGate said no</h1>
        </div>
      </div>
      <p className="fg2" style={{ maxWidth: 820 }}>
        A gate is only useful if it refuses. Every refusal and every stopped market below is a memo on Solana devnet,
        signed by ListGate&apos;s publisher, with the cost to fake the price and the payout at that moment.
      </p>

      {error ? (
        <div className="err" style={{ marginTop: 24 }}>
          <h2>Devnet RPC failed</h2>
          <p>{error}</p>
          <p>No list is shown: ListGate never fills it from a cache or made-up data.</p>
        </div>
      ) : (
        <>
          <section style={{ paddingTop: 24 }}>
            <div className="card">
              <h3>Markets refused ({refusals.length})</h3>
              <p>
                The gate found no safe size: faking the resolution cost less than {MIN_DEPOSIT * 3} USD, so the largest safe
                market (cost ÷ 3) was under the {MIN_DEPOSIT} tUSD minimum. Memo <span className="mono">tenmon:refuse:v1</span>.
              </p>
              {refusals.length === 0 ? <p className="small">None yet.</p> : (
                <div className="vscroll">
                  <table className="vtable">
                    <thead><tr><th>Time</th><th>Coin</th><th>Pool</th><th>Move</th><th>Cost to fake</th><th>Largest safe market</th><th /></tr></thead>
                    <tbody>
                      {refusals.map((r) => (
                        <tr key={r.sig}>
                          <td className="xs">{utc(r.at)}</td>
                          <td>{r.sym}</td>
                          <td className="xs"><a href={`/pool/${r.pool}`}>{short(r.pool)}</a></td>
                          <td>{r.targetBps ? `${(r.targetBps / 100).toFixed(0)}%` : "—"}</td>
                          <td>${r.cost}</td>
                          <td>${r.safe} <span className="xs muted">&lt; {MIN_DEPOSIT} min</span></td>
                          <td><a className="rerun" href={`/verify/${r.sig}`}>Re-run</a></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

          <section style={{ paddingTop: 16 }}>
            <div className="card">
              <h3>Buys stopped on open markets ({flags.length})</h3>
              <p>
                The gate is re-run on the pool while a market is open. When faking the resolution became cheaper than what
                the market could pay out (FAIL), ListGate published a flag and stopped building new buys; sells and claims
                stayed open. Memo <span className="mono">tenmon:flag:v2</span> with verdict FAIL (WARN flags only warn and are not listed).
              </p>
              {flags.length === 0 ? <p className="small">None yet.</p> : (
                <div className="vscroll">
                  <table className="vtable">
                    <thead><tr><th>Time</th><th>Market</th><th>Cost to fake</th><th>Could pay out</th><th>Mainnet slot</th><th /></tr></thead>
                    <tbody>
                      {flags.map((f) => {
                        const m = bySym.get(f.pda);
                        return (
                          <tr key={f.sig}>
                            <td className="xs">{utc(f.at)}</td>
                            <td><a href={`/markets/${f.pda}`}>{m?.sym ?? short(f.pda)}</a></td>
                            <td>${f.cost}</td>
                            <td>{f.vault} tUSD</td>
                            <td className="xs">{f.slot ? f.slot.toLocaleString("en-US") : "—"}</td>
                            <td><a className="rerun" href={`/verify/${f.sig}`}>Re-run</a></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
          <section style={{ paddingTop: 16 }}>
            <div className="card">
              <h3>Resolutions refused ({noResolve.length})</h3>
              <p>
                From 11 Dec 2026: when the pool (almost) stopped trading before a market ended, its 30 samples reuse one or a
                few stale CoinGecko candles and the median protects nothing. ListGate then picks no winner and publishes the
                refusal (memo <span className="mono">tenmon:noresolve:v1</span>). Rule: at most 3 distinct candles, or a candle
                5+ minutes older than its sample, with fewer than the 16 the median needs (a policy, not a measurement).
                pm-AMM has no void outcome, so such a market stays unresolved. The Bichon market of 8 Dec was resolved
                before this rule, on one stale candle; its re-run carries a thin-data warning.
              </p>
              {noResolve.length === 0 ? <p className="small">None yet.</p> : (
                <div className="vscroll">
                  <table className="vtable">
                    <thead><tr><th>Market</th><th>Distinct candles</th><th>Oldest sample age</th><th>Strike</th><th /></tr></thead>
                    <tbody>
                      {noResolve.map((r) => (
                        <tr key={r.sig}>
                          <td><a href={`/markets/${r.pda}`}>{bySym.get(r.pda)?.sym ?? short(r.pda)}</a></td>
                          <td>{r.refused?.candles ?? "—"}</td>
                          <td>{r.refused ? `${Math.round(r.refused.maxAgeSec / 60)} min` : "—"}</td>
                          <td>${r.strike}</td>
                          <td><a className="rerun" href={`/verify/${r.sig}`}>Re-run</a></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
          <p className="xs muted" style={{ marginTop: 10 }}>
            Devnet RPC · memos by the publisher 6ZRPW2RF…Rg12 (newest 1,000 transactions) · costs are computed estimates at the time
            of each memo. Records before 11 Dec 2026 kept only their hash; Re-run says so plainly.
          </p>
        </>
      )}

      <section style={{ paddingTop: 16 }}>
        <div className="card">
          <h3>The other ways ListGate says no</h3>
          <div className="vscroll">
            <table className="vtable">
              <thead><tr><th>When</th><th>What happens</th><th>Where in the code</th></tr></thead>
              <tbody>
                {OTHER_NOS.map((n) => (
                  <tr key={n.when}><td>{n.when}</td><td className="memo small">{n.what}</td><td className="mono xs memo">{n.where}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <p className="xs muted" style={{ marginTop: 16 }}>
        Costs use pool reserves read from mainnet and quote prices and trade counts from CoinGecko:{" "}
        <a href={COINGECKO_ATTRIBUTION.url}>{COINGECKO_ATTRIBUTION.text}</a>.
      </p>
    </main>
  );
}
