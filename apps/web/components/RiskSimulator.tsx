"use client";

import { D, flipPoints, parseGateInput, passingCents, type GateReport, type ProfileKind } from "@tenmon/core";
import { useDeferredValue, useMemo, useState } from "react";
import { flipParts } from "@/lib/flips";
import { centsUsd, limitUsd, usd } from "@/lib/fmt";
import { positionAmount, publishQuery, simulate, SIZE_LIMIT } from "@/lib/simulation";
import { PROFILE_SHORT } from "@/lib/snapshot";
import { PoolExplorer } from "./PoolExplorer";
import { PublishButton } from "./PublishButton";
import styles from "./RiskSimulator.module.css";

const profiles: ProfileKind[] = ["KEEPER_MEDIAN", "SPOT_AT_READ", "RESOLVER_MEDIAN"];

function Result({ report, setAmount }: { report: GateReport; setAmount: (value: string) => void }) {
  const { overall: v, input } = report;
  const deferred = useDeferredValue(report);
  const flips = useMemo(() => flipParts(flipPoints(deferred.input, deferred)), [deferred]);
  const weakest = report.perTarget.find(p => p.verdict.targetMoveBps === v.targetMoveBps)!;
  const cost = weakest.range.headline.costUsd!;
  const margin = v.rewardUsd.times(v.safetyFactor);
  const scale = D.max(cost, margin);
  const cap = passingCents(v.maxSafeUsd);
  const bars = [
    { label: "Cost to move the price", amount: cost },
    { label: "Potential payout", amount: v.rewardUsd },
    { label: `PASS requires ${v.safetyFactor.toFixed()}× the payout`, amount: margin },
  ];
  const action = {
    PASS: "The estimated cost meets the required margin.",
    WARN: "The cost covers the payout but falls short of the required margin.",
    FAIL: "The payout exceeds the estimated cost. Reject this size.",
  };
  return (
    <div className={styles.result} data-source="computed" data-exactness={report.exactness} data-at={`slot ${input.pool.slot}`}>
      <div className={styles.row}>
        <span className="label">Weakest move · {v.targetMoveBps / 100}%</span>
        <span className={styles.badge}>computed · {report.exactness}</span>
      </div>
      <div role="status" aria-atomic="true">
        <strong className={styles.verdict}>{v.verdict}</strong>
        <p className={styles.action}>{action[v.verdict]}</p>
      </div>
      {bars.map(({ label, amount }) => (
        <div key={label} className={styles.metric}>
          <div className={styles.row}><span>{label}</span><b title={amount.toFixed()}>{amount.lt(1) ? usd(amount) : centsUsd(amount)}</b></div>
          <div aria-hidden className={styles.track}><i style={{ width: amount.div(scale).times(100).toFixed(3) + "%" }} /></div>
        </div>
      ))}
      <div className={styles.bottom}>
        <div><span className="small muted">Highest passing position</span>
          <strong>{cap.isZero() ? "Below one cent" : limitUsd(cap)}</strong>
        </div>
        {!cap.isZero() && cap.lte(SIZE_LIMIT) && (
          <button className="btn ghost" onClick={() => setAmount(cap.toFixed(2))}>Use PASS limit</button>
        )}
      </div>
      <div className={styles.flips} aria-busy={deferred !== report}>
        <b>What flips it?</b> {deferred === report ? flips.join(" · ") : "Checking thresholds…"}
      </div>
    </div>
  );
}

export function RiskSimulator({ canonical, historical = false }: { canonical: string; historical?: boolean }) {
  const input = useMemo(() => parseGateInput(canonical), [canonical]);
  const initial = input.stake.kind === "perps" ? input.stake.positionLimitUsd.value.toFixed() : "";
  const [amount, setAmount] = useState(initial);
  const initialMax = D.min(SIZE_LIMIT, D.max(2000, new D(initial).times(2)));
  const [max, setMax] = useState(initialMax);
  const [drop, setDrop] = useState(0);
  const [profile, setProfile] = useState(input.profile.kind);
  const report = useMemo(() => simulate(input, amount, drop, profile), [input, amount, drop, profile]);
  const value = report?.input.stake.kind === "perps" ? report.input.stake.positionLimitUsd.value : null;
  const original = drop === 0 && profile === input.profile.kind && value?.eq(initial);
  const query = report && publishQuery(report.input, historical);
  const reset = () => { setAmount(initial); setMax(initialMax); setDrop(0); setProfile(input.profile.kind); };
  function enterAmount(next: string) {
    setAmount(next);
    const parsed = positionAmount(next);
    if (parsed && max.lt(parsed)) setMax(parsed);
  }
  return (
    <>
      <div className={styles.shell} data-at={`slot ${input.pool.slot}`}>
        <div className={styles.controls} data-source="manual" data-exactness="exact">
          <div className={styles.row}>
            <label htmlFor="risk-size" className="label">Position limit · USD</label>
            <button className={styles.reset} onClick={reset}>↺ Reset</button>
          </div>
          <div className={styles.input}>
            <span>$</span>
            <input id="risk-size" type="text" inputMode="decimal" maxLength={16} value={amount}
              onChange={e => enterAmount(e.target.value)} autoComplete="off" aria-invalid={!report} aria-describedby="size-note" />
            {report && <b className={styles.instant} aria-hidden>{report.overall.verdict}</b>}
          </div>
          <div id="size-note" className="small fg2">
            {!report ? "Enter a positive USD amount up to 1 trillion with at most two decimal places." :
              original ? (historical ? "Original devnet record" : "Original pool read") : "Manual simulation on the same snapshot"}
          </div>
          <input type="range" min="0.01" max={max.toFixed(2)} step="0.01" aria-label="Position limit slider"
            value={value?.toFixed() ?? "0.01"} onChange={e => setAmount(e.target.value)} />
          {historical && <div className={styles.presets}>
            {["600", "1000", "2000"].map(n => <button key={n} aria-pressed={value?.eq(n) ?? false}
              onClick={() => setAmount(n)}>{usd(new D(n))}</button>)}
          </div>}
          <div className={styles.depth}>
            <div className={styles.row}><label htmlFor="risk-depth">Liquidity removed</label><b>{drop}%</b></div>
            <input id="risk-depth" type="range" min="0" max="99" value={drop} aria-valuetext={`${drop}% removed`}
              onChange={e => setDrop(Number(e.target.value))} />
            <p>Both reserves shrink together. The starting price stays fixed.</p>
          </div>
          <div className={styles.profiles}>
            <label htmlFor="risk-profile" className="small">Price source</label>
            <select id="risk-profile" value={profile} onChange={e => setProfile(e.target.value as ProfileKind)}>
              {profiles.map(k => <option key={k} value={k}>{PROFILE_SHORT[k]}</option>)}
            </select>
          </div>
          <p className={styles.note}>{profile === "SPOT_AT_READ" ?
            "Spot at read is an untested hypothesis for third-party oracles." :
            "Fast price correction is assumed. PASS is a model threshold, not a guarantee."}</p>
        </div>
        {report ? <Result report={report} setAmount={enterAmount} /> :
          <div className={styles.result} role="status">Enter a valid position to calculate a verdict.</div>}
      </div>
      <div className={styles.sources}>
        <span>Solana RPC · slot {input.pool.slot} · {input.pool.baseReserve.exactness} reserves
          {" / "}CoinGecko quote · {input.pool.quoteUsd.exactness} · {input.pool.quoteUsd.at.slice(0, 19).replace("T", " ")} UTC</span>
        <a href="https://www.coingecko.com/en/api">Data provided by CoinGecko</a>
      </div>
      {!historical && report && <>
        <div className="card" style={{ marginTop: 16 }}>
          <h3>Publish a fresh verdict on devnet</h3>
          {query ? <PublishButton key={query} query={query} /> :
            <p>Simulated liquidity cannot be published. Restore the original depth to publish a fresh read.</p>}
        </div>
        <PoolExplorer report={report} simulatedDepth={drop > 0} />
      </>}
    </>
  );
}
