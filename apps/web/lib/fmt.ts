import { passingCents, type Decimal } from "@tenmon/core";

export function usd(v: Decimal): string {
  const a = v.abs().toNumber();
  if (a >= 1e9) return `$${(v.toNumber() / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `$${(v.toNumber() / 1e6).toFixed(2)}M`;
  if (a >= 1e4) return `$${(v.toNumber() / 1e3).toFixed(1)}k`;
  if (a >= 100) return `$${Math.round(v.toNumber()).toLocaleString("en-US")}`;
  if (a >= 1) return `$${v.toNumber().toFixed(2)}`;
  if (a === 0) return "$0";
  return `$${v.toSignificantDigits(3).toFixed()}`;
}

export function tok(v: Decimal): string {
  const a = v.abs().toNumber();
  if (a >= 1e9) return `${(v.toNumber() / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `${(v.toNumber() / 1e6).toFixed(2)}M`;
  if (a >= 1e3) return `${(v.toNumber() / 1e3).toFixed(1)}k`;
  return v.toSignificantDigits(5).toFixed();
}

/** Show a position limit without abbreviating it or rounding it up to a failing size. */
export function limitUsd(limit: Decimal): string {
  return centsUsd(passingCents(limit));
}

export function centsUsd(value: Decimal): string {
  return "$" + value.toFixed(2).replace(/\B(?=(\d{3})+\.)/g, ",");
}
