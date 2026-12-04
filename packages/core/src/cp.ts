// Constant-product math from PLAN "The math" and Task 2 (approved 2026-12-04).
import type { Decimal } from "decimal.js";
import { D } from "./decimal.js";
import {
  worstExactness,
  type Direction,
  type Exactness,
  type FeeModel,
  type PoolState,
  type Sourced,
} from "./types.js";

export interface SwapResult {
  amountOut: Decimal;
  feePaid: Decimal;
  feeToken: "base" | "quote";
  baseReserveAfter: Decimal;
  quoteReserveAfter: Decimal;
}

export interface PushCost {
  direction: Direction;
  moveBps: number;
  amountIn: Decimal;
  amountInToken: "base" | "quote";
  capitalUsd: Decimal;
  exactness: Exactness;
}

function validatePool(pool: PoolState): void {
  if (pool.baseReserve.value.lte(0) || pool.quoteReserve.value.lte(0)) {
    throw new RangeError("Pool reserves must be greater than zero.");
  }
}

function validateAmountIn(amountIn: Decimal): void {
  if (amountIn.lt(0)) {
    throw new RangeError("amountIn must be greater than or equal to zero.");
  }
}

function validateMoveBps(direction: Direction, moveBps: number): void {
  if (!Number.isInteger(moveBps)) {
    throw new RangeError("moveBps must be an integer.");
  }
  if (direction === "up" && (moveBps < 1 || moveBps > 100_000)) {
    throw new RangeError("moveBps for up must be between 1 and 100000.");
  }
  if (direction === "down" && (moveBps < 1 || moveBps > 9_999)) {
    throw new RangeError("moveBps for down must be between 1 and 9999.");
  }
}

function feeRates(fee: FeeModel): { fT: Decimal; fL: Decimal } {
  return {
    fT: new D(fee.lpBps + fee.otherBps).div(10_000),
    fL: new D(fee.lpBps).div(10_000),
  };
}

// The closed forms from PLAN "The math" (Task 2).
function closedFormT(R: Decimal, rho: Decimal): Decimal {
  const twoPlusRho = new D(2).plus(rho);
  const discriminant = twoPlusRho
    .times(twoPlusRho)
    .plus(new D(4).times(new D(1).plus(rho)).times(R.minus(1)));
  return new D(2)
    .times(R.minus(1))
    .div(twoPlusRho.plus(discriminant.sqrt()));
}

function usdPerInput(pool: PoolState, direction: Direction): Decimal {
  if (direction === "up") {
    return pool.quoteUsd.value;
  }
  const price = pool.quoteReserve.value.div(pool.baseReserve.value);
  return price.times(pool.quoteUsd.value);
}

function withValue<T>(source: Sourced<T>, value: T): Sourced<T> {
  return { ...source, value };
}

export function swapExactIn(
  pool: PoolState,
  dir: Direction,
  amountIn: Decimal,
): SwapResult {
  validatePool(pool);
  validateAmountIn(amountIn);

  const base = pool.baseReserve.value;
  const quote = pool.quoteReserve.value;
  const { fT, fL } = feeRates(pool.fee.value);
  const oneMinusT = new D(1).minus(fT);

  if (dir === "up") {
    if (pool.fee.value.side === "input") {
      const effectiveIn = amountIn.times(oneMinusT);
      const amountOut = base.times(effectiveIn).div(quote.plus(effectiveIn));
      return {
        amountOut,
        feePaid: amountIn.times(fT),
        feeToken: "quote",
        baseReserveAfter: base.minus(amountOut),
        quoteReserveAfter: quote
          .plus(effectiveIn)
          .plus(amountIn.times(fL)),
      };
    }

    const curveIn = amountIn.div(new D(1).plus(fT));
    const amountOut = base.times(curveIn).div(quote.plus(curveIn));
    return {
      amountOut,
      feePaid: curveIn.times(fT),
      feeToken: "quote",
      baseReserveAfter: base.minus(amountOut),
      quoteReserveAfter: quote.plus(curveIn).plus(curveIn.times(fL)),
    };
  }

  if (pool.fee.value.side === "input") {
    const effectiveIn = amountIn.times(oneMinusT);
    const amountOut = quote.times(effectiveIn).div(base.plus(effectiveIn));
    return {
      amountOut,
      feePaid: amountIn.times(fT),
      feeToken: "base",
      baseReserveAfter: base.plus(effectiveIn).plus(amountIn.times(fL)),
      quoteReserveAfter: quote.minus(amountOut),
    };
  }

  const grossOut = quote.times(amountIn).div(base.plus(amountIn));
  const amountOut = grossOut.times(oneMinusT);
  return {
    amountOut,
    feePaid: grossOut.times(fT),
    feeToken: "quote",
    baseReserveAfter: base.plus(amountIn),
    quoteReserveAfter: quote.minus(grossOut).plus(grossOut.times(fL)),
  };
}

export function pushCost(
  pool: PoolState,
  dir: Direction,
  moveBps: number,
): PushCost {
  validatePool(pool);
  validateMoveBps(dir, moveBps);

  const base = pool.baseReserve.value;
  const quote = pool.quoteReserve.value;
  const { fT, fL } = feeRates(pool.fee.value);
  const move = new D(moveBps).div(10_000);
  const r = dir === "up" ? new D(1).plus(move) : new D(1).minus(move);

  let amountIn: Decimal;

  if (pool.fee.value.side === "input") {
    const rho = fL.div(new D(1).minus(fT));
    const R = dir === "up" ? r : new D(1).div(r);
    const t = closedFormT(R, rho);
    const curveIn = dir === "up" ? t.times(quote) : t.times(base);
    amountIn = curveIn.div(new D(1).minus(fT));
  } else if (dir === "up") {
    const t = closedFormT(r, fL);
    amountIn = t.times(quote).times(new D(1).plus(fT));
  } else {
    const B = new D(2).times(r).minus(fL);
    const discriminant = B.times(B).plus(
      new D(4).times(r).times(new D(1).minus(r)),
    );
    const t = new D(2)
      .times(new D(1).minus(r))
      .div(B.plus(discriminant.sqrt()));
    amountIn = t.times(base);
  }

  return {
    direction: dir,
    moveBps,
    amountIn,
    amountInToken: dir === "up" ? "quote" : "base",
    capitalUsd: amountIn.times(usdPerInput(pool, dir)),
    exactness: worstExactness(
      pool.baseReserve.exactness,
      pool.quoteReserve.exactness,
      pool.quoteUsd.exactness,
      pool.fee.exactness,
    ),
  };
}

export function roundTripCostUsd(
  pool: PoolState,
  dir: Direction,
  moveBps: number,
): Decimal {
  const cost = pushCost(pool, dir, moveBps);
  const first = swapExactIn(pool, dir, cost.amountIn);
  const afterPool: PoolState = {
    ...pool,
    baseReserve: withValue(pool.baseReserve, first.baseReserveAfter),
    quoteReserve: withValue(pool.quoteReserve, first.quoteReserveAfter),
  };
  const opposite: Direction = dir === "up" ? "down" : "up";
  const back = swapExactIn(afterPool, opposite, first.amountOut);
  const difference = cost.amountIn.minus(back.amountOut);

  // Decimal rounding can leave a tiny negative zero on a fee-free round trip.
  if (difference.isNegative() && difference.abs().lt(new D("1e-30"))) {
    return new D(0);
  }
  return difference.times(usdPerInput(pool, dir));
}

export function arbLossUsd(
  pool: PoolState,
  dir: Direction,
  moveBps: number,
): Decimal {
  const cost = pushCost(pool, dir, moveBps);
  const push = swapExactIn(pool, dir, cost.amountIn);
  const quote = pool.quoteReserve.value;
  const price = quote.div(pool.baseReserve.value);
  const feeUsd = push.feePaid.times(
    push.feeToken === "quote"
      ? pool.quoteUsd.value
      : price.times(pool.quoteUsd.value),
  );

  const move = new D(moveBps).div(10_000);
  const s =
    dir === "up"
      ? new D(1).plus(move).sqrt()
      : new D(1).div(new D(1).minus(move).sqrt());
  const loss = quote
    .times(s.minus(1).times(s.minus(1)))
    .div(s)
    .times(pool.quoteUsd.value);

  return loss.plus(feeUsd);
}
