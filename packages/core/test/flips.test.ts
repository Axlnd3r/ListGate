import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  D,
  DEFAULT_ARB_CLOSE_SEC,
  DEFAULT_BUNDLE_TIP_USD,
  DEFAULT_SAFETY_FACTOR,
  defaultProfile,
  flipPoints,
  keeperMedian,
  resolverMedian,
  runGate,
  type GateInput,
  type ProfileKind,
} from "../src/index";
import { pool } from "./helpers";

const AT = "2026-12-12T00:00:00.000Z";
const manual = (v: string) => ({ value: new D(v), source: "manual" as const, at: AT, exactness: "exact" as const });
// Mainnet PumpSwap reserves (the same pool the parse and verify tests use): about $15k of quote depth.
const P = pool("675224307.16269", "122.668423402", "61.213483656", "quote", 2, 123);

function perps(size: string, profile = keeperMedian()): GateInput {
  return {
    pool: P,
    profile,
    stake: { kind: "perps", positionLimitUsd: manual(size) },
    targetsBps: [500, 1000, 2500],
    arbCloseSec: DEFAULT_ARB_CLOSE_SEC,
    bundleTipUsd: DEFAULT_BUNDLE_TIP_USD,
    safetyFactor: DEFAULT_SAFETY_FACTOR,
  };
}

function pm(vault: string): GateInput {
  return { ...perps("1", resolverMedian()), stake: { kind: "pm", vaultUsd: manual(vault) }, targetsBps: [731] };
}

const RANK = { PASS: 0, WARN: 1, FAIL: 2 } as const;
const verdictAt = (i: GateInput) => runGate(i).overall.verdict;
const atSize = (i: GateInput, x: string): GateInput =>
  i.stake.kind === "pm" ? { ...i, stake: { kind: "pm", vaultUsd: manual(x) } } : { ...i, stake: { kind: "perps", positionLimitUsd: manual(x) } };
const atDepth = (i: GateInput, k: string): GateInput => ({
  ...i,
  pool: {
    ...i.pool,
    baseReserve: { ...i.pool.baseReserve, value: i.pool.baseReserve.value.times(k) },
    quoteReserve: { ...i.pool.quoteReserve, value: i.pool.quoteReserve.value.times(k) },
  },
});

describe("flipPoints: size", () => {
  it.each([
    ["perps, keeper median, PASS", perps("300")],
    ["perps, keeper median, WARN", perps("1000")],
    ["perps, keeper median, FAIL", perps("1000000")],
    ["perps, spot at read", perps("1000", defaultProfile("SPOT_AT_READ", AT))],
    ["pm, resolver median", pm("100")],
  ])("%s: WARN boundary equals maxSafeUsd to the cent", (_name, input) => {
    const f = flipPoints(input);
    const maxSafe = runGate(input).overall.maxSafeUsd;
    expect(f.size.warnAboveUsd).not.toBeNull();
    // warnAboveUsd is the largest cent that still passes; maxSafeUsd is the exact PASS boundary.
    expect(f.size.warnAboveUsd!.lte(maxSafe)).toBe(true);
    expect(maxSafe.minus(f.size.warnAboveUsd!).lt("0.01")).toBe(true);
  });

  it("the verdict holds at each boundary and flips one cent above it", () => {
    for (const input of [perps("300"), perps("1000"), pm("50")]) {
      const f = flipPoints(input);
      const warn = f.size.warnAboveUsd!;
      const fail = f.size.failAboveUsd!;
      expect(warn.lt(fail)).toBe(true);
      expect(verdictAt(atSize(input, warn.toFixed()))).toBe("PASS");
      expect(RANK[verdictAt(atSize(input, warn.plus("0.01").toFixed()))]).toBeGreaterThanOrEqual(1);
      expect(RANK[verdictAt(atSize(input, fail.toFixed()))]).toBeLessThanOrEqual(1);
      expect(verdictAt(atSize(input, fail.plus("0.01").toFixed()))).toBe("FAIL");
    }
  });

  it("FAIL boundary is S × the WARN boundary (ratio 1 vs ratio S, same cost)", () => {
    const f = flipPoints(pm("100"));
    const s = DEFAULT_SAFETY_FACTOR.value;
    expect(f.size.failAboveUsd!.minus(f.size.warnAboveUsd!.times(s)).abs().lte("0.04")).toBe(true);
  });

  it("a perps stake capped by a vault never flips past the cap: null", () => {
    const input: GateInput = { ...perps("1000"), stake: { kind: "perps", positionLimitUsd: manual("1000"), vaultUsd: manual("1") } };
    const f = flipPoints(input);
    expect(f.verdict).toBe("PASS");
    expect(f.size.warnAboveUsd).toBeNull();
    expect(f.size.failAboveUsd).toBeNull();
  });
});

describe("flipPoints: oracle profiles", () => {
  it("re-runs the gate under every profile at the same size", () => {
    const input = perps("5000");
    const f = flipPoints(input);
    expect(f.profiles.map((p) => p.kind)).toEqual(["SPOT_AT_READ", "KEEPER_MEDIAN", "RESOLVER_MEDIAN"]);
    for (const p of f.profiles) {
      const expected = verdictAt({ ...input, profile: defaultProfile(p.kind as ProfileKind, AT) });
      expect(p.verdict).toBe(expected);
      expect(p.current).toBe(p.kind === "KEEPER_MEDIAN");
    }
    // Spot at read needs one push, a median needs many: spot can only be the same or worse.
    const spot = f.profiles.find((p) => p.kind === "SPOT_AT_READ")!;
    expect(RANK[spot.verdict]).toBeGreaterThanOrEqual(RANK[f.verdict]);
  });
});

describe("flipPoints: quote depth", () => {
  it("the drop matches the linear scaling of a constant-product cost (k·ratio = S, k·ratio = 1)", () => {
    // On x·y = k every cost of a fixed % move scales with the reserves, so the ratio scales with the depth factor.
    const input = perps("300");
    expect(runGate(input).overall.verdict).toBe("PASS");
    const ratio = runGate(input).overall.ratio!;
    const f = flipPoints(input);
    const warnDrop = new D(1).minus(DEFAULT_SAFETY_FACTOR.value.div(ratio)).times(100);
    const failDrop = new D(1).minus(new D(1).div(ratio)).times(100);
    expect(f.depth.warnAtDropPct!.minus(warnDrop).abs().lte("0.011")).toBe(true);
    expect(f.depth.failAtDropPct!.minus(failDrop).abs().lte("0.011")).toBe(true);
  });

  it("at the reported drop the verdict has flipped; 0.05 points less it has not", () => {
    const input = pm("50");
    const f = flipPoints(input);
    expect(f.verdict).toBe("PASS");
    for (const [drop, level] of [[f.depth.warnAtDropPct!, 1], [f.depth.failAtDropPct!, 2]] as const) {
      const k = (d: InstanceType<typeof D>) => new D(1).minus(d.div(100)).toFixed();
      expect(RANK[verdictAt(atDepth(input, k(drop)))]).toBeGreaterThanOrEqual(level);
      expect(RANK[verdictAt(atDepth(input, k(drop.minus("0.05"))))]).toBeLessThan(level);
    }
  });

  it("already WARN or FAIL: drop 0; nothing at stake: never (null)", () => {
    const fail = flipPoints(perps("1000000"));
    expect(fail.verdict).toBe("FAIL");
    expect(fail.depth.warnAtDropPct!.isZero()).toBe(true);
    expect(fail.depth.failAtDropPct!.isZero()).toBe(true);
    const none = flipPoints(perps("0"));
    expect(none.verdict).toBe("PASS");
    expect(none.depth.warnAtDropPct).toBeNull();
    expect(none.size.warnAboveUsd!.gt(0)).toBe(true);
  });
});

describe("flipPoints: monotonic (property)", () => {
  it("a bigger market never gets a better verdict, a deeper pool never a worse one", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 5_000_000 }),
        fc.integer({ min: 1, max: 5_000_000 }),
        fc.integer({ min: 1, max: 1000 }),
        fc.integer({ min: 1, max: 1000 }),
        (a, b, k1, k2) => {
          const [lo, hi] = a <= b ? [a, b] : [b, a];
          expect(RANK[verdictAt(perps(String(lo)))]).toBeLessThanOrEqual(RANK[verdictAt(perps(String(hi)))]);
          const [thin, deep] = k1 <= k2 ? [k1, k2] : [k2, k1];
          const base = perps("20000");
          expect(RANK[verdictAt(atDepth(base, String(thin / 1000)))]).toBeGreaterThanOrEqual(RANK[verdictAt(atDepth(base, String(deep / 1000)))]);
        },
      ),
      { numRuns: 60 },
    );
  });

  it("the reported boundaries agree with sizes drawn at random", () => {
    const input = perps("1000");
    const f = flipPoints(input);
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 20_000_000 }), (cents) => {
        const x = new D(cents).div(100);
        const v = verdictAt(atSize(input, x.toFixed()));
        const expected = x.lte(f.size.warnAboveUsd!) ? "PASS" : x.lte(f.size.failAboveUsd!) ? "WARN" : "FAIL";
        expect(v).toBe(expected);
      }),
      { numRuns: 80 },
    );
  });

  it("stays cheap enough to run on every slider move", () => {
    const f = flipPoints(perps("1000"));
    expect(f.runs).toBeLessThan(250);
  });
});
