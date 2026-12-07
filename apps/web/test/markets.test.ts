import { estimateSwapOutput, priceFromReserves } from "@pm-amm/sdk/math";
import type { ParsedTransactionWithMeta } from "@solana/web3.js";
import { PublicKey } from "@solana/web3.js";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { estimateSellOutput } = await import("../lib/markets");
const { fillFrom, summarize } = await import("../lib/markets-stats");

describe("estimateSellOutput (pm-AMM sell = swap part, redeem pairs)", () => {
  // A market at YES = 0.5 with the reserves and L_eff seen on devnet (raw 6-dp units).
  const lEff = 209_572_662.10466895;
  const x = 83_607_395.59850311;
  const y = 83_607_395.59850311;

  it("starts from a balanced market", () => {
    expect(priceFromReserves(x, y, lEff)).toBeCloseTo(0.5, 6);
  });

  for (const c of [1e6, 10e6, 50e6]) {
    for (const side of ["yes", "no"] as const) {
      it(`round trip: buy ${side} with ${c / 1e6} then sell it all returns ${c / 1e6} (before fees)`, () => {
        const buy = estimateSwapOutput(x, y, lEff, c, side);
        // State after the buy (SDK math): a YES buy adds c to the NO reserve and takes `output − c` YES out.
        const x1 = side === "yes" ? x + c - buy.output : x + c;
        const y1 = side === "yes" ? y + c : y + c - buy.output;
        const back = estimateSellOutput(x1, y1, lEff, buy.output, side);
        expect(Math.abs(back - c) / c).toBeLessThan(1e-6);
      });
    }
  }

  it("is zero for nothing to sell", () => {
    expect(estimateSellOutput(x, y, lEff, 0, "no")).toBe(0);
  });
});

describe("fillFrom (trades read from parsed transactions)", () => {
  const trader = "Trader1111111111111111111111111111111111111";
  const team = "DvQiD7QpcF2CkrhdEtRzsqvds2xTeMnJ1Zt91D6sCo1v";
  const dao = "4qXyczAr5DuBVaHUwmZT5Xt6hgQ6RwqBYcFGtrv8QEph";
  const mints = { collateral: "Coll111111111111111111111111111111111111111", yes: "Yes1111111111111111111111111111111111111111", no: "No11111111111111111111111111111111111111111" };
  const bal = (owner: string, mint: string, ui: number) => ({ accountIndex: 0, owner, mint, uiTokenAmount: { uiAmount: ui, amount: "0", decimals: 6, uiAmountString: String(ui) } });
  function tx(payer: string, pre: ReturnType<typeof bal>[], post: ReturnType<typeof bal>[], logs = ["Program log: Instruction: Swap"]): ParsedTransactionWithMeta {
    return {
      blockTime: 1_796_630_000,
      slot: 1,
      transaction: { message: { accountKeys: [{ pubkey: payer.startsWith("Trader") ? PublicKey.default : new PublicKey(payer), signer: true, writable: true }] } },
      meta: { err: null, fee: 5000, preBalances: [], postBalances: [], logMessages: logs, preTokenBalances: pre, postTokenBalances: post },
    } as unknown as ParsedTransactionWithMeta;
  }
  const anyone = PublicKey.default.toBase58();

  it("reads a YES buy: collateral in, tokens out, fee = 2 × the DAO's share", () => {
    const f = fillFrom(
      tx("Trader", [bal(anyone, mints.collateral, 100), bal(dao, mints.collateral, 1)], [bal(anyone, mints.collateral, 90), bal(anyone, mints.yes, 18.943265), bal(dao, mints.collateral, 1.1)]),
      "sig1",
      mints,
    )!;
    expect(f).toMatchObject({ kind: "buy", side: "yes", collateral: 10, tokens: 18.943265, team: false });
    expect(f.fee).toBeCloseTo(0.2, 9);
    expect(f.yesPrice).toBeCloseTo(10 / 18.943265, 9);
  });

  it("reads a NO sell and expresses its price as YES probability", () => {
    const f = fillFrom(
      tx("Trader", [bal(anyone, mints.collateral, 0), bal(anyone, mints.no, 20)], [bal(anyone, mints.collateral, 9), bal(anyone, mints.no, 0)]),
      "sig2",
      mints,
    )!;
    expect(f).toMatchObject({ kind: "sell", side: "no", collateral: 9, tokens: 20 });
    expect(f.yesPrice).toBeCloseTo(1 - 9 / 20, 9);
  });

  it("ignores transactions that are not swaps (claims, deposits, faucets)", () => {
    const claim = tx("Trader", [bal(anyone, mints.yes, 5)], [bal(anyone, mints.yes, 0), bal(anyone, mints.collateral, 5)], ["Program log: Instruction: ClaimWinnings"]);
    expect(fillFrom(claim, "sig3", mints)).toBeNull();
  });

  it("flags team wallets and keeps them out of the headline numbers", () => {
    const mine = fillFrom(tx(team, [bal(team, mints.collateral, 10)], [bal(team, mints.collateral, 0), bal(team, mints.yes, 19)]), "sig4", mints)!;
    const theirs = fillFrom(tx("Trader", [bal(anyone, mints.collateral, 10)], [bal(anyone, mints.collateral, 5), bal(anyone, mints.no, 9)]), "sig5", mints)!;
    expect(mine.team).toBe(true);
    const s = summarize([mine, theirs]);
    expect(s).toMatchObject({ trades: 1, traders: 1, volume: 5, teamTrades: 1 });
  });
});
