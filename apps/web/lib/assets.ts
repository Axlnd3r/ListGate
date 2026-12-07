// Board rows → plain assets for the browser (strings only).
import type { Board } from "./board";
import { usd } from "./fmt";

export interface Asset {
  address: string;
  symbol: string;
  name: string;
  image: string | null;
  verdict: "PASS" | "WARN" | "FAIL";
  cost10: string; // +10% against a keeper median, with arbitrage correcting the price
  cost10Low: string; // low case: nobody corrects the price (= one atomic bundle against a spot oracle)
  maxSafe: string;
  depth: string;
  depthUsd: number;
  createdAt: string | null;
}

export function toAssets(b: Board | null): Asset[] {
  return (b?.rows ?? []).map((r) => ({
    address: r.address,
    symbol: r.symbol,
    name: r.name,
    image: r.image,
    verdict: r.verdict1k,
    cost10: usd(r.cost10Keeper),
    cost10Low: usd(r.cost10Spot),
    maxSafe: usd(r.maxSafeKeeper),
    depth: usd(r.quoteDepthUsd),
    depthUsd: Math.round(r.quoteDepthUsd.toNumber()),
    createdAt: r.createdAt,
  }));
}

export const VERDICT_WORD = { FAIL: "Fails", WARN: "Thin", PASS: "Holds" } as const;
