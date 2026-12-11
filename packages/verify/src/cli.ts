// pnpm verify <devnet-signature>     re-run a ListGate record from the chain and its public evidence
// pnpm verify --file <evidence.json>  offline: re-run an evidence file you have
// pnpm verify <signature> --evidence <evidence.json>   the memo from the chain, the input from a local file
// No keys, no environment needed. Optional: VERIFY_DEVNET_RPC, EVIDENCE_REPO, EVIDENCE_BRANCH.
// Exit 0 when every check matches, 1 otherwise.
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { evidenceRef, parseMemo } from "@tenmon/core";
import { DEFAULT_DEVNET_RPC, DEFAULT_EVIDENCE_BRANCH, DEFAULT_EVIDENCE_REPO, evidenceUrls, fetchChainMemo, fetchEvidence } from "./net";
import { checkRecord, type EvidenceFile, type Report } from "./report";

const USAGE = `Usage:
  pnpm verify <devnet-signature>
  pnpm verify --file <evidence.json>
  pnpm verify <devnet-signature> --evidence <evidence.json>`;

function localCommit(): string | null {
  try {
    return execSync("git rev-parse HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {
    return null;
  }
}

const cut = (s: string | null, n = 44) => (s === null ? "—" : s.length > n ? `${s.slice(0, n - 1)}…` : s);

function print(r: Report, header: string[]): void {
  const out: string[] = ["", ...header, ""];
  if (r.lines.length > 0) {
    const w = Math.max(...r.lines.map((l) => l.name.length), 5);
    out.push(`  ${"check".padEnd(w)}  ${"on record".padEnd(44)}  ${"re-run".padEnd(44)}  ok`);
    for (const l of r.lines) out.push(`  ${l.name.padEnd(w)}  ${cut(l.memo).padEnd(44)}  ${cut(l.recomputed).padEnd(44)}  ${l.ok ? "OK" : "MISMATCH"}`);
    out.push("");
  }
  for (const n of r.notes) out.push(`  note: ${n}`);
  for (const w of r.warnings) out.push(`  warning: ${w}`);
  out.push("", `${r.status}: ${r.headline}`, "");
  process.stdout.write(out.join("\n"));
}

async function main(argv: string[]): Promise<number> {
  const args = argv.filter((a) => a !== "--");
  if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
    process.stdout.write(`${USAGE}\n`);
    return args.length === 0 ? 1 : 0;
  }

  if (args[0] === "--file") {
    const path = args[1];
    if (!path) {
      process.stdout.write(`${USAGE}\n`);
      return 1;
    }
    const evidence = JSON.parse(readFileSync(path, "utf8")) as EvidenceFile;
    const r = checkRecord({ memoText: evidence.memo, evidence, from: "file", localCommit: localCommit() });
    print(r, [`ListGate verify (offline): ${path}`, `  memo: ${evidence.memo}`, `  devnet tx: ${evidence.signature}`]);
    return r.status === "VERIFIED" ? 0 : 1;
  }

  const signature = args[0]!;
  const local = args.indexOf("--evidence");
  const localPath = local > 0 ? args[local + 1] : undefined;
  if (local > 0 && !localPath) {
    process.stdout.write(`${USAGE}
`);
    return 1;
  }
  if (!/^[1-9A-HJ-NP-Za-km-z]{64,90}$/.test(signature)) {
    process.stdout.write(`Not a Solana transaction signature: ${signature}\n${USAGE}\n`);
    return 1;
  }
  const rpc = process.env.VERIFY_DEVNET_RPC || DEFAULT_DEVNET_RPC;
  const repo = process.env.EVIDENCE_REPO || DEFAULT_EVIDENCE_REPO;
  const branch = process.env.EVIDENCE_BRANCH || DEFAULT_EVIDENCE_BRANCH;

  const chain = await fetchChainMemo(signature, rpc);
  if (!chain) {
    process.stdout.write(`Transaction not found on devnet (${new URL(rpc).host}). Check the signature and that it is a devnet transaction.\n`);
    return 1;
  }
  if (chain.failed || !chain.memo) {
    process.stdout.write(chain.failed ? "The transaction failed on chain; it records nothing.\n" : "The transaction has no memo.\n");
    return 1;
  }
  const memo = parseMemo(chain.memo);
  const ref = memo ? evidenceRef(memo) : null;
  let evidence: EvidenceFile | null = null;
  let evidenceUrl: string | undefined;
  if (localPath) {
    evidence = JSON.parse(readFileSync(localPath, "utf8")) as EvidenceFile;
    evidenceUrl = localPath;
  } else if (ref?.full && ref.hash) {
    const u = evidenceUrls(repo, branch, ref.kind, ref.hash);
    evidenceUrl = u.html;
    evidence = await fetchEvidence(repo, branch, ref.kind, ref.hash);
  }
  const r = checkRecord({ memoText: chain.memo, evidence, from: "chain", signature, signer: chain.signer, blockTime: chain.blockTime, evidenceUrl, localCommit: localCommit() });
  const when = chain.blockTime ? new Date(chain.blockTime * 1000).toISOString() : "time unknown";
  print(r, [
    `ListGate verify: devnet tx ${signature}`,
    `  explorer: https://explorer.solana.com/tx/${signature}?cluster=devnet`,
    `  time: ${when} · signer: ${chain.signer ?? "unknown"}`,
    `  memo: ${chain.memo}`,
    ...(evidenceUrl ? [`  evidence: ${evidenceUrl}`] : []),
  ]);
  return r.status === "VERIFIED" ? 0 : 1;
}

main(process.argv.slice(2)).then(
  (code) => process.exit(code),
  (e: unknown) => {
    process.stdout.write(`\nverify failed: ${(e as Error).message}\n`);
    process.exit(1);
  },
);
