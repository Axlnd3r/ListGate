import type { Metadata } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import { Pix } from "@/components/Pix";
import "./globals.css";

const sans = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });

export const metadata: Metadata = {
  title: "TenMon — the gate before a market lists a coin",
  description:
    "Every new Solana coin, read from mainnet and priced: the cheapest way to fake its price, PASS / WARN / FAIL, and the largest market it can safely back.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={sans.variable}>
      <body>
        <header className="top">
          <div className="wrap">
            <a className="logo" href="/">
              <span className="mark" />
              TENMON
            </a>
            <nav>
              <a className="hide-sm" href="/#gate">Gate</a>
              <a className="hide-sm" href="/#board">Board</a>
              <a className="hide-sm" href="/#api">API</a>
              <a className="hide-sm" href="https://github.com/Axlnd3r/TenMon">GitHub</a>
              <a className="btn citrine" href="/#check">
                <Pix />
                Check a coin
              </a>
            </nav>
          </div>
        </header>
        {children}
        <footer className="site">
          <div className="wrap">
            <p className="label sm" style={{ color: "var(--stone)" }}>TenMon · listing gate for Solana perps and prediction markets</p>
            <p>Research tool, not financial advice. Estimates with stated assumptions. Mainnet is read only; every write goes to devnet.</p>
            <p>
              Mainnet reads via Helius (OrbitFlare as fallback). Market data: <a href="https://www.coingecko.com/en/api">Data provided by CoinGecko</a>.
              Prior art: Euler, Chaos Labs, Uniswap Labs, Paradigm. Not endorsed by any sponsor or protocol named here.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
