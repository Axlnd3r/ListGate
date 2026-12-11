import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SIGNATURE, recentRecords, type RecentRecord } from "@/lib/verify-service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Verify — ListGate" };

const KIND_TEXT: Record<string, string> = {
  verdict: "Verdict",
  market: "Market sizing",
  flag: "Flag · buys stopped",
  refuse: "Refusal",
  resolve: "Resolution",
  measure: "Measurement",
};

const utc = (t: number | null) => (t ? `${new Date(t * 1000).toISOString().replace("T", " ").slice(0, 16)} UTC` : "—");

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ sig?: string }> }) {
  const { sig } = await searchParams;
  const s = sig?.trim() ?? "";
  if (SIGNATURE.test(s)) redirect(`/verify/${s}`);

  let recent: RecentRecord[] = [];
  let recentError: string | null = null;
  try {
    recent = await recentRecords(12);
  } catch (e) {
    recentError = (e as Error).message.replace(/api-key=[^&\s]+/g, "api-key=***");
  }

  return (
    <main className="page">
      <div className="poolhead">
        <div>
          <div className="eyebrow">Verify</div>
          <h1 style={{ marginTop: 8 }}>Re-run any record</h1>
        </div>
      </div>
      <p className="fg2" style={{ maxWidth: 820 }}>
        Every verdict, market, flag, refusal and resolution ListGate publishes is a memo on Solana devnet holding the sha256
        of its exact input. Since 11 Dec 2026 the input itself is stored in a public repository. Paste a devnet signature:
        ListGate fetches both, hashes the input again, recomputes every number and compares.
      </p>
      <form className="checkForm" action="/verify" method="get" style={{ justifyContent: "flex-start", margin: "24px 0 0" }}>
        <input name="sig" placeholder="devnet transaction signature" defaultValue={s} aria-label="Devnet transaction signature" />
        <button className="btn" type="submit">Re-run</button>
        {s && !SIGNATURE.test(s) ? <p className="err-msg">That is not a Solana transaction signature.</p> : null}
      </form>

      <section style={{ paddingTop: 32 }}>
        <div className="card">
          <h3>Latest records from ListGate&apos;s publisher</h3>
          {recentError ? (
            <p className="small">Devnet RPC failed: {recentError}. No list is shown.</p>
          ) : recent.length === 0 ? (
            <p className="small">No records found.</p>
          ) : (
            <div className="vscroll">
              <table className="vtable">
                <thead><tr><th>Time</th><th>Record</th><th>Memo</th><th /></tr></thead>
                <tbody>
                  {recent.map((x) => (
                    <tr key={x.signature}>
                      <td className="xs">{utc(x.blockTime)}</td>
                      <td>{KIND_TEXT[x.kind]}</td>
                      <td className="mono xs memo">{x.memo}</td>
                      <td><a href={`/verify/${x.signature}`}>Re-run →</a></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="xs muted" style={{ margin: "10px 0 0" }}>Devnet RPC · getSignaturesForAddress on the publisher 6ZRPW2RF…Rg12 · newest first.</p>
        </div>
      </section>
    </main>
  );
}
