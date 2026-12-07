import { describe, expect, it } from "vitest";

describe("@tenmon/core smoke", () => {
  it("passes basic arithmetic", () => {
    expect(1 + 1).toBe(2);
  });
});
