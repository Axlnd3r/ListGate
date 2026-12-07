"use client";
// Every new coin as an asset card on a slowly turning 3D sphere (CSS 3D, no WebGL).
// Card frame colour = verdict for a $1,000 market under a keeper-median oracle.
import { useEffect, useMemo, useRef, useState } from "react";

export interface Asset {
  address: string;
  symbol: string;
  name: string;
  image: string | null;
  verdict: "PASS" | "WARN" | "FAIL";
  cost10: string;
  cost10Spot: string;
  maxSafe: string;
  depth: string;
  createdAt: string | null;
}

const COLOR = { PASS: "#3ddc97", WARN: "#ffb547", FAIL: "#ff5c6c" } as const;

function ago(iso: string | null, now: number): string {
  if (!iso) return "";
  const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (s < 90) return `${s}s ago`;
  if (s < 5400) return `${Math.round(s / 60)} min ago`;
  if (s < 172800) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} d ago`;
}

function hue(s: string): number {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}

export function AssetSphere({ assets, slot }: { assets: Asset[]; slot: number }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const sphereRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const rot = useRef({ x: -0.25, y: 0, vy: 0.0022, drag: false, lx: 0, ly: 0, paused: false });
  const [radius, setRadius] = useState(260);
  const [sel, setSel] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  // Fibonacci sphere: evenly spread points.
  const pts = useMemo(() => {
    const n = assets.length;
    const golden = Math.PI * (3 - Math.sqrt(5));
    return assets.map((_, i) => {
      const y = 1 - (2 * (i + 0.5)) / n;
      const r = Math.sqrt(1 - y * y);
      const t = i * golden;
      const x = Math.cos(t) * r;
      const z = Math.sin(t) * r;
      return { x, y, z, lon: Math.atan2(x, z), lat: Math.asin(y) };
    });
  }, [assets]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      setRadius(Math.max(140, Math.min(w, h) * 0.4));
    });
    ro.observe(el);
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => {
      ro.disconnect();
      clearInterval(t);
    };
  }, []);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tick = (t: number) => {
      const dt = Math.min(50, t - last);
      last = t;
      const r = rot.current;
      if (!r.drag && !r.paused && !reduce) r.y += r.vy * (dt / 16);
      if (sphereRef.current) sphereRef.current.style.transform = `rotateX(${r.x}rad) rotateY(${r.y}rad)`;
      // Depth cue: dim the far side.
      const cy = Math.cos(r.y), sy = Math.sin(r.y), cx = Math.cos(r.x), sx = Math.sin(r.x);
      pts.forEach((p, i) => {
        const el = cardRefs.current[i];
        if (!el) return;
        const z1 = -p.x * sy + p.z * cy;
        const z2 = p.y * sx + z1 * cx;
        const f = (z2 + 1) / 2;
        el.style.opacity = String(0.12 + 0.88 * f * f);
        el.style.pointerEvents = z2 > 0.15 ? "auto" : "none";
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [pts]);

  function onDown(e: React.PointerEvent) {
    const r = rot.current;
    r.drag = true;
    r.lx = e.clientX;
    r.ly = e.clientY;
  }
  function onMove(e: React.PointerEvent) {
    const r = rot.current;
    if (!r.drag) return;
    r.y += (e.clientX - r.lx) * 0.005;
    r.x = Math.max(-1.2, Math.min(1.2, r.x - (e.clientY - r.ly) * 0.005));
    r.lx = e.clientX;
    r.ly = e.clientY;
  }
  function onUp() {
    rot.current.drag = false;
  }

  const a = assets[sel];
  const counts = { FAIL: 0, WARN: 0, PASS: 0 };
  for (const x of assets) counts[x.verdict]++;
  const cw = Math.round(Math.max(38, radius * 0.2));
  const ch = Math.round(cw * 1.3);

  return (
    <div className="sphereWrap">
      <div
        ref={stageRef}
        className="stage"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerLeave={onUp}
      >
        <div className="sphere" ref={sphereRef}>
          {assets.map((x, i) => {
            const p = pts[i]!;
            return (
              <a
                key={x.address}
                ref={(el) => {
                  cardRefs.current[i] = el;
                }}
                href={`/pool/${x.address}`}
                className={`acard ${x.verdict} ${i === sel ? "on" : ""}`}
                style={{
                  width: cw,
                  height: ch,
                  marginLeft: -cw / 2,
                  marginTop: -ch / 2,
                  transform: `rotateY(${p.lon}rad) rotateX(${-p.lat}rad) translateZ(${radius}px)`,
                  borderColor: COLOR[x.verdict],
                  background: x.image ? undefined : `linear-gradient(135deg, hsl(${hue(x.symbol)} 70% 45%), hsl(${(hue(x.symbol) + 80) % 360} 70% 30%))`,
                }}
                onPointerEnter={() => {
                  setSel(i);
                  rot.current.paused = true;
                }}
                onPointerLeave={() => {
                  rot.current.paused = false;
                }}
                onDragStart={(e) => e.preventDefault()}
                aria-label={`${x.symbol}: ${x.verdict}, cost to fake +10% ${x.cost10}`}
              >
                {x.image ? <img src={x.image} alt="" loading="lazy" draggable={false} /> : <span className="sym">{x.symbol.slice(0, 4)}</span>}
                <span className="tag">{x.symbol}</span>
              </a>
            );
          })}
        </div>
      </div>

      {a ? (
        <div className="assetPanel">
          <div className="ap-head">
            {a.image ? <img src={a.image} alt="" /> : <span className="ph" />}
            <div>
              <div className="ap-sym">{a.symbol}</div>
              <div className="xs muted">{a.name} · listed {ago(a.createdAt, now)}</div>
            </div>
            <span className={`pill ${a.verdict}`} style={{ marginLeft: "auto" }}>{a.verdict}</span>
          </div>
          <div className="ap-k">Cost to fake +10%</div>
          <div className="ap-v" style={{ color: COLOR[a.verdict] }}>{a.cost10}</div>
          <div className="kv"><span className="muted">If the oracle reads spot</span><span>{a.cost10Spot}</span></div>
          <div className="kv"><span className="muted">Max safe market</span><span>{a.maxSafe}</span></div>
          <div className="kv"><span className="muted">Quote depth (on-chain)</span><span>{a.depth}</span></div>
          <a className="btn" href={`/pool/${a.address}`} style={{ display: "block", textAlign: "center", marginTop: 10, padding: "8px 12px" }}>
            Price the attack →
          </a>
        </div>
      ) : null}

      <div className="sphereLegend">
        <span><i style={{ background: COLOR.FAIL }} />{counts.FAIL} FAIL</span>
        <span><i style={{ background: COLOR.WARN }} />{counts.WARN} WARN</span>
        <span><i style={{ background: COLOR.PASS }} />{counts.PASS} PASS</span>
        <span className="muted">for a $1k market · {assets.length} newest PumpSwap coins · slot {slot.toLocaleString("en-US")} · drag to spin</span>
      </div>
    </div>
  );
}
