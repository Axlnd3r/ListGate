// "What flips this verdict" as one line under a verdict card. The points come from core flipPoints (re-runs of the
// gate); this file only words them. Safe for the browser.
import {
  DEFAULT_ARB_CLOSE_SEC,
  DEFAULT_BUNDLE_TIP_USD,
  DEFAULT_SAFETY_FACTOR,
  flipPoints,
  runGate,
  type Decimal,
  type FlipPoints,
  type GateInput,
  type OracleProfile,
  type PoolState,
  type ProfileKind,
} from "@tenmon/core";
import { usd } from "./fmt";

const ORACLE: Record<ProfileKind, string> = {
  SPOT_AT_READ: "the oracle reads spot",
  KEEPER_MEDIAN: "the oracle is a keeper median (26 × 7 s)",
  RESOLVER_MEDIAN: "the oracle is ListGate's resolver median (30 × 15 s)",
};

const pct = (d: Decimal) => `${d.toDecimalPlaces(1, 0).toFixed()}%`; // 0 = ROUND_UP: never understate the drop

/** The sentence parts, e.g. ["Flips to WARN above $633", "FAIL above $1,900", "FAIL if the oracle reads spot", …]. */
export function flipParts(f: FlipPoints): string[] {
  const out: string[] = [];
  const { warnAboveUsd: w, failAboveUsd: x } = f.size;
  if (f.verdict === "PASS") {
    out.push(w === null ? "Holds at any size up to $1e15" : `Flips to WARN above ${usd(w)}`);
    if (x !== null) out.push(`FAIL above ${usd(x)}`);
  } else if (f.verdict === "WARN") {
    if (w !== null) out.push(`PASS at or below ${usd(w)}`);
    if (x !== null) out.push(`FAIL above ${usd(x)}`);
  } else {
    if (x !== null) out.push(`WARN at or below ${usd(x)}`);
    if (w !== null) out.push(`PASS at or below ${usd(w)}`);
  }
  const others = f.profiles.filter((p) => !p.current && p.verdict !== f.verdict);
  if (others.length === 0) out.push("same verdict under every oracle ListGate models");
  for (const p of others) out.push(`${p.verdict} if ${ORACLE[p.kind]}`);
  const { warnAtDropPct: dw, failAtDropPct: df } = f.depth;
  if (f.verdict === "PASS" && dw !== null) {
    out.push(`WARN if quote depth falls ${pct(dw)}`);
    if (df !== null) out.push(`FAIL if it falls ${pct(df)}`);
  } else if (f.verdict === "WARN" && df !== null) out.push(`FAIL if quote depth falls ${pct(df)}`);
  return out;
}

/** Flip points for the pool page's verdict card (perps stake, the three default moves, as the card computes). */
export function cardFlips(pool: PoolState, profile: OracleProfile, sizeUsd: Decimal, targetsBps: number[]): FlipPoints {
  const input: GateInput = {
    pool,
    profile,
    stake: { kind: "perps", positionLimitUsd: { value: sizeUsd, source: "manual", at: profile.samplesTotal.at, exactness: "exact" } },
    targetsBps,
    arbCloseSec: DEFAULT_ARB_CLOSE_SEC,
    bundleTipUsd: DEFAULT_BUNDLE_TIP_USD,
    safetyFactor: DEFAULT_SAFETY_FACTOR,
  };
  return flipPoints(input, runGate(input));
}
