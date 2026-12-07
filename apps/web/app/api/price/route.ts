// GET /api/price?pool=<address> — the pool's spot price right now, from reserves read on mainnet at one slot.
// Coin USD from reserves × the other side's USD (CoinGecko), for whichever side is the coin. Cached 4 s per pool.
import { decodePool, fetchManyPumpSwapAccounts, parsePumpSwapPool } from "@tenmon/data/pumpswap";
import { coinIsQuote } from "@/lib/coin";
import { deps } from "@/lib/env";

export const dynamic = "force-dynamic";

const cache = new Map<string, { t: number; body: unknown }>();

export async function GET(req: Request): Promise<Response> {
  const pool = (new URL(req.url).searchParams.get("pool") ?? "").trim();
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(pool)) return Response.json({ error: "pool must be a base58 address." }, { status: 400 });
  const hit = cache.get(pool);
  if (hit && Date.now() - hit.t < 4000) return Response.json(hit.body);
  const { cg, conn, now } = deps();
  try {
    const acc = (await fetchManyPumpSwapAccounts(conn, [pool], now)).get(pool);
    if (!acc) return Response.json({ error: "Not a PumpSwap pool." }, { status: 400 });
    const dp = decodePool(acc.pool.data);
    const p = parsePumpSwapPool(pool, acc, await cg.tokenPriceUsd(dp.quoteMint));
    // The coin is usually the pool's base; when the base is SOL/USDC, the coin is the quote.
    const price = coinIsQuote(dp.baseMint, dp.quoteMint)
      ? p.baseReserve.value.div(p.quoteReserve.value).times((await cg.tokenPriceUsd(dp.baseMint)).value)
      : p.quoteReserve.value.div(p.baseReserve.value).times(p.quoteUsd.value);
    const body = {
      price: price.toSignificantDigits(12).toNumber(),
      slot: p.slot,
      at: acc.at,
      source: "rpc reserves × coingecko price of the other side",
      exactness: "approx",
    };
    if (cache.size > 500) cache.clear();
    cache.set(pool, { t: Date.now(), body });
    return Response.json(body);
  } catch (e) {
    return Response.json({ error: `Read failed: ${(e as Error).message.replace(/api-key=[^&\s]+/g, "api-key=***")}` }, { status: 502 });
  }
}
