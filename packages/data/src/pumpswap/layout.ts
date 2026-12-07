// PumpSwap account layouts. Source of every offset: docs/research/verify/V-01-pumpswap.md
// (approved by Claude 2026-12-04, re-checked live at slot 477317664), from the official IDL
// pump-fun/pump-public-docs@e244b35 and @pump-fun/pump-swap-sdk@2.2.0.
import { PublicKey } from "@solana/web3.js";

export const POOL_DISCRIMINATOR = "f19a6d0411b16dbc";
export const GLOBAL_CONFIG_DISCRIMINATOR = "95089ccaa0fcb0d9";
export const FEE_CONFIG_DISCRIMINATOR = "8f3492bbdb7b4c9b";

/** Reads a field, or returns the zero value if an older (shorter) account ends before it (V-01 §1). */
function has(buf: Buffer, offset: number, size: number): boolean {
  return buf.length >= offset + size;
}
function u8(buf: Buffer, o: number): number {
  return has(buf, o, 1) ? buf.readUInt8(o) : 0;
}
function u64(buf: Buffer, o: number): bigint {
  return has(buf, o, 8) ? buf.readBigUInt64LE(o) : 0n;
}
function u128(buf: Buffer, o: number): bigint {
  if (!has(buf, o, 16)) return 0n;
  return buf.readBigUInt64LE(o) + (buf.readBigUInt64LE(o + 8) << 64n);
}
function i128(buf: Buffer, o: number): bigint {
  if (!has(buf, o, 16)) return 0n;
  return buf.readBigUInt64LE(o) + (buf.readBigInt64LE(o + 8) << 64n);
}
function pubkey(buf: Buffer, o: number): string {
  if (!has(buf, o, 32)) return PublicKey.default.toBase58();
  return new PublicKey(buf.subarray(o, o + 32)).toBase58();
}

export interface PoolAccount {
  creator: string;
  baseMint: string;
  quoteMint: string;
  baseVault: string;
  quoteVault: string;
  coinCreator: string;
  isMayhemMode: boolean;
  virtualQuoteReserves: bigint; // signed i128, may be negative
  creatorFeeBps: bigint;
  protocolFees: bigint;
  creatorFees: bigint;
}

export function decodePool(data: Buffer): PoolAccount {
  if (data.length < 8 || data.subarray(0, 8).toString("hex") !== POOL_DISCRIMINATOR) {
    throw new Error("Not a PumpSwap Pool account (discriminator mismatch).");
  }
  return {
    creator: pubkey(data, 11),
    baseMint: pubkey(data, 43),
    quoteMint: pubkey(data, 75),
    baseVault: pubkey(data, 139),
    quoteVault: pubkey(data, 171),
    coinCreator: pubkey(data, 211),
    isMayhemMode: u8(data, 243) !== 0,
    virtualQuoteReserves: i128(data, 245),
    creatorFeeBps: u64(data, 261),
    protocolFees: u64(data, 271),
    creatorFees: u64(data, 279),
  };
}

/** SPL token account: amount u64 at offset 64 (V-01 §1, vault layout). */
export function decodeTokenAmount(data: Buffer): bigint {
  if (data.length < 72) throw new Error("Token account too short.");
  return data.readBigUInt64LE(64);
}

/** SPL mint: supply u64 at 36, decimals u8 at 44 (V-01 §4.4). */
export function decodeMint(data: Buffer): { supply: bigint; decimals: number } {
  if (data.length < 45) throw new Error("Mint account too short.");
  return { supply: data.readBigUInt64LE(36), decimals: data.readUInt8(44) };
}

export interface Fees {
  lp: bigint;
  protocol: bigint;
  creator: bigint;
}

export interface GlobalConfigAccount {
  lpFeeBps: bigint;
  protocolFeeBps: bigint;
  coinCreatorFeeBps: bigint;
  creatorFeeConfigurable: boolean;
}

export function decodeGlobalConfig(data: Buffer): GlobalConfigAccount {
  if (data.subarray(0, 8).toString("hex") !== GLOBAL_CONFIG_DISCRIMINATOR) {
    throw new Error("Not a PumpSwap GlobalConfig account.");
  }
  return {
    lpFeeBps: u64(data, 40),
    protocolFeeBps: u64(data, 48),
    coinCreatorFeeBps: u64(data, 313),
    creatorFeeConfigurable: u8(data, 940) !== 0,
  };
}

export interface FeeTier {
  threshold: bigint;
  fees: Fees;
}

export interface FeeConfigAccount {
  flatFees: Fees;
  feeTiers: FeeTier[];
  stableFeeTiers: FeeTier[];
  exoticFlatFees: Fees;
}

function fees(data: Buffer, o: number): Fees {
  return { lp: u64(data, o), protocol: u64(data, o + 8), creator: u64(data, o + 16) };
}

function tiers(data: Buffer, o: number): { list: FeeTier[]; end: number } {
  const n = data.readUInt32LE(o);
  if (n > 100) throw new Error(`FeeConfig tier count ${n} is implausible.`);
  const list: FeeTier[] = [];
  let p = o + 4;
  for (let i = 0; i < n; i++) {
    list.push({ threshold: u128(data, p), fees: fees(data, p + 16) });
    p += 40;
  }
  return { list, end: p };
}

/** Pump Fees FeeConfig (V-01 §4.2). Counts are read from the account, never assumed. */
export function decodeFeeConfig(data: Buffer): FeeConfigAccount {
  if (data.subarray(0, 8).toString("hex") !== FEE_CONFIG_DISCRIMINATOR) {
    throw new Error("Not a Pump Fees FeeConfig account.");
  }
  const flatFees = fees(data, 41);
  const t1 = tiers(data, 65);
  const t2 = tiers(data, t1.end);
  return { flatFees, feeTiers: t1.list, stableFeeTiers: t2.list, exoticFlatFees: fees(data, t2.end) };
}
