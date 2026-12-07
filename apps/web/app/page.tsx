import { redirect } from "next/navigation";

const EXAMPLE_POOL = "GseMAnNDvntR5uFePZ51yZBXzNSn7GdFPkfHwfr6d77J";
const EXAMPLE_MINT = "7LSsEoJGhLeZzGvDofTdNg7M3JttxQqGWNLo6vWMpump";

async function go(form: FormData) {
  "use server";
  const q = String(form.get("q") ?? "").trim();
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(q)) redirect("/?bad=1");
  // Mints from pump.fun end in "pump"; anything else is tried as a pool first by the token page.
  redirect(`/token/${q}`);
}

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  return (
    <>
      <h1>Before you list a token, know what it costs to fake its price.</h1>
      <p className="lead">
        Perps and prediction markets on Solana settle on an oracle that reads a DEX pool. If moving that pool is cheaper
        than what a trader can win, the market can be drained. TenMon reads the pool on mainnet, prices every attack path
        with exact constant-product math, and gives a PASS / WARN / FAIL verdict with the largest safe market size.
      </p>

      <form action={go} className="card inline">
        <label style={{ flex: 1 }}>
          Token mint or PumpSwap pool address
          <input className="addr" name="q" placeholder={EXAMPLE_MINT} required />
        </label>
        <button type="submit">Check</button>
      </form>
      {sp.bad ? <p className="error card">That is not a Solana address.</p> : null}

      <p className="small muted">
        Try a token: <a href={`/token/${EXAMPLE_MINT}`}>Figure</a> · or a pool directly:{" "}
        <a href={`/pool/${EXAMPLE_POOL}`}>Figure / SOL on PumpSwap</a>
      </p>

      <h2>How it works</h2>
      <ol className="steps">
        <li>
          <b>Read the pool</b> at one slot (Helius RPC, read-only): reserves, fee tier, and the signed virtual quote
          reserve PumpSwap keeps.
        </li>
        <li>
          <b>Price the attack.</b> For each target move (5%, 10%, 25%) TenMon costs four paths: an atomic bundle, a leader
          window, timed pushes at each oracle sample, and holding the price against arbitrage.
        </li>
        <li>
          <b>Match the oracle.</b> A keeper that takes a median of samples (like percolator&apos;s) forces the attacker to
          win a majority of samples, so the cost scales with how long the fake price must hold.
        </li>
        <li>
          <b>Compare to the prize.</b> Ratio = cost ÷ what a position wins from the move. PASS if ratio ≥ 3 (safety
          factor), WARN if 1–3, FAIL if below 1. The page also gives the largest position that still passes.
        </li>
        <li>
          <b>Publish.</b> The verdict&apos;s assumptions hash can be written to Solana devnet, so anyone can check later
          what was claimed, when, and on which inputs.
        </li>
      </ol>
      <p className="small muted">
        v1 supports PumpSwap pools (constant product), the pool type percolator.trade uses for its keeper today. Other pool
        types are listed but not priced yet.
      </p>
    </>
  );
}
