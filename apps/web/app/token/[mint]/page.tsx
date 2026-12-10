import { PublicKey } from "@solana/web3.js";
import { COINGECKO_ATTRIBUTION, type CgPool } from "@tenmon/data/coingecko";
import { PUMPSWAP_PROGRAM_ID } from "@tenmon/data/pumpswap";
import { redirect } from "next/navigation";
import { RealTokenCard } from "@/components/RealTokenCard";
import { SourcedNumber } from "@/components/SourcedNumber";
import { deps } from "@/lib/env";
import { buildRealTokenReport } from "@/lib/realtoken-service";

export const dynamic = "force-dynamic";

export default async function TokenPage({ params }: { params: Promise<{ mint: string }> }) {
  const { mint } = await params;
  let key: PublicKey;
  try {
    key = new PublicKey(mint);
  } catch {
    return <main className="page"><div className="err">That is not a Solana address.</div></main>;
  }
  const d = deps();

  // A pasted PumpSwap pool goes straight to its report.
  let owner: string | null = null;
  try {
    owner = (await d.conn.getAccountInfo(key, "confirmed"))?.owner.toBase58() ?? null;
  } catch {
    return <main className="page"><div className="err">The RPC failed while reading {mint}. No numbers are shown. Try again.</div></main>;
  }
  if (owner === PUMPSWAP_PROGRAM_ID) redirect(`/pool/${mint}`);

  let pools: CgPool[];
  try {
    pools = await d.cg.tokenPools(mint);
  } catch (e) {
    return <main className="page"><div className="err">CoinGecko failed: {(e as Error).message}. No numbers are shown.</div></main>;
  }
  const supported = pools.filter((p) => p.dex === "pumpswap");
  const real = await buildRealTokenReport(mint, d, pools).catch(() => null);

  return (
    <main className="page">
      <div className="eyebrow">Token</div>
      <h1 style={{ margin: "6px 0 4px" }}>{pools[0]?.name.split(" / ")[0] ?? "Pools for this token"}</h1>
      <p className="mono xs muted">{mint}</p>
      {real && <RealTokenCard r={real} />}
      {pools.length === 0 ? (
        <div className="card">CoinGecko lists no Solana pools for this address.</div>
      ) : (
        <div className="board" style={{ marginTop: 18 }}>
          <table>
            <thead>
              <tr>
                <th>Pool</th>
                <th>DEX</th>
                <th className="num">Liquidity</th>
                <th className="num">24 h volume</th>
                <th>ListGate v1</th>
              </tr>
            </thead>
            <tbody>
              {pools.map((p) => (
                <tr key={p.address} className={p.dex === "pumpswap" ? "" : "na"}>
                  <td>
                    {p.name}
                    <div className="mono small">{p.address}</div>
                  </td>
                  <td>{p.dexId}</td>
                  {p.dex === "pumpswap" ? (
                    <>
                      <td className="num"><SourcedNumber s={p.reserveUsd} f="usd" /></td>
                      <td className="num"><SourcedNumber s={p.volume24hUsd} f="usd" /></td>
                      <td><a className="btn" style={{ padding: "6px 12px", fontSize: 13 }} href={`/pool/${p.address}`}>Price the attack →</a></td>
                    </>
                  ) : (
                    <>
                      <td className="num">—</td>
                      <td className="num">—</td>
                      <td className="muted">not supported in v1 (planned)</td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="xs muted" style={{ padding: "0 14px" }}>
            Pool list: <a href={COINGECKO_ATTRIBUTION.url}>{COINGECKO_ATTRIBUTION.text}</a> (on-chain token pools endpoint).
          </p>
        </div>
      )}
      {pools.length > 0 && supported.length === 0 ? (
        <div className="card" style={{ marginTop: 12 }}>None of these pools is a PumpSwap pool. ListGate v1 prices PumpSwap only, so no cost is shown.</div>
      ) : null}
    </main>
  );
}
