# Cost of manipulating time-averaged oracles (TWAP, EWMA, median-of-venues), with emphasis on Solana

Research date: 2 Dec 2026. Source code was read from GitHub at the commits noted (downloaded 2026-12-02). "Inference" means my own derivation from the cited sources, not a claim any source makes. UNVERIFIED marks claims I could not confirm from a primary source.

## Q1. What formulas exist for the cost to move a Uniswap v2/v3-style TWAP by x% over window W, and under which assumptions?

### Takeaway
There are two accepted building blocks: (1) how far the spot price must move: under a geometric-mean (arithmetic-tick) TWAP it scales as (window / manipulated blocks) in log space; (2) the cost of each manipulated block: an upper bound is the slippage that arbitrageurs take back each block (Bentley/Euler), and a lower bound is about 2x the pool fee when the attacker controls consecutive blocks so nobody can arbitrage (Uniswap Labs, Mackinga et al.). The gap between these bounds is several orders of magnitude, so the number of blocks the attacker controls dominates every other input.

### Cited Findings
- **Required spot move (Bentley, Euler, 2021).** The geometric-mean TWAP over n blocks is `TWAP = (∏_{i=1}^n p_i)^(1/n)`. If the attacker holds the spot at q for m blocks and the price stays at p for n−m blocks, `TWAP = (p^(n−m) · q^m)^(1/n)`, so the spot the attacker must reach is `q = (TWAP^n / p^(n−m))^(1/m)` (eq. 1–3). Example: n = 144 blocks (about 30 min), target TWAP +35%: m = 1 needs q ≈ 5.86×10^18 × p; m = 10 needs q ≈ 75.30 × p; 20 blocks needs about 8.5×; 72 blocks needs about 2× — [Bentley, "Manipulating Uniswap v3 TWAP Oracles", cost-of-attack.tex, euler-xyz (now euler-legacy-xyz) repo, dated in text 12/11/21; repo archived 21 Apr 2026](https://github.com/euler-legacy-xyz/uni-v3-twap-manipulation/blob/master/cost-of-attack.tex)
- **Cost per manipulated block on a constant-product pool (Bentley).** To move the price up from p to q you swap in `Δx_USDC = sqrt(x_DAI · x_USDC · q) − x_USDC`; to move it down, `Δx_DAI = sqrt(x_DAI · x_USDC / q) − x_DAI`. The "upper-limit slippage cost, per manipulated block" is `c = Δx_USDC − Δx_DAI · p`, and "the upper limit on the overall cost of an attack is m · c". It is an upper bound "because sophisticated attackers may be able to recoup some of the slippage costs by arbitraging their own transaction". Key assumption: the "cost is proportional to the value of the arbitrage opportunity created by the manipulation each block", with some liquidity across the whole price range. Under that assumption the cost "can be estimated with a high degree of precision" — [Bentley, cost-of-attack.tex](https://github.com/euler-legacy-xyz/uni-v3-twap-manipulation/blob/master/cost-of-attack.tex)
- **Bentley's worked example.** A 50k/50k DAI-USDC pool, m = 10 blocks: Δx_USDC ≈ 383,884 per block, c ≈ 339,645 per block, total C ≈ 3,396,454 USDC. With the real Uni v3 DAI-USDC tail liquidity (as of 12/11/21), reaching $75 would need 3,050,000,000 USDC in for 40,746,500 DAI out — [Bentley](https://github.com/euler-legacy-xyz/uni-v3-twap-manipulation/blob/master/cost-of-attack.tex)
- **Flashbots/bundles in Bentley's view.** Because the TWAP updates on the first transaction of block i with the last price of block i−1, "all spot price manipulation attacks will be publicly exposed for at least one block". Searchers would therefore bid "the bundle cost of each block to a level that approaches the slippage cost, c" — [Bentley](https://github.com/euler-legacy-xyz/uni-v3-twap-manipulation/blob/master/cost-of-attack.tex)
- **Uniswap Labs tick formula, Equation 1 (PoS, consecutive blocks).** `τ = (150 · ln(1+δ)/ln(1.0001)) / k + TWAP_{0,150−k}`, where k is the number of blocks the manipulator controls for oracle updates, 150 is the number of blocks in a 30-minute window, and δ = 0.2 for a 20% move. Also `price = 1.0001^τ` and `TWAP_{t0,t1} = Σ τ_i / (t1 − t0)`. A 20% move needs 273,497 ticks for k = 1 and 27,350 for k = 10 — [Adams, Wan, Zinsmeister, "Uniswap v3 TWAP Oracles in Proof of Stake", Uniswap Labs blog, 27 Oct 2022 (date as shown on page)](https://blog.uniswap.org/uniswap-v3-oracles)
- **Uniswap Labs cost assumption.** "In PoS, validators control transaction sequencing". A validator with consecutive blocks can move the price "without risk of being arbitraged against", and "the only cost to the manipulator would be 2 times the pool fee". Numbers for USDC/WETH 5 bp: about $710B for a 2-block attack versus $978M for 3 blocks. Adding about $1.24M of wide-range liquidity (the summary says "$1m") raises the 2-block cost by about $360B. A 1%-stake validator gets three consecutive blocks about 0.19 times per month, a 10%-stake validator about 181 times. The authors call their findings "a lower-bound for the likelihood of oracle manipulations" — [Uniswap Labs blog, 2022](https://blog.uniswap.org/uniswap-v3-oracles)
- **Single-block and MMEV attacks.** Mackinga, Nadahalli and Wattenhofer challenge the assumption that a multi-block TWAP attack "scales linearly with the length of the TWAP". They describe "a single-block attack that works under the same setting as the multi-block attack but costs less to execute", and an MMEV attack with "a miner/proposer who can mine/propose two blocks in a row" that "makes oracle manipulation orders of magnitude cheaper than previously known attacks" — [Mackinga, Nadahalli, Wattenhofer, IACR ePrint 2022/445, received 12 Apr 2022, ICBC 2022](https://eprint.iacr.org/2022/445)
- **Euler's oracle risk grading (2022).** An off-chain simulator binary-searches the trade size needed to reach the target price using the Uniswap v3 Quoter. It computes "the cost of moving the TWAP by 20.89% (minimum required to break even on highest-quality assets) up and down over 1 and 2 blocks" and grades the market by the lowest of the four costs. Examples: UNI/WETH minimum about $470M; IDLE/WETH has $52k TVL but a minimum cost of about $115M because its liquidity is fully spread. "Flashloan attacks are not feasible" against a TWAP — [Euler Medium, "Euler Protocol's Oracle Risk Grading System", 2 Jan 2022 (via search snippet; page returned 403)](https://medium.com/eulerfinance/eulers-oracle-risk-grading-system-93f47d68205c); [Euler forum UNI oracle report](https://forum.euler.finance/t/uni-oracle-report/71)
- **Chaos Labs (2022) is qualitative only.** Attack difficulty depends on "funds and time". "Flash Loans cannot be extended over a single block". After each block "arbitrage bots compete to close the gap". The post gives no cost equations and points readers to Bentley's paper — [Goldberg, Chaos Labs, "Uniswap v3 TWAP Oracle Tooling and Deep Dive Pt. 1", 21 Mar 2022](https://chaoslabs.xyz/posts/chaos-labs-uniswap-v3-twap-deep-dive-pt-1)

### Inferences
- **General formula for any arithmetic-mean-of-log-price TWAP** (rearranged from Bentley eq. 3 and Uniswap Eq. 1). With window weight W (blocks or seconds) and manipulated weight w: `ln(q/p) = (W/w) · ln(1+x)`. The required spot deviation in log space is linear in W/w and the target is exponential in that. This is why 1 to 2 extra controlled blocks change the cost by 100–1000×.
- **Bounds for each manipulated sample:** lower bound ≈ 2 × fee × swap notional (plus tips), when no one can arbitrage between the push and the sample; upper bound ≈ Bentley's c, the full round-trip slippage handed to arbitrageurs. Total cost is between m × (2·fee·notional) and m × c.
- On concentrated-liquidity pools the closed-form x·y=k slippage is wrong. Use a quote or simulation over the real tick or bin map, as Euler did with the Quoter. Bentley shows that thin tail liquidity can cut or raise the cost by orders of magnitude.

### Gaps
- I could not get the full Mackinga et al. PDF (ePrint returned 403/HTML both by WebFetch and curl). Their exact single-block and MMEV cost equations and numbers are therefore missing. Only the abstract claims are cited.
- Euler's current methodology page (docs-v1) now redirects to docs.euler.finance, and the Medium post returned 403. The grade tiers and USD thresholds are UNVERIFIED.
- The ChainSecurity post "Oracle manipulation after the Merge" (Aug 2022) returned 404.

## Q2. Solana specifics: leader schedule, Jito bundles, whether a non-validator can keep arbitrageurs out, prior multi-slot analyses, and the effect of 400 ms slots

### Takeaway
On Solana an attacker can buy ordering inside one slot (a Jito bundle: at most 5 transactions, atomic, cannot cross a slot boundary). A non-validator cannot buy ordering across slots. Only the leader controls inclusion, for a 4-slot window (about 1.6 s at 400 ms; about 0.8 s if 200 ms slots ship). The one documented multi-slot workaround by a non-validator is spamming the target pool account (Solend/USDH, 2022). Sampled oracles (written at most every 15–30 s) let a 1-slot exposure carry many seconds of TWAP weight.

### Cited Findings
- "leaders are assigned four consecutive slots". "Block producers maintain a monopoly over transaction inclusion within their assigned slots". "If a leader controls consecutive slot windows" it could sandwich across the slot boundary. "Jito suspended its public mempool in March 2024". About 90.4M successful arbitrage transactions over the past year — [Helius, "Solana MEV Report" (undated; latest data window ends 5 Jan 2025)](https://www.helius.dev/blog/solana-mev-report)
- The leader schedule is stake-weighted from a seed. "the leader schedule for an epoch is calculated from the ledger state at the start of the previous epoch", so it is known about one epoch ahead — [Anza docs, Leader Rotation (accessed 2026-12-02)](https://docs.anza.xyz/consensus/leader-rotation)
- Jito bundles: "Bundles are groups of transactions (max 5)". "guaranteed to execute in the order they are listed". "Bundles execute within the same slot (e.g. a bundle cannot cross slot boundaries)". "If any transaction in a bundle fails, none of the transactions in the bundle will be committed". "minimum tip of 1000 lamports" — [Jito docs, Low Latency Transaction Send (accessed 2026-12-02)](https://docs.jito.wtf/lowlatencytxnsend/)
- SIMD-0525: cutting slot time from 400 ms to 200 ms "halves the four-slot window from 1.6 s to 800 ms"; the effect on sandwich profitability is "ambiguous" — [Solana Foundation, "Lowering slot time…", 19 Aug 2026 (search snippet only; page returned 429)](https://solana.com/news/lowering-slot-time-and-validators-economic). Activation status: UNVERIFIED.
- Empirical: 96% of protected-order-flow sandwich attacks span blocks (only 4% same-block). The share in slots led by over-represented validators fell to 2% in the final era — [arXiv 2609.28115, "No Place to Hide…" (search snippet)](https://arxiv.org/pdf/2609.28115)
- **Solend/USDH (2 Nov 2022), the documented Solana multi-slot case by a non-validator.** The USDH price feed (Switchboard) drew only from one Saber pool. A first attempt around 28 Oct with 200k USDC "failed due to rapid arbitration". On the second attempt the attacker spent about 100k USDC to push USDH on Saber, "flooded the Saber account with transactions", which "blocked arbitrage in the same slot", then arbitraged himself in the next slot. The oracle picked up the high price and about $1.26M of bad debt followed. Anatoly Yakovenko blamed reliance on "a single low liquidity pool" — [The Block, 2 Nov 2022](https://www.theblock.co/post/182055/solend-exploited-attack); [Ackee blog, "2022 Solana hacks explained: Solend" (summary via search; page returned 404 when fetched)](https://ackee.xyz/blog/2022-solana-hacks-explained-solend/). These are secondary sources; Solend's own post-mortem was not retrieved.
- **Mango Markets (11 Oct 2022), median-of-venues case.** The attacker pushed MNGO up "several-fold within minutes" on FTX and Ascendex (about $3M to pump, after about $10M of self-trading in MNGO-PERP), then borrowed about $112–116M. Mango said its oracles (Switchboard, Pyth) "reported prices correctly" — [Cointelegraph](https://cointelegraph.com/features/how-low-liquidity-led-to-mango-markets-losing-over-116-million); [Blockworks](https://blockworks.co/mango-markets-mangled-by-oracle-manipulation-for-112m); [The Block, 11 Oct 2022](https://www.theblock.co/post/176445/hacker-steals-over-100-million-from-mango-markets)

### Inferences
- **Non-validator, single slot.** A Jito bundle [push swap → oracle refresh or read → revert swap] executes atomically with no arbitrage exposure. It defeats any oracle that samples on-chain pool state when a transaction triggers it, unless the oracle's own guards block it. The cost of this attack is fees plus tip (lower bound). Whether any specific live oracle is exposed is UNVERIFIED and untested. Protocol-specific analysis is kept outside this public repo until it is tested and, if needed, disclosed privately.
- **Non-validator, multi-slot.** Arbitrageurs can reach the pool in every slot, so holding cost approaches Bentley's c per sample (upper bound). The exception is write-lock or CU spam on the pool account, as in Solend/USDH. The per-account compute-unit limit that makes such spam work is UNVERIFIED here.
- **Leader.** A leader can hold the price for up to 4 slots at a cost of about 2×fee (the Uniswap PoS logic transferred to Solana). The schedule is known an epoch ahead, so the window can be planned. At 400 ms that is 1.6 s, small against a 5–30 min TWAP. It matters a lot for sampled oracles, below.
- **Slot time and TWAP sampling.** A continuously integrated TWAP over W seconds has W/0.4 slots (W/0.2 at 200 ms). The fraction that one 4-slot leader window controls is 1.6/W (0.3% of a 10-min window), much smaller than one 12 s Ethereum block's share. Solana oracles, however, sample far more coarsely than per slot (Raydium 15 s, Scope 30 s, Drift 1 s granularity). What matters is "number of samples held", not "number of slots held".

### Gaps
- I found no published analysis of multi-slot (leader-window) TWAP manipulation on Solana, and no study measuring how many slots a non-validator can block arbitrage by write-lock spam.
- The exact share of stake running Jito-Solana was not retrieved.

## Q3. Which oracle designs do Solana markets on long-tail tokens use, and what exactly do they average?

### Takeaway
Most Solana designs that touch DEX pools read the **spot** pool price at a sampling instant: Scope (pool sqrt_price or active bin) and Switchboard (`LpExchangeRateTask`, swap-quote tasks). Some then smooth with an EMA (Scope 1h/8h/24h/7d, Switchboard `EwmaTask`/`TwapTask`, Percolator's EWMA mark, Drift's 5-min oracle TWAP as a guard). Raydium CLMM's own observation TWAP writes at most every 15 s and weights the tick that was in place at write time by the whole elapsed interval. In current Percolator source I found no pinned Raydium CLMM pool reader.

### Cited Findings
- **Percolator (percolator-prog, commit 121d73ae43, 2026-11-24).**
  - Oracle modes are external-oracle (Pyth receiver, Switchboard On-Demand mainnet/devnet, Chainlink store program IDs are hard-coded), AuthMark (authority-pushed, no smoothing) and EwmaMark ("smoothed authority-mark path for markets that use an internal mark/index rather than an external oracle"; **ConfigureEwmaMark** tag 35, **PushEwmaMark** tag 36, "signed by the configured mark authority").
  - A hybrid mode falls back to a "fee-weighted EWMA mark" of trades after the external feed goes soft-stale. Per-slot parameters include `max_price_move_bps_per_slot` and `mark_ewma_halflife_slots`. The README cites "the whole 24 bps per-slot cap of a production market (#462)" — [percolator-prog README](https://github.com/aeyakovenko/percolator-prog/blob/HEAD/README.md)
  - In source, `DEFAULT_MARK_EWMA_HALFLIFE_SLOTS: u64 = 600`. The update is `ewma_update`: `alpha_bps = (10_000 * dt) / (dt + halflife_slots)`, then `new = old + (price − old) * alpha_bps / 10_000` (signed). If `fee_paid < mark_min_fee`, alpha is scaled by `fee_paid / mark_min_fee`; with no fee and `mark_min_fee > 0` the mark does not move. `dt = 0` returns old.
  - The price clamp is `clamp_toward_engine_dt`: `max_delta = p_last * cap_bps * dt_slots / 10_000`, target clamped to `p_last ± max_delta`.
  - In stale-hybrid fallback the trade fee is `current_fee_bps >= trade_fee_base_bps + max(bps(actual EWMA mark movement), max_price_move_bps_per_slot)` — [percolator-prog src/v16_program.rs, lines ~102, 5935–5952, 6246–6286](https://github.com/aeyakovenko/percolator-prog/blob/HEAD/src/v16_program.rs); [README, AuthMark and EwmaMark modes](https://github.com/aeyakovenko/percolator-prog/blob/HEAD/README.md)
  - The core `percolator` repo is the risk engine only, an "Educational research project… Not production ready. Not audited". It "does not define a deployed Solana program, account registry, oracle adapter, or custody layer" — [percolator README](https://github.com/aeyakovenko/percolator)
  - A grep of percolator-prog and percolator-cli for `raydium|clmm|whirlpool` returned no hits (my search, 2026-12-02). The claim that "Percolator reads one pinned Raydium CLMM pool with an EWMA" is **UNVERIFIED and not supported by current source**. It may describe an off-chain mark-authority keeper or a third-party deployment.
- **Raydium CLMM observation (commit 6d7a0f82d2, 2026-10-27).**
  - Constants: `OBSERVATION_NUM = 100`, `OBSERVATION_UPDATE_DURATION_DEFAULT: u32 = 15`. Each observation stores `block_timestamp` (u32 seconds) and `tick_cumulative`.
  - `update(block_timestamp, tick)` returns early `if delta_time < OBSERVATION_UPDATE_DURATION_DEFAULT`. Otherwise `tick_cumulative += tick * delta_time` — [raydium-clmm states/oracle.rs](https://github.com/raydium-io/raydium-clmm/blob/HEAD/programs/amm/src/states/oracle.rs)
  - In swap: `if state.tick != pool_state.tick_current { // Update observation with previous tick before updating current tick  observation_state.update(block_timestamp, pool_state.tick_current); }` — [raydium-clmm instructions/swap.rs ~line 799–801](https://github.com/raydium-io/raydium-clmm/blob/HEAD/programs/amm/src/instructions/swap.rs)
- **Orca Whirlpool "oracle" account.** It is an adaptive-fee volatility accumulator (`filter_period`, `decay_period`, `reduction_factor`, `max_volatility_accumulator`, `VOLATILITY_ACCUMULATOR_SCALE_FACTOR = 10_000`), not a price TWAP — [orca-so/whirlpools programs/whirlpool/src/state/oracle.rs (HEAD 2026-12-02)](https://github.com/orca-so/whirlpools/blob/HEAD/programs/whirlpool/src/state/oracle.rs)
- **Meteora DLMM oracle.** "The oracle account combines a metadata section with a ring buffer of observation samples". It is a PDA seeded by "oracle" and the pool key, with a default of 100 samples per the constants table — [Meteora docs, DLMM program accounts](https://docs.meteora.ag/developer-guides/dlmm/program/accounts). Per-sample running totals (bin ID, volatility accumulator, bins crossed) and the `oracleSampleLifeTime` rollover come only from a third-party page — [seiperps gitbook](https://seiperps.gitbook.io/seiperps/concepts/oracle) — UNVERIFIED. The two sources conflict on the default sample count (100 vs 2).
- **Kamino Scope (commit a09283d8dd, 2026-11-05).**
  - DEX adapters read **spot**: `raydium_ammv3.rs` and `orca_whirlpool.rs` use `sqrt_price_to_price(pool.sqrt_price…)`, and `meteora_dlmm.rs` uses `get_x64_price_from_id(active_id, bin_step)` — [scope oracles/](https://github.com/Kamino-Finance/scope/tree/HEAD/programs/scope/src/oracles)
  - TWAPs are EMAs over 1h/8h/24h/7d. `alpha = 2 / (1 + N')` with `N' = T / Δt`; alpha is capped at 1 if `Δt ≥ T`. Samples less than 30 s apart are rejected (`TwapSampleTooFrequent`).
  - Minimum samples per period: 10 (1h), 24 (8h), 48 (24h), 60 (7d). Sub-periods: 3×20 min (1h), 8×1h, 24×1h, 21×8h, with at least 1 sample in the first and last sub-period — [scope oracles/twap.rs lines 13–25, 90–118](https://github.com/Kamino-Finance/scope/blob/HEAD/programs/scope/src/oracles/twap.rs)
  - Price refresh is permissionless. A per-token `ref_price` tolerance check exists — [scope handler_refresh_prices.rs](https://github.com/Kamino-Finance/scope/blob/HEAD/programs/scope/src/handlers/handler_refresh_prices.rs)
- **Switchboard On-Demand job primitives** (from `@switchboard-xyz/common` 5.8.5 protobuf typings, npm, 2026-12-02):
  - `LpExchangeRateTask`: "Fetch the current swap price for a given liquidity pool" (Raydium, Orca/whirlpool, Saber, Mercurial, DefiTuna addresses).
  - `MedianTask`: "Returns the median (middle) of all the results returned by the provided subtasks and subjobs", with `minSuccessfulRequired` and `maxRangePercent`, "The maximum range between the minimum and maximum values before a successful median can be yielded".
  - `TwapTask` ("iterate over an aggregators history buffer and calculate the time weighted average", `period`, `minSamples`, `weightByPropagationTime`) and `EwmaTask` (`period`, `lambda` in (0, 1]).
  - Also `JupiterSwapTask`, `MeteoraSwapTask`, `PumpAmmTask` — [npm @switchboard-xyz/common](https://www.npmjs.com/package/@switchboard-xyz/common)
  - Consumers set staleness at read time (`max_age`/`max_stale_slots`) and minimum samples. The Rust crate advises to "Use minimum sample counts for critical operations" — [docs.rs switchboard-on-demand](https://docs.rs/switchboard-on-demand/latest/switchboard_on_demand/)
  - Surge streams prices over WebSocket with sub-100 ms latency — [Blockworks](https://blockworks.co/news/fastest-oracle-on-solana-launches)
  - The official docs host (docs.switchboard.xyz) did not resolve during this research.
- **Pyth.** It publishes price ± confidence; integrators should "Pause new activity that depends on the asset's price when confidence / price exceeds a threshold" (no number given). The EMA "lessens the influence of prices with wide confidence intervals". Freshness must be enforced by the integrator — [Pyth docs, best practices (accessed 2026-12-02)](https://docs.pyth.network/price-feeds/best-practices). Pyth lists only assets that publishers quote, so it does not cover a fresh long-tail token (inference; no source lists coverage criteria here).
- **Drift protocol-v2 (HEAD downloaded 2026-12-02; docs.drift.trade now redirects to docs.velocity.exchange).**
  - Defaults: `slots_before_stale_for_amm: 10`, `slots_before_stale_for_margin: 120`, `confidence_interval_max_size: 20_000` ("2% of price"), `too_volatile_ratio: 5` ("5x or 80% down"), `mark_oracle_percent_divergence = PERCENTAGE_PRECISION/10` (10%), `oracle_twap_5min_percent_divergence = PERCENTAGE_PRECISION/2` (50%, also a floor).
  - The oracle TWAP is `calculate_weighted_average(price, last_twap, since_last, max(0, period − since_last))`, i.e. `new = (P·Δt + old·max(0, T−Δt)) / (Δt + max(0, T−Δt))` with T = 300 s (5-min) or the funding period. There is also an `OracleSource::Prelaunch` type — [drift state/state.rs](https://github.com/drift-labs/protocol-v2/blob/HEAD/programs/drift/src/state/state.rs); [drift math/amm.rs `calculate_new_oracle_price_twap`](https://github.com/drift-labs/protocol-v2/blob/HEAD/programs/drift/src/math/amm.rs); [drift math/stats.rs](https://github.com/drift-labs/protocol-v2/blob/HEAD/programs/drift/src/math/stats.rs)
- **Jupiter Perps.** It uses a "Dove Oracle" co-designed with Chaos Labs, with Pyth as sanity check and fallback — [Jupiter docs (search snippet)](https://docs.jup.ag/user-docs/trade/perps/technical-reference)

### Inferences
- **Raydium CLMM is a sampled TWAP with an amplifier.** A tick change that happens between writes is not integrated. The tick in place when the next tick-changing swap lands (at or after +15 s) is weighted by the whole `delta_time` since the last write. The restoring arbitrage swap itself writes the manipulated tick, because the update uses the pre-swap tick.
  - So an attacker who pushes before the 15 s mark and keeps the price through the slot whose timestamp crosses it gets ≥15 s of weight (more if the pool was idle) for about one slot of exposure.
  - Rough amplification versus a continuously integrated TWAP: 15 s / 0.4 s ≈ 37 samples' worth at 400 ms, about 75 at 200 ms, and unbounded for idle long-tail pools.
  - Example, 30-min window with 10% target: one 15 s sample has weight 1/120, so spot must reach exp(120·ln 1.1) ≈ 92,800×, which is infeasible. If the pool was idle 300 s before the push, weight is 1/6 and spot must reach exp(6·ln 1.1) ≈ 1.77× (+77%).
  - Mitigation for consumers: require a minimum number of observations in the window and a cap on per-observation delta.
  - This is not verified by any published analysis, and I did not find which lenders read Raydium observations.
- **Weight of k held updates under an EWMA.** Generic: per-update weight α, attacker holds k consecutive updates at spot price y·p, starting at equilibrium, so `mark_k = p + (y·p − p)·(1 − (1−α)^k)`. To move the mark by x, spot must deviate by `x / (1 − (1−α)^k)`. This is a linear-price EWMA, not log.
  - **Percolator, one update per slot:** α = 1/(1+600), so k = 4 gives weight ≈ 0.0066 (10% mark move needs about +1,500% spot). k = 150 (60 s) gives ≈ 0.22 (+45% spot).
  - **Percolator half-life semantics:** α = dt/(dt+H) is not a true half-life. One update after H slots gives weight 0.5, but H per-slot updates give 1−(H/(H+1))^H ≈ 0.63, so frequent pushes favor the pusher.
  - **Percolator clamp:** a 24 bps/slot clamp adds a time floor of `k ≥ ln(1+x)/ln(1.0024)`, about 40 slots (16 s) for 10%.
  - **Percolator fee:** the EwmaMark input is authority-pushed or trade prints in Percolator itself, and the mark-movement fee charges ≥ the bps the mark moves. A DEX-pool manipulation reaches Percolator only through whatever keeper feeds the mark authority (UNVERIFIED).
  - **Scope 1h EMA at the 30 s minimum spacing:** α = 2/121 ≈ 0.0165, so one sample moves the EMA by 1.65% of the spot deviation. 10 samples (5 min) gives weight ≈ 0.15, so a 10% EMA move needs about +65% spot held at 10 sample instants. Because refresh is permissionless and samples are ≥30 s apart, the attacker needs the spot manipulated only at sample instants, not continuously. Honest keepers also sample, so the share of attacker samples is uncertain.
  - **Drift 5-min oracle TWAP:** α ≈ Δt/300 per second. It is a guard: a 50% oracle-vs-TWAP divergence limit and a 10% mark/oracle limit. The margin price is the external oracle (Pyth/Switchboard), so the relevant attack is on that oracle's sources.
- **Median-of-sources (Switchboard `MedianTask`).** The attacker must move a majority (⌈(n+1)/2⌉) of the sources. If `maxRangePercent` is set, moving only a majority beyond that range makes the job fail (a stale or DoS outcome) instead of returning a manipulated price, so a full manipulation needs all sources moved within the range. On a long-tail token the "sources" are often several pools or routes on the same thin liquidity (e.g. Jupiter quote plus the pool itself), so they are not independent. In that case cost ≈ cost of moving the single deepest venue (Mango shows CEX venues can be pushed as well).

### Gaps
- I found no source documenting PerpCore or "Perks" oracles. Searches returned nothing for PerpCore; OpenPerps advertises perps on "any token with a DEX pool" but documents no oracle.
- Meteora DLMM's exact observation layout and sample lifetime (IDL) were not verified.
- Pyth's EMA window and confidence-weighting formula were not retrieved (the docs page points to "Understanding Price Data").
- Switchboard's on-chain aggregation across oracle operators (median of operator submissions, minimum responses) was not confirmed from official docs.

## Q4. Empirical evidence of how fast arbitrage closes a price gap on Solana DEX pools

### Takeaway
Arbitrage on Solana is dense and fast: about 90M arbitrage transactions a year, and a $200k push on a thin Saber pool was reverted quickly enough that the attack failed. I found no peer-reviewed measurement of gap-closure time in slots. The working assumption must be "closed within the next slot or two unless blocked", backed by anecdote and Ethereum analogs.

### Cited Findings
- Jito's detector counted 90,445,905 successful arbitrage transactions over one year, with $142.8M total profit, an average of $1.58, and a largest of $3.7M. "Atomic arbitrage is the dominant form of MEV on Solana" — [Helius Solana MEV Report (data to 5 Jan 2025)](https://www.helius.dev/blog/solana-mev-report)
- The Solend attacker's first attempt (about 200k USDC into the Saber USDH pool, about 28 Oct 2022) "failed due to rapid arbitration". The second attempt only worked after he blocked arbitrage in the slot by spamming the pool account — [The Block, 2 Nov 2022](https://www.theblock.co/post/182055/solend-exploited-attack); [Ackee summary](https://ackee.xyz/blog/2022-solana-hacks-explained-solend/)
- Ethereum analog: 1-second sub-slots (Jul–Sep 2025 Uniswap v3 data) raise CEX-DEX arbitrage transaction count by 535% and volume by 203%. Faster blocks mean more, smaller, faster arbitrage — [arXiv 2601.00738](https://arxiv.org/html/2601.00738v1)
- Ethereum CEX-DEX: 19 searchers extracted $233.8M over 7,203,560 arbitrages — [Wu et al., AFT 2025](https://drops.dagstuhl.de/storage/00lipics/lipics-vol354-aft2025/html/LIPIcs.AFT.2025.26/LIPIcs.AFT.2025.26.html)

### Inferences
- For a hackathon model, assume a deliberate push on a Solana pool is fully arbitraged back to the fee band in the next slot (Bentley's per-sample upper bound, cost c each sample), unless the attacker controls ordering (leader window, bundle within a slot) or blocks access (account spam).
- For long-tail tokens with no CEX listing, the "true" price arbitrageurs restore is set by other on-chain pools of the same token. If all pools are thin, or the attacker moves them all, the restoring force is weaker and the attacker's cost falls below c. This is a reason to treat c as an upper bound.

### Gaps
- There is no Solana-specific dataset of time-to-close (in slots) after a large one-sided swap on Raydium, Orca or Meteora pools.
- The 2023 Jito/Ellipsis claim that atomic-arbitrage tips are "20% to 50% of MEV available" came via a search summary without a confirmed URL, so it is omitted as a cited fact.

## Q5. Bottom line: how accurate can a model be, and how should the tool present uncertainty? (Recommended practical approach)

### Takeaway
The **one-shot spot push** can be costed almost exactly from the on-chain liquidity map (within fees and rounding). The **time-averaged** cost cannot be a point estimate. Between "attacker controls ordering" (≈2×fee per held sample) and "arbitrage reverts every sample" (≈ full slippage c per sample) the sources show swings of 100× to 1000× from one extra controlled block. Present a **range per scenario and per oracle type**, headline the **lower bound** (as Euler does: minimum over scenarios), and state the assumptions next to each number.

### Cited Findings
- Bentley: cost "can be estimated with a high degree of precision" only under the assumption that cost equals the arbitrage opportunity each block, and c is explicitly an upper limit — [Bentley](https://github.com/euler-legacy-xyz/uni-v3-twap-manipulation/blob/master/cost-of-attack.tex)
- Uniswap Labs: 2-block ≈ $710B versus 3-block ≈ $978M on the same pool. $1.24M of wide-range liquidity shifts the 2-block cost by about $360B. With consecutive-block control "the only cost … would be 2 times the pool fee" — [Uniswap Labs blog](https://blog.uniswap.org/uniswap-v3-oracles)
- Euler grades on the **minimum** of up/down × 1/2-block costs, i.e. a conservative lower bound — [Euler Medium (search snippet)](https://medium.com/eulerfinance/eulers-oracle-risk-grading-system-93f47d68205c)
- Mackinga et al.: MMEV makes manipulation "orders of magnitude cheaper" — [ePrint 2022/445](https://eprint.iacr.org/2022/445)

### Inferences
**Recommended model (hackathon grade), with stated assumptions:**

1. **Inputs, all read on-chain:** the pinned pool's liquidity map (CLMM ticks, DLMM bins, or CPMM reserves), fee rate, the oracle type and parameters (window W, sample spacing s, EWMA α or half-life, clamp bps/slot, median sources and `maxRangePercent`), the target move x (e.g. LTV break-even, as Euler's 20.89%), slot time (0.4 s; 0.2 s if SIMD-0525 activates), and the leader window L = 4 slots.

2. **Spot move needed for each oracle type** (y = multiplicative spot deviation, k = samples the attacker holds):
   - **TWAP of log price (Uniswap-style, Raydium observations):** `ln y = (W / w) · ln(1+x)`, where w is the seconds of weight the attacker gets. For Raydium, w ≥ 15 s per captured observation, or the idle interval.
   - **EWMA (Percolator, Scope, Switchboard EwmaTask, Drift TWAP):** `y − 1 = x / (1 − (1−α)^k)`, with α per update:
     - Percolator: dt/(dt+H).
     - Scope: 2/(1+T/Δt), Δt ≥ 30 s.
     - Drift: Δt/T.
   - **Rate clamp (Percolator):** additionally `k ≥ ln(1+x) / ln(1 + cap_bps/10⁴)` slots.
   - **Spot-sampled (Scope spot entry, Switchboard LpExchangeRateTask):** k = 1 sample, y = 1+x.
   - **Median of n sources:** move ⌈(n+1)/2⌉ cheapest sources by y, or all n if `maxRangePercent` < x.

3. **Cost of one held sample**, from the liquidity map by simulation (exact for the push):
   - push cost `S(y)` = round-trip loss of pushing to y and selling back at the honest price, i.e. Bentley's `c = Δin − Δout·p` generalized to the CLMM/DLMM map.
   - fee-only cost `F(y)` = 2 × fee × push notional (+ Jito tip).

4. **Scenarios and bounds** (show all three, headline the minimum):
   - **A. Atomic within one slot** (Jito bundle; non-validator). Valid only for oracles that sample on-chain spot on demand. Cost ≈ F(y), plus whatever the protocol's same-slot guards demand. Mark as "not applicable" for oracles whose sampling the attacker cannot place in the bundle (off-chain Switchboard operators, observation writes needing a timestamp crossing).
   - **B. Leader window** (attacker is or colludes with the leader; up to L = 4 consecutive slots, chosen an epoch ahead). Cost ≈ Σ F(y) over the samples inside the window. Valid when the needed samples fit in 1.6 s (0.8 s at 200 ms), which practically means sampled oracles (Raydium observation write, one Scope sample, one Switchboard read).
   - **C. Open market, competitive arbitrage** (no ordering control). Cost ≈ k × S(y), the upper bound, plus capital-at-risk for k × s seconds. Optionally reduce by an "account-spam blocks arbitrage" variant (Solend), flagged as an exploit pattern rather than a cost estimate.
   - **Lower bound shown to users = min(A, B, C over applicable scenarios, up/down).** Upper bound = C.

5. **Error bars to state explicitly:**
   - The push cost S(y) is accurate to roughly ±10–30%. This covers tail liquidity changing between snapshot and attack, LPs adding or pulling liquidity, and self back-running recapture (Bentley). This figure is an inference; no source quantifies it.
   - The scenario spread (A vs C) is typically 1–3+ orders of magnitude (Uniswap $710B vs $978M; ≈2×fee vs full slippage).
   - Present as "≥ $X (if attacker controls ordering) … up to $Y (if arbitrage is perfect)" with a log-scale bar. Do not present a single "cost to manipulate".
   - Recompute on every liquidity change. Show the oracle type and sampling parameters (s, α, clamp) because they move the answer more than pool depth does (e.g. the Raydium idle-interval effect).

6. **Assumptions to print with every number:**
   - No other source of profit or loss for the attacker (Bentley notes the attacker may not even capture the proceeds).
   - Arbitrageurs restore the price within one slot in scenario C.
   - Leader-window collusion priced at fees only (scenario B).
   - Oracle parameters read from source at a stated commit.
   - Points/testnet only: no real-funds claim.

### Gaps
- No source empirically validates any time-averaged cost model against a real attack's realized cost on Solana. Solend (about 100k USDC spent for $1.26M) and Mango (about $3M pump for about $112–116M) are the only data points, and both were effectively spot or median-of-venues with no averaging.
- The ±10–30% push-cost accuracy is my judgement, not a sourced figure.
