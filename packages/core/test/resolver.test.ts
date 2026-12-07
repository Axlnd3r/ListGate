import { describe, expect, it } from "vitest";
import { D, resolveFromCandles } from "../src/index";

const END = 1_000_000;

describe("resolveFromCandles", () => {
  it("uses only completed candles and takes the median of 30 samples 15 s apart", () => {
    // One candle per 15 s from END-600 to END, closes rising 1, 2, 3, ...
    const candles = Array.from({ length: 41 }, (_, i) => ({ t: END - 600 + i * 15, c: i + 1 }));
    const r = resolveFromCandles(candles, END, new D(30));
    expect(r.samples).toHaveLength(30);
    expect(r.samples[0]!.at).toBe(END - 29 * 15);
    expect(r.samples[29]!.at).toBe(END);
    // At END the last completed candle opened at END-15 (index 39, close 40); never the one opening at END.
    expect(r.samples[29]!.price.toFixed()).toBe("40");
    expect(r.samples[29]!.candleT).toBe(END - 15);
    // Samples are closes 11..40 → median (25 + 26) / 2 = 25.5 ≤ 30 → NO.
    expect(r.median.toFixed()).toBe("25.5");
    expect(r.outcome).toBe("no");
  });

  it("carries the last trade through gaps (no candle = no trade = price unchanged)", () => {
    const candles = [
      { t: END - 3000, c: 2 },
      { t: END - 100, c: 5 },
    ];
    const r = resolveFromCandles(candles, END, new D(3));
    // Samples from END-435 to END-120 see only the old candle (2); from END-105 on, the new one is still open until END-85.
    const fives = r.samples.filter((s) => s.price.eq(5)).length;
    expect(fives).toBe(6); // sample times END-75 … END
    expect(r.median.toFixed()).toBe("2");
    expect(r.outcome).toBe("no");
  });

  it("YES needs the median strictly above the strike: an attacker must hold 16 of 30 samples", () => {
    const base = Array.from({ length: 60 }, (_, i) => ({ t: END - 900 + i * 15, c: 1 }));
    // Push the last 15 samples to 2: median = (1 + 2) / 2 = 1.5 → not above 2 → NO.
    const fifteen = base.map((c) => (c.t >= END - 15 * 15 ? { ...c, c: 2 } : c));
    expect(resolveFromCandles(fifteen, END, new D("1.9")).outcome).toBe("no");
    // 16 samples at 2: both middles are 2 → YES.
    const sixteen = base.map((c) => (c.t >= END - 16 * 15 ? { ...c, c: 2 } : c));
    expect(resolveFromCandles(sixteen, END, new D("1.9")).outcome).toBe("yes");
  });

  it("refuses when there is no completed candle before the first sample", () => {
    expect(() => resolveFromCandles([{ t: END, c: 1 }], END, new D(1))).toThrow(RangeError);
  });
});
