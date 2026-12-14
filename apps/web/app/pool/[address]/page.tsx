import type { ProfileKind } from "@tenmon/core";
import { COINGECKO_ATTRIBUTION } from "@tenmon/data/coingecko";
import { NotPumpSwapPoolError } from "@tenmon/data/pumpswap";
import { PoolExplorer } from "@/components/PoolExplorer";
import { CreateMarket } from "@/components/CreateMarket";
import { PublishButton } from "@/components/PublishButton";
import { RealTokenCard } from "@/components/RealTokenCard";
import { SourcedNumber } from "@/components/SourcedNumber";
import { deps, rpcProvider } from "@/lib/env";
import { tok, usd } from "@/lib/fmt";
import { BadParamsError, GateSourceError, buildGateReport, parseParams, type GateResult } from "@/lib/gate-service";
import { toSnapshot } from "@/lib/snapshot";
import { coinIsQuote } from "@/lib/coin";
import { buildRealTokenReport } from "@/lib/realtoken-service";

export const dynamic = "force-dynamic";

function Fail({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="page">
      <div className="err">
        <h2 style={{ color: "var(--fail)" }}>{title}</h2>
        {children}
      </div>
    </main>
  );
}

export default async function PoolPage({
  params,
  searchParams,
}: {
  params: Promise<{ address: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { address } = await params;
  const sp = await searchParams;
  const q = new URLSearchParams({ pool: address });
  if (sp.profile) q.set("profile", sp.profile);
  if (sp.size) q.set("size", sp.size);

  let r: GateResult;
  let profile: ProfileKind;
  let size = 1000;
  try {
    const p = parseParams(q);
    profile = p.profile;
    if (p.stake.kind === "perps") size = Number(p.stake.positionLimitUsd) || 1000;
    r = await buildGateReport(p, deps());
  } catch (e) {
    if (e instanceof NotPumpSwapPoolError)
      return (
        <Fail title="Not a PumpSwap pool">
          <p>{e.message}</p>
          <p>ListGate v1 prices PumpSwap pools only, so no numbers are shown. Paste the token mint to see its pools.</p>
        </Fail>
      );
    if (e instanceof GateSourceError)
      return (
        <Fail title={`Data source failed: ${e.source === "rpc" ? "Solana RPC" : "CoinGecko"}`}>
          <p>{e.detail}</p>
          <p>No numbers are shown: ListGate never falls back to stale or made-up data.</p>
        </Fail>
      );
    if (e instanceof BadParamsError) return <Fail title="Bad request"><p>{e.message}</p></Fail>;
    throw e;
  }

  const { report, crossCheck, details, cgPool } = r;
  const pool = report.input.pool;
  const symbol = cgPool?.name?.split(" / ")[0] ?? "Token";
  const coinMint = coinIsQuote(pool.baseMint, pool.quoteMint) ? pool.quoteMint : pool.baseMint;
  const real = await buildRealTokenReport(coinMint, deps()).catch(() => null);

  return (
    <main className="page">
      <div className="poolhead">
        <span className="ph" />
        <div>
          <h1>{cgPool?.name ?? "PumpSwap pool"}</h1>
          <div className="xs muted mono">
            {address} ·{" "}
            <a href={`https://explorer.solana.com/address/${address}`} target="_blank" rel="noreferrer">
              explorer
            </a>
          </div>
        </div>
        <span className="live" style={{ marginLeft: "auto" }}>
          <i /> read at slot {pool.slot.toLocaleString("en-US")} · {rpcProvider()}
        </span>
      </div>

      {real && <RealTokenCard r={real} compact />}

      <PoolExplorer snap={toSnapshot(pool)} initialProfile={profile} initialSize={size} />

      <section style={{ paddingTop: 16 }}>
        <div className="card">
          <h3>Open a gated prediction market</h3>
          <CreateMarket pool={address} symbol={symbol} />
        </div>
      </section>

      <section>
        <div className="grid3">
          <div className="card">
            <h3>Publish this verdict on-chain</h3>
            <PublishButton query={q.toString()} />
          </div>
          <div className="card">
            <h3>Pool at slot {pool.slot.toLocaleString("en-US")}</h3>
            <div className="kv"><span className="muted">{symbol} reserve</span><span><SourcedNumber s={pool.baseReserve} f="token" text={tok(pool.baseReserve.value)} /></span></div>
            <div className="kv"><span className="muted">Quote reserve</span><span><SourcedNumber s={pool.quoteReserve} f="token" text={tok(pool.quoteReserve.value)} /></span></div>
            <div className="kv"><span className="muted">Quote price</span><span><SourcedNumber s={pool.quoteUsd} f="usd" text={usd(pool.quoteUsd.value)} /></span></div>
            <div className="kv">
              <span className="muted">Fee (in quote)</span>
              <span data-source={pool.fee.source} data-at={`slot ${pool.fee.slot}`} data-exactness={pool.fee.exactness} title={pool.fee.note}>
                {pool.fee.value.lpBps + pool.fee.value.otherBps} bps<span className={`chip ${pool.fee.exactness}`}>{pool.fee.exactness}</span>
              </span>
            </div>
            <div className="kv"><span className="muted">Fee rule</span><span className="xs">{details.feeSelection.branch}{details.feeSelection.canonical ? " · canonical" : ""}</span></div>
          </div>
          <div className="card">
            <h3>Cross-check</h3>
            {crossCheck ? (
              <>
                <div className="kv"><span className="muted">Price from reserves</span><span><SourcedNumber s={crossCheck.rpcPriceUsd} f="usd" text={usd(crossCheck.rpcPriceUsd.value)} /></span></div>
                <div className="kv"><span className="muted">CoinGecko price</span><span><SourcedNumber s={crossCheck.cgPriceUsd} f="usd" text={usd(crossCheck.cgPriceUsd.value)} /></span></div>
                <div className="kv"><span className="muted">Gap</span><span>{crossCheck.deviationBps} bps</span></div>
                <p className="xs muted" style={{ marginTop: 8 }}>Shown only; never changes the verdict.</p>
              </>
            ) : (
              <p className="small">CoinGecko has no matching pool entry.</p>
            )}
            <p className="xs muted" style={{ marginTop: 8 }}>
              <a href={COINGECKO_ATTRIBUTION.url}>{COINGECKO_ATTRIBUTION.text}</a>
            </p>
          </div>
        </div>
      </section>

      <details className="math">
        <summary>Show the math, every assumption and every source</summary>
        <div className="small fg2" style={{ marginTop: 12 }}>
          <p>
            <b>Model.</b> PumpSwap is constant product (x·y = k) with all fees charged in the quote token. For a target move,
            ListGate solves the exact trade size in closed form and costs four paths: <b>A</b> atomic bundle (push, read, unwind
            in one transaction; only if the oracle reads spot inside it), <b>B</b> leader window (all needed samples inside one
            leader&apos;s 1.6 s), <b>C-timed</b> (push at each sample the attacker must win; arbitrage takes the loss
            Y·(s−1)²/s between), <b>C-hold</b> (keep the price off for the whole window, re-pushing each time arbitrage closes the
            gap). The headline is the cheapest applicable path.
          </p>
          <p>
            <b>Verdict.</b> Prize = position × move. Ratio = cost ÷ prize. PASS ≥ 3, WARN 1–3, FAIL &lt; 1. Max safe size = the
            position at which every move (5, 10, 25%) still costs ≥ 3× its prize.
          </p>
          <p>
            <b>Labels.</b> Arbitrage closes a gap in one slot (0.4 s, <i>assumed</i>; measured 11 Dec on 49 busy pools from CoinGecko trades: 80% of 5%+ pushes came back within 7 s, 20% took longer, and a gap under one second cannot be resolved from second-level timestamps, see <a href="/measured">/measured</a>), bundle tip $0 (<i>assumed</i>, lower bound).
            Keeper values come from percolator-oracle-keeper @3537cf0 (180 s window, 7 s cycle; deployed env <i>not verified</i>);
            its circuit breaker is not modelled, so the cost shown is a lower bound. Overall exactness of this report:{" "}
            <span className={`chip ${report.exactness}`}>{report.exactness}</span>.
          </p>
          <p>
            <b>Sources.</b> Pool, vaults, both mints, PumpSwap GlobalConfig and Pump Fees FeeConfig in one getMultipleAccounts at
            slot {pool.slot} ({rpcProvider()}, mainnet, read-only). Virtual quote reserve (signed): {details.raw.virtualQuoteReserves}.
            Quote USD price{cgPool ? ", pool name and cross-check" : ""}: CoinGecko on-chain API.
          </p>
          <p>
            <b>Assumptions hash</b> (sha256 of the canonical inputs, keeper profile, $
            {size.toLocaleString("en-US")}): <span className="mono" style={{ overflowWrap: "anywhere" }}>{report.assumptionsHash}</span> ·{" "}
            <a href={`/api/gate?${q.toString()}`}>JSON</a>
          </p>
        </div>
      </details>
    </main>
  );
}
