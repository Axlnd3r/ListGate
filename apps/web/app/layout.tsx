import type { Metadata } from "next";
import { Geist_Mono, Inter } from "next/font/google";
import type { ReactNode } from "react";
import { Logo } from "@/components/Logo";
import { rpcProvider } from "@/lib/env";
import "./globals.css";

const sans = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  title: "ListGate — price the attack before you list a coin",
  description:
    "Every new Solana coin, read from mainnet and priced: the cheapest way to fake its price, PASS / WARN / FAIL, and the largest market it can safely back.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>
        <header className="top">
          <nav className="navbar" aria-label="Main">
            <a href="/" aria-label="ListGate home">
              <Logo />
            </a>
            <div className="navlinks">
              <a href="/judges">Judges</a>
              <a href="/markets">Markets</a>
              <a className="hide-sm" href="/verify">Verify</a>
              <a className="hide-sm" href="/measured">Measured</a>
              <a className="hide-sm" href="/refusals">Refusals</a>
              <a className="hide-sm" href="/#board">Board</a>
              <a className="hide-sm" href="/#api">API</a>
              <a className="hide-sm" href="https://github.com/Axlnd3r/ListGate">GitHub</a>
            </div>
            <a className="mbtn sm" href="/#check">
              Check a coin
            </a>
          </nav>
        </header>
        <div className="frame">
          {children}
          <footer className="site">
            <Logo size={20} />
            <div className="meta">
              <span>Mainnet read-only via {rpcProvider()}</span>
              <span>Writes on Solana devnet</span>
              <span>
                <a href="https://www.coingecko.com/en/api">Data provided by CoinGecko</a>
              </span>
            </div>
            <p>
              The gate before a market lists a coin. Research tool, not financial advice; estimates with stated assumptions. One
              RPC endpoint, with no automatic fallback. Prior art: Euler, Chaos Labs, Uniswap Labs, Paradigm. Not endorsed by any
              sponsor or protocol named here.
            </p>
          </footer>
        </div>
      </body>
    </html>
  );
}
