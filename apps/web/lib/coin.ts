// Which side of a pool is "the coin". PumpSwap pools usually hold coin/SOL, but some hold SOL/coin
// (SOL as the pool's base). Prices and chart bands must be shown for the coin, not for SOL.
export const QUOTE_LIKE = new Set([
  "So11111111111111111111111111111111111111112", // wrapped SOL
  "11111111111111111111111111111111",
  "9pan9bMn5HatX4EJdBwg9VgCa7Uz5HL8N1m5D3NdXejP", // native mint 2022
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", // USDC
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", // USDT
]);

/** True when the pool's base is SOL/USDC and the coin sits on the quote side. */
export function coinIsQuote(baseMint: string, quoteMint: string): boolean {
  return QUOTE_LIKE.has(baseMint) && !QUOTE_LIKE.has(quoteMint);
}

export interface Band {
  mult: number; // coin price multiplier where the band sits (1.1 = 10% above)
  label: string; // e.g. "+10%"
  cost: string; // formatted USD cost of the push
  up: boolean; // above the current price
  major: boolean; // the ±10% pair
}

/**
 * Chart bands in the coin's terms. `costOf(bps, dir)` is the cheapest cost to move the POOL's base price.
 * If the coin is the pool's quote, a pool move of −m makes the coin rise by 1/(1−m) − 1, exactly.
 */
export function coinBands(
  costOf: (bps: number, dir: "up" | "down") => string | null,
  reversed: boolean,
  moves = [500, 1000, 2500],
): Band[] {
  const out: Band[] = [];
  for (const m of moves) {
    const u = m / 10_000;
    for (const dir of ["up", "down"] as const) {
      const cost = costOf(m, dir);
      if (!cost) continue;
      const poolMult = dir === "up" ? 1 + u : 1 - u;
      const mult = reversed ? 1 / poolMult : poolMult;
      const pct = (mult - 1) * 100;
      out.push({
        mult,
        label: `${pct >= 0 ? "+" : "−"}${Math.abs(pct).toFixed(Number.isInteger(Math.round(Math.abs(pct) * 10) / 10) ? 0 : 1)}%`,
        cost,
        up: mult > 1,
        major: m === 1000,
      });
    }
  }
  return out;
}
