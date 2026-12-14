// ListGate Markets (DEVNET): PREDICT pm-AMM price markets on new coins, sized and resolved by ListGate.
//  - The deposit (LP liquidity) is capped at the gate's largest safe market under ListGate's resolver,
//    so faking the resolution price costs at least S× what the market can pay out.
//  - Resolution: median of the coin's price at 30 sample times 15 s apart before the end (CoinGecko
//    15-second candles), published as an SPL Memo with the samples' hash.
//  - Collateral: ListGate's devnet test dollar "tUSD" (the official mUSDC faucet hit a global cap; the
//    pm-AMM program accepts any SPL collateral mint — @pm-amm/sdk 0.2.0 CreateMarketInput.collateralMint).
//  - Registry: every market ListGate creates is announced in a devnet SPL Memo by the publisher key, so
//    the list is rebuilt from chain, not from a private database.
// Mainnet is never written. All amounts here are devnet test units.
import "server-only";
import { DEFAULT_DEVNET_RPC } from "@tenmon/verify/net";
import { after } from "next/server";
import { AnchorProvider, BN } from "@anchor-lang/core";
import { PROTOCOL_DAO, PmAmmClient } from "@pm-amm/sdk";
import { capitalPhi, fromRaw, i80f48ToNumber, phi, priceFromReserves, estimateSwapOutput } from "@pm-amm/sdk/math";
import {
  ComputeBudgetProgram,
  Connection,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
  VersionedTransaction,
  type TransactionInstruction as Ix,
} from "@solana/web3.js";
import { createAssociatedTokenAccountIdempotentInstruction, createMintToInstruction, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { D, candleDataOf, canonicalJson, isThin, noResolveMemo, resolveFromCandles, resolverMedian, samplesCanonical, sha256Hex } from "@tenmon/core";
import { persistEvidence } from "./evidence";
import type { Persisted } from "./evidence-core";
import { coinIsQuote } from "./coin";
import { chartClient, deps } from "./env";
import { buildGateReport, type GateParams, type GateResult } from "./gate-service";
import { LISTGATE_PUBLISHER } from "@tenmon/verify/report";
import { MEMO_PROGRAM_ID, publisher, publisherAddress } from "./publish";

export const PM_AMM_PROGRAM_ID = new PublicKey("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y");
export const TUSD_MINT = new PublicKey(process.env.TUSD_MINT ?? "6F41BwZgTNcxXSdr6i2mGsW2gWqtnhBN7zVahNxjvoUF");
/** PREDICT's devnet mock USDC (the kit's collateral; its faucet has a global daily cap). */
export const MUSDC_MINT = new PublicKey("3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ");
export function collateralSymbol(mint: string): string {
  return mint === MUSDC_MINT.toBase58() ? "mUSDC" : mint === TUSD_MINT.toBase58() ? "tUSD" : "collateral";
}
export const TUSD_DECIMALS = 6;
export const MAX_DEPOSIT = 250; // tUSD; also bounded by the gate
export const MIN_DEPOSIT = 5; // below this ListGate refuses to open the market
const SWAP_FEE = 0.02; // pm-AMM: 2% on the collateral leg

export function devnetConnection(): Connection {
  return devnet();
}

function devnet(): Connection {
  // Empty: Solana's public devnet RPC (reads work; writes still need PUBLISHER_SECRET_KEY). A set URL must be devnet.
  const url = process.env.DEVNET_RPC_URL || DEFAULT_DEVNET_RPC;
  if (!/devnet/.test(url)) throw new Error("DEVNET_RPC_URL must point to devnet.");
  return new Connection(url, "confirmed");
}

/** Minimal Anchor wallet over the devnet publisher keypair (the ESM build has no `Wallet` export). */
function keypairWallet(kp: ReturnType<typeof publisher>) {
  const sign = <T extends Transaction | VersionedTransaction>(tx: T): T => {
    if (tx instanceof VersionedTransaction) tx.sign([kp]);
    else tx.partialSign(kp);
    return tx;
  };
  return {
    publicKey: kp.publicKey,
    payer: kp,
    signTransaction: async <T extends Transaction | VersionedTransaction>(tx: T) => sign(tx),
    signAllTransactions: async <T extends Transaction | VersionedTransaction>(txs: T[]) => txs.map(sign),
  };
}

/** Without PUBLISHER_SECRET_KEY: reads work (registry, prices, balances); any signature fails with the publisher's message. */
function readOnlyWallet() {
  const refuse = async (): Promise<never> => { publisher(); throw new Error("Publishing is not configured."); };
  return { publicKey: new PublicKey(LISTGATE_PUBLISHER), signTransaction: refuse, signAllTransactions: refuse };
}

let client: PmAmmClient | null = null;
export function pm(): PmAmmClient {
  if (client) return client;
  const conn = devnet();
  const provider = new AnchorProvider(conn, publisherAddress() ? keypairWallet(publisher()) : readOnlyWallet(), { commitment: "confirmed" });
  client = new PmAmmClient({ connection: conn, programId: PM_AMM_PROGRAM_ID, collateralMint: TUSD_MINT, provider, commitment: "confirmed" });
  return client;
}

function memoIx(text: string, signer: PublicKey): TransactionInstruction {
  return new TransactionInstruction({ programId: MEMO_PROGRAM_ID, keys: [{ pubkey: signer, isSigner: true, isWritable: false }], data: Buffer.from(text, "utf8") });
}

async function sendAsPublisher(ixs: Ix[]): Promise<string> {
  return pm().sendIxs(ixs);
}

// ── registry (memos by the publisher) ──

export interface MarketRecord {
  id: number;
  pda: string;
  pool: string;
  strike: string;
  sym: string;
  end: number;
  dep: number;
  cost: string;
  safe: string;
  targetBps: number;
  hash: string;
  createdSig: string;
  createdAt: number | null;
  /** How the cost was priced (markets from 8 Dec 03:30 UTC on): "active" = headline, "quiet" = nobody corrects it. */
  basis?: CostBasis;
  trades15m?: number | null; // the pool's trades in the 15 minutes before creation (CoinGecko)
}

/** A market ListGate refused to open: the gate found no safe size (published as evidence, costs no rent). */
export interface RefusalRecord {
  pool: string;
  sym: string;
  cost: string;
  safe: string;
  targetBps: number;
  sig: string;
  at: number | null;
}

export interface ResolutionRecord {
  pda: string;
  median: string;
  strike: string;
  /** "none": ListGate refused to resolve on thin data (tenmon:noresolve:v1); the market stays unresolved. */
  outcome: "yes" | "no" | "none";
  refused?: { candles: number; maxAgeSec: number };
  n: number;
  samplesHash: string;
  sig: string;
  evidence?: Persisted; // only on a resolution made by this instance
}

/**
 * ListGate flagged an open market: the gate, re-run on the pool now, says faking the resolution costs less than what
 * the market can pay out (verdict FAIL: faking it pays; e.g. the coin was dumped after the market opened).
 * Published as a memo; from then on ListGate builds no new buys for it (sells and claims stay open). Sticky.
 * A WARN (cost between 1× and S× the payout) is shown as a warning and never stops buys.
 */
export interface FlagRecord {
  pda: string;
  cost: string; // cost to fake the resolution at the re-check, USD (headline)
  safe: string; // cost / S
  vault: string; // what the market could pay out then, tUSD
  slot: number; // mainnet slot of the pool read
  sig: string;
  at: number | null;
}

function kv(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of text.split(/\s+/)) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i)] = part.slice(i + 1);
  }
  return out;
}

interface Registry {
  markets: MarketRecord[];
  resolutions: Map<string, ResolutionRecord>;
  refusals: RefusalRecord[];
  flags: Map<string, FlagRecord>;
}
let regCache: (Registry & { t: number }) | null = null;

export async function registry(force = false): Promise<Registry> {
  if (!force && regCache && Date.now() - regCache.t < 15_000) return regCache;
  // Reading the registry needs only the publisher's public address, not its secret key.
  const sigs = await devnet().getSignaturesForAddress(new PublicKey(publisherAddress() ?? LISTGATE_PUBLISHER), { limit: 1000 }, "confirmed");
  const markets: MarketRecord[] = [];
  const resolutions = new Map<string, ResolutionRecord>();
  const refusals: RefusalRecord[] = [];
  const flags = new Map<string, FlagRecord>();
  for (const s of sigs) {
    if (s.err || !s.memo) continue;
    const memo = s.memo.replace(/^\[\d+\]\s*/, "");
    // market v2 (from 11 Dec) is v1 with the full 64-hex gate hash; resolve v2 keeps the full samples hash.
    if (memo.startsWith("tenmon:market:v1 ") || memo.startsWith("tenmon:market:v2 ")) {
      const m = kv(memo);
      if (!m.pda || !m.pool) continue;
      markets.push({
        id: Number(m.id), pda: m.pda, pool: m.pool, strike: m.strike ?? "0", sym: m.sym ?? "?", end: Number(m.end),
        dep: Number(m.dep), cost: m.cost ?? "0", safe: m.safe ?? "0", targetBps: Number(m.target_bps ?? 0), hash: m.hash ?? "",
        createdSig: s.signature, createdAt: s.blockTime ?? null,
        ...(m.basis === "active" || m.basis === "quiet" ? { basis: m.basis } : {}),
        ...(m.trades15m !== undefined ? { trades15m: Number.isFinite(Number(m.trades15m)) ? Number(m.trades15m) : null } : {}),
      });
    } else if (memo.startsWith("tenmon:refuse:v1 ")) {
      const m = kv(memo);
      if (m.pool) refusals.push({ pool: m.pool, sym: m.sym ?? "?", cost: m.cost ?? "0", safe: m.safe ?? "0", targetBps: Number(m.target_bps ?? 0), sig: s.signature, at: s.blockTime ?? null });
    } else if (memo.startsWith("tenmon:resolve:v1 ") || memo.startsWith("tenmon:resolve:v2 ")) {
      const m = kv(memo);
      if (m.pda && !resolutions.has(m.pda)) {
        resolutions.set(m.pda, { pda: m.pda, median: m.median ?? "", strike: m.strike ?? "", outcome: m.outcome === "yes" ? "yes" : "no", n: Number(m.n ?? 0), samplesHash: m.samples ?? "", sig: s.signature });
      }
    } else if (memo.startsWith("tenmon:noresolve:v1 ")) {
      const m = kv(memo);
      if (m.pda && !resolutions.has(m.pda)) {
        resolutions.set(m.pda, { pda: m.pda, median: m.median ?? "", strike: m.strike ?? "", outcome: "none", refused: { candles: Number(m.candles ?? 0), maxAgeSec: Number(m.max_age ?? 0) }, n: Number(m.n ?? 0), samplesHash: m.samples ?? "", sig: s.signature });
      }
    } else if (memo.startsWith("tenmon:flag:v2 ")) {
      // v1 flags (8 Dec 02:48–03:10 UTC) measured today's distance to the strike, which drops to zero near the
      // strike in any binary market; they are ignored. v2 measures the move priced at open (see regateMarket).
      const m = kv(memo);
      // Signatures come newest first: overwrite so the earliest flag (when ListGate first saw it) is kept.
      // Only FAIL stops buys. Flags with verdict=WARN (8 Dec 03:2x UTC, before this rule) are ignored.
      if (m.pda && m.verdict === "FAIL") flags.set(m.pda, { pda: m.pda, cost: m.cost ?? "0", safe: m.safe ?? "0", vault: m.vault ?? "0", slot: Number(m.slot ?? 0), sig: s.signature, at: s.blockTime ?? null });
    }
  }
  regCache = { t: Date.now(), markets, resolutions, refusals, flags };
  return regCache;
}

// ── market state ──

export interface MarketView extends MarketRecord {
  name: string;
  yesPrice: number | null; // probability 0..1
  resolved: boolean;
  winner: "yes" | "no" | null;
  vaultTusd: number | null;
  secondsLeft: number;
  yesMint: string;
  noMint: string;
  collateralMint: string;
  collateral: string; // "tUSD" | "mUSDC"
  resolution: ResolutionRecord | null;
  flag: FlagRecord | null; // ListGate's re-check found the market unsafe (no new buys)
}

/** The on-chain market name is a fixed byte array (UTF-8, zero-padded), not a string. */
function decodeName(raw: unknown): string {
  if (typeof raw === "string") return raw;
  try {
    return Buffer.from(raw as number[]).toString("utf8").replace(/\u0000+$/, "").trim();
  } catch {
    return "";
  }
}

function stateOf(acc: Awaited<ReturnType<PmAmmClient["fetchMarket"]>>, now: number) {
  if (!acc) return null;
  const endTs = Number(acc.endTs.toString());
  const lZero = i80f48ToNumber(acc.lZero);
  const lEff = lZero * Math.sqrt(Math.max(endTs - now, 1));
  const lLast = lZero * Math.sqrt(Math.max(endTs - Number(acc.lastAccrualTs.toString()), 1));
  const scale = lLast > 0 ? lEff / lLast : 0;
  // Reserves are I80F48 fixed-point like lZero (raw bits ≈ value × 2^48); decode them, in raw 6-dp units.
  const x = i80f48ToNumber(acc.reserveYes) * scale;
  const y = i80f48ToNumber(acc.reserveNo) * scale;
  const price = x + y > 0 && lEff > 0 ? priceFromReserves(x, y, lEff) : null;
  const winner: "yes" | "no" | null = acc.resolved ? (Number(acc.winningSide) === 1 ? "yes" : Number(acc.winningSide) === 2 ? "no" : null) : null;
  return { endTs, lEff, x, y, price, winner, resolved: Boolean(acc.resolved), yesMint: acc.yesMint.toBase58(), noMint: acc.noMint.toBase58(), collateralMint: acc.collateralMint.toBase58(), name: decodeName(acc.name) };
}

export async function marketViews(records: MarketRecord[], resolutions: Map<string, ResolutionRecord>, flags: Map<string, FlagRecord> = new Map()): Promise<MarketView[]> {
  if (records.length === 0) return [];
  const c = pm();
  const conn = devnet();
  const now = Math.floor(Date.now() / 1000);
  const accs = await Promise.all(records.map((r) => c.fetchMarket(new PublicKey(r.pda)).catch(() => null)));
  const vaults = await conn.getMultipleParsedAccounts(records.map((r) => c.marketVault(new PublicKey(r.pda)))).catch(() => null);
  return records.map((r, i) => {
    const s = stateOf(accs[i] ?? null, now);
    const vInfo = vaults?.value[i];
    const vAmt = vInfo && "parsed" in vInfo.data ? Number((vInfo.data.parsed as { info?: { tokenAmount?: { uiAmount?: number } } }).info?.tokenAmount?.uiAmount ?? NaN) : NaN;
    return {
      ...r,
      name: s?.name ?? "",
      yesPrice: s?.price ?? null,
      resolved: s?.resolved ?? false,
      winner: s?.winner ?? null,
      vaultTusd: Number.isFinite(vAmt) ? vAmt : null,
      secondsLeft: Math.max(0, (s?.endTs ?? r.end) - now),
      yesMint: s?.yesMint ?? "",
      noMint: s?.noMint ?? "",
      collateralMint: s?.collateralMint ?? TUSD_MINT.toBase58(),
      collateral: collateralSymbol(s?.collateralMint ?? TUSD_MINT.toBase58()),
      resolution: resolutions.get(r.pda) ?? null,
      flag: flags.get(r.pda) ?? null,
    };
  });
}

export async function getMarket(pda: string): Promise<MarketView | null> {
  const reg = await registry();
  const rec = reg.markets.find((m) => m.pda === pda);
  if (!rec) return null;
  return (await marketViews([rec], reg.resolutions, reg.flags))[0] ?? null;
}

// ── activity: which cost the gate may assume ──

/**
 * The gate's headline assumes other traders push a faked price back within seconds. A new coin usually trades
 * on one pool, so there is no other market to arbitrage against: the correction can only come from traders on
 * that pool. ListGate therefore uses the headline only when the pool had at least ACTIVE_TRADES_15M trades in its
 * last 15 minutes (CoinGecko), about one per 15-second resolver sample (an assumed threshold, not measured).
 * Otherwise the pool is "quiet" and ListGate prices the case where nobody corrects it: one push, held for the
 * whole window, which costs what faking a single spot read costs.
 */
export const ACTIVE_TRADES_15M = Number(process.env.ACTIVE_TRADES_15M ?? 60);
export type CostBasis = "active" | "quiet";

async function pricedGate(
  pool: string,
  stake: GateParams["stake"],
  resolver: GateResult,
  whenUnknown: "quiet" | "throw",
): Promise<{ result: GateResult; basis: CostBasis; trades15m: number | null }> {
  const trades15m = resolver.cgPool?.trades15m ?? null;
  if (trades15m === null && whenUnknown === "throw") throw new Error("CoinGecko trade counts unavailable; activity unknown.");
  if (trades15m !== null && trades15m >= ACTIVE_TRADES_15M) return { result: resolver, basis: "active", trades15m };
  const quiet = await buildGateReport({ pool, profile: "SPOT_AT_READ", stake }, deps());
  return { result: quiet, basis: "quiet", trades15m };
}

// ── live re-check: the gate again, on the pool's liquidity now ──

/**
 * The gate re-run for an open market at today's liquidity (mainnet read-only). The market was sized so faking
 * its resolution cost ≥ S× the payout at creation; liquidity can leave afterwards (a dev dump drains the pool),
 * so ListGate checks again. ok = cost now / S ≥ what the market can pay out now (its vault).
 */
export interface Regate {
  at: string; // ISO time of the read
  slot: number; // mainnet slot of the pool read
  coinUsd: number; // the coin's price now (approx, reserves × quote price)
  costUsd: number; // cost to fake the resolution now (computed estimate, on the basis below)
  safeUsd: number; // costUsd / S
  vaultTusd: number; // what the market can pay out now
  verdict: "PASS" | "WARN" | "FAIL";
  ok: boolean;
  basis: CostBasis; // "active": headline (traders correct a push); "quiet": nobody corrects it
  trades15m: number; // the pool's trades in the last 15 minutes (CoinGecko)
  moveBps: number; // the move re-checked: the one priced at open, from today's price toward the strike
  canonical: string; // the gate input of this re-check (stored as evidence if it is flagged)
  hash: string; // sha256 of `canonical`
}

const REGATE_TTL_MS = 60_000;
const regateCache = new Map<string, { until: number; value: Regate }>();

export async function regateMarket(m: { pda: string; pool: string; strike: string; targetBps?: number; vaultTusd: number | null }): Promise<Regate> {
  const hit = regateCache.get(m.pda);
  if (hit && hit.until > Date.now()) return hit.value;
  const vault = m.vaultTusd ?? 0;
  const strike = new D(m.strike);
  const stakeFor = (s: InstanceType<typeof D>) => ({ kind: "pm" as const, vaultUsd: String(vault), strikeUsd: s.toFixed() });
  // First read treats the strike as a pool-base price (right for coin/SOL pools). For SOL/coin pools the coin
  // is the quote: a coin move ×k is a base move ×1/k (same mapping as createGatedMarket), so read again.
  // What is re-checked: does the pool still carry the cost the gate priced at open? So the move is the one priced
  // at open (targetBps, e.g. 10%), taken from today's price toward the strike, NOT today's distance to the strike:
  // that distance shrinks to zero whenever the price drifts near the strike, in any binary market, and would stop
  // buys on healthy markets (it did on Squirrel, 8 Dec 03:02 UTC). Near the strike the defence is the resolver's
  // 30-sample median (16 needed, about 4 minutes), not this check; the page says so.
  const pre = await buildGateReport({ pool: m.pool, profile: "RESOLVER_MEDIAN", stake: { kind: "perps", positionLimitUsd: "1" } }, deps());
  const pp = pre.report.input.pool;
  const baseSpotUsd = pp.quoteReserve.value.div(pp.baseReserve.value).times(pp.quoteUsd.value);
  const reversed = coinIsQuote(pp.baseMint, pp.quoteMint);
  const coinSpot = reversed ? pp.baseReserve.value.div(pp.quoteReserve.value).times((await deps().cg.tokenPriceUsd(pp.baseMint)).value) : baseSpotUsd;
  const moveBps = m.targetBps && m.targetBps > 0 ? m.targetBps : null;
  const k = moveBps === null ? strike.div(coinSpot) : D.max(new D("0.1"), new D(1).plus(new D(moveBps).div(10_000).times(coinSpot.lt(strike) ? 1 : -1)));
  const stake = stakeFor(reversed ? baseSpotUsd.div(k) : coinSpot.times(k));
  const resolverGate = await buildGateReport({ pool: m.pool, profile: "RESOLVER_MEDIAN", stake }, deps());
  // Unknown activity never flags a market: the re-check fails as unavailable instead.
  const { result: gate, basis, trades15m } = await pricedGate(m.pool, stake, resolverGate, "throw");
  const pt = gate.report.perTarget[0]!;
  const value: Regate = {
    at: new Date().toISOString(),
    slot: gate.report.input.pool.slot,
    coinUsd: coinSpot.toNumber(),
    costUsd: pt.range.headline.costUsd!.toNumber(),
    safeUsd: pt.verdict.maxSafeUsd.toNumber(), // cost / S, as at creation
    vaultTusd: vault,
    verdict: pt.verdict.verdict,
    // ok = faking it still costs more than the market pays (PASS, or WARN: between 1× and S×). Buys stop on FAIL
    // only: markets open with their deposit right at cost / S, so a 10% dip in liquidity would otherwise stop
    // buys on a market where faking still loses money (PILLY, 8 Dec 03:23 UTC: cost $214 vs 80 tUSD).
    ok: pt.verdict.verdict !== "FAIL",
    basis,
    trades15m: trades15m!, // non-null: pricedGate throws on unknown activity here
    moveBps: Math.round(k.minus(1).abs().times(10_000).toNumber()),
    canonical: canonicalJson(gate.report.input),
    hash: gate.report.assumptionsHash,
  };
  regateCache.set(m.pda, { until: Date.now() + REGATE_TTL_MS, value });
  return value;
}

const flagging = new Set<string>(); // pdas whose flag memo this instance is sending

/** Flag a market once per instance; safe to call from the keeper and from a refused buy. */
export async function flagMarket(pda: string, r: Regate): Promise<string | null> {
  if (flagging.has(pda)) return null;
  flagging.add(pda);
  try {
    if ((await registry(true)).flags.has(pda)) return null;
    return await publishFlag(pda, r);
  } finally {
    flagging.delete(pda);
  }
}

/** USD for memos and messages: cents from $1, three significant digits below (a drained pool costs fractions of a cent). */
const usdText = (n: number) => (n >= 1 ? n.toFixed(2) : n.toPrecision(3));

function pausedMessage(costUsd: string, safeUsd: string, vault: string): string {
  return `ListGate stopped new buys on this market: re-checked now, faking its resolution costs about $${costUsd} (estimate), so the largest safe market is $${safeUsd}, below the ${vault} tUSD it can pay out. Sells and claims stay open.`;
}

/** Buys stop once a market is flagged (memo) or its live re-check fails. A failed read alone never blocks. */
async function assertBuysAllowed(pda: string): Promise<void> {
  const reg = await registry();
  const rec = reg.markets.find((r) => r.pda === pda);
  if (!rec) return;
  const flag = reg.flags.get(pda);
  if (flag) throw new RangeError(pausedMessage(flag.cost, flag.safe, flag.vault));
  let r: Regate;
  try {
    const bal = await devnet().getTokenAccountBalance(pm().marketVault(new PublicKey(pda)), "confirmed");
    r = await regateMarket({ ...rec, vaultTusd: bal.value.uiAmount ?? null });
  } catch {
    return; // the keeper re-checks on its next run
  }
  if (!r.ok) {
    try {
      after(() => flagMarket(pda, r).then(() => undefined, () => undefined));
    } catch {
      /* outside a request scope */
    }
    throw new RangeError(pausedMessage(usdText(r.costUsd), usdText(r.safeUsd), r.vaultTusd.toFixed(2)));
  }
}

/** Publish a flag memo for a market the re-check found unsafe (a fee, no rent). */
export async function publishFlag(pda: string, r: Regate): Promise<string> {
  // `hash=` (from 11 Dec) points to the stored gate input of this re-check; older flags have none.
  const memo = `tenmon:flag:v2 pda=${pda} cost=${usdText(r.costUsd)} safe=${usdText(r.safeUsd)} vault=${r.vaultTusd.toFixed(2)} verdict=${r.verdict} basis=${r.basis} trades15m=${r.trades15m} slot=${r.slot} hash=${r.hash}`;
  const sig = await sendAsPublisher([memoIx(memo, publisher().publicKey)]);
  regCache = null;
  await persistEvidence({
    kind: "flag",
    canonical: r.canonical,
    summary: { pda, costUsd: usdText(r.costUsd), safeUsd: usdText(r.safeUsd), vaultTusd: r.vaultTusd.toFixed(2), verdict: r.verdict, basis: r.basis, trades15m: r.trades15m, moveBps: r.moveBps },
    memo,
    signature: sig,
    sources: { mainnetSlot: r.slot, trades15m: "coingecko /onchain/networks/solana/pools/{address}", vault: "devnet token balance of the market vault" },
  });
  return sig;
}

// ── create (gated) ──

/** Publish a refusal as evidence (a memo costs a fee, no rent). Throttled per pool by the caller. */
export async function publishRefusal(pool: string, e: MarketRefused): Promise<string> {
  const d = e.details;
  const memo = `tenmon:refuse:v1 pool=${pool} sym=${d.sym ?? "?"} cost=${d.cost ?? "0"} safe=${d.safe ?? "0"} target_bps=${d.targetBps ?? "0"}${d.basis ? ` basis=${d.basis} trades15m=${d.trades15m ?? "na"}` : ""}${e.canonical ? ` hash=${sha256Hex(e.canonical)}` : ""}`;
  const sig = await sendAsPublisher([memoIx(memo, publisher().publicKey)]);
  regCache = null;
  if (e.canonical) {
    await persistEvidence({ kind: "refuse", canonical: e.canonical, summary: { pool, ...d }, memo, signature: sig, sources: { trades15m: "coingecko /onchain/networks/solana/pools/{address}" } });
  }
  return sig;
}

export class MarketRefused extends Error {
  details: Record<string, string>;
  /** The gate input that found no safe size (stored as evidence when the refusal is published). */
  canonical: string | null;
  constructor(message: string, details: Record<string, string>, canonical: string | null = null) {
    super(message);
    this.name = "MarketRefused";
    this.details = details;
    this.canonical = canonical;
  }
}

function clockUtc(ts: number): string {
  const d = new Date(ts * 1000);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")} UTC`;
}

/** The coin's symbol from CoinGecko's pool name ("COIN / SOL"; CoinGecko lists the coin first), kept short. */
function symbolOf(poolName: string | undefined, reversed: boolean): string {
  const parts = (poolName ?? "").split(" / ");
  const raw = (reversed && QUOTE_LIKE_SYMBOLS.has((parts[0] ?? "").toUpperCase()) ? parts[1] : parts[0]) ?? "";
  return raw.replace(/[^\p{L}\p{N}$._-]/gu, "").slice(0, 12) || "COIN";
}
const QUOTE_LIKE_SYMBOLS = new Set(["SOL", "WSOL", "USDC", "USDT"]);

function fmtStrike(x: number): string {
  if (x >= 1) return x.toFixed(4);
  return x.toPrecision(4);
}

export async function createGatedMarket(p: { pool: string; strikeMult: number; durationSecs: number }): Promise<MarketRecord & { name: string; memoSig: string; evidence: Persisted }> {
  // pm-AMM requires end_ts ≥ now + 300 s on-chain; 360 s leaves room for clock skew (300 s failed with InvalidDuration).
  if (!(p.durationSecs >= 360 && p.durationSecs <= 24 * 3600)) throw new RangeError("Duration must be 6 minutes to 24 hours.");
  if (!(p.strikeMult > 0.5 && p.strikeMult < 2 && p.strikeMult !== 1)) throw new RangeError("Strike must be within ±50% of the current price.");

  // 1. The coin's current price (one read of the pool), then the gate under ListGate's resolver profile.
  await assertPublisherReserve(devnet(), CREATE_FLOOR_SOL, "ListGate's devnet wallet is low on SOL for market rent. Try again later.");
  const pre = await buildGateReport({ pool: p.pool, profile: "RESOLVER_MEDIAN", stake: { kind: "perps", positionLimitUsd: "1" } }, deps());
  const pp = pre.report.input.pool;
  // The gate prices moves of the pool's BASE price (its spot = quoteReserve / baseReserve × quote USD).
  const baseSpotUsd = pp.quoteReserve.value.div(pp.baseReserve.value).times(pp.quoteUsd.value);
  // Most PumpSwap pools hold coin/SOL; some hold SOL/coin (SOL as the base). Then the coin's USD price is
  // baseReserve / quoteReserve × SOL's USD price, and a coin move of ×k is a pool-base move of ×1/k, exactly.
  const reversed = coinIsQuote(pp.baseMint, pp.quoteMint);
  const coinSpot = reversed
    ? pp.baseReserve.value.div(pp.quoteReserve.value).times((await deps().cg.tokenPriceUsd(pp.baseMint)).value)
    : baseSpotUsd;
  const strike = new D(fmtStrike(coinSpot.times(p.strikeMult).toNumber()));
  const k = strike.div(coinSpot); // the coin move the market asks about (after rounding the strike)
  const gateStrike = reversed ? baseSpotUsd.div(k) : strike;
  const stake = { kind: "pm" as const, vaultUsd: "1", strikeUsd: gateStrike.toFixed() };
  const resolverGate = await buildGateReport({ pool: p.pool, profile: "RESOLVER_MEDIAN", stake }, deps());
  // A quiet pool (or unknown activity) is priced as if nobody corrects a faked price (see pricedGate).
  const { result: gate, basis, trades15m } = await pricedGate(p.pool, stake, resolverGate, "quiet");
  const pt = gate.report.perTarget[0]!;
  const cost = pt.range.headline.costUsd!;
  const safe = pt.verdict.maxSafeUsd; // cost / S for a pm market
  const deposit = Math.min(MAX_DEPOSIT, Math.floor(safe.toNumber()));
  const coinMoveBps = Math.max(1, Math.round(k.minus(1).abs().times(10_000).toNumber()));
  const sym = symbolOf(resolverGate.cgPool?.name, reversed);
  if (deposit < MIN_DEPOSIT) {
    const why = basis === "quiet" ? ` The pool is quiet (${trades15m ?? "unknown"} trades in 15 min), so nobody may push a faked price back.` : "";
    throw new MarketRefused(`ListGate refuses: faking this resolution costs only $${usdText(cost.toNumber())}, so even a $${MIN_DEPOSIT} market would not be safe.${why}`, {
      cost: usdText(cost.toNumber()), safe: usdText(safe.toNumber()), targetBps: String(coinMoveBps), sym, basis, trades15m: String(trades15m ?? "na"),
    }, canonicalJson(gate.report.input));
  }

  // 2. Create the pm-AMM market with the capped deposit.
  const endTs = Math.floor(Date.now() / 1000) + p.durationSecs;
  let name = `Will ${sym} be above $${strike.toFixed()} at ${clockUtc(endTs)}?`;
  while (Buffer.byteLength(name, "utf8") > 64) name = name.replace(/ at \d\d:\d\d UTC\?$/, "?");
  const res = await pm().send.createMarket({ name, durationSecs: p.durationSecs, initialPriceBps: 5000, depositUsdc: deposit, collateralMint: TUSD_MINT });

  // 3. Announce it on-chain (registry memo).
  const rec: MarketRecord = {
    id: res.marketId, pda: res.marketPda, pool: p.pool, strike: strike.toFixed(), sym, end: endTs, dep: deposit,
    cost: cost.toFixed(2), safe: safe.toFixed(2), targetBps: coinMoveBps, hash: gate.report.assumptionsHash,
    createdSig: res.signature, createdAt: Math.floor(Date.now() / 1000), basis, trades15m,
  };
  const memo = `tenmon:market:v2 id=${rec.id} pda=${rec.pda} pool=${rec.pool} strike=${rec.strike} sym=${rec.sym} end=${rec.end} dep=${rec.dep} cost=${rec.cost} safe=${rec.safe} target_bps=${rec.targetBps} hash=${rec.hash} basis=${basis} trades15m=${trades15m ?? "na"}`;
  const memoSig = await sendAsPublisher([memoIx(memo, publisher().publicKey)]);
  regCache = null;
  const evidence = await persistEvidence({
    kind: "market",
    canonical: canonicalJson(gate.report.input),
    summary: { id: rec.id, pda: rec.pda, pool: rec.pool, strike: rec.strike, sym, end: endTs, depositTusd: deposit, costUsd: rec.cost, safeUsd: rec.safe, targetBps: coinMoveBps, basis, trades15m, createSig: res.signature },
    memo,
    signature: memoSig,
    sources: { mainnetSlot: gate.report.input.pool.slot, trades15m: "coingecko /onchain/networks/solana/pools/{address}", market: "pm-AMM createMarket on devnet" },
  });
  return { ...rec, name, memoSig, evidence };
}

// ── burner wallet transactions (built here, signed in the browser, relayed here) ──

async function serializeFor(owner: PublicKey, ixs: Ix[]): Promise<string> {
  const conn = devnet();
  const tx = new Transaction().add(...ixs);
  tx.feePayer = owner;
  tx.recentBlockhash = (await conn.getLatestBlockhash("confirmed")).blockhash;
  return tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString("base64");
}

export async function buildTradeTx(ownerB58: string, pda: string, side: "yes" | "no", amountTusd: number): Promise<{ tx: string; quote: number }> {
  if (!(amountTusd > 0 && amountTusd <= 1000)) throw new RangeError("Amount must be between 0 and 1000 tUSD.");
  const owner = new PublicKey(ownerB58);
  const market = new PublicKey(pda);
  const c = pm();
  const acc = await c.fetchMarket(market);
  if (!acc) throw new RangeError("Market not found.");
  if (acc.resolved) throw new RangeError("Market is resolved.");
  const now = Math.floor(Date.now() / 1000);
  if (Number(acc.endTs.toString()) <= now) throw new RangeError("Market has ended.");
  await assertBuysAllowed(pda);
  const s = stateOf(acc, now)!;
  const rawIn = Math.floor(amountTusd * 10 ** TUSD_DECIMALS);
  const est = estimateSwapOutput(s.x, s.y, s.lEff, rawIn * (1 - SWAP_FEE), side);
  const minOut = Math.max(1, Math.floor(est.output * 0.95));
  const ixs: Ix[] = [
    ComputeBudgetProgram.setComputeUnitLimit({ units: 1_400_000 }), // pm-AMM swap math used all of 345k CU
    createAssociatedTokenAccountIdempotentInstruction(owner, getAssociatedTokenAddressSync(acc.collateralMint, owner), owner, acc.collateralMint),
    createAssociatedTokenAccountIdempotentInstruction(owner, getAssociatedTokenAddressSync(acc.yesMint, owner), owner, acc.yesMint),
    createAssociatedTokenAccountIdempotentInstruction(owner, getAssociatedTokenAddressSync(acc.noMint, owner), owner, acc.noMint),
    // The protocol DAO receives 50% of the swap fee in the market's collateral; with tUSD its token
    // account may not exist yet (send.swap creates it the same way; error 3012 without it).
    createAssociatedTokenAccountIdempotentInstruction(owner, getAssociatedTokenAddressSync(acc.collateralMint, PROTOCOL_DAO, true), PROTOCOL_DAO, acc.collateralMint),
    await c.ix.swap({ signer: owner, market, direction: side === "yes" ? "usdcToYes" : "usdcToNo", amountIn: new BN(rawIn), minOutput: new BN(minOut), creatorAuthority: acc.authority, collateralMint: acc.collateralMint }),
  ];
  return { tx: await serializeFor(owner, ixs), quote: fromRaw(est.output, TUSD_DECIMALS) };
}

/** pm-AMM invariant pieces (same as the SDK's internal findXFromY / findYFromX), u = state variable. */
const curveY = (u: number, l: number) => l * (u * capitalPhi(u) + phi(u));
const curveX = (u: number, l: number) => l * (u * capitalPhi(u) + phi(u) - u);
function solveU(target: number, l: number, f: (u: number, l: number) => number, increasing: boolean): number {
  let lo = -8, hi = 8;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    const v = f(mid, l);
    if (increasing ? v < target : v > target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
/**
 * Collateral out (raw units, before the 2% fee) for selling `t` raw YES (or NO) tokens: put `a` of them into the
 * pool, take the other side out, and redeem (t − a) pairs, with a chosen so both legs match (bisection).
 */
export function estimateSellOutput(x: number, y: number, lEff: number, t: number, side: "yes" | "no"): number {
  if (!(t > 0 && lEff > 0)) return 0;
  const otherOut = (a: number) =>
    side === "yes" ? y - curveY(solveU(x + a, lEff, curveX, false), lEff) : x - curveX(solveU(y + a, lEff, curveY, true), lEff);
  let lo = 0, hi = t;
  for (let i = 0; i < 60; i++) {
    const a = (lo + hi) / 2;
    if (t - a > otherOut(a)) lo = a;
    else hi = a;
  }
  return Math.max(0, t - (lo + hi) / 2);
}

export async function buildSellTx(ownerB58: string, pda: string, side: "yes" | "no", tokens: number): Promise<{ tx: string; quote: number }> {
  if (!(tokens > 0 && tokens <= 1_000_000)) throw new RangeError("Amount of tokens must be positive.");
  const owner = new PublicKey(ownerB58);
  const market = new PublicKey(pda);
  const c = pm();
  const acc = await c.fetchMarket(market);
  if (!acc) throw new RangeError("Market not found.");
  if (acc.resolved) throw new RangeError("Market is resolved: claim instead.");
  const now = Math.floor(Date.now() / 1000);
  if (Number(acc.endTs.toString()) <= now) throw new RangeError("Market has ended.");
  const s = stateOf(acc, now)!;
  const rawIn = Math.floor(tokens * 10 ** TUSD_DECIMALS);
  const out = estimateSellOutput(s.x, s.y, s.lEff, rawIn, side) * (1 - SWAP_FEE);
  const minOut = Math.max(1, Math.floor(out * 0.95));
  const ixs: Ix[] = [
    ComputeBudgetProgram.setComputeUnitLimit({ units: 1_400_000 }),
    createAssociatedTokenAccountIdempotentInstruction(owner, getAssociatedTokenAddressSync(acc.collateralMint, owner), owner, acc.collateralMint),
    createAssociatedTokenAccountIdempotentInstruction(owner, getAssociatedTokenAddressSync(acc.collateralMint, PROTOCOL_DAO, true), PROTOCOL_DAO, acc.collateralMint),
    await c.ix.swap({ signer: owner, market, direction: side === "yes" ? "yesToUsdc" : "noToUsdc", amountIn: new BN(rawIn), minOutput: new BN(minOut), creatorAuthority: acc.authority, collateralMint: acc.collateralMint }),
  ];
  return { tx: await serializeFor(owner, ixs), quote: fromRaw(out, TUSD_DECIMALS) };
}

export interface Quote {
  kind: "buy" | "sell";
  side: "yes" | "no";
  amount: number; // collateral in (buy) or tokens in (sell)
  out: number; // tokens out (buy) or collateral out after the fee (sell), estimated
  minOut: number; // what the transaction will require (5% slippage)
  fee: number; // pm-AMM fee in collateral (2% of the collateral leg)
  yesBefore: number | null;
  yesAfter: number | null;
  collateral: string;
  expiresAt: number; // unix seconds; re-quote after this
}

/** Pure estimate from the market's current reserves (no transaction). */
export async function quoteTrade(pda: string, kind: "buy" | "sell", side: "yes" | "no", amount: number): Promise<Quote> {
  if (!(amount > 0 && amount <= 1_000_000)) throw new RangeError("Amount must be positive.");
  const acc = await pm().fetchMarket(new PublicKey(pda));
  if (!acc) throw new RangeError("Market not found.");
  const now = Math.floor(Date.now() / 1000);
  if (acc.resolved || Number(acc.endTs.toString()) <= now) throw new RangeError("Market is closed for trading.");
  const s = stateOf(acc, now)!;
  const raw = Math.floor(amount * 10 ** TUSD_DECIMALS);
  const collateral = collateralSymbol(acc.collateralMint.toBase58());
  if (kind === "buy") {
    const est = estimateSwapOutput(s.x, s.y, s.lEff, raw * (1 - SWAP_FEE), side);
    const out = fromRaw(est.output, TUSD_DECIMALS);
    return { kind, side, amount, out, minOut: out * 0.95, fee: amount * SWAP_FEE, yesBefore: s.price, yesAfter: est.priceAfter, collateral, expiresAt: now + 20 };
  }
  const gross = estimateSellOutput(s.x, s.y, s.lEff, raw, side);
  const out = fromRaw(gross * (1 - SWAP_FEE), TUSD_DECIMALS);
  return { kind, side, amount, out, minOut: out * 0.95, fee: fromRaw(gross * SWAP_FEE, TUSD_DECIMALS), yesBefore: s.price, yesAfter: null, collateral, expiresAt: now + 20 };
}

export async function buildClaimTx(ownerB58: string, pda: string): Promise<{ tx: string }> {
  const owner = new PublicKey(ownerB58);
  const market = new PublicKey(pda);
  const c = pm();
  const acc = await c.fetchMarket(market);
  if (!acc?.resolved) throw new RangeError("Market is not resolved yet.");
  const ixs: Ix[] = [
    ComputeBudgetProgram.setComputeUnitLimit({ units: 1_000_000 }),
    createAssociatedTokenAccountIdempotentInstruction(owner, getAssociatedTokenAddressSync(acc.collateralMint, owner), owner, acc.collateralMint),
    await c.ix.claimWinnings({ signer: owner, market, collateralMint: acc.collateralMint }),
  ];
  return { tx: await serializeFor(owner, ixs) };
}

export async function relaySigned(b64: string): Promise<string> {
  const conn = devnet();
  const tx = Transaction.from(Buffer.from(b64, "base64"));
  // Only relay transactions that touch pm-AMM or SPL setup, signed by their fee payer.
  const allowed = new Set([PM_AMM_PROGRAM_ID.toBase58(), ComputeBudgetProgram.programId.toBase58(), "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL", "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"]);
  if (!tx.instructions.every((i) => allowed.has(i.programId.toBase58()))) throw new RangeError("Transaction not allowed.");
  if (!tx.feePayer || !tx.signatures.some((s) => s.publicKey.equals(tx.feePayer!) && s.signature)) throw new RangeError("Transaction is not signed by its fee payer.");
  const sig = await conn.sendRawTransaction(tx.serialize(), { skipPreflight: false });
  await conn.confirmTransaction(sig, "confirmed");
  return sig;
}

// ── faucet: test dollars and a little devnet SOL for a burner ──

const lastDrip = new Map<string, number>();
const DRIPS_PER_HOUR = 30;
const FAUCET_FLOOR_SOL = 0.2; // below this the faucet stops; market creation may use the rest
const CREATE_FLOOR_SOL = 0.08; // one market's rent plus fees, with margin
const dripLog: number[] = [];

async function assertPublisherReserve(conn: Connection, floorSol: number, message: string): Promise<void> {
  const lamports = await conn.getBalance(publisher().publicKey);
  if (lamports < floorSol * 1e9) throw new RangeError(message);
}

export async function faucet(ownerB58: string, ip: string): Promise<{ signature: string; tusd: number; sol: number }> {
  const owner = new PublicKey(ownerB58);
  const now = Date.now();
  for (const k of [ownerB58, `ip:${ip}`]) if (now - (lastDrip.get(k) ?? 0) < 10 * 60_000) throw new RangeError("One drip per 10 minutes, please.");
  // Guards for a public demo: each drip costs the publisher ~0.012 SOL, and market rent needs SOL too.
  const recent = dripLog.filter((t) => now - t < 3_600_000);
  if (recent.length >= DRIPS_PER_HOUR) throw new RangeError("The faucet has given out its hourly amount. Try again in a few minutes.");
  const conn = devnet();
  const pub = publisher();
  await assertPublisherReserve(conn, FAUCET_FLOOR_SOL, "The faucet is resting so the demo keeps devnet SOL for new markets.");
  const bal = await conn.getBalance(owner);
  const sol = bal < 5_000_000 ? 0.01 : 0;
  const ata = getAssociatedTokenAddressSync(TUSD_MINT, owner);
  const ixs: Ix[] = [
    createAssociatedTokenAccountIdempotentInstruction(pub.publicKey, ata, owner, TUSD_MINT),
    createMintToInstruction(TUSD_MINT, ata, pub.publicKey, 100 * 10 ** TUSD_DECIMALS),
  ];
  if (sol) ixs.push(SystemProgram.transfer({ fromPubkey: pub.publicKey, toPubkey: owner, lamports: Math.round(sol * 1e9) }));
  const signature = await sendAsPublisher(ixs);
  lastDrip.set(ownerB58, now);
  lastDrip.set(`ip:${ip}`, now);
  dripLog.splice(0, dripLog.length, ...recent, now);
  return { signature, tusd: 100, sol };
}

export async function balances(ownerB58: string): Promise<{ sol: number; tusd: number; yes: number; no: number }> {
  return balancesFor(ownerB58, null);
}

export async function balancesFor(ownerB58: string, pda: string | null): Promise<{ sol: number; tusd: number; yes: number; no: number }> {
  const conn = devnet();
  const owner = new PublicKey(ownerB58);
  const mints: PublicKey[] = [TUSD_MINT];
  if (pda) {
    const acc = await pm().fetchMarket(new PublicKey(pda));
    if (acc) mints.splice(0, 1, acc.collateralMint, acc.yesMint, acc.noMint);
  }
  const atas = mints.map((m) => getAssociatedTokenAddressSync(m, owner));
  const [lamports, infos] = await Promise.all([conn.getBalance(owner), conn.getMultipleParsedAccounts(atas)]);
  const ui = (i: number) => {
    const v = infos.value[i];
    return v && "parsed" in v.data ? Number((v.data.parsed as { info?: { tokenAmount?: { uiAmount?: number } } }).info?.tokenAmount?.uiAmount ?? 0) : 0;
  };
  // `tusd` is the balance of this market's collateral (tUSD or mUSDC); kept under that name for the API.
  return { sol: lamports / 1e9, tusd: ui(0), yes: pda ? ui(1) : 0, no: pda ? ui(2) : 0 };
}

// ── resolve with ListGate's median and publish the evidence ──

export async function resolveMarket(pda: string): Promise<ResolutionRecord> {
  const reg = await registry(true);
  const rec = reg.markets.find((m) => m.pda === pda);
  if (!rec) throw new RangeError("Not a ListGate market.");
  const done = reg.resolutions.get(pda);
  if (done) return done;
  const c = pm();
  const acc = await c.fetchMarket(new PublicKey(pda));
  if (!acc) throw new RangeError("Market not found.");
  const endTs = Number(acc.endTs.toString());
  const now = Math.floor(Date.now() / 1000);
  if (now < endTs + 45) throw new RangeError(`Resolution opens 45 s after the end (in ${endTs + 45 - now} s), so the last candle is final.`);

  const series = await chartClient().ohlcv(rec.pool, "second", 15, 1000, endTs + 15);
  const r = resolveFromCandles(series.candles.map((k) => ({ t: k.t, c: k.c })), endTs, new D(rec.strike));
  const canonical = samplesCanonical(r.samples);
  const samplesHash = sha256Hex(canonical);
  const sources = {
    candles: series.candles.map((k) => ({ t: k.t, c: k.c })),
    endpoint: "coingecko /onchain/networks/solana/pools/{address}/ohlcv/second?aggregate=15",
    candlesReadAt: series.at,
  };

  // Thin data (DECISIONS 2026-12-11, option A): if the pool (almost) stopped trading, the samples reuse one or a few
  // stale candles and the median protects nothing. ListGate then does not resolve; it publishes the refusal and its
  // evidence instead. pm-AMM has no void outcome for a plain market, so the market stays unresolved.
  const thin = candleDataOf(r.samples, 15);
  if (!acc.resolved && isThin(thin, resolverMedian().samplesNeeded.value)) {
    const memo = noResolveMemo({ pda, strike: rec.strike, samples: r.samples, periodSec: 15, spacing: 15 });
    const sig = await sendAsPublisher([memoIx(memo, publisher().publicKey)]);
    regCache = null;
    const evidence = await persistEvidence({
      kind: "resolve",
      canonical,
      summary: { pda, pool: rec.pool, endTs, strike: rec.strike, median: r.median.toFixed(), outcome: "none", reason: "thin_data", candles: thin.distinct, maxAgeSec: thin.maxAgeSec, n: r.samples.length },
      memo,
      signature: sig,
      sources,
    });
    return { pda, median: r.median.toSignificantDigits(8).toFixed(), strike: rec.strike, outcome: "none", refused: { candles: thin.distinct, maxAgeSec: thin.maxAgeSec }, n: r.samples.length, samplesHash, sig, evidence };
  }

  if (!acc.resolved) await c.send.resolveMarket(new PublicKey(pda), r.outcome);
  // v2 (from 11 Dec) keeps the full sha256 of the samples; v1 kept its first 32 hex characters.
  const memo = `tenmon:resolve:v2 pda=${pda} outcome=${r.outcome} median=${r.median.toSignificantDigits(8).toFixed()} strike=${rec.strike} n=${r.samples.length} spacing=15 source=coingecko-15s samples=${samplesHash}`;
  const sig = await sendAsPublisher([memoIx(memo, publisher().publicKey)]);
  regCache = null;
  const evidence = await persistEvidence({
    kind: "resolve",
    canonical,
    summary: { pda, pool: rec.pool, endTs, strike: rec.strike, median: r.median.toFixed(), outcome: r.outcome, n: r.samples.length },
    memo,
    signature: sig,
    sources,
  });
  return { pda, median: r.median.toSignificantDigits(8).toFixed(), strike: rec.strike, outcome: r.outcome, n: r.samples.length, samplesHash, sig, evidence };
}
