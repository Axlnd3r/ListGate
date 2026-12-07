import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "TenMon — the cost to fake a price",
  description:
    "Live oracle-manipulation cost for Solana tokens. A listing gate for perps and prediction markets: PASS / WARN / FAIL and the largest safe market size, published on-chain.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="top">
          <div className="wrap">
            <a className="logo" href="/">
              <span className="mark" /> TenMon
            </a>
            <nav>
              <a href="/#board">Board</a>
              <a href="/#api">API</a>
              <a href="https://github.com/Axlnd3r/TenMon">GitHub</a>
            </nav>
          </div>
        </header>
        {children}
        <footer className="site">
          <div className="wrap">
            <p>Research tool, not financial advice. Estimates with stated assumptions. Mainnet is read only; every write goes to devnet.</p>
            <p>
              Mainnet reads via Helius (OrbitFlare as fallback). Market data:{" "}
              <a href="https://www.coingecko.com/en/api">Data provided by CoinGecko</a>. Prior art: Euler, Chaos Labs, Uniswap
              Labs, Paradigm. Not endorsed by any sponsor or protocol named here.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
