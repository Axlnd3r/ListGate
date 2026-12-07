import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { D, pushCost, type Sourced } from "@tenmon/core";
import { describe, expect, it } from "vitest";
import {
  NotPumpSwapPoolError,
  TOKEN_2022_PROGRAM_ID,
  parsePumpSwapPool,
  parsePumpSwapPoolDetailed,
  type PumpSwapAccounts,
} from "../src/pumpswap/index.js";

const here = dirname(fileURLToPath(import.meta.url));
const CANONICAL = "GseMAnNDvntR5uFePZ51yZBXzNSn7GdFPkfHwfr6d77J";
const PERMISSIONLESS = "DTP27hzwHy4HiDCqNAkTsCa1dpR4Gr7Zz6ymP29J87Y8";

interface Fixture {
  address: string;
  slot: number;
  at: string;
  accounts: Record<string, { owner: string; data: string } | null>;
}

function load(address: string): PumpSwapAccounts {
  const fx = JSON.parse(readFileSync(join(here, "..", "fixtures", "pumpswap", `${address}.json`), "utf8")) as Fixture;
  const acc = (n: string) => {
    const a = fx.accounts[n]!;
    return { owner: a.owner, data: Buffer.from(a.data, "base64") };
  };
  return {
    pool: acc("pool"),
    baseVault: acc("baseVault"),
    quoteVault: acc("quoteVault"),
    baseMint: acc("baseMint"),
    quoteMint: acc("quoteMint"),
    globalConfig: acc("globalConfig"),
    feeConfig: fx.accounts.feeConfig ? acc("feeConfig") : null,
    slot: fx.slot,
    at: fx.at,
  };
}

const usd: Sourced<InstanceType<typeof D>> = { value: new D("140"), source: "coingecko", at: "t", exactness: "approx" };

describe("PumpSwap reader (fixtures recorded at slot 478403810)", () => {
  it("canonical pool: reserves = vault (+ signed virtual quote), SOL tier fee", () => {
    const { pool, details } = parsePumpSwapPoolDetailed(CANONICAL, load(CANONICAL), usd);
    // Recorder printout: baseRaw 675224307162690 (6 dp), quote vault 122669378965 + virtual −955563 (9 dp).
    expect(pool.baseReserve.value.toFixed()).toBe("675224307.16269");
    expect(pool.quoteReserve.value.toFixed()).toBe("122.668423402");
    expect(details.raw.virtualQuoteReserves).toBe("-955563");
    expect(details.feeSelection.canonical).toBe(true);
    expect(details.feeSelection.branch).toBe("tier-sol");
    // Market cap ≈ 181 SOL < 420 SOL → first tier (2, 93, 30) per V-01 §3.6.
    expect(pool.fee.value).toEqual({ side: "quote", lpBps: 2, otherBps: 123 });
    expect(pool.fee.exactness).toBe("exact");
    expect(pool.dex).toBe("pumpswap");
    expect(pool.slot).toBe(478403810);
    expect(pool.baseReserve.source).toBe("rpc");
  });

  it("permissionless pool: flat fees, default coin_creator → creator 0", () => {
    const { pool, details } = parsePumpSwapPoolDetailed(PERMISSIONLESS, load(PERMISSIONLESS), usd);
    expect(details.feeSelection.canonical).toBe(false);
    expect(details.feeSelection.branch).toBe("flat");
    expect(pool.fee.value).toEqual({ side: "quote", lpBps: 25, otherBps: 5 });
    expect(pool.baseReserve.value.toFixed()).toBe("1712296.689871823");
    expect(pool.quoteReserve.value.toFixed()).toBe("78784.970525");
  });

  it("a more negative virtual_quote_reserves lowers the quote reserve", () => {
    const acc = load(CANONICAL);
    const data = Buffer.from(acc.pool.data);
    data.writeBigUInt64LE(BigInt.asUintN(64, -1_000_955_563n), 245);
    data.writeBigInt64LE(-1n, 253);
    const pool = parsePumpSwapPool(CANONICAL, { ...acc, pool: { ...acc.pool, data } }, usd);
    expect(pool.quoteReserve.value.toFixed()).toBe("121.668423402");
  });

  it("Token-2022 mint makes the fee unverified, reserves stay exact", () => {
    const acc = load(CANONICAL);
    const pool = parsePumpSwapPool(CANONICAL, { ...acc, baseMint: { ...acc.baseMint, owner: TOKEN_2022_PROGRAM_ID } }, usd);
    expect(pool.fee.exactness).toBe("unverified");
    expect(pool.fee.note).toContain("Token-2022");
    expect(pool.baseReserve.exactness).toBe("exact");
  });

  it("missing FeeConfig → GlobalConfig fallback, unverified", () => {
    const pool = parsePumpSwapPool(CANONICAL, { ...load(CANONICAL), feeConfig: null }, usd);
    expect(pool.fee.exactness).toBe("unverified");
    expect(pool.fee.value).toEqual({ side: "quote", lpBps: 20, otherBps: 10 });
  });

  it("an owner other than PumpSwap throws NotPumpSwapPoolError (Review Focus 1)", () => {
    const acc = load(CANONICAL);
    expect(() =>
      parsePumpSwapPool(CANONICAL, { ...acc, pool: { ...acc.pool, owner: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA" } }, usd),
    ).toThrow(NotPumpSwapPoolError);
  });

  it("pushCost runs on the parsed pool", () => {
    const pool = parsePumpSwapPool(CANONICAL, load(CANONICAL), usd);
    const c = pushCost(pool, "up", 1000);
    expect(c.capitalUsd.gt(0)).toBe(true);
    expect(c.exactness).toBe("approx"); // the CoinGecko quote price is approx
  });
});
