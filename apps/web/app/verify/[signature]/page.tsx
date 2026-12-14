import type { Metadata } from "next";
import { COINGECKO_ATTRIBUTION } from "@tenmon/data/coingecko";
import { published } from "@/lib/records";
import { TamperButton } from "@/components/TamperButton";
import { SIGNATURE, verifySignature } from "@/lib/verify-service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Re-run a record — ListGate" };

const STATUS_TEXT: Record<string, string> = {
  VERIFIED: "VERIFIED",
  FAILED: "DOES NOT MATCH",
  PRE_EVIDENCE: "INPUTS NOT KEPT",
  NO_EVIDENCE: "NO EVIDENCE FOUND",
  UNSUPPORTED: "NOT SUPPORTED",
};

const KIND_TEXT: Record<string, string> = {
  verdict: "verdict",
  market: "market sizing",
  flag: "flag (buys stopped)",
  refuse: "refusal",
  resolve: "resolution",
  measure: "measurement",
};

// A different deployed commit is normal on the web (the record says which commit made it); shown as a note, not a warning.
const isCommitNote = (w: string) => w.startsWith("The record was produced by ListGate commit");

const utc = (t: number | null | undefined) => (t ? `${new Date(t * 1000).toISOString().replace("T", " ").slice(0, 19)} UTC` : "time unknown");

export default async function VerifyRecordPage({ params }: { params: Promise<{ signature: string }> }) {
  const { signature } = await params;
  if (!SIGNATURE.test(signature)) {
    return (
      <main className="page">
        <div className="err">
          <h2>Not a Solana transaction signature</h2>
          <p className="mono xs" style={{ wordBreak: "break-all" }}>{signature}</p>
          <p><a href="/verify">Paste a devnet signature</a></p>
        </div>
      </main>
    );
  }
  const v = await verifySignature(signature);
  const r = v.report;
  const e = v.evidence;
  const explorer = `https://explorer.solana.com/tx/${signature}?cluster=devnet`;
  const tamperable = e && r && (r.status === "VERIFIED" || r.status === "FAILED") && v.kind && v.kind !== "measure";

  return (
    <main className="page">
      <div className="poolhead">
        <div>
          <div className="eyebrow">Re-run a ListGate record{v.kind ? ` · ${KIND_TEXT[v.kind]}` : ""}</div>
          <h1 style={{ marginTop: 8 }}>
            <span className={`vstatus ${r?.status ?? "FAILED"}`}>{r ? STATUS_TEXT[r.status] : "NOT READ"}</span>
          </h1>
        </div>
      </div>
      <p className="fg2" style={{ maxWidth: 820 }}>{v.error ?? r?.headline}</p>
      {r?.status === "VERIFIED" && v.chain?.memo?.startsWith("tenmon:v1 ") && (
        <p className="small fg2">
          This legacy memo rounded the estimated limit to the nearest cent. The last passing amount can be one cent lower.
          {signature === published[0].signature && <> <a className="lime" href="/simulate">Check the passing limit →</a></>}
        </p>
      )}

      <section style={{ paddingTop: 8 }}>
        <div className="card">
          <h3>On chain (devnet)</h3>
          <div className="kv"><span className="muted">Transaction</span><span className="mono xs" style={{ wordBreak: "break-all" }}><a href={explorer} target="_blank" rel="noreferrer">{signature}</a></span></div>
          {v.chain ? (
            <>
              <div className="kv"><span className="muted">Time</span><span className="xs">{utc(v.chain.blockTime)}</span></div>
              <div className="kv"><span className="muted">Signed by</span><span className="mono xs" style={{ wordBreak: "break-all" }}>{v.chain.signer ?? "unknown"}</span></div>
            </>
          ) : null}
          {v.chain?.memo ? <p className="mono xs" style={{ margin: "12px 0 0", wordBreak: "break-all", color: "var(--fg)" }}>{v.chain.memo}</p> : null}
        </div>
      </section>

      {r && r.lines.length > 0 ? (
        <section style={{ paddingTop: 16 }}>
          <div className="card">
            <h3>Every number, re-run</h3>
            <p>The stored input is hashed again and recomputed with ListGate&apos;s open-source core, then compared with what was published.</p>
            <div className="vscroll">
              <table className="vtable">
                <thead><tr><th>Check</th><th>On record</th><th>Re-run</th><th>OK</th></tr></thead>
                <tbody>
                  {r.lines.map((l, i) => (
                    <tr key={`${l.name}-${i}`}>
                      <td>{l.name}</td>
                      <td className="mono">{l.memo ?? "—"}</td>
                      <td className="mono">{l.recomputed ?? "—"}</td>
                      <td className={l.ok ? "" : "bad"}>{l.ok ? "✓" : "✗ mismatch"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {r.warnings.filter((n) => !isCommitNote(n)).map((n) => <p key={n} className="small" style={{ margin: "12px 0 0", color: "var(--blue)" }}><b>Warning.</b> {n}</p>)}
            {[...r.notes, ...r.warnings.filter(isCommitNote)].map((n) => <p key={n} className="xs" style={{ margin: "10px 0 0" }}>{n}</p>)}
          </div>
        </section>
      ) : r ? (
        <section style={{ paddingTop: 16 }}>
          <div className="card">{r.notes.map((n) => <p key={n} className="small">{n}</p>)}</div>
        </section>
      ) : null}

      <section style={{ paddingTop: 16 }}>
        <div className="grid3">
          <div className="card">
            <h3>Evidence</h3>
            {e ? (
              <>
                <div className="kv"><span className="muted">File</span><span className="xs"><a href={v.evidenceUrl!} target="_blank" rel="noreferrer">GitHub ↗</a></span></div>
                <div className="kv"><span className="muted">Stored</span><span className="xs">{e.createdAt}</span></div>
                <div className="kv">
                  <span className="muted">Made by commit</span>
                  <span className="mono xs">{/^[0-9a-f]{7,40}$/.test(e.codeCommit) ? <a href={`https://github.com/Axlnd3r/ListGate/commit/${e.codeCommit}`} target="_blank" rel="noreferrer">{e.codeCommit.slice(0, 12)}</a> : e.codeCommit}</span>
                </div>
                <div className="kv"><span className="muted">This server runs</span><span className="mono xs">{v.serverCommit.slice(0, 12)}</span></div>
                <details style={{ marginTop: 10 }}>
                  <summary className="xs">Stored input ({e.canonical.length.toLocaleString("en-US")} characters, exactly what was hashed)</summary>
                  <pre className="mono xs vpre">{e.canonical}</pre>
                </details>
              </>
            ) : (
              <p className="small">{v.evidenceUrl ? `No file at ${v.evidenceUrl}.` : "No evidence file for this record."}</p>
            )}
          </div>
          <div className="card">
            <h3>Re-run locally</h3>
            <p>No keys, no environment. Node 24 and pnpm:</p>
            <pre className="mono xs vpre">{`git clone https://github.com/Axlnd3r/ListGate
cd ListGate && pnpm install
pnpm verify ${signature}`}</pre>
            <p className="xs">Exit code 0 when every check matches, 1 otherwise.</p>
          </div>
          <div className="card">
            <h3>Tamper with one number</h3>
            {tamperable ? (
              <TamperButton kind={v.kind!} memoText={v.chain!.memo!} canonical={e!.canonical} />
            ) : (
              <p className="small">Needs a stored input. Records published before 11 Dec 2026 kept only their hash.</p>
            )}
          </div>
        </div>
      </section>

      <p className="xs muted" style={{ marginTop: 16 }}>
        Checked {v.checkedAt.replace("T", " ").slice(0, 19)} UTC. Devnet RPC and the public evidence repository only. Inputs include prices from CoinGecko:{" "}
        <a href={COINGECKO_ATTRIBUTION.url}>{COINGECKO_ATTRIBUTION.text}</a>. <a href="/verify">Re-run another record</a>
      </p>
    </main>
  );
}
