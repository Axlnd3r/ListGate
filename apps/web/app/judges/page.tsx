import type { Metadata } from "next";
import { COINGECKO_ATTRIBUTION } from "@tenmon/data/coingecko";

export const metadata: Metadata = { title: "For judges — ListGate" };

// Records anyone can re-run; each was VERIFIED with `pnpm verify` and no environment on 11 Dec 2026.
const VERDICT = "4ADKWowsoqUe693YCkhHF8UqFehmU3232okziZnBAhQ3hpTBf5Wm4bExSQL6w9opgt117P47jyFS76B7GF3kFgZq";
const MEASURE = "5NhDd84BG9Nmg5utAmAQHno1RCwxmptGw1qPsb1xSgpJtoUfjmqErbL81PeNgsKxoMtdaFEVD8ED5a92fM1cmZRE";

const PATH: { t: string; href: string; label: string; what: string }[] = [
  { t: "0:30", href: "/#board", label: "Check a live coin", what: "Open any coin on the board. Read the cost to fake its price, the verdict for your market size, and the line under it: what flips this verdict (size, oracle, pool depth)." },
  { t: "1:00", href: `/verify/${VERDICT}`, label: "Re-run a published verdict", what: "The memo on Solana devnet, the stored input, every number recomputed next to the one on record. Press Tamper with one number: the hash no longer matches, so the record is REFUSED." },
  { t: "1:30", href: "/measured", label: "See an assumption measured", what: "14,586 CoinGecko trades on 51 pools, locked on devnet before display: how fast a 5% push comes back. Busy pools: 4 in 5 within 7 s. What it does not prove is stated." },
  { t: "2:15", href: "/cases/dec-8", label: "Read the 8 Dec case", what: "Two markets opened 51–52 s after their pools were created; the re-check flagged both when faking fell under a cent, and the rules changed. Every step is a signed memo." },
  { t: "2:45", href: "/refusals", label: "See when ListGate said no", what: "Refused markets, stopped buys and refused resolutions, each with its memo and a Re-run link." },
];

const CG: [string, string][] = [
  ["Pool lists, liquidity, trade counts (megafilter, pool, token pools)", "Which pools the board prices; busy or quiet pool (how a market is priced)"],
  ["Quote-token USD price (simple token_price)", "Turns on-chain reserves into the dollar cost to fake a price"],
  ["15-second and minute candles (pool OHLCV)", "Market resolution (median of 30 samples), and refusing to resolve on thin data"],
  ["Trades per pool (pool trades)", "/measured: whether busy pools correct a push"],
  ["Token info, search, multi-token (on-chain tokens)", "Real-token check: is this mint the token you think it is?"],
];

export default function JudgesPage() {
  return (
    <main className="page">
      <div className="poolhead">
        <div>
          <div className="eyebrow">For judges</div>
          <h1 style={{ marginTop: 8 }}>ListGate in three minutes</h1>
        </div>
      </div>
      <p className="fg2" style={{ maxWidth: 820 }}>
        A new Solana coin often has one thin pool, and that pool is the only price an oracle can read. ListGate reads the
        pool from mainnet at one slot, prices with CoinGecko data the cheapest way to fake what the oracle sees, and compares
        it with what a market on that coin could pay out: PASS, WARN or FAIL, and the largest market that stays safe.
        Every verdict, market and resolution is a memo on Solana devnet with its exact input stored, so anyone can re-run it.
      </p>

      <section style={{ paddingTop: 24 }}>
        <div className="card">
          <h3>The 3-minute path</h3>
          <div className="vscroll">
            <table className="vtable">
              <thead><tr><th>By</th><th>Open</th><th>What to look at</th></tr></thead>
              <tbody>
                {PATH.map((p) => (
                  <tr key={p.href}><td className="xs">{p.t}</td><td><a href={p.href}>{p.label}</a></td><td className="memo small">{p.what}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section style={{ paddingTop: 16 }}>
        <div className="grid3">
          <div className="card">
            <h3>How CoinGecko data is used</h3>
            {CG.map(([data, decision]) => (
              <div className="kv" key={data}><span className="muted small">{data}</span><span className="small">{decision}</span></div>
            ))}
            <p className="xs" style={{ marginTop: 10 }}>
              Full endpoint list in the <a href="https://github.com/Axlnd3r/ListGate#how-coingecko-api-is-used">README</a>.{" "}
              <a href={COINGECKO_ATTRIBUTION.url}>{COINGECKO_ATTRIBUTION.text}</a>.
            </p>
          </div>
          <div className="card">
            <h3>Run it yourself</h3>
            <p>No keys needed for the tests and the re-runs (Node 24, pnpm 12):</p>
            <pre className="mono xs vpre">{`git clone https://github.com/Axlnd3r/ListGate
cd ListGate && pnpm install --frozen-lockfile
pnpm test
pnpm verify ${VERDICT}
pnpm verify ${MEASURE}`}</pre>
            <p className="xs">
              The full app needs a CoinGecko key and a mainnet RPC; publishing and markets need a devnet keypair. What works
              with which key: <a href="https://github.com/Axlnd3r/ListGate#which-key-runs-what">key matrix</a>.
            </p>
          </div>
          <div className="card">
            <h3>Limits, stated plainly</h3>
            <ul className="small" style={{ margin: 0, paddingLeft: 18, color: "var(--fg2)" }}>
              <li>Constant-product PumpSwap pools only.</li>
              <li>Costs are estimates with labelled assumptions; two of them (arbitrage speed, the busy-pool threshold) are measured but not proven.</li>
              <li>Markets run on devnet with test dollars; ListGate resolves them from CoinGecko candles. Auditable, not trustless.</li>
              <li>It does not catch admin-key takeovers, account-validation bugs or oracles that do not read a DEX pool.</li>
            </ul>
          </div>
        </div>
      </section>

      <p className="xs muted" style={{ marginTop: 16 }}>
        ListGate started as TenMon (4–8 Dec 2026, submitted to the Solana Perps &amp; Prediction Markets hackathon on 8 Dec);
        everything listed under &quot;New for Long Tail&quot; in the README was built from 9 Dec. Not endorsed by any sponsor or
        protocol named here.
      </p>
    </main>
  );
}
