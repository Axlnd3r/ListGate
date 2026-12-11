// Server side of /verify: the same checks as `pnpm verify <signature>` (packages/verify), run on the server.
// Reads only public data: a devnet transaction and the public evidence repo. No keys are needed or used.
import "server-only";
import { evidenceRef, parseMemo, type RecordKind } from "@tenmon/core";
import { DEFAULT_DEVNET_RPC, evidenceUrls, fetchChainMemo, fetchEvidence, fetchRetry, type ChainMemo } from "@tenmon/verify/net";
import { LISTGATE_PUBLISHER, checkRecord, type EvidenceFile, type Report } from "@tenmon/verify/report";
import { EVIDENCE_BRANCH, EVIDENCE_REPO, codeCommit } from "./evidence";

export const SIGNATURE = /^[1-9A-HJ-NP-Za-km-z]{64,90}$/;

/** Devnet RPC for reads: the app's own devnet endpoint when set, else the public one. Never shown to the browser. */
function devnetRpc(): string {
  const u = process.env.VERIFY_DEVNET_RPC || process.env.DEVNET_RPC_URL || "";
  return /devnet/.test(u) ? u : DEFAULT_DEVNET_RPC;
}

const hideKey = (s: string) => s.replace(/api-key=[^&\s]+/g, "api-key=***");

export interface VerifyResult {
  signature: string;
  chain: ChainMemo | null;
  kind: RecordKind | null;
  evidence: EvidenceFile | null;
  evidenceUrl: string | null;
  report: Report | null;
  /** The commit this server runs (the record's own commit is in evidence.codeCommit). */
  serverCommit: string;
  checkedAt: string;
  error?: string;
}

const cache = new Map<string, { t: number; r: VerifyResult }>();
const TTL_MS = 5 * 60_000; // a confirmed memo and its evidence file do not change; a miss is retried sooner
const MISS_TTL_MS = 30_000;

export async function verifySignature(signature: string): Promise<VerifyResult> {
  const hit = cache.get(signature);
  if (hit && Date.now() - hit.t < (hit.r.report?.status === "VERIFIED" ? TTL_MS : MISS_TTL_MS)) return hit.r;
  const base = { signature, chain: null, kind: null, evidence: null, evidenceUrl: null, report: null, serverCommit: codeCommit(), checkedAt: new Date().toISOString() };
  let r: VerifyResult;
  try {
    const chain = await fetchChainMemo(signature, devnetRpc());
    if (!chain) r = { ...base, error: "Transaction not found on devnet. Check the signature, and that it is a devnet transaction." };
    else if (chain.failed) r = { ...base, chain, error: "The transaction failed on chain; it records nothing." };
    else if (!chain.memo) r = { ...base, chain, error: "The transaction has no memo." };
    else {
      const ref = (() => {
        const m = parseMemo(chain.memo);
        return m ? evidenceRef(m) : null;
      })();
      let evidence: EvidenceFile | null = null;
      let evidenceUrl: string | null = null;
      if (ref?.full && ref.hash) {
        evidenceUrl = evidenceUrls(EVIDENCE_REPO, EVIDENCE_BRANCH, ref.kind, ref.hash).html;
        evidence = await fetchEvidence(EVIDENCE_REPO, EVIDENCE_BRANCH, ref.kind, ref.hash);
      }
      const report = checkRecord({
        memoText: chain.memo,
        evidence,
        from: "chain",
        signature,
        signer: chain.signer,
        blockTime: chain.blockTime,
        ...(evidenceUrl ? { evidenceUrl } : {}),
        localCommit: base.serverCommit === "unknown" ? null : base.serverCommit,
      });
      r = { ...base, chain, kind: ref?.kind ?? null, evidence, evidenceUrl, report };
    }
  } catch (e) {
    r = { ...base, error: `Could not read the record: ${hideKey((e as Error).message)}` };
  }
  cache.set(signature, { t: Date.now(), r });
  if (cache.size > 500) cache.delete(cache.keys().next().value!);
  return r;
}

export interface RecentRecord {
  signature: string;
  kind: RecordKind;
  memo: string;
  blockTime: number | null;
}

let recentCache: { t: number; rows: RecentRecord[] } | null = null;

/** The newest ListGate memos from the devnet publisher (getSignaturesForAddress carries the memo text). */
export async function recentRecords(limit = 12): Promise<RecentRecord[]> {
  if (recentCache && Date.now() - recentCache.t < 30_000) return recentCache.rows.slice(0, limit);
  const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getSignaturesForAddress", params: [LISTGATE_PUBLISHER, { limit: 100, commitment: "confirmed" }] });
  const res = await fetchRetry(fetch, devnetRpc(), { method: "POST", headers: { "content-type": "application/json" }, body }, { tries: 3, baseMs: 500 });
  if (!res.ok) throw new Error(`devnet RPC returned HTTP ${res.status}`);
  const j = (await res.json()) as { result?: { signature: string; memo: string | null; err: unknown; blockTime?: number | null }[] };
  const rows: RecentRecord[] = [];
  for (const s of j.result ?? []) {
    if (s.err || !s.memo) continue;
    const text = s.memo.replace(/^\[\d+\]\s*/, "");
    const m = parseMemo(text);
    const ref = m ? evidenceRef(m) : null;
    if (ref) rows.push({ signature: s.signature, kind: ref.kind, memo: text, blockTime: s.blockTime ?? null });
  }
  recentCache = { t: Date.now(), rows };
  return rows.slice(0, limit);
}
