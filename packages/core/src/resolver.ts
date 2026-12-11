// ListGate Markets resolver (DECISIONS 2026-12-07): the coin's price at 30 sample times, 15 s apart,
// ending at the market's end, then the median. Price at a sample time = the close of the last
// COMPLETED candle (open + period ≤ sample time), so no sample can see a price from after it.
// YES wins when the median is strictly above the strike. Pure; no I/O.
import type { Decimal } from "decimal.js";
import { D } from "./decimal";

export interface PriceCandle {
  t: number; // open time, unix seconds
  c: number; // close price
}

export interface ResolverSample {
  at: number; // unix seconds
  price: Decimal;
  candleT: number; // open time of the candle used
}

export interface Resolution {
  samples: ResolverSample[];
  median: Decimal;
  strike: Decimal;
  outcome: "yes" | "no";
}

export const RESOLVER_SAMPLES = 30;
export const RESOLVER_SPACING_SEC = 15;

export function resolveFromCandles(
  candles: PriceCandle[],
  endTs: number,
  strike: Decimal,
  periodSec = 15,
  n = RESOLVER_SAMPLES,
  spacing = RESOLVER_SPACING_SEC,
): Resolution {
  if (!Number.isInteger(endTs) || endTs <= 0) throw new RangeError("endTs must be a positive integer.");
  if (strike.lte(0)) throw new RangeError("strike must be > 0.");
  const sorted = [...candles].filter((c) => Number.isFinite(c.c) && c.c > 0).sort((a, b) => a.t - b.t);
  const samples: ResolverSample[] = [];
  for (let k = n - 1; k >= 0; k--) {
    const at = endTs - k * spacing;
    let pick: PriceCandle | null = null;
    for (const c of sorted) {
      if (c.t + periodSec <= at) pick = c;
      else break;
    }
    if (!pick) throw new RangeError(`No completed candle before sample time ${at}; cannot resolve.`);
    samples.push({ at, price: new D(String(pick.c)), candleT: pick.t });
  }
  const median = medianOf(samples.map((s) => s.price));
  return { samples, median, strike, outcome: median.gt(strike) ? "yes" : "no" };
}

/**
 * How much real data stood behind the samples. The median only protects a resolution when the samples come from
 * different candles: if the pool stopped trading, CoinGecko has no new candles and every sample reuses the last one.
 */
export interface CandleData {
  /** Distinct candles the samples were taken from. */
  distinct: number;
  /** Largest gap between a sample time and the close of the candle it used, seconds. */
  maxAgeSec: number;
  /** Close time (unix seconds) of the newest candle used. */
  newestCloseAt: number;
}

export function candleDataOf(samples: Pick<ResolverSample, "at" | "candleT">[], periodSec: number): CandleData {
  if (samples.length === 0) throw new RangeError("no samples.");
  const distinct = new Set(samples.map((s) => s.candleT)).size;
  const maxAgeSec = Math.max(...samples.map((s) => s.at - (s.candleT + periodSec)));
  const newestCloseAt = Math.max(...samples.map((s) => s.candleT + periodSec));
  return { distinct, maxAgeSec, newestCloseAt };
}

/**
 * Thin-data policy (DECISIONS 2026-12-11, a policy choice, not a measurement): ListGate does not resolve a market
 * when fewer distinct candles than the median needs stood behind the samples AND either at most 3 candles did, or
 * a sample reused a candle that closed 5+ minutes before it. Some reuse is normal on an active pool (CoinGecko has
 * no 15-second candle for a window without a trade); a pool that stopped trading is not.
 */
export const THIN_MAX_DISTINCT = 3;
export const THIN_MAX_AGE_SEC = 300;

export function isThin(d: CandleData, samplesNeeded: number): boolean {
  return d.distinct < samplesNeeded && (d.distinct <= THIN_MAX_DISTINCT || d.maxAgeSec >= THIN_MAX_AGE_SEC);
}

/** Median of a non-empty list; for an even count, the mean of the two middle values. */
export function medianOf(values: Decimal[]): Decimal {
  if (values.length === 0) throw new RangeError("median of an empty list.");
  const prices = [...values].sort((a, b) => a.cmp(b));
  const mid = Math.floor(prices.length / 2);
  return prices.length % 2 ? prices[mid]! : prices[mid - 1]!.plus(prices[mid]!).div(2);
}
