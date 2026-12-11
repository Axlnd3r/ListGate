import {
  D,
  DEFAULT_ARB_CLOSE_SEC,
  DEFAULT_BUNDLE_TIP_USD,
  DEFAULT_SAFETY_FACTOR,
  canonicalJson,
  keeperMedian,
  resolveFromCandles,
  noResolveMemo,
  runGate,
  samplesCanonical,
  sha256Hex,
  verdictMemo,
  type GateInput,
} from "@tenmon/core";
import { describe, expect, it } from "vitest";
import { fetchRetry, memoFromTransaction } from "../src/net";
import { LISTGATE_PUBLISHER, checkRecord, type EvidenceFile } from "../src/report";

const AT = "2026-12-11T00:00:00.000Z";
const s = <T>(value: T, source: "rpc" | "coingecko" | "manual", exactness: "exact" | "approx" = "exact") => ({ value, source, at: AT, exactness });
const input: GateInput = {
  pool: {
    address: "GseMAnNDvntR5uFePZ51yZBXzNSn7GdFPkfHwfr6d77J",
    dex: "pumpswap",
    baseMint: "7LSsEoJGhLeZzGvDofTdNg7M3JttxQqGWNLo6vWMpump",
    quoteMint: "So11111111111111111111111111111111111111112",
    baseReserve: { ...s(new D("675224307.16269"), "rpc"), slot: 478403810 },
    quoteReserve: { ...s(new D("122.668423402"), "rpc"), slot: 478403810 },
    quoteUsd: s(new D("61.213483656"), "coingecko", "approx"),
    fee: { ...s({ side: "quote" as const, lpBps: 2, otherBps: 123 }, "rpc"), slot: 478403810 },
    slot: 478403810,
  },
  profile: keeperMedian(),
  stake: { kind: "perps", positionLimitUsd: s(new D(1000), "manual") },
  targetsBps: [500, 1000, 2500],
  arbCloseSec: DEFAULT_ARB_CLOSE_SEC,
  bundleTipUsd: DEFAULT_BUNDLE_TIP_USD,
  safetyFactor: DEFAULT_SAFETY_FACTOR,
};
const canonical = canonicalJson(input);
const memo = verdictMemo(runGate(input));
const SIG = "5".repeat(88);
const evidence = (over: Partial<EvidenceFile> = {}): EvidenceFile => ({
  schema: "listgate-evidence/1",
  kind: "verdict",
  hash: sha256Hex(canonical),
  canonical,
  memo,
  signature: SIG,
  network: "devnet",
  createdAt: AT,
  codeCommit: "abc123def456",
  sources: {},
  ...over,
});
const chain = { from: "chain" as const, signature: SIG, signer: LISTGATE_PUBLISHER, blockTime: Date.parse("2026-12-12T00:00:00Z") / 1000 };

describe("checkRecord (what pnpm verify prints)", () => {
  it("an honest verdict: VERIFIED, every line OK", () => {
    const r = checkRecord({ memoText: memo, evidence: evidence(), ...chain, localCommit: "abc123def456" });
    expect(r.status).toBe("VERIFIED");
    expect(r.lines.every((l) => l.ok)).toBe(true);
    expect(r.lines.map((l) => l.name)).toEqual(expect.arrayContaining(["memo hash = sha256(stored input)", "verdict", "max_safe_usd", "signed by ListGate's publisher"]));
    expect(r.warnings).toEqual([]);
  });

  it("one digit changed in the stored input: FAILED, and says why", () => {
    const bad = canonical.replace("675224307.16269", "675224307.16268");
    const r = checkRecord({ memoText: memo, evidence: evidence({ canonical: bad }), from: "file" });
    expect(r.status).toBe("FAILED");
    expect(r.lines.find((l) => l.name === "memo hash = sha256(stored input)")!.ok).toBe(false);
    expect(r.notes.join(" ")).toMatch(/does not hash to the hash on chain/);
  });

  it("a memo signed by someone else is not a ListGate record", () => {
    const r = checkRecord({ memoText: memo, evidence: evidence(), ...chain, signer: "So11111111111111111111111111111111111111112" });
    expect(r.status).toBe("FAILED");
    expect(r.lines.find((l) => l.name === "signed by ListGate's publisher")!.ok).toBe(false);
  });

  it("the memo on chain differs from the one in the evidence file", () => {
    const r = checkRecord({ memoText: memo, evidence: evidence({ memo: memo.replace("S=3", "S=2") }), ...chain });
    expect(r.status).toBe("FAILED");
  });

  it("an old record without evidence: PRE_EVIDENCE with the date, never a guess", () => {
    const old = { ...chain, blockTime: Date.parse("2026-12-07T01:46:42Z") / 1000 };
    const r = checkRecord({ memoText: memo, evidence: null, ...old });
    expect(r.status).toBe("PRE_EVIDENCE");
    expect(r.headline).toBe("Published before evidence storage (2026-12-07): only the hash is on chain; inputs were not kept.");
    const v1 = checkRecord({ memoText: `tenmon:resolve:v1 pda=X outcome=no median=1 strike=2 n=30 spacing=15 source=coingecko-15s samples=${"a".repeat(32)}`, evidence: null, ...old });
    expect(v1.headline).toMatch(/only a 128-bit prefix of the hash is on chain/);
  });

  it("a new record whose file is missing: NO_EVIDENCE, not PRE_EVIDENCE", () => {
    expect(checkRecord({ memoText: memo, evidence: null, ...chain, evidenceUrl: "https://github.com/x" }).status).toBe("NO_EVIDENCE");
  });

  it("warns when the local code is not the commit that produced the record", () => {
    const r = checkRecord({ memoText: memo, evidence: evidence(), ...chain, localCommit: "fff000" });
    expect(r.warnings[0]).toMatch(/commit abc123def456; you are on fff000/);
  });

  it("a resolution v2 with its candles: VERIFIED, samples re-derived from the candles", () => {
    const END = 1_765_500_000;
    const candles = Array.from({ length: 41 }, (_, i) => ({ t: END - 600 + i * 15, c: 0.00002 + i * 0.0000001 }));
    const res = resolveFromCandles(candles, END, new D("0.000021"));
    const c = samplesCanonical(res.samples);
    const m = `tenmon:resolve:v2 pda=X outcome=${res.outcome} median=${res.median.toSignificantDigits(8).toFixed()} strike=0.000021 n=30 spacing=15 source=coingecko-15s samples=${sha256Hex(c)}`;
    const r = checkRecord({ memoText: m, evidence: evidence({ kind: "resolve", hash: sha256Hex(c), canonical: c, memo: m, sources: { candles } }), ...chain });
    expect(r.status).toBe("VERIFIED");
    expect(r.lines.find((l) => l.name === "samples follow from the stored CoinGecko candles")!.ok).toBe(true);
    expect(r.warnings).toEqual([]);
    expect(r.notes.join(" ")).toMatch(/from 30 distinct CoinGecko candles/);
  });

  it("a resolution whose pool stopped trading: still VERIFIED, with a thin-data warning (Bichon, 8 Dec)", () => {
    // The last candle closes 86 minutes before the end, at an outlier price: every sample reuses it.
    const END = 1_765_500_000;
    const last = END - 86 * 60 - 15;
    const candles = [...Array.from({ length: 20 }, (_, i) => ({ t: last - (20 - i) * 15, c: 0.00008 })), { t: last, c: 0.0714 }];
    const res = resolveFromCandles(candles, END, new D("0.00004151"));
    const c = samplesCanonical(res.samples);
    const m = `tenmon:resolve:v2 pda=X outcome=${res.outcome} median=${res.median.toSignificantDigits(8).toFixed()} strike=0.00004151 n=30 spacing=15 source=coingecko-15s samples=${sha256Hex(c)}`;
    const r = checkRecord({ memoText: m, evidence: evidence({ kind: "resolve", hash: sha256Hex(c), canonical: c, memo: m, sources: { candles } }), ...chain });
    expect(r.status).toBe("VERIFIED");
    expect(r.headline).toMatch(/thin data/);
    expect(r.warnings.join(" ")).toMatch(/only 1 distinct CoinGecko candle;.*one print set the outcome/);
    expect(r.warnings.join(" ")).toMatch(/up to 86 min before a sample/);
  });

  it("a refusal to resolve (noresolve): VERIFIED when the stored candles were thin, with its own headline", () => {
    const END = 1_765_500_000;
    const last = END - 86 * 60 - 15;
    const candles = [...Array.from({ length: 20 }, (_, i) => ({ t: last - (20 - i) * 15, c: 0.00008 })), { t: last, c: 0.0714 }];
    const res = resolveFromCandles(candles, END, new D("0.00004151"));
    const c = samplesCanonical(res.samples);
    const m = noResolveMemo({ pda: "X", strike: "0.00004151", samples: res.samples, periodSec: 15, spacing: 15 });
    const r = checkRecord({ memoText: m, evidence: evidence({ kind: "resolve", hash: sha256Hex(c), canonical: c, memo: m, sources: { candles } }), ...chain });
    expect(r.status).toBe("VERIFIED");
    expect(r.headline).toMatch(/confirms the refusal/);
    expect(r.warnings).toEqual([]);
    expect(r.notes.join(" ")).toMatch(/refused to resolve: the 30 samples came from 1 distinct CoinGecko candle/);
  });

  it("an active pool with some 15-second gaps: a note, not a warning (AU79, 11 Dec)", () => {
    // A trade every other 15 s window: 15 distinct candles for 30 samples, none older than 30 s.
    const END = 1_765_500_000;
    const candles = Array.from({ length: 40 }, (_, i) => ({ t: END - 1200 + i * 30, c: 0.6 + (i % 3) * 0.001 }));
    const res = resolveFromCandles(candles, END, new D("0.6316"));
    const c = samplesCanonical(res.samples);
    const m = `tenmon:resolve:v2 pda=X outcome=${res.outcome} median=${res.median.toSignificantDigits(8).toFixed()} strike=0.6316 n=30 spacing=15 source=coingecko-15s samples=${sha256Hex(c)}`;
    const r = checkRecord({ memoText: m, evidence: evidence({ kind: "resolve", hash: sha256Hex(c), canonical: c, memo: m, sources: { candles } }), ...chain });
    expect(r.status).toBe("VERIFIED");
    expect(r.warnings).toEqual([]);
    expect(r.headline).not.toMatch(/thin data/);
    expect(r.notes.join(" ")).toMatch(/fewer than the 16 the median assumes/);
  });
});

describe("network helpers", () => {
  it("memoFromTransaction reads the memo, the signer and the time from a jsonParsed transaction", () => {
    const tx = {
      blockTime: 1765000000,
      meta: { err: null },
      transaction: {
        message: {
          accountKeys: [{ pubkey: LISTGATE_PUBLISHER, signer: true }],
          instructions: [{ programId: "ComputeBudget111111111111111111111111111111" }, { programId: "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr", parsed: "tenmon:v1 verdict=PASS" }],
        },
      },
    };
    expect(memoFromTransaction(tx)).toEqual({ memo: "tenmon:v1 verdict=PASS", signer: LISTGATE_PUBLISHER, blockTime: 1765000000, failed: false });
  });

  it("fetchRetry backs off on 429 and returns the first good answer", async () => {
    let n = 0;
    const f = (async () => new Response("{}", { status: n++ < 2 ? 429 : 200 })) as unknown as typeof fetch;
    const res = await fetchRetry(f, "https://api.devnet.solana.com", {}, { baseMs: 1 });
    expect(res.status).toBe(200);
    expect(n).toBe(3);
  });

  it("fetchRetry gives up after its tries and says where", async () => {
    const f = (async () => {
      throw new Error("ECONNRESET");
    }) as unknown as typeof fetch;
    await expect(fetchRetry(f, "https://api.devnet.solana.com", {}, { tries: 2, baseMs: 1 })).rejects.toThrow(/api\.devnet\.solana\.com failed after 2 tries/);
  });
});
