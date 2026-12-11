# Solana Perps & Prediction Markets: submission text

Copy each block into the form. Numbers come from the real run on 7 Dec 2026 (slot 478,412,379); re-check them on the live board before submitting.

## Project name

TenMon

## One-liner

Every market trusts a price. TenMon tells you what it costs to fake it: a live listing gate that prices oracle manipulation for any PumpSwap pool, returns the largest market that is safe to open, and opens pm-AMM prediction markets sized by it.

## Tracks

- Main track
- PREDICT pm-AMM bounty (user: check the exact track name on the form before ticking it)
- (Sponsor perks used, no prize track: Helius RPC, OrbitFlare RPC)

## Links

- GitHub: https://github.com/Axlnd3r/TenMon
- Live demo: https://tenmon-pink.vercel.app
- Pitch video (≤ 3 min): <video URL>

## Description

**Problem.** Perps and prediction markets on long-tail Solana tokens settle on a price read from a thin DEX pool. If pushing that pool costs less than what a trader can win, the market is drained (Solend USDH, 2022: about 600 USDC of net pump cost, $1.26M of bad debt). Permissionless launchers gate listings with a static liquidity floor at best. A floor is not a safety check: safety depends on how the oracle samples the pool and how big the market is.

**What TenMon does.** Paste a token or a PumpSwap pool. TenMon reads the pool, both vaults, both mints and PumpSwap's fee config from mainnet in one `getMultipleAccounts` (one slot), and prices four attack paths in closed form: an atomic bundle, a leader window, timed pushes at each oracle sample, and holding the price against arbitrage. It matches them to the oracle (spot-at-read, percolator's keeper median, a resolver median), compares the cheapest cost with what a position wins, and returns PASS / WARN / FAIL plus the largest safe market. A slider and a cost-vs-prize chart show exactly where a market size becomes unsafe, and a live price chart per coin (CoinGecko candles plus the on-chain spot price every few seconds) draws the ±5% and ±10% lines with what each push costs.

**What we found.** On a live board of 15 active long-tail PumpSwap pools, the cheapest could be pushed +10% for about $246 against a keeper median, and for about $3.68 if the oracle read spot inside one transaction. The oracle design changes the cost by 33–118× across these pools, more than the pool does. 9 more pools listed with $3k+ liquidity were nearly empty on-chain.

**TenMon Markets (pm-AMM, devnet).** The gate is not only advice. On any coin's page, "Open a gated market" creates a PREDICT pm-AMM market ("Will LAURA be above $0.00001926 at 07:52 UTC?") whose liquidity is capped at what faking its resolution costs ÷ 3, or refuses when no safe size exists. A burner wallet in the browser gets free test dollars and buys YES or NO. After the end, TenMon resolves the market from the median of 30 price samples 15 s apart (a manipulator must hold 16 of them, about 4 minutes) and writes the samples' hash to Solana; winners claim. Real run on 7 Dec: faking a LAURA market cost $77.77, so TenMon deposited 25 tUSD; the median came in under the strike, NO won, and the winning burner claimed 1 tUSD per token. Markets and resolutions are listed as devnet memos, so there is no database to trust. TenMon keeps checking while a market is open: on 8 Dec two coins were drained by their creators within 90 minutes of their markets opening, the cost to fake fell from $1,677 to under a cent, and TenMon flagged them on Solana and stopped new buys. Since then it uses its headline cost only on busy pools (at least 60 trades in 15 minutes), prices quiet pools as if nobody corrects a push, and opens markets only on hour-old pools, one pool per ticker.

**Infrastructure, not a dashboard.** `GET /api/gate` returns every number with its source, slot and exactness. A verdict can be published to Solana devnet as an SPL Memo carrying the sha256 of the exact inputs, so anyone can re-hash the inputs file and check what was claimed, when, and on which data.

## Why Solana

The attack model is Solana-specific: atomic bundles, 4-slot leader windows, 400 ms slots, and off-chain keepers that sample pools every few seconds. PumpSwap's on-chain fee config and signed virtual reserves are read exactly, at one slot. Verdicts live on Solana where markets and programs can read them.

## What was built during the hackathon

All of it, from 3 Dec 2026: the constant-product cost model with hand-computed test vectors, the PumpSwap reader (exact reserves and fee tiers), oracle profiles and scenarios, the verdict and canonical assumptions hash, the CoinGecko client, the Next.js app (live board, interactive pool explorer, live charts, API), the devnet publisher, and TenMon Markets on pm-AMM (gated creation, burner-wallet trading, median resolver with on-chain evidence, claim). 75 automated tests.

## Who it is for

Market creators on permissionless perps and prediction-market launchers deciding whether to list a token and how big; lending curators choosing caps; traders checking whether a market they use is safe.

## Honest limits

v1 prices PumpSwap (constant-product) pools only. Arbitrage speed is assumed (one slot), the bundle tip is a lower bound ($0), and the keeper's circuit breaker is not modelled, so costs are lower bounds. It does not catch admin-key takeovers, account-validation bugs or order-book spoofing. TenMon Markets run on devnet with test dollars, and pm-AMM has no oracle: TenMon resolves each market from CoinGecko candles, so resolutions are auditable (evidence memo) but not trustless. Near the strike any yes/no market is cheap to tip: the 3× bar holds for the move priced at open, and the defence near the strike is the 30-sample median. TenMon can stop its own buy button on a flagged market, not direct trades on pm-AMM.

## Sponsors

PREDICT's pm-AMM (program and `@pm-amm/sdk`) runs TenMon Markets. Helius (mainnet and devnet RPC) and OrbitFlare (fallback RPC) made the live reads possible; thank you for the hackathon plans. Market data: Data provided by CoinGecko (https://www.coingecko.com/en/api). Not endorsed by any sponsor or protocol.
