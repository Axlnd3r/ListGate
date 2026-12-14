import type { Metadata } from "next";
import { Geist, JetBrains_Mono } from "next/font/google";
import type { ReactNode } from "react";
import { CitrineButton } from "@/components/Pix";
import { Reveal } from "@/components/Reveal";
import { rpcProvider } from "@/lib/env";
import "./globals.css";

const sans = Geist({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  icons: { icon: "/tenmon-logo.png" },
  title: "ListGate — know what it costs to fake a price",
  description:
    "Every new Solana coin, read from mainnet and priced: the cheapest way to fake its price, PASS / WARN / FAIL, and the largest market it can safely back.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>
        <header className="top">
          <a className="logo" href="/" aria-label="ListGate home">
            <img src="/tenmon-logo.png" alt="" width="36" height="36" />
            <span>LISTGATE</span>
          </a>
          <nav className="navbox">
            <a href="/judges">Judges</a>
            <a href="/markets">Markets</a>
            <a className="hide-sm" href="/verify">Verify</a>
            <a className="hide-sm" href="/refusals">Refusals</a>
            <a className="hide-sm" href="/#gate">Gate</a>
            <a className="hide-sm" href="/#coverage">Coverage</a>
            <a className="hide-sm" href="/#board">Board</a>
            <a className="hide-sm" href="/#api">API</a>
            <a className="hide-sm" href="https://github.com/Axlnd3r/ListGate">GitHub</a>
            <CitrineButton href="/#check">Check a coin</CitrineButton>
          </nav>
        </header>
        <div className="frame">
          {children}
          <footer className="site">
            <div className="foot-grid">
              <div>
                <div className="logo sm">
                  <img src="/tenmon-logo.png" alt="" width="28" height="28" />
                  LISTGATE
                </div>
                <p>The gate before a market lists a coin.</p>
              </div>
              <div>
                <p>Research tool, not financial advice. Estimates with stated assumptions. Mainnet is read only; every write goes to devnet.</p>
                <p>
                  Mainnet reads (read-only) through one RPC endpoint: {rpcProvider()}, with no automatic fallback. Market data: <a href="https://www.coingecko.com/en/api">Data provided by CoinGecko</a>.
                  Prior art: Euler, Chaos Labs, Uniswap Labs, Paradigm. Not endorsed by any sponsor or protocol named here.
                </p>
              </div>
            </div>
          </footer>
        </div>
        <Reveal />
      </body>
    </html>
  );
}
