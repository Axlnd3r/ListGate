"use client";

import { useEffect, useRef, useState } from "react";
import type { Candle, OhlcvSeries } from "@tenmon/data/coingecko";
import type { MarketCard } from "@/lib/markets-home";
import { Info } from "./Info";
import { utc } from "./format";

const intervals = { "15s": 15, "1m": 60, "5m": 300 } as const;
type Frame = keyof typeof intervals;
type Market = Pick<MarketCard, "pool" | "strike" | "end" | "sym">;
type Series = Pick<OhlcvSeries, "candles" | "at">;
const price = (n: number) => "$" + n.toLocaleString("en-US", { maximumSignificantDigits: 5 });
const time = (t: number) => utc(t).slice(11, 19);

function valid(c: Candle) {
  return c && [c.t, c.o, c.h, c.l, c.c].every(Number.isFinite)
    && c.l > 0 && c.t > 0 && c.l <= Math.min(c.o, c.c) && c.h >= Math.max(c.o, c.c);
}

function Candles({ series, market, frame, compact }: { series: Series; market: Market; frame: Frame; compact: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.max(180, entry.contentRect.width));
    });
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  const candles = series.candles, first = candles[0]!, last = candles[candles.length - 1]!;
  const strike = Number(market.strike);
  const low = Math.min(strike, ...candles.map(c => c.l));
  const high = Math.max(strike, ...candles.map(c => c.h));
  const span = high - low || high * 0.02;
  const bottom = compact ? 112 : width < 450 ? 145 : 260;
  const right = width - (compact ? 89 : 106);
  const lastTime = last.t + intervals[frame];
  const x = (t: number) => 8 + (right - 8) * (t - first.t) / (lastTime - first.t);
  const y = (v: number) => 20 + (bottom - 32) * (high - v) / span;
  const bodyWidth = Math.max(1, Math.min(12, (x(lastTime) - x(last.t)) * .75));
  const targetY = y(strike), closeY = y(last.c);
  const endVisible = market.end >= first.t && market.end <= lastTime;
  const relation = last.c === strike ? "At target" : last.c > strike ? "Above target" : "Below target";
  const labelGap = 25;
  const closeBelow = last.c <= strike;
  const targetLabelY = closeBelow ? targetY : Math.max(targetY, labelGap + 12);
  const closeLabelY = closeBelow ? Math.max(closeY, targetLabelY + labelGap) : Math.min(closeY, targetLabelY - labelGap);
  return <div ref={ref} className="mx-candles">
    <div className="mx-head"><strong>{relation}</strong><small>Last candle · {utc(last.t).slice(5, 16)} UTC</small></div>
    <svg viewBox={`0 0 ${width} ${bottom + 24}`} role="img" aria-label={`${market.sym} candles in USD. Last close ${price(last.c)}. Target ${market.strike}. ${relation}.`}>
      <rect x="0" y="0" width={right} height={targetY} fill="white" opacity=".055"/>
      <rect x="0" y={targetY} width={right} height={bottom - targetY} fill="white" opacity=".018"/>
      {[.25, .5, .75, 1].map(f => <line key={f} x1="0" x2={right} y1={bottom*f} y2={bottom*f} stroke="#303034"/>)}
      <text x="5" y="12">YES</text><text x="5" y={bottom - 2}>NO</text>
      {candles.map(c => <g key={c.t} className={c.c >= c.o ? "mx-up" : "mx-down"}>
        <line x1={x(c.t)} x2={x(c.t)} y1={y(c.h)} y2={y(c.l)} stroke="currentColor"/>
        <rect x={x(c.t)-bodyWidth/2} y={Math.min(y(c.o), y(c.c))} width={bodyWidth} height={Math.max(1, Math.abs(y(c.o)-y(c.c)))} fill="currentColor"/>
      </g>)}
      {endVisible && <g><line x1={x(market.end)} x2={x(market.end)} y1="0" y2={bottom} stroke="#bbb" strokeDasharray="3 4"/>
        <text x={Math.min(right-28, x(market.end)+3)} y="12">Ends</text></g>}
      <line x1="0" x2={right+4} y1={targetY} y2={targetY} stroke="white" strokeDasharray="5 4"/>
      <line x1={right+4} x2={right+6} y1={targetY} y2={targetLabelY} stroke="#aaa"/>
      <text x={right+7} y={targetLabelY-3}>Target</text><text x={right+7} y={targetLabelY+9}>{price(strike)}</text>
      <path d={`M ${x(last.t)} ${closeY} H ${right} L ${right+5} ${closeLabelY}`} fill="none" stroke="#929297"/>
      <circle cx={x(last.t)} cy={closeY} r="3" fill="#fff"/>
      <text x={right+7} y={closeLabelY-3}>Last</text><text x={right+7} y={closeLabelY+9}>{price(last.c)}</text>
      <text x="4" y={bottom+17}>{time(first.t)}</text>
      <text x={right} y={bottom+17} textAnchor="end">{time(lastTime)} UTC</text>
    </svg>
  </div>;
}

export function CoinStrikeChart({ market, fixture = false, compact = false }: { market: Market; fixture?: boolean; compact?: boolean }) {
  const [frame, setFrame] = useState<Frame>("1m");
  const [result, setResult] = useState<{ key: string; series: Series | null }>();
  const key = [market.pool, frame, fixture].join("/");
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        let data: Series;
        if (fixture) {
          const { default: recorded } = await import("./fixture-candles.json");
          if (!recorded.endpoint.includes("/pools/" + market.pool + "/") || recorded.tf !== frame) throw new Error();
          data = recorded;
        } else {
          const response = await fetch(`/api/candles?pool=${encodeURIComponent(market.pool)}&tf=${frame}`, { signal: controller.signal, cache: "no-store" });
          if (!response.ok) throw new Error();
          data = await response.json();
        }
        if (!data.candles?.length || !data.candles.every(valid) || !Number.isFinite(Date.parse(data.at))) throw new Error();
        if (!controller.signal.aborted) setResult({ key, series: data });
      } catch {
        if (!controller.signal.aborted) setResult({ key, series: null });
      } finally {
        if (!fixture && !controller.signal.aborted) timer = setTimeout(load, 15_000);
      }
    }
    void load();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [key, frame, fixture, market.pool]);
  const current = result?.key === key ? result : undefined;
  const series = current?.series;
  return <div className="mx-strike">
    <div className="mx-head"><div className="mx-kicker">{fixture ? "Recorded candles" : market.sym + " / USD"}
      <Info label="Candle sources and precision">CoinGecko USD candles · approximate. Candle timestamps are UTC. The target and end come from the devnet market. Display uses JavaScript floats. Resolution uses the keeper’s median.{series && " Read " + utc(Date.parse(series.at)/1000) + "."}</Info></div>
      {!compact && <div className="mx-tabs">{(Object.keys(intervals) as Frame[]).map(tf =>
        <button key={tf} aria-pressed={frame===tf} disabled={fixture && tf !== "1m"} onClick={() => setFrame(tf)}>{tf}</button>)}</div>}
    </div>
    {series && Number(market.strike)>0 && Number.isFinite(Number(market.strike)) ? <Candles market={market} series={series} frame={frame} compact={compact}/> :
      <div className="mx-empty" role="status">{current ? "Coin chart unavailable" : "Loading candles…"}</div>}
    <small className="mx-source"><a href="https://www.coingecko.com/en/api">Data provided by CoinGecko</a> · approx</small>
  </div>;
}
