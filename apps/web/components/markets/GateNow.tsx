import type { MarketCard } from "@/lib/markets-home";
import type { Regate } from "@/lib/markets";
import { Info } from "./Info";
import { buysPaused, explorer, number, usd, utc } from "./format";

/** How the re-check priced the cost: the headline needs traders on the pool to push a faked price back. */
function basisText(r: Pick<Regate, "basis" | "trades15m">) {
  return r.basis === "active"
    ? `active pool (${r.trades15m} trades in 15 min): assumes traders push a faked price back within seconds`
    : `quiet pool (${r.trades15m} trades in 15 min): priced as if nobody corrects a faked price`;
}

/**
 * "Gate now": the gate re-run on the pool's liquidity and activity now, for an open market. The market was sized
 * at creation; liquidity can leave afterwards (a dumped coin drains its pool) and a pool can go quiet, so ListGate
 * checks again and stops new buys when faking the resolution no longer costs S× what the market can pay out.
 */
export function GateNow({ m }: { m: MarketCard }) {
  if (m.status !== "open") return null;
  const r = m.regate, f = m.flag;
  if (buysPaused(m)) {
    // Flag memos before 8 Dec 03:00 UTC rounded to cents, so a drained pool reads "0.00": show it as under a cent.
    const memoUsd = (s: string) => (Number(s) > 0 ? usd(Number(s)) : "< $0.01");
    const live = r && r.ok === false ? r : null;
    const cost = live ? usd(live.costUsd) : f ? memoUsd(f.cost) : "—";
    const safe = live ? usd(live.safeUsd) : f ? memoUsd(f.safe) : "—";
    const vault = live ? number(Math.round(live.vaultTusd * 100) / 100) : f ? f.vault : "—";
    return <section className="mx-gate-now" data-state="fails" role="status">
      <div className="mx-head"><strong>Gate fails now · new buys stopped</strong>
        <Info label="Gate re-check sources">{live
          ? <>Mainnet pool reserves at slot {live.slot} × CoinGecko quote price, read {utc(Date.parse(live.at) / 1000)}; trade count from CoinGecko. Basis: {basisText(live)}. Cost is a computed estimate (ListGate resolver: 30 samples × 15 s) for the move priced at open ({(live.moveBps / 100).toFixed(0)}%) from today&apos;s price. At stake = the market vault on devnet.</>
          : <>Recorded in ListGate&apos;s flag memo{f?.at ? " at " + utc(f.at) : ""} (mainnet slot {f?.slot}). Cost is a computed estimate at that read.</>}</Info></div>
      <dl className="mx-gate-nums">
        <div><dt>Cost to fake now</dt><dd>{cost}</dd></div>
        <div><dt>At open</dt><dd>${m.cost}</dd></div>
        <div><dt>Largest safe market</dt><dd>{safe}</dd></div>
        <div><dt>At stake</dt><dd>{vault} <small>{m.collateral}</small></dd></div>
      </dl>
      <small>{live?.basis === "quiet" ? "The pool went quiet or lost the liquidity the gate priced." : "The pool lost the liquidity the gate priced."} Sells and claims stay open; the market still resolves by its rule.
        ListGate stops its own buy button; pm-AMM itself is permissionless.{f && <> <a className="mx-link" href={explorer("tx", f.sig)}>Flag memo ↗</a></>}</small>
    </section>;
  }
  if (r) return <div className="mx-gate-now" data-state={r.verdict === "WARN" ? "warn" : "holds"}>
    <small>Gate re-checked {utc(Date.parse(r.at) / 1000).slice(11)} · {r.verdict === "WARN"
      ? <>thin margin · faking it now costs ~{usd(r.costUsd)}, more than the {number(Math.round(r.vaultTusd * 100) / 100)} {m.collateral} at stake but under 3×; buys stay open, ListGate stops them if faking would pay</>
      : <>holds · faking it now costs ~{usd(r.costUsd)}, largest safe market {usd(r.safeUsd)} ≥ {number(Math.round(r.vaultTusd * 100) / 100)} {m.collateral} at stake</>} · {r.basis} pool
      <Info label="Gate re-check sources">Mainnet pool reserves at slot {r.slot} × CoinGecko quote price; trade count from CoinGecko. Basis: {basisText(r)}. Computed estimate (ListGate resolver profile) for the move priced at open ({(r.moveBps / 100).toFixed(0)}%) from today&apos;s price toward the target. Re-checked at most once a minute; ListGate stops new buys when faking would pay (cost below the payout). Near the target any yes/no market is cheap to tip; there the defence is the 30-sample median (16 needed, about 4 minutes), not this check.</Info></small>
  </div>;
  if (m.regateError) return <div className="mx-gate-now" data-state="unknown"><small>{/No applicable scenario/.test(m.regateError)
    ? "Gate re-check: the price is now too far from the target for the gate's cost model, so no cost is shown"
    : "Gate re-check unavailable now · " + m.regateError}</small></div>;
  return null;
}
