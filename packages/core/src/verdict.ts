// Reward and verdict (PLAN Task 7, BLUEPRINT §7).
// reward = what an attacker can win if the oracle moves by the target.
// ratio  = cost to fake the price / reward. PASS if ratio ≥ S, WARN if 1 ≤ ratio < S, FAIL if < 1.
import type { Decimal } from "decimal.js";
import { D } from "./decimal";
import type { CostRange } from "./scenarios";
import type { Sourced } from "./types";

export type StakeModel =
  | { kind: "perps"; positionLimitUsd: Sourced<Decimal>; vaultUsd?: Sourced<Decimal> }
  | { kind: "pm"; vaultUsd: Sourced<Decimal> };

export interface Verdict {
  verdict: "PASS" | "WARN" | "FAIL";
  ratio: Decimal | null;
  rewardUsd: Decimal;
  maxSafeUsd: Decimal;
  safetyFactor: Decimal;
  targetMoveBps: number;
}

/** A limit in whole cents must never exceed the unrounded model boundary. */
export function passingCents(limit: Decimal): Decimal {
  return limit.toDecimalPlaces(2, D.ROUND_DOWN);
}

export function reward(stake: StakeModel, targetMoveBps: number): Decimal {
  if (stake.kind === "pm") return stake.vaultUsd.value;
  const u = new D(targetMoveBps).div(10_000);
  const r = stake.positionLimitUsd.value.times(u);
  if (stake.vaultUsd && stake.vaultUsd.value.lt(r)) return stake.vaultUsd.value;
  return r;
}

export function verdict(range: CostRange, stake: StakeModel, safetyFactor: Decimal): Verdict {
  const cost = range.headline.costUsd!;
  const rewardUsd = reward(stake, range.targetMoveBps);
  const u = new D(range.targetMoveBps).div(10_000);
  const maxSafeUsd =
    stake.kind === "perps" ? cost.div(u.times(safetyFactor)) : cost.div(safetyFactor);

  if (rewardUsd.isZero()) {
    return { verdict: "PASS", ratio: null, rewardUsd, maxSafeUsd, safetyFactor, targetMoveBps: range.targetMoveBps };
  }
  const ratio = cost.div(rewardUsd);
  const v = ratio.gte(safetyFactor) ? "PASS" : ratio.gte(1) ? "WARN" : "FAIL";
  return { verdict: v, ratio, rewardUsd, maxSafeUsd, safetyFactor, targetMoveBps: range.targetMoveBps };
}

/** pm-AMM target: the move from spot to the strike, at least 1 bps. */
export function pmTargetBps(spotUsd: Decimal, strikeUsd: Decimal): number {
  const bps = strikeUsd.div(spotUsd).minus(1).abs().times(10_000).ceil();
  return Math.max(1, bps.toNumber());
}
