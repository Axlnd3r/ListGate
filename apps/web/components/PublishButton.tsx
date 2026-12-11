"use client";
import { useState } from "react";

type Ok = { signature: string; explorer: string; publisher: string; memo: string; hash: string; canonicalInput: string; evidence?: { persisted: boolean; reason?: string } };
type Result = Ok | { error: string };

export function PublishButton({ query }: { query: string }) {
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Result | null>(null);

  async function publish() {
    setBusy(true);
    setRes(null);
    try {
      const r = await fetch(`/api/publish?${query}`, { method: "POST" });
      setRes((await r.json()) as Result);
    } catch {
      setRes({ error: "Network error." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <p className="small fg2" style={{ marginTop: 0 }}>
        ListGate re-reads the pool, recomputes on the server, and writes the verdict with the sha256 of its exact inputs to
        Solana devnet (SPL Memo).
      </p>
      <button className="btn" onClick={publish} disabled={busy}>
        {busy ? "Publishing…" : "Publish to devnet"}
      </button>
      {res && "error" in res ? <p className="toast" style={{ color: "var(--fail)" }}>{res.error}</p> : null}
      {res && "signature" in res ? (
        <div className="toast">
          <p style={{ margin: "0 0 6px" }}>
            <span className="ok">✓ Published</span> ·{" "}
            <a href={res.explorer} target="_blank" rel="noreferrer">
              view tx {res.signature.slice(0, 8)}…
            </a>
          </p>
          <p className="mono xs muted" style={{ margin: "0 0 6px", wordBreak: "break-all" }}>{res.memo}</p>
          <p style={{ margin: "0 0 6px" }}>
            <a href={`/verify/${res.signature}`}>Re-run this verdict →</a>
            {res.evidence && !res.evidence.persisted ? <span className="xs muted"> · inputs not stored ({res.evidence.reason}), so only the download below can re-run it</span> : null}
          </p>
          <a
            className="xs"
            download={`listgate-inputs-${res.hash.slice(0, 12)}.json`}
            href={`data:application/json;charset=utf-8,${encodeURIComponent(res.canonicalInput)}`}
          >
            Download inputs → sha256 must equal the hash
          </a>
        </div>
      ) : null}
    </div>
  );
}
