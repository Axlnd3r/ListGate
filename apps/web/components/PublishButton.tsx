"use client";
import { useState } from "react";

type Result = { signature: string; explorer: string; publisher: string; memo: string; hash: string; canonicalInput: string } | { error: string };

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
    <div className="card">
      <p style={{ marginTop: 0 }}>
        Write this verdict to <b>Solana devnet</b> as an SPL Memo. TenMon re-reads the pool, recomputes the report on the
        server, and signs a memo holding the verdict and the assumptions hash. Anyone with the inputs file can check{" "}
        <span className="mono">sha256(inputs) = hash</span>.
      </p>
      <button onClick={publish} disabled={busy}>
        {busy ? "Publishing…" : "Publish verdict to devnet"}
      </button>
      {res && "error" in res ? <p className="error card small">{res.error}</p> : null}
      {res && "signature" in res ? (
        <div className="small" style={{ marginTop: 12 }}>
          <p>
            Published. Transaction: <a href={res.explorer}>{res.signature.slice(0, 16)}…</a> (devnet explorer)
          </p>
          <p className="mono">{res.memo}</p>
          <p>
            <a
              download={`tenmon-inputs-${res.hash.slice(0, 12)}.json`}
              href={`data:application/json;charset=utf-8,${encodeURIComponent(res.canonicalInput)}`}
            >
              Download the exact inputs (canonical JSON)
            </a>{" "}
            · check with <span className="mono">sha256sum</span>; it must equal the hash in the memo.
          </p>
        </div>
      ) : null}
    </div>
  );
}
