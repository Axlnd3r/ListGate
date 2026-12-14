import { describe, expect, it } from "vitest";
import { D, canonicalJson, flipPoints, parseGateInput, passingCents, verdictMemo, verifyVerdict } from "@tenmon/core";
import record from "../lib/fixtures/figure-verdict.json";
import { flipParts } from "../lib/flips";
import { limitUsd } from "../lib/fmt";
import { simulate, verifiedFigure, publishQuery } from "../lib/simulation";

const input = parseGateInput(record.canonical);
const scenario = (size: string, drop = 0) => simulate(input, size, drop, "KEEPER_MEDIAN")!;

describe("Figure / SOL, archived 11 Dec 2026 at slot 480028573", () => {
  it("only replays the pinned evidence and rejects altered copies", () => {
    expect(verifiedFigure(record)).toBe(true);
    expect(verifiedFigure({ ...record, canonical: record.canonical + " " })).toBe(false);
    expect(verifiedFigure({ ...record, memo: record.memo.replace("WARN", "PASS") })).toBe(false);
    expect(verifiedFigure({ ...record, signature: "" })).toBe(false);
  });

  it("retains the v1 estimate, while the new limit actually passes to the cent", () => {
    const r = scenario("1000");
    expect(canonicalJson(r.input)).toBe(record.canonical);
    expect(verifyVerdict({ memoText: record.memo, canonical: record.canonical }).mismatches).toEqual([]);
    expect(record.memo).toContain("max_safe_usd=603.73");
    const memo = verdictMemo(r);
    expect(memo).toContain("max_safe_usd=603.72");
    expect(verifyVerdict({ memoText: memo, canonical: record.canonical }).mismatches).toEqual([]);
    expect(verifyVerdict({ memoText: record.memo.replace("tenmon:v1", "tenmon:v2"), canonical: record.canonical }).mismatches).toContain("max_safe_usd");
    expect(limitUsd(r.overall.maxSafeUsd)).toBe("$603.72");
    expect(flipParts(flipPoints(r.input, r))).toContain("PASS at or below $603.72");
    expect(limitUsd(new D("11020.9999"))).toBe("$11,020.99");
  });

  it.each([["600","PASS"], ["603.72","PASS"], ["603.73","WARN"], ["1000","WARN"], ["2000","FAIL"]])("recomputes %s → %s", (size, expected) => {
    expect(scenario(size).overall.verdict).toBe(expected);
  });

  it("scales both reserves at constant spot without changing the original input", () => {
    const r = scenario("1000", 50);
    expect(r.overall.verdict).toBe("FAIL");
    const p = r.input.pool;
    expect(p.baseReserve.value.times(2).eq(input.pool.baseReserve.value)).toBe(true);
    expect(p.quoteReserve.value.times(2).eq(input.pool.quoteReserve.value)).toBe(true);
    expect(scenario(passingCents(r.overall.maxSafeUsd).toFixed(), 50).overall.verdict).toBe("PASS");
    expect(canonicalJson(input)).toBe(record.canonical);
  });

  it("sends the selected size and profile for a fresh read and never publishes simulated depth or a replay", () => {
    const r = simulate(input, "12.34", 0, "RESOLVER_MEDIAN")!;
    const q = new URLSearchParams(publishQuery(r.input, false) ?? "");
    expect(q.get("size")).toBe("12.34");
    expect(q.get("profile")).toBe("RESOLVER_MEDIAN");
    expect(q.get("pool")).toBe(input.pool.address);
    expect(publishQuery(r.input, true)).toBeNull();
    expect(publishQuery(scenario("500", 1).input, false)).toBeNull();
  });

  it("rejects invalid sizes, sub-cent requests and impossible depth changes", () => {
    for (const size of ["", "-1", "0", "1e5", "0.001", "NaN", "1000000000001"]) expect(scenario(size)).toBeNull();
    for (const drop of [-1, 100, 2.5]) expect(scenario("500", drop)).toBeNull();
  });
});
