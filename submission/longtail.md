# ListGate

## One-liner

Size a Solana market by comparing its payout with the estimated cost of moving its settlement price.

## Track

Long Tail: Trading & Financial Markets with CoinGecko Data

## Links

[Live app](https://listgate.vercel.app) · [For judges: the 3-minute path](https://listgate.vercel.app/judges) · [Public repository](https://github.com/Axlnd3r/ListGate)

Video: TODO(user): video URL

## The problem

A new token can trade under the same ticker as an established coin. Even with the right mint, its price may come from a single thin pool. A launcher choosing a market size needs to know whether someone could move the settlement price for less than the market pays out.

## How it works

Start with the mint. ListGate uses CoinGecko to identify the token and flag look-alikes. For a supported pool, it reads reserves and fees, estimates the cost of moving the price seen by the selected oracle, and compares that cost with the proposed payout. The verdict is PASS, WARN or FAIL. The launcher sees the largest size the model accepts and what change in size or pool depth would flip the verdict.

## How CoinGecko data is used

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
| `/onchain/networks/solana/pools/{address}/trades` | Measured, not assumed: how fast a 5% push comes back on busy and quiet pools |

Pool trades also test a pricing assumption. The first locked run (11 December 2026, 05:53–08:13 UTC) holds 14,586 CoinGecko trades on 51 PumpSwap pools. On the 49 busy pools, 79.6% of 5% pushes came back within 7 seconds and 85.7% within 15 seconds. So busy pools usually correct a push, but 1 in 5 took longer, and the app always shows the no-correction cost beside the headline. The busy-pool threshold and the one-slot assumption stay labelled `assumed`. The dataset is locked by a devnet memo before display, and `pnpm verify` re-checks it without a key. [Re-run the measurement](https://listgate.vercel.app/verify/5NhDd84BG9Nmg5utAmAQHno1RCwxmptGw1qPsb1xSgpJtoUfjmqErbL81PeNgsKxoMtdaFEVD8ED5a92fM1cmZRE) · [README endpoint table](https://github.com/Axlnd3r/ListGate#how-coingecko-api-is-used) · [Measurement method](https://github.com/Axlnd3r/ListGate#measured-not-assumed)

## How Solana is used

ListGate reads a PumpSwap pool, its vaults, mints and fee configuration together at one mainnet slot. All writes go to devnet. A PREDICT pm-AMM market opens with a capped deposit in test dollars. CoinGecko candle closes supply the median for resolution. If too few distinct candles contribute and the observations are concentrated or stale, ListGate records a refusal and leaves the market unresolved.

For AU79, a judge can check the opening deposit of 250 test dollars and reproduce the NO resolution from public evidence, without a key. Both records verified on 11 December 2026 at 08:13 UTC. [Market sizing](https://listgate.vercel.app/verify/pdKPHHRQED5V1RoQEV12ci25pCGPeDAkfRotXpfvZbc3MBnqRnW4Qzfhn1FKy1m8g4xRtFngCmWRib3V8w726FT) · [Resolution](https://listgate.vercel.app/verify/PAYFdn5Mqq41mq7LQAFgE7vSQ6sYJBpz9hmRAT7hk8xHePSfPee2HUkaXM8TrNDkuGJzM4FhTbjcmScNib2j2Uc)

## What we built during Long Tail

TenMon was built 4–8 December 2026 (the earliest repository commit is dated 4 December), within the 1–15 December hackathon window. We submitted TenMon’s pool gate, board and devnet markets to Solana Perps & Prediction Markets on 8 December. The submitted version is preserved. History checked 11 December 2026 at 08:12 UTC. [Build archive](https://github.com/Axlnd3r/ListGate/blob/main/docs/archive/README.md) · [First commit](https://github.com/Axlnd3r/ListGate/commit/b754078) · [Submission history](https://github.com/Axlnd3r/ListGate#built-during-the-hackathon) · [Frozen TenMon entry](https://github.com/Axlnd3r/TenMon)

From 9 December, the new ListGate features include the CoinGecko real-token check, stored evidence and keyless re-runs, browser verification with Tamper, and the “What flips it” sizing line. The refusals page lists decisions to decline a market, stop buys or withhold a resolution. The measurement page tests a model assumption with CoinGecko trades, the 8 December case traces each re-check back to its memo, a judges page gives a 3-minute path, and the app runs with no key, a Demo key or the Analyst key, saying per feature what is missing. [Build history](https://github.com/Axlnd3r/ListGate#built-during-the-hackathon) · [Refusals](https://listgate.vercel.app/refusals) · [Measurement](https://listgate.vercel.app/measured) · [8 December case](https://listgate.vercel.app/cases/dec-8)

## Limits

The cost model covers constant-product PumpSwap pools. Arbitrage timing is assumed. Bundle tips, the keeper circuit breaker and transfer fees on Token-2022 assets are omitted. Admin or upgrade takeovers, account-validation bugs, order-book spoofing and oracles outside DEX pools are out of scope. ListGate controls resolution and its own buy interface. Direct pm-AMM trading remains possible. A listing match establishes identity, and each sizing estimate depends on the chosen oracle and pool snapshot. [Model limitations](https://github.com/Axlnd3r/ListGate#what-listgate-does-not-catch)

## What’s next

Extend coverage to concentrated-liquidity pools and tokenized stocks outside equity trading hours. Publish verdicts in accounts that Solana programs can read, pilot the gate with a launcher, and automate daily measurement.

[Data provided by CoinGecko](https://www.coingecko.com/en/api). Prior art includes Euler’s oracle risk grading, Chaos Labs’ TWAP risk work, Uniswap Labs’ oracle analysis and Paradigm’s pm-AMM design. [Credits and research references](https://github.com/Axlnd3r/ListGate#credits-and-prior-art)
