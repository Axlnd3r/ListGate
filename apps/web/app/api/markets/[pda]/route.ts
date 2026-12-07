// GET  /api/markets/<pda>                                   → one market's state, gate numbers and resolution
// POST /api/markets/<pda>  { action: "trade", owner, side, amount } → unsigned tx for the burner to sign
// POST /api/markets/<pda>  { action: "claim", owner }               → unsigned claim tx
// POST /api/markets/<pda>  { action: "resolve" }                    → TenMon resolves (median of 30 samples)
import { buildClaimTx, buildTradeTx, getMarket, resolveMarket } from "@/lib/markets";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const PK = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export async function GET(_req: Request, ctx: { params: Promise<{ pda: string }> }): Promise<Response> {
  const { pda } = await ctx.params;
  if (!PK.test(pda)) return Response.json({ error: "bad market address" }, { status: 400 });
  try {
    const m = await getMarket(pda);
    return m ? Response.json({ market: m }) : Response.json({ error: "Not a TenMon market." }, { status: 404 });
  } catch (e) {
    return Response.json({ error: `Devnet read failed: ${(e as Error).message.replace(/api-key=[^&\s]+/g, "api-key=***")}` }, { status: 502 });
  }
}

export async function POST(req: Request, ctx: { params: Promise<{ pda: string }> }): Promise<Response> {
  const { pda } = await ctx.params;
  if (!PK.test(pda)) return Response.json({ error: "bad market address" }, { status: 400 });
  let body: { action?: string; owner?: string; side?: string; amount?: number };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return Response.json({ error: "JSON body required" }, { status: 400 });
  }
  try {
    if (body.action === "trade") {
      if (!body.owner || !PK.test(body.owner) || (body.side !== "yes" && body.side !== "no")) return Response.json({ error: "owner and side required" }, { status: 400 });
      return Response.json(await buildTradeTx(body.owner, pda, body.side, Number(body.amount)));
    }
    if (body.action === "claim") {
      if (!body.owner || !PK.test(body.owner)) return Response.json({ error: "owner required" }, { status: 400 });
      return Response.json(await buildClaimTx(body.owner, pda));
    }
    if (body.action === "resolve") return Response.json({ resolution: await resolveMarket(pda) });
    return Response.json({ error: "unknown action" }, { status: 400 });
  } catch (e) {
    const msg = (e as Error).message.replace(/api-key=[^&\s]+/g, "api-key=***");
    return Response.json({ error: msg }, { status: e instanceof RangeError ? 400 : 502 });
  }
}
