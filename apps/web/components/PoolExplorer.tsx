"use client";
import { D, type ProfileKind, type Verdict } from "@tenmon/core";
import { useDeferredValue, useMemo, useState } from "react";
import { cardFlips, flipParts } from "@/lib/flips";
import { usd } from "@/lib/fmt";
import { PROFILE_LONG, PROFILE_SHORT, SAFETY, evaluate, fromSnapshot, profileOf, type PoolSnapshot } from "@/lib/snapshot";
import { coinBands, coinIsQuote, type Band } from "@/lib/coin";
import { LiveChart } from "./LiveChart";

const TARGETS = [500, 1000, 2500];
const CURVE = [50, 100, 200, 300, 500, 750, 1000, 1500, 2000, 2500, 3500, 5000];
const PROFILES: ProfileKind[] = ["KEEPER_MEDIAN", "SPOT_AT_READ", "RESOLVER_MEDIAN"];
// Single-accent chart: the active oracle is red, the others are grey; the prize line is white.
const ACTIVE = "#ff453a";
const IDLE = "#565656";
const COLORS: Record<ProfileKind, string> = { KEEPER_MEDIAN: IDLE, SPOT_AT_READ: IDLE, RESOLVER_MEDIAN: IDLE };
const PATH_LABEL: Record<string, string> = {
  A_ATOMIC_BUNDLE: "Atomic bundle",
  B_LEADER_WINDOW: "Leader window",
  C_TIMED: "Timed pushes",
  C_CONTINUOUS: "Hold vs arbitrage",
};

// Slider runs on a log scale from $100 to $1M.
const sizeFromSlider = (x: number) => Math.round(10 ** (2 + (x / 1000) * 4));
const sliderFromSize = (s: number) => Math.round(((Math.log10(Math.max(100, s)) - 2) / 4) * 1000);

function worstOf(vs: Verdict[]): Verdict {
  let w = vs[0]!;
  for (const v of vs) if (v.ratio !== null && (w.ratio === null || v.ratio.lt(w.ratio))) w = v;
  return w;
}

export function PoolExplorer({ snap, initialProfile, initialSize }: { snap: PoolSnapshot; initialProfile: ProfileKind; initialSize: number }) {
  const pool = useMemo(() => fromSnapshot(snap), [snap]);
  const [profile, setProfile] = useState<ProfileKind>(initialProfile);
  const [target, setTarget] = useState(1000);
  const [slider, setSlider] = useState(sliderFromSize(initialSize));
  const size = sizeFromSlider(slider);
  const sizeD = new D(size);

  const perTarget = useMemo(() => TARGETS.map((m) => evaluate(pool, profile, m, sizeD)), [pool, profile, size]); // eslint-disable-line
  const overall = worstOf(perTarget.map((p) => p.v));
  const maxSafe = perTarget.reduce((m, p) => (p.v.maxSafeUsd.lt(m) ? p.v.maxSafeUsd : m), perTarget[0]!.v.maxSafeUsd);
  // What flips the verdict: ~60 re-runs of the gate, so it follows the slider a beat behind instead of blocking it.
  const flipSize = useDeferredValue(size);
  const flips = useMemo(() => flipParts(cardFlips(pool, profileOf(profile), new D(flipSize), TARGETS)), [pool, profile, flipSize]);
  const sel = perTarget[TARGETS.indexOf(target)]!;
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
    const ranges = new Map([500, 1000, 2500].map((m) => [m, evaluate(pool, profile, m, new D(1)).range]));
    return coinBands((m, dir) => {
      let best: import("@tenmon/core").Decimal | null = null;
      for (const s of ranges.get(m)!.scenarios) if (s.direction === dir && s.applicable && s.costUsd && (!best || s.costUsd.lt(best))) best = s.costUsd;
      return best ? usd(best) : null;
    }, coinIsQuote(pool.baseMint, pool.quoteMint));
  }, [pool, profile]);

  return (
    <>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", marginTop: 18 }}>
        <span className="small muted">Oracle reading this pool:</span>
        <div className="seg" role="tablist">
          {PROFILES.map((k) => (
            <button key={k} className={k === profile ? "on" : ""} onClick={() => setProfile(k)}>
              {PROFILE_SHORT[k]}
            </button>
          ))}
        </div>
      </div>
      <p className="xs muted" style={{ margin: "8px 0 0" }}>{PROFILE_LONG[profile]}</p>

      <div className="heroGrid">
        <div className="card answer">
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
          <div className={`huge ${sel.v.verdict}`} data-source="computed" data-exactness={sel.range.exactness}>
            {usd(head.costUsd!)}
          </div>
          <div className="fg2" style={{ fontSize: 15 }}>
            Cheapest path: <b>{PATH_LABEL[head.scenario]}</b> ({head.direction})
            {head.pushes ? <> · {head.pushes} pushes</> : null}
            {profile !== "SPOT_AT_READ" ? <> · hold {profileOf(profile).holdSec.value.toFixed()} s</> : null}
          </div>
          {profile !== "SPOT_AT_READ" ? (
            <div className="small" style={{ marginTop: 10, color: "var(--fg2)" }}>
              Low case, if nobody corrects the price: <b>{usd(low)}</b>. The true cost sits between the two.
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

        <div className="card verdictBox">
          <div>
            <div className="lbl small muted">Market size you want to open</div>
            <div className="num" style={{ fontSize: 28, fontWeight: 600, margin: "4px 0 8px" }}>{usd(sizeD)}</div>
            <input type="range" min={0} max={1000} value={slider} onChange={(e) => setSlider(Number(e.target.value))} aria-label="Market size" />
            <div className="xs muted" style={{ display: "flex", justifyContent: "space-between" }}>
              <span>$100</span>
              <span>$1M</span>
            </div>
          </div>
          <div>
            <div className={`vbig ${overall.verdict}`}>{overall.verdict}</div>
            <div className="small fg2" style={{ marginTop: 6 }}>
              {overall.ratio === null
                ? "Nothing at stake."
                : `Weakest move: ${overall.targetMoveBps / 100}%. Faking it costs ${overall.ratio.toSignificantDigits(3).toFixed()}× what it wins. Bar: ${SAFETY.toFixed()}×.`}
            </div>
            <p className="xs" style={{ margin: "8px 0 0", color: "var(--fg2)" }} data-source="computed" title="Found by re-running the gate on this pool read (bisection), not by a formula. Depth = both reserves scaled down together.">
              <b>What flips it:</b> {flips.join(" · ")}
            </p>
          </div>
          <div>
            <div className="kv">
              <span className="muted">Max safe market size</span>
              <span style={{ color: "var(--fg)", fontWeight: 600 }}>{usd(maxSafe)}</span>
            </div>
            <div className="kv">
              <span className="muted">Prize at +{target / 100}%</span>
              <span>{usd(sel.v.rewardUsd)}</span>
            </div>
            <div className="kv">
              <span className="muted">Safety factor S</span>
              <span>{SAFETY.toFixed()}× (policy)</span>
            </div>
          </div>
          <button className="btn ghost" onClick={() => setSlider(sliderFromSize(Math.max(100, Math.floor(maxSafe.toNumber()))))}>
            Snap to max safe size
          </button>
        </div>
      </div>

      <section style={{ paddingBottom: 0, paddingTop: 16 }}>
        <div className="card">
          <LiveChart pool={snap.address} bands={bands} />
        </div>
      </section>

      <section style={{ paddingBottom: 0, paddingTop: 16 }}>
        <div className="card">
          <div className="sechead" style={{ marginBottom: 4 }}>
            <div>
              <h2 style={{ fontSize: 18 }}>Where it breaks</h2>
              <p className="small">
                Attack cost per oracle vs. {SAFETY.toFixed()}× the prize of a {usd(sizeD)} market. Red zone = moves where faking the
                price pays.
              </p>
            </div>
          </div>
          <Chart curves={curves} active={profile} prizePerMove={size * SAFETY.toNumber()} />
        </div>
      </section>
    </>
  );
}

function Chart({ curves, active, prizePerMove }: { curves: Record<ProfileKind, number[]>; active: ProfileKind; prizePerMove: number }) {
  const W = 860, H = 300, L = 58, R = 16, T = 14, B = 34;
  const xs = CURVE.map((m) => m / 10_000);
  const prize = xs.map((u) => prizePerMove * u);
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
            <line x1={L} x2={W - R} y1={ly(v)} y2={ly(v)} stroke="#242424" />
            <text x={L - 8} y={ly(v) + 4} fill="#6e6e6e" fontSize="11" textAnchor="end" fontFamily="Inter, sans-serif">
              {usd(new D(v))}
            </text>
          </g>
        ))}
        {ticksX.map((u) => (
          <text key={u} x={lx(u)} y={H - 10} fill="#6e6e6e" fontSize="11" textAnchor="middle" fontFamily="Inter, sans-serif">
            {u * 100}%
          </text>
        ))}
        <path d={underPrize} fill="rgba(255,69,58,0.16)" clipPath="url(#above)" />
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

