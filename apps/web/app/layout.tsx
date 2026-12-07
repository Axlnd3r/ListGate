import type { Metadata } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const sans = Geist({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-serif", display: "swap" });

export const metadata: Metadata = {
  title: "TenMon — what it costs to fake a price",
  description:
    "The newest Solana coins, read from mainnet and priced: what an attacker must burn to move each one, and how big a market it can safely back.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} ${serif.variable}`}>
      <body>
        <header className="top">
          <div className="wrap">
            <a className="logo" href="/">
              TenMon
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
