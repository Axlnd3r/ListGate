import { describe, expect, it } from "vitest";
import {
  D,
  DEFAULT_ARB_CLOSE_SEC,
  DEFAULT_BUNDLE_TIP_USD,
  DEFAULT_SAFETY_FACTOR,
  canonicalJson,
  evidenceRef,
  keeperMedian,
  memoUsd,
  parseMemo,
  resolveFromCandles,
  resolverMedian,
  runGate,
  samplesCanonical,
  sha256Hex,
  verifyGateRecord,
  verifyResolution,
  verdictMemo,
  verifyVerdict,
  type GateInput,
} from "../src/index";
import { pool } from "./helpers";

const AT = "2026-12-11T00:00:00.000Z";
const manual = (v: string) => ({ value: new D(v), source: "manual" as const, at: AT, exactness: "exact" as const });
const P = pool("675224307.16269", "122.668423402", "61.213483656", "quote", 2, 123);

function input(size: string): GateInput {
  return {
    pool: P,
    profile: keeperMedian(),
    stake: { kind: "perps", positionLimitUsd: manual(size) },
    targetsBps: [500, 1000, 2500],
    arbCloseSec: DEFAULT_ARB_CLOSE_SEC,
    bundleTipUsd: DEFAULT_BUNDLE_TIP_USD,
    safetyFactor: DEFAULT_SAFETY_FACTOR,
  };
}

const verdictMemoOf = (i: GateInput) => verdictMemo(runGate(i));

/** Change one digit of the base reserve inside the canonical text. */
function tamper(canonical: string): string {
  const out = canonical.replace('"value":"675224307.16269"', '"value":"675224307.16268"');
  expect(out).not.toBe(canonical);
  return out;
}

describe("parseMemo and evidenceRef", () => {
  it("reads the prefix and key=value fields, ignoring the [len] prefix of RPC memo strings", () => {
    const m = parseMemo("[42] tenmon:v1 verdict=PASS hash=ab S=3");
    expect(m).toEqual({ prefix: "tenmon:v1", fields: { verdict: "PASS", hash: "ab", S: "3" } });
    expect(parseMemo("hello world")).toBeNull();
  });

  it("finds the evidence hash and says when only a prefix is on chain", () => {
    const h = "a".repeat(64);
    expect(evidenceRef(parseMemo(`tenmon:v1 hash=${h}`)!)).toEqual({ kind: "verdict", hash: h, full: true });
    expect(evidenceRef(parseMemo(`tenmon:market:v1 hash=${h.slice(0, 16)}`)!)).toEqual({ kind: "market", hash: h.slice(0, 16), full: false });
    expect(evidenceRef(parseMemo(`tenmon:market:v2 hash=${h}`)!)).toEqual({ kind: "market", hash: h, full: true });
    expect(evidenceRef(parseMemo(`tenmon:resolve:v1 samples=${h.slice(0, 32)}`)!)).toEqual({ kind: "resolve", hash: h.slice(0, 32), full: false });
    expect(evidenceRef(parseMemo(`tenmon:resolve:v2 samples=${h}`)!)).toEqual({ kind: "resolve", hash: h, full: true });
    expect(evidenceRef(parseMemo("tenmon:flag:v2 pda=x cost=1")!)).toEqual({ kind: "flag", hash: null, full: false });
    expect(evidenceRef(parseMemo("tenmon:refuse:v1 pool=x")!)).toEqual({ kind: "refuse", hash: null, full: false });
    expect(evidenceRef(parseMemo("tenmon:unknown:v9 a=b")!)).toBeNull();
  });
});

describe("verifyVerdict", () => {
  const i = input("1000");
  const canonical = canonicalJson(i);
  const memo = verdictMemoOf(i);

  it("an honest record: hash and every recomputed field match", () => {
    const v = verifyVerdict({ memoText: memo, canonical });
    expect(v.hashOk).toBe(true);
    expect(v.mismatches).toEqual([]);
    const o = runGate(i).overall;
    expect(v.recomputed).toEqual({ verdict: o.verdict, maxSafeUsd: o.maxSafeUsd.toFixed(2), targetBps: o.targetMoveBps, S: "3" });
    expect(v.memoFields.verdict).toBe(o.verdict);
  });

  it("one digit changed in the input → hashOk = false", () => {
    const v = verifyVerdict({ memoText: memo, canonical: tamper(canonical) });
    expect(v.hashOk).toBe(false);
    expect(v.mismatches).toContain("hash");
  });

  it("the verdict changed in the memo → mismatch", () => {
    const o = runGate(i).overall.verdict;
    const other = o === "FAIL" ? "PASS" : "FAIL";
    const v = verifyVerdict({ memoText: memo.replace(`verdict=${o}`, `verdict=${other}`), canonical });
    expect(v.hashOk).toBe(true);
    expect(v.mismatches).toEqual(["verdict"]);
  });

  it("max safe size changed in the memo → mismatch", () => {
    const v = verifyVerdict({ memoText: memo.replace(/max_safe_usd=\S+/, "max_safe_usd=999999.00"), canonical });
    expect(v.mismatches).toEqual(["max_safe_usd"]);
  });

  it("input that does not parse: reported, no recomputed numbers", () => {
    const v = verifyVerdict({ memoText: memo, canonical: "{}" });
    expect(v.recomputed).toBeNull();
    expect(v.mismatches).toContain("input");
    expect(v.error).toMatch(/missing field/);
  });

  it("the wrong memo kind is refused", () => {
    expect(() => verifyVerdict({ memoText: "tenmon:resolve:v2 samples=x", canonical })).toThrow(/not a verdict memo/);
  });
});

describe("verifyGateRecord (market, flag, refusal)", () => {
  const pmInput: GateInput = { ...input("1"), profile: resolverMedian(), stake: { kind: "pm", vaultUsd: manual("40") }, targetsBps: [1000] };
  const r = runGate(pmInput);
  const pt = r.perTarget[0]!;
  const cost = pt.range.headline.costUsd!;
  const safe = pt.verdict.maxSafeUsd;
  const canonical = canonicalJson(pmInput);

  it("memoUsd formats like the memos: cents from $1, three significant digits below", () => {
    expect(memoUsd(new D("1677.474"))).toBe("1677.47");
    expect(memoUsd(new D("0.000127412"))).toBe("0.000127");
  });

  it("market v2: cost and safe size recomputed from the stored input", () => {
    const memo = `tenmon:market:v2 id=7 pda=X pool=${P.address} strike=0.1 sym=T end=1 dep=5 cost=${cost.toFixed(2)} safe=${safe.toFixed(2)} target_bps=1000 hash=${r.assumptionsHash} basis=active trades15m=90`;
    const v = verifyGateRecord({ kind: "market", memoText: memo, canonical });
    expect(v.hashOk).toBe(true);
    expect(v.mismatches).toEqual([]);
    expect(verifyGateRecord({ kind: "market", memoText: memo.replace(/cost=\S+/, "cost=1.00"), canonical }).mismatches).toEqual(["cost"]);
  });

  it("flag: cost, safe size, verdict and slot; tampered input fails the hash", () => {
    const memo = `tenmon:flag:v2 pda=X cost=${memoUsd(cost)} safe=${memoUsd(safe)} vault=40.00 verdict=${pt.verdict.verdict} basis=active trades15m=90 slot=${P.slot} hash=${r.assumptionsHash}`;
    expect(verifyGateRecord({ kind: "flag", memoText: memo, canonical }).mismatches).toEqual([]);
    const bad = verifyGateRecord({ kind: "flag", memoText: memo, canonical: tamper(canonical) });
    expect(bad.hashOk).toBe(false);
  });

  it("refusal: pool, cost and safe size", () => {
    const memo = `tenmon:refuse:v1 pool=${P.address} sym=T cost=${memoUsd(cost)} safe=${memoUsd(safe)} target_bps=1000 basis=quiet trades15m=3 hash=${r.assumptionsHash}`;
    expect(verifyGateRecord({ kind: "refuse", memoText: memo, canonical }).mismatches).toEqual([]);
    expect(verifyGateRecord({ kind: "refuse", memoText: memo.replace(`pool=${P.address}`, "pool=other"), canonical }).mismatches).toEqual(["pool"]);
  });
});

describe("verifyResolution", () => {
  const END = 1_765_400_000;
  const candles = Array.from({ length: 41 }, (_, i) => ({ t: END - 600 + i * 15, c: 0.00001 + i * 0.000001 }));
  const strike = new D("0.00003");
  const res = resolveFromCandles(candles, END, strike);
  const canonical = samplesCanonical(res.samples);
  const full = sha256Hex(canonical);
  const memoV2 = `tenmon:resolve:v2 pda=X outcome=${res.outcome} median=${res.median.toSignificantDigits(8).toFixed()} strike=${strike.toFixed()} n=30 spacing=15 source=coingecko-15s samples=${full}`;

  it("samplesCanonical is the string markets.ts hashes: at:price joined by commas", () => {
    expect(canonical.split(",")).toHaveLength(30);
    expect(canonical.startsWith(`${END - 29 * 15}:`)).toBe(true);
  });

  it("v2: full hash, median, outcome, count and spacing all match; candles reproduce the samples", () => {
    const v = verifyResolution({ memoText: memoV2, canonical, candles });
    expect(v.hashOk).toBe(true);
    expect(v.hashBits).toBe(256);
    expect(v.mismatches).toEqual([]);
    expect(v.recomputed).toMatchObject({ outcome: res.outcome, n: 30, median: res.median.toSignificantDigits(8).toFixed() });
    expect(v.samplesFromCandles).toBe(true);
  });

  it("v1: only a 128-bit prefix is on chain, and the check says so", () => {
    const v = verifyResolution({ memoText: memoV2.replace("resolve:v2", "resolve:v1").replace(full, full.slice(0, 32)), canonical });
    expect(v.hashOk).toBe(true);
    expect(v.hashBits).toBe(128);
    expect(v.hashNote).toMatch(/128-bit prefix/);
  });

  it("one sample price changed → hash fails", () => {
    const parts = canonical.split(",");
    parts[3] = parts[3]!.replace(/:(.*)$/, ":0.5");
    const v = verifyResolution({ memoText: memoV2, canonical: parts.join(",") });
    expect(v.hashOk).toBe(false);
    expect(v.mismatches).toContain("hash");
  });

  it("the outcome changed in the memo → mismatch", () => {
    const flipped = res.outcome === "yes" ? "no" : "yes";
    const v = verifyResolution({ memoText: memoV2.replace(`outcome=${res.outcome}`, `outcome=${flipped}`), canonical });
    expect(v.mismatches).toEqual(["outcome"]);
  });

  it("candles that do not give these samples are reported", () => {
    const other = candles.map((c) => ({ ...c, c: c.c * 2 }));
    const v = verifyResolution({ memoText: memoV2, canonical, candles: other });
    expect(v.samplesFromCandles).toBe(false);
    expect(v.mismatches).toContain("samples_from_candles");
  });
});
