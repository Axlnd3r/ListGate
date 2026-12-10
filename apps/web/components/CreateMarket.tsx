"use client";
// "Open a gated market" on a coin's page: ListGate sizes the pm-AMM deposit by what faking the resolution
// would cost, or refuses. DEVNET, test dollars.
import { useState } from "react";

const STRIKES = [
  { k: "1.05", label: "+5%" },
  { k: "1.1", label: "+10%" },
  { k: "1.25", label: "+25%" },
  { k: "0.9", label: "−10%" },
];
const DURS = [
  { k: "600", label: "10 min" },
  { k: "1800", label: "30 min" },
  { k: "3600", label: "1 h" },
];

export function CreateMarket({ pool, symbol }: { pool: string; symbol: string }) {
  const [strike, setStrike] = useState("1.1");
  const [dur, setDur] = useState("1800");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<{ ok: boolean; text: string; href?: string } | null>(null);

  async function create() {
    setBusy(true);
    setRes(null);
    try {
      const r = await fetch(`/api/markets?pool=${pool}&strike=${strike}&dur=${dur}`, { method: "POST" });
      const j = (await r.json()) as { market?: { pda: string; name: string; dep: number; cost: string }; error?: string; refused?: boolean };
      if (j.market) {
        setRes({ ok: true, text: `Opened "${j.market.name}" with ${j.market.dep} tUSD of liquidity (faking it costs $${j.market.cost}).`, href: `/markets/${j.market.pda}` });
        setTimeout(() => (location.href = `/markets/${j.market!.pda}`), 1200);
      } else setRes({ ok: false, text: j.error ?? `Error ${r.status}` });
    } catch {
      setRes({ ok: false, text: "Network error." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <p className="small fg2" style={{ marginTop: 0 }}>
        Open a PREDICT pm-AMM market on {symbol} on Solana devnet. ListGate caps its liquidity so that faking the resolution
        price costs at least 3× what the market can pay out, and refuses when no safe size exists.
      </p>
      <div className="label sm muted" style={{ marginTop: 12 }}>Will {symbol} be above</div>
      <div className="seg" style={{ marginTop: 6 }}>
        {STRIKES.map((s) => (
          <button key={s.k} className={strike === s.k ? "on" : ""} onClick={() => setStrike(s.k)}>
            {s.label} vs now
          </button>
        ))}
      </div>
      <div className="label sm muted" style={{ marginTop: 12 }}>Ends in</div>
      <div className="seg" style={{ marginTop: 6 }}>
        {DURS.map((d) => (
          <button key={d.k} className={dur === d.k ? "on" : ""} onClick={() => setDur(d.k)}>
            {d.label}
          </button>
        ))}
      </div>
      <button className="btn" style={{ marginTop: 16 }} onClick={create} disabled={busy}>
        {busy ? "Sizing and opening…" : "Open a gated market"}
      </button>
      {res ? (
        <p className="toast" style={{ color: res.ok ? "var(--fg)" : "var(--citrine)" }}>
          {res.text} {res.href ? <a href={res.href}>Open it →</a> : null}
        </p>
      ) : null}
    </div>
  );
}
