// GET /api/candles?pool=<address>&tf=15s|1m|5m|1h — pool candles from CoinGecko (USD, base token).
import { chartClient } from "@/lib/env";

export const dynamic = "force-dynamic";

const TF = {
  "15s": { timeframe: "second", aggregate: 15, limit: 160 },
  "1m": { timeframe: "minute", aggregate: 1, limit: 180 },
  "5m": { timeframe: "minute", aggregate: 5, limit: 160 },
  "1h": { timeframe: "hour", aggregate: 1, limit: 168 },
} as const;

export async function GET(req: Request): Promise<Response> {
  const q = new URL(req.url).searchParams;
  const pool = (q.get("pool") ?? "").trim();
  const tf = (q.get("tf") ?? "1m") as keyof typeof TF;
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(pool) || !(tf in TF)) {
    return Response.json({ error: "pool must be a base58 address and tf one of 15s, 1m, 5m, 1h." }, { status: 400 });
  }
  const c = TF[tf];
  try {
    const s = await chartClient().ohlcv(pool, c.timeframe, c.aggregate, c.limit);
    return Response.json({ tf, ...s, attribution: "Data provided by CoinGecko" });
  } catch (e) {
    return Response.json({ error: `CoinGecko failed: ${(e as Error).message}`, source: "coingecko" }, { status: 502 });
  }
}
