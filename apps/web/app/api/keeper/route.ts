// POST /api/keeper  (Authorization: Bearer $KEEPER_SECRET) → run ListGate's market keeper once and report.
// Page views already run it after the response (throttled); this endpoint is for a scheduler. Devnet only.
import { runKeeper } from "@/lib/keeper";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(req: Request): Promise<Response> {
  const secret = process.env.KEEPER_SECRET;
  if (!secret) return Response.json({ error: "keeper endpoint is not enabled" }, { status: 404 });
  if (req.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ error: "unauthorized" }, { status: 401 });
  try {
    return Response.json(await runKeeper());
  } catch (e) {
    return Response.json({ error: (e as Error).message.replace(/api-key=[^&\s]+/g, "api-key=***") }, { status: 502 });
  }
}
