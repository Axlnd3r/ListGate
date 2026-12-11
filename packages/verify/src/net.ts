// Network reads for `pnpm verify`: a devnet transaction (public RPC) and an evidence file (public GitHub).
// No keys. Rate limits (HTTP 429) and server errors are retried with backoff.
import type { RecordKind } from "@tenmon/core";
import type { EvidenceFile } from "./report";

export const DEFAULT_DEVNET_RPC = "https://api.devnet.solana.com";
export const DEFAULT_EVIDENCE_REPO = "Axlnd3r/listgate-evidence";
export const DEFAULT_EVIDENCE_BRANCH = "main";
const MEMO_PROGRAM_ID = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr";

type Fetch = typeof fetch;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** fetch with retries on 429, 5xx and network errors: up to `tries` attempts, doubling the wait (or Retry-After). */
export async function fetchRetry(f: Fetch, url: string, init: RequestInit = {}, o: { tries?: number; baseMs?: number } = {}): Promise<Response> {
  const tries = o.tries ?? 5;
  const base = o.baseMs ?? 1000;
  let last: unknown = null;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await f(url, init);
      if (res.status !== 429 && res.status < 500) return res;
      last = new Error(`HTTP ${res.status} from ${new URL(url).host}`);
      if (i === tries - 1) return res;
      const after = Number(res.headers.get("retry-after"));
      await sleep(Number.isFinite(after) && after > 0 ? after * 1000 : base * 2 ** i);
    } catch (e) {
      last = e;
      if (i === tries - 1) break;
      await sleep(base * 2 ** i);
    }
  }
  throw new Error(`request to ${new URL(url).host} failed after ${tries} tries: ${(last as Error)?.message ?? "unknown error"}`);
}

export interface ChainMemo {
  memo: string | null;
  signer: string | null;
  blockTime: number | null;
  failed: boolean;
}

interface ParsedTx {
  blockTime?: number | null;
  meta?: { err: unknown } | null;
  transaction?: { message?: { accountKeys?: { pubkey: string; signer: boolean }[]; instructions?: { programId?: string; parsed?: unknown }[] } };
}

/** Pull the memo text, the fee payer and the time out of a jsonParsed getTransaction result. */
export function memoFromTransaction(tx: ParsedTx): ChainMemo {
  const msg = tx.transaction?.message;
  const ix = msg?.instructions?.find((i) => i.programId === MEMO_PROGRAM_ID && typeof i.parsed === "string");
  return {
    memo: (ix?.parsed as string | undefined) ?? null,
    signer: msg?.accountKeys?.find((k) => k.signer)?.pubkey ?? null,
    blockTime: tx.blockTime ?? null,
    failed: tx.meta?.err != null,
  };
}

/** getTransaction (https://solana.com/docs/rpc/http/gettransaction), jsonParsed so the memo is plain text. */
export async function fetchChainMemo(signature: string, rpc: string, f: Fetch = fetch): Promise<ChainMemo | null> {
  const body = JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    method: "getTransaction",
    params: [signature, { encoding: "jsonParsed", commitment: "confirmed", maxSupportedTransactionVersion: 0 }],
  });
  const res = await fetchRetry(f, rpc, { method: "POST", headers: { "content-type": "application/json" }, body });
  if (!res.ok) throw new Error(`devnet RPC returned HTTP ${res.status}`);
  const j = (await res.json()) as { result?: ParsedTx | null; error?: { message?: string } };
  if (j.error) throw new Error(`devnet RPC error: ${j.error.message ?? "unknown"}`);
  return j.result ? memoFromTransaction(j.result) : null;
}

export function evidenceUrls(repo: string, branch: string, kind: RecordKind, hash: string): { raw: string; api: string; html: string } {
  const path = `evidence/${kind}/${hash}.json`;
  return {
    raw: `https://raw.githubusercontent.com/${repo}/${branch}/${path}`,
    api: `https://api.github.com/repos/${repo}/contents/${path}?ref=${encodeURIComponent(branch)}`,
    html: `https://github.com/${repo}/blob/${branch}/${path}`,
  };
}

/**
 * The evidence file, from raw.githubusercontent.com, else from the GitHub contents API (a file written a
 * moment ago can take a few minutes to appear on the raw CDN). null when neither has it.
 */
export async function fetchEvidence(repo: string, branch: string, kind: RecordKind, hash: string, f: Fetch = fetch): Promise<EvidenceFile | null> {
  const u = evidenceUrls(repo, branch, kind, hash);
  const raw = await fetchRetry(f, u.raw);
  if (raw.ok) return (await raw.json()) as EvidenceFile;
  const api = await fetchRetry(f, u.api, { headers: { accept: "application/vnd.github.raw+json", "user-agent": "listgate-verify" } });
  if (api.ok) return (await api.json()) as EvidenceFile;
  if (raw.status === 404 && (api.status === 404 || api.status === 403)) return null;
  throw new Error(`evidence fetch failed: raw HTTP ${raw.status}, API HTTP ${api.status}`);
}
