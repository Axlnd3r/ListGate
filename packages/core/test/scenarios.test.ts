import { describe, expect, it } from "vitest";
import {
  D,
  DEFAULT_ARB_CLOSE_SEC,
  DEFAULT_BUNDLE_TIP_USD,
  costRange,
  keeperMedian,
  medianProfile,
  resolverMedian,
  spotAtRead,
} from "../src/index";
import { close, pool } from "./helpers";

const G = () => pool(1e6, 1000, 1, "quote", 20, 5);
const atomic = (v: boolean) => ({ value: v, source: "assumed" as const, at: "t", exactness: "assumed" as const });
// PLAN hand vectors (2026-12-04) were computed for a 12-sample keeper (needed 7, hold 42 s).
const planKeeper = () => medianProfile("KEEPER_MEDIAN", 12, new D(7), "manual", "unverified");

function find(r: ReturnType<typeof costRange>, scenario: string, dir: string) {
  return r.scenarios.find((s) => s.scenario === scenario && s.direction === dir)!;
}

describe("costRange (PLAN Task 6 hand vectors)", () => {
  it("spotAtRead(true), 1000 bps", () => {
    const r = costRange(G(), spotAtRead(atomic(true)), 1000, DEFAULT_ARB_CLOSE_SEC, DEFAULT_BUNDLE_TIP_USD);
    expect(r.headline.scenario).toBe("A_ATOMIC_BUNDLE");
    expect(r.headline.direction).toBe("up");
    close(r.headline.costUsd!, "0.239277767417711");
    expect(r.upper.scenario).toBe("C_TIMED");
    close(r.upper.costUsd!, "2.39333763877984");
    expect(find(r, "C_CONTINUOUS", "up").pushes).toBe(1);
    const b = find(r, "B_LEADER_WINDOW", "up");
    expect(b.applicable).toBe(true);
    close(b.costUsd!, "0.239277767417711");
    close(r.capitalUsd, "48.8819894374239");
    expect(r.scenarios).toHaveLength(8);
  });

  it("12-sample keeper, 1000 bps", () => {
    const r = costRange(G(), planKeeper(), 1000, DEFAULT_ARB_CLOSE_SEC, DEFAULT_BUNDLE_TIP_USD);
    expect(r.headline.scenario).toBe("C_TIMED");
    expect(r.headline.direction).toBe("up");
    close(r.headline.costUsd!, "16.7533634714589");
    expect(r.upper.scenario).toBe("C_CONTINUOUS");
    close(r.upper.costUsd!, "251.300452071883");
    expect(r.upper.pushes).toBe(105); // 42 / 0.4 exactly, Review Focus 5
    expect(find(r, "A_ATOMIC_BUNDLE", "up").applicable).toBe(false);
    expect(find(r, "B_LEADER_WINDOW", "up").applicable).toBe(false);
    close(find(r, "C_TIMED", "down").costUsd!, "20.3299012807947");
    expect(r.exactness).toBe("unverified");
  });

  it("12-sample keeper, 500 bps", () => {
    const r = costRange(G(), planKeeper(), 500, DEFAULT_ARB_CLOSE_SEC, DEFAULT_BUNDLE_TIP_USD);
    close(r.headline.costUsd!, "4.5977789249641");
    close(r.upper.costUsd!, "68.9666838744615");
  });

  it("30-sample median 20 s apart (PLAN resolver vector), 1000 bps", () => {
    const plan = medianProfile("RESOLVER_MEDIAN", 30, new D(20), "manual", "exact");
    const r = costRange(G(), plan, 1000, DEFAULT_ARB_CLOSE_SEC, DEFAULT_BUNDLE_TIP_USD);
    expect(r.headline.scenario).toBe("C_TIMED");
    close(r.headline.costUsd!, "38.2934022204774");
    close(r.upper.costUsd!, "1795.00322908488");
    expect(r.upper.pushes).toBe(750);
  });

  it("resolverMedian (15 s apart): same 16 samples to win, 225 s hold", () => {
    const r = costRange(G(), resolverMedian(), 1000, DEFAULT_ARB_CLOSE_SEC, DEFAULT_BUNDLE_TIP_USD);
    expect(resolverMedian().holdSec.value.toFixed()).toBe("225");
    close(r.headline.costUsd!, "38.2934022204774"); // 16 × 2.39333763877984
    expect(r.upper.pushes).toBe(563); // ceil(225 / 0.4)
    close(r.upper.costUsd!, "1347.44909063304992"); // 563 × 2.39333763877984
  });

  it("spotAtRead(false) makes A not applicable", () => {
    const r = costRange(G(), spotAtRead(atomic(false)), 1000, DEFAULT_ARB_CLOSE_SEC, DEFAULT_BUNDLE_TIP_USD);
    expect(find(r, "A_ATOMIC_BUNDLE", "up").applicable).toBe(false);
    expect(r.headline.scenario).toBe("B_LEADER_WINDOW");
  });
});

describe("keeperMedian (V-05 values, re-checked 2026-12-07)", () => {
  it("26 samples, 14 needed, 91 s hold, labeled approx", () => {
    const k = keeperMedian();
    expect(k.samplesTotal.value).toBe(26);
    expect(k.samplesNeeded.value).toBe(14);
    expect(k.holdSec.value.toFixed()).toBe("91");
    expect(k.samplesNeeded.exactness).toBe("approx");
  });

  it("G, 1000 bps: C_TIMED = 14 × arb loss, C_CONTINUOUS = 228 pushes", () => {
    const r = costRange(G(), keeperMedian(), 1000, DEFAULT_ARB_CLOSE_SEC, DEFAULT_BUNDLE_TIP_USD);
    // 14 × 2.39333763877984 (PLAN V6 arbLossUsd)
    close(r.headline.costUsd!, "33.50672694291776");
    expect(r.upper.pushes).toBe(228); // ceil(91 / 0.4)
    close(r.upper.costUsd!, "545.68098164180352");
  });
});
