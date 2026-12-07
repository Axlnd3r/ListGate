"use client";
// Codex-style accordion: one item open at a time, a citrine progress bar fills, then the next item opens.
import { useEffect, useState } from "react";

export interface Stat {
  title: string;
  body: string;
}

export function StatAccordion({ items, ms = 6500 }: { items: Stat[]; ms?: number }) {
  const [open, setOpen] = useState(0);
  const [run, setRun] = useState(0); // restarts the bar animation
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => {
      setOpen((o) => (o + 1) % items.length);
      setRun((r) => r + 1);
    }, ms);
    return () => clearTimeout(t);
  }, [open, run, items.length, ms]);

  return (
    <div className="acc">
      {items.map((it, i) => (
        <button
          key={it.title}
          className={`acc-item ${i === open ? "open" : ""}`}
          onClick={() => {
            setOpen(i);
            setRun((r) => r + 1);
          }}
          aria-expanded={i === open}
        >
          <span className="acc-top">
            <span className="acc-title">{it.title}</span>
            <span className="glyph" aria-hidden>
              <i />
              <i />
              <i />
              <i />
              <i />
            </span>
          </span>
          <span className="acc-body">{it.body}</span>
          {i === open ? <span key={run} className="acc-bar" style={{ animationDuration: `${ms}ms` }} /> : null}
        </button>
      ))}
    </div>
  );
}
