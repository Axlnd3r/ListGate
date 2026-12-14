// Shared client-side profiles and board calculations.
import {
  D,
  DEFAULT_ARB_CLOSE_SEC,
  DEFAULT_BUNDLE_TIP_USD,
  costRange,
  keeperMedian,
  resolverMedian,
  spotAtRead,
  verdict,
  type CostRange,
  type Decimal,
  type OracleProfile,
  type PoolState,
  type ProfileKind,
  type Verdict,
} from "@tenmon/core";

export function profileOf(kind: ProfileKind): OracleProfile {
  if (kind === "SPOT_AT_READ") {
    return spotAtRead({
      value: true,
      source: "assumed",
      at: "2026-12-07T00:00:00.000Z",
      exactness: "assumed",
      note: "Assumes the consumer reads pool spot inside the same transaction (worst case).",
    });
  }
  return kind === "KEEPER_MEDIAN" ? keeperMedian() : resolverMedian();
}

export const SAFETY = new D(3);

export function evaluate(pool: PoolState, kind: ProfileKind, moveBps: number, sizeUsd: Decimal): { range: CostRange; v: Verdict } {
  const range = costRange(pool, profileOf(kind), moveBps, DEFAULT_ARB_CLOSE_SEC, DEFAULT_BUNDLE_TIP_USD);
  const v = verdict(range, { kind: "perps", positionLimitUsd: { value: sizeUsd, source: "manual", at: "", exactness: "exact" } }, SAFETY);
  return { range, v };
}

/** Largest position (USD) for which every move in `moves` still costs ≥ S × prize. */
export function maxSafeSize(pool: PoolState, kind: ProfileKind, moves: number[]): Decimal {
  let min: Decimal | null = null;
  for (const m of moves) {
    const { v } = evaluate(pool, kind, m, new D(1));
    if (min === null || v.maxSafeUsd.lt(min)) min = v.maxSafeUsd;
  }
  return min ?? new D(0);
}

export const PROFILE_SHORT: Record<ProfileKind, string> = {
  KEEPER_MEDIAN: "Keeper median",
  SPOT_AT_READ: "Spot at read",
  RESOLVER_MEDIAN: "Resolver median",
};

export const PROFILE_LONG: Record<ProfileKind, string> = {
  KEEPER_MEDIAN: "percolator's keeper: median of 26 samples, 7 s apart. The attacker must hold the fake price ~91 s.",
  SPOT_AT_READ: "Oracle reads pool spot inside the attacker's own transaction. One atomic bundle is enough.",
  RESOLVER_MEDIAN: "ListGate's pm-AMM resolver: median of 30 samples, 15 s apart, before the market ends. Hold ~225 s.",
};
