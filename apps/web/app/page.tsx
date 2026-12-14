import { D } from "@tenmon/core";
import { redirect } from "next/navigation";
import { ApiInAction } from "@/components/ApiInAction";
import { CommandWindow } from "@/components/CommandWindow";
import { Glyph, type GlyphName } from "@/components/Glyph";
import { HeroArt } from "@/components/HeroArt";
import { LivePrices } from "@/components/LivePrices";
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

const GATE: { icon: GlyphName; title: string; body: string }[] = [
  { icon: "paths", title: "Four attack paths", body: "Atomic bundle, leader window, timed pushes, and holding against arbitrage. Closed-form, 50-digit math." },
  { icon: "oracle", title: "Oracle aware", body: "A 26-sample keeper median forces 14 pushes over about 91 s. A spot oracle needs one transaction." },
  { icon: "memo", title: "A record on Solana", body: "Publish a verdict as a devnet SPL Memo with the sha256 of its exact inputs. Anyone can re-check it." },
];

const PROOF: { icon: GlyphName; href: string; title: string; body: string; go: string }[] = [
  { icon: "rerun", href: "/verify", title: "Re-run any verdict", body: "Fetch a memo from Solana devnet, recompute every number from its stored input, then tamper with one and watch the hash refuse it.", go: "Open Verify" },
  { icon: "clock", href: "/measured", title: "Measured, not assumed", body: "14,586 CoinGecko trades on 51 pools, locked on devnet before display: how fast a 5% push comes back on busy and quiet pools.", go: "Open Measured" },
  { icon: "refuse", href: "/refusals", title: "When ListGate said no", body: "Markets refused, buys stopped and resolutions withheld on thin data, each with its memo and a Re-run link.", go: "Open Refusals" },
];

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const [board, universe] = await Promise.all([
    getBoard().catch((): Board | null => null),
    getUniverse().catch((): Board | null => null),
  ]);
  const newest = toAssets(universe);
  const boardAssets = toAssets(board);
  const fails = newest.filter((a) => a.verdict === "FAIL").length;
  const rows = board?.rows ?? [];
  const configNote = boardConfigNote();
  const cheapest = rows[0];
  const maxCost = rows.reduce((m, r) => (r.cost10Keeper.gt(m) ? r.cost10Keeper : m), new D(10));
  // Verdict example: the cheapest active pool, a +10% move on a $1,000 market (the prize is $100).
  const ratio = cheapest ? cheapest.cost10Keeper.div(100).toNumber() : 0;
  const slot = universe?.slot ?? board?.slot ?? 0;

  return (
    <main>
      {/* ── hero ── */}
      <section className="hero">
        <HeroArt />
        <h1 className="h1">Know what it costs to fake a price.</h1>
        <p className="sub">
          The listing gate for Solana perps and prediction markets. Every new coin, read from mainnet and priced before anyone
          lists it.
        </p>
        <div className="ctaRow">
          <a className="mbtn" href="#check">
            Check a coin <kbd>/</kbd>
          </a>
          <a className="dbtn" href="/judges">
            The 3-minute tour
          </a>
        </div>
        <div className="meta">
          {slot ? <span>slot {slot.toLocaleString("en-US")}</span> : null}
          {newest.length ? (
            <span>
              {newest.length} newest coins · {fails} fail a $1k market
            </span>
          ) : null}
          <span>
            <a href="https://www.coingecko.com/en/api">Data provided by CoinGecko</a>
          </span>
        </div>
        <CommandWindow board={boardAssets} newest={newest} slot={slot} note={configNote} bad={Boolean(sp.bad)} action={go} />
      </section>

      {/* ── the gate ── */}
      <section className="sec" id="gate">
        <div className="sechd">
          <span className="eb">The gate</span>
          <h2 className="h2">Everything a listing gate needs, in one read.</h2>
          <p>Reserves, fee tiers and the oracle&apos;s sampling, read at one slot and turned into one number a market creator can act on.</p>
        </div>
        <div className="duo">
          <div className="wide">
            <h3>Live prices</h3>
            <p>Spot prices from each pool&apos;s reserves on Solana every few seconds, for the coins a market might list next.</p>
            {rows.length > 0 ? (
              <LivePrices
                rows={rows.slice(0, 5).map((r) => ({
                  address: r.address,
                  symbol: r.symbol,
                  image: r.image,
                  price: r.priceUsd.toSignificantDigits(10).toNumber(),
                  change24h: r.change24hPct,
                }))}
              />
            ) : (
              <div className="err" style={{ marginTop: 28 }}>
                The board could not be loaded. No numbers are shown.{configNote ? ` ${configNote}` : ""}
              </div>
            )}
          </div>
          <div className="wide">
            <h3>A verdict for your market</h3>
            <p>Cost divided by what a position wins. Three times the prize or more passes. The largest safe market comes out of the same math.</p>
            {cheapest ? (
              <a className="vex" href={`/pool/${cheapest.address}`} style={{ display: "block" }}>
                <div className="q">Safe to open a $1,000 market on {cheapest.symbol}?</div>
                <div className="meter" aria-hidden>
                  <i style={{ width: `${Math.max(1.5, Math.min(100, (ratio / 4) * 100))}%` }} />
                  <b style={{ left: "75%" }} />
                </div>
                <div className="scale">
                  <span>0×</span>
                  <span style={{ marginLeft: "auto", marginRight: "calc(25% - 10px)" }}>3× passes</span>
                  <span>4×</span>
                </div>
                <div className="res">
                  <span className="ratio">{ratio.toFixed(1)}×</span>
                  <span className={`vb ${cheapest.verdict1k}`}>{VERDICT_WORD[cheapest.verdict1k]}</span>
                </div>
                <div className="foot">
                  +10% costs {usd(cheapest.cost10Keeper)} against a $100 prize · safe up to {usd(cheapest.maxSafeKeeper)}
                </div>
              </a>
            ) : null}
          </div>
        </div>
        <div className="feat">
          {GATE.map((g) => (
            <div className="fcard" key={g.title}>
              <span className="icon">
                <Glyph name={g.icon} />
              </span>
              <h3>{g.title}</h3>
              <p>{g.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── proof ── */}
      <section className="sec" id="proof">
        <div className="sechd">
          <span className="eb">Check the checker</span>
          <h2 className="h2">Every number can be re-run.</h2>
          <p>
            Each verdict, market and resolution is a memo on Solana devnet with its exact input stored. You need no key and no
            trust in this site to recompute it.
          </p>
        </div>
        <div className="feat" style={{ marginTop: 0 }}>
          {PROOF.map((p) => (
            <a className="fcard" href={p.href} key={p.href}>
              <span className="icon">
                <Glyph name={p.icon} />
              </span>
              <h3>{p.title}</h3>
              <p>{p.body}</p>
              <span className="go">{p.go} →</span>
            </a>
          ))}
        </div>
        <p className="note" style={{ textAlign: "center", maxWidth: "none" }}>
          <a href="/judges">The 3-minute path for judges</a> · <a href="/cases/dec-8">The 8 Dec case: two markets on pools that emptied</a>
        </p>
      </section>

      {/* ── the gate in action ── */}
      {rows.length > 0 ? (
        <section className="sec" id="action">
          <div className="sechd">
            <span className="eb">Live API</span>
            <h2 className="h2">See the gate in action.</h2>
            <p>Every panel is a live call to ListGate&apos;s API for a real coin, with the real response and latency.</p>
          </div>
          <ApiInAction coins={rows.slice(0, 4).map((r) => ({ address: r.address, symbol: r.symbol, image: r.image }))} />
        </section>
      ) : null}

      {/* ── board ── */}
      <section className="sec" id="board">
        <div className="sechd">
          <span className="eb">The board</span>
          <h2 className="h2">Cheapest to fake, first.</h2>
          <p>
            {board ? (
              <>
                <span className="ping" style={{ marginRight: 10 }} />
                Slot {board.slot.toLocaleString("en-US")}, refreshed every 60 s. Two numbers per coin: bots correcting the price,
                and the low case where nobody does.
              </>
            ) : (
              "Live long-tail pools."
            )}
          </p>
        </div>
        {!board || rows.length === 0 ? (
          <div className="err">The board could not be loaded ({configNote?.replace(/\.$/, "") ?? "RPC or CoinGecko failed"}). No numbers are shown.</div>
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
                              background: r.verdict1k === "PASS" ? "var(--dim2)" : "var(--blue)",
                              opacity: r.verdict1k === "WARN" ? 0.55 : 1,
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
          &ldquo;To fake +10%&rdquo; assumes bots correct the price within seconds, so the attacker must push again at each of the
          keeper&apos;s samples. &ldquo;Low case&rdquo; is the cost if nobody corrects it (also the cost against a spot oracle).
          The true cost sits between them. Pool lists and volume: <a href="https://www.coingecko.com/en/api">Data provided by CoinGecko</a>.
          Reserves and fees: mainnet RPC at the slot shown; pools under $1,000 of on-chain quote depth are left out ({board?.belowFloor ?? 0} this minute).
        </p>
      </section>

      {/* ── who ── */}
      <section className="sec">
        <div className="sechd">
          <span className="eb">Who checks</span>
          <h2 className="h2">Anyone whose market settles on a pool price.</h2>
        </div>
        <div className="who">
          {[
            ["Perps launchers", "Size a new market by the largest safe position instead of a static liquidity floor."],
            ["Prediction markets", "Cap a price market's vault so faking the strike costs more than it pays."],
            ["Lending curators", "Choose collateral caps for long-tail tokens from what a pump would cost."],
            ["Traders", "See whether the market you are in can be pushed against you, and for how much."],
          ].map(([t, d]) => (
            <div key={t}>
              <b>{t}</b>
              <p>{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── api ── */}
      <section className="sec" id="api">
        <div className="sechd">
          <span className="eb">API</span>
          <h2 className="h2">Built to plug into a listing flow.</h2>
          <p>One call before you open a market. Every number comes back with its source, slot and exactness.</p>
        </div>
        <div className="apis">
          <div className="wide">
            <h3>Gate API</h3>
            <p>The cost of every attack path at 5, 10 and 25%, the verdict for your size, the largest safe size, and what flips the verdict.</p>
            <h3>Verdicts on Solana</h3>
            <p>Publish to devnet as an SPL Memo carrying the sha256 of the exact inputs. Re-hash the stored input to prove what was claimed, and when.</p>
            <h3>Live price</h3>
            <p>Candles from CoinGecko down to 15 s, and the on-chain spot price from the pool&apos;s reserves every 5 s.</p>
          </div>
          <div className="wide" style={{ padding: 16 }}>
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

      {/* ── closing ── */}
      <section className="cta">
        <h2 className="h2">Check a coin before you list it.</h2>
        <p>Paste a token mint or a PumpSwap pool: every attack path, a verdict for your size, a live chart, and a record you can publish.</p>
        <div className="ctaRow" style={{ marginTop: 28 }}>
          <a className="mbtn" href="#check">
            Open the command window <kbd>/</kbd>
          </a>
        </div>
      </section>
    </main>
  );
}
