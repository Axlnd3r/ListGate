import { published } from "@/lib/records";

export default function Loading() {
  return (
    <section className="mx-panel">
      <h2 role="status">Reading devnet markets…</h2>
      <p className="mx-note">ListGate checks the market registry and pool data. Public RPC requests can take longer.</p>
      <a className="mx-link" href={`/verify/${published[1].signature}`}>Review the AU79 sizing record from 11 Dec 2026 →</a>
    </section>
  );
}
