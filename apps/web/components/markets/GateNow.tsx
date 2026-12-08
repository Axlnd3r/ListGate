import type { MarketCard } from "@/lib/markets-home";
import { Info } from "./Info";
import { buysPaused, explorer, number, usd, utc } from "./format";

/**
 * "Gate now": the gate re-run on the pool's liquidity now, for an open market. The market was sized at creation;
 * liquidity can leave afterwards (a dumped coin drains its pool), so TenMon checks again and stops new buys
 * when faking the resolution no longer costs S× what the market can pay out.
 */
export function GateNow({ m }: { m: MarketCard }) {
  if (m.status !== "open") return null;
  const r = m.regate, f = m.flag;
  if (buysPaused(m)) {
    // Flag memos before 8 Dec 03:00 UTC rounded to cents, so a drained pool reads "0.00": show it as under a cent.
    const memoUsd = (s: string) => (Number(s) > 0 ? usd(Number(s)) : "< $0.01");
    const cost = r && r.ok === false ? usd(r.costUsd) : f ? memoUsd(f.cost) : "—";
    const safe = r && r.ok === false ? usd(r.safeUsd) : f ? memoUsd(f.safe) : "—";
    const vault = r && r.ok === false ? number(Math.round(r.vaultTusd * 100) / 100) : f ? f.vault : "—";
    return <section className="mx-gate-now" data-state="fails" role="status">
      <div className="mx-head"><strong>Gate fails now · new buys stopped</strong>
        <Info label="Gate re-check sources">{r && r.ok === false
          ? <>Mainnet pool reserves at slot {r.slot} × CoinGecko quote price, read {utc(Date.parse(r.at) / 1000)}. Cost is a computed estimate (headline scenario, TenMon resolver profile, 30 samples × 15 s). At stake = the market vault on devnet.</>
          : <>Recorded in TenMon&apos;s flag memo{f?.at ? " at " + utc(f.at) : ""} (mainnet slot {f?.slot}). Cost is a computed estimate at that read.</>}</Info></div>
      <dl className="mx-gate-nums">
        <div><dt>Cost to fake now</dt><dd>{cost}</dd></div>
        <div><dt>At open</dt><dd>${m.cost}</dd></div>
        <div><dt>Largest safe market</dt><dd>{safe}</dd></div>
        <div><dt>At stake</dt><dd>{vault} <small>{m.collateral}</small></dd></div>
      </dl>
      <small>The pool lost the liquidity the gate priced. Sells and claims stay open; the market still resolves by its rule.
        TenMon stops its own buy button; pm-AMM itself is permissionless.{f && <> <a className="mx-link" href={explorer("tx", f.sig)}>Flag memo ↗</a></>}</small>
    </section>;
  }
  if (r) return <div className="mx-gate-now" data-state="holds">
    <small>Gate re-checked {utc(Date.parse(r.at) / 1000).slice(11)} · holds · faking it now costs ~{usd(r.costUsd)}, largest safe market {usd(r.safeUsd)} ≥ {number(Math.round(r.vaultTusd * 100) / 100)} {m.collateral} at stake
      <Info label="Gate re-check sources">Mainnet pool reserves at slot {r.slot} × CoinGecko quote price. Computed estimate (headline scenario, TenMon resolver profile). Re-checked at most once a minute; TenMon stops new buys if it fails.</Info></small>
  </div>;
  if (m.regateError) return <div className="mx-gate-now" data-state="unknown"><small>{/No applicable scenario/.test(m.regateError)
    ? "Gate re-check: the price is now too far from the target for the gate's cost model, so no cost is shown"
    : "Gate re-check unavailable now · " + m.regateError}</small></div>;
  return null;
}
