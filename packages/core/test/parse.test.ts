import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  CanonicalInputError,
  D,
  DEFAULT_ARB_CLOSE_SEC,
  DEFAULT_BUNDLE_TIP_USD,
  DEFAULT_SAFETY_FACTOR,
  canonicalJson,
  keeperMedian,
  parseGateInput,
  resolverMedian,
  runGate,
  spotAtRead,
  type GateInput,
} from "../src/index";
import { pool } from "./helpers";

const AT = "2026-12-11T00:00:00.000Z";
const manual = (v: string) => ({ value: new D(v), source: "manual" as const, at: AT, exactness: "exact" as const });

function perps(size: string, p = pool("675224307.16269", "122.668423402", "61.213483656", "quote", 2, 123)): GateInput {
  return {
    pool: p,
    profile: keeperMedian(),
    stake: { kind: "perps", positionLimitUsd: manual(size) },
    targetsBps: [500, 1000, 2500],
    arbCloseSec: DEFAULT_ARB_CLOSE_SEC,
    bundleTipUsd: DEFAULT_BUNDLE_TIP_USD,
    safetyFactor: DEFAULT_SAFETY_FACTOR,
  };
}

function pm(vault: string): GateInput {
  return {
    ...perps("1"),
    profile: resolverMedian(),
    stake: { kind: "pm", vaultUsd: manual(vault) },
    targetsBps: [731],
  };
}

function spot(): GateInput {
  return {
    ...perps("1000"),
    profile: spotAtRead({ value: true, source: "assumed", at: AT, exactness: "assumed", note: "worst case" }),
  };
}

/** Same report, compared through the canonical form (Decimal instances are not deep-equal). */
function sameReport(a: GateInput, b: GateInput): void {
  const ra = runGate(a);
  const rb = runGate(b);
  expect(canonicalJson({ ...rb, input: null })).toBe(canonicalJson({ ...ra, input: null }));
  expect(rb.assumptionsHash).toBe(ra.assumptionsHash);
}

describe("parseGateInput", () => {
  it.each([
    ["perps, keeper median", perps("1000")],
    ["perps with a vault cap", { ...perps("1000"), stake: { kind: "perps" as const, positionLimitUsd: manual("1000"), vaultUsd: manual("40") } }],
    ["pm, resolver median", pm("40")],
    ["spot at read", spot()],
  ])("round-trips %s: canonical(parse(canonical(x))) === canonical(x), same report", (_name, input) => {
    const c = canonicalJson(input);
    const parsed = parseGateInput(c);
    expect(canonicalJson(parsed)).toBe(c);
    sameReport(input, parsed);
  });

  it("rebuilds Decimals in the core configuration (precision 50), never JS numbers", () => {
    const parsed = parseGateInput(canonicalJson(perps("1000")));
    expect(D.isDecimal(parsed.pool.baseReserve.value)).toBe(true);
    expect(parsed.pool.baseReserve.value.toFixed()).toBe("675224307.16269");
    expect(D.isDecimal(parsed.profile.holdSec.value)).toBe(true);
    expect(typeof parsed.profile.samplesTotal.value).toBe("number");
    expect(typeof parsed.profile.atomicReadable.value).toBe("boolean");
  });

  it("property: any valid pool and size round-trip and give the same report", () => {
    const amount = fc
      .tuple(fc.integer({ min: 1, max: 10 ** 9 }), fc.integer({ min: 0, max: 999_999 }))
      .map(([i, f]) => `${i}.${String(f).padStart(6, "0")}`);
    fc.assert(
      fc.property(amount, amount, amount, fc.integer({ min: 0, max: 100 }), fc.integer({ min: 0, max: 200 }), fc.constantFrom("input", "quote"), (b, q, size, lp, other, side) => {
        const input = perps(size, pool(b, q, "61.2", side as "input" | "quote", lp, other));
        const c = canonicalJson(input);
        const parsed = parseGateInput(c);
        expect(canonicalJson(parsed)).toBe(c);
        sameReport(input, parsed);
      }),
      { numRuns: 60 },
    );
  });

  const base = () => JSON.parse(canonicalJson(perps("1000"))) as Record<string, any>;
  const bad: [string, (j: Record<string, any>) => void, RegExp][] = [
    ["an unknown top-level field", (j) => (j.extra = 1), /unknown field "extra"/],
    ["a missing field", (j) => delete j.safetyFactor, /missing field "safetyFactor"/],
    ["an unknown nested field", (j) => (j.pool.baseReserve.hint = "x"), /pool\.baseReserve: unknown field "hint"/],
    ["a number where a decimal string belongs", (j) => (j.pool.baseReserve.value = 5), /pool\.baseReserve\.value: expected a decimal string/],
    ["a malformed decimal", (j) => (j.pool.quoteReserve.value = "1e5"), /pool\.quoteReserve\.value: expected a decimal string/],
    ["a fractional integer field", (j) => (j.pool.slot = 1.5), /pool\.slot: expected an integer/],
    ["an unknown source label", (j) => (j.pool.quoteUsd.source = "guess"), /pool\.quoteUsd\.source/],
    ["an unknown profile", (j) => (j.profile.kind = "TWAP"), /profile\.kind/],
    ["an unknown stake kind", (j) => (j.stake.kind = "spot"), /stake\.kind/],
    ["a non-integer target", (j) => (j.targetsBps = [500, "x"]), /targetsBps\[1\]/],
  ];
  it.each(bad)("rejects %s", (_name, mutate, message) => {
    const j = base();
    mutate(j);
    expect(() => parseGateInput(JSON.stringify(j))).toThrow(CanonicalInputError);
    expect(() => parseGateInput(JSON.stringify(j))).toThrow(message);
  });

  it("rejects text that is not JSON", () => {
    expect(() => parseGateInput("{not json")).toThrow(CanonicalInputError);
  });
});
