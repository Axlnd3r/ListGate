import Decimal from "decimal.js";

// PLAN Global Constraints: all money, reserve and price math uses precision 50.
export const D: typeof Decimal = Decimal.clone({
  precision: 50,
  rounding: Decimal.ROUND_HALF_EVEN,
});
export type { Decimal } from "decimal.js";
