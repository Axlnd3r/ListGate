// PumpSwap reader (PLAN Task 5; facts from docs/research/verify/V-01-pumpswap.md).
// Mainnet READ ONLY: getAccountInfo and getMultipleAccounts only.
import { PublicKey, type Connection } from "@solana/web3.js";
import { D, type FeeModel, type PoolState, type Sourced } from "@tenmon/core";
import type { Decimal } from "@tenmon/core";
import { selectFees, type FeeSelection } from "./fees";
import {
  decodeFeeConfig,
  decodeGlobalConfig,
  decodeMint,
  decodePool,
  decodeTokenAmount,
  POOL_DISCRIMINATOR,
} from "./layout";

export const PUMPSWAP_PROGRAM_ID = "pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA"; // V-01 §1
export const PUMPSWAP_GLOBAL_CONFIG = "ADyA8hdefvWN2dbGGWFotbzWxrAvLW83WG6QCVXvJKqw"; // V-01 §1
export const PUMP_FEE_CONFIG = "5PHirr8joyTMp9JMm6nW7hNDVyEYdkzDqazxPD7RaTjx"; // V-01 §1
export const TOKEN_2022_PROGRAM_ID = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";

export interface RawAccount {
  owner: string;
  data: Buffer;
}

export interface PumpSwapAccounts {
  pool: RawAccount;
  baseVault: RawAccount;
  quoteVault: RawAccount;
  baseMint: RawAccount;
  quoteMint: RawAccount;
  globalConfig: RawAccount;
  feeConfig: RawAccount | null;
  slot: number;
  at: string;
}

export class NotPumpSwapPoolError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NotPumpSwapPoolError";
  }
}

export interface PumpSwapDetails {
  feeSelection: FeeSelection;
  raw: {
    baseVault: string;
    quoteVault: string;
    virtualQuoteReserves: string;
    baseReserve: string;
    effectiveQuoteReserve: string;
    baseDecimals: number;
    quoteDecimals: number;
  };
}

function pow10(n: number): Decimal {
  return new D(10).pow(n);
}

function checkPoolOwner(address: string, acc: RawAccount): void {
  if (acc.owner !== PUMPSWAP_PROGRAM_ID) {
    throw new NotPumpSwapPoolError(
      `${address} is owned by ${acc.owner}, not the PumpSwap program. Only PumpSwap pools are supported in v1.`,
    );
  }
  if (acc.data.subarray(0, 8).toString("hex") !== POOL_DISCRIMINATOR) {
    throw new NotPumpSwapPoolError(`${address} is a PumpSwap account but not a Pool.`);
  }
}

export function parsePumpSwapPoolDetailed(
  address: string,
  acc: PumpSwapAccounts,
  quoteUsd: Sourced<Decimal>,
): { pool: PoolState; details: PumpSwapDetails } {
  checkPoolOwner(address, acc.pool);
  const p = decodePool(acc.pool.data);
  const baseRaw = decodeTokenAmount(acc.baseVault.data);
  const quoteVaultRaw = decodeTokenAmount(acc.quoteVault.data);
  const baseMint = decodeMint(acc.baseMint.data);
  const quoteMint = decodeMint(acc.quoteMint.data);
  // V-01 §2: effective quote = quote vault + virtual_quote_reserves (signed). Never subtract
  // protocol_fees or creator_fees again; they are already netted inside virtual_quote_reserves.
  const effQuoteRaw = quoteVaultRaw + p.virtualQuoteReserves;
  if (baseRaw <= 0n || effQuoteRaw <= 0n) {
    throw new RangeError(`Pool ${address} has an empty reserve at slot ${acc.slot}.`);
  }

  const global = decodeGlobalConfig(acc.globalConfig.data);
  const feeConfig = acc.feeConfig ? decodeFeeConfig(acc.feeConfig.data) : null;
  const sel = selectFees(p, global, feeConfig, effQuoteRaw, baseRaw, baseMint.supply);

  const notes: string[] = [`branch ${sel.branch}`];
  let feeExactness: Sourced<FeeModel>["exactness"] = "exact";
  if (!feeConfig) {
    feeExactness = "unverified";
    notes.push("FeeConfig account missing: GlobalConfig fallback used (SDK behaviour, not observed live)");
  }
  if (acc.baseMint.owner === TOKEN_2022_PROGRAM_ID || acc.quoteMint.owner === TOKEN_2022_PROGRAM_ID) {
    feeExactness = "unverified";
    notes.push("Token-2022 mint: transfer fees not modelled");
  }

  const rpc = <T>(value: T): Sourced<T> => ({ value, source: "rpc", at: acc.at, slot: acc.slot, exactness: "exact" });
  const pool: PoolState = {
    address,
    dex: "pumpswap",
    baseMint: p.baseMint,
    quoteMint: p.quoteMint,
    baseReserve: rpc(new D(baseRaw.toString()).div(pow10(baseMint.decimals))),
    quoteReserve: rpc(new D(effQuoteRaw.toString()).div(pow10(quoteMint.decimals))),
    quoteUsd,
    fee: {
      value: {
        side: "quote",
        lpBps: Number(sel.fees.lp),
        otherBps: Number(sel.fees.protocol + sel.fees.creator),
      },
      source: "rpc",
      at: acc.at,
      slot: acc.slot,
      exactness: feeExactness,
      note: notes.join("; "),
    },
    slot: acc.slot,
  };
  return {
    pool,
    details: {
      feeSelection: sel,
      raw: {
        baseVault: p.baseVault,
        quoteVault: p.quoteVault,
        virtualQuoteReserves: p.virtualQuoteReserves.toString(),
        baseReserve: baseRaw.toString(),
        effectiveQuoteReserve: effQuoteRaw.toString(),
        baseDecimals: baseMint.decimals,
        quoteDecimals: quoteMint.decimals,
      },
    },
  };
}

export function parsePumpSwapPool(address: string, acc: PumpSwapAccounts, quoteUsd: Sourced<Decimal>): PoolState {
  return parsePumpSwapPoolDetailed(address, acc, quoteUsd).pool;
}

/**
 * Reads every input in ONE getMultipleAccounts call so no field mixes two slots (PLAN Task 5).
 * The first getAccountInfo is only used to learn the vault and mint addresses.
 */
export async function fetchPumpSwapAccounts(
  conn: Connection,
  address: string,
  now: () => Date = () => new Date(),
): Promise<PumpSwapAccounts> {
  let key: PublicKey;
  try {
    key = new PublicKey(address);
  } catch {
    throw new NotPumpSwapPoolError(`${address} is not a valid Solana address.`);
  }
  const first = await conn.getAccountInfo(key, "confirmed");
  if (!first) throw new NotPumpSwapPoolError(`${address} does not exist on mainnet.`);
  checkPoolOwner(address, { owner: first.owner.toBase58(), data: Buffer.from(first.data) });
  const p = decodePool(Buffer.from(first.data));

  const keys = [address, p.baseVault, p.quoteVault, p.baseMint, p.quoteMint, PUMPSWAP_GLOBAL_CONFIG, PUMP_FEE_CONFIG].map(
    (k) => new PublicKey(k),
  );
  const res = await conn.getMultipleAccountsInfoAndContext(keys, "confirmed");
  const raw = res.value.map((a) => (a ? { owner: a.owner.toBase58(), data: Buffer.from(a.data) } : null));
  const need = (i: number, what: string): RawAccount => {
    const a = raw[i];
    if (!a) throw new Error(`PumpSwap ${what} account missing for pool ${address}.`);
    return a;
  };
  return {
    pool: need(0, "pool"),
    baseVault: need(1, "base vault"),
    quoteVault: need(2, "quote vault"),
    baseMint: need(3, "base mint"),
    quoteMint: need(4, "quote mint"),
    globalConfig: need(5, "GlobalConfig"),
    feeConfig: raw[6] ?? null,
    slot: res.context.slot,
    at: now().toISOString(),
  };
}

/**
 * Batch version for boards: pools are read in chunks of 100, then each group of up to 19 pools
 * gets ONE getMultipleAccounts (5 accounts per pool + the 2 shared configs ≤ 100 keys), so every
 * pool's inputs still come from a single slot. Pools that are missing or not PumpSwap are skipped.
 */
export async function fetchManyPumpSwapAccounts(
  conn: Connection,
  addresses: string[],
  now: () => Date = () => new Date(),
): Promise<Map<string, PumpSwapAccounts>> {
  const out = new Map<string, PumpSwapAccounts>();
  const valid = addresses.filter((a) => {
    try {
      new PublicKey(a);
      return true;
    } catch {
      return false;
    }
  });
  const decoded: { address: string; p: ReturnType<typeof decodePool> }[] = [];
  for (let i = 0; i < valid.length; i += 100) {
    const chunk = valid.slice(i, i + 100);
    const infos = await conn.getMultipleAccountsInfo(chunk.map((k) => new PublicKey(k)), "confirmed");
    infos.forEach((info, j) => {
      if (!info || info.owner.toBase58() !== PUMPSWAP_PROGRAM_ID) return;
      try {
        decoded.push({ address: chunk[j]!, p: decodePool(Buffer.from(info.data)) });
      } catch {
        /* not a Pool account */
      }
    });
  }
  const GROUP = 19;
  for (let i = 0; i < decoded.length; i += GROUP) {
    const group = decoded.slice(i, i + GROUP);
    const keys = [PUMPSWAP_GLOBAL_CONFIG, PUMP_FEE_CONFIG];
    for (const { address, p } of group) keys.push(address, p.baseVault, p.quoteVault, p.baseMint, p.quoteMint);
    const res = await conn.getMultipleAccountsInfoAndContext(keys.map((k) => new PublicKey(k)), "confirmed");
    const raw = res.value.map((a) => (a ? { owner: a.owner.toBase58(), data: Buffer.from(a.data) } : null));
    const at = now().toISOString();
    group.forEach(({ address }, g) => {
      const b = 2 + g * 5;
      const [pool, baseVault, quoteVault, baseMint, quoteMint] = [raw[b], raw[b + 1], raw[b + 2], raw[b + 3], raw[b + 4]];
      if (!pool || !baseVault || !quoteVault || !baseMint || !quoteMint || !raw[0]) return;
      out.set(address, {
        pool, baseVault, quoteVault, baseMint, quoteMint,
        globalConfig: raw[0], feeConfig: raw[1] ?? null,
        slot: res.context.slot, at,
      });
    });
  }
  return out;
}

export async function readPumpSwapPool(
  conn: Connection,
  address: string,
  quoteUsd: (quoteMint: string) => Promise<Sourced<Decimal>>,
): Promise<PoolState> {
  const acc = await fetchPumpSwapAccounts(conn, address);
  const quoteMint = decodePool(acc.pool.data).quoteMint;
  return parsePumpSwapPool(address, acc, await quoteUsd(quoteMint));
}
