import { describe, expect, it } from "vitest";
import {
  D,
  arbLossUsd,
  pushCost,
  roundTripCostUsd,
  swapExactIn,
  worstExactness,
  type Direction,
  type FeeModel,
} from "../src/index.js";
import { close, pool } from "./helpers.js";

interface Vector {
  id: string;
  X: string;
  Y: string;
  q: string;
  side: FeeModel["side"];
  lpBps: number;
  otherBps: number;
  dir: Direction;
  bps: number;
  amountIn: string;
  capitalUsd: string;
  roundTripCostUsd: string;
  arbLossUsd: string;
}

const vectors: Vector[] = [
  {
    id: "V1",
    X: "1e6",
    Y: "1000",
    q: "1",
    side: "input",
    lpBps: 0,
    otherBps: 0,
    dir: "up",
    bps: 1000,
    amountIn: "48.8088481701516",
    capitalUsd: "48.8088481701516",
    roundTripCostUsd: "0",
    arbLossUsd: "2.27143741574387",
  },
  {
    id: "V2",
    X: "1e6",
    Y: "1000",
    q: "1",
    side: "input",
    lpBps: 0,
    otherBps: 0,
    dir: "up",
    bps: 2500,
    amountIn: "118.033988749895",
    capitalUsd: "118.033988749895",
    roundTripCostUsd: "0",
    arbLossUsd: "12.4611797498107",
  },
  {
    id: "V3",
    X: "1e6",
    Y: "25000",
    q: "1",
    side: "input",
    lpBps: 0,
    otherBps: 0,
    dir: "up",
    bps: 2500,
    amountIn: "2950.84971874737",
    capitalUsd: "2950.84971874737",
    roundTripCostUsd: "0",
    arbLossUsd: "311.529493745268",
  },
  {
    id: "V4",
    X: "1e6",
    Y: "1000",
    q: "1",
    side: "input",
    lpBps: 0,
    otherBps: 0,
    dir: "down",
    bps: 1000,
    amountIn: "54092.5533894598",
    capitalUsd: "54.0925533894598",
    roundTripCostUsd: "0",
    arbLossUsd: "2.77585143997358",
  },
  {
    id: "V5",
    X: "1e6",
    Y: "1000",
    q: "1",
    side: "input",
    lpBps: 30,
    otherBps: 0,
    dir: "up",
    bps: 1000,
    amountIn: "48.8821739941936",
    capitalUsd: "48.8821739941936",
    roundTripCostUsd: "0.279282936193468",
    arbLossUsd: "2.41808393772645",
  },
  {
    id: "V6",
    X: "1e6",
    Y: "1000",
    q: "1",
    side: "quote",
    lpBps: 20,
    otherBps: 5,
    dir: "up",
    bps: 1000,
    amountIn: "48.8819894374239",
    capitalUsd: "48.8819894374239",
    roundTripCostUsd: "0.239277767417711",
    arbLossUsd: "2.39333763877984",
  },
  {
    id: "V7",
    X: "1e6",
    Y: "1000",
    q: "1",
    side: "quote",
    lpBps: 20,
    otherBps: 5,
    dir: "down",
    bps: 1000,
    amountIn: "54149.6305664965",
    capitalUsd: "54.1496305664965",
    roundTripCostUsd: "0.261803144687277",
    arbLossUsd: "2.9042716115421",
  },
  {
    id: "V8",
    X: "1e6",
    Y: "1000",
    q: "1",
    side: "input",
    lpBps: 25,
    otherBps: 5,
    dir: "down",
    bps: 1000,
    amountIn: "54187.383486806",
    capitalUsd: "54.187383486806",
    roundTripCostUsd: "0.309429245978623",
    arbLossUsd: "2.938413590434",
  },
  {
    id: "V9",
    X: "1e6",
    Y: "10",
    q: "150",
    side: "input",
    lpBps: 0,
    otherBps: 0,
    dir: "up",
    bps: 1000,
    amountIn: "0.488088481701516",
    capitalUsd: "73.2132722552274",
    roundTripCostUsd: "0",
    arbLossUsd: "3.4071561236158",
  },
  {
    id: "V10",
    X: "1e6",
    Y: "1000",
    q: "1",
    side: "quote",
    lpBps: 20,
    otherBps: 5,
    dir: "up",
    bps: 500,
    amountIn: "24.7320825026701",
    capitalUsd: "24.7320825026701",
    roundTripCostUsd: "0.122167051622878",
    arbLossUsd: "0.656825560709157",
  },
];

describe("pushCost hand vectors", () => {
  for (const vector of vectors) {
    it(`${vector.id} matches the plan`, () => {
      const p = pool(
        vector.X,
        vector.Y,
        vector.q,
        vector.side,
        vector.lpBps,
        vector.otherBps,
      );
      const cost = pushCost(p, vector.dir, vector.bps);

      expect(cost.direction).toBe(vector.dir);
      expect(cost.moveBps).toBe(vector.bps);
      expect(cost.amountInToken).toBe(vector.dir === "up" ? "quote" : "base");
      expect(cost.exactness).toBe("exact");

      close(cost.amountIn, vector.amountIn);
      close(cost.capitalUsd, vector.capitalUsd);
      close(roundTripCostUsd(p, vector.dir, vector.bps), vector.roundTripCostUsd);
      close(arbLossUsd(p, vector.dir, vector.bps), vector.arbLossUsd);
    });
  }
});

describe("swapExactIn hand vectors", () => {
  it("S1 input-side buy", () => {
    const result = swapExactIn(
      pool("1e6", "1000", "1", "input", 30, 0),
      "up",
      new D("100"),
    );

    close(result.amountOut, "90661.0893880149");
    close(result.feePaid, "0.3");
    expect(result.feeToken).toBe("quote");
    close(result.baseReserveAfter, "909338.910611985");
    close(result.quoteReserveAfter, "1100");
  });

  it("S2 quote-side sell", () => {
    const result = swapExactIn(
      pool("1e6", "1000", "1", "quote", 20, 5),
      "down",
      new D("50000"),
    );

    close(result.amountOut, "47.5");
    close(result.feePaid, "0.119047619047619");
    expect(result.feeToken).toBe("quote");
    close(result.baseReserveAfter, "1050000");
    close(result.quoteReserveAfter, "952.47619047619");
  });
});

describe("validation and exactness", () => {
  it("rejects invalid move bps", () => {
    const p = pool("1e6", "1000", "1", "input", 0, 0);
    expect(() => pushCost(p, "up", 0)).toThrow(RangeError);
    expect(() => pushCost(p, "down", 10000)).toThrow(RangeError);
    expect(() => pushCost(p, "up", 100001)).toThrow(RangeError);
    expect(() => pushCost(p, "up", 2.5)).toThrow(RangeError);
  });

  it("rejects non-positive reserves and negative amountIn", () => {
    const emptyQuote = pool("1e6", "0", "1", "input", 0, 0);
    expect(() => pushCost(emptyQuote, "up", 1000)).toThrow(RangeError);
    expect(() =>
      swapExactIn(pool("1e6", "1000", "1", "input", 0, 0), "up", new D("-1")),
    ).toThrow(RangeError);
  });

  it("propagates unverified fee exactness", () => {
    const p = pool("1e6", "1000", "1", "quote", 20, 5, "unverified");
    expect(pushCost(p, "up", 1000).exactness).toBe("unverified");
  });

  it("orders exactness labels", () => {
    expect(worstExactness("exact", "approx")).toBe("approx");
    expect(worstExactness("approx", "unverified", "assumed")).toBe("unverified");
    expect(worstExactness()).toBe("exact");
  });
});
