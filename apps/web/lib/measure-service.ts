import "server-only";
import { Connection, PublicKey } from "@solana/web3.js";
import { canonicalJson, sha256Hex } from "@tenmon/core";
import { DEFAULT_DEVNET_RPC, evidenceUrls, fetchChainMemo, fetchEvidence } from "@tenmon/verify/net";
import { LISTGATE_PUBLISHER } from "@tenmon/verify/report";
import { getBoard } from "./board";
import { deps } from "./env";
import { EVIDENCE_BRANCH, EVIDENCE_REPO, persistEvidence } from "./evidence";
import { DEFAULT_TAIL_SEC, measurement, type Dataset } from "./measure-core";
import { publishMemo, publisherAddress } from "./publish";

const prefix = "tenmon:measure:v1";
const interval = 600_000;
const publisher = new PublicKey(LISTGATE_PUBLISHER);

function parameter(value: string | undefined, fallback: number, min: number) {
  const n = Number(value ?? fallback);
  if (!Number.isSafeInteger(n) || n < min) throw new Error("Invalid measurement parameter.");
  return n;
}

async function collect(): Promise<Dataset> {
  const params = {
    tailSec: parameter(process.env.MEASURE_TAIL_SEC, DEFAULT_TAIL_SEC, 0),
    pushBps: parameter(process.env.MEASURE_PUSH_BPS, 500, 1),
    activeTrades15m: parameter(process.env.ACTIVE_TRADES_15M, 60, 0),
    minLiquidityUsd: parameter(process.env.MEASURE_MIN_LIQUIDITY_USD, 3000, 0),
  };
  const board = await getBoard();
  const addresses = new Set(board.rows.map(r => r.address));
  const { cg } = deps();
  if (!cg.poolTrades) throw new Error("Trade history unavailable.");
  // Same newest-first screener as getUniverse. Two pages of up to 20 each.
  for (const page of ["1", "2"]) {
    const rows = await cg.megafilter({ networks: "solana", dexes: "pumpswap", sort: "pool_created_at_desc",
      reserve_in_usd_min: String(params.minLiquidityUsd), page });
    for (const p of rows.slice(0, 20)) addresses.add(p.address);
    if (rows.length < 20) break;
  }
  const pools: Dataset["pools"] = [];
  for (const address of addresses) {
    // Sequential with headroom under Analyst's 500 calls/min: https://www.coingecko.com/en/api/pricing
    await new Promise(resolve => setTimeout(resolve, 200));
    const result = await cg.poolTrades(address);
    pools.push({ address, readAt: result.at, trades: result.value });
  }
  return { version: 1, params, boardAt: board.at, pools };
}

function measurementMemo(hash: string, report: ReturnType<typeof measurement>) {
  return `${prefix} hash=${hash} pools=${report.pools.length} trades=${report.trades} window=${report.first}-${report.last}`;
}

export async function lockDataset(data: Dataset, publish = publishMemo, store = persistEvidence) {
  const canonical = canonicalJson(data);
  const report = measurement(data);
  const memo = measurementMemo(sha256Hex(canonical), report);
  const { signature } = await publish(memo);
  const evidence = await store({ kind: "measure", canonical, memo, signature,
    summary: { pools: report.pools.length, trades: report.trades }, sources: { trades: "coingecko", boardAt: data.boardAt } });
  return { signature, persisted: evidence.persisted };
}

let running = false;
let lastStart = -Infinity;
export async function runMeasurement() {
  if (running || Date.now() - lastStart < interval) return null;
  running = true;
  try {
    if (!process.env.EVIDENCE_GITHUB_TOKEN || publisherAddress() !== LISTGATE_PUBLISHER) {
      throw new Error("Measurement publisher or evidence store unavailable.");
    }
    const latest = await latestMemo();
    if (latest?.blockTime && Date.now() - latest.blockTime * 1000 < interval) return null;
    lastStart = Date.now();
    const result = await lockDataset(await collect());
    cached = undefined;
    return result;
  } finally {
    running = false;
  }
}

async function latestMemo() {
  const rpc = process.env.DEVNET_RPC_URL || DEFAULT_DEVNET_RPC;
  const conn = new Connection(rpc, "confirmed");
  // https://solana.com/docs/tools/kora/guides/x402 identifies devnet by its genesis hash prefix.
  if (!(await conn.getGenesisHash()).startsWith("EtWTRABZaYq6iMfeYKouRu166VU2xqa1")) {
    throw new Error("Measurement requires Solana devnet.");
  }
  // https://solana.com/docs/rpc/http/getsignaturesforaddress (newest first, cursor = before).
  let before: string | undefined;
  for (;;) {
    const page = await conn.getSignaturesForAddress(publisher, { before, limit: 1000 });
    for (const entry of page) {
      if (entry.err || !entry.memo?.includes(prefix)) continue;
      // Anyone may mention this address. Verify the actual transaction and signer.
      const tx = await fetchChainMemo(entry.signature, rpc);
      if (!tx) throw new Error("Measurement transaction unavailable.");
      if (!tx.failed && tx.signer === LISTGATE_PUBLISHER && tx.memo?.startsWith(prefix + " ")) {
        return { signature: entry.signature, memo: tx.memo, blockTime: tx.blockTime };
      }
    }
    if (page.length < 1000) return null;
    before = page.at(-1)!.signature;
  }
}

async function readLatestMeasurement() {
  const record = await latestMemo();
  if (!record) return null;
  const hash = record.memo.match(/\bhash=([0-9a-f]{64})\b/)?.[1];
  if (!hash) throw new Error("Invalid measurement memo.");
  const evidence = await fetchEvidence(EVIDENCE_REPO, EVIDENCE_BRANCH, "measure", hash);
  if (evidence?.kind !== "measure" || sha256Hex(evidence.canonical) !== hash) {
    throw new Error("Measurement evidence is missing or does not match.");
  }
  const report = measurement(JSON.parse(evidence.canonical));
  if (measurementMemo(hash, report) !== record.memo) throw new Error("Measurement totals differ from memo.");
  return { ...record, report, rawUrl: evidenceUrls(EVIDENCE_REPO, EVIDENCE_BRANCH, "measure", hash).raw,
    source: "computed", inputSource: "coingecko", exactness: "approx" };
}

type MeasurementRead = ReturnType<typeof readLatestMeasurement>;
let cached: { read: MeasurementRead; expires: number } | undefined;

export function latestMeasurement(): MeasurementRead {
  if (cached && Date.now() < cached.expires) return cached.read;
  const entry = { read: readLatestMeasurement(), expires: Infinity };
  cached = entry;
  entry.read.then(
    () => { entry.expires = Date.now() + 60_000; },
    () => { if (cached === entry) cached = undefined; },
  );
  return entry.read;
}
