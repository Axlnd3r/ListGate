// GET  /api/markets                     → TenMon Markets (registry memos on devnet + live pm-AMM state)
// POST /api/markets?pool=&strike=&dur=  → open a gated pm-AMM market on devnet (strike = multiple of spot)
import { NotPumpSwapPoolError } from "@tenmon/data/pumpswap";
import { GateSourceError } from "@/lib/gate-service";
import { MarketRefused, createGatedMarket, marketViews, registry } from "@/lib/markets";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

let lastCreate = 0;
const lastByIp = new Map<string, number>();

export async function GET(): Promise<Response> {
  try {
    const reg = await registry();
    const views = await marketViews(reg.markets.slice(0, 40), reg.resolutions);
    return Response.json({ markets: views });
  } catch (e) {
    return Response.json({ error: `Devnet read failed: ${(e as Error).message.replace(/api-key=[^&\s]+/g, "api-key=***")}` }, { status: 502 });
  }
}

export async function POST(req: Request): Promise<Response> {
  const q = new URL(req.url).searchParams;
  const pool = (q.get("pool") ?? "").trim();
  const strikeMult = Number(q.get("strike") ?? "1.1");
  const durationSecs = Number(q.get("dur") ?? "900");
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(pool)) return Response.json({ error: "pool must be a base58 address." }, { status: 400 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const now = Date.now();
  if (now - lastCreate < 60_000 || now - (lastByIp.get(ip) ?? 0) < 5 * 60_000) {
    return Response.json({ error: "Markets cost devnet rent: one new market per minute overall, and one per 5 minutes per visitor." }, { status: 429 });
  }
  const prevGlobal = lastCreate;
  const prevIp = lastByIp.get(ip) ?? 0;
  lastCreate = now; // claim the slot while creating, so two requests cannot both pass
  lastByIp.set(ip, now);
  try {
    const m = await createGatedMarket({ pool, strikeMult, durationSecs });
    return Response.json({ market: m });
  } catch (e) {
    lastCreate = prevGlobal; // a refused or failed attempt costs no rent, so it does not count
    lastByIp.set(ip, prevIp);
    if (e instanceof MarketRefused) return Response.json({ refused: true, error: e.message, details: e.details }, { status: 422 });
    if (e instanceof RangeError || e instanceof NotPumpSwapPoolError) return Response.json({ error: e.message }, { status: 400 });
    if (e instanceof GateSourceError) return Response.json({ error: e.message, source: e.source }, { status: 502 });
    return Response.json({ error: `Market creation failed: ${(e as Error).message.replace(/api-key=[^&\s]+/g, "api-key=***")}` }, { status: 502 });
  }
}
