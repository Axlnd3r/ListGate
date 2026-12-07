// Server-only configuration. Values come from the environment (Vercel dashboard or a local shell);
// they are never sent to the browser.
import "server-only";
import { Connection } from "@solana/web3.js";
import { createCoinGeckoClient, type CoinGeckoClient } from "@tenmon/data/coingecko";

function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing environment variable ${name}.`);
  return v;
}

let cg: CoinGeckoClient | null = null;
let mainnet: Connection | null = null;

export function deps() {
  cg ??= createCoinGeckoClient({ apiKey: need("COINGECKO_API_KEY"), baseUrl: need("COINGECKO_BASE_URL") });
  mainnet ??= new Connection(need("MAINNET_RPC_URL"), "confirmed");
  return { cg, conn: mainnet, now: () => new Date() };
}

let chartCg: CoinGeckoClient | null = null;
/** A CoinGecko client with a short cache, for live charts. */
export function chartClient(): CoinGeckoClient {
  chartCg ??= createCoinGeckoClient({ apiKey: need("COINGECKO_API_KEY"), baseUrl: need("COINGECKO_BASE_URL"), ttlMs: 10_000 });
  return chartCg;
}

/** Which sponsor RPC serves mainnet reads, for the sources panel. Never returns the URL itself. */
export function rpcProvider(): string {
  const u = process.env.MAINNET_RPC_URL ?? "";
  if (u.includes("helius")) return "Helius";
  if (u.includes("orbitflare")) return "OrbitFlare";
  return "Solana RPC";
}
