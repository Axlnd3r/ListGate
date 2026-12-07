"use client";
// Every new coin as a card on a 3D sphere (CSS 3D, no WebGL, no dependencies).
// Card size = on-chain pool depth. Far cards dim and blur. A red dot = a $1,000 market on it would FAIL.
// Interactions: drag with inertia, cursor tilt, hover label, click to bring a coin to the front,
// filter by verdict, and new coins landing live every 90 s.
import { useRouter } from "next/navigation";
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
  depthUsd: number;
  createdAt: string | null;
}

type Filter = "ALL" | "FAIL" | "WARN" | "PASS";
const TAU = Math.PI * 2;
const SPIN = 0.0016; // rad per frame at 60 fps

function ago(iso: string | null, now: number): string {
  if (!iso) return "";
  const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (s < 90) return `${s} s ago`;
  if (s < 5400) return `${Math.round(s / 60)} min ago`;
  if (s < 172800) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} d ago`;
}

function tone(s: string): number {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}

function sizeOf(depthUsd: number): number {
  const s = 0.8 + 0.25 * Math.log10(Math.max(50, depthUsd) / 1000);
  return Math.max(0.62, Math.min(1.35, s));
}

const VERDICT_WORD = { FAIL: "Fails", WARN: "Thin margin", PASS: "Holds" } as const;

export function AssetSphere({ initial, slot: slot0 }: { initial: Asset[]; slot: number }) {
  const router = useRouter();
  const [assets, setAssets] = useState(initial);
  const [slot, setSlot] = useState(slot0);
  const [fresh, setFresh] = useState<Set<string>>(() => new Set());
  const [news, setNews] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [hoverAddr, setHoverAddr] = useState<string | null>(null);
  const [focusAddr, setFocusAddr] = useState<string | null>(null);
  const [radius, setRadius] = useState(280);
  const [now, setNow] = useState(() => Date.now());

  const stageRef = useRef<HTMLDivElement>(null);
  const sphereRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Map<string, HTMLAnchorElement>>(new Map());
  const motion = useRef({
    x: -0.18, y: 0, vx: 0, vy: SPIN, tx: 0, ty: 0, ttx: 0, tty: 0,
    drag: false, moved: false, lx: 0, ly: 0, sx: 0, sy: 0,
    focus: null as null | { x: number; y: number },
    reduce: false,
  });
  const mix = useRef<Map<string, { m: number; blur: number }>>(new Map());

  // Fibonacci sphere: evenly spread positions, one per card.
  const placed = useMemo(() => {
    const n = assets.length;
    const golden = Math.PI * (3 - Math.sqrt(5));
    return assets.map((a, i) => {
      const y = 1 - (2 * (i + 0.5)) / n;
      const r = Math.sqrt(1 - y * y);
      const t = i * golden;
      const x = Math.cos(t) * r;
      const z = Math.sin(t) * r;
      return { a, x, y, z, lon: Math.atan2(x, z), lat: Math.asin(y), s: sizeOf(a.depthUsd) };
    });
  }, [assets]);

  const byAddr = useMemo(() => new Map(placed.map((p) => [p.a.address, p])), [placed]);
  const focus = focusAddr ? byAddr.get(focusAddr) ?? null : null;
  const hover = hoverAddr ? byAddr.get(hoverAddr)?.a ?? null : null;
  const counts = useMemo(() => {
    const c = { FAIL: 0, WARN: 0, PASS: 0 };
    for (const a of assets) c[a.verdict]++;
    return c;
  }, [assets]);

  // Keep the animation loop's and the poller's view current without restarting them.
  const filterRef = useRef(filter);
  filterRef.current = filter;
  const assetsRef = useRef(assets);
  assetsRef.current = assets;
  useEffect(() => {
    const m = motion.current;
    if (!focus) {
      m.focus = null;
      return;
    }
    // Bring the card to the front: rotateY(−lon), then rotateX(lat). Take the nearest turn.
    let ty = -focus.lon;
    ty += Math.round((m.y - ty) / TAU) * TAU;
    m.focus = { x: focus.lat, y: ty };
  }, [focus]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setRadius(Math.max(130, Math.min(el.clientWidth, el.clientHeight) * 0.36)));
    ro.observe(el);
    const t = setInterval(() => setNow(Date.now()), 10_000);
    motion.current.reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    return () => {
      ro.disconnect();
      clearInterval(t);
    };
  }, []);

  // Live: new coins land every 90 s.
  useEffect(() => {
    const t = setInterval(async () => {
      try {
        const r = await fetch("/api/universe", { cache: "no-store" });
        if (!r.ok) return;
        const j = (await r.json()) as { slot: number; assets: Asset[] };
        if (!j.assets?.length) return;
        const old = new Set(assetsRef.current.map((a) => a.address));
        const added = j.assets.filter((a) => !old.has(a.address)).map((a) => a.address);
        setAssets(j.assets);
        setSlot(j.slot);
        if (added.length) {
          setFresh(new Set(added));
          setNews(`${added.length} new coin${added.length > 1 ? "s" : ""} just landed`);
          setTimeout(() => setNews(null), 6000);
        }
      } catch {
        /* keep the current set; never invent data */
      }
    }, 90_000);
    return () => clearInterval(t);
  }, []);

  // The animation loop: one transform on the sphere, opacity and blur per card.
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (t: number) => {
      const k = Math.min(3, (t - last) / 16.67);
      last = t;
      const m = motion.current;
      if (m.focus) {
        m.x += (m.focus.x - m.x) * 0.09 * k;
        m.y += (m.focus.y - m.y) * 0.09 * k;
        m.vx = 0;
        m.vy = 0;
        m.ttx = 0;
        m.tty = 0;
      } else if (!m.drag) {
        m.y += m.vy * k;
        m.x = Math.max(-1.35, Math.min(1.35, m.x + m.vx * k));
        const spin = m.reduce ? 0 : SPIN;
        m.vy += (spin - m.vy) * 0.025 * k;
        m.vx *= Math.pow(0.92, k);
      }
      m.tx += (m.ttx - m.tx) * 0.06 * k;
      m.ty += (m.tty - m.ty) * 0.06 * k;
      const ax = m.x + m.tx;
      const ay = m.y + m.ty;
      if (sphereRef.current) sphereRef.current.style.transform = `rotateX(${ax}rad) rotateY(${ay}rad)`;

      const cy = Math.cos(ay), sy = Math.sin(ay), cx = Math.cos(ax), sx = Math.sin(ax);
      const f = filterRef.current;
      for (const p of placed) {
        const el = cardRefs.current.get(p.a.address);
        if (!el) continue;
        let st = mix.current.get(p.a.address);
        if (!st) {
          st = { m: 1, blur: -1 };
          mix.current.set(p.a.address, st);
        }
        const target = f === "ALL" || p.a.verdict === f ? 1 : 0.06;
        st.m += (target - st.m) * 0.12 * k;
        const z = p.y * sx + (-p.x * sy + p.z * cy) * cx; // depth after rotation, −1 (back) … 1 (front)
        const d = (z + 1) / 2;
        el.style.opacity = String((0.08 + 0.92 * Math.pow(d, 1.7)) * st.m);
        const blur = z < -0.45 ? 2.5 : z < -0.05 ? 1.2 : 0;
        if (blur !== st.blur) {
          el.style.filter = blur ? `blur(${blur}px)` : "";
          st.blur = blur;
        }
        el.style.pointerEvents = z > 0.15 && st.m > 0.5 ? "auto" : "none";
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [placed]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFocusAddr(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function onDown(e: React.PointerEvent) {
    const m = motion.current;
    m.drag = true;
    m.moved = false;
    m.lx = m.sx = e.clientX;
    m.ly = m.sy = e.clientY;
    m.vx = m.vy = 0;
  }
  function onMove(e: React.PointerEvent) {
    const m = motion.current;
    const el = stageRef.current;
    if (el && tipRef.current) {
      const r = el.getBoundingClientRect();
      tipRef.current.style.transform = `translate(${e.clientX - r.left + 16}px, ${e.clientY - r.top + 18}px)`;
      // Cursor tilt: the sphere leans a little towards the pointer.
      m.tty = ((e.clientX - r.left) / r.width - 0.5) * 0.35;
      m.ttx = -((e.clientY - r.top) / r.height - 0.5) * 0.25;
    }
    if (!m.drag) return;
    const dx = e.clientX - m.lx;
    const dy = e.clientY - m.ly;
    if (Math.abs(e.clientX - m.sx) + Math.abs(e.clientY - m.sy) > 5) {
      m.moved = true;
      if (m.focus) setFocusAddr(null);
    }
    m.y += dx * 0.0055;
    m.x = Math.max(-1.35, Math.min(1.35, m.x - dy * 0.0055));
    m.vy = dx * 0.0055;
    m.vx = -dy * 0.0055;
    m.lx = e.clientX;
    m.ly = e.clientY;
  }
  function onUp() {
    motion.current.drag = false;
  }
  function onLeave() {
    const m = motion.current;
    m.drag = false;
    m.ttx = 0;
    m.tty = 0;
    setHoverAddr(null);
  }
  function onStageClick() {
    if (!motion.current.moved) setFocusAddr(null);
  }

  const base = Math.round(radius * 0.215);
  const chips: [Filter, string, number][] = [
    ["ALL", "All", assets.length],
    ["FAIL", "Fail", counts.FAIL],
    ["WARN", "Warn", counts.WARN],
    ["PASS", "Pass", counts.PASS],
  ];

  return (
    <div className="sphereRoot">
      <div
        ref={stageRef}
        className={`stage ${focus ? "focused" : ""}`}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerLeave={onLeave}
        onClick={onStageClick}
        role="application"
        aria-label="The newest PumpSwap coins on a sphere. Drag to turn, click a coin to bring it to the front."
      >
        <div className="sphere" ref={sphereRef}>
          {placed.map((p) => {
            const w = Math.round(base * p.s);
            const isFocus = focusAddr === p.a.address;
            return (
              <a
                key={p.a.address}
                ref={(el) => {
                  if (el) cardRefs.current.set(p.a.address, el);
                  else cardRefs.current.delete(p.a.address);
                }}
                href={`/pool/${p.a.address}`}
                className="cell"
                style={{
                  width: w,
                  height: w,
                  marginLeft: -w / 2,
                  marginTop: -w / 2,
                  transform: `rotateY(${p.lon}rad) rotateX(${-p.lat}rad) translateZ(${radius}px)`,
                }}
                onPointerEnter={() => setHoverAddr(p.a.address)}
                onPointerLeave={() => setHoverAddr((h) => (h === p.a.address ? null : h))}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (motion.current.moved) return;
                  if (isFocus) router.push(`/pool/${p.a.address}`);
                  else setFocusAddr(p.a.address);
                }}
                onDragStart={(e) => e.preventDefault()}
                aria-label={`${p.a.symbol}: ${VERDICT_WORD[p.a.verdict]}, ${p.a.cost10} to push it 10%`}
              >
                <span className={`face ${isFocus ? "is-focus" : ""} ${hoverAddr === p.a.address ? "is-hover" : ""} ${fresh.has(p.a.address) ? "is-fresh" : ""}`}>
                  {p.a.image ? (
                    <img src={p.a.image} alt="" loading="lazy" draggable={false} />
                  ) : (
                    <span className="mono-tile" style={{ background: `hsl(${tone(p.a.symbol)} 18% 26%)` }}>
                      {p.a.symbol.slice(0, 3)}
                    </span>
                  )}
                  {p.a.verdict === "FAIL" ? <i className="dot" /> : null}
                </span>
              </a>
            );
          })}
        </div>

        <div ref={tipRef} className={`tip ${hover && !focus ? "show" : ""}`} aria-hidden>
          {hover ? (
            <>
              <b>{hover.symbol}</b>
              <span>{hover.cost10}</span>
              <em className={hover.verdict}>{VERDICT_WORD[hover.verdict]}</em>
            </>
          ) : null}
        </div>

        {news ? <div className="news">{news}</div> : null}
      </div>

      <div className="filters" role="group" aria-label="Filter by verdict for a $1,000 market">
        {chips.map(([k, label, n]) => (
          <button key={k} className={filter === k ? "on" : ""} onClick={() => setFilter(k)}>
            {k !== "ALL" ? <i className={k} /> : null}
            {label} <span>{n}</span>
          </button>
        ))}
        <span className="slot">slot {slot.toLocaleString("en-US")}</span>
      </div>

      <aside className={`detail ${focus ? "open" : ""}`} aria-live="polite">
        {focus ? (
          <>
            <button className="x" onClick={() => setFocusAddr(null)} aria-label="Close">
              ×
            </button>
            <div className="d-head">
              {focus.a.image ? <img src={focus.a.image} alt="" /> : <span className="mono-tile sm">{focus.a.symbol.slice(0, 3)}</span>}
              <div>
                <div className="d-sym">{focus.a.symbol}</div>
                <div className="d-meta">
                  {focus.a.name} · listed {ago(focus.a.createdAt, now)}
                </div>
              </div>
            </div>
            <div className="d-num">{focus.a.cost10}</div>
            <div className="d-cap">to push the price 10% against a keeper median</div>
            <dl>
              <div>
                <dt>One bundle, if the oracle reads spot</dt>
                <dd>{focus.a.cost10Spot}</dd>
              </div>
              <div>
                <dt>Largest safe market</dt>
                <dd>{focus.a.maxSafe}</dd>
              </div>
              <div>
                <dt>Quote depth on-chain</dt>
                <dd>{focus.a.depth}</dd>
              </div>
              <div>
                <dt>A $1,000 market</dt>
                <dd className={focus.a.verdict}>{VERDICT_WORD[focus.a.verdict]}</dd>
              </div>
            </dl>
            <a className="d-go" href={`/pool/${focus.a.address}`}>
              Open the full analysis
            </a>
          </>
        ) : null}
      </aside>
    </div>
  );
}
