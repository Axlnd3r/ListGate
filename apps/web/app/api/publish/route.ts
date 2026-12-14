// POST /api/publish?pool=&profile=&size= — recomputes the report server-side (never trusts a
// client-sent verdict) and writes its hash to devnet in an SPL Memo.
import { passingCents } from "@tenmon/core";
import { NotPumpSwapPoolError } from "@tenmon/data/pumpswap";
import { deps } from "@/lib/env";
import { BadParamsError, GateSourceError, buildGateReport, parseParams } from "@/lib/gate-service";
import { persistEvidence } from "@/lib/evidence";
import { explorerTx, memoText, publishMemo } from "@/lib/publish";

export const dynamic = "force-dynamic";

const last = new Map<string, number>();
const MIN_GAP_MS = 15_000;

export async function POST(req: Request): Promise<Response> {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const t = Date.now();
  if (t - (last.get(ip) ?? 0) < MIN_GAP_MS) {
    return Response.json({ error: "One publish per 15 seconds, please." }, { status: 429 });
  }
  last.set(ip, t);

  let params;
  try {
    params = parseParams(new URL(req.url).searchParams);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
  try {
    const r = await buildGateReport(params, deps());
    const memo = memoText(r.report, params.profile);
    const { signature, publisher } = await publishMemo(memo);
    const o = r.report.overall;
    const pool = r.report.input.pool;
    // Stored after the memo, with its signature. A failed store is reported here and never undoes the publish.
    const evidence = await persistEvidence({
      kind: "verdict",
      canonical: r.canonicalInput,
      summary: { verdict: o.verdict, maxSafeUsd: passingCents(o.maxSafeUsd).toFixed(2), targetBps: o.targetMoveBps, S: o.safetyFactor.toFixed(), pool: pool.address, slot: pool.slot, profile: params.profile },
      memo,
      signature,
      sources: { mainnetSlot: pool.slot, reserves: "rpc (getMultipleAccounts, one slot)", quoteUsd: "coingecko /onchain/simple/networks/solana/token_price" },
    });
    return Response.json({
      evidence,
      signature,
      explorer: explorerTx(signature),
      publisher,
      memo,
      hash: r.report.assumptionsHash,
      canonicalInput: r.canonicalInput,
    });
  } catch (e) {
    if (e instanceof GateSourceError) return Response.json({ error: e.message, source: e.source }, { status: 502 });
    if (e instanceof NotPumpSwapPoolError || e instanceof BadParamsError) return Response.json({ error: e.message }, { status: 400 });
    return Response.json({ error: `Devnet publish failed: ${(e as Error).message.replace(/api-key=[^&\s]+/g, "api-key=***")}` }, { status: 502 });
  }
}
