"use client";
// "Tamper with one number": copy the stored input, change one value by +1%, and run the same checks in the browser.
// The hash on chain no longer matches, so the record is REFUSED; it also shows what the fake input would have said
// had anyone trusted it. Nothing is written anywhere.
import {
  D,
  canonicalJson,
  parseGateInput,
  sha256Hex,
  verifyGateRecord,
  verifyResolution,
  verifyVerdict,
  type Check,
  type RecordKind,
} from "@tenmon/core";
import { useState } from "react";

interface Outcome {
  field: string;
  before: string;
  after: string;
  onChainHash: string;
  tamperedHash: string;
  hashOk: boolean;
  trusted: { name: string; real: string | null; fake: string | null }[];
  error?: string;
}

const COMPARE: Record<string, string> = {
  verdict: "verdict",
  max_safe_usd: "largest safe size (USD)",
  cost: "cost to fake (USD)",
  safe: "largest safe market (USD)",
  median: "median price (USD)",
  outcome: "outcome",
};

function tamper(kind: RecordKind, memoText: string, canonical: string): Outcome {
  let field: string, before: string, after: string, fake: string;
  if (kind === "resolve") {
    // One sample's price, +1%. Samples are "<unix seconds>:<price>" joined by commas.
    const parts = canonical.split(",");
    const i = Math.floor(parts.length / 2);
    const [at, price] = parts[i]!.split(":") as [string, string];
    before = price;
    after = new D(price).times("1.01").toFixed();
    parts[i] = `${at}:${after}`;
    fake = parts.join(",");
    field = `sample ${i + 1} of ${parts.length} (t=${at}) price`;
  } else {
    const input = parseGateInput(canonical);
    const q = input.pool.quoteReserve;
    before = q.value.toFixed();
    after = q.value.times("1.01").toFixed();
    fake = canonicalJson({ ...input, pool: { ...input.pool, quoteReserve: { ...q, value: new D(after) } } });
    field = "pool.quoteReserve.value";
  }
  let checks: Check[];
  let real: Check[];
  if (kind === "verdict") {
    checks = verifyVerdict({ memoText, canonical: fake }).checks;
    real = verifyVerdict({ memoText, canonical }).checks;
  } else if (kind === "market" || kind === "flag" || kind === "refuse") {
    checks = verifyGateRecord({ kind, memoText, canonical: fake }).checks;
    real = verifyGateRecord({ kind, memoText, canonical }).checks;
  } else {
    checks = verifyResolution({ memoText, canonical: fake }).checks;
    real = verifyResolution({ memoText, canonical }).checks;
  }
  const hash = checks.find((c) => c.name === "hash");
  const trusted = checks
    .filter((c) => c.name in COMPARE)
    .map((c) => ({ name: COMPARE[c.name]!, real: real.find((r) => r.name === c.name)?.recomputed ?? null, fake: c.recomputed }));
  return {
    field,
    before,
    after,
    onChainHash: hash?.memo ?? "",
    tamperedHash: kind === "resolve" && (hash?.memo?.length ?? 0) === 32 ? sha256Hex(fake).slice(0, 32) : sha256Hex(fake),
    hashOk: hash?.ok ?? false,
    trusted,
  };
}

export function TamperButton({ kind, memoText, canonical }: { kind: RecordKind; memoText: string; canonical: string }) {
  const [out, setOut] = useState<Outcome | null>(null);
  function run() {
    try {
      setOut(tamper(kind, memoText, canonical));
    } catch (e) {
      setOut({ field: "", before: "", after: "", onChainHash: "", tamperedHash: "", hashOk: false, trusted: [], error: (e as Error).message });
    }
  }
  return (
    <div>
      <p className="small fg2" style={{ marginTop: 0 }}>
        Change one number in the stored input by +1% and re-run it here, in your browser. Nothing is written.
      </p>
      <button className="btn" onClick={run}>Tamper with one number</button>
      {out?.error ? <p className="toast" style={{ color: "var(--citrine)" }}>Could not tamper: {out.error}</p> : null}
      {out && !out.error ? (
        <div className="toast">
          <p style={{ margin: "0 0 8px" }}>
            <span className="vstatus FAILED">{out.hashOk ? "NOT REFUSED (bug)" : "REFUSED"}</span>{" "}
            {out.hashOk ? "The changed input still matched the hash. Please report this." : "The changed input no longer hashes to the hash on chain."}
          </p>
          <div className="kv"><span className="muted">Changed</span><span className="mono xs">{out.field}</span></div>
          <div className="kv"><span className="muted">From → to</span><span className="mono xs" style={{ wordBreak: "break-all" }}>{out.before} → {out.after}</span></div>
          <div className="kv"><span className="muted">Hash on chain</span><span className="mono xs" style={{ wordBreak: "break-all" }}>{out.onChainHash}</span></div>
          <div className="kv"><span className="muted">Hash of the fake</span><span className="mono xs" style={{ wordBreak: "break-all", color: "var(--citrine)" }}>{out.tamperedHash}</span></div>
          {out.trusted.length > 0 ? (
            <>
              <p className="xs muted" style={{ margin: "12px 0 4px" }}>Had anyone trusted the fake input, it would have said:</p>
              <div className="vscroll">
                <table className="vtable">
                  <thead><tr><th>Value</th><th>Real input</th><th>Fake input</th></tr></thead>
                  <tbody>
                    {out.trusted.map((t) => (
                      <tr key={t.name}><td>{t.name}</td><td className="mono">{t.real ?? "—"}</td><td className="mono" style={{ color: t.real !== t.fake ? "var(--citrine)" : undefined }}>{t.fake ?? "—"}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="xs muted" style={{ margin: "6px 0 0" }}>A small change can leave the headline the same; the hash still catches it.</p>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
