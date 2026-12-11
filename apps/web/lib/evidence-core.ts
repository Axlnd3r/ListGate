// Evidence: the exact input behind each devnet record, stored where anyone can fetch it without a key, so
// `pnpm verify <signature>` can re-run the record. This file has no env access and takes `fetch` as a
// parameter, so it is testable; lib/evidence.ts wires it to the environment (server only).
//
// Storage: GitHub's "Create or update file contents" endpoint, PUT /repos/{owner}/{repo}/contents/{path}
// (https://docs.github.com/en/rest/repos/contents#create-or-update-file-contents, read 2026-12-11):
// 201 created; 409 conflict; 422 validation failed (an existing path without `sha` lands here). The docs
// say to call it serially, so this store sends one request at a time.
import { sha256Hex, type RecordKind } from "@tenmon/core";

export const EVIDENCE_SCHEMA = "listgate-evidence/1";

export interface Evidence {
  schema: typeof EVIDENCE_SCHEMA;
  kind: RecordKind;
  hash: string; // sha256 hex of `canonical`
  canonical: string; // the exact string that was hashed
  summary: Record<string, unknown>;
  memo: string;
  signature: string; // devnet transaction that carries the memo
  network: "devnet";
  createdAt: string; // ISO UTC
  codeCommit: string; // ListGate commit that produced it
  sources: Record<string, unknown>;
}

/** What the API and the UI report about storing one record. A failed store never fails the publish. */
export interface Persisted {
  persisted: boolean;
  reason?: string;
  path?: string;
  url?: string;
}

export interface EvidenceStore {
  put(e: Evidence): Promise<Persisted>;
}

export function buildEvidence(p: {
  kind: RecordKind;
  canonical: string;
  summary: Record<string, unknown>;
  memo: string;
  signature: string;
  sources: Record<string, unknown>;
  codeCommit: string;
  now?: () => Date;
}): Evidence {
  return {
    schema: EVIDENCE_SCHEMA,
    kind: p.kind,
    hash: sha256Hex(p.canonical),
    canonical: p.canonical,
    summary: p.summary,
    memo: p.memo,
    signature: p.signature,
    network: "devnet",
    createdAt: (p.now ?? (() => new Date()))().toISOString(),
    codeCommit: p.codeCommit,
    sources: p.sources,
  };
}

export const evidencePath = (e: Pick<Evidence, "kind" | "hash">) => `evidence/${e.kind}/${e.hash}.json`;

export function nullStore(why: string): EvidenceStore {
  return { put: async () => ({ persisted: false, reason: `evidence storage is not configured (${why})` }) };
}

export function githubStore(o: { token: string; repo: string; branch: string; fetch?: typeof fetch; retryMs?: number }): EvidenceStore {
  const doFetch = o.fetch ?? fetch;
  let queue: Promise<unknown> = Promise.resolve();

  async function putOnce(e: Evidence): Promise<Persisted> {
    const path = evidencePath(e);
    const url = `https://github.com/${o.repo}/blob/${o.branch}/${path}`;
    const content = Buffer.from(`${JSON.stringify(e, null, 2)}\n`, "utf8").toString("base64");
    const body = JSON.stringify({ message: `${e.kind} ${e.hash.slice(0, 12)} (devnet ${e.signature.slice(0, 8)})`, content, branch: o.branch });
    for (let attempt = 0; attempt < 2; attempt++) {
      let res: Response;
      try {
        res = await doFetch(`https://api.github.com/repos/${o.repo}/contents/${path}`, {
          method: "PUT",
          headers: {
            accept: "application/vnd.github+json",
            authorization: `Bearer ${o.token}`,
            "content-type": "application/json",
            "user-agent": "listgate-evidence",
            "x-github-api-version": "2022-11-28",
          },
          body,
        });
      } catch {
        return { persisted: false, reason: "GitHub request failed (network)", path };
      }
      if (res.status === 200 || res.status === 201) return { persisted: true, path, url };
      if (res.status === 422) {
        // The same hash means the same canonical input; the file is already there.
        const text = await res.text().catch(() => "");
        if (/sha/i.test(text)) return { persisted: true, reason: "already stored", path, url };
        return { persisted: false, reason: "GitHub refused the file (HTTP 422)", path };
      }
      if (res.status === 409 && attempt === 0) {
        await new Promise((r) => setTimeout(r, o.retryMs ?? 800));
        continue;
      }
      return { persisted: false, reason: `GitHub returned HTTP ${res.status}`, path };
    }
    return { persisted: false, reason: "GitHub conflict (HTTP 409) twice", path };
  }

  return {
    put(e) {
      const next = queue.then(() => putOnce(e));
      queue = next.catch(() => undefined);
      return next;
    },
  };
}
