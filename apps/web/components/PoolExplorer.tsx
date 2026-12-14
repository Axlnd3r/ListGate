"use client";
import { D, type ProfileKind, type GateReport } from "@tenmon/core";
import { useMemo, useState } from "react";
import { usd } from "@/lib/fmt";
import { PROFILE_LONG, PROFILE_SHORT, SAFETY, evaluate, profileOf } from "@/lib/snapshot";
import { coinBands, coinIsQuote, type Band } from "@/lib/coin";
import { LiveChart } from "./LiveChart";

const TARGETS = [500, 1000, 2500];
const CURVE = [50, 100, 200, 300, 500, 750, 1000, 1500, 2000, 2500, 3500, 5000];
const PROFILES: ProfileKind[] = ["KEEPER_MEDIAN", "SPOT_AT_READ", "RESOLVER_MEDIAN"];
// Single-accent chart: the active oracle is blue, the others are grey; the prize line is white.
const ACTIVE = "#63a1ff";
const IDLE = "#454647";
const PATH_LABEL: Record<string, string> = {
  A_ATOMIC_BUNDLE: "Atomic bundle",
  B_LEADER_WINDOW: "Leader window",
  C_TIMED: "Timed pushes",
  C_CONTINUOUS: "Hold vs arbitrage",
};

export function PoolExplorer({ report, simulatedDepth }: { report: GateReport; simulatedDepth: boolean }) {
  const { pool, profile: { kind: profile }, stake } = report.input;
  const sizeD = stake.kind === "perps" ? stake.positionLimitUsd.value : stake.vaultUsd.value;
  const [target, setTarget] = useState(1000);
  const sel = report.perTarget[TARGETS.indexOf(target)]!;
  const head = sel.range.headline;
  // Low case: nobody trades against the push, so holding costs only the round trip (= one atomic bundle).
  const low = evaluate(pool, "SPOT_AT_READ", target, sizeD).range.headline.costUsd!;

  const curves = useMemo(
    () =>
      Object.fromEntries(
        PROFILES.map((k) => [k, CURVE.map((m) => evaluate(pool, k, m, new D(1)).range.headline.costUsd!.toNumber())]),
      ) as Record<ProfileKind, number[]>,
    [pool],
  );

  const quoteDepth = pool.quoteReserve.value.times(pool.quoteUsd.value);

  // Bands on the live chart, in the coin's terms: the cheapest push for each move under this oracle.
  const bands = useMemo<Band[]>(() => {
    if (simulatedDepth) return [];
    const ranges = new Map([500, 1000, 2500].map((m) => [m, evaluate(pool, profile, m, new D(1)).range]));
    return coinBands((m, dir) => {
      let best: import("@tenmon/core").Decimal | null = null;
      for (const s of ranges.get(m)!.scenarios) if (s.direction === dir && s.applicable && s.costUsd && (!best || s.costUsd.lt(best))) best = s.costUsd;
      return best ? usd(best) : null;
    }, coinIsQuote(pool.baseMint, pool.quoteMint));
  }, [pool, profile, simulatedDepth]);

  return (
    <>
      <h3 style={{ marginTop: 28 }}>{PROFILE_SHORT[profile]} · {simulatedDepth ? "Simulated depth" : "Pool snapshot"}</h3>
      <p className="xs muted">{PROFILE_LONG[profile]}</p>
      <div className="card answer" style={{ marginTop: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <span className="lbl">Cost to fake this price</span>
          <div className="seg">
            {TARGETS.map((m) => (
              <button key={m} className={m === target ? "on" : ""} onClick={() => setTarget(m)}>
                {head.direction === "down" ? "−" : "+"}
                {m / 100}%
              </button>
            ))}
          </div>
        </div>
        <div className={`huge ${sel.verdict.verdict}`} data-source="computed" data-exactness={sel.range.exactness}>
          {usd(head.costUsd!)}
        </div>
        <div className="fg2" style={{ fontSize: 15 }}>
          Cheapest path: <b>{PATH_LABEL[head.scenario]}</b> ({head.direction})
          {head.pushes ? <> · {head.pushes} pushes</> : null}
          {profile !== "SPOT_AT_READ" ? <> · hold {profileOf(profile).holdSec.value.toFixed()} s</> : null}
        </div>
        {profile !== "SPOT_AT_READ" ? (
          <div className="small" style={{ marginTop: 10, color: "var(--fg2)" }}>
            Low case, if nobody corrects the price: <b>{usd(low)}</b>. The correction time is assumed.
          </div>
        ) : null}
        <div className="small muted" style={{ marginTop: 10 }}>
          Capital to move it (borrowed, mostly returned): {usd(sel.range.capitalUsd)} · quote depth {usd(quoteDepth)}
        </div>
        <div className="paths" style={{ marginTop: 18 }}>
          {sel.range.scenarios
            .filter((s) => s.direction === head.direction)
            .map((s) => (
              <div key={s.scenario} className={`path ${s === head ? "cheapest" : ""} ${s.applicable ? "" : "na"}`} title={s.reason}>
                <div className="t">{PATH_LABEL[s.scenario]}</div>
                <div className="c">{s.costUsd ? usd(s.costUsd) : "n/a"}</div>
                <div className="w">{s.applicable ? (s.pushes ? `${s.pushes} push${s.pushes > 1 ? "es" : ""}` : "one shot") : "not possible for this oracle"}</div>
              </div>
            ))}
        </div>
      </div>

      {!simulatedDepth && <section style={{ paddingBottom: 0, paddingTop: 16 }}>
        <div className="card">
          <LiveChart pool={pool.address} bands={bands} />
        </div>
      </section>}

      <section style={{ paddingBottom: 0, paddingTop: 16 }}>
        <div className="card">
          <div className="sechead" style={{ marginBottom: 4 }}>
            <div>
              <h2 style={{ fontSize: 18 }}>Where it breaks</h2>
              <p className="small">
                Attack cost per oracle vs. {SAFETY.toFixed()}× the prize of a {usd(sizeD)} market. Shaded areas fall below the required margin.
              </p>
            </div>
          </div>
          <Chart curves={curves} active={profile} prizePerMove={sizeD.times(SAFETY)} />
        </div>
      </section>
    </>
  );
}

function Chart({ curves, active, prizePerMove }: { curves: Record<ProfileKind, number[]>; active: ProfileKind; prizePerMove: import("@tenmon/core").Decimal }) {
  const W = 860, H = 300, L = 58, R = 16, T = 14, B = 34;
  const xs = CURVE.map((m) => m / 10_000);
  const prize = CURVE.map(m => prizePerMove.times(m).div(10_000).toNumber());
  const all = [...Object.values(curves).flat(), ...prize].filter((v) => v > 0);
  const yMin = Math.max(0.01, Math.min(...all) / 2);
  const yMax = Math.max(...all) * 2;
  const lx = (u: number) => L + ((Math.log10(u) - Math.log10(xs[0]!)) / (Math.log10(xs[xs.length - 1]!) - Math.log10(xs[0]!))) * (W - L - R);
  const ly = (v: number) => T + (1 - (Math.log10(Math.max(v, yMin)) - Math.log10(yMin)) / (Math.log10(yMax) - Math.log10(yMin))) * (H - T - B);
  const line = (ys: number[]) => ys.map((y, i) => `${i ? "L" : "M"}${lx(xs[i]!).toFixed(1)},${ly(y).toFixed(1)}`).join(" ");
  const costA = curves[active];
  const aboveCost = `${line(costA)} L${lx(xs[xs.length - 1]!)},${T} L${lx(xs[0]!)},${T} Z`;
  const underPrize = `${line(prize)} L${lx(xs[xs.length - 1]!)},${H - B} L${lx(xs[0]!)},${H - B} Z`;
  const ticksY: number[] = [];
  for (let e = Math.ceil(Math.log10(yMin)); e <= Math.floor(Math.log10(yMax)); e++) ticksY.push(10 ** e);
  const ticksX = [0.005, 0.01, 0.02, 0.05, 0.1, 0.25, 0.5];

  return (
    <>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Attack cost versus prize by oracle move">
        <defs>
          <clipPath id="above">
            <path d={aboveCost} />
          </clipPath>
        </defs>
        {ticksY.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={ly(v)} y2={ly(v)} stroke="#1d1e21" />
            <text x={L - 8} y={ly(v) + 4} fill="#6a6b6c" fontSize="11" textAnchor="end" fontFamily="var(--mono)">
              {usd(new D(v))}
            </text>
          </g>
        ))}
        {ticksX.map((u) => (
          <text key={u} x={lx(u)} y={H - 10} fill="#6a6b6c" fontSize="11" textAnchor="middle" fontFamily="var(--mono)">
            {u * 100}%
          </text>
        ))}
        <path d={underPrize} fill="rgba(99,161,255,0.14)" clipPath="url(#above)" />
        {PROFILES.filter((k) => k !== active).map((k) => (
          <path key={k} d={line(curves[k])} fill="none" stroke={IDLE} strokeWidth="1.5" strokeOpacity="0.9" strokeDasharray="4 4" />
        ))}
        <path d={line(costA)} fill="none" stroke={ACTIVE} strokeWidth="2.5" />
        <path d={line(prize)} fill="none" stroke="#f9f9f9" strokeWidth="1.5" strokeDasharray="6 4" />
      </svg>
      <div className="legend">
        {PROFILES.map((k) => (
          <span key={k} style={{ opacity: k === active ? 1 : 0.55 }}>
            <i style={{ background: k === active ? ACTIVE : IDLE }} />
            {PROFILE_SHORT[k]} cost
          </span>
        ))}
        <span>
          <i style={{ background: "#f9f9f9" }} />
          {SAFETY.toFixed()}× prize
        </span>
        <span className="muted">x: oracle move · y: USD (log)</span>
      </div>
    </>
  );
}

