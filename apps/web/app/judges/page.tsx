import type { Metadata } from "next";
import { COINGECKO_ATTRIBUTION } from "@tenmon/data/coingecko";
import { Glyph } from "@/components/Glyph";
import { published } from "@/lib/records";

export const metadata: Metadata = { title: "For judges — ListGate" };

// Records anyone can re-run; each was VERIFIED with `pnpm verify` and no environment on 11 Dec 2026.
const VERDICT = published[0].signature;
const MEASURE = published[3].signature;

const PATH: { t: string; href: string; label: string; what: string }[] = [
  { t: "0:00", href: "/simulate", label: "Replay Figure / SOL", what: "Try a smaller position, then remove liquidity. Compare the last passing cent with the original memo." },
  { t: "0:30", href: "/#board", label: "Check a live coin", what: "Choose a pool. Change the size or oracle and see what flips the verdict." },
  { t: "1:00", href: `/verify/${VERDICT}`, label: "Re-run a published verdict", what: "Compare the stored input with the devnet memo. Press “Tamper with one number” to see the hash check fail." },
  { t: "1:30", href: "/measured", label: "Explore price recovery", what: "See how often prices recovered in busy pools and why the data is inconclusive for quiet pools." },
  { t: "2:15", href: "/cases/dec-8", label: "Read the 8 Dec case", what: "Follow two markets from opening to the re-check that stopped buys after liquidity vanished." },
  { t: "2:45", href: "/refusals", label: "See when ListGate said no", what: "Inspect the memos behind refused markets, stopped buys and withheld resolutions." },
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
        An oracle may rely on a single thin pool for a new Solana coin. ListGate uses mainnet reserves and
        CoinGecko prices to compare the cost of moving that price with the potential payout. The result is
        a listing verdict and a market size limit you can check against the published record.
      </p>
      <nav aria-label="Three-minute tour" className="tour">
        {PATH.map(step => (
          <a key={step.href} href={step.href}>
            <span className="mono">{step.t}</span>
            <strong>{step.label}</strong>
            <span className="fg2">{step.what}</span>
            <Glyph name="arrow" />
          </a>
        ))}
      </nav>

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
              <li>Costs are estimates with labelled assumptions; arbitrage speed and the busy-pool threshold remain assumptions.</li>
              <li>Markets run on devnet with test dollars; ListGate resolves them from CoinGecko candles. You can audit the stored inputs.</li>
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
