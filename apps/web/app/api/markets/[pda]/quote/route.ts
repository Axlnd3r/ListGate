// GET /api/markets/<pda>/quote?kind=buy|sell&side=yes|no&amount=N → estimate from the market's current reserves
// (buy: amount = collateral in, out = tokens; sell: amount = tokens in, out = collateral after the 2% fee).
import { quoteTrade } from "@/lib/markets";

export const dynamic = "force-dynamic";

const PK = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export async function GET(req: Request, ctx: { params: Promise<{ pda: string }> }): Promise<Response> {
  const { pda } = await ctx.params;
  const q = new URL(req.url).searchParams;
  const kind = q.get("kind") ?? "buy";
  const side = q.get("side") ?? "yes";
  const amount = Number(q.get("amount") ?? "1");
  if (!PK.test(pda) || (kind !== "buy" && kind !== "sell") || (side !== "yes" && side !== "no")) {
    return Response.json({ error: "pda, kind=buy|sell and side=yes|no required" }, { status: 400 });
  }
  try {
    return Response.json({ quote: await quoteTrade(pda, kind, side, amount) });
  } catch (e) {
    const msg = (e as Error).message.replace(/api-key=[^&\s]+/g, "api-key=***");
    return Response.json({ error: msg }, { status: e instanceof RangeError ? 400 : 502 });
  }
}
