// What flips a verdict: the market size, the oracle and the pool depth at which the verdict changes.
// Every point is found by re-running runGate (bisection), never by a closed form, so it stays true for
// whatever the gate computes. Pure; no I/O.
import type { Decimal } from "decimal.js";
import { D } from "./decimal";
import { runGate, type GateInput, type GateReport } from "./gate";
import { defaultProfile, type ProfileKind } from "./profiles";
import type { PoolState } from "./types";
import type { StakeModel, Verdict } from "./verdict";

export type VerdictKind = Verdict["verdict"];

const RANK: Record<VerdictKind, number> = { PASS: 0, WARN: 1, FAIL: 2 };
const PROFILE_KINDS: readonly ProfileKind[] = ["SPOT_AT_READ", "KEEPER_MEDIAN", "RESOLVER_MEDIAN"];

/** Sizes are searched up to this many USD; a verdict that holds beyond it is reported as never flipping (null). */
export const FLIP_SIZE_CAP_USD = new D("1e15");
const DEPTH_STEP = new D("1e-7"); // bisection width on the depth factor (0.00001% of depth)
const DEPTH_FLOOR = new D("1e-12"); // the thinnest pool tried (reserves × 1e-12)

export interface FlipPoints {
  /** The verdict and stake size of the input as given. */
  verdict: VerdictKind;
  sizeUsd: Decimal;
  /**
   * (a) Same pool, same oracle: the largest market size (USD, rounded down to the cent) that still gets PASS, and the
   * largest that is not FAIL. Above `warnAboveUsd` the verdict is WARN or worse; above `failAboveUsd` it is FAIL.
   * null: the verdict holds up to FLIP_SIZE_CAP_USD.
   */
  size: { warnAboveUsd: Decimal | null; failAboveUsd: Decimal | null };
  /** (b) Same pool, same size: the verdict under each oracle profile ListGate models (the input's own included). */
  profiles: { kind: ProfileKind; verdict: VerdictKind; current: boolean }[];
  /**
   * (c) Same size, same oracle, both reserves scaled down together (liquidity removed, price unchanged): the drop in
   * quote depth, in percent (rounded up to 0.01), at which the verdict becomes WARN or worse / FAIL.
   * 0 = already there. null = never (nothing at stake).
   */
  depth: { warnAtDropPct: Decimal | null; failAtDropPct: Decimal | null };
  /** runGate calls this took (for the docs and the tests). */
  runs: number;
}

function stakeSize(s: StakeModel): Decimal {
  return s.kind === "pm" ? s.vaultUsd.value : s.positionLimitUsd.value;
}

function withSize(s: StakeModel, x: Decimal): StakeModel {
  return s.kind === "pm"
    ? { kind: "pm", vaultUsd: { ...s.vaultUsd, value: x } }
    : { ...s, positionLimitUsd: { ...s.positionLimitUsd, value: x } };
}

function scaled(p: PoolState, k: Decimal): PoolState {
  return {
    ...p,
    baseReserve: { ...p.baseReserve, value: p.baseReserve.value.times(k) },
    quoteReserve: { ...p.quoteReserve, value: p.quoteReserve.value.times(k) },
  };
}

/**
 * Where the verdict of `input` flips. `report` must be runGate(input); it is passed in so a caller that already
 * ran the gate does not pay for it twice.
 */
export function flipPoints(input: GateInput, report: GateReport = runGate(input)): FlipPoints {
  let runs = 0;
  const rank = (i: GateInput): number => {
    runs++;
    return RANK[runGate(i).overall.verdict];
  };
  const size = stakeSize(input.stake);
  const current = report.overall.verdict;

  // (a) Largest size whose rank stays below `level`. Size 0 has nothing at stake, so it always passes.
  const sizeBelow = (level: number): Decimal | null => {
    const at = (x: Decimal) => rank({ ...input, stake: withSize(input.stake, x) });
    let lo = new D(0);
    let hi = D.max(size, 1);
    while (at(hi) < level) {
      lo = hi;
      hi = hi.times(2);
      if (hi.gt(FLIP_SIZE_CAP_USD)) return at(FLIP_SIZE_CAP_USD) < level ? null : bisectSize(at, lo, FLIP_SIZE_CAP_USD, level);
    }
    return bisectSize(at, lo, hi, level);
  };

  // (c) Smallest depth drop that reaches `level`, at the current size.
  const dropTo = (level: number): Decimal | null => {
    const at = (k: Decimal) => rank({ ...input, pool: scaled(input.pool, k) });
    if (RANK[current] >= level) return new D(0);
    if (at(DEPTH_FLOOR) < level) return null;
    let held = new D(1); // rank < level
    let flipped = DEPTH_FLOOR; // rank >= level
    while (held.minus(flipped).gt(DEPTH_STEP)) {
      const mid = held.plus(flipped).div(2);
      if (at(mid) < level) held = mid;
      else flipped = mid;
    }
    return new D(1).minus(flipped).times(100).toDecimalPlaces(2, D.ROUND_UP);
  };

  const profiles = PROFILE_KINDS.map((kind) => {
    if (kind === input.profile.kind) return { kind, verdict: current, current: true };
    runs++;
    const v = runGate({ ...input, profile: defaultProfile(kind, input.profile.atomicReadable.at) }).overall.verdict;
    return { kind, verdict: v, current: false };
  });

  const sizes = { warnAboveUsd: sizeBelow(1), failAboveUsd: sizeBelow(2) };
  const depth = { warnAtDropPct: dropTo(1), failAtDropPct: dropTo(2) };
  return { verdict: current, sizeUsd: size, size: sizes, profiles, depth, runs };
}

/**
 * Bisect in whole cents between a held size `lo` (rank < level) and a flipped `hi`, so the answer is exactly the
 * largest cent that still holds.
 */
function bisectSize(at: (x: Decimal) => number, lo: Decimal, hi: Decimal, level: number): Decimal {
  let held = lo.times(100).floor(); // still holds: below a held size (monotonic)
  let flipped = hi.times(100).ceil(); // still flipped: above a flipped size
  while (flipped.minus(held).gt(1)) {
    const mid = held.plus(flipped).div(2).floor();
    if (at(mid.div(100)) < level) held = mid;
    else flipped = mid;
  }
  return held.div(100);
}
