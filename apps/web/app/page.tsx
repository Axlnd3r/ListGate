import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ApiInAction } from "@/components/ApiInAction";
import { CommandWindow } from "@/components/CommandWindow";
import { Glyph, type GlyphName } from "@/components/Glyph";
import { HeroArt } from "@/components/HeroArt";
import { PoolBoard } from "@/components/PoolBoard";
import { toAssets } from "@/lib/assets";
import { getBoard, getUniverse, type Board } from "@/lib/board";
import { boardConfigNote } from "@/lib/env";
import { limitUsd, usd } from "@/lib/fmt";
import { published } from "@/lib/records";

export const dynamic = "force-dynamic";

async function go(form: FormData) {
  "use server";
  const q = String(form.get("q") ?? "").trim();
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(q)) redirect("/?bad=1#check");
  redirect(`/token/${q}`);
}

const PROOF: { icon: GlyphName; href: string; title: string; body: string }[] = [
  { icon: "rerun", href: "/verify", title: "Re-run any verdict", body: "Recompute a devnet memo from its stored input, then tamper with one number." },
  { icon: "clock", href: "/measured", title: "Measured price returns", body: "See how quickly pools recovered after a price move in the CoinGecko trade data." },
  { icon: "refuse", href: "/refusals", title: "When ListGate said no", body: "Refused markets, stopped buys, resolutions withheld on thin data." },
  { icon: "memo", href: "/cases/dec-8", title: "The 8 Dec case", body: "Two markets opened on pools that emptied, and the rules that changed." },
];

// The terminal shows the output of `pnpm verify` on the Figure verdict, run with no keys and no environment on
// 14 Dec 2026 at 05:05 UTC. Long values are shortened with "…"; the explorer and evidence links, the version note
// and 8 of the 14 check rows (all OK) are left out.
const VERIFY_SIG = published[0].signature;

type HomeProps = { searchParams: Promise<Record<string, string | undefined>> };

export default function Home(props: HomeProps) {
  return (
    <main className="hero">
      <section className="hero-intro">
        <HeroArt />
        <div className="eyeline"><Glyph name="solana" size={16} /> Solana listing gate</div>
        <h1>Price the attack.<br />Size the market.</h1>
        <p>
          Estimate the cost of manipulating a Solana pool and see how large a market it can safely support.
        </p>
        <div className="hero-actions">
          <a className="mbtn" href="#check">Check a coin <kbd>/</kbd></a>
          <a className="dbtn" href="/judges">3-minute tour <Glyph name="arrow" size={16} /></a>
        </div>
      </section>
      <Suspense fallback={<div id="check" className="aw aw-loading" role="status">Reading Solana pools…</div>}>
        <PoolSections {...props} />
      </Suspense>
    </main>
  );
}

async function PoolSections({ searchParams }: HomeProps) {
  const sp = await searchParams;
  const [board, universe] = await Promise.all([
    getBoard().catch((): Board | null => null),
    getUniverse().catch((): Board | null => null),
  ]);
  const newest = toAssets(universe);
  const boardAssets = toAssets(board);
  const rows = board?.rows ?? [];
  const configNote = boardConfigNote();
  const cheapest = rows[0];

  return (
    <>
      <CommandWindow board={boardAssets} newest={newest} note={configNote} bad={Boolean(sp.bad)} action={go} />
      {universe?.slot && newest.length ? (
        <div className="meta pool-meta">
          <span>Latest RPC slot {universe.slot.toLocaleString("en-US")}</span>
          <span>{newest.length} newest pools</span>
          <span>{newest.filter(a => a.verdict === "FAIL").length} fail a $1,000 market (computed estimate)</span>
        </div>
      ) : null}

      {/* ── 01: how the gate decides ── */}
      <section className="sec" id="gate">
        <div className="chap">
          <div className="chap-idx">
            <span>
              <b>01</b> How the gate decides
            </span>
            <span>Solana · PumpSwap</span>
          </div>
          <h2 className="h2">What makes a listing pass?</h2>
          {cheapest && <p>Follow the lowest estimated cost on the board, using {cheapest.symbol} at this read.</p>}
        </div>
        <ol className="steps">
          <li>
            <span className="keycap">1</span>
            <h3>Read the pool</h3>
            <p>Pool, vaults, mints and fee config in a single read at one mainnet slot, so no number mixes two moments.</p>
            {cheapest ? (
              <div className="step-live">
                <span className="k">{cheapest.symbol} · mainnet RPC</span>
                slot <b>{cheapest.slot.toLocaleString("en-US")}</b>
                <br />
                quote depth <b>{usd(cheapest.quoteDepthUsd)}</b>
              </div>
            ) : null}
          </li>
          <li>
            <span className="keycap">2</span>
            <h3>Price the attack</h3>
            <p>Compare four ways to move the price your oracle reads. The cheapest one sets the cost estimate.</p>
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
            <p>A market passes when the cheapest attack costs at least three times the potential payout for every move tested.</p>
            {cheapest ? (
              <div className="step-live">
                <span className="k">{cheapest.symbol} · $1,000 market</span>
                verdict <span className={`vb ${cheapest.verdict1k}`}>{cheapest.verdict1k}</span>
                <br />
                safe up to <b>{limitUsd(cheapest.maxSafeKeeper)}</b>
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
          <a className="example-link" href={`/verify/${VERIFY_SIG}`}>Re-run a published verdict <Glyph name="arrow" size={16} /></a>
        )}
      </section>

      {/* ── 02: proof ── */}
      <section className="sec" id="proof">
        <div className="chap">
          <div className="chap-idx">
            <span>
              <b>02</b> Proof
            </span>
            <span>Solana devnet</span>
          </div>
          <h2 className="h2">Re-run a published decision.</h2>
          <p>Check the memo against its stored input, then change one number to see what breaks.</p>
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
            <span>{board?.slot ? `Latest slot ${board.slot.toLocaleString("en-US")}` : "PumpSwap"}</span>
          </div>
          <h2 className="h2">Cheapest to fake, first.</h2>
          <p>Compare the estimated cost when bots correct the price with the low case when nobody does.</p>
        </div>
        {!board || rows.length === 0 ? (
          <div className="err">No live pools available. {configNote ?? "RPC or CoinGecko returned no usable data."}</div>
        ) : (
          <PoolBoard rows={rows} />
        )}
        <p className="note">
          &ldquo;To fake +10%&rdquo; assumes bots correct the price within seconds, so the attacker must push again at each of the
          keeper&apos;s samples. &ldquo;Low case&rdquo; is the cost if nobody corrects it (also the cost against a spot oracle).
          Pool lists and volume · <a href="https://www.coingecko.com/en/api">Data provided by CoinGecko</a>. Reserves and fees come from mainnet RPC at each pool’s slot. The board excludes pools below $1,000 of on-chain quote depth.
          {board?.slot ? ` Excluded in this read: ${board.belowFloor}.` : ""}
        </p>
      </section>

      {/* ── 04: API ── */}
      <section className="sec" id="api">
        <div className="chap">
          <div className="chap-idx">
            <span>
              <b>04</b> API
            </span>
            <span>Developer tools</span>
          </div>
          <h2 className="h2">One call before you open a market.</h2>
          <p>Inspect the source, slot and exactness behind a gate decision.</p>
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
          <a className="dbtn" href="https://github.com/Axlnd3r/ListGate#what-it-does">Read the API guide <Glyph name="external" size={16} /></a>
        )}
      </section>
    </>
  );
}
