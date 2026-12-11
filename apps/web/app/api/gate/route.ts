import { flipPoints } from "@tenmon/core";
import { NotPumpSwapPoolError } from "@tenmon/data/pumpswap";
import { deps } from "@/lib/env";
import { BadParamsError, GateSourceError, buildGateReport, parseParams } from "@/lib/gate-service";
import { flipParts } from "@/lib/flips";
import { toJson } from "@/lib/serialize";

export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  let params;
  try {
    params = parseParams(new URL(req.url).searchParams);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
  try {
    const r = await buildGateReport(params, deps());
    // What flips the verdict: re-runs of the gate on the same read (size, oracle, depth); see README "What flips".
    const f = flipPoints(r.report.input, r.report);
    const { runs: _runs, ...flips } = f;
    return Response.json(toJson({ ...r.report, flips: { ...flips, sentence: flipParts(f).join(" · ") }, crossCheck: r.crossCheck, canonicalInput: r.canonicalInput }));
  } catch (e) {
    if (e instanceof GateSourceError) return Response.json({ error: e.message, source: e.source }, { status: 502 });
    if (e instanceof NotPumpSwapPoolError || e instanceof BadParamsError) return Response.json({ error: e.message }, { status: 400 });
    return Response.json({ error: "Internal error" }, { status: 500 });
  }
}
