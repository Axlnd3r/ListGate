"use client";

import { useEffect, useState } from "react";
import type { Asset } from "@/lib/assets";

function age(iso: string | null, now: number | null): string {
  if (!iso || now === null) return "—";
  const s = Math.max(0, (now - Date.parse(iso)) / 1000);
  if (!Number.isFinite(s)) return "—";
  if (s < 3600) return `${Math.round(s / 60)} min`;
  if (s < 86400) return `${Math.round(s / 3600)} h`;
  return `${Math.round(s / 86400)} d`;
}

export function CoinPreview({ asset }: { asset: Asset }) {
  const [now, setNow] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => setNow(Date.now()), []);

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      /* clipboard blocked: nothing to do */
    }
  }

  return (
    <div className="d-pad">
      <div className="d-head">
        {asset.image ? <img src={asset.image} alt="" /> : <span className="ph" />}
        <div className="d-name">
          <b>{asset.symbol}</b>
          <span>{asset.name}</span>
        </div>
        <span className={`vb ${asset.verdict}`}>{asset.verdict}</span>
      </div>
      <div className="d-eb">Cost to fake +10% · correction assumed</div>
      <div className="d-big">{asset.cost10}</div>
      <div className="d-meter" aria-hidden>
        <i style={{ width: `${Math.max(1.5, Math.min(100, (asset.ratio10 / 4) * 100))}%` }} />
        <b />
      </div>
      <div className="d-cap">
        <span>{asset.ratio10.toFixed(1)}× the $100 a $1,000 market pays</span>
        <span>3× threshold</span>
      </div>
      <dl className="d-kv">
        <div>
          <dt>Low case, nobody corrects</dt>
          <dd>{asset.cost10Low}</dd>
        </div>
        <div>
          <dt>Largest safe market</dt>
          <dd>{asset.maxSafe}</dd>
        </div>
        <div>
          <dt>Quote depth (on-chain)</dt>
          <dd>{asset.depth}</dd>
        </div>
        <div>
          <dt>24 h volume (CoinGecko)</dt>
          <dd>{asset.volume}</dd>
        </div>
        <div>
          <dt>Pool age</dt>
          <dd>{age(asset.createdAt, now)}</dd>
        </div>
        <div>
          <dt>Pool</dt>
          <dd className="mono">
            {asset.address.slice(0, 4)}…{asset.address.slice(-4)}
          </dd>
        </div>
      </dl>
      <div className="d-source">RPC slot {asset.slot.toLocaleString("en-US")} · computed estimates · keeper median</div>
      <div className="d-actions">
        <a className="mbtn sm" href={`/pool/${asset.address}`}>
          Open report <kbd>↵</kbd>
        </a>
        <button type="button" className="btn ghost" onClick={() => copy(asset.address)}>
          {copied ? "Copied" : "Copy pool address"}
        </button>
      </div>
    </div>
  );
}
