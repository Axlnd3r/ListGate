"use client";
// The gate and the newest coins: a citrine cube with a ring of coins, each wired to it by a dashed line.
// Citrine nodes and lines are the coins a $1,000 market would not survive. Hover or tap to read one.
import { useState } from "react";
import { type Asset, VERDICT_WORD } from "@/lib/assets";
import { Cube } from "./Cube";

export function Constellation({ assets, total, fails }: { assets: Asset[]; total: number; fails: number }) {
  const ring = assets.slice(0, 16);
  const firstFail = Math.max(0, ring.findIndex((a) => a.verdict === "FAIL"));
  const [sel, setSel] = useState(firstFail);
  const a = ring[sel];
  const R = 40; // % of the box

  return (
    <div className="split">
      <div>
        <div className="label lime" style={{ marginBottom: 16 }}>
          Live · {total} newest PumpSwap coins
        </div>
        <h2 className="h-sec">A pool&apos;s depth is not its safety.</h2>
        <p className="body">
          Every coin that lands on PumpSwap can back a perp or a prediction market minutes later. TenMon reads its pool from
          Solana mainnet, prices the cheapest way to move it, and asks one question: <b>is faking this price cheaper than what
          a $1,000 market pays out?</b>
        </p>
        <p className="body">
          Right now <b className="lime">{fails} of {total}</b> new coins say yes. They are marked in citrine.
        </p>
        {a ? (
          <div className="readout" aria-live="polite">
            <div className="r-head">
              {a.image ? <img src={a.image} alt="" /> : <span className="ph" />}
              <div>
                <div className="r-sym">{a.symbol}</div>
                <div className="label sm muted">{a.name}</div>
              </div>
              <span className={`pill ${a.verdict}`} style={{ marginLeft: "auto" }}>
                {VERDICT_WORD[a.verdict]}
              </span>
            </div>
            <div className={`big ${a.verdict === "FAIL" ? "lime" : ""}`}>{a.cost10}</div>
            <div className="r-row">
              <span>To fake +10%, bots correcting the price</span>
              <span>{a.cost10}</span>
            </div>
            <div className="r-row">
              <span>Low case: nobody corrects it</span>
              <span>{a.cost10Low}</span>
            </div>
            <div className="r-row">
              <span>Largest safe market</span>
              <span>{a.maxSafe}</span>
            </div>
            <div className="r-row">
              <span>Quote depth on-chain</span>
              <span>{a.depth}</span>
            </div>
            <a className="btn ghost go" href={`/pool/${a.address}`}>
              Open the analysis
            </a>
          </div>
        ) : null}
      </div>

      <div className="constel">
        <svg viewBox="0 0 100 100" aria-hidden>
          <circle cx="50" cy="50" r={R} fill="none" stroke="#1f1f1f" strokeWidth="0.25" />
          {ring.map((x, i) => {
            const ang = (i / ring.length) * Math.PI * 2 - Math.PI / 2;
            const on = i === sel;
            return (
              <line
                key={x.address}
                x1="50"
                y1="50"
                x2={50 + Math.cos(ang) * R}
                y2={50 + Math.sin(ang) * R}
                stroke={x.verdict === "FAIL" ? "#e5ff5d" : "#565656"}
                strokeOpacity={on ? 1 : x.verdict === "FAIL" ? 0.55 : 0.8}
                strokeWidth={on ? 0.45 : 0.25}
                strokeDasharray="1 1.2"
              />
            );
          })}
        </svg>
        <div className="center">
          <Cube size={110} />
        </div>
        {ring.map((x, i) => {
          const ang = (i / ring.length) * Math.PI * 2 - Math.PI / 2;
          return (
            <a
              key={x.address}
              href={`/pool/${x.address}`}
              className={`node ${x.verdict} ${i === sel ? "on" : ""}`}
              style={{ left: `${50 + Math.cos(ang) * R}%`, top: `${50 + Math.sin(ang) * R}%`, width: 44, height: 44, margin: "-22px 0 0 -22px" }}
              onPointerEnter={() => setSel(i)}
              onFocus={() => setSel(i)}
              onClick={(e) => {
                if (i !== sel) {
                  e.preventDefault();
                  setSel(i);
                }
              }}
              aria-label={`${x.symbol}: ${VERDICT_WORD[x.verdict]}, ${x.cost10} to fake +10%`}
            >
              {x.image ? <img src={x.image} alt="" loading="lazy" /> : <span className="ini">{x.symbol.slice(0, 3)}</span>}
            </a>
          );
        })}
      </div>
    </div>
  );
}
