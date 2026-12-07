# TenMon

**Every market trusts a price. TenMon tells you what it costs to fake it.**

TenMon is a listing gate for Solana perps and prediction markets. Give it a token or a PumpSwap pool. It reads the pool from mainnet at one slot, prices every way to push the price an oracle sees, compares that cost with what a trader can win, and returns **PASS / WARN / FAIL** with the **largest market that is still safe to open**. A verdict can be written to Solana devnet with the hash of its exact inputs, so anyone can audit it later.

> Built during the Solana Perps & Prediction Markets hackathon (Dec 2026). Mainnet is read only; every write goes to devnet. No token. Not financial advice.

**Live app: https://tenmon-pink.vercel.app** · Demo video: _added after recording_

## Why this matters

Perps and prediction markets on long-tail tokens settle on a price read from a thin DEX pool. If moving that pool costs less than what an attacker wins from the market, the market gets drained. This has happened: Solend USDH (Nov 2022) read one Saber pool; a pump that reportedly cost the attacker about 600 USDC net left $1.26M of bad debt.

Permissionless launchers now open markets straight from DEX pools, usually with a static liquidity floor as the only gate. A floor is not a safety check: whether a pool is safe depends on **how the oracle samples it** and **how big the market is**. TenMon computes exactly that.

## What it shows (real run, 7 Dec 2026, slot 478,412,379)

- A live board of 15 active long-tail PumpSwap pools ($3k–$300k liquidity). The cheapest one could be pushed +10% for about **$246** against a keeper-median oracle, and for about **$3.68** if the oracle read spot inside one transaction. On that pool a $1,000 market is **WARN**; the largest safe market is about **$471**.
- The oracle design moves the cost by one to two orders of magnitude, more than the pool itself does. That is why TenMon prices the oracle, not just the pool.
- 9 more pools that CoinGecko listed with $3k+ liquidity held less than $1,000 of quote depth on-chain. TenMon reads the chain and leaves them out instead of trusting the listing.

## In the app

- **Live board and newest coins.** A halftone globe hero with a ticker of the newest PumpSwap coins and their verdicts; a turning sphere of ~110 newest coins (red ring = a $1,000 market would FAIL); a board of active long-tail pools, cheapest to fake first.
- **Live prices.** The coin's spot price from the pool's reserves on Solana every few seconds, next to CoinGecko's 24 h change.
- **Live chart per coin.** CoinGecko candles (15 s to 1 h) with the newest candle following the on-chain price, and dashed bands at ±5% and ±10% labelled with what that push costs under the selected oracle.
- **See the gate in action.** Tabs that call the real API for a real coin and show the request, the response and its latency.
- **Two numbers, not one.** Every cost is shown next to its low case (nobody corrects the price, which equals the cost against a spot oracle). The true cost sits between them.

## How it works

1. **Read the pool at one slot.** One `getMultipleAccounts` reads the pool, both vaults, both mints, PumpSwap's `GlobalConfig` and the Pump Fees `FeeConfig`. Reserves include PumpSwap's signed virtual quote reserve; the fee is the exact tier the program would charge (canonical tier by market cap, flat or exotic fees, creator override). See [`packages/data/src/pumpswap/`](packages/data/src/pumpswap/).
2. **Price four attack paths** for each target move (±5, 10, 25%), in closed form with 50-digit decimals ([`packages/core/src/cp.ts`](packages/core/src/cp.ts), [`scenarios.ts`](packages/core/src/scenarios.ts)):
   - **A · atomic bundle**: push, read, unwind in one transaction (only if the oracle reads spot inside it);
   - **B · leader window**: every needed sample inside one leader's 4 slots;
   - **C · timed pushes**: push at each sample the attacker must win, losing `Y·(s−1)²/s` to arbitrage each time;
   - **C · hold**: keep the price off for the whole window, re-pushing every time arbitrage closes the gap.
3. **Match the oracle.** Profiles: spot-at-read; percolator's keeper median (26 samples, 7 s apart, so the attacker must win 14 and hold ~91 s; values read from `percolator-oracle-keeper` @3537cf0); and a 30-sample resolver median ([`profiles.ts`](packages/core/src/profiles.ts)).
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
GET  /api/universe                                → the newest PumpSwap coins, each priced and given a verdict   (devnet)
```

## Sponsors and data

- **Solana**: mainnet account reads for every pool; devnet SPL Memo for published verdicts. The attack model is Solana-specific (atomic bundles, leader windows, off-chain keepers).
- **Helius**: mainnet and devnet RPC. **OrbitFlare**: fallback RPC. Thanks to both for the hackathon plans.
- **CoinGecko** (on-chain API, Analyst plan): the board's candidate pools (`/onchain/pools/megafilter`), a token's pools (`/onchain/networks/solana/tokens/{mint}/pools`), the quote token's USD price (`/onchain/simple/networks/solana/token_price/{mints}`) and the per-pool cross-check (`/onchain/networks/solana/pools/{address}`). See [`packages/data/src/coingecko/`](packages/data/src/coingecko/). Data provided by CoinGecko: https://www.coingecko.com/en/api

## Run it

Requirements: Node 24 and pnpm 12.

```bash
pnpm install --frozen-lockfile
pnpm typecheck && pnpm test          # 57 tests: hand-computed vectors, property tests, fixtures from mainnet
cd apps/web
# set in your shell (never commit them): COINGECKO_API_KEY, COINGECKO_BASE_URL,
# MAINNET_RPC_URL, DEVNET_RPC_URL, PUBLISHER_SECRET_KEY (devnet keypair as a JSON array)
pnpm build && pnpm start
```

`TENMON_LIVE=1 pnpm --filter @tenmon/data test` runs a live read of a real pool.

## What TenMon does not catch

Admin-key or upgrade takeovers, account-validation bugs, order-book spoofing, and oracles that do not read a DEX pool. v1 prices PumpSwap (constant-product) pools only; other pool types are listed as "not supported in v1". Known simplifications, all stated in the app: arbitrage closes a gap in one slot (assumed), bundle tip $0 (lower bound), the keeper's circuit breaker is not modelled (so the cost shown is a lower bound), and Token-2022 transfer fees are not modelled (the fee is then labeled unverified).

## Credits and prior art

TenMon builds on public research from the EVM world: Euler's oracle risk grading and cost-of-attack work (M. Bentley), Chaos Labs' Uniswap v3 TWAP Market Risk app, Uniswap Labs' oracle manipulation analysis, Mackinga et al. (IACR ePrint 2022/445), Müller et al. (arXiv 2606.03548), and Paradigm's pm-AMM (Moallemi, Robinson). TenMon's contribution is a live, open, per-pool version for Solana's long tail, with Solana-specific attack paths and on-chain verdicts.

## Disclaimer

Research tool. Estimates depend on stated assumptions and can be wrong. Devnet only for writes; no real funds; no token. Not financial advice. Not affiliated with or endorsed by the Solana Foundation, CoinGecko, Helius, OrbitFlare, PREDICT, percolator or any other project named here.
