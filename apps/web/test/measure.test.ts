import { expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { createCoinGeckoClient } from "@tenmon/data/coingecko";
import { PublicKey } from "@solana/web3.js";
import { LISTGATE_PUBLISHER } from "@tenmon/verify/report";
import type { EvidenceFile } from "@tenmon/verify/report";
import { latestMeasurement, lockDataset } from "../lib/measure-service";
import type { Dataset } from "../lib/measure-core";

const mocks = vi.hoisted(() => ({ signatures: vi.fn(), chain: vi.fn(), evidence: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@solana/web3.js", async importActual => ({
  ...await importActual<typeof import("@solana/web3.js")>(),
  Connection: class {
    getSignaturesForAddress = mocks.signatures;
    async getGenesisHash() { return "EtWTRABZaYq6iMfeYKouRu166VU2xqa1"; }
  },
}));
vi.mock("@tenmon/verify/net", async importActual => ({
  ...await importActual<typeof import("@tenmon/verify/net")>(),
  fetchChainMemo: mocks.chain, fetchEvidence: mocks.evidence,
}));
import type { CgTrade } from "@tenmon/data/coingecko";
import { measurePool, summarize } from "../lib/measure-core";

function trade(sec: number, price: string, block = sec): CgTrade {
  return { block_timestamp: new Date(sec * 1000).toISOString(), block_number: block, kind: "buy", price_to_in_usd: price };
}

it("counts a threshold push and a return exactly seven seconds later", () => {
  const r = measurePool([trade(0, "1"), trade(1, "1.05"), trade(8, "1.025")], 500);
  expect(r.delays).toEqual([7]);
  expect(summarize(r.delays)).toMatchObject({ median: 7, within7: 100, within15: 100, censored: 0 });
});

it("tracks consecutive pushes independently and includes censored pushes in the denominator", () => {
  const r = measurePool([trade(0, "100"), trade(1, "110"), trade(2, "121"), trade(17, "115.5")], 500, 0);
  expect(r.delays).toEqual([null, 15]);
  expect(summarize(r.delays)).toMatchObject({ median: 15, within7: 0, within15: 50, censored: 50 });
});

it("orders by time and block and reverses provider order for a tie within one block", () => {
  const r = measurePool([trade(1, "97", 2), trade(1, "94", 2), trade(1, "100", 1)], 500);
  expect(r.delays).toEqual([0]);
  expect(r.activity).toBeNull();
});

it.each(["100", "90"])("counts a return to %s once, including an overshoot", price => {
  expect(measurePool([trade(0, "100"), trade(1, "110"), trade(2, price)], 500).delays).toEqual([1]);
});

it("recognizes a downward push that returns above the midpoint", () => {
  expect(measurePool([trade(0, "100"), trade(1, "90"), trade(2, "120")], 500).delays).toEqual([1]);
});

it("excludes only unresolved pushes with strictly less than the required follow-up", () => {
  const trades = [trade(0, "100"), trade(1, "110"), trade(2, "121"), trade(61, "121")];
  const r = summarize(measurePool(trades, 500, 60).delays);
  expect(r).toEqual({ pushes: 2, tooLate: 1, median: null, within7: 0, within15: 0, censored: 100 });
  const lateOnly = summarize(measurePool(trades, 500, 61).delays);
  expect(lateOnly).toEqual({ pushes: 2, tooLate: 2, median: null, within7: null, within15: null, censored: null });
});

it("publishes before storage and recomputes from signed evidence, refusing tampering", async () => {
  const data: Dataset = { version: 1, params: { pushBps: 500, minLiquidityUsd: 3000, activeTrades15m: 60 },
    boardAt: new Date(0).toISOString(), pools: [{ address: "P", readAt: new Date(0).toISOString(),
      trades: [trade(0, "1"), trade(1, "1.05"), trade(8, "1.025")] }] };
  let memo = "";
  let evidence: Pick<EvidenceFile, "canonical" | "kind"> | undefined;
  const result = await lockDataset(data, async text => {
    memo = text;
    return { signature: "sig", publisher: LISTGATE_PUBLISHER };
  }, async e => {
    expect(e.memo).toBe(memo);
    expect(e.signature).toBe("sig");
    evidence = e;
    return { persisted: true };
  });
  expect(result.persisted).toBe(true);
  mocks.signatures.mockResolvedValue([{ signature: "sig", memo }]);
  mocks.chain.mockResolvedValue({ signer: LISTGATE_PUBLISHER, memo, failed: false });
  mocks.evidence.mockResolvedValue(evidence);
  const locked = await latestMeasurement();
  expect(mocks.signatures).toHaveBeenCalledWith(new PublicKey(LISTGATE_PUBLISHER), { before: undefined, limit: 1000 });
  expect(locked?.report.groups[0]).toMatchObject({ median: 7, pools: 1, trades: 3 });
  const now = Date.now();
  const clock = vi.spyOn(Date, "now");
  try {
    mocks.evidence.mockClear().mockResolvedValue({ ...evidence, canonical: "{}" });
    clock.mockReturnValue(now + 59_000);
    expect(await latestMeasurement()).toEqual(locked);
    expect(mocks.evidence).not.toHaveBeenCalled();
    clock.mockReturnValue(now + 60_000);
    await expect(latestMeasurement()).rejects.toThrow("does not match");
    mocks.evidence.mockResolvedValue(evidence);
    expect(await latestMeasurement()).toEqual(locked);
    clock.mockReturnValue(now + 121_000);
    mocks.chain.mockResolvedValue({ signer: "other", memo, failed: false });
    expect(await latestMeasurement()).toBeNull();
  } finally {
    clock.mockRestore();
  }
});

const directory = new URL("../../../packages/data/fixtures/coingecko/", import.meta.url);
it.each([
  { address: "G75HQVadSMME1SRTTfifdRsP5Nveah2njsyS9nyf1aPy", count: 300,
    expected: { pushes: 16, median: 0, within7: 43.75, within15: 56.25, censored: 31.25, tooLate: 0 } },
  { address: "6mGYZYGGB5M12ve3pPzmGh4Tyhmugd4rqWqu7zSeJe4h", count: 14,
    expected: { pushes: 2, median: null, within7: 0, within15: 0, censored: 100, tooLate: 0 } },
])("recomputes recorded trades for $address at both follow-up cutoffs", async ({ address, count, expected }) => {
  const raw = readFileSync(new URL(`trades-${address}.json`, directory), "utf8");
  const client = createCoinGeckoClient({ apiKey: "", baseUrl: "https://example.test",
    fetch: async () => new Response(raw) });
  const { value } = await client.poolTrades(address);
  expect(value).toHaveLength(count);
  for (const tail of [0, 60]) {
    expect(summarize(measurePool(value, 500, tail).delays)).toEqual(expected);
  }
});
