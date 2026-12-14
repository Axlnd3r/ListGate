import { D } from "@tenmon/core";
import { redirect } from "next/navigation";
import { ApiInAction } from "@/components/ApiInAction";
import { CommandWindow } from "@/components/CommandWindow";
import { Glyph, type GlyphName } from "@/components/Glyph";
import { GateLight, HeroArt } from "@/components/HeroArt";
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

const PROOF: { icon: GlyphName; href: string; title: string; body: string }[] = [
  { icon: "rerun", href: "/verify", title: "Re-run any verdict", body: "Recompute a devnet memo from its stored input, then tamper with one number." },
  { icon: "clock", href: "/measured", title: "Measured, not assumed", body: "14,586 CoinGecko trades on 51 pools: how fast a 5% push comes back." },
  { icon: "refuse", href: "/refusals", title: "When ListGate said no", body: "Refused markets, stopped buys, resolutions withheld on thin data." },
  { icon: "memo", href: "/cases/dec-8", title: "The 8 Dec case", body: "Two markets opened on pools that emptied, and the rules that changed." },
];

// The terminal shows the output of `pnpm verify` on the Figure verdict, run with no keys and no environment on
// 14 Dec 2026 at 05:05 UTC. Long values are shortened with "…"; the explorer and evidence links, the version note
// and 8 of the 14 check rows (all OK) are left out.
const VERIFY_SIG = "2GR3hQm9nrmmM9BiKFD9S9AjKHWNzpyWZtPv1KxNmvEbZ6jsqqLWEf3e3JZ4y3agJnmJwyQ6Z6iSSDKvag8k1e3C";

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
  const slot = universe?.slot ?? board?.slot ?? 0;

  return (
    <main>
      {/* ── hero: the statement, live numbers in the gate, and the app window ── */}
      <section className="hero">
        <HeroArt />
        <div className="hero-grid">
          <div className="hero-copy">
            <span className="eb">
              <span className="ping" /> Listing gate · Solana
            </span>
            <h1 className="h1">Before you list a coin, price the attack.</h1>
            <p className="sub">
              ListGate reads the pool on Solana mainnet at one slot, prices the cheapest way to fake what your oracle sees with
              CoinGecko data, and gives the largest market that stays safe. Every verdict can be re-run.
            </p>
            <div className="ctaRow">
              <a className="mbtn" href="#check">
                Check a coin <kbd>/</kbd>
              </a>
              <a className="dbtn" href="/judges">
                The 3-minute tour
              </a>
            </div>
            <p className="for">For perps launchers, prediction markets, lending curators and traders.</p>
          </div>
          <div className="hero-side">
            <GateLight />
            <div className="stat">
              <span>Mainnet slot</span>
              <b>{slot ? slot.toLocaleString("en-US") : "—"}</b>
            </div>
            <div className="stat">
              <span>Newest coins read</span>
              <b>{newest.length || "—"}</b>
            </div>
            <div className="stat">
              <span>Fail a $1k market</span>
              <b className="blue">{newest.length ? fails : "—"}</b>
            </div>
          </div>
        </div>
        <CommandWindow board={boardAssets} newest={newest} slot={slot} note={configNote} bad={Boolean(sp.bad)} action={go} />
      </section>

      {/* ── 01: how the gate decides ── */}
      <section className="sec" id="gate">
        <div className="chap">
          <div className="chap-idx">
            <span>
              <b>01</b> How the gate decides
            </span>
            <span>one read · one number</span>
          </div>
          <h2 className="h2">Read the pool, price the attack, size the market.</h2>
          <p>Each step below shows the live numbers of the cheapest coin on the board right now.</p>
        </div>
        <ol className="steps">
          <li>
            <span className="keycap">1</span>
            <h3>Read the pool</h3>
            <p>Pool, vaults, mints and fee config in a single read at one mainnet slot, so no number mixes two moments.</p>
            {cheapest ? (
              <div className="step-live">
                <span className="k">{cheapest.symbol} · now</span>
                slot <b>{cheapest.slot.toLocaleString("en-US")}</b>
                <br />
                quote depth <b>{usd(cheapest.quoteDepthUsd)}</b>
              </div>
            ) : null}
          </li>
          <li>
            <span className="keycap">2</span>
            <h3>Price the attack</h3>
            <p>Atomic bundle, leader window, timed pushes and holding against arbitrage, against the oracle that reads this pool.</p>
            {cheapest ? (
              <div className="step-live">
                <span className="k">{cheapest.symbol} · keeper median</span>
                +10% costs <b>{usd(cheapest.cost10Keeper)}</b>
                <br />
                low case, nobody corrects <b>{usd(cheapest.cost10Spot)}</b>
              </div>
            ) : null}
          </li>
          <li>
            <span className="keycap on">3</span>
            <h3>Size the market</h3>
            <p>Cost divided by what a position wins. Three times the prize or more passes; the largest safe market comes from the same math.</p>
            {cheapest ? (
              <div className="step-live">
                <span className="k">{cheapest.symbol} · $1,000 market</span>
                verdict <span className={`vb ${cheapest.verdict1k}`}>{VERDICT_WORD[cheapest.verdict1k]}</span>
                <br />
                safe up to <b>{usd(cheapest.maxSafeKeeper)}</b>
              </div>
            ) : null}
          </li>
        </ol>
        {cheapest ? (
          <p className="steps-foot">
            Reserves: mainnet RPC at the slot shown. Prices and volume: <a href="https://www.coingecko.com/en/api">Data provided by CoinGecko</a>.
            Estimates with stated assumptions; the pool page shows the math.
          </p>
        ) : (
          <div className="err" style={{ marginTop: 24 }}>
            The board could not be loaded, so no live numbers are shown.{configNote ? ` ${configNote}` : ""}
          </div>
        )}
      </section>

      {/* ── 02: proof ── */}
      <section className="sec" id="proof">
        <div className="chap">
          <div className="chap-idx">
            <span>
              <b>02</b> Proof
            </span>
            <span>no key · no trust</span>
          </div>
          <h2 className="h2">Don&apos;t trust this page. Re-run it.</h2>
          <p>Every verdict, market and resolution is a memo on Solana devnet with its exact input stored. Anyone can recompute it.</p>
        </div>
        <div className="proof">
          <nav className="plist" aria-label="Proof pages">
            {PROOF.map((p) => (
              <a href={p.href} key={p.href}>
                <span className="icon">
                  <Glyph name={p.icon} />
                </span>
                <span className="tx">
                  <b>{p.title}</b>
                  <span>{p.body}</span>
                </span>
                <span className="go">
                  <Glyph name="arrow" size={16} />
                </span>
              </a>
            ))}
          </nav>
          <div className="term">
            <div className="term-h">
              <span>Terminal · no keys</span>
              <span>exit 0</span>
            </div>
            <pre>
              <span className="p">$ pnpm verify {VERIFY_SIG.slice(0, 10)}…{VERIFY_SIG.slice(-6)}</span>
              {"\n"}
              <span className="w">ListGate verify: devnet tx {VERIFY_SIG.slice(0, 10)}…{VERIFY_SIG.slice(-6)}</span>
              {"\n  time: 2026-12-11T02:07:12.000Z · signer: 6ZRPW2RF…kuB7Rg12"}
              {"\n  memo: tenmon:v1 verdict=WARN hash=331ae741…ec3ee838 … max_safe_usd=603.73 S=3\n\n"}
              {"  check                                 on record     re-run        ok\n"}
              {"  signed by ListGate's publisher        6ZRPW2RF…     6ZRPW2RF…     "}<span className="ok">OK</span>
              {"\n  evidence hash = sha256(stored input)  331ae741…     331ae741…     "}<span className="ok">OK</span>
              {"\n  memo in evidence = memo on chain      tenmon:v1 …   tenmon:v1 …   "}<span className="ok">OK</span>
              {"\n  verdict                               WARN          WARN          "}<span className="ok">OK</span>
              {"\n  max_safe_usd                          603.73        603.73        "}<span className="ok">OK</span>
              {"\n  slot                                  480028573     480028573     "}<span className="ok">OK</span>
              {"\n\n"}
              <span className="last">
                <span className="v">VERIFIED</span>
                {": Re-run matches: every number in the verdict memo was recomputed from the stored input."}
              </span>
            </pre>
            <div className="term-cap">
              Run on 14 Dec 2026, 05:05 UTC, with no environment. Long values are shortened with &ldquo;…&rdquo;; the explorer and
              evidence links, a version note and 8 more check rows (all OK) are left out.{" "}
              <a className="rerun" href={`/verify/${VERIFY_SIG}`}>
                Re-run in the browser
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ── 03: the board ── */}
      <section className="sec" id="board">
        <div className="chap">
          <div className="chap-idx">
            <span>
              <b>03</b> The board
            </span>
            <span>{board ? `slot ${board.slot.toLocaleString("en-US")} · every 60 s` : "live"}</span>
          </div>
          <h2 className="h2">Cheapest to fake, first.</h2>
          <p>Two numbers per coin: bots correcting the price, and the low case where nobody does. The true cost sits between them.</p>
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
          Pool lists and volume: <a href="https://www.coingecko.com/en/api">Data provided by CoinGecko</a>. Reserves and fees:
          mainnet RPC at the slot shown; pools under $1,000 of on-chain quote depth are left out ({board?.belowFloor ?? 0} this minute).
        </p>
      </section>

      {/* ── 04: API ── */}
      <section className="sec" id="api">
        <div className="chap">
          <div className="chap-idx">
            <span>
              <b>04</b> API
            </span>
            <span>live calls below</span>
          </div>
          <h2 className="h2">One call before you open a market.</h2>
          <p>Every number comes back with its source, slot and exactness. The panel below calls the live API for real coins.</p>
          <div className="eps">
            <code><b>GET</b>/api/gate</code>
            <code><b>GET</b>/api/realtoken</code>
            <code><b>GET</b>/api/candles</code>
            <code><b>GET</b>/api/price</code>
            <code><b>POST</b>/api/publish</code>
          </div>
        </div>
        {rows.length > 0 ? (
          <ApiInAction coins={rows.slice(0, 4).map((r) => ({ address: r.address, symbol: r.symbol, image: r.image }))} />
        ) : (
          <div className="err">The live panel needs the board, which could not be loaded. No numbers are shown.</div>
        )}
      </section>
    </main>
  );
}
