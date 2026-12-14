// Server-only configuration. Values come from the environment (Vercel dashboard or a local shell);
// they are never sent to the browser. What runs with which key: README "Which key runs what".
import "server-only";
import { Connection } from "@solana/web3.js";
import { createCoinGeckoClient, type CoinGeckoClient } from "@tenmon/data/coingecko";

/** Solana's public mainnet endpoint, rate-limited (https://solana.com/docs/references/clusters). Read only. */
export const PUBLIC_MAINNET_RPC = "https://api.mainnet-beta.solana.com";
/** CoinGecko paid-plan base; a Demo key uses https://api.coingecko.com/api/v3 (https://docs.coingecko.com/reference/authentication). */
export const DEFAULT_COINGECKO_BASE_URL = "https://pro-api.coingecko.com/api/v3";

function coingecko(ttlMs?: number): CoinGeckoClient {
  const baseUrl = process.env.COINGECKO_BASE_URL || DEFAULT_COINGECKO_BASE_URL;
  // The Demo plan's host takes the demo header; the paid host takes the pro header.
  const plan = /\/\/api\.coingecko\.com/.test(baseUrl) ? "demo" : "pro";
  // An empty key is allowed: every CoinGecko call then fails with "key not set", and pages say so.
  return createCoinGeckoClient({ apiKey: process.env.COINGECKO_API_KEY ?? "", baseUrl, plan, ...(ttlMs ? { ttlMs } : {}) });
}

let cg: CoinGeckoClient | null = null;
let mainnet: Connection | null = null;

export function deps() {
  cg ??= coingecko();
  mainnet ??= new Connection(process.env.MAINNET_RPC_URL || PUBLIC_MAINNET_RPC, "confirmed");
  return { cg, conn: mainnet, now: () => new Date() };
}

let chartCg: CoinGeckoClient | null = null;
/** A CoinGecko client with a short cache, for live charts. */
export function chartClient(): CoinGeckoClient {
  chartCg ??= coingecko(10_000);
  return chartCg;
}

/** Which RPC serves mainnet reads, for the sources panel. Never returns the URL itself. */
export function rpcProvider(): string {
  const u = process.env.MAINNET_RPC_URL ?? "";
  if (!u) return "public Solana RPC (rate-limited)";
  if (u.includes("helius")) return "Helius";
  if (u.includes("orbitflare")) return "OrbitFlare";
  return "Solana RPC";
}

/** Why the board (megafilter, Analyst plan only) cannot load with this configuration, or null. Never returns the key. */
export function boardConfigNote(): string | null {
  if (!process.env.COINGECKO_API_KEY) return "COINGECKO_API_KEY is not set.";
  if (/\/\/api\.coingecko\.com/.test(process.env.COINGECKO_BASE_URL ?? "")) return "The board uses CoinGecko's megafilter, which needs the Analyst plan; a Demo key does not cover it. Paste a token mint to check it.";
  return null;
}
