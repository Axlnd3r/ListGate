import { D, type CostRange, type Verdict } from "@tenmon/core";
import { COINGECKO_ATTRIBUTION } from "@tenmon/data/coingecko";
import { NotPumpSwapPoolError, PUMPSWAP_PROGRAM_ID } from "@tenmon/data/pumpswap";
import { Computed, SourcedNumber, fmt } from "@/components/SourcedNumber";
import { PublishButton } from "@/components/PublishButton";
import { deps, rpcProvider } from "@/lib/env";
import { BadParamsError, GateSourceError, PROFILE_KINDS, buildGateReport, parseParams, type GateResult } from "@/lib/gate-service";

export const dynamic = "force-dynamic";

const PROFILE_LABEL: Record<string, string> = {
  KEEPER_MEDIAN: "percolator keeper median (26 samples, 7 s apart)",
  SPOT_AT_READ: "spot read in the same transaction (worst case)",
  RESOLVER_MEDIAN: "TenMon pm-AMM resolver median (30 samples, 20 s apart)",
};

const SCENARIO_LABEL: Record<string, string> = {
  A_ATOMIC_BUNDLE: "A · atomic bundle",
  B_LEADER_WINDOW: "B · leader window",
  C_TIMED: "C · timed pushes",
  C_CONTINUOUS: "C · hold against arbitrage",
};

function pct(bps: number) {
  return `${bps / 100}%`;
}

function sentence(v: Verdict, r: CostRange, stakeKind: string) {
  const cost = r.headline.costUsd!;
  const how = SCENARIO_LABEL[r.headline.scenario]!.split(" · ")[1];
  const prize =
    stakeKind === "pm" ? `the market's vault (${fmt(v.rewardUsd, "usd")})` : `${fmt(v.rewardUsd, "usd")} on your position size`;
  if (v.ratio === null) return `Nothing is at stake, so nothing can be stolen: PASS.`;
  return `Moving this oracle ${r.headline.direction === "up" ? "up" : "down"} ${pct(r.targetMoveBps)} costs about ${fmt(cost, "usd")} (cheapest path: ${how}). That move wins ${prize}. Cost is ${v.ratio.toSignificantDigits(3).toFixed()}× the prize; the bar is ${v.safetyFactor.toFixed()}×.`;
}

export default async function PoolPage({
  params,
  searchParams,
}: {
  params: Promise<{ address: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { address } = await params;
  const sp = await searchParams;
  const q = new URLSearchParams();
  q.set("pool", address);
  for (const k of ["profile", "size", "stake", "vault", "strike"]) if (sp[k]) q.set(k, sp[k]!);

  let r: GateResult;
  let profile: string;
  let size: string;
  try {
    const p = parseParams(q);
    profile = p.profile;
    size = p.stake.kind === "perps" ? p.stake.positionLimitUsd : p.stake.vaultUsd;
    r = await buildGateReport(p, deps());
  } catch (e) {
    if (e instanceof NotPumpSwapPoolError) {
      return (
        <div className="card">
          <h1>Not supported in v1</h1>
          <p>{e.message}</p>
          <p className="muted">TenMon v1 prices PumpSwap pools only. No numbers are shown.</p>
        </div>
      );
    }
    if (e instanceof GateSourceError) {
      return (
        <div className="card error">
          <h1>Data source failed: {e.source === "rpc" ? "Solana RPC" : "CoinGecko"}</h1>
          <p>{e.detail}</p>
          <p>No numbers are shown: TenMon never falls back to stale or made-up data.</p>
        </div>
      );
    }
    if (e instanceof BadParamsError) return <p className="card error">{e.message}</p>;
    throw e;
  }

  const { report, crossCheck, details, cgPool } = r;
  const pool = report.input.pool;
  const o = report.overall;
  const worst = report.perTarget.find((p) => p.verdict === o || p.verdict.targetMoveBps === o.targetMoveBps)!;
  const at = pool.baseReserve.at;
  const stakeKind = report.input.stake.kind;
  const priceUsd = pool.quoteReserve.value.div(pool.baseReserve.value).times(pool.quoteUsd.value);

  return (
    <>
      <p className="small muted">
        PumpSwap pool · read at slot {pool.slot} via {rpcProvider()} ·{" "}
        <a href={`https://explorer.solana.com/address/${address}`}>mainnet explorer</a>
      </p>
      <h1>{cgPool?.name ?? "PumpSwap pool"}</h1>
      <p className="mono muted">{address}</p>

      <form className="card inline" method="get">
        <label>
          Oracle that reads this pool
          <select name="profile" defaultValue={profile}>
            {PROFILE_KINDS.map((k) => (
              <option key={k} value={k}>
                {PROFILE_LABEL[k]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Largest position on this market (USD)
          <input name="size" defaultValue={size} inputMode="decimal" style={{ width: 140 }} />
        </label>
        <button type="submit">Recompute</button>
      </form>

      <h2>Verdict</h2>
      <div className="card verdict">
        <div>
          <span className={`v big ${o.verdict}`}>{o.verdict}</span>{" "}
          <span className="muted">
            for a {fmt(new D(size), "usd")} position · oracle: {PROFILE_LABEL[profile]}
          </span>
        </div>
        <div className="sentence">{sentence(o, worst.range, stakeKind)}</div>
        <div>
          Largest safe position: <b><Computed v={o.maxSafeUsd} f="usd" exactness={report.exactness} at={at} /></b>{" "}
          <span className="muted small">(the size at which every target move still costs ≥ {o.safetyFactor.toFixed()}× its prize)</span>
        </div>
        <div className="small muted">
          Overall exactness: <span className={`chip ${report.exactness}`}>{report.exactness}</span> — the weakest label among the
          inputs below. Safety factor S = {o.safetyFactor.toFixed()} is a policy choice, not a prediction.
        </div>
      </div>

      <h2>Per target move</h2>
      <div className="card tablewrap">
        <table>
          <thead>
            <tr>
              <th>Oracle move</th>
              <th>Cheapest attack</th>
              <th className="num">Attack cost</th>
              <th className="num">Prize</th>
              <th className="num">Cost ÷ prize</th>
              <th>Verdict</th>
              <th className="num">Max safe size</th>
            </tr>
          </thead>
          <tbody>
            {report.perTarget.map(({ range, verdict }) => (
              <tr key={range.targetMoveBps}>
                <td>{pct(range.targetMoveBps)}</td>
                <td>
                  {SCENARIO_LABEL[range.headline.scenario]} ({range.headline.direction})
                </td>
                <td className="num"><Computed v={range.headline.costUsd!} f="usd" exactness={range.exactness} at={at} /></td>
                <td className="num"><Computed v={verdict.rewardUsd} f="usd" exactness="exact" at={at} /></td>
                <td className="num">{verdict.ratio ? verdict.ratio.toSignificantDigits(3).toFixed() : "∞"}</td>
                <td><span className={`v ${verdict.verdict}`}>{verdict.verdict}</span></td>
                <td className="num"><Computed v={verdict.maxSafeUsd} f="usd" exactness={range.exactness} at={at} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Every attack path</h2>
      {report.perTarget.map(({ range }) => (
        <details key={range.targetMoveBps} className="card" style={{ marginBottom: 10 }} open={range.targetMoveBps === o.targetMoveBps}>
          <summary>
            {pct(range.targetMoveBps)} move · 8 paths · range {fmt(range.headline.costUsd!, "usd")} – {fmt(range.upper.costUsd!, "usd")} ·
            capital needed {fmt(range.capitalUsd, "usd")}
          </summary>
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Path</th>
                  <th>Dir</th>
                  <th className="num">Cost</th>
                  <th className="num">Pushes</th>
                  <th>Why</th>
                </tr>
              </thead>
              <tbody>
                {range.scenarios.map((s) => (
                  <tr key={s.scenario + s.direction} className={s.applicable ? "" : "na"}>
                    <td>{SCENARIO_LABEL[s.scenario]}</td>
                    <td>{s.direction}</td>
                    <td className="num">{s.costUsd ? <Computed v={s.costUsd} f="usd" exactness={range.exactness} at={at} /> : "n/a"}</td>
                    <td className="num">{s.pushes ?? ""}</td>
                    <td className="small">{s.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ))}

      <h2>Capital needed to move the pool</h2>
      <div className="card tablewrap">
        <table>
          <thead>
            <tr>
              <th>Move</th>
              <th>Direction</th>
              <th className="num">Amount in</th>
              <th className="num">Capital (USD)</th>
            </tr>
          </thead>
          <tbody>
            {report.pushTable.map((pc) => (
              <tr key={pc.direction + pc.moveBps}>
                <td>{pct(pc.moveBps)}</td>
                <td>{pc.direction === "up" ? "up (buy)" : "down (sell)"}</td>
                <td className="num">
                  {fmt(pc.amountIn, "token")} {pc.amountInToken}
                </td>
                <td className="num"><Computed v={pc.capitalUsd} f="usd" exactness={pc.exactness} at={at} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="small muted">Capital is borrowed or flash-loaned and mostly returned; it is not the cost. The cost is what is lost to fees and arbitrage.</p>
      </div>

      <h2>Inputs and assumptions</h2>
      <div className="grid2">
        <div className="card">
          <h3>Pool (one slot)</h3>
          <table>
            <tbody>
              <tr><td>Base reserve</td><td className="num"><SourcedNumber s={pool.baseReserve} f="token" /></td></tr>
              <tr><td>Quote reserve (vault + virtual)</td><td className="num"><SourcedNumber s={pool.quoteReserve} f="token" /></td></tr>
              <tr><td>Quote token price</td><td className="num"><SourcedNumber s={pool.quoteUsd} f="usd" /></td></tr>
              <tr>
                <td>Fee (all in quote)</td>
                <td className="num">
                  <span data-source={pool.fee.source} data-at={`slot ${pool.fee.slot}`} data-exactness={pool.fee.exactness} title={pool.fee.note}>
                    LP {pool.fee.value.lpBps} + other {pool.fee.value.otherBps} bps
                    <span className={`chip ${pool.fee.exactness}`}>{pool.fee.source} · {pool.fee.exactness}</span>
                  </span>
                </td>
              </tr>
              <tr><td>Fee rule</td><td className="num small">{details.feeSelection.branch}{details.feeSelection.canonical ? " (canonical pool)" : ""}</td></tr>
              <tr><td>Virtual quote reserve (raw)</td><td className="num mono">{details.raw.virtualQuoteReserves}</td></tr>
            </tbody>
          </table>
        </div>
        <div className="card">
          <h3>Oracle and policy</h3>
          <table>
            <tbody>
              <tr><td>Samples in window</td><td className="num"><SourcedNumber s={report.input.profile.samplesTotal} text={String(report.input.profile.samplesTotal.value)} /></td></tr>
              <tr><td>Samples attacker must win</td><td className="num"><SourcedNumber s={report.input.profile.samplesNeeded} text={String(report.input.profile.samplesNeeded.value)} /></td></tr>
              <tr><td>Fake price must hold</td><td className="num"><SourcedNumber s={report.input.profile.holdSec} f="sec" /></td></tr>
              <tr><td>Arbitrage closes the gap in</td><td className="num"><SourcedNumber s={report.input.arbCloseSec} f="sec" /></td></tr>
              <tr><td>Bundle tip</td><td className="num"><SourcedNumber s={report.input.bundleTipUsd} f="usd" /></td></tr>
              <tr><td>Safety factor S</td><td className="num"><SourcedNumber s={report.input.safetyFactor} /></td></tr>
            </tbody>
          </table>
          {report.input.profile.samplesTotal.note ? <p className="small muted">{report.input.profile.samplesTotal.note}</p> : null}
        </div>
      </div>

      <h2>Sources and cross-check</h2>
      <div className="card small">
        <p>
          Pool, vaults, mints, PumpSwap GlobalConfig and Pump Fees FeeConfig: one <span className="mono">getMultipleAccounts</span> at
          slot {pool.slot} via {rpcProvider()} (mainnet, read-only). Layout and fee rules: TenMon verify note V-01 (pump-public-docs
          @e244b35, pump-swap-sdk 2.2.0).
        </p>
        <p>
          Quote token USD price{cgPool ? " and pool name" : ""}: <a href={COINGECKO_ATTRIBUTION.url}>{COINGECKO_ATTRIBUTION.text}</a>{" "}
          (on-chain simple token price{cgPool ? " and pool" : ""} endpoints).
        </p>
        {crossCheck ? (
          <p>
            Cross-check, token price: from reserves <SourcedNumber s={crossCheck.rpcPriceUsd} f="usd" /> vs CoinGecko{" "}
            <SourcedNumber s={crossCheck.cgPriceUsd} f="usd" /> → {crossCheck.deviationBps} bps apart. Shown only; it never
            changes the verdict.
          </p>
        ) : (
          <p className="muted">Cross-check unavailable (CoinGecko has no matching pool entry). Price from reserves: {fmt(priceUsd, "usd")}.</p>
        )}
        <p>
          Assumptions hash (sha256 of the canonical inputs): <span className="mono">{report.assumptionsHash}</span>
        </p>
      </div>

      <h2>Publish</h2>
      <PublishButton query={q.toString()} />

      <p className="small muted" style={{ marginTop: 24 }}>
        Program check: pool owner is PumpSwap <span className="mono">{PUMPSWAP_PROGRAM_ID}</span>. JSON of this report:{" "}
        <a href={`/api/gate?${q.toString()}`}>/api/gate</a>
      </p>
    </>
  );
}
