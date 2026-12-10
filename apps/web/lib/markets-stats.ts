// Traction of ListGate Markets, read from Solana devnet (no database): every pm-AMM swap on a market is a
// transaction that touches the market account. A trade is a transaction whose logs say
// "Program log: Instruction: Swap"; its direction and size come from the trader's token-balance changes,
// and the fee from the protocol DAO's collateral account (the DAO receives 50% of pm-AMM's 2% fee).
// Wallets used by the ListGate team for testing are listed below and kept out of the headline numbers.
import "server-only";
import { PROTOCOL_DAO } from "@pm-amm/sdk";
import { PublicKey, type ParsedTransactionWithMeta, type TokenBalance } from "@solana/web3.js";
import { devnetConnection } from "./markets";

/** Team test wallets (publisher and the burners Claude used to test on 7 Dec). Extend with TEAM_WALLETS=a,b,c. */
const TEAM_WALLETS = new Set<string>([
  "6ZRPW2RFyk9Qt8Hvhi61i6ay4HLNxsys1b1CkuB7Rg12",
  "AFKftLkJpL386w8cZYxkM1B4mJF6AAn8URdKToSnDR1d",
  "44wL78CeZ6h5YQeAJU58G98owZ7qcgsktk14GRr9Wxwk",
  "JCHDVEo8zU1u4X699aZB4yNAsqviaG5LmszQcMk9GXoK",
  "7h3TfFEsCVo9v5epazPEZr96qQhfqiiT4Qqz7kC8rKPR",
  "DvQiD7QpcF2CkrhdEtRzsqvds2xTeMnJ1Zt91D6sCo1v",
  "7krf3SmsUourFhmRc1dzXnGZ82YKLkzRt16686AA1bXW",
  "DHnoU4q3vh1zjX9KZ47Q6DNE1r7XFMZKMSSe6PE2SeiP", // Claude's browser burner, T-18 review (7 Dec)
  "3U2pZqeB2GDuVJCALCLCuF3KpfSZrFMgZhjGBtJbYqky", // Claude review burner (stored key), T-19 review onward (8 Dec)
  ...(process.env.TEAM_WALLETS ?? "").split(",").map((s) => s.trim()).filter(Boolean),
]);
export const isTeamWallet = (w: string) => TEAM_WALLETS.has(w);

export interface Fill {
  sig: string;
  t: number; // unix seconds
  trader: string;
  team: boolean;
  kind: "buy" | "sell";
  side: "yes" | "no";
  collateral: number; // spent (buy) or received (sell), in the market's collateral, fee included
  tokens: number; // YES or NO tokens received (buy) or sold (sell)
  yesPrice: number; // average fill price of the trade, expressed as the YES probability (0..1)
  fee: number; // total pm-AMM fee of this trade (2× the DAO's share)
}

export interface MarketStats {
  trades: number; // excluding team wallets
  traders: number; // distinct wallets, excluding team wallets
  volume: number; // collateral, excluding team wallets
  fees: number; // collateral, excluding team wallets
  teamTrades: number;
  lastTradeAt: number | null;
  fills: Fill[]; // every trade (team included, flagged), oldest first
  error?: string; // set when the read failed: the zeros above are then unknown, not confirmed
}

const EMPTY: MarketStats = { trades: 0, traders: 0, volume: 0, fees: 0, teamTrades: 0, lastTradeAt: null, fills: [] };
const cache = new Map<string, { t: number; ttl: number; v: MarketStats }>();

function tokenDelta(tx: ParsedTransactionWithMeta, owner: string, mint: string): number {
  const pick = (list: TokenBalance[] | null | undefined) =>
    (list ?? []).filter((b) => b.owner === owner && b.mint === mint).reduce((a, b) => a + Number(b.uiTokenAmount.uiAmount ?? 0), 0);
  return pick(tx.meta?.postTokenBalances) - pick(tx.meta?.preTokenBalances);
}

export function fillFrom(tx: ParsedTransactionWithMeta, sig: string, mints: { collateral: string; yes: string; no: string }): Fill | null {
  if (!tx.meta || tx.meta.err) return null;
  if (!(tx.meta.logMessages ?? []).includes("Program log: Instruction: Swap")) return null;
  const trader = tx.transaction.message.accountKeys[0]!.pubkey.toBase58();
  const dc = tokenDelta(tx, trader, mints.collateral);
  const dy = tokenDelta(tx, trader, mints.yes);
  const dn = tokenDelta(tx, trader, mints.no);
  const fee = 2 * Math.max(0, tokenDelta(tx, PROTOCOL_DAO.toBase58(), mints.collateral));
  let f: Omit<Fill, "sig" | "t" | "trader" | "team" | "fee"> | null = null;
  if (dc < 0 && (dy > 0 || dn > 0)) {
    const side = dy >= dn ? "yes" : "no";
    const tokens = side === "yes" ? dy : dn;
    const p = -dc / tokens;
    f = { kind: "buy", side, collateral: -dc, tokens, yesPrice: side === "yes" ? p : 1 - p };
  } else if (dc > 0 && (dy < 0 || dn < 0)) {
    const side = dy <= dn ? "yes" : "no";
    const tokens = side === "yes" ? -dy : -dn;
    const p = dc / tokens;
    f = { kind: "sell", side, collateral: dc, tokens, yesPrice: side === "yes" ? p : 1 - p };
  }
  if (!f || !(f.tokens > 0)) return null; // yes↔no swaps and anything else are not counted as volume
  return { sig, t: tx.blockTime ?? 0, trader, team: TEAM_WALLETS.has(trader), fee, ...f, yesPrice: Math.min(1, Math.max(0, f.yesPrice)) };
}

export function summarize(fills: Fill[]): MarketStats {
  const real = fills.filter((f) => !f.team);
  return {
    trades: real.length,
    traders: new Set(real.map((f) => f.trader)).size,
    volume: real.reduce((a, f) => a + f.collateral, 0),
    fees: real.reduce((a, f) => a + f.fee, 0),
    teamTrades: fills.length - real.length,
    lastTradeAt: fills.length ? fills[fills.length - 1]!.t : null,
    fills,
  };
}

/** All trades on one market, oldest first. Settled markets are cached for 10 minutes, open ones for 20 s. */
export async function marketStats(pda: string, mints: { collateral: string; yes: string; no: string }, settled: boolean): Promise<MarketStats> {
  const hit = cache.get(pda);
  if (hit && Date.now() - hit.t < hit.ttl) return hit.v;
  if (!mints.yes || !mints.no) return EMPTY;
  const conn = devnetConnection();
  const sigs = (await conn.getSignaturesForAddress(new PublicKey(pda), { limit: 1000 }, "confirmed")).filter((s) => !s.err).reverse();
  const fills: Fill[] = [];
  for (let i = 0; i < sigs.length; i += 25) {
    const chunk = sigs.slice(i, i + 25);
    const txs = await conn.getParsedTransactions(chunk.map((s) => s.signature), { maxSupportedTransactionVersion: 0, commitment: "confirmed" });
    txs.forEach((tx, j) => {
      const f = tx ? fillFrom(tx, chunk[j]!.signature, mints) : null;
      if (f) fills.push(f);
    });
  }
  const v = summarize(fills);
  cache.set(pda, { t: Date.now(), ttl: settled ? 600_000 : 20_000, v });
  return v;
}

/** Headline numbers across markets: distinct traders are counted once even if they traded several markets. */
export function totalsOf(all: MarketStats[]): { trades: number; traders: number; volume: number; fees: number; teamTrades: number } {
  const fills = all.flatMap((s) => s.fills);
  const s = summarize(fills);
  return { trades: s.trades, traders: s.traders, volume: s.volume, fees: s.fees, teamTrades: s.teamTrades };
}
