import { PublicKey } from "@solana/web3.js";
import { COINGECKO_ATTRIBUTION, type CgPool } from "@tenmon/data/coingecko";
import { PUMPSWAP_PROGRAM_ID } from "@tenmon/data/pumpswap";
import { redirect } from "next/navigation";
import { SourcedNumber } from "@/components/SourcedNumber";
import { deps } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function TokenPage({ params }: { params: Promise<{ mint: string }> }) {
  const { mint } = await params;
  let key: PublicKey;
  try {
    key = new PublicKey(mint);
  } catch {
    return <p className="card error">That is not a Solana address.</p>;
  }
  const d = deps();

  // A pasted PumpSwap pool goes straight to its report.
  let owner: string | null = null;
  try {
    owner = (await d.conn.getAccountInfo(key, "confirmed"))?.owner.toBase58() ?? null;
  } catch {
    return <p className="card error">The RPC failed while reading {mint}. No numbers are shown. Try again.</p>;
  }
  if (owner === PUMPSWAP_PROGRAM_ID) redirect(`/pool/${mint}`);

  let pools: CgPool[];
  try {
    pools = await d.cg.tokenPools(mint);
  } catch (e) {
    return <p className="card error">CoinGecko failed: {(e as Error).message}. No numbers are shown.</p>;
  }
  const supported = pools.filter((p) => p.dex === "pumpswap");

  return (
    <>
      <h1>Pools for this token</h1>
      <p className="mono muted">{mint}</p>
      {pools.length === 0 ? (
        <p className="card">CoinGecko lists no Solana pools for this address.</p>
      ) : (
        <div className="tablewrap card">
          <table>
            <thead>
              <tr>
                <th>Pool</th>
                <th>DEX</th>
                <th className="num">Liquidity</th>
                <th className="num">24 h volume</th>
                <th>TenMon v1</th>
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
                      <td><a href={`/pool/${p.address}`}>Check this pool →</a></td>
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
          <p className="small">
            Pool list: <a href={COINGECKO_ATTRIBUTION.url}>{COINGECKO_ATTRIBUTION.text}</a> (on-chain token pools endpoint).
          </p>
        </div>
      )}
      {pools.length > 0 && supported.length === 0 ? (
        <p className="card">None of these pools is a PumpSwap pool. TenMon v1 prices PumpSwap only, so no cost is shown.</p>
      ) : null}
    </>
  );
}
