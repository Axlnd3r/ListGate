import fc from "fast-check";
import { describe, it } from "vitest";
import {
  D,
  arbLossUsd,
  pushCost,
  roundTripCostUsd,
  swapExactIn,
  type Direction,
  type FeeModel,
} from "../src/index.js";
import { pool } from "./helpers.js";

const reserve = fc.integer({ min: 1_000, max: 1_000_000_000_000 });
const quoteUsd = fc
  .integer({ min: 1, max: 1_000_000 })
  .map((value) => new D(value).div(100));
const feeBps = fc.integer({ min: 0, max: 100 });
const side = fc.constantFrom<FeeModel["side"]>("input", "quote");
const direction = fc.constantFrom<Direction>("up", "down");
const anyBps = fc.integer({ min: 1, max: 100_000 });
const downBps = fc.integer({ min: 1, max: 9_999 });

function bpsFor(dir: Direction, upBps: number, lowBps: number): number {
  return dir === "up" ? upBps : lowBps;
}

describe("constant-product properties", () => {
  it("the closed-form amountIn lands on the target price", () => {
    fc.assert(
      fc.property(
        reserve,
        reserve,
        quoteUsd,
        feeBps,
        feeBps,
        side,
        direction,
        anyBps,
        downBps,
        (X, Y, q, lpBps, otherBps, feeSide, dir, upBps, lowBps) => {
          const bps = bpsFor(dir, upBps, lowBps);
          const p = pool(String(X), String(Y), q.toString(), feeSide, lpBps, otherBps);
          const cost = pushCost(p, dir, bps);
          const after = swapExactIn(p, dir, cost.amountIn);
          const actualPrice = after.quoteReserveAfter.div(after.baseReserveAfter);
          const r =
            dir === "up"
              ? new D(1).plus(new D(bps).div(10_000))
              : new D(1).minus(new D(bps).div(10_000));
          const expectedPrice = r.times(new D(Y)).div(new D(X));
          const relativeError = actualPrice
            .minus(expectedPrice)
            .abs()
            .div(expectedPrice);
          return relativeError.lte(new D("1e-30"));
        },
      ),
      { numRuns: 200 },
    );
  });

  it("capitalUsd rises strictly with bps", () => {
    fc.assert(
      fc.property(
        reserve,
        reserve,
        quoteUsd,
        feeBps,
        feeBps,
        side,
        direction,
        fc.integer({ min: 1, max: 99_999 }),
        fc.integer({ min: 1, max: 9_998 }),
        (X, Y, q, lpBps, otherBps, feeSide, dir, upBps, lowBps) => {
          const bps = bpsFor(dir, upBps, lowBps);
          const p = pool(String(X), String(Y), q.toString(), feeSide, lpBps, otherBps);
          const lower = pushCost(p, dir, bps);
          const higher = pushCost(p, dir, bps + 1);
          return higher.capitalUsd.gt(lower.capitalUsd);
        },
      ),
      { numRuns: 200 },
    );
  });

  it("round-trip cost is non-negative and arbitrage loss is positive", () => {
    fc.assert(
      fc.property(
        reserve,
        reserve,
        quoteUsd,
        feeBps,
        feeBps,
        side,
        direction,
        anyBps,
        downBps,
        (X, Y, q, lpBps, otherBps, feeSide, dir, upBps, lowBps) => {
          const bps = bpsFor(dir, upBps, lowBps);
          const p = pool(String(X), String(Y), q.toString(), feeSide, lpBps, otherBps);
          return (
            roundTripCostUsd(p, dir, bps).gte(0) &&
            arbLossUsd(p, dir, bps).gt(0)
          );
        },
      ),
      { numRuns: 200 },
    );
  });

  it("zero fees make the round trip free", () => {
    fc.assert(
      fc.property(
        reserve,
        reserve,
        quoteUsd,
        side,
        direction,
        anyBps,
        downBps,
        (X, Y, q, feeSide, dir, upBps, lowBps) => {
          const bps = bpsFor(dir, upBps, lowBps);
          const p = pool(String(X), String(Y), q.toString(), feeSide, 0, 0);
          return roundTripCostUsd(p, dir, bps).abs().lte(new D("1e-30"));
        },
      ),
      { numRuns: 200 },
    );
  });
});
