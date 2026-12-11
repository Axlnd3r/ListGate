// Server-only wiring of the evidence store (see evidence-core.ts). Configured by EVIDENCE_GITHUB_TOKEN,
// EVIDENCE_REPO and EVIDENCE_BRANCH; without a token every put reports { persisted: false, reason }.
import "server-only";
import { execSync } from "node:child_process";
import type { RecordKind } from "@tenmon/core";
import { buildEvidence, githubStore, nullStore, type EvidenceStore, type Persisted } from "./evidence-core";

export const EVIDENCE_REPO = process.env.EVIDENCE_REPO || "Axlnd3r/listgate-evidence";
export const EVIDENCE_BRANCH = process.env.EVIDENCE_BRANCH || "main";

let store: EvidenceStore | null = null;
function evidenceStore(): EvidenceStore {
  if (store) return store;
  const token = process.env.EVIDENCE_GITHUB_TOKEN;
  store = token ? githubStore({ token, repo: EVIDENCE_REPO, branch: EVIDENCE_BRANCH }) : nullStore("EVIDENCE_GITHUB_TOKEN is empty");
  return store;
}

let commit: string | null = null;
/** The deployed commit (Vercel system env), else the local git HEAD, else "unknown". */
export function codeCommit(): string {
  if (commit) return commit;
  commit = process.env.VERCEL_GIT_COMMIT_SHA || "";
  if (!commit) {
    try {
      commit = execSync("git rev-parse HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
    } catch {
      commit = "unknown";
    }
  }
  return commit;
}

/** Store one record's evidence. Never throws: a failed store is reported, and the publish stands. */
export async function persistEvidence(p: {
  kind: RecordKind;
  canonical: string;
  summary: Record<string, unknown>;
  memo: string;
  signature: string;
  sources: Record<string, unknown>;
}): Promise<Persisted> {
  try {
    return await evidenceStore().put(buildEvidence({ ...p, codeCommit: codeCommit() }));
  } catch (e) {
    return { persisted: false, reason: `evidence store error: ${(e as Error).name}` };
  }
}
