// Oracle profiles (PLAN Task 6, BLUEPRINT §6).
// An oracle profile says how many price samples an oracle takes, how far apart,
// and how many of them an attacker must control to move the reported price.
import type { Decimal } from "decimal.js";
import { D } from "./decimal";
import type { Sourced } from "./types";

export type ProfileKind = "SPOT_AT_READ" | "KEEPER_MEDIAN" | "RESOLVER_MEDIAN";

// On-chain u8 codes; 3 and 4 are reserved for the M4 TWAP/EMA profiles.
export const PROFILE_KIND_CODE: Record<ProfileKind, number> = {
  SPOT_AT_READ: 0,
  KEEPER_MEDIAN: 1,
  RESOLVER_MEDIAN: 2,
};

export interface OracleProfile {
  kind: ProfileKind;
  samplesTotal: Sourced<number>;
  samplesNeeded: Sourced<number>;
  sampleSpacingSec: Sourced<Decimal>;
  holdSec: Sourced<Decimal>;
  atomicReadable: Sourced<boolean>;
}

const PROFILE_AT = "2026-12-07T00:00:00.000Z";

function label<T>(
  value: T,
  source: Sourced<T>["source"],
  exactness: Sourced<T>["exactness"],
  note?: string,
): Sourced<T> {
  return note === undefined
    ? { value, source, at: PROFILE_AT, exactness }
    : { value, source, at: PROFILE_AT, exactness, note };
}

/**
 * Median profile from its parts. `samplesNeeded` is the number of samples an
 * attacker must hold so the median equals the target: floor(total/2)+1, which
 * for an even count makes both middle samples the attacker's.
 */
export function medianProfile(
  kind: ProfileKind,
  samplesTotal: number,
  sampleSpacingSec: Decimal,
  source: Sourced<number>["source"],
  exactness: Sourced<number>["exactness"],
  note?: string,
): OracleProfile {
  if (!Number.isInteger(samplesTotal) || samplesTotal < 1) {
    throw new RangeError("samplesTotal must be a positive integer.");
  }
  const needed = Math.floor(samplesTotal / 2) + 1;
  const hold = sampleSpacingSec.times(needed - 1);
  return {
    kind,
    samplesTotal: label(samplesTotal, source, exactness, note),
    samplesNeeded: label(needed, "computed", exactness, note),
    sampleSpacingSec: label(sampleSpacingSec, source, exactness, note),
    holdSec: label(hold, "computed", exactness, note),
    atomicReadable: label(false, source, exactness, note),
  };
}

/** One sample, read in the same transaction as the trade (BLUEPRINT §6). */
export function spotAtRead(atomicReadable: Sourced<boolean>): OracleProfile {
  const at = atomicReadable.at;
  return {
    kind: "SPOT_AT_READ",
    samplesTotal: { value: 1, source: "computed", at, exactness: "exact" },
    samplesNeeded: { value: 1, source: "computed", at, exactness: "exact" },
    sampleSpacingSec: { value: new D(0), source: "computed", at, exactness: "exact" },
    holdSec: { value: new D(0), source: "computed", at, exactness: "exact" },
    atomicReadable,
  };
}

export const KEEPER_NOTE =
  "percolator-oracle-keeper @3537cf0 defaults: median over a 180 s window at a 7 s cycle (26 samples). " +
  "Deployed env values are not verified (V-05). Circuit breaker (10% per move, 3 trips) and the engine " +
  "mark clamp are not modelled; both make an attack slower, so the cost shown is a lower bound.";

/**
 * percolator keeper median (V-05, re-checked by Claude 2026-12-07 at keeper commit
 * 3537cf0645092768e5f160a804957efb874f6b3f, src/cross-cluster/mark-smoother.ts and
 * src/cross-cluster.ts): DEFAULT_WINDOW_MS = 180000, CC_INTERVAL_MS = 7000.
 * Samples kept: t >= now − 180 s at 7 s spacing → 26. Needed: 14. Hold: 13 × 7 = 91 s.
 */
export function keeperMedian(): OracleProfile {
  return medianProfile("KEEPER_MEDIAN", 26, new D(7), "manual", "approx", KEEPER_NOTE);
}

/**
 * ListGate's pm-AMM resolver (ListGate Markets, DECISIONS 2026-12-07): the coin's last traded price at
 * 30 sample times 15 s apart before the market's end (CoinGecko 15-second candles), median of the 30.
 * An attacker must hold 16 samples, so about 225 s. (The PLAN's first design used 20 s spacing.)
 */
export function resolverMedian(): OracleProfile {
  return medianProfile("RESOLVER_MEDIAN", 30, new D(15), "manual", "exact");
}

/**
 * The profile ListGate uses for each kind (the same three the web app offers). SPOT_AT_READ assumes the consumer
 * reads pool spot inside the attacker's transaction (worst case), labelled "assumed".
 */
export function defaultProfile(kind: ProfileKind, at: string = PROFILE_AT): OracleProfile {
  if (kind === "SPOT_AT_READ") {
    return spotAtRead({
      value: true,
      source: "assumed",
      at,
      exactness: "assumed",
      note: "Assumes the consumer reads pool spot inside the same transaction (worst case).",
    });
  }
  return kind === "KEEPER_MEDIAN" ? keeperMedian() : resolverMedian();
}

/** Spot move needed for a target oracle move. Equal for the three median/spot profiles. */
export function spotMoveBps(_profile: OracleProfile, targetMoveBps: number): number {
  return targetMoveBps;
}
