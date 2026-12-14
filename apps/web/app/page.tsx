import { D } from "@tenmon/core";
import { redirect } from "next/navigation";
import { ApiInAction } from "@/components/ApiInAction";
import { CoinSphere } from "@/components/CoinSphere";
import { LivePrices } from "@/components/LivePrices";
import { HeroGlobe } from "@/components/HeroGlobe";
import { CitrineButton, Pix } from "@/components/Pix";
import { StatAccordion } from "@/components/StatAccordion";
import { toAssets, VERDICT_WORD } from "@/lib/assets";
import { getBoard, getUniverse, type Board } from "@/lib/board";
import { boardConfigNote } from "@/lib/env";
import { usd } from "@/lib/fmt";

export const dynamic = "force-dynamic";

async function go(form: FormData) {
  "use server";
  const q = String(form.get("q") ?? "").trim();
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(q)) redirect("/?bad=1#check");
  redirect(`/token/${q}`);
}

function Gauge({ ratio }: { ratio: number }) {
  // Codex-style semicircle: 0× to 4× of the prize; the arc stops at the ratio.
  const f = Math.max(0.02, Math.min(1, ratio / 4));
  const a = Math.PI * (1 - f);
  const x = 80 + Math.cos(a) * 58;
  const y = 82 - Math.sin(a) * 58;
  return (
    <svg width="200" height="122" viewBox="0 0 160 98" aria-hidden>
      <path d="M22 82 A58 58 0 0 1 138 82" fill="none" stroke="#2a2a2a" strokeWidth="11" strokeLinecap="round" />
      <path d={`M22 82 A58 58 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)}`} fill="none" stroke="#3fd18b" strokeWidth="11" strokeLinecap="round" />
      <text x="80" y="78" textAnchor="middle" fontSize="27" fill="#f2f2f2" fontFamily="var(--font-sans)" fontWeight="500" letterSpacing="-1.2">
        {ratio.toFixed(1)}×
      </text>
      <text x="80" y="93" textAnchor="middle" fontSize="9.5" fill="#bdbdbd" fontFamily="var(--font-sans)">
        cost ÷ prize
      </text>
    </svg>
  );
}

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const [board, universe] = await Promise.all([
    getBoard().catch((): Board | null => null),
    getUniverse().catch((): Board | null => null),
  ]);
  const assets = toAssets(universe);
  const fails = assets.filter((a) => a.verdict === "FAIL").length;
  const rows = board?.rows ?? [];
  const configNote = boardConfigNote();
  const cheapest = rows[0];
  const maxCost = rows.reduce((m, r) => (r.cost10Keeper.gt(m) ? r.cost10Keeper : m), new D(10));
  // Gauge example: the cheapest active pool, +10% move on a $1,000 market.
  const gRatio = cheapest ? cheapest.cost10Keeper.div(100).toNumber() : 0; // +10% prize on $1,000 = $100
  const slot = universe?.slot ?? board?.slot ?? 0;
  const tickerItems = assets.slice(0, 24);

  return (
    <main>
      {/* ── hero ── */}
      <section className="hero">
        <HeroGlobe tag={slot ? `SLOT ${slot.toLocaleString("en-US")}\n${assets.length} NEW COINS · ${fails} FAIL` : undefined} />
        <h1 className="h1">
          <span className="l1" data-reveal style={{ ["--d" as string]: "100ms" }}>
            Know what it costs
          </span>
          <span className="l2" data-reveal style={{ ["--d" as string]: "260ms" }}>
            <span className="glare">to fake a price.</span>
          </span>
        </h1>
        <p className="sub" data-reveal style={{ ["--d" as string]: "420ms" }}>
          The listing gate for Solana perps and prediction markets. Every new coin, read from mainnet and priced before
          anyone lists it.
        </p>
        <div className="ctaRow" data-reveal="rise" style={{ ["--d" as string]: "560ms" }}>
          <CitrineButton href="#check">Check a coin</CitrineButton>
          <a className="dbtn" href="#board">
            View the board
          </a>
        </div>
        {tickerItems.length > 0 ? (
          <div className="ticker" aria-label="Newest coins and their verdicts">
            <span className="bk l" />
            <div className="win">
              <div className="track">
                {[...tickerItems, ...tickerItems].map((a, i) => (
                  <span className="tk" key={`${a.address}-${i}`}>
                    {a.image ? <img src={a.image} alt="" /> : <span className="ph" />}
                    <b>{a.symbol}</b>
                    {a.cost10}
                    <span className={`v ${a.verdict}`}>{VERDICT_WORD[a.verdict]}</span>
                  </span>
                ))}
              </div>
            </div>
            <span className="bk r" />
          </div>
        ) : null}
      </section>

      {/* ── the gate ── */}
      <section className="sec" id="gate">
        <div className="sechd">
          <h2 className="h2" data-reveal>
            Everything a listing gate needs
            <span className="l2">in one read</span>
          </h2>
          <p data-reveal style={{ ["--d" as string]: "150ms" }}>
            Reserves, fee tiers and the oracle&apos;s sampling, read at one slot and turned into one number a market creator
            can act on.
          </p>
        </div>
        <div className="bento">
          <div className="cellx">
            <h3 data-reveal>Live prices</h3>
            <p data-reveal style={{ ["--d" as string]: "100ms" }}>
              Spot prices read from each pool&apos;s reserves on Solana every few seconds, for the coins a market might list next.
            </p>
            {rows.length > 0 ? (
              <div data-reveal="rise" style={{ ["--d" as string]: "200ms" }}>
                <LivePrices
                  rows={rows.slice(0, 6).map((r) => ({
                    address: r.address,
                    symbol: r.symbol,
                    image: r.image,
                    price: r.priceUsd.toSignificantDigits(10).toNumber(),
                    change24h: r.change24hPct,
                  }))}
                />
              </div>
            ) : (
              <div className="err" style={{ marginTop: 40 }}>The board could not be loaded. No numbers are shown.{configNote ? ` ${configNote}` : ""}</div>
            )}
            <a className="corner" href="#board" aria-label="Open the board">
              <Pix />
            </a>
          </div>
          <div className="cellx">
            <h3 data-reveal>A verdict for your market</h3>
            <p data-reveal style={{ ["--d" as string]: "100ms" }}>
              Cost ÷ what a position wins. Three times the prize or more passes. The largest safe market falls out of the same
              math.
            </p>
            {cheapest ? (
              <div className="pmw" data-reveal="rise" style={{ ["--d" as string]: "200ms" }}>
                <div className="pm-back" aria-hidden />
                <div className="pm-card">
                  <div className="q">Safe to open a $1,000 market on {cheapest.symbol}?</div>
                  <Gauge ratio={gRatio} />
                  <div className="yn">
                    <span className={gRatio < 3 ? "on" : ""}>No</span>
                    <span className={gRatio >= 3 ? "on" : ""}>Yes</span>
                  </div>
                  <div className="pm-foot">+10% costs {usd(cheapest.cost10Keeper)} · safe up to {usd(cheapest.maxSafeKeeper)}</div>
                </div>
              </div>
            ) : null}
            <a className="corner" href={cheapest ? `/pool/${cheapest.address}` : "#board"} aria-label="Open the example coin">
              <Pix />
            </a>
          </div>
        </div>
        <div className="trio">
          <div data-reveal="rise">
            <span className="ic"><Pix /></span>
            <h4>Four attack paths</h4>
            <p>Atomic bundle, leader window, timed pushes, and holding against arbitrage. Closed-form, 50-digit math.</p>
          </div>
          <div data-reveal="rise" style={{ ["--d" as string]: "120ms" }}>
            <span className="ic"><Pix /></span>
            <h4>Oracle aware</h4>
            <p>A 26-sample keeper median forces 14 pushes over ~91 s. A spot oracle needs one transaction.</p>
          </div>
          <div data-reveal="rise" style={{ ["--d" as string]: "240ms" }}>
            <span className="ic"><Pix /></span>
            <h4>A record on Solana</h4>
            <p>Publish a verdict as a devnet SPL Memo with the sha256 of its exact inputs. Anyone can re-check it.</p>
          </div>
        </div>
      </section>

      {/* ── the gate in action ── */}
      {rows.length > 0 ? (
        <section className="sec" id="action">
          <div className="sechd">
            <h2 className="h2" data-reveal>
              See the gate
              <span className="l2">in action</span>
            </h2>
            <p data-reveal style={{ ["--d" as string]: "150ms" }}>
              Click around. Every panel is a live call to ListGate&apos;s API for a real coin, with the real response and latency.
            </p>
          </div>
          <ApiInAction coins={rows.slice(0, 4).map((r) => ({ address: r.address, symbol: r.symbol, image: r.image }))} />
        </section>
      ) : null}

      {/* ── coverage ── */}
      <section className="sec" id="coverage">
        <div className="sechd">
          <h2 className="h2" data-reveal>
            Every new coin
            <span className="l2">priced as it lands</span>
          </h2>
          <p data-reveal style={{ ["--d" as string]: "150ms" }}>
            The newest PumpSwap pools, read on-chain. Red rings mark the coins a $1,000 market would not survive. Drag
            the sphere; hover a coin.
          </p>
        </div>
        <div className="cov">
          {assets.length > 0 ? <CoinSphere assets={assets} /> : <div className="err">The newest coins could not be loaded. No numbers are shown.</div>}
          <StatAccordion
            items={[
              { title: `${assets.length} newest coins`, body: "Every PumpSwap pool with $2,000+ listed liquidity, newest first, re-read from mainnet every two minutes." },
              { title: `${fails} fail a $1k market`, body: "Faking a 5–25% move costs less than a $1,000 position would win from it. Listing them is an open invitation." },
              { title: `${rows.length} active pools on the board`, body: "Long-tail pools with real volume and $3k–$300k of liquidity. Pools empty on-chain are left out." },
              { title: "1 slot per read", body: "Pool, vaults, mints and fee config come from a single getMultipleAccounts, so no number mixes two moments." },
            ]}
          />
        </div>
      </section>

      {/* ── board ── */}
      <section className="sec" id="board">
        <div className="sechd">
          <h2 className="h2" data-reveal>
            The board
            <span className="l2">cheapest to fake first</span>
          </h2>
          <p data-reveal style={{ ["--d" as string]: "150ms" }}>
            {board ? (
              <>
                <span className="ping" style={{ marginRight: 10 }} />
                Slot {board.slot.toLocaleString("en-US")} · refreshed every 60 s. Two numbers per coin: bots correcting the price,
                and the low case where nobody does.
              </>
            ) : (
              "Live long-tail pools."
            )}
          </p>
        </div>
        {!board || rows.length === 0 ? (
          <div className="err" style={{ margin: 24 }}>The board could not be loaded ({configNote ?? "RPC or CoinGecko failed"}). No numbers are shown.</div>
        ) : (
          <div className="board">
            <table>
              <thead>
                <tr>
                  <th>Coin</th>
                  <th className="r">Quote depth</th>
                  <th className="r">24h volume</th>
                  <th>To fake +10%</th>
                  <th className="r">Low case</th>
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
                    <td className="r">{usd(r.quoteDepthUsd)}</td>
                    <td className="r muted">{usd(r.volume24hUsd)}</td>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                        <span className="big-cost" style={{ minWidth: 64 }}>{usd(r.cost10Keeper)}</span>
                        <div className="bar" style={{ flex: 1 }}>
                          <span
                            style={{
                              width: `${Math.max(3, Math.min(100, (Math.log10(Math.max(1, r.cost10Keeper.toNumber())) / Math.log10(Math.max(10, maxCost.toNumber()))) * 100))}%`,
                              background: r.verdict1k === "FAIL" ? "var(--citrine)" : "var(--fg)",
                              opacity: r.verdict1k === "PASS" ? 0.35 : 1,
                            }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="r muted">{usd(r.cost10Spot)}</td>
                    <td className="r">{usd(r.maxSafeKeeper)}</td>
                    <td>
                      <span className={`pill ${r.verdict1k}`}>{VERDICT_WORD[r.verdict1k]}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="note">
          &ldquo;To fake +10%&rdquo; assumes bots correct the price within seconds, so the attacker must push again at each of
          the keeper&apos;s samples. &ldquo;Low case&rdquo; is the cost if nobody corrects it (also the cost against a spot
          oracle). The true cost sits between them. Pool lists and volume: <a href="https://www.coingecko.com/en/api">Data provided by CoinGecko</a>.
          Reserves and fees: mainnet RPC at the slot shown; pools under $1,000 of on-chain quote depth are left out ({board?.belowFloor ?? 0} this minute).
        </p>
      </section>

      {/* ── who ── */}
      <section className="sec">
        <div className="sechd">
          <h2 className="h2" data-reveal>
            Who checks
            <span className="l2">before they list</span>
          </h2>
          <p data-reveal style={{ ["--d" as string]: "150ms" }}>
            Anyone whose market settles on a pool price, and anyone trading on one.
          </p>
        </div>
        <div className="who">
          {[
            ["Perps launchers", "Size a new market by the largest safe position instead of a static liquidity floor."],
            ["Prediction markets", "Cap a price market's vault so faking the strike costs more than it pays."],
            ["Lending curators", "Choose collateral caps for long-tail tokens from what a pump would cost."],
            ["Traders", "See whether the market you are in can be pushed against you, and for how much."],
          ].map(([t, d], i) => (
            <div key={t} data-reveal="rise" style={{ ["--d" as string]: `${i * 90}ms` }}>
              <b>{t}</b>
              <p>{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── api ── */}
      <section className="sec" id="api">
        <div className="sechd">
          <h2 className="h2" data-reveal>
            Built to plug
            <span className="l2">into a listing flow</span>
          </h2>
          <p data-reveal style={{ ["--d" as string]: "150ms" }}>
            One call before you open a market. Every number comes back with its source, slot and exactness.
          </p>
        </div>
        <div className="apis">
          <div>
            <h3 data-reveal>Gate API</h3>
            <p data-reveal style={{ ["--d" as string]: "100ms" }}>
              The cost of every attack path at 5, 10 and 25%, the verdict for your size, and the largest safe size.
            </p>
            <h3 data-reveal style={{ marginTop: 28 }}>Verdicts on Solana</h3>
            <p data-reveal style={{ ["--d" as string]: "100ms" }}>
              Publish to devnet as an SPL Memo carrying the sha256 of the exact inputs. Re-hash the inputs file to prove what
              was claimed, and when.
            </p>
            <h3 data-reveal style={{ marginTop: 28 }}>Live price</h3>
            <p data-reveal style={{ ["--d" as string]: "100ms" }}>
              Candles from CoinGecko down to 15 s, and the on-chain spot price from the pool&apos;s reserves every 5 s.
            </p>
          </div>
          <div data-reveal="rise">
            <pre className="code">
              <span className="c">{"// example response, 7 Dec 2026"}</span>
              {"\n"}
              <span className="k">GET</span> <span className="w">/api/gate</span>?pool=&lt;address&gt;&amp;profile=KEEPER_MEDIAN&amp;size=1000{"\n\n"}
              {"{"}{"\n"}
              {"  "}<span className="w">&quot;overall&quot;</span>: {"{"} &quot;verdict&quot;: <span className="k">&quot;WARN&quot;</span>, &quot;maxSafeUsd&quot;: &quot;471.2&quot; {"}"},{"\n"}
              {"  "}<span className="w">&quot;perTarget&quot;</span>: [ … every path at 5, 10, 25% … ],{"\n"}
              {"  "}<span className="w">&quot;input&quot;</span>: {"{"} &quot;pool&quot;: {"{"} &quot;baseReserve&quot;: {"{"}{"\n"}
              {"      "}&quot;source&quot;: &quot;rpc&quot;, &quot;slot&quot;: 478412379, &quot;exactness&quot;: &quot;exact&quot; {"}"} {"}"} {"}"},{"\n"}
              {"  "}<span className="w">&quot;assumptionsHash&quot;</span>: &quot;1bc639e9…0f82&quot;{"\n"}
              {"}"}{"\n\n"}
              <span className="k">GET</span>  <span className="w">/api/candles</span>?pool=…&amp;tf=15s|1m|5m|1h{"\n"}
              <span className="k">GET</span>  <span className="w">/api/price</span>?pool=…{"\n"}
              <span className="k">POST</span> <span className="w">/api/publish</span>?pool=…  <span className="c">{"// devnet SPL Memo"}</span>
            </pre>
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="cta" id="check">
        <span className="brk b1" />
        <span className="brk b2" />
        <span className="brk b3" />
        <span className="brk b4" />
        <h2 className="h2" data-reveal>
          Check a coin
          <span className="l2">before you list it</span>
        </h2>
        <p data-reveal style={{ ["--d" as string]: "150ms" }}>
          Paste a token mint or a PumpSwap pool. You get every attack path, a verdict for your market size, a live chart, and a
          record you can publish.
        </p>
        <form action={go} className="checkForm" data-reveal="rise" style={{ ["--d" as string]: "250ms" }}>
          <input name="q" placeholder="Token mint or PumpSwap pool address" required autoComplete="off" spellCheck={false} aria-label="Token mint or PumpSwap pool address" />
          <CitrineButton type="submit">Check</CitrineButton>
          {sp.bad ? <p className="err-msg">That is not a Solana address.</p> : null}
        </form>
      </section>
    </main>
  );
}
