import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "TenMon",
  description: "What does it cost to fake this token's price? A listing gate for Solana perps and prediction markets.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="site">
          <div className="in">
            <a className="brand" href="/">TenMon</a>
            <span className="tag">What does it cost to fake this token&apos;s price?</span>
          </div>
        </header>
        <main>{children}</main>
        <footer className="site">
          <div className="in">
            <p>
              Research tool, not financial advice. Estimates with stated assumptions. Devnet only. Mainnet is read, never
              written.
            </p>
            <p>
              Prior art: Euler (oracle manipulation cost), Chaos Labs, Uniswap Labs (TWAP oracle research), Paradigm. Not
              endorsed by Solana, CoinGecko, Helius, OrbitFlare, percolator or any protocol named here.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
