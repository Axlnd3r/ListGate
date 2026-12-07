import { D } from "@tenmon/core";
import { redirect } from "next/navigation";
import { Constellation } from "@/components/Constellation";
import { Cube, CubeIcon } from "@/components/Cube";
import { HeroOrbit } from "@/components/HeroOrbit";
import { Pix } from "@/components/Pix";
import { toAssets } from "@/lib/assets";
import { getBoard, getUniverse, type Board } from "@/lib/board";
import { usd } from "@/lib/fmt";

export const dynamic = "force-dynamic";

async function go(form: FormData) {
  "use server";
  const q = String(form.get("q") ?? "").trim();
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(q)) redirect("/?bad=1#check");
  redirect(`/token/${q}`);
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
  const cheapest = rows[0];
  const maxCost = rows.reduce((m, r) => (r.cost10Keeper.gt(m) ? r.cost10Keeper : m), new D(10));

  return (
    <main>
      {/* ── hero ── */}
      <div className="hero">
        <div className="wrap">
          {assets.length > 0 ? <HeroOrbit assets={assets} /> : <div style={{ height: 120 }} />}
          <h1 className="display">Know what it costs to fake a price</h1>
          <p className="sub">
            TenMon reads every new Solana coin from mainnet and prices the cheapest way to move it. PASS, WARN or FAIL, and
            the largest market it can safely back, before anyone lists it.
          </p>
          <div className="ctaRow">
            <a className="btn citrine" href="#check">
              <Pix />
              Check a coin
            </a>
            <a className="btn ghost" href="#board">
              View the board
            </a>
          </div>
          <div className="pills">
            <span>Live mainnet reads</span>
            <span>One slot per pool</span>
            <span>Verdicts on Solana</span>
          </div>
        </div>
      </div>

      {/* ── sources ── */}
      <div className="sources">
        <div className="wrap">
          <div className="label sm muted">Reads from</div>
          <div className="row">
            <span>Solana</span>
            <span>PumpSwap</span>
            <span>Helius</span>
            <span>CoinGecko</span>
            <span>OrbitFlare</span>
          </div>
          <p>Data sources TenMon reads. No endorsement implied.</p>
        </div>
      </div>

      {/* ── the gate ── */}
      <section id="gate">
        <div className="wrap">
          {assets.length > 0 ? (
            <Constellation assets={assets} total={assets.length} fails={fails} />
          ) : (
            <div className="err">The newest coins could not be loaded (RPC or CoinGecko failed). No numbers are shown.</div>
          )}
        </div>
      </section>

      {/* ── how ── */}
      <section>
        <div className="wrap">
          <h2 className="h-big">How a verdict is made</h2>
          <div className="steps">
            <div className="step">
              <div className="ic"><CubeIcon /></div>
              <div className="label sm muted" style={{ marginTop: 16 }}>01</div>
              <h3>Read the pool</h3>
              <p>One call reads the pool, both vaults, both mints and PumpSwap&apos;s fee config at a single slot. Reserves and fees are exact.</p>
            </div>
            <div className="step">
              <div className="ic"><CubeIcon /></div>
              <div className="label sm muted" style={{ marginTop: 16 }}>02</div>
              <h3>Price four attacks</h3>
              <p>An atomic bundle, a leader window, timed pushes at each oracle sample, and holding the price against arbitrage. Closed-form math.</p>
            </div>
            <div className="step">
              <div className="ic"><CubeIcon /></div>
              <div className="label sm muted" style={{ marginTop: 16 }}>03</div>
              <h3>Match the oracle</h3>
              <p>A keeper median of 26 samples forces the attacker to win 14 of them and hold about 91 s. A spot oracle needs one transaction.</p>
            </div>
            <div className="step">
              <div className="ic"><CubeIcon /></div>
              <div className="label sm muted" style={{ marginTop: 16 }}>04</div>
              <h3>Compare to the prize</h3>
              <p>Cost ÷ what a position wins. PASS at 3× or more, WARN from 1×, FAIL below. The largest safe market falls out of the same math.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── board ── */}
      <section id="board">
        <div className="wrap">
          <div className="boardHead">
            <div>
              <div className="label lime" style={{ marginBottom: 16 }}>
                {board ? `Slot ${board.slot.toLocaleString("en-US")} · refreshed every 60 s` : "Board"}
              </div>
              <h2 className="h-big">The board</h2>
              <p className="body" style={{ marginTop: 16 }}>
                Active long-tail PumpSwap pools, $3k to $300k of liquidity with real volume, cheapest to fake first.
              </p>
            </div>
            {cheapest ? (
              <div style={{ textAlign: "right" }}>
                <div className="label sm muted">Cheapest +10% fake right now</div>
                <div style={{ font: "400 64px/1 var(--sans)", letterSpacing: "-0.02em" }} className="lime">
                  {usd(cheapest.cost10Keeper)}
                </div>
                <div className="xs muted">
                  {cheapest.symbol} · low case {usd(cheapest.cost10Spot)}
                </div>
              </div>
            ) : null}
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
                            <div className="xs muted">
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
                                background: r.verdict1k === "FAIL" ? "var(--citrine)" : "var(--bone)",
                                opacity: r.verdict1k === "PASS" ? 0.35 : 1,
                              }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="r muted">{usd(r.cost10Spot)}</td>
                      <td className="r">{usd(r.maxSafeKeeper)}</td>
                      <td>
                        <span className={`pill ${r.verdict1k}`}>{r.verdict1k === "FAIL" ? "Fails" : r.verdict1k === "WARN" ? "Thin" : "Holds"}</span>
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
        </div>
      </section>

      {/* ── reversal band ── */}
      <div className="reversal" id="check">
        <div className="cl l">
          <Cube size={190} still rotate="rotateX(-28deg) rotateY(32deg)" style={{ left: 0, top: 30 }} glow={false} />
          <Cube size={120} still rotate="rotateX(-36deg) rotateY(58deg)" style={{ left: 150, top: 230 }} glow={false} />
          <Cube size={80} still rotate="rotateX(-22deg) rotateY(18deg)" style={{ left: 40, top: 330 }} glow={false} />
        </div>
        <div className="cl r">
          <Cube size={140} still rotate="rotateX(-30deg) rotateY(52deg)" style={{ left: 60, top: 0 }} glow={false} />
          <Cube size={180} still rotate="rotateX(-26deg) rotateY(28deg)" style={{ left: 40, top: 190 }} glow={false} />
          <Cube size={70} still rotate="rotateX(-40deg) rotateY(44deg)" style={{ left: 0, top: 120 }} glow={false} />
        </div>
        <div className="wrap" style={{ position: "relative" }}>
          <h2 className="display">Check a coin before you list it</h2>
          <p className="sub">
            Paste a token mint or a PumpSwap pool. You get the cost of every attack path, a verdict for your market size, and a
            record you can publish to Solana.
          </p>
          <form action={go} className="checkForm">
            <input name="q" placeholder="Token mint or PumpSwap pool address" required autoComplete="off" spellCheck={false} aria-label="Token mint or PumpSwap pool address" />
            <button className="btn dark" type="submit">
              <span className="pix" aria-hidden style={{ color: "var(--citrine)" }}>
                <i />
                <i />
                <i />
                <i />
              </span>
              Check
            </button>
            <a className="btn ghost onlight" href="#api">
              Read the API
            </a>
            {sp.bad ? <p className="err-msg">That is not a Solana address.</p> : null}
          </form>
        </div>
      </div>

      {/* ── api ── */}
      <section id="api">
        <div className="wrap split">
          <div>
            <div className="label lime" style={{ marginBottom: 16 }}>For protocols</div>
            <h2 className="h-sec">A gate, not a dashboard.</h2>
            <p className="body">
              Call it before you open a market, size the market by it, and leave a record anyone can check. Every number comes
              back with its source, slot and exactness.
            </p>
            <p className="body">
              Published verdicts are SPL Memos on Solana devnet carrying the sha256 of the exact inputs. Re-hash the inputs file
              to prove what was claimed, and when.
            </p>
          </div>
          <pre className="code">
            <span className="c">{"// example response, 7 Dec 2026"}</span>
            {"\n"}
            <span className="k">GET</span> <span className="w">/api/gate</span>?pool=&lt;address&gt;&amp;profile=KEEPER_MEDIAN&amp;size=1000{"\n\n"}
            {"{"}{"\n"}
            {"  "}<span className="w">&quot;overall&quot;</span>: {"{"} &quot;verdict&quot;: <span className="k">&quot;WARN&quot;</span>, &quot;maxSafeUsd&quot;: &quot;471.2&quot; {"}"},{"\n"}
            {"  "}<span className="w">&quot;perTarget&quot;</span>: [ … cost of every path at 5, 10, 25% … ],{"\n"}
            {"  "}<span className="w">&quot;input&quot;</span>: {"{"} &quot;pool&quot;: {"{"} &quot;baseReserve&quot;: {"{"} &quot;source&quot;: &quot;rpc&quot;, &quot;slot&quot;: 478412379, &quot;exactness&quot;: &quot;exact&quot; {"}"} {"}"} {"}"},{"\n"}
            {"  "}<span className="w">&quot;assumptionsHash&quot;</span>: &quot;1bc639e9…0f82&quot;{"\n"}
            {"}"}{"\n\n"}
            <span className="k">POST</span> <span className="w">/api/publish</span>?pool=…  → devnet SPL Memo
          </pre>
        </div>
      </section>
    </main>
  );
}
