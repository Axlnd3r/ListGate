// TenMon's market keeper (DEVNET): resolves markets that have ended and keeps a few markets open on the
// newest coins on the live board, each sized (or refused) by the gate. It runs after page views (throttled per
// server instance) and from POST /api/keeper (for a scheduler). Every action is an on-chain transaction from the
// publisher; refusals are published as memos so the gate's "no" is visible too.
import "server-only";
import { after } from "next/server";
import { getUniverse } from "./board";
import { MarketRefused, createGatedMarket, devnetConnection, marketViews, publishRefusal, registry, resolveMarket } from "./markets";
import { publisher } from "./publish";

const TARGET_OPEN = Number(process.env.KEEPER_TARGET_OPEN ?? 3);
const DURATION_SECS = Number(process.env.KEEPER_DURATION_SECS ?? 7200);
const AUTO_OPEN = process.env.KEEPER_AUTO_OPEN !== "0";
const OPEN_FLOOR_SOL = 0.15; // the keeper stops opening markets below this; manual creation keeps the rest
const REFUSAL_COOLDOWN_SECS = 6 * 3600;
const THROTTLE_MS = 120_000;

export interface KeeperReport {
  at: string;
  resolved: { pda: string; outcome?: string; error?: string }[];
  opened: { pda: string; name: string; dep: number } | null;
  refused: { pool: string; sym: string; cost: string; sig: string } | null;
  skipped: string[];
}

let running = false;
let lastRun = 0;
const skipPool = new Map<string, number>(); // pool → until (ms): not openable for a while (e.g. SOL is the pool's base)

export function kickKeeper(): void {
  if (running || Date.now() - lastRun < THROTTLE_MS) return;
  try {
    after(() => runKeeper().catch(() => undefined));
  } catch {
    /* outside a request scope */
  }
}

export async function runKeeper(): Promise<KeeperReport> {
  const report: KeeperReport = { at: new Date().toISOString(), resolved: [], opened: null, refused: null, skipped: [] };
  if (running) {
    report.skipped.push("another keeper run is in progress on this instance");
    return report;
  }
  running = true;
  lastRun = Date.now();
  try {
    const reg = await registry(true);
    const now = Math.floor(Date.now() / 1000);
    const views = await marketViews(reg.markets.slice(0, 60), reg.resolutions);

    // 1. Resolve what has ended (resolution opens 45 s after the end, so the last candle is final). Two per run.
    for (const m of views.filter((v) => !v.resolution && v.end + 45 <= now).slice(0, 2)) {
      try {
        const r = await resolveMarket(m.pda);
        report.resolved.push({ pda: m.pda, outcome: r.outcome });
      } catch (e) {
        report.resolved.push({ pda: m.pda, error: (e as Error).message.slice(0, 160) });
      }
    }

    // 2. Keep TARGET_OPEN markets open, on the newest coins of the live board. One market per run.
    const open = views.filter((v) => !v.resolved && v.end > now);
    if (!AUTO_OPEN) report.skipped.push("auto-open is off (KEEPER_AUTO_OPEN=0)");
    else if (open.length >= TARGET_OPEN) report.skipped.push(`${open.length} markets already open (target ${TARGET_OPEN})`);
    else {
      const lamports = await devnetConnection().getBalance(publisher().publicKey);
      if (lamports < OPEN_FLOOR_SOL * 1e9) report.skipped.push(`publisher below ${OPEN_FLOOR_SOL} SOL; not opening markets`);
      else {
        const board = await getUniverse();
        const openPools = new Set(open.map((v) => v.pool));
        const refusedRecently = new Set(reg.refusals.filter((r) => (r.at ?? 0) > now - REFUSAL_COOLDOWN_SECS).map((r) => r.pool));
        const candidates = [...board.rows]
          .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))
          .filter((r) => !openPools.has(r.address) && !refusedRecently.has(r.address) && (skipPool.get(r.address) ?? 0) < Date.now());
        if (candidates.length === 0) report.skipped.push("no candidate coin without an open market");
        // Alternate an upside and a downside strike so the open markets are not all long shots.
        const strikeMult = reg.markets.length % 2 === 0 ? 1.1 : 0.9;
        for (const pick of candidates.slice(0, 4)) {
          try {
            const m = await createGatedMarket({ pool: pick.address, strikeMult, durationSecs: DURATION_SECS });
            report.opened = { pda: m.pda, name: m.name, dep: m.dep };
            break;
          } catch (e) {
            if (e instanceof MarketRefused) {
              const sig = await publishRefusal(pick.address, e);
              report.refused = { pool: pick.address, sym: e.details.sym ?? pick.symbol, cost: e.details.cost ?? "?", sig };
              break;
            }
            // Not openable for now (e.g. SOL is the pool's base, or a data source failed): try the next coin.
            skipPool.set(pick.address, Date.now() + 3_600_000);
            report.skipped.push(`${pick.symbol}: ${(e as Error).message.slice(0, 160)}`);
          }
        }
      }
    }
  } finally {
    running = false;
  }
  return report;
}
