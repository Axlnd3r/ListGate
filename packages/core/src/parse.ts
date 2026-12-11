// Parse a canonical gate input (the exact string whose sha256 is published on devnet) back into a GateInput,
// so anyone can re-run the verdict from the stored text. Pure; no I/O.
//
// canonicalJson writes every Decimal as a JSON string (its toFixed()), so a typed schema says which strings
// are Decimals. Unknown and missing fields are rejected: a re-run must use exactly what was hashed.
import type { Decimal } from "decimal.js";
import { D } from "./decimal";
import type { GateInput } from "./gate";
import type { OracleProfile, ProfileKind } from "./profiles";
import type { Dex, Exactness, FeeModel, PoolState, Source, Sourced } from "./types";
import type { StakeModel } from "./verdict";

export class CanonicalInputError extends Error {
  constructor(path: string, message: string) {
    super(`${path}: ${message}`);
    this.name = "CanonicalInputError";
  }
}

type Obj = Record<string, unknown>;

const SOURCES: readonly Source[] = ["coingecko", "rpc", "computed", "assumed", "manual"];
const EXACTNESS: readonly Exactness[] = ["exact", "approx", "assumed", "unverified"];
const DEXES: readonly Dex[] = [
  "pumpswap",
  "raydium-cpmm",
  "raydium-amm-v4",
  "raydium-clmm",
  "orca-whirlpool",
  "meteora-dlmm",
  "saber-stableswap",
];
const PROFILES: readonly ProfileKind[] = ["SPOT_AT_READ", "KEEPER_MEDIAN", "RESOLVER_MEDIAN"];
const FEE_SIDES: readonly FeeModel["side"][] = ["input", "quote"];
// What Decimal.toFixed() can produce for a finite value: no exponent, no "+", no NaN or Infinity.
const DECIMAL_TEXT = /^-?\d+(\.\d+)?$/;

function obj(v: unknown, path: string, required: readonly string[], optional: readonly string[] = []): Obj {
  if (typeof v !== "object" || v === null || Array.isArray(v)) throw new CanonicalInputError(path, "expected an object");
  const o = v as Obj;
  const known = new Set([...required, ...optional]);
  for (const k of Object.keys(o)) if (!known.has(k)) throw new CanonicalInputError(path, `unknown field "${k}"`);
  for (const k of required) if (!(k in o)) throw new CanonicalInputError(path, `missing field "${k}"`);
  return o;
}

function str(v: unknown, path: string): string {
  if (typeof v !== "string") throw new CanonicalInputError(path, "expected a string");
  return v;
}

function dec(v: unknown, path: string): Decimal {
  if (typeof v !== "string" || !DECIMAL_TEXT.test(v)) throw new CanonicalInputError(path, "expected a decimal string");
  return new D(v);
}

function int(v: unknown, path: string): number {
  if (typeof v !== "number" || !Number.isInteger(v)) throw new CanonicalInputError(path, "expected an integer");
  return v;
}

function bool(v: unknown, path: string): boolean {
  if (typeof v !== "boolean") throw new CanonicalInputError(path, "expected true or false");
  return v;
}

function oneOf<T extends string>(v: unknown, path: string, allowed: readonly T[]): T {
  if (typeof v !== "string" || !(allowed as readonly string[]).includes(v)) {
    throw new CanonicalInputError(path, `expected one of ${allowed.join(", ")}`);
  }
  return v as T;
}

function sourced<T>(v: unknown, path: string, value: (x: unknown, p: string) => T): Sourced<T> {
  const o = obj(v, path, ["value", "source", "at", "exactness"], ["slot", "note"]);
  const out: Sourced<T> = {
    value: value(o.value, `${path}.value`),
    source: oneOf(o.source, `${path}.source`, SOURCES),
    at: str(o.at, `${path}.at`),
    exactness: oneOf(o.exactness, `${path}.exactness`, EXACTNESS),
  };
  if ("slot" in o) out.slot = int(o.slot, `${path}.slot`);
  if ("note" in o) out.note = str(o.note, `${path}.note`);
  return out;
}

function fee(v: unknown, path: string): FeeModel {
  const o = obj(v, path, ["side", "lpBps", "otherBps"]);
  return {
    side: oneOf(o.side, `${path}.side`, FEE_SIDES),
    lpBps: int(o.lpBps, `${path}.lpBps`),
    otherBps: int(o.otherBps, `${path}.otherBps`),
  };
}

function poolState(v: unknown, path: string): PoolState {
  const o = obj(v, path, ["address", "dex", "baseMint", "quoteMint", "baseReserve", "quoteReserve", "quoteUsd", "fee", "slot"]);
  return {
    address: str(o.address, `${path}.address`),
    dex: oneOf(o.dex, `${path}.dex`, DEXES),
    baseMint: str(o.baseMint, `${path}.baseMint`),
    quoteMint: str(o.quoteMint, `${path}.quoteMint`),
    baseReserve: sourced(o.baseReserve, `${path}.baseReserve`, dec),
    quoteReserve: sourced(o.quoteReserve, `${path}.quoteReserve`, dec),
    quoteUsd: sourced(o.quoteUsd, `${path}.quoteUsd`, dec),
    fee: sourced(o.fee, `${path}.fee`, fee),
    slot: int(o.slot, `${path}.slot`),
  };
}

function profile(v: unknown, path: string): OracleProfile {
  const o = obj(v, path, ["kind", "samplesTotal", "samplesNeeded", "sampleSpacingSec", "holdSec", "atomicReadable"]);
  return {
    kind: oneOf(o.kind, `${path}.kind`, PROFILES),
    samplesTotal: sourced(o.samplesTotal, `${path}.samplesTotal`, int),
    samplesNeeded: sourced(o.samplesNeeded, `${path}.samplesNeeded`, int),
    sampleSpacingSec: sourced(o.sampleSpacingSec, `${path}.sampleSpacingSec`, dec),
    holdSec: sourced(o.holdSec, `${path}.holdSec`, dec),
    atomicReadable: sourced(o.atomicReadable, `${path}.atomicReadable`, bool),
  };
}

function stake(v: unknown, path: string): StakeModel {
  const kind = oneOf(obj(v, path, ["kind"], ["positionLimitUsd", "vaultUsd"]).kind, `${path}.kind`, ["perps", "pm"] as const);
  if (kind === "pm") {
    const o = obj(v, path, ["kind", "vaultUsd"]);
    return { kind, vaultUsd: sourced(o.vaultUsd, `${path}.vaultUsd`, dec) };
  }
  const o = obj(v, path, ["kind", "positionLimitUsd"], ["vaultUsd"]);
  const s: StakeModel = { kind, positionLimitUsd: sourced(o.positionLimitUsd, `${path}.positionLimitUsd`, dec) };
  if ("vaultUsd" in o) s.vaultUsd = sourced(o.vaultUsd, `${path}.vaultUsd`, dec);
  return s;
}

function intList(v: unknown, path: string): number[] {
  if (!Array.isArray(v)) throw new CanonicalInputError(path, "expected an array");
  return v.map((x, i) => int(x, `${path}[${i}]`));
}

/** Rebuild the GateInput from its canonical text. Throws CanonicalInputError on anything it does not expect. */
export function parseGateInput(canonical: string): GateInput {
  let json: unknown;
  try {
    json = JSON.parse(canonical);
  } catch {
    throw new CanonicalInputError("input", "not valid JSON");
  }
  const o = obj(json, "input", ["pool", "profile", "stake", "targetsBps", "arbCloseSec", "bundleTipUsd", "safetyFactor"]);
  return {
    pool: poolState(o.pool, "pool"),
    profile: profile(o.profile, "profile"),
    stake: stake(o.stake, "stake"),
    targetsBps: intList(o.targetsBps, "targetsBps"),
    arbCloseSec: sourced(o.arbCloseSec, "arbCloseSec", dec),
    bundleTipUsd: sourced(o.bundleTipUsd, "bundleTipUsd", dec),
    safetyFactor: sourced(o.safetyFactor, "safetyFactor", dec),
  };
}
