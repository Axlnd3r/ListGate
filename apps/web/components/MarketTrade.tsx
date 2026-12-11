"use client";

import { useState, useRef, useId } from "react";
import { useRouter } from "next/navigation";
import type { MarketCard } from "@/lib/markets-home";
import { buysPaused, explorer, number, pct, utc } from "./markets/format";
import { Info } from "./markets/Info";
import { useBurner } from "./markets/useBurner";
import { useQuote } from "./markets/useQuote";
import { post, readQuote, type Kind, type Side } from "./markets/ticket-api";
import type { Quote } from "@/lib/markets";

const pause = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

function QuoteLine({ quote, error, side, valid }: { quote?: Quote; error?: string; side: Side; valid: boolean }) {
  if (error) return <div className="mx-note" role="status">{side.toUpperCase()} quote unavailable · {error}</div>;
  if (!quote) return <div className="mx-note">{valid ? `Reading ${side.toUpperCase()} quote…` : "Enter a positive amount."}</div>;
  const unit = quote.kind === "buy" ? side.toUpperCase() : quote.collateral;
  return <div className="mx-quote">
    <div className="mx-head"><span>Est. received</span><strong>{number(quote.out)} {unit}</strong></div>
    <div className="mx-head"><span>Minimum at quote</span><span>{number(quote.minOut)} {unit}</span></div>
    <div className="mx-head"><span>Fee</span><span>{number(quote.fee)} {quote.collateral}</span></div>
    {quote.yesAfter !== null && <div className="mx-head"><span>YES after buy</span><span>{pct(quote.yesAfter)}</span></div>}
    <small>Computed · approx · expires {utc(quote.expiresAt).slice(11)}</small>
  </div>;
}

type Action = Kind | "claim" | "resolve" | "faucet";
export function MarketTrade({ market: m, compact = false, fixture = false, at }: { market: MarketCard; compact?: boolean; fixture?: boolean; at: string }) {
  const wallet = useBurner(m.pda, fixture);
  const paused = buysPaused(m);
  const [side, setSide] = useState<Side>("yes");
  const [kind, setKind] = useState<Kind>(paused ? "sell" : "buy");
  const [input, setInput] = useState("1");
  const [phase, setPhase] = useState("");
  const [message, setMessage] = useState("");
  const [signature, setSignature] = useState("");
  const [revision, setRevision] = useState(0);
  const [uncertain, setUncertain] = useState(false);
  const lock = useRef(false);
  const router = useRouter();
  const id = useId();
  const open = m.status === "open";
  const valid = Number.isFinite(Number(input)) && Number(input) > 0;
  const selected = useQuote(m.pda, kind, side, input, open && !phase, revision);
  const other = useQuote(m.pda, "buy", "no", input, open && compact && !phase, revision);
  const disabled = !!phase || fixture || !wallet.owner || uncertain;
  const unit = kind === "buy" ? m.collateral : side.toUpperCase();
  const available = wallet.balances?.[kind === "buy" ? "tusd" : side];
  const url = `/api/markets/${m.pda}`;

  async function act(action: Action, outcome: Side = side) {
    if (lock.current || disabled) return;
    lock.current = true;
    setMessage(""); setSignature(""); setPhase("Preparing");
    let submitted = false;
    try {
      if (action === "resolve") {
        const { resolution } = await post<{resolution: {sig: string; outcome: string}}>(url, { action });
        setSignature(resolution.sig); setMessage(resolution.outcome === "none" ? "Not resolved: the data in the sampling window was too thin" : "Resolved " + resolution.outcome.toUpperCase());
      } else if (action === "faucet") {
        setPhase("Funding");
        const result = await wallet.fund();
        setSignature(result.signature); setMessage("Funding confirmed.");
      } else {
        let before = await wallet.refresh();
        const amount = Number(input);
        if (action === "buy" && before.tusd < amount && compact && m.collateral === "tUSD") {
          setPhase("Funding");
          await wallet.fund();
          const deadline = Date.now() + 30_000;
          while (before.tusd < amount && Date.now() < deadline) {
            await pause(2000);
            before = await wallet.refresh();
          }
        }
        const shown = outcome === side ? selected?.quote : other?.quote;
        if (action !== "claim") {
          if (!valid) throw new Error("Enter a positive amount.");
          if (amount > (action === "buy" ? before.tusd : before[outcome])) throw new Error("Available balance is below the requested amount.");
          setPhase("Refreshing quote");
          const fresh = await readQuote(m.pda, action, outcome, input);
          if (!shown || fresh.out < shown.minOut) throw new Error("Quote changed. Review the refreshed price before trading.");
        }
        setPhase("Signing");
        const built = await post<{tx: string; quote?: number}>(url, { action, owner: wallet.owner, ...(action === "claim" ? {} : { side: outcome, amount }) });
        if (action !== "claim" && (built.quote === undefined || !shown || built.quote < shown.minOut)) {
          throw new Error("Transaction estimate changed. Review the refreshed quote.");
        }
        const tx = wallet.sign(built.tx);
        setPhase("Confirming");
        submitted = true;
        const result = await post<{signature: string}>("/api/wallet", { action: "send", tx });
        if (!result.signature) throw new Error("Confirmation signature unavailable.");
        submitted = false;
        setSignature(result.signature);
        setMessage("Confirmed. Refreshing balances…");
        try {
          const after = await wallet.refresh();
          const diffs = (["tusd", "yes", "no"] as const).filter(k => after[k] !== before[k]).map(k => {
            const delta = after[k] - before[k];
            return (delta > 0 ? "+" : "") + number(delta) + " " + (k === "tusd" ? m.collateral : k.toUpperCase());
          });
          setMessage(diffs.length ? "Confirmed · " + diffs.join(" / ") : "Confirmed. Balance change pending.");
        } catch { setMessage("Confirmed. Balance update unavailable."); }
      }
      if (action === "faucet") await wallet.refresh().catch(() => {});
      router.refresh();
    } catch (err) {
      const reason = (err as Error).message;
      if (submitted) {
        setUncertain(true);
        setMessage("Confirmation unknown · " + reason + " · Check the burner’s transaction history before trading again.");
        await wallet.refresh().catch(() => {});
        router.refresh();
      } else setMessage(reason);
    } finally {
      lock.current = false;
      setPhase(""); setRevision(v => v + 1);
    }
  }

  return <section className="mx-ticket" aria-label="Trade ticket">
    <div className="mx-head"><h2>{compact ? "Quick trade" : "Trade ticket"}</h2><small>Devnet · test dollars ({m.collateral})<Info label="Trade ticket prices and amounts">Side prices are computed from devnet reserves, rounded to cents at {utc(Date.parse(at)/1000)}. Presets set the collateral amount. Quotes include their own expiry.</Info></small></div>
    {open && <>
      {!compact && <>
        <div className="mx-controls">{(["buy", "sell"] as const).map(k => <button disabled={!!phase || (k === "buy" && paused)} aria-pressed={kind === k} onClick={() => setKind(k)} key={k}>{k === "buy" ? "Buy" : "Sell"}</button>)}</div>
        <div className="mx-controls mx-sides">{(["yes", "no"] as const).map(s => <button disabled={!!phase} aria-pressed={s === side} onClick={() => setSide(s)} key={s}>{s === side ? "✓ " : ""}{s.toUpperCase()} <b>{m.yesPrice === null ? "—" : (s === "yes" ? Math.round(m.yesPrice * 100) : 100 - Math.round(m.yesPrice * 100)) + "¢"}</b></button>)}</div>
        <div className="mx-amount-field"><label htmlFor={id}>Amount ({unit})</label><div className="mx-input">
          <input id={id} disabled={!!phase} inputMode="decimal" value={input} onChange={e => setInput(e.target.value)} />
          {kind === "sell" && <button disabled={available === undefined || !!phase} onClick={() => setInput(String(available))}>Max</button>}</div></div>
        {kind === "buy" && <div className="mx-amounts" aria-label="Quick buy amounts">{[1,5,10,25].map(n =>
          <button key={n} type="button" disabled={!!phase} aria-label={`Set amount to ${n} ${m.collateral}`} onClick={() => setInput(String(n))}>{n}</button>)}</div>}
        <small>Available · {available === undefined ? "Unavailable" : number(available) + " " + unit}</small>
      </>}
      <div className="mx-controls">
        <button className="mx-primary" disabled={disabled || !valid || !selected?.quote || (kind === "buy" && paused)} onClick={() => act(kind, side)}>{compact ? "Buy YES" : (kind === "buy" ? "Buy " : "Sell ") + side.toUpperCase()}{compact && ` · 1 ${m.collateral}`}</button>
        {compact && <button disabled={disabled || !other?.quote || paused} onClick={() => act("buy", "no")}>Buy NO · 1 {m.collateral}</button>}
      </div>
      {paused && <small className="mx-paused" role="status">New buys stopped · the gate fails at today&apos;s liquidity. Sells stay open.</small>}
      <div className={compact ? "mx-quote-pair" : ""}><QuoteLine {...selected} side={side} valid={valid}/>
        {compact && <QuoteLine {...other} side="no" valid={true}/>}</div>
      {(selected?.error || other?.error) && <button onClick={() => setRevision(v => v + 1)}>Refresh quote</button>}
    </>}
    {m.status === "awaiting" && (m.resolution?.outcome === "none"
      ? <p>Not resolved. The pool (almost) stopped trading before the end, so the 30 samples rest on {m.resolution.refused?.candles ?? "too few"} CoinGecko candle(s) and the median protects nothing. ListGate does not pick a winner on that; pm-AMM has no void outcome, so this market stays unresolved.</p>
      : <><p>The keeper can resolve this market 45 s after expiry.</p><button disabled={disabled} onClick={() => act("resolve")}>Resolve with ListGate</button></>)}
    {m.resolved && <><p>Resolved · {m.winner?.toUpperCase() ?? "Outcome unavailable"}</p>
      {m.winner && wallet.balances && (wallet.balances[m.winner] > 0 ? <button className="mx-primary" disabled={disabled} onClick={() => act("claim")}>Claim winnings</button> : <small>No winning tokens in this burner.</small>)}</>}
    {fixture && <small>Recorded snapshot · trading disabled</small>}
    {!compact && <div className="mx-wallet"><strong>Burner wallet</strong>
      {wallet.owner && <a href={explorer("address", wallet.owner)}>{wallet.owner} ↗</a>}
      {wallet.balances && <p>{number(wallet.balances.tusd)} {m.collateral} · {number(wallet.balances.yes)} YES · {number(wallet.balances.no)} NO · {number(wallet.balances.sol)} SOL</p>}
      {wallet.at && <small>Devnet RPC · rounded · {utc(wallet.at / 1000)}</small>}
      {!fixture && !wallet.balances && !wallet.error && <small>Reading balances…</small>}
      {m.collateral === "tUSD" && <button className="mx-faucet" disabled={disabled} onClick={() => act("faucet")}>Get 100 test tUSD</button>}
    </div>}
    {wallet.error && <small role="status">Burner · {wallet.error}</small>}
    <div role="status" aria-live="polite">{phase ? phase + "…" : message}
      {signature && <a className="mx-link" href={explorer("tx", signature)}> View transaction ↗</a>}
      {uncertain && <a className="mx-link" href={explorer("address", wallet.owner)}> Burner history ↗</a>}
    </div>
  </section>;
}
