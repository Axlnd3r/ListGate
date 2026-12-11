import { expect, it, vi } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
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
  const r = measurePool([trade(0, "100"), trade(1, "110"), trade(2, "121"), trade(17, "115.5")], 500);
  expect(r.delays).toEqual([null, 15]);
  expect(summarize(r.delays)).toMatchObject({ median: 15, within7: 0, within15: 50, censored: 50 });
});

it("orders by time and block and reverses provider order for a tie within one block", () => {
  const r = measurePool([trade(1, "97", 2), trade(1, "94", 2), trade(1, "100", 1)], 500);
  expect(r.delays).toEqual([0]);
  expect(r.activity).toBeNull();
});

it("does not infer a return when the price overshoots the half-move band", () => {
  expect(measurePool([trade(0, "100"), trade(1, "110"), trade(2, "90")], 500).delays).toEqual([null, null]);
  expect(summarize([]).within15).toBeNull();
});

it("reports no lock for an empty registry", async () => {
  mocks.signatures.mockResolvedValueOnce([]);
  expect(await latestMeasurement()).toBeNull();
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
  mocks.evidence.mockResolvedValue({ ...evidence, canonical: "{}" });
  await expect(latestMeasurement()).rejects.toThrow("does not match");
  mocks.chain.mockResolvedValue({ signer: "other", memo, failed: false });
  expect(await latestMeasurement()).toBeNull();
});

const dir = new URL("../../../packages/data/fixtures/coingecko/", import.meta.url);
const fixtures = existsSync(dir) ? readdirSync(dir).filter(n => /^trades-.*\.json$/.test(n)) : [];
it.skipIf(!fixtures.length)("measures the recorded CoinGecko responses", async () => {
  for (const name of fixtures) {
    const raw = readFileSync(new URL(name, dir), "utf8");
    const client = createCoinGeckoClient({ apiKey: "", baseUrl: "https://example.test",
      fetch: async () => new Response(raw) });
    const response = await client.poolTrades("recorded");
    expect(measurePool(response.value, 500).trades).toBe(JSON.parse(raw).data.length);
  }
});
