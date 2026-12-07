// Devnet publication of a verdict (DECISIONS 2026-12-07: SPL Memo replaces the Anchor board for 8 Dec).
// The memo carries the assumptions hash, so anyone holding the canonical inputs can check
// sha256(inputs) == hash, and see when and by which key the verdict was written. DEVNET ONLY.
import "server-only";
import {
  Connection,
  Keypair,
  PublicKey,
  Transaction,
  TransactionInstruction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import type { GateReport, ProfileKind } from "@tenmon/core";

export const MEMO_PROGRAM_ID = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");

export function memoText(report: GateReport, profile: ProfileKind): string {
  const o = report.overall;
  return [
    "tenmon:v1",
    `verdict=${o.verdict}`,
    `hash=${report.assumptionsHash}`,
    `pool=${report.input.pool.address}`,
    `slot=${report.input.pool.slot}`,
    `profile=${profile}`,
    `target_bps=${o.targetMoveBps}`,
    `max_safe_usd=${o.maxSafeUsd.toFixed(2)}`,
    `S=${o.safetyFactor.toFixed()}`,
  ].join(" ");
}

export function publisher(): Keypair {
  const raw = process.env.PUBLISHER_SECRET_KEY;
  if (!raw) throw new Error("Publishing is not configured (PUBLISHER_SECRET_KEY is missing).");
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(raw) as number[]));
}

export function publisherAddress(): string | null {
  try {
    return publisher().publicKey.toBase58();
  } catch {
    return null;
  }
}

export async function publishMemo(text: string): Promise<{ signature: string; publisher: string }> {
  const url = process.env.DEVNET_RPC_URL;
  if (!url || !/devnet/.test(url)) throw new Error("DEVNET_RPC_URL must point to devnet.");
  const conn = new Connection(url, "confirmed");
  const kp = publisher();
  const ix = new TransactionInstruction({ programId: MEMO_PROGRAM_ID, keys: [{ pubkey: kp.publicKey, isSigner: true, isWritable: false }], data: Buffer.from(text, "utf8") });
  const signature = await sendAndConfirmTransaction(conn, new Transaction().add(ix), [kp], { commitment: "confirmed" });
  return { signature, publisher: kp.publicKey.toBase58() };
}

export const explorerTx = (sig: string) => `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
export const explorerAddress = (a: string) => `https://explorer.solana.com/address/${a}?cluster=devnet`;
