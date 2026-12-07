// PumpSwap fee selection (V-01 §3.2–3.3; SDK @pump-fun/pump-swap-sdk@2.2.0 fees.js computeFeesBps,
// feesForQuoteMint, calculateFeeTier, poolMarketCap).
//
// Rounding: on-chain, each fee amount rounds UP (ceilDiv) per fee (V-01 §3.4). FeeModel works in
// bps and does not model this; the difference is at most 1 raw unit per fee, far below the
// precision of any verdict (DECISIONS 2026-12-04).
import { PublicKey } from "@solana/web3.js";
import type { FeeConfigAccount, FeeTier, Fees, GlobalConfigAccount, PoolAccount } from "./layout.js";

export const PUMP_PROGRAM_ID = "6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P";
export const DEFAULT_PUBKEY = "11111111111111111111111111111111";
export const SOL_LIKE_QUOTE_MINTS = new Set([
  DEFAULT_PUBKEY,
  "So11111111111111111111111111111111111111112",
  "9pan9bMn5HatX4EJdBwg9VgCa7Uz5HL8N1m5D3NdXejP",
]);
export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const PUMP_AMM_TOTAL_TOKEN_SUPPLY = 1_000_000_000_000_000n;

export function pumpPoolAuthority(baseMint: string): string {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("pool-authority"), new PublicKey(baseMint).toBuffer()],
    new PublicKey(PUMP_PROGRAM_ID),
  )[0].toBase58();
}

export function poolMarketCap(
  pool: PoolAccount,
  effectiveQuoteRaw: bigint,
  baseReserveRaw: bigint,
  baseSupply: bigint,
): bigint {
  if (baseReserveRaw === 0n) return 0n;
  const circulating = pool.isMayhemMode ? PUMP_AMM_TOTAL_TOKEN_SUPPLY : baseSupply;
  return (effectiveQuoteRaw * circulating) / baseReserveRaw;
}

export function calculateFeeTier(tiers: FeeTier[], marketCap: bigint): Fees {
  if (tiers.length === 0) throw new Error("Empty fee tier table.");
  if (marketCap < tiers[0]!.threshold) return tiers[0]!.fees;
  for (let i = tiers.length - 1; i >= 0; i--) {
    if (tiers[i]!.threshold <= marketCap) return tiers[i]!.fees;
  }
  return tiers[0]!.fees;
}

export type FeeBranch = "fallback-global" | "tier-sol" | "tier-usdc" | "exotic-flat" | "flat";

export interface FeeSelection {
  fees: Fees;
  branch: FeeBranch;
  canonical: boolean;
  marketCap: bigint;
}

export function selectFees(
  pool: PoolAccount,
  global: GlobalConfigAccount,
  feeConfig: FeeConfigAccount | null,
  effectiveQuoteRaw: bigint,
  baseReserveRaw: bigint,
  baseSupply: bigint,
): FeeSelection {
  const marketCap = poolMarketCap(pool, effectiveQuoteRaw, baseReserveRaw, baseSupply);
  const canonical = pool.creator === pumpPoolAuthority(pool.baseMint);
  let f: Fees;
  let branch: FeeBranch;
  if (!feeConfig) {
    f = { lp: global.lpFeeBps, protocol: global.protocolFeeBps, creator: global.coinCreatorFeeBps };
    branch = "fallback-global";
  } else if (canonical) {
    if (SOL_LIKE_QUOTE_MINTS.has(pool.quoteMint)) {
      f = calculateFeeTier(feeConfig.feeTiers, marketCap);
      branch = "tier-sol";
    } else if (pool.quoteMint === USDC_MINT) {
      const t = feeConfig.stableFeeTiers.length > 0 ? feeConfig.stableFeeTiers : feeConfig.feeTiers;
      f = calculateFeeTier(t, marketCap);
      branch = "tier-usdc";
    } else {
      const ex = feeConfig.exoticFlatFees;
      const allZero = ex.lp === 0n && ex.protocol === 0n && ex.creator === 0n;
      f = allZero ? feeConfig.flatFees : ex;
      branch = allZero ? "flat" : "exotic-flat";
    }
  } else {
    f = feeConfig.flatFees;
    branch = "flat";
  }
  f = { ...f };
  if (global.creatorFeeConfigurable && pool.creatorFeeBps > 0n) f.creator = pool.creatorFeeBps;
  if (pool.coinCreator === DEFAULT_PUBKEY) f.creator = 0n;
  return { fees: f, branch, canonical, marketCap };
}
