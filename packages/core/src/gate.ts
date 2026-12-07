// The gate: one pool, one oracle profile, one stake → push table, scenarios per target, verdict.
// PLAN Task 7.
import type { Decimal } from "decimal.js";
import { canonicalJson, sha256Hex } from "./canonical.js";
import { pushCost, type PushCost } from "./cp.js";
import { D } from "./decimal.js";
import type { OracleProfile } from "./profiles.js";
import { costRange, type CostRange } from "./scenarios.js";
import { worstExactness, type Exactness, type PoolState, type Sourced } from "./types.js";
import { verdict, type StakeModel, type Verdict } from "./verdict.js";

export interface GateInput {
  pool: PoolState;
  profile: OracleProfile;
  stake: StakeModel;
  targetsBps: number[];
  arbCloseSec: Sourced<Decimal>;
  bundleTipUsd: Sourced<Decimal>;
  safetyFactor: Sourced<Decimal>;
}

export interface GateReport {
  input: GateInput;
  pushTable: PushCost[];
  perTarget: { range: CostRange; verdict: Verdict }[];
  overall: Verdict;
  exactness: Exactness;
  assumptionsHash: string;
}

export const DEFAULT_TARGETS_BPS: readonly number[] = [500, 1000, 2500];

export const DEFAULT_SAFETY_FACTOR: Sourced<Decimal> = {
  value: new D(3),
  source: "manual",
  at: "2026-12-04T00:00:00.000Z",
  exactness: "exact",
  note: "Policy choice (D3), not a prediction.",
};

export function assumptionsHash(input: GateInput): string {
  return sha256Hex(canonicalJson(input));
}

function ratioKey(v: Verdict): Decimal | null {
  return v.ratio;
}

export function runGate(input: GateInput): GateReport {
  if (input.targetsBps.length === 0) throw new RangeError("targetsBps must not be empty.");
  const pushTable: PushCost[] = [];
  for (const dir of ["up", "down"] as const) {
    for (const bps of DEFAULT_TARGETS_BPS) pushTable.push(pushCost(input.pool, dir, bps));
  }

  const perTarget = input.targetsBps.map((bps) => {
    const range = costRange(input.pool, input.profile, bps, input.arbCloseSec, input.bundleTipUsd);
    return { range, verdict: verdict(range, input.stake, input.safetyFactor.value) };
  });

  // Overall = lowest ratio (null counts as infinite); maxSafeUsd = minimum over targets.
  let worst = perTarget[0]!.verdict;
  for (const { verdict: v } of perTarget) {
    const a = ratioKey(v);
    const b = ratioKey(worst);
    if (a !== null && (b === null || a.lt(b))) worst = v;
  }
  let minSafe = perTarget[0]!.verdict.maxSafeUsd;
  for (const { verdict: v } of perTarget) if (v.maxSafeUsd.lt(minSafe)) minSafe = v.maxSafeUsd;
  const overall: Verdict = { ...worst, maxSafeUsd: minSafe };

  const stakeLabels =
    input.stake.kind === "perps"
      ? [input.stake.positionLimitUsd.exactness, input.stake.vaultUsd?.exactness ?? "exact"]
      : [input.stake.vaultUsd.exactness];
  const exactness = worstExactness(
    ...perTarget.map((p) => p.range.exactness),
    input.safetyFactor.exactness,
    ...stakeLabels,
  );

  return { input, pushTable, perTarget, overall, exactness, assumptionsHash: assumptionsHash(input) };
}
