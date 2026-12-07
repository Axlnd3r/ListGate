"use client";
// A turning sphere of round coin icons (Codex "coverage" style): the newest PumpSwap coins.
// Drag to spin (with inertia), hover for the numbers, click to open the coin. FAIL coins carry a citrine ring.
import { useEffect, useMemo, useRef, useState } from "react";
import { type Asset, VERDICT_WORD } from "@/lib/assets";

const SPIN = 0.0024;

export function CoinSphere({ assets }: { assets: Asset[] }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const sphereRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const cells = useRef<Map<string, HTMLAnchorElement>>(new Map());
  const m = useRef({ x: -0.2, y: 0, vx: 0, vy: SPIN, drag: false, moved: false, lx: 0, ly: 0, sx: 0, sy: 0, hover: false });
  const [R, setR] = useState(170);
  const [hover, setHover] = useState<Asset | null>(null);

  const placed = useMemo(() => {
    const n = assets.length;
    const g = Math.PI * (3 - Math.sqrt(5));
    return assets.map((a, i) => {
      const y = 1 - (2 * (i + 0.5)) / n;
      const r = Math.sqrt(1 - y * y);
      const x = Math.cos(i * g) * r;
      const z = Math.sin(i * g) * r;
      const s = Math.max(0.7, Math.min(1.35, 0.85 + 0.22 * Math.log10(Math.max(100, a.depthUsd) / 2000)));
      return { a, x, y, z, lon: Math.atan2(x, z), lat: Math.asin(y), s };
    });
  }, [assets]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setR(Math.max(110, Math.min(el.clientWidth, el.clientHeight) * 0.38)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tick = (t: number) => {
      const k = Math.min(3, (t - last) / 16.67);
      last = t;
      const s = m.current;
      if (!s.drag) {
        s.y += s.vy * k;
        s.x = Math.max(-1.2, Math.min(1.2, s.x + s.vx * k));
        const target = reduce || s.hover ? 0 : SPIN;
        s.vy += (target - s.vy) * 0.03 * k;
        s.vx *= Math.pow(0.92, k);
      }
      if (sphereRef.current) sphereRef.current.style.transform = `rotateX(${s.x}rad) rotateY(${s.y}rad)`;
      const cy = Math.cos(s.y), sy = Math.sin(s.y), cx = Math.cos(s.x), sx = Math.sin(s.x);
      for (const p of placed) {
        const el = cells.current.get(p.a.address);
        if (!el) continue;
        const z = p.y * sx + (-p.x * sy + p.z * cy) * cx;
        el.style.opacity = String(0.12 + 0.88 * Math.pow((z + 1) / 2, 1.5));
        el.style.pointerEvents = z > 0.2 ? "auto" : "none";
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [placed]);

  const base = Math.round(R * 0.2);

  return (
    <div
      ref={stageRef}
      className="cstage"
      onPointerDown={(e) => {
        const s = m.current;
        s.drag = true;
        s.moved = false;
        s.lx = s.sx = e.clientX;
        s.ly = s.sy = e.clientY;
      }}
      onPointerMove={(e) => {
        const s = m.current;
        const el = stageRef.current;
        if (el && tipRef.current) {
          const r = el.getBoundingClientRect();
          tipRef.current.style.transform = `translate(${e.clientX - r.left + 14}px, ${e.clientY - r.top + 16}px)`;
        }
        if (!s.drag) return;
        const dx = e.clientX - s.lx, dy = e.clientY - s.ly;
        if (Math.abs(e.clientX - s.sx) + Math.abs(e.clientY - s.sy) > 5) s.moved = true;
        s.y += dx * 0.006;
        s.x = Math.max(-1.2, Math.min(1.2, s.x - dy * 0.006));
        s.vy = dx * 0.006;
        s.vx = -dy * 0.006;
        s.lx = e.clientX;
        s.ly = e.clientY;
      }}
      onPointerUp={() => (m.current.drag = false)}
      onPointerLeave={() => {
        m.current.drag = false;
        m.current.hover = false;
        setHover(null);
      }}
    >
      <div className="csphere" ref={sphereRef}>
        {placed.map((p) => {
          const w = Math.round(base * p.s);
          return (
            <a
              key={p.a.address}
              ref={(el) => {
                if (el) cells.current.set(p.a.address, el);
                else cells.current.delete(p.a.address);
              }}
              href={`/pool/${p.a.address}`}
              className={`coin ${p.a.verdict}`}
              style={{
                width: w,
                height: w,
                marginLeft: -w / 2,
                marginTop: -w / 2,
                transform: `rotateY(${p.lon}rad) rotateX(${-p.lat}rad) translateZ(${R}px)`,
              }}
              onPointerEnter={() => {
                m.current.hover = true;
                setHover(p.a);
              }}
              onPointerLeave={() => {
                m.current.hover = false;
                setHover((h) => (h?.address === p.a.address ? null : h));
              }}
              onClick={(e) => {
                if (m.current.moved) e.preventDefault();
              }}
              onDragStart={(e) => e.preventDefault()}
              aria-label={`${p.a.symbol}: ${p.a.cost10} to fake +10%, ${VERDICT_WORD[p.a.verdict]}`}
            >
              {p.a.image ? <img src={p.a.image} alt="" loading="lazy" draggable={false} /> : <span>{p.a.symbol.slice(0, 3)}</span>}
            </a>
          );
        })}
      </div>
      <div ref={tipRef} className={`ctip ${hover ? "show" : ""}`} aria-hidden>
        {hover ? (
          <>
            <b>{hover.symbol}</b>
            <span>{hover.cost10} to fake +10%</span>
            <em className={hover.verdict}>{VERDICT_WORD[hover.verdict]}</em>
          </>
        ) : null}
      </div>
    </div>
  );
}
