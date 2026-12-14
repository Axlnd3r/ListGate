import { D, runGate, verifyVerdict, type GateInput, type ProfileKind, type PoolState } from "@tenmon/core";
import { published } from "./records";
import { profileOf } from "./snapshot";

// Public evidence, copied verbatim (signature, memo and canonical only) for keyless replay.
// https://github.com/Axlnd3r/listgate-evidence/blob/main/evidence/verdict/331ae7418f2d353d7f6ea74290ef88a56d44a94fb98b9d6010292678ec3ee838.json
const FIGURE_HASH = "331ae7418f2d353d7f6ea74290ef88a56d44a94fb98b9d6010292678ec3ee838";

export function verifiedFigure(record: { signature: string; memo: string; canonical: string }): boolean {
  if (record.signature !== published[0].signature || !record.memo.startsWith("tenmon:v1 ")) return false;
  const result = verifyVerdict({ memoText: record.memo, canonical: record.canonical });
  return result.memoFields.hash === FIGURE_HASH && result.mismatches.length === 0;
}

export const SIZE_LIMIT = new D("1e12"); // same upper bound as parseParams

export function positionAmount(amount: string) {
  if (!/^\d{1,13}(?:\.\d{0,2})?$/.test(amount)) return null;
  const value = new D(amount);
  return value.gt(0) && value.lte(SIZE_LIMIT) ? value : null;
}

/** Local perps scenario. Keep the price fixed when removing liquidity, as in flipPoints. */
export function simulate(input: GateInput, amount: string, drop: number, profile: ProfileKind) {
  const value = positionAmount(amount);
  if (!value || input.stake.kind !== "perps" || !Number.isInteger(drop) || drop < 0 || drop >= 100) return null;

  const factor = new D(100).minus(drop).div(100);
  const scaled = (s: PoolState["baseReserve"]) => ({
    ...s, value: s.value.times(factor), source: "computed" as const, exactness: "assumed" as const,
    note: "Simulated proportional liquidity removal at the original slot.",
  });
  const { pool, stake } = input;
  return runGate({
    ...input,
    pool: drop ? { ...pool, baseReserve: scaled(pool.baseReserve), quoteReserve: scaled(pool.quoteReserve) } : pool,
    profile: input.profile.kind === profile ? input.profile : profileOf(profile),
    stake: { ...stake, positionLimitUsd: { ...stake.positionLimitUsd, value } },
  });
}

/** The server always makes a new read. Never forward the browser's reserves or outcome. */
export function publishQuery(input: GateInput, historical: boolean): string | null {
  const { pool, stake, profile } = input;
  if (historical || stake.kind !== "perps" || pool.quoteReserve.source !== "rpc" || pool.baseReserve.source !== "rpc") return null;
  return new URLSearchParams({ pool: pool.address, size: stake.positionLimitUsd.value.toFixed(), profile: profile.kind }).toString();
}
