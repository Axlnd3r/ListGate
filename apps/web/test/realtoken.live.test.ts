// Live check of the real-token service against CoinGecko. Skipped unless LISTGATE_LIVE=1
// (needs COINGECKO_API_KEY and COINGECKO_BASE_URL). Prints one line per token for the review.
import { createCoinGeckoClient } from "@tenmon/data/coingecko";
import { describe, expect, it } from "vitest";
import { buildRealTokenReport } from "../lib/realtoken-service";

const live = process.env.LISTGATE_LIVE === "1";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const NVDAX = "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh";

describe.skipIf(!live)("real-token check, live CoinGecko", () => {
  const cg = createCoinGeckoClient({ apiKey: process.env.COINGECKO_API_KEY ?? "", baseUrl: process.env.COINGECKO_BASE_URL ?? "" });
  const d = { cg, now: () => new Date() };
  const line = (r: Awaited<ReturnType<typeof buildRealTokenReport>>) =>
    `${r.report.symbol} ${r.report.mint.slice(0, 8)} → ${r.report.identity} / ${r.report.headline}: ${r.report.summary} | ${r.report.rows
      .map((x) => `${x.id}=${x.status}`)
      .join(" ")}${r.errors.length ? ` | errors: ${r.errors.join("; ")}` : ""}`;

  it("BONK is LISTED, NVDAx is LISTED and issuer-backed, unlisted BONK copies are TICKER_TAKEN", async () => {
    const bonk = await buildRealTokenReport(BONK, d);
    console.log(line(bonk));
    expect(bonk.report.identity).toBe("LISTED");

    const nvdax = await buildRealTokenReport(NVDAX, d);
    console.log(line(nvdax));
    expect(nvdax.report.identity).toBe("LISTED");
    expect(nvdax.report.issuerBacked).toBe(true);

    const s = await cg.searchTokens("BONK", 1);
    const copies = s.tokens.filter((t) => t.symbol.toLowerCase() === "bonk" && !t.coingeckoCoinId).slice(0, 2);
    expect(copies.length).toBeGreaterThan(0);
    for (const c of copies) {
      const r = await buildRealTokenReport(c.mint, d);
      console.log(line(r));
      expect(r.report.identity).toBe("TICKER_TAKEN");
      expect(r.report.realOne?.mint).toBe(BONK);
    }
  }, 60_000);

  it("new PumpSwap coins: prints the identity of five", async () => {
    const pools = await cg.dexPools("pumpswap", 1);
    for (const p of pools.slice(0, 5)) {
      const r = await buildRealTokenReport(p.baseMint, d);
      console.log(line(r));
      expect(["LISTED", "TICKER_TAKEN", "LOOKALIKE", "UNLISTED"]).toContain(r.report.identity);
    }
  }, 90_000);
});
