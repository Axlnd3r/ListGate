import { describe, expect, it } from "vitest";
import {
  D,
  DEFAULT_ARB_CLOSE_SEC,
  DEFAULT_BUNDLE_TIP_USD,
  DEFAULT_SAFETY_FACTOR,
  DEFAULT_TARGETS_BPS,
  medianProfile,
  pmTargetBps,
  resolverMedian,
  runGate,
  type GateInput,
  type StakeModel,
} from "../src/index.js";
import { close, pool } from "./helpers.js";

const planKeeper = () => medianProfile("KEEPER_MEDIAN", 12, new D(7), "manual", "unverified");
const usd = (v: string | number) => ({ value: new D(String(v)), source: "manual" as const, at: "t", exactness: "exact" as const });
const perps = (limit: number): StakeModel => ({ kind: "perps", positionLimitUsd: usd(limit) });

function input(p: ReturnType<typeof pool>, stake: StakeModel, targets = [...DEFAULT_TARGETS_BPS], profile = planKeeper()): GateInput {
  return {
    pool: p,
    profile,
    stake,
    targetsBps: targets,
    arbCloseSec: DEFAULT_ARB_CLOSE_SEC,
    bundleTipUsd: DEFAULT_BUNDLE_TIP_USD,
    safetyFactor: DEFAULT_SAFETY_FACTOR,
  };
}

describe("runGate (PLAN Task 7 hand vectors)", () => {
  const cases = [
    { name: "G", p: () => pool(1e6, 1000, 1, "quote", 20, 5), overall: "FAIL", ratio: "0.091955578499282", safe: "30.6518594997607" },
    { name: "2.5e7/25000", p: () => pool(2.5e7, 25000, 1, "quote", 20, 5), overall: "WARN", ratio: "2.29888946248204", safe: "766.296487494013" },
    { name: "1e9/1e6", p: () => pool(1e9, 1e6, 1, "quote", 20, 5), overall: "PASS", ratio: "91.955578499282", safe: "30651.8594997607" },
  ];
  for (const c of cases) {
    it(`${c.name} → ${c.overall}`, () => {
      const r = runGate(input(c.p(), perps(1000)));
      expect(r.overall.verdict).toBe(c.overall);
      expect(r.overall.targetMoveBps).toBe(500);
      close(r.overall.ratio!, c.ratio);
      close(r.overall.maxSafeUsd, c.safe);
      expect(r.assumptionsHash).toMatch(/^[0-9a-f]{64}$/);
      expect(r.pushTable).toHaveLength(6);
    });
  }

  it("per-target ratios on G", () => {
    const r = runGate(input(pool(1e6, 1000, 1, "quote", 20, 5), perps(1000)));
    close(r.perTarget[1]!.verdict.ratio!, "0.167533634714589");
    close(r.perTarget[2]!.verdict.ratio!, "0.357167158516941");
  });

  it("pm on G with resolverMedian", () => {
    const r = runGate(
      input(pool(1e6, 1000, 1, "quote", 20, 5), { kind: "pm", vaultUsd: usd(100) }, [1000], resolverMedian()),
    );
    expect(r.overall.verdict).toBe("FAIL");
    close(r.overall.ratio!, "0.382934022204774");
    close(r.overall.maxSafeUsd, "12.7644674068258");
  });

  it("zero reward → ratio null, PASS (Review Focus 3)", () => {
    const r = runGate(input(pool(1e6, 1000, 1, "quote", 20, 5), perps(0)));
    expect(r.overall.ratio).toBeNull();
    expect(r.overall.verdict).toBe("PASS");
    close(r.overall.maxSafeUsd, "30.6518594997607");
  });

  it("pmTargetBps", () => {
    expect(pmTargetBps(new D("0.001"), new D("0.0011"))).toBe(1000);
    expect(pmTargetBps(new D("0.001"), new D("0.00095"))).toBe(500);
    expect(pmTargetBps(new D("0.001"), new D("0.001"))).toBe(1);
    expect(pmTargetBps(new D("0.001"), new D("0.00100015"))).toBe(2);
  });
});
