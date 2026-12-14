import type { Metadata } from "next";
import { Geist_Mono, Inter } from "next/font/google";
import type { ReactNode } from "react";
import { Logo } from "@/components/Logo";
import { Navigation } from "@/components/Navigation";
import { rpcProvider } from "@/lib/env";
import "./globals.css";

const sans = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  title: "ListGate — price the attack before you list a coin",
  description:
    "Estimate the cost of manipulating a Solana pool, check the verdict for your market size and re-run published results.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>
        <Navigation />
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
