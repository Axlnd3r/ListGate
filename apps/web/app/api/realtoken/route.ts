// GET /api/realtoken?mint=<Solana mint>  → is this mint the token you think it is? (ListGate L-2)
// Deterministic rules over CoinGecko facts; every fact lists its endpoint and read time.
import { PublicKey } from "@solana/web3.js";
import { COINGECKO_ATTRIBUTION } from "@tenmon/data/coingecko";
import { deps } from "@/lib/env";
import { buildRealTokenReport } from "@/lib/realtoken-service";
import { toJson } from "@/lib/serialize";

export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  const mint = new URL(req.url).searchParams.get("mint") ?? "";
  try {
    new PublicKey(mint);
  } catch {
    return Response.json({ error: "mint must be a Solana address." }, { status: 400 });
  }
  try {
    const r = await buildRealTokenReport(mint, deps());
    const status = r.report.identity === "UNKNOWN" ? 502 : 200;
    return Response.json(toJson({ ...r, attribution: COINGECKO_ATTRIBUTION }), { status });
  } catch {
    return Response.json({ error: "Internal error" }, { status: 500 });
  }
}
