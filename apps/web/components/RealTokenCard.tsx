// "Is it the real token?" (ListGate L-2). Server component: renders a RealTokenResult as is.
// Every row comes from a fixed rule over CoinGecko facts; the sources line lists each endpoint and
// when it was read. Wording never says "safe".
import { COINGECKO_ATTRIBUTION } from "@tenmon/data/coingecko";
import type { RealTokenResult } from "@/lib/realtoken-service";

const MARK: Record<string, string> = { ok: "✓", info: "i", warn: "!", fail: "✕", unknown: "?" };
const HEAD_CLASS: Record<string, string> = { STOP: "stop", CAUTION: "caution", "NO RED FLAGS FOUND": "clear", UNKNOWN: "unknown" };

const short = (m: string) => `${m.slice(0, 4)}…${m.slice(-4)}`;
const hms = (iso: string) => iso.slice(11, 19) + " UTC";
function usdText(v: { toNumber(): number } | null): string {
  if (!v) return "—";
  const n = v.toNumber();
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}k`;
  if (n >= 1) return `$${n.toFixed(2)}`;
  return n > 0 ? "< $1" : "$0";
}

export function RealTokenCard({ r, compact = false }: { r: RealTokenResult; compact?: boolean }) {
  const { report } = r;
  return (
    <section className="rt" aria-label="Real-token check" data-identity={report.identity} data-headline={report.headline}>
      <div className="rt-top">
        <span className="eyebrow">Is it the real token?</span>
        <span className={`rt-badge ${HEAD_CLASS[report.headline]}`}>{report.headline}</span>
      </div>
      <h3 className="rt-sum">{report.summary}</h3>

      {report.realOne && (
        <a className="rt-real" href={`/token/${report.realOne.mint}`}>
          <span className="muted xs">{report.identity === "TICKER_TAKEN" ? "The CoinGecko-listed one" : "The bigger one"}</span>
          <span>
            <b>{report.realOne.symbol}</b> {report.realOne.name} · <span className="mono">{short(report.realOne.mint)}</span> ·{" "}
            {usdText(report.realOne.totalReserveUsd)} liquidity
          </span>
          <span className="rt-go">Check it →</span>
        </a>
      )}

      {report.rows.length > 0 && (
        <ul className="rt-rows">
          {report.rows
            .filter((x) => !compact || x.status !== "ok")
            .map((x) => (
              <li key={x.id} className={x.status}>
                <span className="rt-mark" aria-label={x.status}>{MARK[x.status]}</span>
                <span className="rt-label">{x.label}</span>
                <span className="rt-detail">{x.detail}</span>
              </li>
            ))}
        </ul>
      )}

      {report.twins.length > 0 && (
        <details className="rt-twins">
          <summary>
            {report.twins.length} other token{report.twins.length === 1 ? "" : "s"} with this ticker or name
          </summary>
          <div className="board">
            <table>
              <thead>
                <tr><th>Token</th><th>Mint</th><th>CoinGecko</th><th className="num">Liquidity</th></tr>
              </thead>
              <tbody>
                {report.twins.slice(0, 15).map((t) => (
                  <tr key={t.mint}>
                    <td>{t.symbol} <span className="muted">{t.name}</span>{t.lookAlike ? <span className="chip unverified">look-alike letters</span> : null}</td>
                    <td className="mono small"><a href={`/token/${t.mint}`}>{short(t.mint)}</a></td>
                    <td>{t.coingeckoCoinId ? <span>listed: {t.coingeckoCoinId}</span> : <span className="muted">not listed</span>}</td>
                    <td className="num">{usdText(t.totalReserveUsd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}

      <p className="rt-src xs muted">
        Sources:{" "}
        {r.sources.map((s, i) => (
          <span key={s.endpoint + i} title={`${s.endpoint}\nread ${s.at}`}>
            {i > 0 ? " · " : ""}
            {s.what}
          </span>
        ))}
        {r.sources.length ? ` · read ${hms(r.readAt)}` : ""} · <a href={COINGECKO_ATTRIBUTION.url}>{COINGECKO_ATTRIBUTION.text}</a>. Fixed rules, no AI in
        the verdict. &ldquo;No red flags found&rdquo; is not a guarantee.
        {r.errors.length > 0 && <span className="rt-err"> Not read: {r.errors.join("; ")}.</span>}
      </p>
    </section>
  );
}
