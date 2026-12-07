import type { Decimal } from "decimal.js";

export type Exactness = "exact" | "approx" | "assumed" | "unverified";
export type Source = "coingecko" | "rpc" | "computed" | "assumed" | "manual";

export interface Sourced<T> {
  value: T;
  source: Source;
  at: string;
  slot?: number;
  exactness: Exactness;
  note?: string;
}

export type Dex =
  | "pumpswap"
  | "raydium-cpmm"
  | "raydium-amm-v4"
  | "raydium-clmm"
  | "orca-whirlpool"
  | "meteora-dlmm"
  | "saber-stableswap";

export interface FeeModel {
  side: "input" | "quote";
  lpBps: number;
  otherBps: number;
}

export interface PoolState {
  address: string;
  dex: Dex;
  baseMint: string;
  quoteMint: string;
  baseReserve: Sourced<Decimal>;
  quoteReserve: Sourced<Decimal>;
  quoteUsd: Sourced<Decimal>;
  fee: Sourced<FeeModel>;
  slot: number;
}

export type Direction = "up" | "down";

const EXACTNESS_RANK: Record<Exactness, number> = {
  exact: 0,
  approx: 1,
  assumed: 2,
  unverified: 3,
};

// PLAN Task 2: worstExactness order is exact < approx < assumed < unverified.
export function worstExactness(...values: Exactness[]): Exactness {
  let worst: Exactness = "exact";
  for (const value of values) {
    if (EXACTNESS_RANK[value] > EXACTNESS_RANK[worst]) {
      worst = value;
    }
  }
  return worst;
}
