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
  passingCents,
  resolveFromCandles,
  resolverMedian,
  runGate,
  samplesCanonical,
  sha256Hex,
  verifyGateRecord,
  verifyResolution,
  verifyMeasure,
  noResolveMemo,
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

  it("floors actionable USD limits without dropping an exact cent or rounding up dust", () => {
    for (const [amount, expected] of [["603.725807", "603.72"], ["603.72", "603.72"], ["0.00999", "0.00"], ["123456789012.999", "123456789012.99"]] as const) {
      expect(passingCents(new D(amount)).toFixed(2)).toBe(expected);
    }
  });

  it("publishes a whole cent that still passes, and verifies legacy rounding separately", () => {
    const raw = runGate(i).overall.maxSafeUsd;
    const cent = raw.toDecimalPlaces(2, D.ROUND_DOWN);
    expect(memo.startsWith("tenmon:v2 ")).toBe(true);
    expect(evidenceRef(parseMemo(memo)!)?.kind).toBe("verdict");
    expect(parseMemo(memo)!.fields.max_safe_usd).toBe(cent.toFixed(2));
    expect(runGate(input(cent.toFixed())).overall.verdict).toBe("PASS");
    expect(runGate(input(cent.plus("0.01").toFixed())).overall.verdict).not.toBe("PASS");
    const legacy = memo.replace("tenmon:v2", "tenmon:v1").replace(/max_safe_usd=\S+/, `max_safe_usd=${raw.toFixed(2)}`);
    expect(verifyVerdict({ memoText: legacy, canonical }).mismatches).toEqual([]);
  });

  it("an honest record: hash and every recomputed field match", () => {
    const v = verifyVerdict({ memoText: memo, canonical });
    expect(v.hashOk).toBe(true);
    expect(v.mismatches).toEqual([]);
    const o = runGate(i).overall;
    expect(v.recomputed).toEqual({ verdict: o.verdict, maxSafeUsd: o.maxSafeUsd.toFixed(2, D.ROUND_DOWN), targetBps: o.targetMoveBps, S: "3" });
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

describe("noresolve: a refusal to resolve on thin data", () => {
  const END = 1_765_400_000;
  const strike = new D("0.00004151");
  // Bichon-like: the last candle closed 86 minutes before the end, at an outlier print.
  const last = END - 86 * 60 - 15;
  const thin = [...Array.from({ length: 20 }, (_, i) => ({ t: last - (20 - i) * 15, c: 0.00008 })), { t: last, c: 0.0714 }];
  const res = resolveFromCandles(thin, END, strike);
  const canonical = samplesCanonical(res.samples);
  const memo = noResolveMemo({ pda: "X", strike: strike.toFixed(), samples: res.samples, periodSec: 15, spacing: 15 });

  it("the memo names the reason and the counts, and has no outcome", () => {
    expect(memo).toMatch(/^tenmon:noresolve:v1 pda=X reason=thin_data candles=1 max_age=5160 median=0\.0714 strike=0\.00004151 n=30 spacing=15 source=coingecko-15s samples=[0-9a-f]{64}$/);
    expect(parseMemo(memo)!.fields.outcome).toBeUndefined();
    expect(evidenceRef(parseMemo(memo)!)).toEqual({ kind: "resolve", hash: sha256Hex(canonical), full: true });
  });

  it("re-runs: the stored candles were thin, so the refusal stands", () => {
    const v = verifyResolution({ memoText: memo, canonical, candles: thin });
    expect(v.mismatches).toEqual([]);
    expect(v.checks.map((c) => c.name)).toEqual(["hash", "median", "n", "spacing", "candles", "max_age", "thin data (ListGate refuses)"]);
  });

  it("without the candles the refusal cannot be re-run", () => {
    const v = verifyResolution({ memoText: memo, canonical });
    expect(v.mismatches).toEqual(expect.arrayContaining(["candles", "max_age", "thin data (ListGate refuses)"]));
  });

  it("a refusal on data that was not thin fails the re-run", () => {
    const fresh = Array.from({ length: 60 }, (_, i) => ({ t: END - 15 - (59 - i) * 15, c: 0.00004 + i * 0.0000001 }));
    const r = resolveFromCandles(fresh, END, strike);
    const m = noResolveMemo({ pda: "X", strike: strike.toFixed(), samples: r.samples, periodSec: 15, spacing: 15 });
    const v = verifyResolution({ memoText: m, canonical: samplesCanonical(r.samples), candles: fresh });
    expect(v.mismatches).toEqual(["thin data (ListGate refuses)"]);
  });
});

describe("verifyMeasure", () => {
  const trade = (iso: string) => ({ block_timestamp: iso, block_number: 1, kind: "buy", price_to_in_usd: "1" });
  const data = {
    version: 1,
    params: { pushBps: 500, activeTrades15m: 60, minLiquidityUsd: 3000, tailSec: 60 },
    boardAt: "2026-12-11T00:00:00.000Z",
    pools: [
      { address: "A", readAt: "2026-12-11T00:10:00.000Z", trades: [trade("2026-12-11T00:00:05Z"), trade("2026-12-11T00:01:00Z")] },
      { address: "B", readAt: "2026-12-11T00:10:00.000Z", trades: [trade("2026-12-11T00:02:00Z")] },
    ],
  };
  const canonical = canonicalJson(data);
  const t0 = Date.parse("2026-12-11T00:00:05Z") / 1000;
  const t1 = Date.parse("2026-12-11T00:02:00Z") / 1000;
  const memo = `tenmon:measure:v1 hash=${sha256Hex(canonical)} pools=2 trades=3 window=${t0}-${t1}`;

  it("hash, pools, trades and window all match", () => {
    const v = verifyMeasure({ memoText: memo, canonical });
    expect(v.mismatches).toEqual([]);
    expect(v.recomputed).toEqual({ pools: 2, trades: 3, window: `${t0}-${t1}` });
  });

  it("a dropped trade changes the hash and the count", () => {
    const fewer = canonicalJson({ ...data, pools: [data.pools[0], { ...data.pools[1], trades: [] }] });
    expect(verifyMeasure({ memoText: memo, canonical: fewer }).mismatches).toEqual(expect.arrayContaining(["hash", "trades", "window"]));
  });

  it("rejects what is not a dataset", () => {
    expect(verifyMeasure({ memoText: memo, canonical: "[]" }).error).toMatch(/version 1 dataset/);
  });
});
