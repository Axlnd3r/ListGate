import type { MarketCard } from "@/lib/markets-home";

export const statusText = { open: "Open", awaiting: "Awaiting resolution", resolved: "Resolved" };
export function tradeStatsUnavailable(m: MarketCard) {
  return ("error" in m.stats && Boolean(m.stats.error)) || ("statsError" in m && Boolean(m.statsError));
}

export const question = (m: MarketCard) => m.name || `Will ${m.sym} be above $${m.strike}?`;
export const number = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 6 });
export const pct = (n: number | null) => n === null ? "Unavailable" : n.toLocaleString("en-US", { style: "percent", maximumFractionDigits: 2 });
export const quotePrice = (m: MarketCard) => m.resolved ? m.winner?.toUpperCase() ?? "Unavailable" : pct(m.yesPrice);
export const utc = (seconds: number) => new Date(seconds * 1000).toISOString().slice(0, 19).replace("T", " ") + " UTC";
export const short = (address: string) => address.slice(0, 5) + "…" + address.slice(-5);
export const explorer = (kind: "address" | "tx", id: string) => `https://explorer.solana.com/${kind}/${encodeURIComponent(id)}?cluster=devnet`;
/** New buys are stopped: ListGate flagged the market (memo), or its live re-check fails (same rule as lib/markets-home.ts). */
export const buysPaused = (m: Pick<MarketCard, "flag" | "regate">) => Boolean(m.flag) || m.regate?.ok === false;
export const usd = (n: number) => "$" + n.toLocaleString("en-US", n < 1 ? { maximumSignificantDigits: 3 } : { maximumFractionDigits: 2 });
