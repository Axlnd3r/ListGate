"use client";
// Hero: the citrine gate cube with the newest coins orbiting it on three tilted rings.
// Coins behind the cube shrink and fade; hover pauses the orbit and shows the coin's numbers.
import { useEffect, useRef, useState } from "react";
import { type Asset, VERDICT_WORD } from "@/lib/assets";
import { Cube } from "./Cube";

const RINGS = [
  { rx: 300, ry: 78, rot: -7, speed: 0.00011 },
  { rx: 420, ry: 118, rot: 5, speed: -0.000075 },
  { rx: 530, ry: 150, rot: -3, speed: 0.000055 },
];

export function HeroOrbit({ assets }: { assets: Asset[] }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  const nodeRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const geo = useRef({ cx: 550, cy: 215, k: 1, paused: false });
  const [hover, setHover] = useState<number | null>(null);
  const [tip, setTip] = useState<{ x: number; y: number } | null>(null);
  const [scale, setScale] = useState(1);

  const items = assets.slice(0, 21).map((a, i) => {
    const ring = i % 3;
    const onRing = assets.slice(0, 21).filter((_, j) => j % 3 === ring).length;
    const idx = Math.floor(i / 3);
    return { a, ring, phase: (idx / Math.max(1, onRing)) * Math.PI * 2 + ring * 0.7 };
  });

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      const k = Math.min(1, w / 1120);
      geo.current.cx = w / 2;
      geo.current.cy = h / 2;
      geo.current.k = k;
      setScale(k);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    let raf = 0;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let frozen = 0; // total paused time
    let pausedAt = 0;
    const tick = (now: number) => {
      const g = geo.current;
      if (g.paused && !pausedAt) pausedAt = now;
      if (!g.paused && pausedAt) {
        frozen += now - pausedAt;
        pausedAt = 0;
      }
      const t = reduce ? 0 : (pausedAt || now) - start - frozen;
      items.forEach((it, i) => {
        const el = nodeRefs.current[i];
        if (!el) return;
        const r = RINGS[it.ring]!;
        const a = it.phase + t * r.speed;
        const x0 = Math.cos(a) * r.rx * g.k;
        const y0 = Math.sin(a) * r.ry * g.k;
        const th = (r.rot * Math.PI) / 180;
        const x = x0 * Math.cos(th) - y0 * Math.sin(th);
        const y = x0 * Math.sin(th) + y0 * Math.cos(th);
        const depth = Math.sin(a); // > 0: in front of the cube
        const f = (depth + 1) / 2;
        el.style.transform = `translate(${g.cx + x}px, ${g.cy + y}px) scale(${0.72 + 0.32 * f})`;
        el.style.opacity = String(0.3 + 0.7 * f);
        el.style.zIndex = depth > 0 ? "3" : "1";
        el.dataset.x = String(g.cx + x);
        el.dataset.y = String(g.cy + y);
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [items.length]); // eslint-disable-line react-hooks/exhaustive-deps

  function onMove(e: React.PointerEvent) {
    const el = boxRef.current;
    if (!el || !tiltRef.current) return;
    const r = el.getBoundingClientRect();
    const dx = (e.clientX - r.left) / r.width - 0.5;
    const dy = (e.clientY - r.top) / r.height - 0.5;
    const t = tiltRef.current.querySelector<HTMLElement>(".cubeTilt");
    if (t) t.style.transform = `rotateX(${(-dy * 16).toFixed(2)}deg) rotateY(${(dx * 22).toFixed(2)}deg)`;
  }
  function onLeave() {
    const t = tiltRef.current?.querySelector<HTMLElement>(".cubeTilt");
    if (t) t.style.transform = "";
  }

  const h = hover !== null ? items[hover]?.a : null;

  return (
    <div className="orbit" ref={boxRef} onPointerMove={onMove} onPointerLeave={onLeave}>
      <svg className="rings" aria-hidden>
        {RINGS.map((r, i) => (
          <ellipse
            key={i}
            cx="50%"
            cy="50%"
            rx={r.rx * scale}
            ry={r.ry * scale}
            style={{ transform: `rotate(${r.rot}deg)`, transformOrigin: "50% 50%", transformBox: "view-box" }}
            fill="none"
            stroke="#2b2b2b"
            strokeDasharray="3 6"
          />
        ))}
      </svg>
      <div className="center" ref={tiltRef}>
        <Cube size={Math.round(150 * Math.max(0.7, scale))} />
      </div>
      {items.map((it, i) => (
        <a
          key={it.a.address}
          ref={(el) => {
            nodeRefs.current[i] = el;
          }}
          href={`/pool/${it.a.address}`}
          className={`node ${it.a.verdict} ${hover === i ? "on" : ""}`}
          onPointerEnter={(e) => {
            geo.current.paused = true;
            setHover(i);
            const el = e.currentTarget;
            setTip({ x: Number(el.dataset.x), y: Number(el.dataset.y) });
          }}
          onPointerLeave={() => {
            geo.current.paused = false;
            setHover(null);
            setTip(null);
          }}
          aria-label={`${it.a.symbol}: ${it.a.cost10} to fake +10%, ${VERDICT_WORD[it.a.verdict]} for a $1,000 market`}
        >
          {it.a.image ? <img src={it.a.image} alt="" loading="lazy" draggable={false} /> : <span className="ini">{it.a.symbol.slice(0, 3)}</span>}
        </a>
      ))}
      {h && tip ? (
        <div className="otip" style={{ left: tip.x, top: tip.y }}>
          <b>
            {h.symbol} · {VERDICT_WORD[h.verdict]}
          </b>
          <span>
            <em>{h.cost10}</em> to fake +10% · low case {h.cost10Low}
          </span>
        </div>
      ) : null}
    </div>
  );
}
