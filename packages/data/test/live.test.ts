// Live smoke test: skipped unless TENMON_LIVE=1. Reads MAINNET_RPC_URL, COINGECKO_API_KEY and
// COINGECKO_BASE_URL from process.env only. Read-only.
import { Connection } from "@solana/web3.js";
import {
  DEFAULT_ARB_CLOSE_SEC, DEFAULT_BUNDLE_TIP_USD, DEFAULT_SAFETY_FACTOR, DEFAULT_TARGETS_BPS, D, keeperMedian, runGate,
} from "@tenmon/core";
import { describe, expect, it } from "vitest";
import { createCoinGeckoClient } from "../src/coingecko/index";
import { readPumpSwapPool } from "../src/pumpswap/index";

const live = process.env.TENMON_LIVE === "1";
describe.skipIf(!live)("live: PumpSwap + CoinGecko + gate", () => {
  it("reads a real pool and returns a verdict", async () => {
    const cg = createCoinGeckoClient({ apiKey: process.env.COINGECKO_API_KEY!, baseUrl: process.env.COINGECKO_BASE_URL! });
    const conn = new Connection(process.env.MAINNET_RPC_URL!, "confirmed");
    const address = process.env.TENMON_POOL ?? "GseMAnNDvntR5uFePZ51yZBXzNSn7GdFPkfHwfr6d77J";
    const pool = await readPumpSwapPool(conn, address, (m) => cg.tokenPriceUsd(m));
    const r = runGate({
      pool, profile: keeperMedian(),
      stake: { kind: "perps", positionLimitUsd: { value: new D(1000), source: "manual", at: new Date().toISOString(), exactness: "exact" } },
      targetsBps: [...DEFAULT_TARGETS_BPS], arbCloseSec: DEFAULT_ARB_CLOSE_SEC, bundleTipUsd: DEFAULT_BUNDLE_TIP_USD, safetyFactor: DEFAULT_SAFETY_FACTOR,
    });
    const cgPool = await cg.pool(address);
    const rpcPrice = pool.quoteReserve.value.div(pool.baseReserve.value).times(pool.quoteUsd.value);
    process.env.TENMON_LIVE_OUT && (await import("node:fs")).writeFileSync(process.env.TENMON_LIVE_OUT, JSON.stringify({
      slot: pool.slot, base: pool.baseReserve.value.toFixed(), quote: pool.quoteReserve.value.toFixed(), quoteUsd: pool.quoteUsd.value.toFixed(6),
      fee: pool.fee.value, rpcPriceUsd: rpcPrice.toSignificantDigits(8).toFixed(), cgPriceUsd: cgPool.priceUsd.value.toFixed(),
      perTarget: r.perTarget.map((p) => ({ bps: p.range.targetMoveBps, headline: p.range.headline.scenario, dir: p.range.headline.direction, costUsd: p.range.headline.costUsd!.toFixed(2), verdict: p.verdict.verdict, ratio: p.verdict.ratio?.toFixed(3) })),
      overall: r.overall.verdict, maxSafeUsd: r.overall.maxSafeUsd.toFixed(2), exactness: r.exactness, hash: r.assumptionsHash,
    }, null, 1));
    expect(r.assumptionsHash).toMatch(/^[0-9a-f]{64}$/);
  }, 30_000);
});
