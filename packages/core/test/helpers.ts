import type { Decimal } from "decimal.js";
import { expect } from "vitest";
import { D } from "../src/decimal.js";
import type {
  Exactness,
  FeeModel,
  PoolState,
  Sourced,
} from "../src/types.js";

const AT = "2026-12-04T00:00:00.000Z";

function sourced<T>(value: T, exactness: Exactness = "exact"): Sourced<T> {
  return {
    value,
    source: "computed",
    at: AT,
    slot: 1,
    exactness,
  };
}

export function pool(
  baseReserve: string | number,
  quoteReserve: string | number,
  quoteUsd: string | number,
  side: FeeModel["side"],
  lpBps: number,
  otherBps: number,
  feeExactness: Exactness = "exact",
): PoolState {
  return {
    address: "test-pool",
    dex: "pumpswap",
    baseMint: "test-base-mint",
    quoteMint: "test-quote-mint",
    baseReserve: sourced(new D(String(baseReserve))),
    quoteReserve: sourced(new D(String(quoteReserve))),
    quoteUsd: sourced(new D(String(quoteUsd))),
    fee: {
      ...sourced({ side, lpBps, otherBps }),
      exactness: feeExactness,
    },
    slot: 1,
  };
}

export function close(
  actual: Decimal,
  expected: string,
  rel = "1e-12",
): void {
  const expectedValue = new D(expected);
  if (expectedValue.isZero()) {
    expect(actual.abs().lte(new D("1e-30"))).toBe(true);
    return;
  }
  const relativeError = actual.minus(expectedValue).abs().div(expectedValue.abs());
  expect(relativeError.lte(new D(rel))).toBe(true);
}
