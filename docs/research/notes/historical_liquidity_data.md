# Historical DEX pool reserve and liquidity-depth data for Solana (for backtesting a cost-to-manipulate meter)

All pages accessed 2 Dec 2026. Most documentation pages show no publication or last-updated date; where none is shown this is stated as "no date shown". Anything not confirmed from a primary page is marked UNVERIFIED.

## 1. CoinGecko API on-chain (GeckoTerminal) endpoints: is there any historical reserve/liquidity, and what does the Analyst plan give?

### Takeaway
CoinGecko has 38 `/onchain/` endpoints, and none of them returns a reserve or liquidity time series. `reserve_in_usd` and `include_composition` are current snapshots only. The closest historical items are Pool OHLCV (price and volume only, from Sept 2021 on Analyst+) and a new Liquidity Events endpoint (add/remove events only). On Solana, Liquidity Events covers only PumpSwap and Meteora DAMM v2, and only from May 2026. CoinGecko cannot supply depth at a past date for the proof page.

### Cited Findings
- The endpoint overview lists 38 `/onchain/` endpoints. 20 work on all paid plans, 16 need Analyst+ and 2 are Enterprise-only. Groups:
  - Price: `simple/networks/{network}/token_price/{addresses}`
  - Search/ID: `search/pools`, `networks`, `networks/{network}/dexes`
  - Pools: `networks/{network}/pools/{address}`, `pools/multi/{addresses}`, `pools/{pool_address}/info`, `networks/{network}/pools`, `dexes/{dex}/pools`, `tokens/{token_address}/pools`, `pools/megafilter` (Analyst+)
  - New/trending: `new_pools`, `trending_pools`, `pools/trending_search` (Analyst+)
  - Tokens: `tokens/{address}`, `tokens/multi/{addresses}`, `tokens/{address}/info`, `tokens/info_recently_updated`
  - Charts: `pools/{pool_address}/ohlcv/{timeframe}` (all paid) and `tokens/{token_address}/ohlcv/{timeframe}` (Analyst+)
  - Trades and liquidity: `pools/{pool}/trades`, `pools/{pool}/trades/range` (Analyst+), `pools/{pool}/liquidity_events` (Analyst+), `tokens/{token}/trades`, `tokens/{token}/trades/range`, `tokens/{token}/top_traders` (all Analyst+)
  - Wallets: `wallets/{address}/balances`, `networks/{network}/wallets/{address}/transfers`, `.../trades`, `wallets/{address}/pnl` (Analyst+)
  - Holders: `tokens/{address}/top_holders`, `tokens/{token_address}/holders_chart` (Analyst+)
  - Categories: `categories`, `categories/{id}/pools` (Analyst+)
  
  The overview never mentions `reserve_in_usd` or a liquidity time series. No date shown. — [CoinGecko endpoint overview](https://docs.coingecko.com/reference/endpoint-overview)
- The specific-pool endpoint returns `reserve_in_usd` ("Total reserve in USD") with no timestamp. `include_composition` adds `base_token_balance`, `base_token_liquidity_usd`, `quote_token_balance` and `quote_token_liquidity_usd`. `locked_liquidity_percentage` "is updated daily". No date shown. — [CoinGecko Pool by address](https://docs.coingecko.com/reference/pool-address)
- The changelog lists no historical reserve or liquidity series:
  - 12 Sep 2025: `include_composition`, a point-in-time snapshot.
  - 30 Sep 2026: the OnchainSimpleTokenPrice WebSocket gains `reserve`/`total_reserve`, live values only ("Liquidity reserve in USD of the token's most liquid pool").
  - 16 Oct 2026: Liquidity Events by Pool Address (Analyst+).
  - 7 Sep 2026: Trades within Time Range (pool and token), window up to 30 days.
  - 8 Sep 2026: trades get cursor pagination and a `trading_period` lookback of 1d/7d/30d.
  - 5 Aug 2025: second-level OHLCV timeframe (1s/15s/30s, Analyst+).
  - 1 Dec 2026: Solana wallet endpoints.
  
  — [CoinGecko changelog](https://docs.coingecko.com/changelog)
- Pool OHLCV:
  - Timeframes are day (aggregate 1), hour (1/4/12), minute (1/5/15) and second (1/15/30).
  - `limit` is at most 1000 candles per call (default 100), and each call covers at most a 6-month range. `before_timestamp` pages backwards.
  - History depth is "Basic plan: past 6 months; Analyst and above: September 2021 to present, depending on when the pool started being tracked".
  - Each candle has only timestamp/open/high/low/close/volume, with no liquidity field. `include_empty_intervals` fills gaps with the previous close. No date shown. — [CoinGecko Pool OHLCV](https://docs.coingecko.com/reference/pool-ohlcv-contract-address)
- Liquidity Events (`GET /onchain/networks/{network}/pools/{pool_address}/liquidity_events`):
  - Params are `kind` (add/remove), `volume_in_usd_greater_than`, `cursor` and `per_page` (1–50).
  - Each event has block_number, tx_hash, block_timestamp, kind, base/quote token amount, base/quote USD price at event time and volume_in_usd. There is no reserve-after field.
  - "Event history is available from May 2026 onward."
  - On Solana it supports only PumpSwap and Meteora DAMM v2. Other DEXes return 400.
  - Plans: Analyst, Lite, Pro and Enterprise. — [CoinGecko Liquidity Events by Pool](https://docs.coingecko.com/reference/pool-liquidity-events-contract-address)
- Plans and pricing, from the official pricing page as of Dec 2026:

  | Plan | Price | Credits/mo | Rate limit | On-chain history |
  |---|---|---|---|---|
  | Demo | free | 10k | 100/min | pool OHLCV 6 months |
  | Basic | $35/mo ($29/mo yearly) | 100k | 300/min | pool OHLCV 6 months |
  | Analyst | $129/mo ($103.20/mo yearly) | 500k | 500/min | token and pool OHLCV at 1-minute and 1-second resolution from 2021; 10 WebSocket sockets |
  | Lite | $499/mo | 2M | 500/min | same as Analyst |
  | Pro | $999/mo | 5M | 1,000/min | same as Analyst |

  A Black Friday code (APIBFCM26, 20% off the first payment) ends 6 Dec 2026. — [CoinGecko API pricing](https://www.coingecko.com/en/api/pricing)
- Free Analyst keys: I found no 2026 CoinGecko page offering a free Analyst plan for a hackathon. Earlier programs gave 1-year Analyst keys as prizes:
  - the 2025 MCP Hackathon, which closed 15 Aug 2025 — [CoinGecko MCP hackathon](https://www.coingecko.com/en/api/mcp-hackathon)
  - an OpenClaw KL builder page (2026, prize draw, end date unclear) — [CoinGecko OpenClaw KL](https://docs.coingecko.com/openclaw-kl)

### Inferences
- With the Analyst plan, CoinGecko is good for price paths during a past manipulation (1-minute candles back to Sept 2021, or 1-second where the timeframe is available). It cannot give depth at the time.
- A crude depth proxy from CoinGecko alone would be price impact per unit volume from minute candles. That is noisy and not a reserve reading.
- Liquidity Events (May 2026+, PumpSwap/DAMM v2 only) plus the current composition could in principle be rolled backwards to past reserves for those two pool types. Rolling back also needs every swap, and trades history is limited to a 30-day lookback, so this only works for cases from the last ~30 days.

### Gaps
- The trades/range endpoint reference page returned 404, so its history start and its per-trade price fields (e.g. `price_from_in_usd`) are UNVERIFIED.
- The cache/update frequency of `reserve_in_usd` is not documented on the page.
- I found no CoinGecko page saying what the "Analyst hackathon plan" the team expects includes. Assume standard Analyst limits (500k credits/month, 500 calls/min).

## 2. Dune: can raw tables rebuild pool vault balances, are CLMM/Whirlpool/DLMM events decoded, what is in `dex_solana.trades`, and what does the free tier allow?

### Takeaway
Yes. `solana.account_activity` has one row per account per transaction, with `pre_token_balance`/`post_token_balance` already scaled for decimals. `dex_solana.trades` carries `token_bought_vault` and `token_sold_vault`. Joining the two on `tx_id` + vault address gives pool reserves after every trade, which covers constant-product pools exactly. Decoded IDL tables exist for instructions (`_call_` tables), but the docs say nothing about Anchor event (`emit!`/`emit_cpi!`) tables. Since July 2026 the free tier is view-only with no API, so a 7-day trial or a paid plan is needed.

### Cited Findings
- `solana.account_activity` schema:
  - Block and transaction: `block_date`, `block_slot`, `block_time`, `tx_index`, `tx_id`, `tx_success`.
  - Account: `address`, `token_mint_address` (null for SOL), `signed`, `writable`.
  - SOL balances in lamports: `pre_balance`, `post_balance`, `balance_change`.
  - Token balances, decimal-adjusted: `pre_token_balance` and `post_token_balance` (DECIMAL(38,18)), `token_balance_change` (DECIMAL(38,17)).
  - `token_balance_owner`.
  
  "Each row contains all information about an account's usage in a transaction." No date shown. — [Dune account_activity](https://docs.dune.com/data-catalog/solana/account-activity.md)
- Dune's curated `solana_utils.daily_balances` is built from `solana.account_activity`. — [Dune Solana daily balances](https://docs.dune.com/data-catalog/curated/balances/solana-daily-balances)
- `dex_solana.trades` columns:
  - Protocol: `project`, `version`, `version_name`, `project_program_id`, `project_main_id`.
  - Time: `block_month` (partition key), `block_time`, `block_slot`, `tx_index`.
  - Source: `trade_source` (direct or via an aggregator).
  - Amounts and tokens: `token_bought/sold_amount` and `_raw`, `amount_usd`, `fee_tier`, `fee_usd`, `token_bought/sold_mint_address`, **`token_bought_vault`, `token_sold_vault`**.
  - Other: `trader_id`, `tx_id`, `outer_instruction_index`, `inner_instruction_index`.
  
  There are no reserve, liquidity or sqrt-price columns, and multi-hop routes produce one row per hop. The project list is only an embedded dashboard; Raydium, Orca and Serum are named as examples. No date shown. — [Dune dex_solana.trades](https://docs.dune.com/data-catalog/curated/dex-trades/solana/solana-dex-trades.md)
- Decoded Solana programs appear as `<namespace>_solana.<programName>_call_<instructionName>` (example `whirlpool_solana.whirlpool_call_initializePool`). They carry `call_tx_id`, `call_block_time`, `call_outer/inner_instruction_index` and `call_outer/inner_executing_account`, plus argument columns and `account_`-prefixed account columns. The page mentions only `_call_` tables; it does not mention Anchor events or `_evt_` tables. No date shown. — [Dune IDL tables](https://docs.dune.com/data-catalog/solana/idl-tables.md); [Dune Solana overview](https://docs.dune.com/data-catalog/solana/overview)
- Billing:
  - "Free access after a trial is view-only and does not include API exports, data writes, or alerts."
  - Paid plans are Analyst, Plus and Enterprise. Export costs 10 credits/MB on Analyst and 2 credits/MB on Plus. Execution credits scale with compute. — [Dune API billing](https://docs.dune.com/api-reference/overview/billing.md)
  - New accounts get Plus features and 2,500 trial credits for up to 7 days. Plus includes 25,000 credits/month and has a 70/200 requests-per-minute rate limit. This comes from a search snippet of Dune docs that I did not fetch in full. — [Dune pricing FAQs](https://docs.dune.com/learning/how-tos/pricing-faqs); [Dune rate limits](https://docs.dune.com/api-reference/overview/rate-limits.md)
  - A third-party report says accounts created before 21 Jul 2026 previously had 2,500 free credits/month. — [Crypto Briefing](https://cryptobriefing.com/dune-free-plan-view-only-access/) (secondary)

### Inferences
- **Workable Dune method for constant-product pools.** For each target pool and time window:
  1. Select from `dex_solana.trades` where `project_main_id` (or the vault columns) matches the pool.
  2. Join `solana.account_activity` on `tx_id` with `address IN (token_bought_vault, token_sold_vault)`.
  3. `post_token_balance` of each vault is the reserve after that trade.
  
  Pick the last trade before the manipulation timestamp to get "depth as it was".
- `account_activity` alone also works without `dex_solana.trades`: filter `address = <vault>` and `block_time <= T`, order by slot, limit 1. This also catches liquidity add/remove transactions that are not trades.
- **Concentrated-liquidity pools on Dune.** Vault balances give total reserves, which include out-of-range liquidity, not depth near price. Active L would need swap events. If Dune does not decode Anchor event logs, they must be decoded outside Dune from the transaction logs (`solana.transactions` log messages). UNVERIFIED whether Dune exposes them.
- The trial (2,500 credits, 7 days) may be enough for a handful of targeted queries if they are bounded by `block_date` partitions. It will not be enough for broad scans.

### Gaps
- The Dune docs pages do not state a history start for Solana raw tables. Coverage back to 2021–2022 cases such as Mango (Oct 2022) is UNVERIFIED.
- Which DEX projects/versions `dex_solana.trades` covers (Raydium CPMM/CLMM, Whirlpool, Meteora DLMM/DAMM, PumpSwap) could not be read; the coverage section is a dashboard embed.
- Exact current Dune plan prices could not be read; dune.com/pricing gave no numbers.
- Whether the Raydium CLMM / Whirlpool / DLMM decoded namespaces exist on Dune (e.g. `raydium_clmm_solana.*`, `whirlpool_solana.*_call_swap*`) and whether they contain event data is UNVERIFIED beyond the single Whirlpool example.

## 3. Other providers: Bitquery, Birdeye, Flipside, Allium, Helius, Alchemy, Triton Old Faithful, Vybe, Shyft, Moralis, SolanaTracker, Raydium API

### Takeaway
Two commercial sources store historical pool reserves directly:
- **Birdeye Liquidity OHLC – Pair** has 1-minute OHLC of base/quote vault balances and USD liquidity for Solana pools from 1 Jan 2024, on paid tiers from Lite up.
- **Alchemy Solana Account Archive** answers `getAccountInfo` at a historical slot for any token/program/PDA account from July 2025, on paid plans. That allows reading Whirlpool/CLMM pool state and tick arrays as they were.

Helius has full transaction archives since genesis via getTransactionsForAddress (with pre/post token balances) and a historical-balance endpoint. Its account-state-at-slot method only covers from 7 Sep 2026. Bitquery DEXPools is realtime only (~12 h). Flipside and Allium have the right tables but need sales or Snowflake access. I found nothing useful for Vybe, Shyft, Moralis or SolanaTracker.

### Cited Findings
**Birdeye**
- Liquidity OHLC – Pair (`GET /defi/v3/liquidity/ohlc/pair` on public-api.birdeye.so):
  - Solana only.
  - Params: `address`, `time` (anchor), `direction` (back/forward), `count` (1–100).
  - Each candle has `open/high/low/close_liquidity_usd`, `open/high/low/close_base_balance` and `_quote_balance` (raw reserves), UI amounts and base/quote price OHLC.
  - "Historical liquidity data starts January 1, 2024."
  - Plans: Lite, Starter, Premium, Business and Enterprise (not the free Standard tier).
  - Cost: 20 CU base at 1m resolution, with depth/lookback multipliers that are not given. — [Birdeye Liquidity OHLC Pair reference](https://data.birdeye.so/docs/data-api/price-ohlcv/get-defi-v3-liquidity-ohlc-pair)
- The release note dated 2026-06-04 describes "minute-level OHLC candles for the liquidity pool of a given pair address". DEX coverage is not specified. — [Birdeye changelog 2026-06-04](https://data.birdeye.so/docs/changelog/20260604-release-liquidity-ohlc-pair-api)
- Token-level liquidity endpoints, released 2026-07-02, Solana only, cursor-based, up to 100 records/request:
  - Liquidity OHLC – Token (`/defi/v3/liquidity/ohlc/token`): total, exit and stable liquidity at 1m/4h/1d.
  - Liquidity History – Token (`/defi/v3/liquidity/history/token`): snapshots plus total pair count.
  - Liquidity Latest. — [Birdeye changelog 2026-07-02](https://data.birdeye.so/docs/changelog/20260702-release-token-liquidity-history-apis)
- Pricing from the Birdeye docs table (extraction garbled, treat as approximate):
  - Standard: free, 30k CU.
  - Starter: $99, 3M CU, 15 rps, $33 per extra million CU.
  - Premium: $199, 10M CU, 50 rps.
  
  The Lite price was not found. — [Birdeye pricing docs](https://docs.birdeye.so/docs/pricing) (via search snippet; the official pricing page returned 403)

**Alchemy**
- Solana Account Archive:
  - `getAccountInfo` takes `slot` (state as of slot S), `lastUpdateBeforeSlot` or `firstUpdateAfterSlot` (walk the write history). `simulateTransactionsAtSlot` simulates up to 5 transactions against archived state.
  - Coverage "begins in July 2025, and backfill is extending it further back". It includes program, token, mint, PDA and wallet accounts and excludes vote accounts and some sysvars. Error -32020 marks the coverage edge.
  - Paid plans only (pay-as-you-go/enterprise); the CU cost is not stated. No date shown. — [Alchemy Account Archive docs](https://www.alchemy.com/docs/solana/account-archive.md); [Alchemy blog](https://www.alchemy.com/blog/solana-account-archive)

**Helius**
- `getHistoricalAccountInfo` (Helius-exclusive, Beta):
  - Reads an account at the end of a slot, or right after a given `transactionIndex` in that slot.
  - Coverage starts at slot 444,959,999 (start of epoch 1030, **7 Sep 2026**); earlier slots return -32018.
  - Business plan and above; 0 credits during beta. — [Helius getHistoricalAccountInfo](https://www.helius.dev/docs/api-reference/rpc/http/gethistoricalaccountinfo.md)
- `getTransactionsForAddress` (gTFA):
  - Filters: `blockTime`, `slot`, `status`, `tokenAccounts` (`none`/`balanceChanged`/`all`). Sort ascending or descending; up to 1,000 results per page.
  - In `full` mode `meta` includes `preTokenBalances`/`postTokenBalances`.
  - Mainnet retention is unlimited, but "the tokenAccounts filter doesn't support transactions before December 2022".
  - Cost: 10 credits per 100 full transactions, or 10 flat for signatures. — [Helius gTFA docs](https://www.helius.dev/docs/rpc/gettransactionsforaddress)
  - Helius's launch blog says 100 credits per call on all paid plans, which conflicts with the docs. — [Helius blog](https://www.helius.dev/blog/introducing-gettransactionsforaddress)
- Helius archival data "spans Solana genesis to present". `getTransfersByAddress` costs 10 credits and needs Developer+. — [Helius historical data](https://www.helius.dev/docs/rpc/historical-data)
- Wallet API balance-at (`GET /v1/wallet/{wallet}/balance-at`, beta, launched 24 Jun 2026):
  - Takes a wallet + mint plus exactly one of a timestamp, datetime or slot. "Any wallet and any token since genesis."
  - 100 credits/request.
  - The article does not say whether a token account (vault) can be passed directly. — [Solana Compass, 24 Jun 2026](https://solanacompass.com/news/helius-launches-balance-at-api-query-any-solana-wallets-historical-balance-in-one-call) (secondary)
- Plans: Free $0 (1M credits, 10 rps), Developer $49 (10M, 50 rps), Business $499 (100M, 200 rps), Professional $999 (200M, 500 rps). The page metadata says "last updated 2025-01-20" yet it lists gTFA pricing, so it may be stale. — [Helius pricing](https://www.helius.dev/pricing)

**Bitquery**
- The DEXPools cube returns `Pool.Base/Quote.PostAmount` (the vault balance after the event), `ChangeAmount`, their USD values and `Pool.Dex.ProgramAddress`. It filters Raydium, Orca Whirlpool and Meteora. The page says DEXPools "covers the last few hours". No date shown (© 2026). — [Bitquery Solana DEXPools](https://docs.bitquery.io/docs/blockchain/Solana/Solana-DexPools-API/)
- Retention:
  - DEXPools realtime is about 12 hours and has no archive or combined dataset ("no API tables for cube DEXPool").
  - For historical pool state Bitquery points to a Data Store (Parquet) export via sales.
  - DEXTradeByTokens is archived from mid-2024. DEXTrades is "being backfilled toward 2024". Minute OHLC runs from Oct 2024. BalanceUpdates and Instructions have no archive.
  - Archive access needs a per-chain historical add-on on a paid plan, or Enterprise.
  
  Latest dated measurement on the page is 6 Nov 2026. — [Bitquery data coverage & retention](https://docs.bitquery.io/docs/graphql/data-coverage-retention/)

**Flipside**
- `solana.defi.ez_liquidity_pool_actions` records deposits and withdrawals on Raydium, Orca and Meteora. `ez_dex_swaps` is an enriched swap view. — [Flipside ez_liquidity_pool_actions](https://docs.flipsidecrypto.xyz/blockchain-data/solana/defi/ez-liquidity-pool-actions); [Flipside ez_dex_swaps](https://docs.flipsidecrypto.xyz/blockchain-data/solana/defi/ez-dex-swaps)
- `solana.core.fact_token_daily_balances` is built from `core.fact_token_balances` (balance-change events per account). — [Flipside fact_token_daily_balances](https://docs.flipsidecrypto.xyz/blockchain-data/solana/core/fact-token-daily-balances)
- As of a May 2025 release note, Flipside curated data was free through Snowflake Marketplace. — [Flipside release notes 2025-05-29](https://docs.flipsidecrypto.xyz/support/release-notes/2025/05-29-release-notes)

**Allium**
- `solana.dex.pools` covers Raydium, Orca, Meteora, Phoenix, PumpSwap, Saber and others, with `token0_vault`/`token1_vault`. A Solana TVL table also exists. — [Allium Solana dex.pools](https://docs.allium.so/historical-data/supported-blockchains/solana/solana/dex/pools); [Allium Solana TVL](https://docs.allium.so/historical-data/supported-blockchains/solana/solana/dex/tvl-total-value-locked)
- Allium also has a Solana balance-changes table. — [Allium balance changes](https://docs.allium.so/historical-data/supported-blockchains/solana/assets/balance-changes)

**Raydium API**
- `GET https://api-v3.raydium.io/pools/line/liquidity?id=<pool>` returns pool TVL history "up to 30 days", cached 300 s. — [Raydium API: pool liquidity history](https://docs.raydium.io/api-reference/api-v3-endpoints/pools/get-pool-liquidity-history.md)

**Triton Old Faithful**
- Old Faithful packs each epoch's blocks, transactions, entries and rewards into a CAR file served from a CDN (files.old-faithful.net). It has **no account-state snapshots**. Jetstreamer backfills from Old Faithful therefore have no account-state history. — [yellowstone-faithful GitHub](https://github.com/rpcpool/yellowstone-faithful); [Old Faithful docs](https://docs.old-faithful.net/); [Solana Compass on Jetstreamer 0.7.0](https://solanacompass.com/news/anza-releases-jetstreamer-070-with-terminal-ui-and-thread-work-stealing)

**Vybe**
- Vybe offers a token liquidity snapshot (total USD across markets) and market/pool detail endpoints. I found no pool-level liquidity history. — [Vybe token liquidity (Apify listing)](https://apify.com/vybe/solana-token-liquidity-api)

### Inferences
- **Birdeye Pair OHLC is the most direct historical-reserve source for 2024+ cases.** One call returns 100 one-minute candles of exact base/quote balances, so a handful of calls per case suffice. For CL pools (CLMM/Whirlpool/DLMM) these balances are total vault holdings, including out-of-range liquidity, so they overstate depth near price.
- **Alchemy Account Archive is the only source found that serves a CL pool's full state at a past slot** (sqrt_price, liquidity, tick arrays or DLMM bin arrays) for cases after July 2025. It allows an exact replay of the +5/+10/+25% depth curve.
- **Helius gTFA** on a vault address with `transactionDetails: full` returns `postTokenBalances` per transaction. It is a cheap way to read the vault balance just before a timestamp (sort desc, `blockTime lte T`, limit 1), back to genesis.
- **Helius balance-at** may fail for vaults. AMM v4 and CPMM vaults are owned by a program-wide authority PDA, so balance-at by "wallet" + mint would likely sum all pools that share that authority (UNVERIFIED).
- Bitquery is not viable within a hackathon: DEXPools has no history, and the Parquet export goes through sales.

### Gaps
- Moralis, Shyft and SolanaTracker: no historical pool-liquidity endpoint found in searches. Status UNVERIFIED (not found ≠ absent).
- Birdeye: which DEXes the Pair OHLC covers (PumpSwap, DLMM, DAMM?), the Lite tier price, and the multiplier values are UNVERIFIED.
- Alchemy pay-as-you-go CU price for historical `getAccountInfo` is not stated.
- Whether gTFA is on the Helius free plan conflicts between sources; the blog says paid plans.
- Flipside's 2026 access terms and the exact Solana `fact_token_balances` column names are UNVERIFIED.
- Allium pricing and access (sales-led) are UNVERIFIED.

## 4. Can standard Solana RPC return account state at a past slot? Workarounds

### Takeaway
No. Standard Solana JSON-RPC keeps only the latest version of each account. `minContextSlot` is a freshness floor, not a historical lookup. Workarounds:
1. Read pre/post token balances from archived transactions (any archive RPC, Helius gTFA, Old Faithful).
2. Use a provider account archive: Alchemy (July 2025+, paid) or Helius `getHistoricalAccountInfo` (Sep 2026+, Business+).
3. Start from a known state and replay every instruction or event that touched the account.

### Cited Findings
- Standard Solana JSON-RPC has no point-in-time lookup. Validators keep one copy of each account (the latest), and writes overwrite it. `minContextSlot` only rejects stale nodes. — [Alchemy historical account state](https://www.alchemy.com/docs/solana/historical-account-state); [Alchemy Account Archive blog](https://www.alchemy.com/blog/solana-account-archive)
- A QuickNode forum thread asks the same question. — [QuickNode forum](https://forum.quicknode.com/t/how-do-i-query-historical-account-data-on-solana-with-quicknode/444)
- Provider archives:
  - Alchemy `getAccountInfo` with `slot`, `lastUpdateBeforeSlot` or `firstUpdateAfterSlot` (from July 2025). — [Alchemy Account Archive docs](https://www.alchemy.com/docs/solana/account-archive.md)
  - Helius `getHistoricalAccountInfo` (from slot 444,959,999, 7 Sep 2026; beta). — [Helius getHistoricalAccountInfo](https://www.helius.dev/docs/api-reference/rpc/http/gethistoricalaccountinfo.md)
- Alchemy builds its archive by recording account writes from a Geyser stream. — [Alchemy Account Archive blog](https://www.alchemy.com/blog/solana-account-archive)
- Old Faithful archives blocks and transactions only, not account state. — [Solana Compass on Jetstreamer](https://solanacompass.com/news/anza-releases-jetstreamer-070-with-terminal-ui-and-thread-work-stealing)
- Archived transactions returned in full mode include `meta.preTokenBalances`/`postTokenBalances`, "the same shape `getTransaction` returns". — [Helius gTFA docs](https://www.helius.dev/docs/rpc/gettransactionsforaddress)

### Inferences
- **SPL token vault balances are recoverable at any past time.** Every transaction that changed a vault records the vault's post-balance in its metadata, and standard archive RPC (`getSignaturesForAddress` + `getTransaction`) serves those transactions back to genesis.
- **Program-owned state is not recoverable from standard RPC for older periods.** That covers the CLMM pool sqrt_price/L, tick arrays and DLMM bin arrays. For cases before July 2025 it has to be reconstructed from events: liquidity-change events for positions, swap events for price and L.

### Gaps
- The claim that "Solana Foundation maintains public historical snapshot archives" comes from a secondary Alchemy overview and was not verified. Using full validator snapshots plus ledger replay is technically possible but far too heavy for a 6-day hackathon (inference).

## 5. Method check: constant-product reserves = vault balances, and inferring concentrated-liquidity L from swaps

### Takeaway
- **Constant-product pools:** reserves are read from vault balances, which both Bitquery and Birdeye use as "pool balance". Caveats per AMM below.
- **Raydium CLMM:** no inference is needed. Its `SwapEvent` logs the post-swap `sqrt_price_x64`, `liquidity` (active L) and `tick` directly.
- **Orca Whirlpool:** the `Traded` event logs `pre_sqrt_price`, `post_sqrt_price`, `input_amount`, `output_amount` and fees, but not L. L follows from Δy = L·Δ√P (Raydium CLMM math docs) when no tick is crossed. Whirlpool only added event emission in Feb 2025.
- **Meteora DLMM:** the `Swap` event logs start/end bin ids and amounts. Depth is per-bin, so it needs bin state.
- I found no published source documenting the L-from-swap inference as a production practice; that is a gap.

### Cited Findings
- Bitquery defines `Pool.Base/Quote.PostAmount` as the token's "vault balance" after the event. Total liquidity is Base + Quote PostAmount, which "includes out-of-range positions in concentrated pools". — [Bitquery Solana DEXPools](https://docs.bitquery.io/docs/blockchain/Solana/Solana-DexPools-API/)
- Birdeye Pair OHLC reports `base_balance`/`quote_balance` as raw reserve balances per pool. — [Birdeye Liquidity OHLC Pair](https://data.birdeye.so/docs/data-api/price-ohlcv/get-defi-v3-liquidity-ohlc-pair)
- Raydium CLMM `SwapEvent` fields:
  - `pool_state`, `sender`, `token_account_0/1`
  - `amount_0`, `transfer_fee_0`, `amount_1`, `transfer_fee_1`
  - `zero_for_one`
  - `sqrt_price_x64` ("The sqrt(price) of the pool after the swap, as a Q64.64")
  - `liquidity` ("The liquidity of the pool after the swap")
  - `tick` ("…price of the pool after the swap")
  - `trade_fee_0/1`
  
  The same source defines `LiquidityChangeEvent` (`liquidity_before`, `liquidity_after`, tick_lower/upper) and `PoolCreatedEvent` (sqrt_price_x64, tick, vault addresses). — [raydium-clmm pool.rs](https://raw.githubusercontent.com/raydium-io/raydium-clmm/master/programs/amm/src/states/pool.rs)
- Orca Whirlpool events:
  - `Traded { whirlpool, a_to_b, pre_sqrt_price, post_sqrt_price, input_amount, output_amount, input_transfer_fee, output_transfer_fee, lp_fee, protocol_fee }`, with no liquidity field.
  - `LiquidityIncreased`/`LiquidityDecreased { whirlpool, position, tick_lower_index, tick_upper_index, liquidity, token_a_amount, token_b_amount, … }`.
  - `PoolInitialized` (initial_sqrt_price, decimals), `PositionOpened`, `LiquidityRepositioned`. — [orca-so/whirlpools events.rs](https://raw.githubusercontent.com/orca-so/whirlpools/main/programs/whirlpool/src/events.rs)
- The earliest commit touching `events.rs` is "Event emission (#778)", dated 2025-02-27. Later commits (Jan–Feb 2026) added reposition events. The tool could not see earlier history before this commit. — [GitHub commits API, whirlpools events.rs](https://api.github.com/repos/orca-so/whirlpools/commits?path=programs/whirlpool/src/events.rs&per_page=20)
- Bitquery's pool-price docs use Whirlpool `Traded.post_sqrt_price` (Q64.64) as the pool price after each swap. — [Bitquery Solana pool price](https://docs.bitquery.io/docs/blockchain/Solana/solana-pool-price/)
- Raydium CLMM math, within one tick range: Δx = L·(√b − √c)/(√c·√b) and Δy = L·(√c − √a). A swap step moves toward the next initialized tick, and crossing a tick applies its `liquidity_net` to `PoolState.liquidity` (active liquidity). No date shown. — [Raydium CLMM math](https://docs.raydium.io/products/clmm/math)
- Meteora DLMM `Swap` event (emitted by `swap`/`swap2`): lb_pair, user, `start_bin_id` (active bin before the swap), `end_bin_id` (active bin after), amount in, amount out, `swap_for_y`, total fee, protocol fee, fee bps and host fee. — [Meteora DLMM events](https://docs.meteora.ag/developer-guides/dlmm/program/events); [lb_clmm crate events.rs](https://docs.rs/crate/lb_clmm/latest/source/src/events.rs)
- Raydium AMM v4 emits a base64 `ray_log` (e.g. SwapBaseIn) that community parsers decode. A July 2026 program upgrade removed the OpenBook dependency. — [solana-dex-parser raydium logs](https://unpkg.com/solana-dex-parser@2.3.2/coverage/lcov-report/src/parsers/raydium/parser-raydium-logs.ts.html); [Raydium changelog 2026-07-22 AMM v4 OpenBook removal](https://docs.raydium.io/reference/changelog/2026-07-22-amm-v4-openbook-removal.md)

### Inferences
- **Whirlpool L inference.** With the fee removed from the input:
  - for an a→b swap with no tick crossing, L = output_b / (pre_sqrt − post_sqrt), with sqrt prices converted from Q64.64.
  - Equivalently, from token A: L = Δa·√pre·√post / (√pre − √post).
  
  If the swap crosses initialized ticks, this gives an amount-weighted blend of several L values. Flag swaps where the implied L differs between the A-side and B-side formulas, and prefer small swaps.
- **Raydium CLMM.** Read `liquidity` and `sqrt_price_x64` directly. The pre-swap price equals the previous event's post-swap price, since liquidity add/remove does not move price.
- **Depth for +25% moves.** Active L at the current price only gives near-price depth, which is fine for +5% if no ticks are crossed. For +10/+25% the full tick map is needed. Two ways to get it:
  - **Alchemy archive** (tick arrays at a slot, July 2025+).
  - **Replaying position events.** For CLMM, `LiquidityChangeEvent` or the increase/decrease instructions; for Whirlpool, `LiquidityIncreased`/`Decreased` (Feb 2025+). Each gives (tick_lower, tick_upper, ΔL), so replaying from pool creation rebuilds liquidity_net per tick. This is feasible for small long-tail pools with few positions.
- **Constant-product reserves can also be inferred from a single trade and the pre-trade price.** With x·y = k, fee removed, Δx in and Δy out, and spot P = y/x before the trade: x = Δy·Δx / (P·Δx − Δy). This is my derivation and is not sourced. Reading vault balances is simpler and exact, so use this only as a cross-check.
- **Caveats on "vault balance = reserve"** (all UNVERIFIED for exact current code; check per program):
  - Raydium AMM v4 before the July 2026 OpenBook removal could hold part of its liquidity in OpenBook orders and has pending PnL fields, so vault balance ≠ trading reserve.
  - Raydium CPMM vaults also hold uncollected protocol/fund fees.
  - Meteora DAMM v1 pools deposit into dynamic lending vaults, so the pool holds vault LP tokens, not the underlying.
  - DLMM reserve accounts hold all bins' liquidity; depth near price needs the per-bin amounts.
- Before Feb 2025, Whirlpool swaps have no `Traded` event. L must then come from the account archive (only July 2025+, so not available) or from replaying liquidity instructions plus a price series (e.g. CoinGecko minute OHLCV) and summing the liquidity of positions in range.

### Gaps
- I found no source showing the L-from-(Δamount, Δ√P) inference used in production analytics. Searches returned only the AMM math (Raydium docs) and academic CLMM papers, e.g. [arXiv 2507.19411](https://arxiv.org/pdf/2507.19411), which I did not read.
- When Raydium CLMM's `SwapEvent` started including `liquidity` and whether it has been emitted since launch (2022) is UNVERIFIED.
- Whether Whirlpool events use `emit!` (program logs) or `emit_cpi!` (self-CPI inner instruction) is UNVERIFIED. This determines whether they are in log messages or inner instructions.
- The current Meteora DLMM IDL field names were not retrieved; the docs say to use `@meteora-ag/dlmm` types.
- PumpSwap event layout was not researched.

## 6. Which route is realistic for a hackathon team in about 6 days?

### Takeaway
1. **Constant-product pools (PumpSwap, Raydium AMM v4/CPMM, DAMM):** read vault balances at the case timestamp, with Birdeye Pair OHLC (2024+, paid Lite/Starter) as a cross-check. The free route reads the vaults' last transaction before T via any archive RPC (`getSignaturesForAddress` + `getTransaction`, or Helius gTFA) and takes `postTokenBalances`. Dune (trial or paid) joining `dex_solana.trades` vaults to `account_activity` is an alternative.
2. **Raydium CLMM:** decode `SwapEvent` from transaction logs around T to get L and √P directly.
3. **Whirlpool (Feb 2025+):** infer L from `Traded` pre/post √P.
4. **Full +10/+25% curves:** only for cases after July 2025, using Alchemy's paid account archive.
5. **CoinGecko Analyst** is useful only for the price path during each case.

Avoid Bitquery history, Old Faithful/Jetstreamer, and full tick-map replay for old CL pools.

### Cited Findings
- Birdeye Pair OHLC: reserves from 1 Jan 2024, 100 one-minute candles per call, 20 CU base, Lite+ plans. — [Birdeye Pair OHLC](https://data.birdeye.so/docs/data-api/price-ohlcv/get-defi-v3-liquidity-ohlc-pair)
- Helius gTFA: `blockTime lte T`, `sortOrder desc`, full mode with pre/postTokenBalances; the tokenAccounts filter is unsupported before Dec 2022. — [Helius gTFA](https://www.helius.dev/docs/rpc/gettransactionsforaddress)
- Alchemy archive: July 2025+, paid plans only. — [Alchemy Account Archive](https://www.alchemy.com/docs/solana/account-archive.md)
- Helius historical account info: only from 7 Sep 2026, Business+. — [Helius getHistoricalAccountInfo](https://www.helius.dev/docs/api-reference/rpc/http/gethistoricalaccountinfo.md)
- Dune free tier is view-only; the trial is short. — [Dune billing](https://docs.dune.com/api-reference/overview/billing.md)
- Bitquery DEXPools has no history; the Parquet export goes through sales. — [Bitquery retention](https://docs.bitquery.io/docs/graphql/data-coverage-retention/)
- CoinGecko pool OHLCV is available from Sept 2021 on Analyst+. — [CoinGecko Pool OHLCV](https://docs.coingecko.com/reference/pool-ohlcv-contract-address)

### Inferences
- **Suggested 6-day plan:**
  - Day 1: pick 2–4 cases and list each target pool, its program and the exact timestamp T.
  - Day 2: for constant-product pools, fetch vault balances at T via archive RPC or gTFA. Optionally verify one case against Birdeye.
  - Days 3–4: decode CLMM `SwapEvent` / Whirlpool `Traded` from transactions just before T, compute L, and build the +5/+10/+25% cost with the existing meter math, treating L as constant (assumption: no tick crossings).
  - Day 5: if a case is after July 2025, cross-check one CL pool with Alchemy archive tick arrays.
  - Day 6: proof page.
- **Label the method honestly on the proof page.**
  - "Exact" for constant-product reserves from vault balances.
  - "Lower/upper bound" or "approximation (constant L)" for CL depth beyond the nearest tick.
- **The case date decides the route.**
  - Before 2024: archive RPC only.
  - 2024+: Birdeye can help.
  - Feb 2025+: Whirlpool events.
  - July 2025+: Alchemy full state.
  - Sept 2026+: Helius historical accounts.
  - May 2026+: CoinGecko liquidity events (PumpSwap/DAMM v2 only).

### Gaps
- The free-tier archive RPC rate limits needed for paging busy vaults were not researched. Popular pools may need thousands of signatures; long-tail pools are usually fine.
- The cost of an Alchemy pay-as-you-go historical call and the Birdeye Lite price are unknown.
- Which specific past manipulation cases fall in which coverage window depends on the case list, which another researcher covers.
