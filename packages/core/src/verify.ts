// Re-run a published record: hash the stored input, recompute it with this code, and compare every number with
// the devnet memo. Pure; no I/O. Used by `pnpm verify` (packages/verify) and the /verify page.
import type { Decimal } from "decimal.js";
import { canonicalJson, sha256Hex } from "./canonical";
import { D } from "./decimal";
import { runGate, type GateInput, type GateReport } from "./gate";
import { parseGateInput } from "./parse";
import { passingCents } from "./verdict";
import { candleDataOf, isThin, medianOf, resolveFromCandles, type CandleData, type PriceCandle, type ResolverSample } from "./resolver";

export type RecordKind = "verdict" | "market" | "flag" | "refuse" | "resolve" | "measure";

export interface Memo {
  prefix: string;
  fields: Record<string, string>;
}

/** One compared value: what the memo says, what the re-run gives. */
export interface Check {
  name: string;
  memo: string | null;
  recomputed: string | null;
  ok: boolean;
}

const PREFIX_KIND: Record<string, RecordKind> = {
  "tenmon:v1": "verdict",
  "tenmon:v2": "verdict",
  "tenmon:market:v1": "market",
  "tenmon:market:v2": "market",
  "tenmon:flag:v2": "flag",
  "tenmon:refuse:v1": "refuse",
  "tenmon:resolve:v1": "resolve",
  "tenmon:resolve:v2": "resolve",
  "tenmon:noresolve:v1": "resolve",
  "tenmon:measure:v1": "measure",
};

/** v2 records a usable whole-cent limit. Published v1 memos used nearest-cent rounding. */
export function verdictMemo(report: GateReport): string {
  const o = report.overall;
  return [
    "tenmon:v2",
    `verdict=${o.verdict}`,
    `hash=${report.assumptionsHash}`,
    `pool=${report.input.pool.address}`,
    `slot=${report.input.pool.slot}`,
    `profile=${report.input.profile.kind}`,
    `target_bps=${o.targetMoveBps}`,
    `max_safe_usd=${passingCents(o.maxSafeUsd).toFixed(2)}`,
    `S=${o.safetyFactor.toFixed()}`,
  ].join(" ");
}

/**
 * The refusal memo: ListGate did not resolve the market because the data behind the 30 samples was thin
 * (see isThin). No outcome; the samples hash and the candle counts let anyone re-run the refusal.
 */
export function noResolveMemo(p: { pda: string; strike: string; samples: Pick<ResolverSample, "at" | "price" | "candleT">[]; periodSec: number; spacing: number }): string {
  const d = candleDataOf(p.samples, p.periodSec);
  const median = medianOf(p.samples.map((s) => s.price));
  return [
    "tenmon:noresolve:v1",
    `pda=${p.pda}`,
    "reason=thin_data",
    `candles=${d.distinct}`,
    `max_age=${d.maxAgeSec}`,
    `median=${median.toSignificantDigits(8).toFixed()}`,
    `strike=${p.strike}`,
    `n=${p.samples.length}`,
    `spacing=${p.spacing}`,
    "source=coingecko-15s",
    `samples=${sha256Hex(samplesCanonical(p.samples))}`,
  ].join(" ");
}

/** Split a memo into its prefix and key=value fields. RPC memo strings may start with "[len] ". */
export function parseMemo(text: string): Memo | null {
  const parts = text.replace(/^\[\d+\]\s*/, "").trim().split(/\s+/);
  const prefix = parts[0] ?? "";
  if (!prefix.startsWith("tenmon:")) return null;
  const fields: Record<string, string> = {};
  for (const part of parts.slice(1)) {
    const i = part.indexOf("=");
    if (i > 0) fields[part.slice(0, i)] = part.slice(i + 1);
  }
  return { prefix, fields };
}

/**
 * Where a memo points to its evidence. `full` is false when the memo holds only a prefix of the hash
 * (market v1: 16 hex; resolve v1: 32 hex) or no hash at all (flags and refusals before evidence storage).
 */
export function evidenceRef(memo: Memo): { kind: RecordKind; hash: string | null; full: boolean } | null {
  const kind = PREFIX_KIND[memo.prefix];
  if (!kind) return null;
  const hash = (kind === "resolve" ? memo.fields.samples : memo.fields.hash) ?? null;
  return { kind, hash, full: hash !== null && /^[0-9a-f]{64}$/.test(hash) };
}

/** USD as the market, flag and refusal memos write it: cents from $1, three significant digits below. */
export function memoUsd(x: Decimal): string {
  const n = x.toNumber(); // formatting only, to reproduce the memo text; the math stays in Decimal
  return n >= 1 ? n.toFixed(2) : n.toPrecision(3);
}

function check(name: string, memo: string | undefined, recomputed: string | null): Check {
  const m = memo ?? null;
  return { name, memo: m, recomputed, ok: m !== null && m === recomputed };
}

interface Rerun {
  input: GateInput | null;
  error?: string;
  canonicalForm: boolean;
}

function rerun(canonical: string): Rerun {
  try {
    const input = parseGateInput(canonical);
    return { input, canonicalForm: canonicalJson(input) === canonical };
  } catch (e) {
    return { input: null, error: (e as Error).message, canonicalForm: false };
  }
}

function hashCheck(memoHash: string | undefined, canonical: string): Check {
  return check("hash", memoHash, sha256Hex(canonical));
}

export interface VerdictCheck {
  hashOk: boolean;
  memoFields: Record<string, string>;
  recomputed: { verdict: string; maxSafeUsd: string; targetBps: number; S: string } | null;
  checks: Check[];
  mismatches: string[];
  error?: string;
}

function finish(checks: Check[], extra: string[] = []): string[] {
  return [...checks.filter((c) => !c.ok).map((c) => c.name), ...extra];
}

/** Reproduce the rounding rule of the original verdict memo. */
export function verifyVerdict(p: { memoText: string; canonical: string }): VerdictCheck {
  const memo = parseMemo(p.memoText);
  if (!memo || (memo.prefix !== "tenmon:v1" && memo.prefix !== "tenmon:v2")) throw new RangeError("not a verdict memo.");
  const f = memo.fields;
  const h = hashCheck(f.hash, p.canonical);
  const r = rerun(p.canonical);
  if (!r.input) return { hashOk: h.ok, memoFields: f, recomputed: null, checks: [h], mismatches: finish([h], ["input"]), error: r.error };

  let report;
  try {
    report = runGate(r.input);
  } catch (e) {
    return { hashOk: h.ok, memoFields: f, recomputed: null, checks: [h], mismatches: finish([h], ["input"]), error: (e as Error).message };
  }
  const o = report.overall;
  const limit = memo.prefix === "tenmon:v1" ? o.maxSafeUsd : passingCents(o.maxSafeUsd);
  const recomputed = { verdict: o.verdict, maxSafeUsd: limit.toFixed(2), targetBps: o.targetMoveBps, S: o.safetyFactor.toFixed() };
  const checks = [
    h,
    check("verdict", f.verdict, recomputed.verdict),
    check("max_safe_usd", f.max_safe_usd, recomputed.maxSafeUsd),
    check("target_bps", f.target_bps, String(recomputed.targetBps)),
    check("S", f.S, recomputed.S),
    check("pool", f.pool, r.input.pool.address),
    check("slot", f.slot, String(r.input.pool.slot)),
    check("profile", f.profile, r.input.profile.kind),
  ];
  return { hashOk: h.ok, memoFields: f, recomputed, checks, mismatches: finish(checks, r.canonicalForm ? [] : ["canonical_form"]) };
}

export interface GateRecordCheck {
  hashOk: boolean;
  memoFields: Record<string, string>;
  recomputed: { costUsd: string; safeUsd: string; verdict: string } | null;
  checks: Check[];
  mismatches: string[];
  error?: string;
}

/**
 * A market, flag or refusal memo against the gate input that sized (or refused, or flagged) the market.
 * These memos price one move (the market's), so the first target is the one compared.
 */
export function verifyGateRecord(p: { kind: "market" | "flag" | "refuse"; memoText: string; canonical: string }): GateRecordCheck {
  const memo = parseMemo(p.memoText);
  if (!memo || PREFIX_KIND[memo.prefix] !== p.kind) throw new RangeError(`not a ${p.kind} memo.`);
  const f = memo.fields;
  const h = hashCheck(f.hash, p.canonical);
  const r = rerun(p.canonical);
  const fail = (error?: string): GateRecordCheck => ({ hashOk: h.ok, memoFields: f, recomputed: null, checks: [h], mismatches: finish([h], ["input"]), error });
  if (!r.input) return fail(r.error);
  let pt;
  try {
    pt = runGate(r.input).perTarget[0]!;
  } catch (e) {
    return fail((e as Error).message);
  }
  const cost = pt.range.headline.costUsd!;
  const safe = pt.verdict.maxSafeUsd;
  // Market memos write USD with two decimals; flag and refusal memos use memoUsd (sub-dollar costs happen).
  const usd = p.kind === "market" ? (x: Decimal) => x.toFixed(2) : memoUsd;
  const recomputed = { costUsd: usd(cost), safeUsd: usd(safe), verdict: pt.verdict.verdict };
  const checks = [h, check("cost", f.cost, recomputed.costUsd), check("safe", f.safe, recomputed.safeUsd)];
  if (p.kind !== "flag") checks.push(check("pool", f.pool, r.input.pool.address));
  if (p.kind === "flag") {
    checks.push(check("verdict", f.verdict, recomputed.verdict), check("slot", f.slot, String(r.input.pool.slot)));
    const vault = r.input.stake.kind === "pm" ? r.input.stake.vaultUsd.value.toFixed(2) : null;
    checks.push(check("vault", f.vault, vault));
  }
  return { hashOk: h.ok, memoFields: f, recomputed, checks, mismatches: finish(checks, r.canonicalForm ? [] : ["canonical_form"]) };
}

/** The string markets.ts hashes for a resolution: `${at}:${price}` for each sample, joined by commas. */
export function samplesCanonical(samples: Pick<ResolverSample, "at" | "price">[]): string {
  return samples.map((s) => `${s.at}:${s.price.toFixed()}`).join(",");
}

const SAMPLE = /^(\d+):(-?\d+(?:\.\d+)?)$/;

export interface ResolutionCheck {
  hashOk: boolean;
  hashBits: 128 | 256 | null;
  hashNote: string;
  memoFields: Record<string, string>;
  recomputed: { median: string; outcome: "yes" | "no"; n: number; spacing: number | null } | null;
  samplesFromCandles: boolean | null;
  /** Only when the evidence holds the candles. */
  candleData?: CandleData | null;
  checks: Check[];
  mismatches: string[];
  error?: string;
}

/**
 * A resolution memo against its stored samples (and, if given, the CoinGecko candles they were taken from).
 * Memo v1 keeps only the first 32 hex characters (128 bits) of the samples' sha256; v2 keeps all 64.
 * `tenmon:noresolve:v1` (from 11 Dec) is a refusal to resolve on thin data: it has no outcome; the re-run checks
 * that the stored candles really were thin (needs the candles in the evidence).
 */
export function verifyResolution(p: { memoText: string; canonical: string; candles?: PriceCandle[] }): ResolutionCheck {
  const memo = parseMemo(p.memoText);
  if (!memo || PREFIX_KIND[memo.prefix] !== "resolve") throw new RangeError("not a resolution memo.");
  const f = memo.fields;
  const full = sha256Hex(p.canonical);
  const onChain = f.samples ?? "";
  const bits = onChain.length === 64 ? 256 : onChain.length === 32 ? 128 : null;
  const recomputedHash = bits === 128 ? full.slice(0, 32) : full;
  const h = check("hash", onChain || undefined, recomputedHash);
  const hashNote =
    bits === 256 ? "full sha256 (256 bits) on chain" : bits === 128 ? "128-bit prefix: memo v1 keeps the first 32 hex characters of the sha256" : "no samples hash in the memo";

  const parsed: { at: number; price: Decimal }[] = [];
  for (const [i, part] of p.canonical.split(",").entries()) {
    const m = SAMPLE.exec(part);
    if (!m) {
      return { hashOk: h.ok, hashBits: bits, hashNote, memoFields: f, recomputed: null, samplesFromCandles: null, checks: [h], mismatches: finish([h], ["samples"]), error: `sample ${i}: expected "<unix seconds>:<price>"` };
    }
    parsed.push({ at: Number(m[1]), price: new D(m[2]!) });
  }
  const median = medianOf(parsed.map((s) => s.price));
  const strike = f.strike !== undefined && /^\d+(\.\d+)?$/.test(f.strike) ? new D(f.strike) : null;
  const outcome: "yes" | "no" = strike !== null && median.gt(strike) ? "yes" : "no";
  const gaps = parsed.slice(1).map((s, i) => s.at - parsed[i]!.at);
  const spacing = gaps.length > 0 && gaps.every((g) => g === gaps[0]) ? gaps[0]! : null;
  const recomputed = { median: median.toSignificantDigits(8).toFixed(), outcome, n: parsed.length, spacing };

  const refusal = memo.prefix === "tenmon:noresolve:v1";
  const checks = [
    h,
    check("median", f.median, recomputed.median),
    ...(refusal ? [] : [check("outcome", f.outcome, strike === null ? null : recomputed.outcome)]),
    check("n", f.n, String(recomputed.n)),
    check("spacing", f.spacing, spacing === null ? null : String(spacing)),
  ];
  let samplesFromCandles: boolean | null = null;
  let candleData: CandleData | null = null;
  const extra: string[] = [];
  if (p.candles && strike !== null) {
    try {
      const again = resolveFromCandles(p.candles, parsed[parsed.length - 1]!.at, strike, 15, parsed.length, spacing ?? 15);
      samplesFromCandles = samplesCanonical(again.samples) === p.canonical;
      candleData = candleDataOf(again.samples, 15);
    } catch {
      samplesFromCandles = false;
    }
    if (!samplesFromCandles) extra.push("samples_from_candles");
  }
  if (refusal) {
    // The refusal stands only if the stored candles show the thin data the memo claims.
    const needed = Math.floor(parsed.length / 2) + 1;
    checks.push(
      check("candles", f.candles, candleData ? String(candleData.distinct) : null),
      check("max_age", f.max_age, candleData ? String(candleData.maxAgeSec) : null),
      check("thin data (ListGate refuses)", "yes", candleData ? (isThin(candleData, needed) ? "yes" : "no") : null),
    );
  }
  return { hashOk: h.ok, hashBits: bits, hashNote, memoFields: f, recomputed, samplesFromCandles, candleData, checks, mismatches: finish(checks, extra) };
}

export interface MeasureCheck {
  hashOk: boolean;
  memoFields: Record<string, string>;
  recomputed: { pools: number; trades: number; window: string } | null;
  checks: Check[];
  mismatches: string[];
  error?: string;
}

/**
 * A `tenmon:measure:v1` memo against its stored dataset (apps/web/lib/measure-core.ts `Dataset`): the hash, the
 * number of pools, the number of trades and the window (first–last trade, unix seconds). The per-pool return
 * times are recomputed on /measured from the same dataset; this check pins what the memo itself claims.
 */
export function verifyMeasure(p: { memoText: string; canonical: string }): MeasureCheck {
  const memo = parseMemo(p.memoText);
  if (!memo || memo.prefix !== "tenmon:measure:v1") throw new RangeError("not a measurement memo (tenmon:measure:v1).");
  const f = memo.fields;
  const h = hashCheck(f.hash, p.canonical);
  const fail = (error: string): MeasureCheck => ({ hashOk: h.ok, memoFields: f, recomputed: null, checks: [h], mismatches: finish([h], ["input"]), error });
  let data: unknown;
  try {
    data = JSON.parse(p.canonical);
  } catch {
    return fail("not valid JSON");
  }
  const pools = (data as { version?: unknown; pools?: unknown }).pools;
  if ((data as { version?: unknown }).version !== 1 || !Array.isArray(pools)) return fail("expected a version 1 dataset with pools");
  let trades = 0;
  let first = Infinity;
  let last = -Infinity;
  for (const [i, pool] of pools.entries()) {
    const list = (pool as { trades?: unknown }).trades;
    if (!Array.isArray(list)) return fail(`pools[${i}].trades: expected an array`);
    for (const t of list) {
      const at = Date.parse(String((t as { block_timestamp?: unknown }).block_timestamp)) / 1000;
      if (!Number.isFinite(at)) return fail(`pools[${i}]: a trade without a valid block_timestamp`);
      trades++;
      if (at < first) first = at;
      if (at > last) last = at;
    }
  }
  if (trades === 0) return fail("no trades in the dataset");
  const recomputed = { pools: pools.length, trades, window: `${first}-${last}` };
  const checks = [h, check("pools", f.pools, String(recomputed.pools)), check("trades", f.trades, String(recomputed.trades)), check("window", f.window, recomputed.window)];
  return { hashOk: h.ok, memoFields: f, recomputed, checks, mismatches: finish(checks, canonicalJson(data) === p.canonical ? [] : ["canonical_form"]) };
}
