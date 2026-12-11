// Decide what a record proves, from its memo and its evidence file. Pure; the CLI and its tests share it.
import {
  evidenceRef,
  parseMemo,
  sha256Hex,
  verifyGateRecord,
  verifyResolution,
  verifyVerdict,
  type Check,
  type PriceCandle,
  type RecordKind,
} from "@tenmon/core";

/** ListGate's devnet publisher: every ListGate memo is signed by this key (README, docs/DEPLOY.md). */
export const LISTGATE_PUBLISHER = "6ZRPW2RFyk9Qt8Hvhi61i6ay4HLNxsys1b1CkuB7Rg12";
/** Evidence storage started on this day; records before it have only their hash on chain. */
export const EVIDENCE_START_UTC = "2026-12-11T00:00:00Z";

export interface EvidenceFile {
  schema: string;
  kind: RecordKind;
  hash: string;
  canonical: string;
  summary?: Record<string, unknown>;
  memo: string;
  signature: string;
  network: string;
  createdAt: string;
  codeCommit: string;
  sources?: Record<string, unknown>;
}

export type Status = "VERIFIED" | "FAILED" | "PRE_EVIDENCE" | "NO_EVIDENCE" | "UNSUPPORTED";

export interface Report {
  status: Status;
  kind: RecordKind | null;
  headline: string;
  lines: Check[];
  notes: string[];
  warnings: string[];
}

export interface RecordInput {
  memoText: string;
  evidence: EvidenceFile | null;
  /** "chain": the memo was read from devnet; "file": offline, the memo comes from the evidence file. */
  from: "chain" | "file";
  signature?: string;
  signer?: string | null;
  blockTime?: number | null;
  evidenceUrl?: string;
  localCommit?: string | null;
}

const dateOf = (t: number | null | undefined) => (t ? new Date(t * 1000).toISOString().slice(0, 10) : "date unknown");
const line = (name: string, memo: string | null, recomputed: string | null): Check => ({ name, memo, recomputed, ok: memo !== null && memo === recomputed });

function candlesOf(e: EvidenceFile): PriceCandle[] | undefined {
  const c = e.sources?.candles;
  if (!Array.isArray(c)) return undefined;
  const ok = c.every((k) => typeof k === "object" && k !== null && Number.isFinite((k as PriceCandle).t) && Number.isFinite((k as PriceCandle).c));
  return ok ? (c as PriceCandle[]) : undefined;
}

export function checkRecord(r: RecordInput): Report {
  const memo = parseMemo(r.memoText);
  const ref = memo ? evidenceRef(memo) : null;
  if (!memo || !ref) {
    return { status: "UNSUPPORTED", kind: null, headline: "Not a ListGate memo.", lines: [], notes: [`memo: ${r.memoText}`], warnings: [] };
  }
  const lines: Check[] = [];
  const notes: string[] = [];
  const warnings: string[] = [];
  if (r.from === "chain" && r.signer !== undefined) lines.push(line("signed by ListGate's publisher", r.signer ?? null, LISTGATE_PUBLISHER));

  if (!r.evidence) {
    const before = r.blockTime != null && r.blockTime * 1000 < Date.parse(EVIDENCE_START_UTC);
    if (!ref.full || before) {
      const what = ref.hash === null ? "no input hash is on chain" : ref.full ? "only the hash is on chain" : `only a ${ref.hash.length * 4}-bit prefix of the hash is on chain`;
      return {
        status: "PRE_EVIDENCE",
        kind: ref.kind,
        headline: `Published before evidence storage (${dateOf(r.blockTime)}): ${what}; inputs were not kept.`,
        lines,
        notes: ["This record cannot be re-run. ListGate stores the exact input of every record published from 11 Dec 2026."],
        warnings,
      };
    }
    return { status: "NO_EVIDENCE", kind: ref.kind, headline: `No evidence file found${r.evidenceUrl ? ` at ${r.evidenceUrl}` : ""}.`, lines, notes, warnings };
  }

  const e = r.evidence;
  lines.push(line("evidence schema", e.schema, "listgate-evidence/1"));
  lines.push(line("evidence kind", e.kind, ref.kind));
  lines.push(line("evidence hash = sha256(stored input)", e.hash, sha256Hex(e.canonical)));
  if (r.from === "chain") {
    lines.push(line("memo in evidence = memo on chain", e.memo, r.memoText));
    if (r.signature) lines.push(line("signature in evidence", e.signature, r.signature));
  } else {
    notes.push("Offline (--file): the memo comes from the file. Run `pnpm verify <signature>` to compare it with the chain.");
  }

  let result: { checks: Check[]; mismatches: string[]; error?: string };
  if (ref.kind === "verdict") result = verifyVerdict({ memoText: r.memoText, canonical: e.canonical });
  else if (ref.kind === "market" || ref.kind === "flag" || ref.kind === "refuse") result = verifyGateRecord({ kind: ref.kind, memoText: r.memoText, canonical: e.canonical });
  else if (ref.kind === "resolve") {
    const candles = candlesOf(e);
    const v = verifyResolution({ memoText: r.memoText, canonical: e.canonical, ...(candles ? { candles } : {}) });
    notes.push(`Samples hash: ${v.hashNote}.`);
    if (v.samplesFromCandles !== null) {
      v.checks.push({ name: "samples follow from the stored CoinGecko candles", memo: "yes", recomputed: v.samplesFromCandles ? "yes" : "no", ok: v.samplesFromCandles });
    }
    result = v;
  } else {
    return { status: "UNSUPPORTED", kind: ref.kind, headline: `Re-running "${ref.kind}" records is not built yet.`, lines, notes, warnings };
  }
  lines.push(...result.checks.map((c) => (c.name === "hash" ? { ...c, name: "memo hash = sha256(stored input)" } : c)));
  if (result.error) notes.push(`The stored input could not be re-run: ${result.error}`);
  if (result.mismatches.includes("canonical_form")) {
    lines.push({ name: "stored input is in canonical form", memo: "yes", recomputed: "no", ok: false });
  }
  if (lines.some((l) => l.name === "memo hash = sha256(stored input)" && !l.ok)) {
    notes.push("The stored input does not hash to the hash on chain: it is not the input that was published (changed, or a different record).");
  }

  if (r.localCommit && e.codeCommit && !r.localCommit.startsWith(e.codeCommit) && !e.codeCommit.startsWith(r.localCommit)) {
    warnings.push(`The record was produced by ListGate commit ${e.codeCommit.slice(0, 12)}; you are on ${r.localCommit.slice(0, 12)}. If the math changed in between, a number can differ.`);
  }
  const ok = lines.every((l) => l.ok);
  return {
    status: ok ? "VERIFIED" : "FAILED",
    kind: ref.kind,
    headline: ok ? `Re-run matches: every number in the ${ref.kind} memo was recomputed from the stored input.` : `Re-run does NOT match the ${ref.kind} memo.`,
    lines,
    notes,
    warnings,
  };
}
