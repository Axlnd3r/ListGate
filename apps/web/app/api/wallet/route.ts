// Burner-wallet helpers (DEVNET):
// GET  /api/wallet?owner=&pda=          → SOL, tUSD, YES and NO balances
// POST /api/wallet { action: "faucet", owner } → 100 tUSD (+0.01 SOL if low), once per 10 min
// POST /api/wallet { action: "send", tx }      → relay a burner-signed pm-AMM transaction
import { balancesFor, faucet, relaySigned } from "@/lib/markets";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const PK = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const clean = (e: unknown) => (e as Error).message.replace(/api-key=[^&\s]+/g, "api-key=***");

export async function GET(req: Request): Promise<Response> {
  const q = new URL(req.url).searchParams;
  const owner = q.get("owner") ?? "";
  const pda = q.get("pda");
  if (!PK.test(owner) || (pda && !PK.test(pda))) return Response.json({ error: "bad address" }, { status: 400 });
  try {
    return Response.json(await balancesFor(owner, pda));
  } catch (e) {
    return Response.json({ error: clean(e) }, { status: 502 });
  }
}

export async function POST(req: Request): Promise<Response> {
  let body: { action?: string; owner?: string; tx?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return Response.json({ error: "JSON body required" }, { status: 400 });
  }
  try {
    if (body.action === "faucet") {
      if (!body.owner || !PK.test(body.owner)) return Response.json({ error: "owner required" }, { status: 400 });
      const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
      return Response.json(await faucet(body.owner, ip));
    }
    if (body.action === "send") {
      if (!body.tx || body.tx.length > 4000) return Response.json({ error: "tx required" }, { status: 400 });
      return Response.json({ signature: await relaySigned(body.tx) });
    }
    return Response.json({ error: "unknown action" }, { status: 400 });
  } catch (e) {
    return Response.json({ error: clean(e) }, { status: e instanceof RangeError ? 400 : 502 });
  }
}
