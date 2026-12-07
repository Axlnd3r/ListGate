import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PublicKey, type Connection } from "@solana/web3.js";
import { D } from "@tenmon/core";
import { describe, expect, it } from "vitest";
import { fetchManyPumpSwapAccounts, parsePumpSwapPool } from "../src/pumpswap/index";

const here = dirname(fileURLToPath(import.meta.url));
const POOLS = ["GseMAnNDvntR5uFePZ51yZBXzNSn7GdFPkfHwfr6d77J", "DTP27hzwHy4HiDCqNAkTsCa1dpR4Gr7Zz6ymP29J87Y8"];
const fx = POOLS.map(
  (a) => JSON.parse(readFileSync(join(here, "..", "fixtures", "pumpswap", `${a}.json`), "utf8")) as {
    slot: number; accounts: Record<string, { pubkey: string; owner: string; data: string }>;
  },
);
const byKey = new Map(fx.flatMap((f) => Object.values(f.accounts).map((a) => [a.pubkey, a] as const)));
const info = (k: PublicKey) => {
  const a = byKey.get(k.toBase58());
  return a ? { owner: new PublicKey(a.owner), data: Buffer.from(a.data, "base64"), lamports: 1, executable: false } : null;
};
let multiCalls = 0;
const conn = {
  async getMultipleAccountsInfo(keys: PublicKey[]) {
    return keys.map(info);
  },
  async getMultipleAccountsInfoAndContext(keys: PublicKey[]) {
    multiCalls++;
    expect(keys.length).toBeLessThanOrEqual(100);
    return { context: { slot: fx[0]!.slot }, value: keys.map(info) };
  },
} as unknown as Connection;
const usd = { value: new D("140"), source: "coingecko" as const, at: "t", exactness: "approx" as const };

describe("fetchManyPumpSwapAccounts", () => {
  it("reads several pools with one slot per group and parses the same as the single reader", async () => {
    const m = await fetchManyPumpSwapAccounts(conn, [...POOLS, "11111111111111111111111111111111", "not-an-address"]);
    expect([...m.keys()].sort()).toEqual([...POOLS].sort());
    expect(multiCalls).toBe(1);
    const canon = parsePumpSwapPool(POOLS[0]!, m.get(POOLS[0]!)!, usd);
    expect(canon.baseReserve.value.toFixed()).toBe("675224307.16269");
    expect(canon.quoteReserve.value.toFixed()).toBe("122.668423402");
    expect(canon.fee.value).toEqual({ side: "quote", lpBps: 2, otherBps: 123 });
    const flat = parsePumpSwapPool(POOLS[1]!, m.get(POOLS[1]!)!, usd);
    expect(flat.fee.value).toEqual({ side: "quote", lpBps: 25, otherBps: 5 });
  });
});
