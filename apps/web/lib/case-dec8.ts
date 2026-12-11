import "server-only";
import { parseMemo } from "@tenmon/core";
import { DEFAULT_DEVNET_RPC, fetchChainMemo, fetchRetry } from "@tenmon/verify/net";
import { LISTGATE_PUBLISHER } from "@tenmon/verify/report";
import type { Candle } from "@tenmon/data/coingecko";
import { chartClient } from "./env";
import { buildTimelines, CASE_START, CASE_SYMBOLS, type RawMemo, type CaseMarket } from "./case-dec8-core";

interface SignatureRow { signature: string; err: unknown; memo: string | null; blockTime: number | null }

async function rpcRead<T>(rpc: string, method: string, params: unknown[]): Promise<T> {
  const res = await fetchRetry(fetch, rpc, { method: "POST", cache: "no-store",
    headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  if (!res.ok) throw new Error("Devnet RPC unavailable.");
  const body = await res.json() as { result?: T; error?: unknown };
  if (body.error || body.result === undefined) throw new Error("Incomplete devnet RPC response.");
  return body.result;
}

async function readMemos() {
  const rpc = process.env.DEVNET_RPC_URL || DEFAULT_DEVNET_RPC;
  if (rpc !== DEFAULT_DEVNET_RPC && !(await rpcRead<string>(rpc, "getGenesisHash", [])).startsWith("EtWTRABZaYq6iMfeYKouRu166VU2xqa1")) {
    throw new Error("Expected Solana devnet.");
  }
  // https://solana.com/docs/rpc/http/getsignaturesforaddress (newest first, including transactions that mention the publisher).
  const rows: RawMemo[] = [];
  let before: string | undefined;
  for (;;) {
    const page: SignatureRow[] = await rpcRead(rpc, "getSignaturesForAddress",
      [LISTGATE_PUBLISHER, { before, limit: 1000, commitment: "confirmed" }]);
    for (const row of page) {
      if (row.err || !row.memo?.includes("tenmon:")) continue;
      if (row.blockTime === null) throw new Error("Missing memo block time.");
      if (row.blockTime >= CASE_START) rows.push({ text: row.memo, signature: row.signature, time: row.blockTime });
    }
    if (page.length < 1000 || page.some(r => r.blockTime !== null && r.blockTime < CASE_START)) break;
    const cursor = page.at(-1)!.signature;
    if (cursor === before) throw new Error("Incomplete devnet history.");
    before = cursor;
  }
  // Only trust the transaction's signer and memo. A registry mention alone is insufficient.
  const parsed = rows.reverse().map(row => ({ row, memo: parseMemo(row.text) }));
  const pdas = new Set(parsed.flatMap(({ row, memo }) =>
    memo?.prefix === "tenmon:market:v1" && row.time < CASE_START + 86400 &&
    memo.fields.pda && CASE_SYMBOLS.some(s => s === memo.fields.sym) ? [memo.fields.pda] : []));
  const candidates = parsed.filter(({ memo }) => memo?.fields.pda && pdas.has(memo.fields.pda)).map(r => r.row);
  const originals = await Promise.all(candidates.map(async e => {
    const tx = await fetchChainMemo(e.signature, rpc);
    if (!tx || tx.blockTime === null) throw new Error("Devnet transaction unavailable.");
    if (tx.failed || tx.signer !== LISTGATE_PUBLISHER || !tx.memo) return [];
    return [{ signature: e.signature, time: tx.blockTime, text: tx.memo }];
  }));
  return { markets: buildTimelines(originals.flat()), at: new Date().toISOString() };
}

type Read<T> = { status: "ok"; value: T; at: string } | { status: "unavailable"; at: string };
export interface PoolHistory { creation: Read<string | null>; candles: Read<Candle[]> }
export const CHART_SECONDS = 2 * 60 * 60;

async function readPool(market: CaseMarket): Promise<PoolHistory> {
  const end = market.open.time + CHART_SECONDS;
  // https://docs.coingecko.com/reference/pool-address (attributes.pool_created_at)
  // https://docs.coingecko.com/reference/pool-ohlcv-contract-address (minute, currency=usd, token=base)
  const [creation, candles] = await Promise.all([
    (async (): Promise<Read<string | null>> => {
      try {
        const pool = await chartClient().pool(market.pool);
        return { status: "ok", value: pool.createdAt ?? null, at: pool.priceUsd.at };
      } catch { return { status: "unavailable", at: new Date().toISOString() }; }
    })(),
    (async (): Promise<Read<Candle[]>> => {
      try {
        const series = await chartClient().ohlcv(market.pool, "minute", 1, 122, end + 1);
        const start = Math.floor(market.open.time / 60) * 60;
        return { status: "ok", value: series.candles.filter(c => c.t >= start && c.t <= end), at: series.at };
      } catch { return { status: "unavailable", at: new Date().toISOString() }; }
    })(),
  ]);
  return { creation, candles };
}

const history = new Map<string, PoolHistory>();
async function readCase() {
  const { markets, at } = await readMemos();
  const cases = await Promise.all(markets.map(async m => {
    const key = m.open.signature;
    const pool = history.get(key) ?? await readPool(m);
    if (pool.creation.status === "ok" && pool.candles.status === "ok") history.set(key, pool);
    return { ...m, ...pool };
  }));
  return { markets: cases, at };
}

let cached: { read: ReturnType<typeof readCase>; until: number } | undefined;
export function getDecemberCase() {
  if (cached && Date.now() < cached.until) return cached.read;
  const entry = { read: readCase(), until: Infinity };
  cached = entry;
  entry.read.then(() => { entry.until = Date.now() + 300_000; }, () => { if (cached === entry) cached = undefined; });
  return entry.read;
}
