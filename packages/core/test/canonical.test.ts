import { describe, expect, it } from "vitest";
import {
  D,
  DEFAULT_ARB_CLOSE_SEC,
  DEFAULT_BUNDLE_TIP_USD,
  DEFAULT_SAFETY_FACTOR,
  assumptionsHash,
  canonicalJson,
  keeperMedian,
  sha256Hex,
  type GateInput,
} from "../src/index.js";
import { pool } from "./helpers.js";

describe("canonicalJson (PLAN Task 7)", () => {
  it("sorts keys, renders Decimal as toFixed, no whitespace; known sha256", () => {
    const s = canonicalJson({ b: 1, a: [new D("1.50"), "x"], c: { z: true, y: null } });
    expect(s).toBe('{"a":["1.5","x"],"b":1,"c":{"y":null,"z":true}}');
    expect(sha256Hex(s)).toBe("ad557b717448266e71fb5749325163fb4a55f2ae7c1c73a46cbf984781fde2e4");
  });

  it("throws on a non-integer JS number", () => {
    expect(() => canonicalJson(1.5)).toThrow(TypeError);
  });

  it("assumptionsHash is stable and changes with S", () => {
    const mk = (s: number): GateInput => ({
      pool: pool(1e6, 1000, 1, "quote", 20, 5),
      profile: keeperMedian(),
      stake: { kind: "perps", positionLimitUsd: { value: new D(1000), source: "manual", at: "t", exactness: "exact" } },
      targetsBps: [500],
      arbCloseSec: DEFAULT_ARB_CLOSE_SEC,
      bundleTipUsd: DEFAULT_BUNDLE_TIP_USD,
      safetyFactor: { ...DEFAULT_SAFETY_FACTOR, value: new D(s) },
    });
    expect(assumptionsHash(mk(3))).toBe(assumptionsHash(mk(3)));
    expect(assumptionsHash(mk(3))).not.toBe(assumptionsHash(mk(4)));
  });
});
