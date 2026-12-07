// Attack scenarios and the cost range (PLAN Task 6, BLUEPRINT §5.4).
import type { Decimal } from "decimal.js";
import { arbLossUsd, pushCost, roundTripCostUsd } from "./cp.js";
import { D } from "./decimal.js";
import { spotMoveBps, type OracleProfile } from "./profiles.js";
import {
  worstExactness,
  type Direction,
  type Exactness,
  type PoolState,
  type Sourced,
} from "./types.js";

export type Scenario = "A_ATOMIC_BUNDLE" | "B_LEADER_WINDOW" | "C_TIMED" | "C_CONTINUOUS";

export const SCENARIO_CODE: Record<Scenario, number> = {
  A_ATOMIC_BUNDLE: 0,
  B_LEADER_WINDOW: 1,
  C_TIMED: 2,
  C_CONTINUOUS: 3,
};

const SCENARIO_ORDER: Scenario[] = ["A_ATOMIC_BUNDLE", "B_LEADER_WINDOW", "C_TIMED", "C_CONTINUOUS"];
const DIRECTIONS: Direction[] = ["up", "down"];

export interface ScenarioCost {
  scenario: Scenario;
  direction: Direction;
  applicable: boolean;
  reason: string;
  costUsd?: Decimal;
  pushes?: number;
}

export interface CostRange {
  targetMoveBps: number;
  spotMoveBps: number;
  scenarios: ScenarioCost[];
  headline: ScenarioCost;
  upper: ScenarioCost;
  capitalUsd: Decimal;
  exactness: Exactness;
}

export const DEFAULT_ARB_CLOSE_SEC: Sourced<Decimal> = {
  value: new D("0.4"),
  source: "assumed",
  at: "2026-12-04T00:00:00.000Z",
  exactness: "assumed",
  note: "Arbitrage closes the gap within one slot (0.4 s). Not measured.",
};

export const DEFAULT_BUNDLE_TIP_USD: Sourced<Decimal> = {
  value: new D(0),
  source: "assumed",
  at: "2026-12-04T00:00:00.000Z",
  exactness: "assumed",
  note: "lower bound",
};

const LEADER_WINDOW_SEC = new D("1.6"); // four slots of one leader

function maxMoveFor(dir: Direction, bps: number): boolean {
  return dir === "up" ? bps <= 100_000 : bps <= 9_999;
}

export function costRange(
  pool: PoolState,
  profile: OracleProfile,
  targetMoveBps: number,
  arbCloseSec: Sourced<Decimal>,
  bundleTipUsd: Sourced<Decimal>,
): CostRange {
  if (arbCloseSec.value.lte(0)) {
    throw new RangeError("arbCloseSec must be greater than zero.");
  }
  const spotBps = spotMoveBps(profile, targetMoveBps);
  const needed = profile.samplesNeeded.value;
  const spacing = profile.sampleSpacingSec.value;
  const hold = profile.holdSec.value;

  const atomicOk = profile.atomicReadable.value && needed === 1;
  const leaderOk =
    spacing.times(needed - 1).lte(LEADER_WINDOW_SEC) && hold.lte(LEADER_WINDOW_SEC);
  const pushes = Decimal_max1(hold.div(arbCloseSec.value).ceil());

  const scenarios: ScenarioCost[] = [];
  for (const dir of DIRECTIONS) {
    if (!maxMoveFor(dir, spotBps)) {
      for (const scenario of SCENARIO_ORDER) {
        scenarios.push({
          scenario,
          direction: dir,
          applicable: false,
          reason: "A price cannot fall by 100% or more.",
        });
      }
      continue;
    }
    const rt = roundTripCostUsd(pool, dir, spotBps);
    const arb = arbLossUsd(pool, dir, spotBps);

    scenarios.push(
      atomicOk
        ? {
            scenario: "A_ATOMIC_BUNDLE",
            direction: dir,
            applicable: true,
            reason:
              "The oracle reads spot inside the attacker's own transaction: push, use, unwind in one bundle. Cost = round-trip fees plus the bundle tip.",
            costUsd: rt.plus(bundleTipUsd.value),
          }
        : {
            scenario: "A_ATOMIC_BUNDLE",
            direction: dir,
            applicable: false,
            reason: profile.atomicReadable.value
              ? "The oracle needs more than one sample, so one bundle is not enough."
              : "The oracle is not read inside the attacker's transaction.",
          },
    );

    scenarios.push(
      leaderOk
        ? {
            scenario: "B_LEADER_WINDOW",
            direction: dir,
            applicable: true,
            reason:
              "All needed samples fall inside one leader's 4 slots (1.6 s); needs a validator or collusion. Cost = round-trip fees.",
            costUsd: rt,
          }
        : {
            scenario: "B_LEADER_WINDOW",
            direction: dir,
            applicable: false,
            reason: "The needed samples span more than one leader window (1.6 s).",
          },
    );

    scenarios.push({
      scenario: "C_TIMED",
      direction: dir,
      applicable: true,
      reason: `Push only at each of the ${needed} needed sample times and let arbitrage close the gap in between. Cost = ${needed} × loss to arbitrage per push (arbitrageur fees ignored).`,
      costUsd: arb.times(needed),
      pushes: needed,
    });

    scenarios.push({
      scenario: "C_CONTINUOUS",
      direction: dir,
      applicable: true,
      reason: `Hold the price for ${hold.toFixed()} s, re-pushing every time arbitrage closes the gap (${arbCloseSec.value.toFixed()} s, assumed). Cost = ${pushes} × loss to arbitrage per push.`,
      costUsd: arb.times(pushes),
      pushes,
    });
  }

  const applicable = scenarios.filter((s) => s.applicable);
  if (applicable.length === 0) {
    throw new RangeError("No applicable scenario for this move.");
  }
  // Ties go to the earlier scenario (A, B, C_TIMED, C_CONTINUOUS), then up before down.
  const rank = (s: ScenarioCost) =>
    SCENARIO_ORDER.indexOf(s.scenario) * 2 + DIRECTIONS.indexOf(s.direction);
  const byRank = [...applicable].sort((a, b) => rank(a) - rank(b));

  let headline = byRank[0]!;
  for (const s of byRank) {
    if (s.costUsd!.lt(headline.costUsd!)) headline = s;
  }
  const sameDir = byRank.filter((s) => s.direction === headline.direction);
  let upper = sameDir[0]!;
  for (const s of sameDir) {
    if (s.costUsd!.gt(upper.costUsd!)) upper = s;
  }

  const capital = pushCost(pool, headline.direction, spotBps);
  const exactness = worstExactness(
    capital.exactness,
    profile.samplesTotal.exactness,
    profile.samplesNeeded.exactness,
    profile.sampleSpacingSec.exactness,
    profile.holdSec.exactness,
    profile.atomicReadable.exactness,
    arbCloseSec.exactness,
    bundleTipUsd.exactness,
  );

  return {
    targetMoveBps,
    spotMoveBps: spotBps,
    scenarios,
    headline,
    upper,
    capitalUsd: capital.capitalUsd,
    exactness,
  };
}

function Decimal_max1(x: Decimal): number {
  const n = x.toNumber();
  return n < 1 ? 1 : n;
}
