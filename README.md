# TenMon

**Before a market lists a long-tail Solana token, TenMon shows what it costs to fake that token's price, compares it with the money the market puts at stake, and publishes the verdict on-chain.**

> Status: in development (started 2026-12-03) for the Solana Perps & Prediction Markets hackathon and the CoinGecko Long Tail hackathon (Trading & Financial Markets track). This README describes the planned product. Each section is updated as features ship. Devnet only. No token. Not financial advice.

## The problem

Perps, lending and prediction markets read a token's price from an oracle. For small tokens, that oracle often reads one thin DEX pool. If pushing that pool costs less than what an attacker can take from the market, the market gets drained.

Example: Solend USDH, 2 Nov 2022. The oracle tracked a single Saber pool. An attacker spent 113k USDC to push USDH from about $1 to about $8.8, borrowed against the inflated collateral, and left $1.26M of bad debt. The pump itself reportedly cost the attacker about 600 USDC net.

Permissionless perps launchers on Solana now price markets straight from DEX pools, with at most a static liquidity floor.

## What TenMon does

1. Finds every pool of a token and the pool the market's oracle actually reads.
2. Computes the capital needed to move that pool by ±5/10/25%: exact for constant-product pools, approximate (and labeled) for concentrated liquidity.
3. Models how the oracle samples (spot, keeper median, TWAP, EMA) and prices three attack scenarios:
   - A. atomic Jito bundle;
   - B. leader window;
   - C. open market against arbitrage.

   The **cheapest** scenario is the headline number. A single number would hide a 100x–1000x spread.
4. Reads the money at stake: perps vaults, lending borrow capacity, prediction-market pots.
5. Gives a verdict (PASS / WARN / FAIL) and a **max safe market size**, with every assumption written down and hashed.
6. Publishes the verdict to a Solana program that any other program can read to refuse an unsafe listing.
7. Runs **gated prediction markets** on the pm-AMM (devnet). Their size is capped by the gate, and they resolve from a manipulation-resistant median.

Every number on screen shows its source, its time or slot, and whether it is exact, approximate or assumed.

## How the CoinGecko API is used

*(Planned; updated as it ships.)*
- On-chain token pools, to discover every Solana pool of a token.
- Pool data and OHLCV, for prices, volatility and charts.
- Second/minute OHLCV across pools of the same token, to **measure how fast arbitrage closes a price gap**. This is the key input of the "open market" scenario.
- Pool trades (idle gaps), holder data, megafilter (a leaderboard of thin pools behind listed markets), WebSocket (live deviation alerts) and derivatives tickers (money at stake on other venues).

Data shown in the app is attributed to CoinGecko.

## How Solana is used

*(Planned; updated as it ships.)*
- Mainnet pool, vault and reserve accounts are read over RPC (read-only).
- An Anchor program on devnet stores each verdict in an account that other programs can read, and emits an event per verdict. That event history is a public track record.
- Gated price markets run on the pm-AMM program (devnet) with burner wallets, so anyone can trade in one tap.
- The attack model is Solana-specific: Jito bundles, leader windows and off-chain keepers.

## Setup

*(Filled in when the first milestone ships.)* Requirements: Node 24, pnpm, WSL Ubuntu for Anchor. Copy `.env.example` to `.env` and fill in your own keys. Never commit `.env`.

## Credits and prior art

TenMon builds on public research from the EVM world: Euler's oracle risk grading and attack simulator (M. Bentley), Chaos Labs' Uniswap v3 TWAP Market Risk app, Uniswap Labs' oracle manipulation analysis, Mackinga et al. (IACR ePrint 2022/445), Müller et al. (arXiv 2606.03548), and Paradigm's pm-AMM (Moallemi and Robinson). These EVM tools are offline today. TenMon aims to be a live, open, per-token version for Solana's long tail.

## Disclaimer

Research tool. Estimates depend on stated assumptions and can be wrong. Devnet only; no real funds; no token. Not financial advice. Not affiliated with or endorsed by Solana Foundation, CoinGecko, PREDICT, Helius, OrbitFlare, Kamino or percolator.
