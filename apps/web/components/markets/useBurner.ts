"use client";

import { Keypair, Transaction } from "@solana/web3.js";
import { useCallback, useEffect, useRef, useState } from "react";
import { post, readBalances, type Balances } from "./ticket-api";

const KEY = "tenmon-burner-v1";
function loadBurner() {
  const stored = localStorage.getItem(KEY);
  if (stored) return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(stored) as number[]));
  const burner = Keypair.generate();
  localStorage.setItem(KEY, JSON.stringify(Array.from(burner.secretKey)));
  return burner;
}

export function useBurner(pda: string, fixture: boolean) {
  const [burner, setBurner] = useState<Keypair | null>(null);
  const [balances, setBalances] = useState<Balances | null>(null);
  const [at, setAt] = useState<number | null>(null);
  const [error, setError] = useState("");
  const sequence = useRef(0);
  const owner = burner?.publicKey.toBase58() ?? "";
  useEffect(() => {
    if (fixture) return;
    try { setBurner(loadBurner()); }
    catch { setError("Could not open the burner in browser storage."); }
  }, [fixture]);

  const refresh = useCallback(async () => {
    const id = ++sequence.current;
    try {
      const value = await readBalances(pda, owner);
      if (id === sequence.current) {
        setBalances(value); setAt(Date.now()); setError("");
      }
      return value;
    } catch (err) {
      if (id === sequence.current) { setError((err as Error).message); setBalances(null); }
      throw err;
    }
  }, [pda, owner]);

  useEffect(() => {
    if (!owner) return;
    const load = () => void refresh().catch(() => {});
    load();
    const timer = setInterval(load, 15000);
    return () => { clearInterval(timer); sequence.current++; };
  }, [owner, refresh]);

  function sign(tx: string) {
    if (!burner) throw new Error("Burner unavailable.");
    const transaction = Transaction.from(Uint8Array.from(atob(tx), ch => ch.charCodeAt(0)));
    transaction.partialSign(burner);
    return transaction.serialize().toString("base64");
  }

  async function fund() {
    return post<{signature: string}>("/api/wallet", { action: "faucet", owner });
  }
  return { owner, balances, at, error, refresh, sign, fund };
}
