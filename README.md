<h1><img src="apps/web/public/tenmon-logo.png" width="72" height="72" align="middle" alt=""> ListGate</h1>

**Every market trusts a price. ListGate tells you what it costs to fake it.**

## See it

![ListGate home page with its torii mark and the Check a coin and View the board buttons](docs/img/hero.jpg)

*Start with one coin or browse the live pool board. · 2026-12-08 08:57:22 UTC*

<table>
<tr>
<td width="50%" valign="top">
<a href="docs/img/verdict.jpg"><img src="docs/img/verdict.jpg" alt="Verdict gauge comparing the estimated cost to the payout on a SANTAHAT market"></a><br>
<em>The gauge compares estimated cost with the prize for a $1,000 market. · 2026-12-08 08:57:24 UTC</em>
</td>
<td width="50%" valign="top">
<a href="docs/img/coin.jpg"><img src="docs/img/coin.jpg" alt="Keeper-median and spot-at-read estimates for the same pool, with market size sliders and a cost chart"></a><br>
<em>The same pool supports different market sizes under the two oracle profiles. · 2026-12-08 08:57:18 UTC</em>
</td>
</tr>
<tr>
<td colspan="2">
<a href="docs/img/markets.jpg"><img src="docs/img/markets.jpg" alt="Devnet market list, refused markets and expanded trading counts that exclude team test wallets"></a><br>
<em>The gate refused two markets. The devnet counter shows zero outside trades and excludes 12 team test trades. · 2026-12-08 08:59:59 UTC</em>
</td>
</tr>
</table>

ListGate is a listing gate for Solana perps and prediction markets. Give it a token or a PumpSwap pool. It reads the pool from mainnet at one slot, prices every way to push the price an oracle sees, compares that cost with what a trader can win, and returns **PASS / WARN / FAIL** with the **largest market that is still safe to open**. A verdict can be written to Solana devnet with the hash of its exact inputs, so anyone can audit it later.

**ListGate Markets** puts the gate to work: it opens PREDICT pm-AMM prediction markets on new coins (devnet) whose liquidity is capped by what faking the resolution would cost, and resolves them from a 30-sample price median with the evidence on Solana.

> **ListGate started as TenMon** (first commit 4 Dec 2026), our entry to the Solana Perps & Prediction Markets hackathon: [repo](https://github.com/Axlnd3r/TenMon) and [app](https://tenmon-pink.vercel.app), both frozen as submitted on 8 Dec. This repo carries the full history and continues the work for the CoinGecko Long Tail hackathon. On-chain memos keep their `tenmon:` prefix, because published records cannot change. Mainnet is read only; every write goes to devnet. No token. Not financial advice.

**Live app:** _new deployment in progress; the link goes here_ · Demo video: _added after recording_

## Why this matters

Perps and prediction markets on long-tail tokens settle on a price read from a thin DEX pool. If moving that pool costs less than what an attacker wins from the market, the market gets drained. This has happened: Solend USDH (Nov 2022) read one Saber pool; a pump that reportedly cost the attacker about 600 USDC net left $1.26M of bad debt.

Permissionless launchers now open markets straight from DEX pools, usually with a static liquidity floor as the only gate. A floor is not a safety check: whether a pool is safe depends on **how the oracle samples it** and **how big the market is**. ListGate computes exactly that.

## What it shows (real run, 7 Dec 2026, slot 478,412,379)

- A live board of 15 active long-tail PumpSwap pools ($3k–$300k liquidity). The cheapest one could be pushed +10% for about **$246** against a keeper-median oracle, and for about **$3.68** if the oracle read spot inside one transaction. On that pool a $1,000 market is **WARN**; the largest safe market is about **$471**.
- The oracle design moves the cost by one to two orders of magnitude, more than the pool itself does. That is why ListGate prices the oracle, not just the pool.
- 9 more pools that CoinGecko listed with $3k+ liquidity held less than $1,000 of quote depth on-chain. ListGate reads the chain and leaves them out instead of trusting the listing.

## In the app

- **Live board and newest coins.** A halftone globe hero with a ticker of the newest PumpSwap coins and their verdicts; a turning sphere of ~110 newest coins (red ring = a $1,000 market would FAIL); a board of active long-tail pools, cheapest to fake first.
- **Live prices.** The coin's spot price from the pool's reserves on Solana every few seconds, next to CoinGecko's 24 h change.
- **Live chart per coin.** CoinGecko candles (15 s to 1 h) with the newest candle following the on-chain price, and dashed bands at ±5% and ±10% labelled with what that push costs under the selected oracle.
- **See the gate in action.** Tabs that call the real API for a real coin and show the request, the response and its latency.
- **Two numbers, not one.** Every cost is shown next to its low case (nobody corrects the price, which equals the cost against a spot oracle). The true cost sits between them.

![Coverage sphere with a red-ringed coin and an open FAIL tooltip](docs/img/coverage.jpg)

*Hover over a red-ringed coin to see why a $1,000 market fails the gate. · 2026-12-08 08:57:26 UTC*

## ListGate Markets: prediction markets that are expensive to fake (devnet)

On any coin's page, **Open a gated market** creates a PREDICT pm-AMM ([`@pm-amm/sdk`](https://www.npmjs.com/package/@pm-amm/sdk)) market on Solana devnet: *"Will LAURA be above $0.00001926 at 07:52 UTC?"*

1. **Sized by the gate.** ListGate prices what it costs to fake the resolution under its own resolver (30 samples, 15 s apart: a manipulator must hold 16 of them, about 225 s) and deposits at most cost ÷ 3 of liquidity, capped at 250 tUSD. Under 5 tUSD it refuses to open the market. The headline cost assumes other traders push a faked price back within seconds; a new coin trades on one pool, so ListGate uses it only when the pool is busy (at least 60 trades in its last 15 minutes, CoinGecko; an assumed threshold). A quiet pool is priced as if nobody corrects a push. The keeper opens markets only on pools at least an hour old, on the deepest pool of each ticker.
2. **Traded on pm-AMM.** A burner wallet in the browser gets free test dollars (tUSD) and buys YES or NO. The server builds the pm-AMM swap, the browser signs it, and the server relays only pm-AMM, SPL Token and compute-budget instructions.
3. **Resolved by a median, with evidence.** 45 s after the end, anyone can ask ListGate to resolve. It takes the coin's price at 30 times, 15 s apart (the last *completed* CoinGecko 15-second candle at each time), resolves YES if the median is above the strike, and writes a memo with the sha256 of the 30 samples. Winners redeem 1 tUSD per token.
4. **Re-checked while open.** About once a minute ListGate prices the same move again on the pool as it is now. If faking would now pay (cost below what the market can pay out), it writes a flag memo (`tenmon:flag:v2`) and stops new buys; sells and claims stay open. Real case, 8 Dec 2026: the keeper had opened markets about 50 s after two pools were created (Btqshld, and a copy-ticker AINEX next to a $74k pool of the same name). Both were drained within 90 minutes, and the cost of the same push fell from $1,677.47 at open to under a cent. That is why the hour-old, busy-pool and one-pool-per-ticker rules above exist.

Real run, 7 Dec 2026, market [`Ev2XMefe…`](https://explorer.solana.com/address/Ev2XMefe4iBWJhT4zPKVDWFuSyED92XS5BEayGcKJNdf?cluster=devnet) (LAURA, strike +5%, 10 minutes): faking the resolution cost **$77.77**, so ListGate deposited **25 tUSD** ([create tx](https://explorer.solana.com/tx/LEtSiuqH8fgMWzd9MnZsJaYzBq3RnB4DquJgG9dxzdUVUNRNowG2HVmyzG1qY9HC2R9LvhFVVne8WcmJMjyJ5RY?cluster=devnet)). A burner bought YES for 10 and NO for 5 tUSD. The median, $0.000017962, was under the strike, $0.00001926, so NO won ([resolve tx](https://explorer.solana.com/tx/23TE1pJmA4W6gHTSXKVtYzfkuccKjfUHHJo8RBdviQXDHAMowqmybJG863vpjNJQ7QJNhRZs6V4YpqVkV4N8xgoy?cluster=devnet)), and the burner claimed 11.99 tUSD for its 11.99 NO tokens ([claim tx](https://explorer.solana.com/tx/4gRjDYu7gw4N25g2nY2rAihMG5zEP6q7n3FjJGz6mnj19utB6DGADxcH97vKr96YqE1pwDtbdq5Ltctv7Pd53YYR?cluster=devnet)).

- **No database.** Each market and each resolution is a devnet memo from ListGate's publisher (`tenmon:market:v1 …`, `tenmon:resolve:v1 …`); `/markets` reads them back from the chain.
- **Collateral is tUSD**, ListGate's own devnet test dollar (mint `6F41BwZgTNcxXSdr6i2mGsW2gWqtnhBN7zVahNxjvoUF`, no value). PREDICT's mUSDC faucet had hit its global daily cap, and pm-AMM accepts any SPL collateral.
- **Trust, stated plainly.** pm-AMM has no oracle: the market's authority resolves it. Here that is ListGate, using CoinGecko candles. The evidence memo makes each resolution auditable, not trustless.
- **Near the target, any yes/no market is cheap to tip.** The 3× bar holds for the move priced at open (e.g. 10%), not for the last cent before the strike; there the defence is the 30-sample median (16 to win, about four minutes). ListGate stops its own buy button on a flagged market, but pm-AMM is permissionless, so it cannot stop direct trades. "Traders" counts distinct wallets, and a burner is free, so one person can appear as several.

![Gold market resolution panel alongside the matching devnet memo in Solana Explorer](docs/img/evidence.jpg)

*Gold resolved YES. Its 30-sample median and hash prefix match the [devnet memo](https://explorer.solana.com/tx/phRNmFaLEYqsDbSuFHNzu3ph3TyV3EBKH6f8NUHHmPu8v4gAe5i8modrUFg4FZMdiQ2mWiNNjpm5SZbYvhvAVCa?cluster=devnet). · 2026-12-08 09:00:07 UTC*

Code: [`apps/web/lib/markets.ts`](apps/web/lib/markets.ts), resolver [`packages/core/src/resolver.ts`](packages/core/src/resolver.ts).

## How it works

1. **Read the pool at one slot.** One `getMultipleAccounts` reads the pool, both vaults, both mints, PumpSwap's `GlobalConfig` and the Pump Fees `FeeConfig`. Reserves include PumpSwap's signed virtual quote reserve; the fee is the exact tier the program would charge (canonical tier by market cap, flat or exotic fees, creator override). See [`packages/data/src/pumpswap/`](packages/data/src/pumpswap/).
2. **Price four attack paths** for each target move (±5, 10, 25%), in closed form with 50-digit decimals ([`packages/core/src/cp.ts`](packages/core/src/cp.ts), [`scenarios.ts`](packages/core/src/scenarios.ts)):
   - **A · atomic bundle**: push, read, unwind in one transaction (only if the oracle reads spot inside it);
   - **B · leader window**: every needed sample inside one leader's 4 slots;
   - **C · timed pushes**: push at each sample the attacker must win, losing `Y·(s−1)²/s` to arbitrage each time;
   - **C · hold**: keep the price off for the whole window, re-pushing every time arbitrage closes the gap.
3. **Match the oracle.** Profiles: spot-at-read; percolator's keeper median (26 samples, 7 s apart, so the attacker must win 14 and hold ~91 s; values read from `percolator-oracle-keeper` @3537cf0); and ListGate's 30-sample resolver median, 15 s apart (16 to win, ~225 s hold) ([`profiles.ts`](packages/core/src/profiles.ts)).
4. **Compare to the prize.** Prize = position × move. Ratio = cheapest cost ÷ prize. PASS ≥ 3 (the safety factor, a policy choice), WARN 1–3, FAIL < 1. Max safe size = the position at which every move still costs ≥ 3× its prize ([`verdict.ts`](packages/core/src/verdict.ts), [`gate.ts`](packages/core/src/gate.ts)).
5. **Publish.** The server recomputes the report and writes an SPL Memo to devnet: `tenmon:v1 verdict=… hash=<sha256 of canonical inputs> pool=… slot=… max_safe_usd=… S=3`. The page offers the exact inputs file; `sha256sum` of it equals the hash ([`apps/web/lib/publish.ts`](apps/web/lib/publish.ts), [`canonical.ts`](packages/core/src/canonical.ts)). Example: [devnet tx 547jahmH…](https://explorer.solana.com/tx/547jahmHPYxNgsPiZHDSmUneaWVs4B7JMbs7dKTaXaef362NEMo7nuiqLMCrPNHZcfzpmqnTik4NqoVQV4pys5EQ?cluster=devnet).

Every number carries its source (`rpc`, `coingecko`, `computed`, `assumed`, `manual`), its slot or time, and its exactness (`exact`, `approx`, `assumed`, `unverified`). Hover any labeled number in the app.

## API

```
GET /api/gate?pool=<PumpSwap pool>&profile=KEEPER_MEDIAN|SPOT_AT_READ|RESOLVER_MEDIAN&size=<USD>
→ 200 { overall: { verdict, ratio, maxSafeUsd, ... }, perTarget: [...], pushTable: [...],
        input: { pool: { baseReserve: { value, source, slot, exactness }, ... } }, assumptionsHash, crossCheck }
→ 400 not a PumpSwap pool / bad params · 502 { error, source: "rpc" | "coingecko" } (no numbers on a failed source)

POST /api/publish?pool=...&profile=...&size=...   → { signature, explorer, memo, hash, canonicalInput }   (devnet)
GET  /api/candles?pool=...&tf=15s|1m|5m|1h       → CoinGecko pool OHLCV in USD for the coin
GET  /api/price?pool=...                          → the coin's spot price from on-chain reserves (cached 4 s)
GET  /api/universe                                → the newest PumpSwap coins, each priced and given a verdict
GET  /api/markets                                 → ListGate Markets, read from the devnet memo registry
POST /api/markets?pool=...&strike=1.1&dur=1800    → opens a gated pm-AMM market (422 { refused } if no safe size)   (devnet)
POST /api/markets/<pda> { action: trade|claim|resolve, owner, side, amount }   → an unsigned tx, or the resolution   (devnet)
POST /api/wallet { action: faucet|send, ... }     → 100 test tUSD; relay of a signed pm-AMM tx   (devnet)
```

![Verdict data tab showing the GET request, response JSON, HTTP status and latency](docs/img/api.jpg)

*The live verdict request returned HTTP 200 in 510 ms. · 2026-12-08 08:57:29 UTC*

## Sponsors and data

- **Solana**: mainnet account reads for every pool; devnet SPL Memo for published verdicts. The attack model is Solana-specific (atomic bundles, leader windows, off-chain keepers).
- **PREDICT pm-AMM**: ListGate Markets run on program `GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y` (devnet) through `@pm-amm/sdk`: create, swap, resolve and claim. The pm-AMM design is from Paradigm (Moallemi, Robinson).
- **Helius**: mainnet and devnet RPC. **OrbitFlare**: fallback RPC. Thanks to both for the hackathon plans.
- **CoinGecko** (on-chain API, Analyst plan): the board's candidate pools (`/onchain/pools/megafilter`), a token's pools (`/onchain/networks/solana/tokens/{mint}/pools`), the quote token's USD price (`/onchain/simple/networks/solana/token_price/{mints}`) and the per-pool cross-check (`/onchain/networks/solana/pools/{address}`), the live charts and the market resolver (`/onchain/networks/solana/pools/{address}/ohlcv/second?aggregate=15`, with `before_timestamp`). See [`packages/data/src/coingecko/`](packages/data/src/coingecko/). Data provided by CoinGecko: https://www.coingecko.com/en/api

## Run it

Requirements: Node 24 and pnpm 12.

```bash
pnpm install --frozen-lockfile
pnpm typecheck && pnpm test          # 62 tests: hand-computed vectors, property tests, fixtures from mainnet
cd apps/web
# set in your shell (never commit them): COINGECKO_API_KEY, COINGECKO_BASE_URL,
# MAINNET_RPC_URL, DEVNET_RPC_URL, PUBLISHER_SECRET_KEY (devnet keypair as a JSON array)
pnpm build && pnpm start
```

`TENMON_LIVE=1 pnpm --filter @tenmon/data test` runs a live read of a real pool.

## What ListGate does not catch

Admin-key or upgrade takeovers, account-validation bugs, order-book spoofing, and oracles that do not read a DEX pool. v1 prices PumpSwap (constant-product) pools only; other pool types are listed as "not supported in v1". Known simplifications, all stated in the app: arbitrage closes a gap in one slot (assumed), bundle tip $0 (lower bound), the keeper's circuit breaker is not modelled (so the cost shown is a lower bound), and Token-2022 transfer fees are not modelled (the fee is then labeled unverified). ListGate Markets are resolved by ListGate from CoinGecko candles: auditable through the evidence memo, but not trustless. The busy-pool threshold (60 trades in 15 minutes) is assumed, not measured.

## Credits and prior art

ListGate builds on public research from the EVM world: Euler's oracle risk grading and cost-of-attack work (M. Bentley), Chaos Labs' Uniswap v3 TWAP Market Risk app, Uniswap Labs' oracle manipulation analysis, Mackinga et al. (IACR ePrint 2022/445), Müller et al. (arXiv 2606.03548), and Paradigm's pm-AMM (Moallemi, Robinson). ListGate's contribution is a live, open, per-pool version for Solana's long tail, with Solana-specific attack paths and on-chain verdicts.

## Disclaimer

Research tool. Estimates depend on stated assumptions and can be wrong. Devnet only for writes; no real funds; no token. Not financial advice. Not affiliated with or endorsed by the Solana Foundation, CoinGecko, Helius, OrbitFlare, PREDICT, percolator or any other project named here.
