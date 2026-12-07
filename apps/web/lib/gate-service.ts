// Gate service (PLAN Task 9): reads the pool (mainnet, read-only), prices the quote token with
// CoinGecko, and runs the gate. Any failed source becomes a GateSourceError; no number is ever
// shown from a fallback or a placeholder (Review Focus 2).
import type { Connection } from "@solana/web3.js";
import {
  D,
  DEFAULT_ARB_CLOSE_SEC,
  DEFAULT_BUNDLE_TIP_USD,
  DEFAULT_SAFETY_FACTOR,
  DEFAULT_TARGETS_BPS,
  canonicalJson,
  keeperMedian,
  pmTargetBps,
  resolverMedian,
  runGate,
  spotAtRead,
  type Decimal,
  type GateReport,
  type OracleProfile,
  type ProfileKind,
  type Sourced,
  type StakeModel,
} from "@tenmon/core";
import { CoinGeckoError, type CgPool, type CoinGeckoClient } from "@tenmon/data/coingecko";
import {
  NotPumpSwapPoolError,
  fetchPumpSwapAccounts,
  parsePumpSwapPoolDetailed,
  decodePool,
  type PumpSwapDetails,
} from "@tenmon/data/pumpswap";

export const PROFILE_KINDS: ProfileKind[] = ["KEEPER_MEDIAN", "SPOT_AT_READ", "RESOLVER_MEDIAN"];

export type GateParams = {
  pool: string;
  profile: ProfileKind;
  stake: { kind: "perps"; positionLimitUsd: string } | { kind: "pm"; vaultUsd: string; strikeUsd: string };
};

export interface CrossCheck {
  cgPriceUsd: Sourced<Decimal>;
  rpcPriceUsd: Sourced<Decimal>;
  deviationBps: number;
}

export interface GateResult {
  report: GateReport;
  crossCheck: CrossCheck | null;
  details: PumpSwapDetails;
  cgPool: CgPool | null;
  canonicalInput: string;
}

export class GateSourceError extends Error {
  source: "coingecko" | "rpc";
  detail: string;
  constructor(source: "coingecko" | "rpc", detail: string) {
    super(`${source} failed: ${detail}`);
    this.name = "GateSourceError";
    this.source = source;
    this.detail = detail;
  }
}

export class BadParamsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BadParamsError";
  }
}

function positiveDecimal(x: string, name: string): Decimal {
  let d: Decimal;
  try {
    d = new D(x);
  } catch {
    throw new BadParamsError(`${name} must be a number.`);
  }
  if (!d.isFinite() || d.lt(0)) throw new BadParamsError(`${name} must be ≥ 0.`);
  if (d.gt("1e12")) throw new BadParamsError(`${name} is too large.`);
  return d;
}

export function parseParams(q: URLSearchParams): GateParams {
  const pool = (q.get("pool") ?? "").trim();
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(pool)) throw new BadParamsError("pool must be a base58 address.");
  const profile = (q.get("profile") ?? "KEEPER_MEDIAN") as ProfileKind;
  if (!PROFILE_KINDS.includes(profile)) throw new BadParamsError(`profile must be one of ${PROFILE_KINDS.join(", ")}.`);
  const kind = q.get("stake") ?? "perps";
  if (kind === "pm") {
    const vaultUsd = q.get("vault") ?? "100";
    const strikeUsd = q.get("strike") ?? "";
    positiveDecimal(vaultUsd, "vault");
    if (positiveDecimal(strikeUsd, "strike").isZero()) throw new BadParamsError("strike must be > 0.");
    return { pool, profile, stake: { kind: "pm", vaultUsd, strikeUsd } };
  }
  if (kind !== "perps") throw new BadParamsError("stake must be perps or pm.");
  const size = q.get("size") ?? "1000";
  positiveDecimal(size, "size");
  return { pool, profile, stake: { kind: "perps", positionLimitUsd: size } };
}

function profileFor(kind: ProfileKind, at: string): OracleProfile {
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

export async function buildGateReport(
  p: GateParams,
  deps: { cg: CoinGeckoClient; conn: Connection; now: () => Date },
): Promise<GateResult> {
  const at = deps.now().toISOString();

  let acc;
  try {
    acc = await fetchPumpSwapAccounts(deps.conn, p.pool, deps.now);
  } catch (e) {
    if (e instanceof NotPumpSwapPoolError) throw e;
    throw new GateSourceError("rpc", (e as Error).message.replace(/api-key=[^&\s]+/g, "api-key=***"));
  }
  const quoteMint = decodePool(acc.pool.data).quoteMint;

  let quoteUsd: Sourced<Decimal>;
  let cgPool: CgPool | null = null;
  try {
    quoteUsd = await deps.cg.tokenPriceUsd(quoteMint);
  } catch (e) {
    throw new GateSourceError("coingecko", e instanceof CoinGeckoError ? e.message : "request failed");
  }
  try {
    cgPool = await deps.cg.pool(p.pool);
  } catch {
    cgPool = null; // cross-check only; never changes the verdict
  }

  const { pool, details } = parsePumpSwapPoolDetailed(p.pool, acc, quoteUsd);
  const spotUsd = pool.quoteReserve.value.div(pool.baseReserve.value).times(quoteUsd.value);

  const manual = (v: Decimal): Sourced<Decimal> => ({ value: v, source: "manual", at, exactness: "exact" });
  let stake: StakeModel;
  let targets: number[];
  if (p.stake.kind === "pm") {
    stake = { kind: "pm", vaultUsd: manual(new D(p.stake.vaultUsd)) };
    targets = [pmTargetBps(spotUsd, new D(p.stake.strikeUsd))];
  } else {
    stake = { kind: "perps", positionLimitUsd: manual(new D(p.stake.positionLimitUsd)) };
    targets = [...DEFAULT_TARGETS_BPS];
  }

  const input = {
    pool,
    profile: profileFor(p.profile, at),
    stake,
    targetsBps: targets,
    arbCloseSec: DEFAULT_ARB_CLOSE_SEC,
    bundleTipUsd: DEFAULT_BUNDLE_TIP_USD,
    safetyFactor: DEFAULT_SAFETY_FACTOR,
  };
  const report = runGate(input);

  let crossCheck: CrossCheck | null = null;
  if (cgPool && cgPool.baseMint === pool.baseMint && cgPool.priceUsd.value.gt(0)) {
    const rpcPriceUsd: Sourced<Decimal> = { value: spotUsd, source: "computed", at, slot: pool.slot, exactness: "approx", note: "quoteReserve / baseReserve × CoinGecko quote price" };
    const dev = spotUsd.div(cgPool.priceUsd.value).minus(1).abs().times(10_000).toDecimalPlaces(0, D.ROUND_HALF_EVEN);
    crossCheck = { cgPriceUsd: cgPool.priceUsd, rpcPriceUsd, deviationBps: dev.toNumber() };
  }

  return { report, crossCheck, details, cgPool, canonicalInput: canonicalJson(input) };
}
