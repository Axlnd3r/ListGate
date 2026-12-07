"use client";
// Burner-wallet trading for one TenMon market (DEVNET). The keypair lives in this browser's localStorage
// and only ever signs devnet transactions that TenMon's server builds; the server relays them.
import { Keypair, Transaction } from "@solana/web3.js";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

const KEY = "tenmon-burner-v1";
const ex = (sig: string) => `https://explorer.solana.com/tx/${sig}?cluster=devnet`;

function loadBurner(): Keypair {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(raw) as number[]));
  } catch {
    /* fall through */
  }
  const kp = Keypair.generate();
  try {
    localStorage.setItem(KEY, JSON.stringify(Array.from(kp.secretKey)));
  } catch {
    /* private mode: the wallet lives for this tab only */
  }
  return kp;
}

/** Live countdown to the market's end; refreshes the server-rendered page when it ends and when resolution opens. */
export function Countdown({ end, resolved }: { end: number; resolved: boolean }) {
  const router = useRouter();
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    if (resolved) return;
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(t);
  }, [resolved]);
  const left = end - now;
  const fired = useRef({ end: left <= 0, open: left <= -46 });
  useEffect(() => {
    if (resolved) return;
    if (left <= 0 && !fired.current.end) { fired.current.end = true; router.refresh(); }
    if (left <= -46 && !fired.current.open) { fired.current.open = true; router.refresh(); }
  }, [left, resolved, router]);
  if (resolved || left <= 0) return <>{new Date(end * 1000).toISOString().slice(11, 16)} UTC</>;
  return <>{Math.floor(left / 60)}m {String(left % 60).padStart(2, "0")}s</>;
}

interface Bal {
  sol: number;
  tusd: number;
  yes: number;
  no: number;
}

export function MarketTrade({ pda, open, ended, resolved, winner }: { pda: string; open: boolean; ended: boolean; resolved: boolean; winner: "yes" | "no" | null }) {
  const [kp, setKp] = useState<Keypair | null>(null);
  const [bal, setBal] = useState<Bal | null>(null);
  const [amount, setAmount] = useState("10");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; sig?: string } | null>(null);
  const router = useRouter();

  useEffect(() => setKp(loadBurner()), []);
  const owner = kp?.publicKey.toBase58() ?? "";

  const refresh = useCallback(async () => {
    if (!owner) return;
    try {
      const r = await fetch(`/api/wallet?owner=${owner}&pda=${pda}`, { cache: "no-store" });
      if (r.ok) setBal((await r.json()) as Bal);
    } catch {
      /* keep */
    }
  }, [owner, pda]);
  useEffect(() => {
    void refresh();
    const t = setInterval(refresh, 15_000);
    return () => clearInterval(t);
  }, [refresh]);

  async function call(label: string, fn: () => Promise<{ text: string; sig?: string }>) {
    setBusy(label);
    setMsg(null);
    try {
      const r = await fn();
      setMsg({ ok: true, ...r });
      await refresh();
      router.refresh(); // re-read the market: the YES price moves after a trade
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }

  async function post(url: string, body: unknown) {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = (await r.json()) as Record<string, unknown>;
    if (!r.ok) throw new Error(String(j.error ?? r.status));
    return j;
  }

  async function signAndSend(b64: string): Promise<string> {
    // Browsers have no global Buffer: decode with atob; web3.js returns its own Buffer from serialize().
    const tx = Transaction.from(Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0)));
    tx.partialSign(kp!);
    const j = await post("/api/wallet", { action: "send", tx: tx.serialize().toString("base64") });
    return String(j.signature);
  }

  const faucet = () =>
    call("faucet", async () => {
      const j = await post("/api/wallet", { action: "faucet", owner });
      return { text: `Received ${j.tusd} tUSD${Number(j.sol) ? ` and ${j.sol} SOL for fees` : ""}.`, sig: String(j.signature) };
    });

  const trade = (side: "yes" | "no") =>
    call(side, async () => {
      const amt = Number(amount);
      const j = await post(`/api/markets/${pda}`, { action: "trade", owner, side, amount: amt });
      const sig = await signAndSend(String(j.tx));
      return { text: `Bought about ${Number(j.quote).toFixed(2)} ${side.toUpperCase()} for ${amt} tUSD.`, sig };
    });

  const claim = () =>
    call("claim", async () => {
      const j = await post(`/api/markets/${pda}`, { action: "claim", owner });
      return { text: "Winnings claimed.", sig: await signAndSend(String(j.tx)) };
    });

  const resolve = () =>
    call("resolve", async () => {
      const j = (await post(`/api/markets/${pda}`, { action: "resolve" })) as { resolution: { outcome: string; median: string; sig: string } };
      return { text: `Resolved ${j.resolution.outcome.toUpperCase()}: median $${j.resolution.median} over 30 samples.`, sig: j.resolution.sig };
    });

  const noFunds = (bal?.tusd ?? 0) < Number(amount || 0);

  return (
    <div className="mt">
      <div className="mt-wallet">
        <div>
          <div className="label sm muted">Your burner wallet · devnet</div>
          <div className="mono xs" title={owner}>{owner ? `${owner.slice(0, 6)}…${owner.slice(-6)}` : "…"}</div>
        </div>
        <div className="mt-bal">
          <span>{bal ? bal.tusd.toFixed(2) : "…"} <em>tUSD</em></span>
          <span>{bal ? bal.yes.toFixed(2) : "…"} <em>YES</em></span>
          <span>{bal ? bal.no.toFixed(2) : "…"} <em>NO</em></span>
        </div>
        <button className="btn ghost" onClick={faucet} disabled={!!busy || !owner}>
          {busy === "faucet" ? "Sending…" : "Get 100 test tUSD"}
        </button>
      </div>

      {open ? (
        <div className="mt-trade">
          <label className="label sm muted" htmlFor="amt">Amount (tUSD)</label>
          <div className="mt-row">
            <input id="amt" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))} inputMode="decimal" />
            <button className="yesb" onClick={() => trade("yes")} disabled={!!busy || noFunds}>{busy === "yes" ? "Buying…" : "Buy YES"}</button>
            <button className="nob" onClick={() => trade("no")} disabled={!!busy || noFunds}>{busy === "no" ? "Buying…" : "Buy NO"}</button>
          </div>
          {noFunds ? <p className="xs muted">Get test tUSD first. It is free and has no value.</p> : null}
        </div>
      ) : null}

      {ended && !resolved ? (
        <div className="mt-trade">
          <p className="small fg2" style={{ marginTop: 0 }}>The market has ended. Anyone can ask TenMon to resolve it: the median of the coin&apos;s price at 30 times, 15 s apart, before the end.</p>
          <button className="cbtn-lite" onClick={resolve} disabled={!!busy}>{busy === "resolve" ? "Resolving…" : "Resolve with TenMon"}</button>
        </div>
      ) : null}

      {resolved ? (
        <div className="mt-trade">
          <p className="small fg2" style={{ marginTop: 0 }}>Resolved <b>{winner ? winner.toUpperCase() : "?"}</b>. Winning tokens redeem for 1 tUSD each.</p>
          <button className="cbtn-lite" onClick={claim} disabled={!!busy || !bal || (winner === "yes" ? bal.yes : bal.no) <= 0}>
            {busy === "claim" ? "Claiming…" : "Claim winnings"}
          </button>
        </div>
      ) : null}

      {msg ? (
        <p className={`mt-msg ${msg.ok ? "ok" : "bad"}`}>
          {msg.text}{" "}
          {msg.sig ? (
            <a href={ex(msg.sig)} target="_blank" rel="noreferrer">
              view tx
            </a>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}
