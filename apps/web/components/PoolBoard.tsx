import { D } from "@tenmon/core";
import type { BoardRow } from "@/lib/board";
import { limitUsd, usd } from "@/lib/fmt";

export function PoolBoard({ rows }: { rows: BoardRow[] }) {
  const maxCost = rows.reduce((m, r) => (r.cost10Keeper.gt(m) ? r.cost10Keeper : m), new D(10));
  return (
    <div className="board pool-board">
      <table aria-label="Pool estimates by cost to fake a 10% move">
        <thead>
          <tr>
            <th>Coin</th>
            <th className="r">Quote depth</th>
            <th className="r">24h volume</th>
            <th>To fake +10%</th>
            <th className="r">Low case</th>
            <th className="r">Largest safe market</th>
            <th>$1k market</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.address}>
              <td>
                <a className="tok" href={`/pool/${r.address}`}>
                  {r.image ? <img src={r.image} alt="" /> : <span className="ph" />}
                  <span>
                    <b>{r.symbol}</b>
                    <span className="xs muted mono">
                      {r.address.slice(0, 4)}…{r.address.slice(-4)} · slot {r.slot}
                    </span>
                  </span>
                </a>
              </td>
              <td className="r" data-label="Quote depth">{usd(r.quoteDepthUsd)}</td>
              <td className="r muted" data-label="24h volume">{r.volume24hUsd.isFinite() ? usd(r.volume24hUsd) : "—"}</td>
              <td data-label="To fake +10%">
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <span className="big-cost" style={{ minWidth: 64 }}>{usd(r.cost10Keeper)}</span>
                  <div className="bar" style={{ flex: 1 }}>
                    <span
                      style={{
                        width: `${Math.max(3, Math.min(100, (Math.log10(Math.max(1, r.cost10Keeper.toNumber())) / Math.log10(Math.max(10, maxCost.toNumber()))) * 100))}%`,
                        background: r.verdict1k === "PASS" ? "var(--dim2)" : "var(--blue)",
                        opacity: r.verdict1k === "WARN" ? 0.55 : 1,
                      }}
                    />
                  </div>
                </div>
              </td>
              <td className="r muted" data-label="Low case">{usd(r.cost10Spot)}</td>
              <td className="r" data-label="Largest safe market">{limitUsd(r.maxSafeKeeper)}</td>
              <td data-label="$1k market">
                <span className={`pill ${r.verdict1k}`}>{r.verdict1k}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
