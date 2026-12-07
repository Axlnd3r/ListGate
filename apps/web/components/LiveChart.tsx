"use client";
// Live price chart for one pool: CoinGecko candles (refreshed every 15 s) plus the on-chain spot price
// read from the pool's reserves every 5 s. Dashed bands show how far an attacker must push the price,
// labelled with what that push costs under the selected oracle. Display only: numbers here are JS floats.
import { useEffect, useMemo, useRef, useState } from "react";

export interface Band {
  bps: number; // signed: +1000 = 10% up
  cost: string; // formatted USD under the selected oracle
}

interface Candle {
  t: number;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

const TFS = [
  { k: "15s", sec: 15 },
  { k: "1m", sec: 60 },
  { k: "5m", sec: 300 },
  { k: "1h", sec: 3600 },
] as const;
type Tf = (typeof TFS)[number]["k"];

const SUB = "₀₁₂₃₄₅₆₇₈₉";
export function fmtPrice(p: number): string {
  if (!Number.isFinite(p) || p <= 0) return "—";
  if (p >= 1000) return `$${p.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  if (p >= 1) return `$${p.toFixed(4)}`;
  const s = p.toFixed(20);
  const m = /^0\.(0*)(\d{4})/.exec(s);
  if (!m) return `$${p.toPrecision(4)}`;
  const zeros = m[1]!.length;
  if (zeros < 4) return `$0.${m[1]}${m[2]}`;
  const sub = String(zeros).split("").map((d) => SUB[Number(d)]).join("");
  return `$0.0${sub}${m[2]}`;
}

function clock(t: number, tf: Tf): string {
  const d = new Date(t * 1000);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  return tf === "15s" ? `${hh}:${mm}:${ss}` : tf === "1h" ? `${d.getDate()}/${d.getMonth() + 1} ${hh}:00` : `${hh}:${mm}`;
}

export function LiveChart({ pool, bands }: { pool: string; bands: Band[] }) {
  const [tf, setTf] = useState<Tf>("1m");
  const [candles, setCandles] = useState<Candle[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [live, setLive] = useState<{ price: number; slot: number; at: number } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [hover, setHover] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const tfSec = TFS.find((x) => x.k === tf)!.sec;

  // Candles: load on timeframe change, refresh every 15 s.
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const r = await fetch(`/api/candles?pool=${pool}&tf=${tf}`, { cache: "no-store" });
        const j = (await r.json()) as { candles?: Candle[]; error?: string };
        if (!alive) return;
        if (!r.ok || !j.candles) setErr(j.error ?? "Candles unavailable.");
        else {
          setErr(null);
          setCandles(j.candles);
        }
      } catch {
        if (alive) setErr("Network error.");
      }
    };
    void load();
    const t = setInterval(load, 15_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [pool, tf]);

  // Live spot price from the pool's reserves, every 5 s.
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const r = await fetch(`/api/price?pool=${pool}`, { cache: "no-store" });
        const j = (await r.json()) as { price?: number; slot?: number };
        if (alive && r.ok && j.price) setLive({ price: j.price, slot: j.slot ?? 0, at: Date.now() });
      } catch {
        /* keep the last tick */
      }
    };
    void tick();
    const t = setInterval(tick, 5_000);
    const c = setInterval(() => setNow(Date.now()), 1_000);
    return () => {
      alive = false;
      clearInterval(t);
      clearInterval(c);
    };
  }, [pool]);

  // Merge the live tick into the newest candle (or open a new one when its period has started).
  const series = useMemo(() => {
    const s = candles.slice(-120).map((x) => ({ ...x }));
    if (!live || s.length === 0) return s;
    const period = Math.floor(live.at / 1000 / tfSec) * tfSec;
    const last = s[s.length - 1]!;
    if (period > last.t) s.push({ t: period, o: last.c, h: Math.max(last.c, live.price), l: Math.min(last.c, live.price), c: live.price, v: 0 });
    else if (period === last.t) {
      last.c = live.price;
      last.h = Math.max(last.h, live.price);
      last.l = Math.min(last.l, live.price);
    }
    return s;
  }, [candles, live, tfSec]);

  const W = 960, H = 380, L = 8, R = 150, T = 16, B = 28;
  const ref = live?.price ?? series[series.length - 1]?.c ?? 0;
  const inner = bands.filter((b) => Math.abs(b.bps) <= 1000);
  const outer = bands.filter((b) => Math.abs(b.bps) > 1000);
  let lo = Infinity, hi = -Infinity;
  for (const x of series) {
    lo = Math.min(lo, x.l);
    hi = Math.max(hi, x.h);
  }
  for (const b of inner) {
    const p = ref * (1 + b.bps / 10_000);
    lo = Math.min(lo, p);
    hi = Math.max(hi, p);
  }
  if (!Number.isFinite(lo) || lo === hi) {
    lo = ref * 0.9;
    hi = ref * 1.1;
  }
  const pad = (hi - lo) * 0.06;
  lo -= pad;
  hi += pad;
  const n = Math.max(1, series.length);
  const cw = (W - L - R) / n;
  const x = (i: number) => L + cw * i + cw / 2;
  const y = (p: number) => T + (1 - (p - lo) / (hi - lo)) * (H - T - B);

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    const svg = svgRef.current;
    if (!svg || series.length === 0) return;
    const r = svg.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const i = Math.floor((px - L) / cw);
    setHover(i >= 0 && i < series.length ? i : null);
  }

  const h = hover !== null ? series[hover] : null;
  const first = series[0];
  const change = first && ref ? (ref / first.o - 1) * 100 : null;

  return (
    <div className="lc">
      <div className="lc-head">
        <div>
          <div className="label sm muted">Price, live</div>
          <div className="lc-price">
            {fmtPrice(h ? h.c : ref)}
            {change !== null && !h ? (
              <span className={change >= 0 ? "up" : "dn"}>
                {change >= 0 ? "↗" : "↘"} {Math.abs(change).toFixed(2)}%
              </span>
            ) : null}
          </div>
          <div className="lc-meta">
            {h ? (
              <>
                {clock(h.t, tf)} · O {fmtPrice(h.o)} · H {fmtPrice(h.h)} · L {fmtPrice(h.l)} · C {fmtPrice(h.c)}
              </>
            ) : live ? (
              <>
                <i className="ping" /> on-chain tick · slot {live.slot.toLocaleString("en-US")} · {Math.max(0, Math.round((now - live.at) / 1000))} s ago
              </>
            ) : (
              "reading the pool…"
            )}
          </div>
        </div>
        <div className="seg" role="tablist" aria-label="Timeframe">
          {TFS.map((t) => (
            <button key={t.k} className={t.k === tf ? "on" : ""} onClick={() => setTf(t.k)}>
              {t.k}
            </button>
          ))}
        </div>
      </div>

      {err && series.length === 0 ? (
        <div className="lc-empty">{err} No chart is drawn rather than a made-up one.</div>
      ) : series.length === 0 ? (
        <div className="lc-empty">Loading candles…</div>
      ) : (
        <svg ref={svgRef} className="chart" viewBox={`0 0 ${W} ${H}`} onPointerMove={onMove} onPointerLeave={() => setHover(null)} role="img" aria-label="Live price chart with manipulation bands">
          {[0.25, 0.5, 0.75].map((f) => (
            <line key={f} x1={L} x2={W - R} y1={T + f * (H - T - B)} y2={T + f * (H - T - B)} stroke="#222" />
          ))}
          {/* manipulation bands */}
          {inner.map((b) => {
            const p = ref * (1 + b.bps / 10_000);
            const up = b.bps > 0;
            return (
              <g key={b.bps}>
                <line x1={L} x2={W - R} y1={y(p)} y2={y(p)} stroke={up ? "#e5ff5d" : "#8a8a8a"} strokeOpacity={Math.abs(b.bps) >= 1000 ? 0.75 : 0.4} strokeDasharray="5 5" />
                <text x={W - R + 8} y={y(p) + 4} fontSize="11.5" fill={up ? "#e5ff5d" : "#9c9c9c"} fontFamily="var(--mono)">
                  {up ? "+" : "−"}
                  {Math.abs(b.bps) / 100}% · {b.cost}
                </text>
              </g>
            );
          })}
          {/* candles */}
          {series.map((c, i) => {
            const upC = c.c >= c.o;
            const bw = Math.max(1.5, cw * 0.62);
            const top = y(Math.max(c.o, c.c));
            const bot = y(Math.min(c.o, c.c));
            return (
              <g key={c.t} opacity={hover === null || hover === i ? 1 : 0.55}>
                <line x1={x(i)} x2={x(i)} y1={y(c.h)} y2={y(c.l)} stroke={upC ? "#e5ff5d" : "#6e6e6e"} strokeWidth="1" />
                <rect x={x(i) - bw / 2} y={top} width={bw} height={Math.max(1, bot - top)} fill={upC ? "#e5ff5d" : "#3a3a3a"} stroke={upC ? "none" : "#6e6e6e"} strokeWidth="0.8" />
              </g>
            );
          })}
          {/* live price line */}
          {ref ? (
            <g>
              <line x1={L} x2={W - R} y1={y(ref)} y2={y(ref)} stroke="#f9f9f9" strokeWidth="1" strokeDasharray="2 3" />
              <rect x={W - R + 4} y={y(ref) - 11} width={R - 8} height={22} rx="3" fill="#f9f9f9" />
              <text x={W - R + 12} y={y(ref) + 4} fontSize="12" fill="#111" fontFamily="var(--mono)" fontWeight="600">
                {fmtPrice(ref)}
              </text>
            </g>
          ) : null}
          {hover !== null ? <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} stroke="#f9f9f9" strokeOpacity="0.35" /> : null}
          {[0, Math.floor(n / 2), n - 1].map((i) =>
            series[i] ? (
              <text key={i} x={x(i)} y={H - 8} fontSize="11" fill="#6e6e6e" textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} fontFamily="var(--mono)">
                {clock(series[i]!.t, tf)}
              </text>
            ) : null,
          )}
        </svg>
      )}
      <div className="lc-foot">
        {outer.map((b) => (
          <span key={b.bps}>
            {b.bps > 0 ? "+" : "−"}
            {Math.abs(b.bps) / 100}% (off chart) · {b.cost}
          </span>
        ))}
        <span className="muted">
          Candles: <a href="https://www.coingecko.com/en/api">Data provided by CoinGecko</a> · newest candle follows the on-chain spot price (reserves × quote USD)
        </span>
      </div>
    </div>
  );
}
