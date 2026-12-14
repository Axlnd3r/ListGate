"use client";
// "See the gate in action": tabs over one coin. Every tab is backed by a real call to ListGate's API;
// the right panel shows the request, the real status and latency, and an excerpt of the real response.
import { useEffect, useState } from "react";
import { limitUsd, usd } from "@/lib/fmt";
import { coinBands, coinIsQuote, type Band } from "@/lib/coin";
import { LiveChart } from "./LiveChart";
import { D, passingCents } from "@tenmon/core";

export interface ApiCoin {
  address: string;
  symbol: string;
  image: string | null;
}

type Tab = "COST" | "VERDICT" | "PRICE" | "PATHS" | "RECORD";
const TABS: [Tab, string][] = [
  ["COST", "Cost data"],
  ["VERDICT", "Verdict data"],
  ["PRICE", "Price data"],
  ["PATHS", "Attack paths"],
  ["RECORD", "Record data"],
];
// One blue ramp for the attack paths (deep to light), so each path keeps its own shade without a second hue.
const BADGE = ["#63a1ff", "#56c2ff", "#a9c9ff", "#3f74d6", "#8b8c8d", "#6a6b6c"];
const PATH = { A_ATOMIC_BUNDLE: "Atomic bundle", B_LEADER_WINDOW: "Leader window", C_TIMED: "Timed pushes", C_CONTINUOUS: "Hold vs arbitrage" } as const;

interface Scen { scenario: keyof typeof PATH; direction: "up" | "down"; applicable: boolean; reason: string; costUsd?: string; pushes?: number }
interface Gate {
  overall: { verdict: "PASS" | "WARN" | "FAIL"; ratio: string | null; rewardUsd: string; maxSafeUsd: string; safetyFactor: string; targetMoveBps: number };
  perTarget: { range: { targetMoveBps: number; scenarios: Scen[]; headline: Scen; exactness: string }; verdict: { verdict: string; ratio: string | null } }[];
  pushTable: { direction: "up" | "down"; moveBps: number; capitalUsd: string }[];
  assumptionsHash: string;
  exactness: string;
  input: { pool: { slot: number; baseMint: string; quoteMint: string; baseReserve: { source: string; exactness: string; slot?: number } } };
}

const n = (s: string | null | undefined) => (s == null ? NaN : Number(s));
const money = (s: string | undefined) => (s ? usd(new D(s)) : "n/a");

function trim(x: unknown): unknown {
  if (typeof x === "string" && /^-?\d+\.\d{7,}$/.test(x)) return String(Number(Number(x).toPrecision(7)));
  if (Array.isArray(x)) return x.map(trim);
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, trim(v)]));
  return x;
}

function highlight(json: string): string {
  const esc = json.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return esc.replace(/("(?:\\.|[^"\\])*")(\s*:)?|\b(-?\d+(?:\.\d+)?(?:e[+-]?\d+)?)\b|\b(true|false|null)\b/g, (m, str, colon, num, lit) => {
    if (str) return colon ? `<span class="jk">${str}</span>${colon}` : `<span class="js">${str}</span>`;
    if (num) return `<span class="jn">${num}</span>`;
    if (lit) return `<span class="jl">${lit}</span>`;
    return m;
  });
}

function bestCost(s: Scen[], dir: "up" | "down"): Scen | null {
  let b: Scen | null = null;
  for (const x of s) if (x.direction === dir && x.applicable && x.costUsd && (!b || n(x.costUsd) < n(b.costUsd))) b = x;
  return b;
}

export function ApiInAction({ coins }: { coins: ApiCoin[] }) {
  const [tab, setTab] = useState<Tab>("COST");
  const [ci, setCi] = useState(0);
  const [gates, setGates] = useState<Record<string, { g: Gate; ms: number; status: number } | { err: string; status: number; ms: number }>>({});
  const [candles, setCandles] = useState<Record<string, { body: unknown; ms: number; status: number }>>({});
  const coin = coins[ci]!;
  const q = `pool=${coin.address}&profile=KEEPER_MEDIAN&size=1000`;

  useEffect(() => {
    if (gates[coin.address]) return;
    const t0 = performance.now();
    fetch(`/api/gate?${q}`, { cache: "no-store" })
      .then(async (r) => {
        const ms = Math.round(performance.now() - t0);
        const j = await r.json();
        setGates((g) => ({ ...g, [coin.address]: r.ok ? { g: j as Gate, ms, status: r.status } : { err: (j as { error?: string }).error ?? "error", status: r.status, ms } }));
      })
      .catch(() => setGates((g) => ({ ...g, [coin.address]: { err: "Network error", status: 0, ms: 0 } })));
  }, [coin.address]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (tab !== "PRICE" || candles[coin.address]) return;
    const t0 = performance.now();
    fetch(`/api/candles?pool=${coin.address}&tf=5m`, { cache: "no-store" })
      .then(async (r) => {
        const ms = Math.round(performance.now() - t0);
        const body: unknown = await r.json();
        setCandles((c) => ({ ...c, [coin.address]: { body, ms, status: r.status } }));
      })
      .catch(() => undefined);
  }, [tab, coin.address]); // eslint-disable-line react-hooks/exhaustive-deps

  const res = gates[coin.address];
  const g = res && "g" in res ? res.g : null;

  // Left widget
  let widget: React.ReactNode = <div className="aia-wait">Calling the gate…</div>;
  if (res && "err" in res) widget = <div className="aia-wait">The gate returned {res.status}: {res.err}. No numbers are shown.</div>;
  else if (g) {
    if (tab === "COST") {
      const cards = g.perTarget.flatMap((p) =>
        (["up", "down"] as const).map((dir) => {
          const b = bestCost(p.range.scenarios, dir);
          const cap = g.pushTable.find((x) => x.direction === dir && x.moveBps === p.range.targetMoveBps);
          return { bps: p.range.targetMoveBps, dir, b, cap };
        }),
      );
      const total = cards.reduce((s, c) => s + Math.log10(1 + n(c.b?.costUsd)), 0);
      widget = (
        <div className="aia-card">
          <div className="aia-title">
            {coin.image ? <img src={coin.image} alt="" /> : <span className="ph" />} {coin.symbol} cost to fake
          </div>
          <div className="stack">
            {cards.map((c, i) => (
              <span key={i} style={{ flex: Math.log10(1 + n(c.b?.costUsd)) / total || 0.01, background: BADGE[i] }} />
            ))}
          </div>
          <div className="hgrid">
            {cards.map((c, i) => (
              <div key={i} className="hcard">
                <span className="badge" style={{ color: BADGE[i], background: `${BADGE[i]}22` }}>0{i + 1}</span>
                <div className="hk">
                  {c.dir === "up" ? "+" : "−"}
                  {c.bps / 100}% {c.dir}
                </div>
                <div className="hv">{money(c.b?.costUsd)}</div>
                <div className="hrow">
                  <span>CAPITAL</span>
                  <span>PATH</span>
                </div>
                <div className="hrow v">
                  <span>{money(c.cap?.capitalUsd)}</span>
                  <span>{c.b ? PATH[c.b.scenario].split(" ")[0] : "n/a"}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    } else if (tab === "VERDICT") {
      const r = n(g.overall.ratio);
      const f = Number.isFinite(r) ? Math.max(0, Math.min(1, r / 4)) : 1;
      const a = Math.PI * (1 - f);
      widget = (
        <div className="aia-card" style={{ textAlign: "center" }}>
          <div className="aia-title" style={{ justifyContent: "center" }}>
            Safe to open a $1,000 market on {coin.symbol}?
          </div>
          <svg width="220" height="130" viewBox="0 0 160 96" style={{ margin: "10px auto 0", display: "block" }} aria-hidden>
            <path d="M18 80 A62 62 0 0 1 142 80" fill="none" stroke="#1b1c1e" strokeWidth="12" strokeLinecap="round" />
            <path d={`M18 80 A62 62 0 0 1 ${(80 + Math.cos(a) * 62).toFixed(2)} ${(80 - Math.sin(a) * 62).toFixed(2)}`} fill="none" stroke="#63a1ff" strokeWidth="12" strokeLinecap="round" />
            <text x="80" y="72" textAnchor="middle" fontSize="26" fill="#ffffff" fontWeight="400" letterSpacing="0">
              {Number.isFinite(r) ? `${r.toFixed(1)}×` : "∞"}
            </text>
            <text x="80" y="88" textAnchor="middle" fontSize="9" fill="#8b8c8d">
              cost ÷ prize · bar 3×
            </text>
          </svg>
          <div className="yn">
            <span className={g.overall.verdict !== "PASS" ? "on" : ""}>No</span>
            <span className={g.overall.verdict === "PASS" ? "on" : ""}>Yes</span>
          </div>
          <div className="vrows">
            <div><span>Weakest move</span><span>+{g.overall.targetMoveBps / 100}%</span></div>
            <div><span>Prize at that move</span><span>{money(g.overall.rewardUsd)}</span></div>
            <div><span>Largest safe market</span><span>{limitUsd(new D(g.overall.maxSafeUsd))}</span></div>
          </div>
        </div>
      );
    } else if (tab === "PRICE") {
      const bands: Band[] = coinBands((m, dir) => {
        const p = g.perTarget.find((x) => x.range.targetMoveBps === m);
        const b = p ? bestCost(p.range.scenarios, dir) : null;
        return b ? money(b.costUsd) : null;
      }, coinIsQuote(g.input.pool.baseMint, g.input.pool.quoteMint));
      widget = (
        <div className="aia-card">
          <LiveChart key={coin.address} pool={coin.address} bands={bands} />
        </div>
      );
    } else if (tab === "PATHS") {
      const p10 = g.perTarget.find((p) => p.range.targetMoveBps === 1000) ?? g.perTarget[0]!;
      const head = p10.range.headline;
      const ups = p10.range.scenarios.filter((s) => s.direction === head.direction);
      widget = (
        <div className="aia-card">
          <div className="aia-title">
            {coin.image ? <img src={coin.image} alt="" /> : <span className="ph" />} {coin.symbol} · four ways to push it {head.direction === "up" ? "+" : "−"}10%
          </div>
          <div className="hgrid two">
            {ups.map((s, i) => (
              <div key={s.scenario} className={`hcard ${s.applicable ? "" : "na"} ${s.scenario === head.scenario ? "best" : ""}`}>
                <span className="badge" style={{ color: BADGE[i], background: `${BADGE[i]}22` }}>0{i + 1}</span>
                <div className="hk">{PATH[s.scenario]}</div>
                <div className="hv">{s.applicable ? money(s.costUsd) : "n/a"}</div>
                <div className="hr">{s.applicable ? (s.pushes ? `${s.pushes} pushes` : "one shot") : "not possible for this oracle"}</div>
              </div>
            ))}
          </div>
        </div>
      );
    } else {
      widget = (
        <div className="aia-card">
          <div className="aia-title">What a published verdict says</div>
          <pre className="memo">
            tenmon:v2 verdict=<b>{g.overall.verdict}</b>
            {"\n"}hash={g.assumptionsHash.slice(0, 20)}…{"\n"}pool={coin.address.slice(0, 8)}…{coin.address.slice(-4)} slot={g.input.pool.slot}
            {"\n"}profile=KEEPER_MEDIAN target_bps={g.overall.targetMoveBps}
            {"\n"}max_safe_usd={passingCents(new D(g.overall.maxSafeUsd)).toFixed(2)} S={g.overall.safetyFactor}
          </pre>
          <p className="xs muted" style={{ marginTop: 14 }}>
            Written to Solana devnet as an SPL Memo. sha256 of the inputs file must equal the hash. Overall exactness: {g.exactness}.
          </p>
          <a className="btn ghost" href={`/pool/${coin.address}`} style={{ marginTop: 8 }}>
            Publish from the coin page
          </a>
        </div>
      );
    }
  }

  // Right panel: request and real response excerpt
  let reqText = `GET /api/gate\n  ?pool=${coin.address.slice(0, 6)}…${coin.address.slice(-4)}\n  &profile=KEEPER_MEDIAN\n  &size=1000`;
  let status = res ? res.status : 0;
  let ms = res ? res.ms : 0;
  let excerpt: unknown = { pending: true };
  if (tab === "PRICE") {
    reqText = `GET /api/candles\n  ?pool=${coin.address.slice(0, 6)}…${coin.address.slice(-4)}\n  &tf=5m`;
    const c = candles[coin.address];
    status = c?.status ?? 0;
    ms = c?.ms ?? 0;
    const b = c?.body as { candles?: unknown[]; source?: string; at?: string } | undefined;
    excerpt = b ? { tf: "5m", candles: (b.candles ?? []).slice(-3), source: b.source, at: b.at, "…": `${(b.candles ?? []).length} candles` } : { pending: true };
  } else if (g) {
    if (tab === "COST") excerpt = { perTarget: g.perTarget.map((p) => ({ targetMoveBps: p.range.targetMoveBps, headline: { scenario: p.range.headline.scenario, direction: p.range.headline.direction, costUsd: p.range.headline.costUsd } })) };
    else if (tab === "VERDICT") excerpt = { overall: g.overall };
    else if (tab === "PATHS") excerpt = { scenarios: (g.perTarget.find((p) => p.range.targetMoveBps === 1000) ?? g.perTarget[0]!).range.scenarios.filter((s) => s.direction === "up").map(({ reason: _r, ...s }) => s) };
    else excerpt = { assumptionsHash: g.assumptionsHash, exactness: g.exactness, input: { pool: { slot: g.input.pool.slot, baseReserve: { source: g.input.pool.baseReserve.source, exactness: g.input.pool.baseReserve.exactness } } } };
  } else if (res && "err" in res) excerpt = { error: res.err };

  return (
    <div className="aia">
      <div className="tabs" role="tablist">
        {TABS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>
            {label}
          </button>
        ))}
      </div>
      <div className="aia-body">
        <div className="aia-left">
          <div className="chips">
            {coins.map((c, i) => (
              <button key={c.address} className={i === ci ? "on" : ""} onClick={() => setCi(i)}>
                {c.image ? <img src={c.image} alt="" /> : <span className="ph" />}
                {c.symbol}
              </button>
            ))}
          </div>
          <div key={`${tab}-${coin.address}`} className="aia-anim">
            {widget}
          </div>
        </div>
        <div className="aia-right">
          <div className="qbox">
            <div className="qh">
              <span>Query</span>
              <span>REST</span>
            </div>
            <pre>
              <span className="jk">{reqText.split("\n")[0]!.split(" ")[0]}</span> {reqText.slice(reqText.indexOf(" ") + 1)}
            </pre>
          </div>
          <div className="qbox">
            <div className="qh">
              <span>Response</span>
              <span className="lime">{status ? `${status} ${status === 200 ? "OK" : ""} · ${ms}ms` : "…"}</span>
            </div>
            <pre dangerouslySetInnerHTML={{ __html: highlight(JSON.stringify(trim(excerpt), null, 2)) }} />
          </div>
        </div>
      </div>
    </div>
  );
}
