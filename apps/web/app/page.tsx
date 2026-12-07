import { D, type Decimal } from "@tenmon/core";
import { redirect } from "next/navigation";
import { AssetSphere, type Asset } from "@/components/AssetSphere";
import { getBoard, getUniverse, type Board } from "@/lib/board";
import { usd } from "@/lib/fmt";

export const dynamic = "force-dynamic";

async function go(form: FormData) {
  "use server";
  const q = String(form.get("q") ?? "").trim();
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(q)) redirect("/?bad=1");
  redirect(`/token/${q}`);
}

function median(xs: Decimal[]): Decimal {
  if (xs.length === 0) return new D(0);
  const s = [...xs].sort((a, b) => a.cmp(b));
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : s[m - 1]!.plus(s[m]!).div(2);
}

function logShare(v: Decimal, max: Decimal): number {
  const a = Math.log10(Math.max(1, v.toNumber()));
  const b = Math.log10(Math.max(10, max.toNumber()));
  return Math.max(4, Math.min(100, (a / b) * 100));
}

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const [board, universe] = await Promise.all([
    getBoard().catch((): Board | null => null),
    getUniverse().catch((): Board | null => null),
  ]);
  const assets: Asset[] = (universe?.rows ?? []).map((r) => ({
    address: r.address,
    symbol: r.symbol,
    name: r.name,
    image: r.image,
    verdict: r.verdict1k,
    cost10: usd(r.cost10Keeper),
    cost10Spot: usd(r.cost10Spot),
    maxSafe: usd(r.maxSafeKeeper),
    depth: usd(r.quoteDepthUsd),
    createdAt: r.createdAt,
  }));
  const newFails = (universe?.rows ?? []).filter((r) => r.verdict1k === "FAIL").length;
  const rows = board?.rows ?? [];
  const cheapest = rows[0];
  const fails = rows.filter((r) => r.verdict1k === "FAIL");
  const unsafe = rows.filter((r) => r.verdict1k !== "PASS");
  const maxCost = rows.reduce((m, r) => (r.cost10Keeper.gt(m) ? r.cost10Keeper : m), new D(10));

  return (
    <main>
      <div className="wrap hero" style={{ paddingTop: 28 }}>
        <div className="heroGrid2">
          <div>
            <div className="eyebrow">Oracle risk infra for Solana perps &amp; prediction markets</div>
            <h1 style={{ fontSize: "clamp(30px, 4.2vw, 50px)" }}>
              Every new coin is a market waiting to be listed.
              <br />
              <em>What does it cost to fake its price?</em>
            </h1>
            <p className="sub">
              Each card is a coin that just landed on PumpSwap, read from mainnet and priced: how much an attacker must burn
              to push it 10%, and the largest market that is still safe to open on it.
              {universe && assets.length > 0 ? (
                <>
                  {" "}
                  Right now <b style={{ color: "var(--fail)" }}>{newFails} of {assets.length}</b> fail a $1,000 market.
                </>
              ) : null}
            </p>
            <form action={go} className="search">
              <input name="q" placeholder="Token mint or PumpSwap pool address" required autoComplete="off" spellCheck={false} />
              <button className="btn" type="submit">Check price safety</button>
            </form>
            {sp.bad ? <p className="small" style={{ color: "var(--fail)" }}>That is not a Solana address.</p> : null}
          </div>
          <div>
            {assets.length > 0 ? (
              <AssetSphere assets={assets} slot={universe!.slot} />
            ) : (
              <div className="err">The newest coins could not be loaded (RPC or CoinGecko failed). No numbers are shown.</div>
            )}
          </div>
        </div>

        {board && rows.length > 0 ? (
          <div className="stats">
            <div className="stat">
              <div className="k">Cheapest 10% fake right now</div>
              <div className="v" style={{ color: "var(--fail)" }}>{usd(cheapest!.cost10Keeper)}</div>
              <div className="d">
                {cheapest!.symbol} · against a keeper median oracle
              </div>
            </div>
            <div className="stat">
              <div className="k">Same pools, if the oracle reads spot</div>
              <div className="v" style={{ color: "var(--fail)" }}>
                {usd(rows.reduce((m, r) => (r.cost10Spot.lt(m) ? r.cost10Spot : m), rows[0]!.cost10Spot))}
              </div>
              <div className="d">
                Cheapest +10% fake in one atomic bundle. The oracle design changes the cost{" "}
                {median(rows.map((r) => r.cost10Keeper.div(r.cost10Spot))).toFixed(0)}× (median), more than the pool does.
              </div>
            </div>
            <div className="stat">
              <div className="k">Pass a $1k liquidity floor, unsafe for a $1k market</div>
              <div className="v" style={{ color: "var(--warn)" }}>
                {unsafe.length}
                <span className="muted" style={{ fontSize: 18 }}> / {rows.length}</span>
              </div>
              <div className="d">
                A depth floor is not a safety check: {fails.length} FAIL, {unsafe.length - fails.length} WARN. {board.belowFloor} more listed
                pools were empty on-chain.
              </div>
            </div>
          </div>
        ) : null}
      </div>

      <section id="board">
        <div className="wrap">
          <div className="sechead">
            <div>
              <h2>Live manipulation board</h2>
              <p>
                Active long-tail PumpSwap pools on mainnet ($3k–$300k liquidity, real volume), cheapest to fake first. Cost = what an attacker loses to fees and
                arbitrage to hold the price 10% off, long enough to win a keeper&apos;s median.
              </p>
            </div>
            {board ? (
              <span className="live">
                <i /> slot {board.slot.toLocaleString("en-US")} · Helius · refreshed every 60 s
              </span>
            ) : null}
          </div>
          {!board || rows.length === 0 ? (
            <div className="err">The board could not be loaded (RPC or CoinGecko failed). No numbers are shown.</div>
          ) : (
            <div className="board">
              <table>
                <thead>
                  <tr>
                    <th>Token</th>
                    <th className="r">Quote depth</th>
                    <th className="r">24h volume</th>
                    <th>Cost to fake +10%</th>
                    <th className="r">If spot oracle</th>
                    <th className="r">Max safe market</th>
                    <th>$1k market</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.address} className="link">
                      <td>
                        <a className="tok" href={`/pool/${r.address}`} style={{ color: "var(--fg)" }}>
                          {r.image ? <img src={r.image} alt="" /> : <span className="ph" />}
                          <span>
                            <b>{r.symbol}</b>
                            <div className="xs muted mono">{r.address.slice(0, 4)}…{r.address.slice(-4)}</div>
                          </span>
                        </a>
                      </td>
                      <td className="r num">{usd(r.quoteDepthUsd)}</td>
                      <td className="r num muted">{usd(r.volume24hUsd)}</td>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <span className="big-cost" style={{ minWidth: 76 }}>{usd(r.cost10Keeper)}</span>
                          <div className="bar" style={{ flex: 1 }}>
                            <span
                              style={{
                                width: `${logShare(r.cost10Keeper, maxCost)}%`,
                                background: r.verdict1k === "FAIL" ? "var(--fail)" : r.verdict1k === "WARN" ? "var(--warn)" : "var(--pass)",
                              }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="r num muted">{usd(r.cost10Spot)}</td>
                      <td className="r num">{usd(r.maxSafeKeeper)}</td>
                      <td>
                        <span className={`pill ${r.verdict1k}`}>{r.verdict1k}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="xs muted" style={{ marginTop: 10 }}>
            Pool list and 24h volume: <a href="https://www.coingecko.com/en/api">Data provided by CoinGecko</a>. Reserves and
            fees: mainnet RPC at the slot shown. Cost assumes arbitrage closes the gap in one slot (0.4 s, assumed). Every
            number is labeled on the pool page.
          </p>
        </div>
      </section>

      <section id="api">
        <div className="wrap">
          <div className="sechead">
            <div>
              <h2>Built as infrastructure</h2>
              <p>A listing gate is a primitive. Call it before you open a market, size the market by it, and leave a record anyone can audit.</p>
            </div>
          </div>
          <div className="grid3">
            <div className="card">
              <h3>1 · Gate API</h3>
              <p>One call per pool. Returns the cost per attack path, the verdict and the max safe size, with source, slot and exactness on every number.</p>
              <pre className="code">
                <span className="k">GET</span> /api/gate?pool=<span className="s">&lt;address&gt;</span>
                {"\n"}    &amp;profile=<span className="s">KEEPER_MEDIAN</span>&amp;size=<span className="s">1000</span>
                {"\n"}
                <span className="c">→ {"{"} overall: {"{"} verdict: &quot;WARN&quot;,</span>
                {"\n"}
                <span className="c">    maxSafeUsd: &quot;633.42&quot; {"}"}, assumptionsHash … {"}"}</span>
              </pre>
            </div>
            <div className="card">
              <h3>2 · On-chain verdicts</h3>
              <p>Each published verdict is an SPL Memo on Solana devnet: verdict, pool, slot and the sha256 of the exact inputs. Re-hash the inputs to check it.</p>
              <pre className="code">
                <span className="c">tenmon:v1 verdict=</span>
                <span className="s">WARN</span>
                {"\n"}
                <span className="c">hash=1bc639e9…0f82 slot=478406100</span>
                {"\n"}
                <span className="c">max_safe_usd=633.42 S=3</span>
              </pre>
            </div>
            <div className="card">
              <h3>3 · Math you can check</h3>
              <p>Closed-form constant-product costs in 50-digit decimals, hand-computed test vectors, and the exact PumpSwap fee tiers read from chain. Open source.</p>
              <pre className="code">
                <span className="c">cost(C_timed) = samples_needed</span>
                {"\n"}
                <span className="c">  × [Y·(s−1)²/s·q + push fee]</span>
                {"\n"}
                <span className="c">s = √(1 + move)</span>
              </pre>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
