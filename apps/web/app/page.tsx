import { D, type Decimal } from "@tenmon/core";
import { redirect } from "next/navigation";
import { AssetSphere } from "@/components/AssetSphere";
import { toAssets } from "@/lib/assets";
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

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const [board, universe] = await Promise.all([
    getBoard().catch((): Board | null => null),
    getUniverse().catch((): Board | null => null),
  ]);
  const assets = toAssets(universe);
  const newFails = assets.filter((a) => a.verdict === "FAIL").length;
  const rows = board?.rows ?? [];
  const cheapest = rows[0];
  const cheapestSpot = rows.length ? rows.reduce((m, r) => (r.cost10Spot.lt(m) ? r.cost10Spot : m), rows[0]!.cost10Spot) : null;
  const unsafe = rows.filter((r) => r.verdict1k !== "PASS");
  const maxCost = rows.reduce((m, r) => (r.cost10Keeper.gt(m) ? r.cost10Keeper : m), new D(10));

  return (
    <main>
      <section className="stageHero">
        <div className="heroText">
          <h1 className="display">
            What does it cost <i>to fake a price?</i>
          </h1>
          {assets.length > 0 ? (
            <p className="lede">
              These are the <b>{assets.length}</b> newest coins on PumpSwap, read from Solana mainnet a minute ago. Each is
              priced: what an attacker must burn to push it 10%, and how big a market it can safely back. Card size is pool
              depth. <span className="r">●</span> marks the <b>{newFails}</b> that a $1,000 market would not survive.
            </p>
          ) : (
            <p className="lede">The newest coins could not be loaded right now (RPC or CoinGecko failed). No numbers are shown.</p>
          )}
        </div>

        {assets.length > 0 ? <AssetSphere initial={assets} slot={universe!.slot} /> : null}

        <form action={go} className="heroSearch">
          <label htmlFor="q">Check any token or PumpSwap pool</label>
          <div className="search">
            <input id="q" name="q" placeholder="Paste a mint or pool address" required autoComplete="off" spellCheck={false} />
            <button type="submit">Check →</button>
          </div>
          {sp.bad ? <p className="xs" style={{ color: "var(--fail)", margin: "6px 0 0" }}>That is not a Solana address.</p> : null}
        </form>
      </section>

      {board && rows.length > 0 && cheapest && cheapestSpot ? (
        <section style={{ paddingTop: 8 }}>
          <div className="wrap">
            <div className="facts">
              <div className="fact">
                <div className="n r">{usd(cheapest.cost10Keeper)}</div>
                <p>
                  The cheapest +10% fake among active long-tail pools right now ({cheapest.symbol}), against an oracle that
                  takes a 26-sample median.
                </p>
              </div>
              <div className="fact">
                <div className="n r">{usd(cheapestSpot)}</div>
                <p>
                  The same push if the oracle reads spot inside one transaction. Oracle design moves the cost about{" "}
                  {median(rows.map((r) => r.cost10Keeper.div(r.cost10Spot))).toFixed(0)}×, more than the pool does.
                </p>
              </div>
              <div className="fact">
                <div className="n">
                  {unsafe.length}
                  <span className="muted" style={{ fontSize: 30 }}> of {rows.length}</span>
                </div>
                <p>
                  Active pools that clear a $1,000 depth floor and still are not safe for a $1,000 market. A floor is not a
                  safety check.
                </p>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      <section id="board">
        <div className="wrap">
          <div className="sechead">
            <div>
              <h2>The board</h2>
              <p>
                Active long-tail PumpSwap pools ($3k–$300k liquidity, real volume), cheapest to fake first. Cost is what an
                attacker loses to fees and arbitrage while holding the price 10% off long enough to win a keeper&apos;s median.
              </p>
            </div>
            {board ? <span className="live">slot {board.slot.toLocaleString("en-US")} · Helius · every 60 s</span> : null}
          </div>
          {!board || rows.length === 0 ? (
            <div className="err">The board could not be loaded (RPC or CoinGecko failed). No numbers are shown.</div>
          ) : (
            <div className="board">
              <table>
                <thead>
                  <tr>
                    <th>Coin</th>
                    <th className="r">Quote depth</th>
                    <th className="r">24h volume</th>
                    <th>Cost to fake +10%</th>
                    <th className="r">If spot oracle</th>
                    <th className="r">Largest safe market</th>
                    <th>$1k market</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.address}>
                      <td>
                        <a className="tok" href={`/pool/${r.address}`}>
                          {r.image ? <img src={r.image} alt="" /> : <span className="ph" />}
                          <span>
                            <b>{r.symbol}</b>
                            <div className="xs muted mono">
                              {r.address.slice(0, 4)}…{r.address.slice(-4)}
                            </div>
                          </span>
                        </a>
                      </td>
                      <td className="r num">{usd(r.quoteDepthUsd)}</td>
                      <td className="r num muted">{usd(r.volume24hUsd)}</td>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                          <span className="big-cost" style={{ minWidth: 70 }}>{usd(r.cost10Keeper)}</span>
                          <div className="bar" style={{ flex: 1 }}>
                            <span
                              style={{
                                width: `${Math.max(3, Math.min(100, (Math.log10(Math.max(1, r.cost10Keeper.toNumber())) / Math.log10(Math.max(10, maxCost.toNumber()))) * 100))}%`,
                                background: r.verdict1k === "FAIL" ? "var(--fail)" : r.verdict1k === "WARN" ? "var(--warn)" : "var(--fg2)",
                              }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="r num muted">{usd(r.cost10Spot)}</td>
                      <td className="r num">{usd(r.maxSafeKeeper)}</td>
                      <td>
                        <span className={`pill ${r.verdict1k}`}>{r.verdict1k === "FAIL" ? "Fails" : r.verdict1k === "WARN" ? "Thin" : "Holds"}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="xs muted" style={{ marginTop: 12 }}>
            Pool lists and volume: <a href="https://www.coingecko.com/en/api">Data provided by CoinGecko</a>. Reserves and fees:
            mainnet RPC at the slot shown; pools under $1,000 of on-chain quote depth are left out ({board?.belowFloor ?? 0} this
            minute). Arbitrage is assumed to close a gap in one slot (0.4 s). Every number is labeled on the pool page.
          </p>
        </div>
      </section>

      <section id="api">
        <div className="wrap">
          <div className="sechead">
            <div>
              <h2>A gate, not a dashboard</h2>
              <p>Call it before you open a market, size the market by it, and leave a record anyone can check.</p>
            </div>
          </div>
          <div className="grid3">
            <div className="card">
              <h3>Gate API</h3>
              <p>One call per pool: the cost of every attack path, the verdict and the largest safe size, with source, slot and exactness on each number.</p>
              <pre className="code">
                <span className="k">GET</span> /api/gate?pool=<span className="s">&lt;address&gt;</span>
                {"\n"}    &amp;profile=<span className="s">KEEPER_MEDIAN</span>&amp;size=<span className="s">1000</span>
              </pre>
            </div>
            <div className="card">
              <h3>Verdicts on Solana</h3>
              <p>A published verdict is an SPL Memo on devnet: verdict, pool, slot, and the sha256 of the exact inputs. Re-hash the inputs file to check it.</p>
              <pre className="code">
                <span className="c">tenmon:v1 verdict=WARN</span>
                {"\n"}
                <span className="c">hash=1bc639e9…0f82 slot=478406100</span>
              </pre>
            </div>
            <div className="card">
              <h3>Math you can check</h3>
              <p>Closed-form constant-product costs in 50-digit decimals, hand-computed test vectors, and PumpSwap&apos;s exact fee tiers read from chain.</p>
              <pre className="code">
                <span className="c">cost = samples_needed</span>
                {"\n"}
                <span className="c">  × [Y·(s−1)²/s·q + push fee]</span>
              </pre>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
