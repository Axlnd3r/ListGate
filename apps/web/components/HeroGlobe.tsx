"use client";
// Hero backdrop: a halftone globe of citrine pixels turning slowly, with columns of falling digits above it.
// Bright pulses on the globe mark new coins landing. Canvas 2D; the land mask is value noise, computed once.
import { useEffect, useRef } from "react";

function makeNoise(seed: number) {
  const p = new Uint8Array(512);
  let s = seed;
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1);
    const t = p[i]!;
    p[i] = p[j]!;
    p[j] = t;
  }
  for (let i = 0; i < 256; i++) p[i + 256] = p[i]!;
  const fade = (t: number) => t * t * (3 - 2 * t);
  const v = (x: number, y: number) => p[(p[x & 255]! + y) & 511]! / 255;
  return (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = fade(x - xi), yf = fade(y - yi);
    const a = v(xi, yi), b = v(xi + 1, yi), c = v(xi, yi + 1), d = v(xi + 1, yi + 1);
    return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
  };
}

export function HeroGlobe({ tag }: { tag?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Land mask on a lon/lat grid (wraps in longitude).
    const MW = 360, MH = 180;
    const mask = new Float32Array(MW * MH);
    const n = makeNoise(7);
    for (let j = 0; j < MH; j++)
      for (let i = 0; i < MW; i++) {
        const u = (i / MW) * 8, w = (j / MH) * 4;
        let val = n(u, w) * 0.6 + n(u * 2.1, w * 2.1) * 0.28 + n(u * 4.3, w * 4.3) * 0.12;
        val += (Math.abs(j / MH - 0.5) > 0.42 ? -0.25 : 0); // fewer poles
        mask[j * MW + i] = val;
      }

    let W = 0, H = 0, dpr = 1, R = 0, cx = 0, cy = 0;
    let pts: { x: number; y: number; lat: number; lon0: number; light: number }[] = [];
    const STEP = 7;
    const build = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = cv.clientWidth;
      H = cv.clientHeight;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      R = Math.min(W * 0.62, H * 1.05);
      cx = W / 2;
      cy = H * 0.3 + R;
      pts = [];
      for (let y = Math.max(0, cy - R); y < H; y += STEP)
        for (let x = cx - R; x < cx + R; x += STEP) {
          const dx = (x - cx) / R, dy = (y - cy) / R;
          const rr = dx * dx + dy * dy;
          if (rr >= 1) continue;
          const nz = Math.sqrt(1 - rr);
          // tilt the globe 18° towards the viewer
          const tilt = 0.31;
          const yy = dy * Math.cos(tilt) - nz * Math.sin(tilt);
          const zz = dy * Math.sin(tilt) + nz * Math.cos(tilt);
          const lat = Math.asin(Math.max(-1, Math.min(1, -yy)));
          const lon0 = Math.atan2(dx, zz);
          pts.push({ x, y, lat, lon0, light: 0.35 + 0.65 * nz });
        }
    };
    build();
    const ro = new ResizeObserver(build);
    ro.observe(cv);

    // Falling digit columns across the top band.
    const cols = Array.from({ length: 26 }, (_, i) => ({
      x: 0.12 + (i / 26) * 0.76 + (Math.random() - 0.5) * 0.02,
      y: Math.random(),
      speed: 0.00003 + Math.random() * 0.00006,
      len: 5 + Math.floor(Math.random() * 7),
      digits: Array.from({ length: 12 }, () => String(Math.floor(Math.random() * 10))),
    }));
    const pulses: { pt: { x: number; y: number }; t0: number }[] = [];

    let raf = 0;
    const start = performance.now();
    const draw = (now: number) => {
      const t = now - start;
      const rot = reduce ? 0 : t * 0.00004;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      // globe
      for (const p of pts) {
        let lon = p.lon0 + rot;
        lon = ((lon % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const i = Math.floor((lon / (Math.PI * 2)) * MW) % MW;
        const j = Math.min(MH - 1, Math.floor(((p.lat + Math.PI / 2) / Math.PI) * MH));
        const land = mask[j * MW + i]! > 0.52;
        const a = land ? 0.42 * p.light : 0.09 * p.light;
        const s = land ? 3.2 : 2;
        ctx.fillStyle = `rgba(229,255,93,${a.toFixed(3)})`;
        ctx.fillRect(p.x, p.y, s, s);
      }

      // new-coin pulses on land
      if (!reduce && Math.random() < 0.03 && pulses.length < 8) {
        const p = pts[Math.floor(Math.random() * pts.length)];
        if (p) pulses.push({ pt: p, t0: t });
      }
      for (let k = pulses.length - 1; k >= 0; k--) {
        const q = pulses[k]!;
        const age = (t - q.t0) / 2200;
        if (age > 1) {
          pulses.splice(k, 1);
          continue;
        }
        const pt = q.pt;
        const rr = 2 + age * 18;
        ctx.strokeStyle = `rgba(229,255,93,${(0.8 * (1 - age)).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.strokeRect(pt.x - rr, pt.y - rr, rr * 2, rr * 2);
        ctx.fillStyle = `rgba(229,255,93,${(1 - age).toFixed(3)})`;
        ctx.fillRect(pt.x - 2, pt.y - 2, 5, 5);
      }

      // falling digits
      ctx.font = "10px var(--font-mono), monospace";
      for (const c of cols) {
        if (!reduce) c.y += c.speed * 16;
        if (c.y > 1.2) {
          c.y = -0.2;
          c.digits = c.digits.map(() => String(Math.floor(Math.random() * 10)));
        }
        for (let k = 0; k < c.len; k++) {
          const yy = (c.y * 0.5 + k * 0.022) * H + 40;
          if (yy > H * 0.42) continue;
          const fade = 1 - k / c.len;
          ctx.fillStyle = `rgba(229,255,93,${(0.28 * fade).toFixed(3)})`;
          ctx.fillText(c.digits[(k + Math.floor(t / 400)) % c.digits.length]!, c.x * W, yy);
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return (
    <>
      <canvas ref={ref} className="globe" aria-hidden />
      {tag ? (
        <div className="xhair" aria-hidden>
          <span className="c tl" />
          <span className="c tr" />
          <span className="c bl" />
          <span className="c br" />
          <pre>{tag}</pre>
        </div>
      ) : null}
    </>
  );
}
