# ListGate

**Know what it costs to fake a price before you size a position on it.** · **Live app:** https://listgate.vercel.app · **Demo video:** TODO(user): video URL · Judges: start at `/judges`

ListGate checks a Solana token before a market or a trader relies on its price. It answers three questions:

1. **Is this the token you think it is?** It checks the mint against CoinGecko's listings and against look-alike tickers.
2. **What would it cost to fake its price?** It reads the PumpSwap pool from mainnet at one slot and prices every way to push the price an oracle sees.
3. **Is that cost bigger than what a trader can win?** It returns **PASS / WARN / FAIL** and the **highest position limit that passes the model**.

**ListGate Markets** puts the gate to work. It opens devnet prediction markets whose liquidity is capped by what faking the resolution would cost.

> **ListGate started as TenMon** (first commit 4 Dec 2026), our entry to the Solana Perps & Prediction Markets hackathon: [repo](https://github.com/Axlnd3r/TenMon) and [app](https://tenmon-pink.vercel.app), both frozen as submitted on 8 Dec. This repo carries the full history. What is new for the CoinGecko Long Tail hackathon is listed under [Built during the hackathon](#built-during-the-hackathon). On-chain memos, package names (`@tenmon/*`) and `TENMON_*` variables keep the old name, because published records cannot change. Mainnet is read only; every write goes to devnet. No token. Not financial advice.

## See it

**Try the position simulator.** Start the app and open [the local replay](http://localhost:3000/simulate). No wallet, network data request or key is needed for this replay. A copy of the [Figure / SOL inputs](https://github.com/Axlnd3r/listgate-evidence/blob/main/evidence/verdict/331ae7418f2d353d7f6ea74290ef88a56d44a94fb98b9d6010292678ec3ee838.json) is checked against the pinned hash and memo. Use [Verify](https://listgate.vercel.app/verify/2GR3hQm9nrmmM9BiKFD9S9AjKHWNzpyWZtPv1KxNmvEbZ6jsqqLWEf3e3JZ4y3agJnmJwyQ6Z6iSSDKvag8k1e3C) for a fresh comparison with the devnet record.

1. At Solana slot 480028573 on 11 Dec 2026, the saved $1,000 position returns WARN under the keeper median. Try $600 for PASS and $2,000 for FAIL.
2. Select **Use PASS limit**. The last passing cent is $603.72. Enter $603.73 and the result changes to WARN. The immutable v1 memo shows $603.73 because it rounded the estimate to the nearest cent.
3. Reset, then remove 50% of liquidity. The same $1,000 position now fails. This manual scenario scales both reserves proportionally and keeps the starting price fixed. Fast price correction remains assumed. The replay cannot publish or trade.

On a live pool, only the selected position and price profile can be sent for a fresh server-side read. Simulated depth disables publishing. Market creation uses a separate prediction-market check. [Data provided by CoinGecko](https://www.coingecko.com/en/api).

<table>
<tr>
<td width="50%" valign="top">
<a href="docs/img/hero.jpg"><img src="docs/img/hero.jpg" alt="ListGate home page with the Check a coin and View the board buttons"></a><br>
<em>Start with one coin or browse the live pool board. · 2026-12-08 08:57:22 UTC</em>
</td>
<td width="50%" valign="top">
<a href="docs/img/simulator.jpg"><img src="docs/img/simulator.jpg" alt="The Figure / SOL simulator shows WARN at $1,000 and a highest passing position of $603.72"></a><br>
<em>Figure / SOL replay at slot 480028573. Captured 2026-12-14 08:03:17 UTC.</em>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="docs/img/markets.jpg"><img src="docs/img/markets.jpg" alt="Devnet market list, refused markets and expanded trading counts that exclude team test wallets"></a><br>
<em>The gate refused two markets. The devnet counter shows zero outside trades and excludes 12 team test trades. · 2026-12-08 08:59:59 UTC</em>
</td>
<td width="50%" valign="top">
<a href="docs/img/evidence.jpg"><img src="docs/img/evidence.jpg" alt="Gold market resolution panel alongside the matching devnet memo in Solana Explorer"></a><br>
<em>Gold resolved YES. Its 30-sample median and hash prefix match the <a href="https://explorer.solana.com/tx/phRNmFaLEYqsDbSuFHNzu3ph3TyV3EBKH6f8NUHHmPu8v4gAe5i8modrUFg4FZMdiQ2mWiNNjpm5SZbYvhvAVCa?cluster=devnet">devnet memo</a>. · 2026-12-08 09:00:07 UTC</em>
</td>
</tr>
</table>

## Why this matters

Perps and prediction markets on long-tail tokens settle on a price read from a thin DEX pool. If moving that pool costs less than what an attacker wins from the market, the market gets drained. This has happened: Solend USDH (Nov 2022) read one Saber pool. A pump that reportedly cost the attacker about 600 USDC net left $1.26M of bad debt.

Permissionless launchers now open markets straight from DEX pools, usually with a static liquidity floor as the only gate. A floor is not a safety check. Whether a pool is safe depends on **how the oracle samples it** and **how big the market is**. ListGate computes exactly that.

Traders face the same question from the other side. Before sizing a position on a new token, they need to know whether it is the token they think it is, and whether its price could be pushed for less than their position is worth.

## What it does

**Real-token check** (`/token/<mint>`, `GET /api/realtoken?mint=`). It compares the mint with what CoinGecko knows:
- whether CoinGecko lists a coin for this mint;
- whether a listed token already owns the same ticker, after folding look-alike letters;
- whether a much deeper token uses the same ticker or name;
- holder count and top-10 share, creator share, mint and freeze authority, honeypot flag, and oldest pool age.

The rules are deterministic, and every row carries its source and time. The answer says "matches the CoinGecko-listed token", never "safe". Missing data is "unknown", never a pass. For issuer-controlled tokens (tokenized stocks, RWAs, stablecoins), mint and freeze authority are labelled as normal, not failed. Code: [`packages/core/src/realtoken.ts`](packages/core/src/realtoken.ts), [`apps/web/lib/realtoken-service.ts`](apps/web/lib/realtoken-service.ts).

**Cost to fake, and the verdict** (`/pool/<address>`, `GET /api/gate`):
1. **Read the pool at one slot.** One `getMultipleAccounts` reads the pool, both vaults, both mints, PumpSwap's `GlobalConfig` and the Pump Fees `FeeConfig`. Reserves include PumpSwap's signed virtual quote reserve. The fee is the exact tier the program would charge. See [`packages/data/src/pumpswap/`](packages/data/src/pumpswap/).
2. **Price four attack paths** for each target move (±5, 10, 25%), in closed form with 50-digit decimals ([`cp.ts`](packages/core/src/cp.ts), [`scenarios.ts`](packages/core/src/scenarios.ts)):
   - **A · atomic bundle**: push, read and unwind in one transaction (only if the oracle reads spot inside it);
   - **B · leader window**: every needed sample inside one leader's 4 slots;
   - **C · timed pushes**: push at each sample the attacker must win, losing `Y·(s−1)²/s` to arbitrage each time;
   - **C · hold**: keep the price off for the whole window, pushing again every time arbitrage closes the gap.
3. **Match the oracle** ([`profiles.ts`](packages/core/src/profiles.ts)):
   - spot-at-read;
   - percolator's keeper median: 26 samples 7 s apart, so the attacker must win 14 and hold about 91 s (values read from `percolator-oracle-keeper` @3537cf0);
   - ListGate's resolver median: 30 samples 15 s apart, so the attacker must win 16 and hold about 225 s.
4. **Compare to the prize.** Prize = position × move, and ratio = cheapest cost ÷ prize. The verdict is PASS at a ratio of 3 or more (the safety factor, a policy choice), WARN between 1 and 3, and FAIL below 1. Max safe size is the position at which every move still costs at least 3× its prize ([`verdict.ts`](packages/core/src/verdict.ts), [`gate.ts`](packages/core/src/gate.ts)).
5. **What flips it.** Under every verdict card, one line says what would change it. For example, the AU79/SOL pool at mainnet slot 480,092,345 (11 Dec 2026), keeper median, a $1,000 market, FAIL: *"WARN at or below $268 · PASS at or below $89.36 · same verdict under every oracle ListGate models"*. Each point is found by re-running the gate (bisection on the market size, and on both reserves scaled down together), not by a formula, so it stays true for whatever the gate computes:
   - the market size at which the verdict turns WARN and FAIL, same pool and oracle (to the cent; the WARN point equals max safe size);
   - the verdict at the same size under each oracle profile ListGate models;
   - the drop in quote depth (liquidity removed, price unchanged) at which it turns WARN and FAIL.

   About 60 re-runs per card. Code: [`flips.ts`](packages/core/src/flips.ts), tests for consistency with max safe size and for monotonicity in [`flips.test.ts`](packages/core/test/flips.test.ts).
6. **Publish.** The server recomputes the report and writes an SPL Memo to devnet with the sha256 of the exact inputs (see [Re-run any verdict](#re-run-any-verdict)).

Every number carries its source (`rpc`, `coingecko`, `computed`, `assumed`, `manual`), its slot or time, and its exactness (`exact`, `approx`, `assumed`, `unverified`). Hover any labelled number in the app.

**Live board and charts.**
- The board lists active long-tail PumpSwap pools, cheapest to fake first.
- A sphere shows the newest coins; a red ring means a $1,000 market would FAIL.
- Live prices come from pool reserves, next to CoinGecko's 24 h change.
- Per-coin charts use CoinGecko candles, with bands at ±5% and ±10% labelled with what that push costs.

**ListGate Markets (devnet).** On any coin's page, **Open a gated market** creates a PREDICT pm-AMM ([`@pm-amm/sdk`](https://www.npmjs.com/package/@pm-amm/sdk)) market, for example *"Will LAURA be above $0.00001926 at 07:52 UTC?"*
1. **Sized by the gate.** ListGate prices the cost of faking the resolution under its own resolver. It deposits at most cost ÷ 3 of liquidity, capped at 250 tUSD, and refuses to open the market under 5 tUSD.
   - The headline cost assumes other traders push a faked price back within seconds. ListGate uses it only when the pool is busy: at least 60 trades in its last 15 minutes, per CoinGecko (an assumed threshold).
   - A quiet pool is priced as if nobody corrects a push.
   - The keeper opens markets only on pools at least an hour old, and only on the deepest pool of each ticker.
2. **Traded on pm-AMM.** A burner wallet in the browser gets free test dollars (tUSD) and buys YES or NO. The server builds the swap and the browser signs it. The server relays only pm-AMM, SPL Token and compute-budget instructions.
3. **Resolved by a median, with evidence.** 45 s after the end, ListGate takes the coin's price at 30 times, 15 s apart, from the last completed CoinGecko 15-second candle at each time. It resolves YES if the median is above the strike, and writes a memo with the hash of the 30 samples. **If the data is too thin, it does not resolve** (from 11 Dec): when at most 3 distinct candles, or a candle 5+ minutes older than its sample, stood behind the samples (fewer than the 16 the median needs), the pool had (almost) stopped trading and one print would pick the winner. ListGate then writes a refusal memo (`tenmon:noresolve:v1`, with the candle counts and the samples hash, re-runnable) and leaves the market unresolved: pm-AMM has no void outcome for a plain market. The thresholds are policy, not measurements.
4. **Re-checked while open.** About once a minute, ListGate prices the same move again on the pool as it is now. If faking would now pay, it writes a flag memo (`tenmon:flag:v2`) and stops new buys. Sells and claims stay open.

Real case, 8 Dec 2026: the keeper opened markets 51 and 52 s after two pools were created (Btqshld, and a copy-ticker AINEX next to a $74k pool of the same name; creation times from CoinGecko, opening times from the memos). Both pools were drained within 90 minutes, and the cost of the same push fell from $1,677.47 (Btqshld) and $1,035.72 (AINEX) at open to under a cent at the re-check. That is why the hour-old, busy-pool and one-pool-per-ticker rules exist. Follow the signed memos for each market in the [8 December case timeline](https://listgate.vercel.app/cases/dec-8).

Trust, stated plainly:
- pm-AMM has no oracle. The market's authority resolves it, and here that authority is ListGate, using CoinGecko candles.
- Near the strike, any yes/no market is cheap to tip. The 3× bar holds for the move priced at open, not for the last cent before the strike.
- ListGate stops its own buy button on a flagged market, but pm-AMM is permissionless, so ListGate cannot stop direct trades.
- The median needs trades in its window. If a pool stops trading, CoinGecko has no new candles and every sample reuses the last one. Real case: the Bichon market (ended 8 Dec 10:55 UTC, resolved 11 Dec) took all 30 samples from one candle that closed 86 minutes before the end, at an outlier print, and resolved YES. The re-run matches the memo, and `/verify` and `pnpm verify` now warn about it ("thin data"). Since 11 Dec the resolver refuses such a window instead (see step 3 above); Bichon itself cannot be changed on chain.

Code: [`apps/web/lib/markets.ts`](apps/web/lib/markets.ts), resolver [`packages/core/src/resolver.ts`](packages/core/src/resolver.ts).

**API**

Use `flips.size.warnAboveUsd` for a position in whole cents. The API preserves the unrounded boundary in `overall.maxSafeUsd`. New `tenmon:v2` verdict memos round that boundary down to cents. The verifier reads each version using its original rounding rule. The cost formula and safety factor are unchanged.

```
GET  /api/gate?pool=<PumpSwap pool>&profile=KEEPER_MEDIAN|SPOT_AT_READ|RESOLVER_MEDIAN&size=<USD>
     → 200 { overall: { verdict, ratio, maxSafeUsd, ... }, perTarget, pushTable, input, assumptionsHash, crossCheck,
             flips: { verdict, sizeUsd, size: { warnAboveUsd, failAboveUsd }, profiles: [{ kind, verdict, current }],
                      depth: { warnAtDropPct, failAtDropPct }, sentence } }
             (null = never flips up to $1e15 / nothing at stake; a depth drop of 0 = already there)
     → 400 not a PumpSwap pool / bad params · 502 { error, source } (no numbers on a failed source)
GET  /api/realtoken?mint=<mint>                   → the real-token check, every row with source and time
POST /api/publish?pool=...&profile=...&size=...   → { signature, explorer, memo, hash, canonicalInput }   (devnet)
GET  /api/candles?pool=...&tf=15s|1m|5m|1h       → CoinGecko pool OHLCV in USD
GET  /api/price?pool=...                          → spot price from on-chain reserves (cached 4 s)
GET  /api/universe                                → the newest PumpSwap coins, each priced and given a verdict
GET  /api/markets                                 → ListGate Markets, read from the devnet memo registry
POST /api/markets?pool=...&strike=1.1&dur=1800    → opens a gated market (422 { refused } if no safe size)   (devnet)
POST /api/markets/<pda> { action: trade|claim|resolve, ... }   → an unsigned tx, or the resolution   (devnet)
POST /api/wallet { action: faucet|send, ... }     → test tUSD; relay of a signed pm-AMM tx   (devnet)
POST /api/keeper  (Authorization: Bearer <KEEPER_SECRET>)   → runs the market keeper once   (devnet)
```

## How Coingecko API is used

ListGate uses CoinGecko's on-chain API (Analyst plan, `x-cg-pro-api-key` header). Data provided by CoinGecko: https://www.coingecko.com/en/api

| Endpoint | What ListGate decides with it |
|---|---|
| `/onchain/networks/solana/tokens/{mint}/info` | Real-token check: listed coin id, holders, top-10 share, authorities, honeypot flag |
| `/onchain/search/pools` | Real-token check: tokens that use the same or a look-alike ticker |
| `/onchain/networks/solana/tokens/multi/{mints}` | Real-token check: details of the look-alike candidates |
| `/onchain/networks/solana/tokens/{mint}/pools` | A token's pools: which pool to gate, and pool age |
| `/onchain/pools/megafilter` | The board's candidate pools (PumpSwap, $3k–$300k liquidity, by volume and by trade count) and the newest PumpSwap coins (by creation time) |
| `/onchain/networks/solana/pools/{address}` | Per-pool cross-check of price and liquidity, and recent trade counts (busy or quiet pool) |
| `/onchain/simple/networks/solana/token_price/{mints}` | USD price of the quote token, to turn reserves into dollars |
| `/onchain/networks/solana/pools/{address}/ohlcv/{timeframe}` | Live charts, the 15-second candles behind each market resolution, and whether they are too thin to resolve on |
| `/onchain/networks/solana/pools/{address}/trades` | `/measured`: how fast a 5% push comes back on busy and quiet pools, locked on devnet before it is shown ([`measure-core.ts`](apps/web/lib/measure-core.ts)) |

**Two sources, cross-checked.** CoinGecko gives the list of pools and their USD liquidity. ListGate reads the exact reserves from the chain at one slot. A pool whose on-chain quote depth is under $1,000 is left out of the board, and the board shows how many were left out. On each pool page, CoinGecko's price and the on-chain price are shown side by side, with their deviation.

Code: [`packages/data/src/coingecko/`](packages/data/src/coingecko/). Endpoint and plan details: [`docs/research/verify/V-02-luna.md`](docs/research/verify/V-02-luna.md).

## How Solana is used

- **Mainnet, read only.** Each verdict reads the pool, both vaults, both mints, PumpSwap's `GlobalConfig` and the Pump Fees `FeeConfig` in one `getMultipleAccounts` at one slot. The fee is the exact tier the PumpSwap program would charge.
- **Solana-specific attack paths.** Atomic bundles, a leader's 4-slot window, and off-chain keeper sampling.
- **Devnet SPL Memo as the public record.** Verdicts (`tenmon:v2`, previously `tenmon:v1`), markets, refusals, flags and resolutions are memos from ListGate's publisher. `/markets` reads them back from the chain, with no database.
- **PREDICT pm-AMM on devnet.** Program `GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y`: create, swap, resolve and claim.
- **Burner wallets.** The browser signs trades with a devnet burner key; the collateral is tUSD, ListGate's own devnet test dollar (mint `6F41BwZgTNcxXSdr6i2mGsW2gWqtnhBN7zVahNxjvoUF`, no value).

## Re-run any verdict

Every record ListGate publishes on devnet carries a sha256 hash in its memo:
- verdicts (`tenmon:v2 … hash=…` and legacy `tenmon:v1` records);
- markets (`tenmon:market:v2`);
- re-check flags and refusals (`hash=` from 11 Dec);
- resolutions (`tenmon:resolve:v2 … samples=…`, the hash of the 30 price samples).

From 11 Dec 2026 the exact input behind each record is stored in the public repo [`Axlnd3r/listgate-evidence`](https://github.com/Axlnd3r/listgate-evidence) at `evidence/<kind>/<hash>.json`. For a resolution, that includes the CoinGecko candles it was read from.

**In the browser:** [`/verify`](https://listgate.vercel.app/verify) lists the publisher's latest records; `/verify/<signature>` runs the same checks as the CLI on the server and shows the memo, the evidence file, every number next to its re-run, and the commit that produced it. **Tamper with one number** copies the stored input, raises one value by 1% (`pool.quoteReserve`, or one price sample of a resolution), and re-runs it in your browser: the hash no longer matches, so the record is **REFUSED**, and the page shows what the fake input would have said. Nothing is written. Every place that shows a published record links to its re-run: the pool page after Publish, each market card, and the market page's evidence panels. [`/refusals`](https://listgate.vercel.app/refusals) lists every market ListGate refused (`tenmon:refuse:v1`) and every market where it stopped buys (`tenmon:flag:v2`, FAIL), with the cost and payout at that moment, plus the other ways ListGate says no.

Anyone can re-run a record with no key and no account:

```bash
pnpm install --frozen-lockfile
pnpm verify <devnet-signature>             # memo from the chain, input from the evidence repo
pnpm verify --file <evidence.json>         # offline, for a file you have
```

`pnpm verify` does the following:
1. reads the transaction from public devnet RPC and checks it was signed by ListGate's publisher `6ZRPW2RFyk9Qt8Hvhi61i6ay4HLNxsys1b1CkuB7Rg12`;
2. fetches the evidence file and hashes the stored input;
3. rebuilds every Decimal from it and recomputes the record with this repo's code;
4. prints each memo number next to its re-run, and exits 0 only if all of them match;
5. for a resolution, counts how many distinct CoinGecko candles stood behind the 30 samples and how old they were, and warns ("thin data") when at most 3 candles, or a candle 5+ minutes old, set the outcome. These two thresholds are policy, not measurements.

Records from 11 Dec 2026 that anyone can re-run now:

| Record | Devnet tx | What the memo says |
|---|---|---|
| Verdict | [`2GR3hQm9…`](https://explorer.solana.com/tx/2GR3hQm9nrmmM9BiKFD9S9AjKHWNzpyWZtPv1KxNmvEbZ6jsqqLWEf3e3JZ4y3agJnmJwyQ6Z6iSSDKvag8k1e3C?cluster=devnet) | Figure/SOL pool at mainnet slot 480,028,573, keeper median, $1,000: WARN, v1 rounded estimate $603.73, last passing cent $603.72 |
| Market | [`pdKPHHRQ…`](https://explorer.solana.com/tx/pdKPHHRQED5V1RoQEV12ci25pCGPeDAkfRotXpfvZbc3MBnqRnW4Qzfhn1FKy1m8g4xRtFngCmWRib3V8w726FT?cluster=devnet) | AU79, active pool (1,580 trades in 15 min): faking the resolution costs $8,452.15, deposit capped at 250 tUSD |
| Resolution | [`PAYFdn5M…`](https://explorer.solana.com/tx/PAYFdn5Mqq41mq7LQAFgE7vSQ6sYJBpz9hmRAT7hk8xHePSfPee2HUkaXM8TrNDkuGJzM4FhTbjcmScNib2j2Uc?cluster=devnet) | the same market: 30-sample median $0.59982914, below the $0.6316 strike, so NO |

Each one ran `VERIFIED` with no environment variables on 11 Dec. The resolution check also re-derives its 30 samples from the stored CoinGecko candles.

If one digit of the stored input is changed, the hash no longer matches and the check fails. If the evidence was produced by another commit, it says so. Code: [`packages/core/src/parse.ts`](packages/core/src/parse.ts), [`verify.ts`](packages/core/src/verify.ts), [`packages/verify/`](packages/verify/).

**Records before 11 Dec cannot be re-run, and `pnpm verify` says so** ("published before evidence storage: only the hash is on chain; inputs were not kept"). Their inputs were returned once, at publish time, and not kept. Resolution memo v1 also holds only a 128-bit prefix of its samples hash.

## Measured, not assumed

Two numbers in the model are assumptions today, and the app labels them `assumed`:
- arbitrage closes a pushed price within one slot (`DEFAULT_ARB_CLOSE_SEC`, [`scenarios.ts`](packages/core/src/scenarios.ts));
- a pool with at least 60 trades in 15 minutes counts as busy (`ACTIVE_TRADES_15M`, [`markets.ts`](apps/web/lib/markets.ts)).

**First locked run, 11 Dec 2026** (memo [`5NhDd84B…`](https://explorer.solana.com/tx/5NhDd84BG9Nmg5utAmAQHno1RCwxmptGw1qPsb1xSgpJtoUfjmqErbL81PeNgsKxoMtdaFEVD8ED5a92fM1cmZRE?cluster=devnet); re-run with `pnpm verify 5NhDd84BG9Nmg5utAmAQHno1RCwxmptGw1qPsb1xSgpJtoUfjmqErbL81PeNgsKxoMtdaFEVD8ED5a92fM1cmZRE` or at [/verify](https://listgate.vercel.app/verify/5NhDd84BG9Nmg5utAmAQHno1RCwxmptGw1qPsb1xSgpJtoUfjmqErbL81PeNgsKxoMtdaFEVD8ED5a92fM1cmZRE)): 51 PumpSwap pools (the board plus the newest pools with at least $3k liquidity), 14,586 CoinGecko trades between 05:53 and 08:13 UTC. A push is a move of 5% or more between consecutive trades; it returned when a later trade retraced at least half of it.

| Pools (activity from the trade window) | Pools | Pushes | Back within 7 s | Within 15 s | Not back in the window | Median |
|---|---:|---:|---:|---:|---:|---:|
| 60+ trades per 15 min | 49 | 100 (2 too late to tell) | 79.6% | 85.7% | 3.1% | 0 s |
| below 60 | 2 | 1 | n/a | n/a | n/a | n/a |

What this does and does not show:
- **Busy pools usually correct a push within one keeper interval** (7 s): 4 in 5 pushes. That supports pricing busy pools with correction, but 1 in 5 took longer, so the headline can overstate the cost; the app always shows the low case (nobody corrects) next to it.
- **The 60-trade threshold is not tested**: only 2 quiet pools and 1 push fell below it. `ACTIVE_TRADES_15M` stays `assumed`.
- **One slot (0.4 s) cannot be tested** with second-level timestamps; a median of 0 s means "within the same second" at best. `DEFAULT_ARB_CLOSE_SEC` stays `assumed`.
- Activity on /measured is estimated from each pool's trade window (trades ÷ span × 15 min); the gate itself reads CoinGecko's `transactions.m15` when it prices a market. Execution prices are not mid prices; the trade feed holds up to 300 trades per pool; only pools still listed were sampled; a return does not prove who corrected it.

[/measured](https://listgate.vercel.app/measured) recomputes every number from the stored dataset after checking it against the memo. No gate threshold was changed because of this run.

## Setup

Requirements: Node 24 and pnpm 12.

```bash
pnpm install --frozen-lockfile
pnpm typecheck && pnpm test
```

The tests need no keys. On 14 Dec 2026, 206 tests passed and 3 were skipped (core 121, verify 14, data 22 with 1 skipped, web 49 with 2 skipped). The skipped ones are live tests. They include hand-computed vectors, property tests, and fixtures recorded from mainnet.

To run the app, copy [`.env.example`](.env.example) to `apps/web/.env.local` and fill in at least `COINGECKO_API_KEY` (and `MAINNET_RPC_URL`, or the public RPC is used). Never commit it. Each variable is explained in the file. Then:

```bash
cd apps/web
pnpm build && pnpm start
```

Publishing and ListGate Markets also need `DEVNET_RPC_URL` and `PUBLISHER_SECRET_KEY` (a devnet keypair). `TENMON_LIVE=1 pnpm --filter @tenmon/data test` runs a live read of a real pool. Deploying: [`docs/DEPLOY.md`](docs/DEPLOY.md).

### Which key runs what

A missing key never crashes a page: the page says which variable is missing, and shows no numbers. The Demo column follows CoinGecko's plan docs ([Demo endpoints](https://docs.coingecko.com/demo/reference/endpoint-overview), [megafilter](https://docs.coingecko.com/reference/pools-megafilter), [pool OHLCV](https://docs.coingecko.com/demo/reference/pool-ohlcv-contract-address)); ListGate was only run with an Analyst key.

| Feature | No key | CoinGecko Demo key | CoinGecko Analyst key |
|---|---|---|---|
| Tests, `pnpm verify <sig>`, `/verify`, `/simulate` | yes | yes | yes |
| `/measured`, `/refusals`, `/cases/dec-8` memos (read from devnet and the evidence repo) | yes | yes | yes |
| `/cases/dec-8` minute charts | no | yes | yes |
| Pool page and `/api/gate` (verdict, what flips) | no | yes | yes |
| Real-token check (`/token/<mint>`, `/api/realtoken`) | no | yes (30 tokens per call) | yes |
| Live chart: 1 m, 5 m, 1 h candles | no | yes | yes |
| Live chart: 15 s candles | no | no (Demo has no `second` timeframe) | yes |
| Home board (megafilter) | no | no (Analyst plan and up) | yes |
| Market resolution (15 s candles), keeper, new `/measured` run (megafilter) | no | no | yes |

Mainnet reads use `MAINNET_RPC_URL`, or Solana's public RPC (rate-limited) when it is empty. Publishing, markets and new records also need `DEVNET_RPC_URL` and `PUBLISHER_SECRET_KEY`; storing evidence needs `EVIDENCE_GITHUB_TOKEN`.

## Built during the hackathon

- **4–8 Dec 2026, as TenMon** (inside the 1–15 Dec window). The gate, the board and ListGate Markets were built then and submitted to the Solana Perps & Prediction Markets hackathon on 8 Dec. It was built by one person with an AI team; the process is kept in [`docs/archive/`](docs/archive/).
- **New for Long Tail (from 9 Dec):**
  - **Real-token check** (10 Dec, [`d9bc90c`](https://github.com/Axlnd3r/ListGate/commit/d9bc90c)): a separate feature driven by CoinGecko token data.
  - **Repo clean-up for judges** (11 Dec): `.env.example` matched to the code, an honest RPC footer, Node 22/24 test fixes, and a deploy guide.
  - **Re-run any record** (11 Dec): stored evidence for every devnet record, memo v2 with full hashes, and a keyless `pnpm verify`.
  - **Verify in the browser, what flips, refusals** (11–12 Dec): `/verify` with Tamper, "Re-run" links on every published record, a "what flips it" line under every verdict (and `flips` in `/api/gate`), `/refusals`, and the thin-data warning on resolutions.
  - **Position simulator** (14 Dec). Replay a saved verdict, test liquidity loss and snap to a whole cent on both historical and live pools. [Source](apps/web/components/RiskSimulator.tsx) · [Replay tests](apps/web/test/simulation.test.ts).

## What ListGate does not catch

ListGate does not catch:
- admin-key or upgrade takeovers;
- account-validation bugs;
- order-book spoofing;
- oracles that do not read a DEX pool.

Only PumpSwap (constant-product) pools are priced; other pool types are shown as "not supported in v1". These simplifications are stated in the app:
- arbitrage closes a gap in one slot (assumed);
- the bundle tip is $0, so the cost is a lower bound;
- the keeper's circuit breaker is not modelled, so the cost shown is a lower bound;
- Token-2022 transfer fees are not modelled, so the fee is then labelled unverified.

ListGate Markets are resolved by ListGate from CoinGecko candles. The evidence memo makes them auditable, but not trustless. The real-token check says whether a mint matches CoinGecko's listing; it does not say a token is safe.

## What's next

- Concentrated-liquidity pools (Raydium, Orca, Meteora).
- Tokenized stocks (xStocks) when NYSE is closed, when the only price comes from a thin DEX pool.
- An on-chain verdict account that other programs can read.
- [Run a pilot with a market operator](submission/pilot.md) and record how often the decision changes.
- Automatic daily measurement.

## Credits and prior art

ListGate builds on public research from the EVM world:
- Euler's oracle risk grading and cost-of-attack work (M. Bentley);
- Chaos Labs' Uniswap v3 TWAP Market Risk app;
- Uniswap Labs' oracle manipulation analysis;
- Mackinga et al. (IACR ePrint 2022/445);
- Müller et al. (arXiv 2606.03548);
- Paradigm's pm-AMM (Moallemi, Robinson).

ListGate's contribution is a live, open, per-pool version for Solana's long tail, with Solana-specific attack paths and on-chain verdicts. Thanks to Helius for mainnet and devnet RPC, and to CoinGecko for the API.

## Disclaimer

Research tool. Estimates depend on stated assumptions and can be wrong. Devnet only for writes; no real funds; no token. Not financial advice. Not affiliated with or endorsed by the Solana Foundation, CoinGecko, Helius, OrbitFlare, PREDICT, percolator or any other project named here.
