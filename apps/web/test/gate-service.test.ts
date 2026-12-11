import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PublicKey, type Connection } from "@solana/web3.js";
import { D, canonicalJson, parseGateInput, runGate, sha256Hex, verdictMemo, verifyVerdict } from "@tenmon/core";
import { CoinGeckoError, type CoinGeckoClient } from "@tenmon/data/coingecko";
import { describe, expect, it } from "vitest";
import { BadParamsError, GateSourceError, buildGateReport, parseParams } from "../lib/gate-service";
import { toJson } from "../lib/serialize";

const here = dirname(fileURLToPath(import.meta.url));
const POOL = "GseMAnNDvntR5uFePZ51yZBXzNSn7GdFPkfHwfr6d77J";
const fx = JSON.parse(
  readFileSync(join(here, "..", "..", "..", "packages", "data", "fixtures", "pumpswap", `${POOL}.json`), "utf8"),
) as { slot: number; accounts: Record<string, { pubkey: string; owner: string; data: string }> };

function info(a: { owner: string; data: string }) {
  return { owner: new PublicKey(a.owner), data: Buffer.from(a.data, "base64"), lamports: 1, executable: false };
}

function fakeConn(fail = false): Connection {
  const byKey = new Map(Object.values(fx.accounts).map((a) => [a.pubkey, a]));
  return {
    async getAccountInfo(k: PublicKey) {
      if (fail) throw new Error("fetch failed https://x/?api-key=SECRET");
      return info(byKey.get(k.toBase58())!);
    },
    async getMultipleAccountsInfoAndContext(keys: PublicKey[]) {
      return { context: { slot: fx.slot }, value: keys.map((k) => info(byKey.get(k.toBase58())!)) };
    },
  } as unknown as Connection;
}

const at = "2026-12-07T00:00:00.000Z";
function fakeCg(opts: { priceFails?: boolean; cgPrice?: string } = {}): CoinGeckoClient {
  return {
    async tokenPools() {
      return [];
    },
    async megafilter() {
      return [];
    },
    async tokenInfo(): Promise<never> {
      throw new Error("not used");
    },
    async tokensMulti() {
      return [];
    },
    async searchTokens(): Promise<never> {
      throw new Error("not used");
    },
    async ohlcv() {
      return { candles: [], source: "coingecko" as const, at, endpoint: "/onchain/ohlcv", exactness: "approx" as const };
    },
    async dexPools() {
      return [];
    },
    async tokenPriceUsd() {
      if (opts.priceFails) throw new CoinGeckoError(429, "/onchain/simple", "CoinGecko returned HTTP 429");
      return { value: new D("61.213483656"), source: "coingecko", at, exactness: "approx" };
    },
    async pool() {
      const s = (v: string) => ({ value: new D(v), source: "coingecko" as const, at, exactness: "approx" as const });
      return {
        address: POOL, dex: "pumpswap", dexId: "pumpswap", name: "Figure / SOL",
        baseMint: "7LSsEoJGhLeZzGvDofTdNg7M3JttxQqGWNLo6vWMpump", quoteMint: "So11111111111111111111111111111111111111112",
        reserveUsd: s("17000"), volume24hUsd: s("0"), priceUsd: s(opts.cgPrice ?? "0.0000110237"), quotePriceUsd: s("61.2"), endpoint: "/onchain/pool",
      };
    },
  };
}

const params = (s: string) => parseParams(new URLSearchParams(s));

describe("gate service", () => {
  it("builds a report from the fixture pool with a 64-hex hash that matches the canonical inputs", async () => {
    const r = await buildGateReport(params(`pool=${POOL}`), { cg: fakeCg(), conn: fakeConn(), now: () => new Date(at) });
    expect(r.report.assumptionsHash).toMatch(/^[0-9a-f]{64}$/);
    expect(sha256Hex(r.canonicalInput)).toBe(r.report.assumptionsHash);
    expect(r.report.perTarget).toHaveLength(3);
    expect(r.crossCheck).not.toBeNull();
  });

  it("cross-check deviation in bps (shown only)", async () => {
    const r = await buildGateReport(params(`pool=${POOL}`), { cg: fakeCg(), conn: fakeConn(), now: () => new Date(at) });
    const spot = r.crossCheck!.rpcPriceUsd.value;
    const r2 = await buildGateReport(params(`pool=${POOL}`), {
      cg: fakeCg({ cgPrice: spot.div("1.1").toFixed() }), conn: fakeConn(), now: () => new Date(at),
    });
    expect(r2.crossCheck!.deviationBps).toBe(1000);
    expect(r2.report.overall.verdict).toBe(r.report.overall.verdict);
  });

  it("toJson keeps source, at and exactness on Sourced values", async () => {
    const r = await buildGateReport(params(`pool=${POOL}`), { cg: fakeCg(), conn: fakeConn(), now: () => new Date(at) });
    const j = toJson(r.report) as { input: { pool: { baseReserve: Record<string, unknown> } } };
    expect(j.input.pool.baseReserve).toMatchObject({ source: "rpc", exactness: "exact", slot: fx.slot });
    expect(typeof j.input.pool.baseReserve.value).toBe("string");
  });

  it("CoinGecko 429 → GateSourceError(coingecko), no report (Review Focus 2)", async () => {
    await expect(
      buildGateReport(params(`pool=${POOL}`), { cg: fakeCg({ priceFails: true }), conn: fakeConn(), now: () => new Date(at) }),
    ).rejects.toMatchObject({ source: "coingecko" });
  });

  it("RPC failure → GateSourceError(rpc) without leaking the key", async () => {
    const err = await buildGateReport(params(`pool=${POOL}`), { cg: fakeCg(), conn: fakeConn(true), now: () => new Date(at) }).catch((e) => e);
    expect(err).toBeInstanceOf(GateSourceError);
    expect(err.source).toBe("rpc");
    expect(err.message).not.toContain("SECRET");
  });

  it("bad params", () => {
    expect(() => params(`pool=${POOL}&profile=FOO`)).toThrow(BadParamsError);
    expect(() => params(`pool=abc`)).toThrow(BadParamsError);
    expect(() => params(`pool=${POOL}&size=-5`)).toThrow(BadParamsError);
  });
});

describe("re-run from the canonical input (mainnet fixture, slot 478403810)", () => {
  it.each([
    ["keeper median, perps $1,000", `pool=${POOL}`],
    ["spot at read, perps $5,000", `pool=${POOL}&profile=SPOT_AT_READ&size=5000`],
    ["resolver median, pm vault 40", `pool=${POOL}&profile=RESOLVER_MEDIAN&stake=pm&vault=40&strike=0.000012`],
  ])("%s: parse(canonical) re-encodes identically and gives the same report and memo", async (_n, q) => {
    const r = await buildGateReport(params(q), { cg: fakeCg(), conn: fakeConn(), now: () => new Date(at) });
    const parsed = parseGateInput(r.canonicalInput);
    expect(canonicalJson(parsed)).toBe(r.canonicalInput);
    const again = runGate(parsed);
    expect(canonicalJson({ ...again, input: null })).toBe(canonicalJson({ ...r.report, input: null }));
    const memo = verdictMemo(r.report);
    expect(verdictMemo(again)).toBe(memo);
    const v = verifyVerdict({ memoText: memo, canonical: r.canonicalInput });
    expect(v.hashOk).toBe(true);
    expect(v.mismatches).toEqual([]);
  });
});
