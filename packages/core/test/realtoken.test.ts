import { describe, expect, it } from "vitest";
import { D, checkRealToken, foldTicker, isIssuerBacked, plainTicker, type TokenFacts, type TwinFacts } from "../src/index";

// Facts modelled on live CoinGecko answers read on 2026-12-10 (Analyst key): BONK and two unlisted
// "bonkcoin" copies from /onchain/search/pools?query=BONK, NVDAx token info, a new PumpSwap coin.
const NOW = "2026-12-10T03:00:00Z";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const COPY = "DNm9EGAXRHcopyBonkcoin1111111111111111111111";

function token(over: Partial<TokenFacts> = {}): TokenFacts {
  return {
    mint: COPY,
    symbol: "BONK",
    name: "bonkcoin",
    coingeckoCoinId: null,
    totalReserveUsd: new D("0.0000346"),
    firstPoolAt: "2026-11-01T00:00:00Z",
    mintAuthority: "no",
    freezeAuthority: "no",
    isHoneypot: "unknown",
    holdersCount: 1200,
    top10Pct: new D("30"),
    devHoldingPct: null,
    categories: [],
    gtScore: 40,
    ...over,
  };
}
const twin = (over: Partial<TwinFacts>): TwinFacts => ({
  mint: "Twin1111111111111111111111111111111111111111",
  symbol: "X",
  name: "X",
  coingeckoCoinId: null,
  totalReserveUsd: new D(100),
  ...over,
});
const realBonk = twin({ mint: BONK, symbol: "Bonk", name: "Bonk", coingeckoCoinId: "bonk", totalReserveUsd: new D("1311912.84") });
const row = (r: ReturnType<typeof checkRealToken>, id: string) => r.rows.find((x) => x.id === id);

describe("ticker folding", () => {
  it("drops $, case, spaces and punctuation", () => {
    expect(plainTicker(" $Bonk ")).toBe("bonk");
    expect(plainTicker("BONK2.0")).toBe("bonk20");
  });
  it("folds look-alike characters but keeps other digits", () => {
    expect(foldTicker("B0NK")).toBe("bonk");
    expect(foldTicker("ВОNК")).toBe("bonk"); // Cyrillic В, О, К
    expect(foldTicker("BONK2")).not.toBe(foldTicker("BONK"));
  });
});

describe("issuer-backed tokens", () => {
  it("recognises tokenized stocks, RWAs and stablecoins", () => {
    expect(isIssuerBacked(["Tokenized Stocks"])).toBe(true);
    expect(isIssuerBacked(["Real World Assets (RWA)"])).toBe(true);
    expect(isIssuerBacked(["Stablecoins"])).toBe(true);
    expect(isIssuerBacked(["Meme", "Bonk Flippers"])).toBe(false);
  });
});

describe("checkRealToken", () => {
  it("an unlisted copy of a listed ticker is TICKER_TAKEN and STOP, and names the real mint", () => {
    const r = checkRealToken({ token: token(), twins: [realBonk], searchedPools: 40, now: NOW });
    expect(r.identity).toBe("TICKER_TAKEN");
    expect(r.headline).toBe("STOP");
    expect(r.realOne?.mint).toBe(BONK);
    expect(r.summary).toContain(BONK);
    expect(row(r, "ticker")?.status).toBe("fail");
  });

  it("the listed coin itself is LISTED; its unlisted copies are only info", () => {
    const r = checkRealToken({
      token: token({ mint: BONK, symbol: "Bonk", name: "Bonk", coingeckoCoinId: "bonk", totalReserveUsd: new D("1311912.84") }),
      twins: [realBonk, twin({ mint: COPY, symbol: "BONK", name: "bonkcoin", totalReserveUsd: new D("0.0000346") })],
      searchedPools: 40,
      now: NOW,
    });
    expect(r.identity).toBe("LISTED");
    expect(r.headline).toBe("NO RED FLAGS FOUND");
    expect(r.twins.map((t) => t.mint)).toEqual([COPY]); // itself is excluded
    expect(row(r, "ticker")?.status).toBe("info");
    expect(r.realOne).toBeNull();
  });

  it("a look-alike spelling of a listed ticker is caught and labelled", () => {
    const r = checkRealToken({ token: token({ symbol: "B0NK", name: "B0nk" }), twins: [realBonk], searchedPools: 20, now: NOW });
    expect(r.identity).toBe("TICKER_TAKEN");
    expect(r.realOne?.lookAlike).toBe(true);
    expect(row(r, "ticker")?.detail).toContain("same-looking letters");
  });

  it("a listed token with only the same NAME is LOOKALIKE, not TICKER_TAKEN", () => {
    const r = checkRealToken({
      token: token({ symbol: "BONKY", name: "Bonk" }),
      twins: [realBonk],
      searchedPools: 20,
      now: NOW,
    });
    expect(r.identity).toBe("LOOKALIKE");
    expect(r.headline).toBe("CAUTION");
    expect(row(r, "ticker")?.detail).toContain("uses this name");
    expect(row(r, "ticker")?.detail).toContain("It is CoinGecko's \"bonk\"");
  });

  it("a much bigger unlisted twin makes LOOKALIKE (≥ 10× and ≥ $10k)", () => {
    const big = twin({ symbol: "BONK", name: "bonk", totalReserveUsd: new D(50_000) });
    const r = checkRealToken({ token: token({ totalReserveUsd: new D(2_000) }), twins: [big], searchedPools: 20, now: NOW });
    expect(r.identity).toBe("LOOKALIKE");
    expect(r.headline).toBe("CAUTION");
    expect(r.realOne?.reserveRatio?.toFixed(0)).toBe("25");
  });

  it("a twin 9× bigger, or under $10k, is not a LOOKALIKE", () => {
    const nine = twin({ symbol: "BONK", totalReserveUsd: new D(18_000) });
    expect(checkRealToken({ token: token({ totalReserveUsd: new D(2_000) }), twins: [nine], searchedPools: 20, now: NOW }).identity).toBe("UNLISTED");
    const small = twin({ symbol: "BONK", totalReserveUsd: new D(9_999) });
    expect(checkRealToken({ token: token({ totalReserveUsd: new D(1) }), twins: [small], searchedPools: 20, now: NOW }).identity).toBe("UNLISTED");
  });

  it("nothing found: UNLISTED with no red flags, never 'safe'", () => {
    const r = checkRealToken({ token: token({ symbol: "TOPP", name: "TopP" }), twins: [], searchedPools: 3, now: NOW });
    expect(r.identity).toBe("UNLISTED");
    expect(r.headline).toBe("NO RED FLAGS FOUND");
    expect(JSON.stringify(r).toLowerCase()).not.toContain("safe");
  });

  it("a honeypot flag is STOP even for a listed coin", () => {
    const r = checkRealToken({ token: token({ coingeckoCoinId: "x", isHoneypot: "yes" }), twins: [], searchedPools: 0, now: NOW });
    expect(r.headline).toBe("STOP");
    expect(row(r, "honeypot")?.status).toBe("fail");
  });

  it("mint and freeze authority warn on a memecoin but are info on a tokenized stock", () => {
    const meme = checkRealToken({ token: token({ mintAuthority: "yes", freezeAuthority: "yes" }), twins: [], searchedPools: 0, now: NOW });
    expect(row(meme, "mint")?.status).toBe("warn");
    expect(row(meme, "freeze")?.status).toBe("warn");
    expect(meme.headline).toBe("CAUTION");

    const nvdax = checkRealToken({
      token: token({
        symbol: "NVDAx",
        name: "NVIDIA xStock",
        coingeckoCoinId: "nvidia-xstock",
        mintAuthority: "yes",
        freezeAuthority: "yes",
        holdersCount: 236739,
        top10Pct: new D("64.2624"),
        categories: ["Tokenized Stocks"],
      }),
      twins: [twin({ symbol: "NVDA", name: "Nvidia - Backpack Securities", coingeckoCoinId: "nvidia-backpack", totalReserveUsd: new D(62073) })],
      searchedPools: 20,
      now: NOW,
    });
    expect(nvdax.issuerBacked).toBe(true);
    expect(row(nvdax, "mint")?.status).toBe("info");
    expect(row(nvdax, "holders")?.status).toBe("info");
    expect(nvdax.identity).toBe("LISTED");
    expect(nvdax.headline).toBe("NO RED FLAGS FOUND");
  });

  it("concentrated, few holders, a large creator stake and a young pool all warn", () => {
    const r = checkRealToken({
      token: token({ holdersCount: 14, top10Pct: new D(80), devHoldingPct: new D(25), firstPoolAt: "2026-12-10T02:20:00Z" }),
      twins: [],
      searchedPools: 0,
      now: NOW,
    });
    expect(row(r, "holders")?.status).toBe("warn");
    expect(row(r, "dev")?.status).toBe("warn");
    expect(row(r, "age")?.status).toBe("warn");
    expect(row(r, "age")?.detail).toContain("40 min");
  });

  it("missing data is 'unknown', never a pass, and is counted in the summary", () => {
    const r = checkRealToken({
      token: token({ mintAuthority: "unknown", holdersCount: null, top10Pct: null, firstPoolAt: null }),
      twins: null,
      searchedPools: 0,
      now: NOW,
    });
    for (const id of ["ticker", "mint", "holders", "age", "honeypot"]) expect(row(r, id)?.status).toBe("unknown");
    expect(r.summary).toContain("5 checks had no data");
  });

  it("no token info at all is UNKNOWN with no rows", () => {
    const r = checkRealToken({ token: null, twins: null, searchedPools: 0, now: NOW });
    expect(r.identity).toBe("UNKNOWN");
    expect(r.headline).toBe("UNKNOWN");
    expect(r.rows).toEqual([]);
  });

  it("is deterministic: twin order does not depend on input order", () => {
    const a = twin({ mint: "A111", symbol: "BONK", totalReserveUsd: new D(5) });
    const b = twin({ mint: "B111", symbol: "BONK", totalReserveUsd: new D(7) });
    const one = checkRealToken({ token: token(), twins: [a, b, realBonk], searchedPools: 40, now: NOW });
    const two = checkRealToken({ token: token(), twins: [realBonk, b, a], searchedPools: 40, now: NOW });
    expect(JSON.stringify(one)).toBe(JSON.stringify(two));
    expect(one.twins.map((t) => t.mint)).toEqual([BONK, "B111", "A111"]);
  });
});
