// GET /api/universe — the newest PumpSwap coins, each priced (cached server-side for 2 minutes).
import { toAssets } from "@/lib/assets";
import { getUniverse } from "@/lib/board";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  try {
    const u = await getUniverse();
    return Response.json({ slot: u.slot, at: u.at, assets: toAssets(u) });
  } catch {
    return Response.json({ error: "RPC or CoinGecko failed; no numbers shown." }, { status: 502 });
  }
}
