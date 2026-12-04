# On-chain "prize" fields and long-tail markets on Solana (perps, lending, prediction markets)

Research date: 2026-12-02. All URLs were accessed on 2026-12-02 unless another date is given. Source dates are the dates the page shows (or the date in the URL). "Fetched" = page read directly; "search excerpt" = taken from a search-engine summary of that page and not read in full (lower confidence). Anything without a source is marked UNVERIFIED.

## Q1. Permissionless / long-tail Solana perps: what exists, what is live, which oracle and pool, which fields hold caps/OI/vault, and is there an IDL/SDK?

### Takeaway
"Percolator" is not one product. Toly's repos are an unaudited, educational risk engine plus a wrapper program with no published program ID. Several third-party teams run forks on mainnet. The most relevant is percolator-launch (percolator.trade), which says it uses a DEX pool address as the price source for tokens with PumpSwap/Raydium/Meteora pools. Perk (perk.fund) is a live mainnet Percolator-derived perps venue with a published program ID and SDK. I found no trace of "PerpCore" or of a "Perks" $5k-liquidity listing rule. Drift has the cleanest readable cap field (`amm.max_open_interest`), but after its April 2026 exploit it is relaunching with only the most liquid pairs. Jupiter Perps covers SOL/ETH/BTC only, and Flash Trade shut down in Aug/Sep 2026.

### Cited Findings

**Percolator (Anatoly Yakovenko): reference code, not a deployed product**
- Toly published Percolator design docs on GitHub in October 2025. Coverage at the time described a Router program (collateral, portfolio margin, cross-slab routing) plus per-LP Slab programs. Liquidation was still unfinished — [The Block, 2025-10-20](https://theblock.co/news/defi/2025-10-20-solana-co-founder-anatoly-yakovenko-designing-perps-dex-github-375325); [Cointelegraph](https://cointelegraph.com/news/solana-founder-new-perp-dex-percolator)
- Toly said he was not personally building the venue and invited devs to "steal" the idea — [Decrypt (2025)](https://decrypt.co/345079/solana-co-founder-vibe-codes-hyperliquid-rival). An undated Tekedia article says no full mainnet has launched and that Toly framed the code as a concept test — [Tekedia](https://www.tekedia.com/toly-deploys-percolator-for-onchain-perps-on-solana/)
- Current engine repo (fetched): it describes itself as a "zero-copy perpetual-futures risk-engine library" and "Educational research project. Not production ready. Not audited. Do not use with real funds." The repo "does not define a deployed Solana program, account registry, oracle adapter, or custody layer." Key types are `MarketGroupV16ViewMut` (a fixed asset slab: asset 0 is the base asset, assets 1..N are isolated "source domains") and `PortfolioV16ViewMut`. Repo stats: 574 stars, 2,007 commits, Apache-2.0 — [github.com/aeyakovenko/percolator](https://github.com/aeyakovenko/percolator)
- Wrapper program `percolator-prog` (fetched; newest dated item 2026-09-13). README says "FOR EDUCATIONAL PURPOSES ONLY". No program ID or cluster is listed — [github.com/aeyakovenko/percolator-prog](https://github.com/aeyakovenko/percolator-prog)
  - Market creation: `InitMarket` creates the market group, initializes asset 0, binds the collateral mint and makes the signer `marketauth`. Assets 1..N are added via `UpdateAssetLifecycle`. If the create fee is nonzero, anyone can add an asset by paying it, and the fee goes to asset-0 insurance. If the fee is zero, only `marketauth` can add assets.
  - Oracle modes: Pyth feed (`index_feed_id`, stale updates rejected), composite feeds of up to 3 legs (`oracle_leg_flags`, `unit_scale`), hybrid after-hours fallback to an EWMA mark, `AuthMark` (authority pushes the mark: `ConfigureAuthMark`/`PushAuthMark`) and `EwmaMark` (internal mark, no external feed). DEX pool (PumpSwap/Raydium) sources are not mentioned in the README.
  - Field names in the README: `oi_eff_long_q`, `oi_eff_short_q` (effective OI per side), `max_price_move_bps_per_slot`, `max_abs_funding_e9_per_slot`, `max_staleness_secs`, `trade_fee_base_bps`, `maintenance_fee_per_slot`, `RiskParams.h_min/h_max`, and per-asset authorities (`asset_admin`, `insurance_authority`, `oracle_authority`). The vault is an SPL token account owned by the PDA `["vault", market_group_pubkey]`.
  - No max-OI or max-position cap field is named. There is no `SetOraclePriceCap` instruction; the closest is `max_price_move_bps_per_slot`. Capacity: about 5,492 assets fit in a 10 MiB slab (1,909 bytes per asset). The only sibling repo linked is `percolator-match` (the matcher). No IDL, SDK or CLI is linked.
- Older ABI (crate `percolator-engine` 1.0.0 / "percli", fetched) gives a byte-exact market account layout:
  - `[0..8)` discriminator `b"percmrk"` plus a version byte. `[8..176)` is a 168-byte Borsh `MarketHeader`: `authority` @8, `mint` @40, `oracle` (a Pyth `Price` account) @72, `matcher` @104, `pending_authority` @136, `bump` @168, `vault_bump` @169. `RiskEngine` state follows from byte 176.
  - Init params (`RiskParamsInput`): `warmup_period_slots`, `maintenance_margin_bps`, `initial_margin_bps`, `trading_fee_bps`, `max_accounts`, `liquidation_fee_bps`, `min_initial_deposit`, `insurance_floor`, and others.
  - Vault PDA `[b"vault", market]`, market PDA `[b"market", authority]`. No OI cap field is documented.
  - — [docs.rs percolator-engine 1.0.0 ABI.md](https://docs.rs/crate/percolator-engine/1.0.0/source/ABI.md). Note: the crate author/repo was not shown, so its relation to Toly's repo is UNVERIFIED.

**Percolator forks live on mainnet (third-party)**
- percolator-launch (dcccrypto), fetched:
  - The app says "anyone can launch a perpetual futures market for any Solana token in one click", with "No approvals, no gatekeepers."
  - Mainnet rent deposit is 0.45 / 1.8 / 7 SOL for 256 / 1,024 / 4,096 trader slots. Rent is recoverable when the market is closed.
  - Oracle modes:
    - Admin Oracle: "Market creator pushes prices manually". This is the default when a token has no DEX pool.
    - Pyth: feed ID set at creation.
    - "DexScreener / Jupiter (mainnet): Auto-detected for tokens with DEX pools on PumpSwap, Raydium, or Meteora … the pool address is used as the price source."
    - "Hyperp EMA (oracle keeper)" is listed for devnet.
  - Up to 20x leverage, a per-market insurance fund, vAMM liquidity from a matcher program, and an off-chain crank for funding and liquidations.
  - — [percolator-launch.vercel.app/guide](https://percolator-launch.vercel.app/guide)
- Repo `dcccrypto/percolator-launch` (fetched):
  - Next.js front end for percolator.trade (mainnet) and play.percolator.trade (devnet).
  - It uses the SDK `@percolatorct/sdk`. Program IDs live in `app/lib/program-ids.ts` and must match the SDK defaults; the README warns that "Devnet programs get redeployed."
  - Sibling repos: `dcccrypto/percolator` (engine), `dcccrypto/percolator-prog` (wrapper), and a `percolator-sdk` TypeScript SDK.
  - A file named `market-mainnet-2026-04-12T21-38-36-185Z.json` suggests mainnet markets existed by April 2026.
  - The repo has a `Dockerfile.oracle-keeper`, so pool prices may be pushed by a keeper rather than read on-chain. Whether the pool read is on-chain or keeper-pushed is UNVERIFIED.
  - — [github.com/dcccrypto/percolator-launch](https://github.com/dcccrypto/percolator-launch)
- Another fork site describes a "lab mode" mainnet with one active market, an audit pending, and status last updated May 2026. Search excerpt only; UNVERIFIED — [tg-percolator-trade-com.pages.dev](https://tg-percolator-trade-com.pages.dev/)
- A fork called "Percolate", seen on a third-party GitHub mirror, calls Perk "the first live implementation of Percolator". Search excerpt; UNVERIFIED — [gh.ali360.cloudns.ch/Maxiinreanimate/Percolate](https://gh.ali360.cloudns.ch/Maxiinreanimate/Percolate)

**Perk (perk.fund): live mainnet, Percolator-derived**
- Site (fetched): "Perk Perpetuals running on Solana mainnet." It offers long/short on any SPL token, up to 20x, a vAMM, ADL plus an insurance fund, and a risk engine adapted from Percolator. It says pricing uses Pyth. Market-creation cost and liquidity minimums are not stated — [perk.fund](https://perk.fund)
- Repo (fetched):
  - Mainnet program ID `3L72e4b8wKJ8ReMpLUeXxVNrRGpiK6m4VYxeSnecpNW2`. SDK `@perk/sdk` lives in `sdk/`.
  - `Anchor.toml` is present, so it is an Anchor project, but no IDL path is stated.
  - Oracle: "PerkOracle", which aggregates Jupiter and Birdeye data, is maintained by a cranker and supports permissionless initialization.
  - vAMM is x*y=k. No admin approval is needed to create a market, and the creator picks USDC/USDT/PYUSD as collateral.
  - Market struct fields (OI caps, k, insurance) are not listed in the README.
  - — [github.com/kai-builds-ai/perk-protocol-public](https://github.com/kai-builds-ai/perk-protocol-public)
  - CONFLICT: the site says Pyth while the repo says PerkOracle (Jupiter+Birdeye). Possibly Pyth for majors and PerkOracle for long-tail; UNVERIFIED.
- Creator earns "10% of all trading fees on that market forever"; markets are created "in one transaction" — [Solflare PERK token page](https://www.solflare.com/prices/perk/F8Pz2mx7V8exRkBNFzvpkZAwjNPxWPGqzYJL2ckrpump/) (third-party listing). "One-click market creation (just 1 SOL)", vAMM and Pyth — [Threadreader thread](https://threadreaderapp.com/thread/2042970475110818164). Social post; UNVERIFIED.
- docs.perk.fund returned an HTTP 307 redirect and perk.fund/docs a 404, so the official listing rules could not be read.

**"PerpCore" and "Perks"**
- Searches for "PerpCore" returned no Solana perps product — [search, 2026-12-02; no relevant result]. UNVERIFIED that it exists under that name.
- No source found for a "Perks" platform with a "$5k pool liquidity" listing rule. The nearest matches are Perk (above, no liquidity minimum stated) and OpenPerps, described as "a permissionless perp exchange on Solana, for any token with a DEX pool" — [Bitget DApp Store listing for OpenPerps](https://web3.bitget.com/dapp/openperps-33130) (aggregator, low reliability; no docs or oracle details found).

**Other 2025–2026 long-tail / permissionless perps**
- Arqen Perps (live 2026-09-02):
  - 20 long-tail community-token markets: ANSEM, MANIFEST, ARQ, GTA6, TROLL, MANLET, MEMECOIN, CATE, USELESS, SAHUR, HODL, BUTTCOIN, CUPSEY, BULLSHIT, STONK, CHILLHOUSE, NEST, JOTCHUA, BEAVER, ZARA.
  - Each market has an isolated, community-funded pool that takes the other side of trades. 30% of the pool is held in reserve, no token may exceed 10% of total pool value in active positions, and total deployment is capped at 60%.
  - At launch the ANSEM market showed $50 backing, $250 capacity and a $20 max position, with up to 10x leverage.
  - Oracle, program ID and repo are not given. Docs: docs.arqen.trade.
  - — [Solana Compass, 2026-09-03](https://solanacompass.com/news/arqen-perps-goes-live-on-solana-with-20-long-tail-markets-and-community-funded-isolated-pools)
- BULK (BulkTrade) BIP-1 is described as permissionless, deployer-owned perp markets introduced on July 28 (year not shown in the excerpt) — [Crypto Briefing](https://cryptobriefing.com/bulktrade-launches-solana-perps-exchange/). Eligibility is described as "any token with a Pyth oracle" — [builtonbulk.pages.dev](https://builtonbulk.pages.dev/permissionless-perps-explained) (affiliate page; search excerpt).
  - Implication: Pyth-only eligibility excludes most DEX-only long-tail tokens. Sources conflict on whether BIP-1 is live, and no primary spec was found. UNVERIFIED.
- "All Perps" describes long/short markets on less-established tokens with its "Solana contract coming soon" (pre-launch) — [allperps-site.pages.dev](https://allperps-site.pages.dev/) (search excerpt).
- Solana Foundation perps initiative (June 2026): it backs perps that are fully onchain, use an orderbook/RFQ (not an AMM), are Solana-first and open-source. It names Drift and Phoenix; long-tail or permissionless markets are not discussed — [Solana Compass, 2026-06-03](https://solanacompass.com/news/solana-foundation-backs-fully-onchain-perpetuals-push-to-challenge-hyperliquid). (solana.com/news/build-onchain-perps, dated 2026-06-01, returned HTTP 429.)

**Drift (protocol-v2)**
- `PerpMarket` is `#[account(zero_copy(unsafe))]` and `#[repr(C)]`. Cap and size fields:
  - `perp_market.amm.max_open_interest: u128`
  - `amm.base_asset_amount_long: i128` / `amm.base_asset_amount_short: i128` (current OI per side)
  - `amm.oracle: Pubkey` and `amm.oracle_source: OracleSource`
  - `amm.order_step_size`, `margin_ratio_initial`, `margin_ratio_maintenance`
  - `contract_tier`, `status`
  - `pnl_pool: PoolBalance { scaled_balance, market_index }`
  - `insurance_claim { max_revenue_withdraw_per_period, quote_max_insurance }`
  - `OracleSource` variants: Pyth, PythStableCoin, Pyth1K, Pyth1M, Switchboard, SwitchboardOnDemand, QuoteAsset, Prelaunch, PythPull, PythStableCoinPull, Pyth1KPull, Pyth1MPull, PythLazer, PythLazer1K, PythLazer1M, PythLazerStableCoin.
  - — [drift-labs/protocol-v2 perp_market.rs](https://raw.githubusercontent.com/drift-labs/protocol-v2/master/programs/drift/src/state/perp_market.rs) (fetched, master branch)
- Pre-launch markets: the oracle price is a mark-price TWAP (no spot reference), max leverage is 3x, and the market converts to a regular perp after TGE once a reliable oracle exists — [Drift, "What are Pre-Launch Markets?"](https://www.drift.trade/updates/introducing-pre-launch-markets) (undated; search excerpt).
- April 1, 2026 exploit, about $285M (Drift itself cites $295M):
  - The attacker gained admin control, disabled oracle-validity and circuit-breaker protections, listed a fake token "CVT" with an attacker-controlled Switchboard feed and maximum collateral weight, and deposited CVT valued at about $1 each. CVT reportedly had only about $500 of liquidity.
  - — [Halborn](https://www.halborn.com/blog/post/explained-the-drift-hack-april-2026); [airdropalert](https://airdropalert.com/blogs/drift-exploit-explained/) (search excerpts). Root cause is described differently across sources: "two multisig private keys" vs "compromised admin key" — [KuCoin flash](https://www.kucoin.com/news/flash/drift-protocol-suffers-285m-hack-via-stolen-admin-key)
  - Attribution: DPRK-affiliated actor, confirmed by Mandiant — [Drift recovery plan](https://www.drift.trade/updates/recovery-plan-for-affected-users)
- Relaunch status:
  - Tether committed up to $127.5M (about $150M with other partners), and the exchange is to relaunch as a "USDT-based perpetual exchange" — [The Block, 2026-04-16](https://www.theblock.co/news/ecosystems/2026-04-16-drift-127-million-tether-recovery-pivots-circle-usdc-usdt-280-million-exploit-397735); [Drift recovery update, 2026-06-03](https://www.drift.trade/updates/drift-recovery-update-june-3-2026)
  - Collateral and perp markets are "narrowed to the most popular and liquid pairs" — [Drift recovery plan](https://www.drift.trade/updates/recovery-plan-for-affected-users) (search excerpt)
  - Recovery claims opened with about 1% initial payouts — [The Block, 2026-10-02](https://www.theblock.co/news/ecosystems/2026-10-02-drift-opens-exploit-recovery-claims-initial-payouts-just-over-1-user-losses-417581)
  - No source found confirming that trading is live again as of December 2026.

**Jupiter Perps (majors only)**
- JLP custodies are SOL, ETH, BTC (plus USDC, USDT, JupUSD), with custody accounts SOL `7xS2gz2bTp3fwCC7knJvUWTEU9Tycczu6VhJYKgi1wdz`, ETH `AQCGyheWPLeo6Qp9WpYS9m3Qj479t7R636N9ey1rEjEn`, BTC `5Pv3gM9JrFFH883SWAhvJC9RPYmo8UNxuFtv5bMMALkm`.
  - Size fields: `assets.owned`, `assets.locked`, `assets.guaranteedUsd`, `assets.globalShortSizes`. Oracle field: `dovesAgOracle`.
  - Oracle: Edge by Chaos Labs is primary, with Chainlink and Pyth as verification/fallback.
  - "Beta" markets (e.g., stocks priced by Chainlink) use a separate orderbook model with tiered notional caps.
  - Field-level account docs: developers.jup.ag/docs/perps.
  - — [Jupiter Perps technical reference](https://docs.jup.ag/user-docs/trade/perps/technical-reference) (undated)

**Flash Trade: shut down**
- New trades and deposits stopped on 2026-08-31 and all positions were closed on 2026-09-02. Flash Trade was Pyth-priced and pool-based (FLP) — [Solana Compass project page](https://solanacompass.com/projects/flash-trade) (search excerpt). A June 2026 podcast noted an expansion into equities, commodities and FX — [Lightspeed, 2026-06-16](https://solana.com/podcasts/lightspeed/episodes/flash-trade-is-reinventing-perps-on-solana-anas-khader-2026-06-16)

### Inferences
- For a "prize" number on Percolator-family markets, the most robust on-chain read is the SPL token balance of the vault PDA (`["vault", market]` / `["vault", market_group]`) via `getTokenAccountBalance`. It needs no IDL and survives layout churn. OI per side (`oi_eff_long_q` / `oi_eff_short_q`) needs the version-specific slab layout or `@percolatorct/sdk`.
- Percolator-family slabs are not standard Anchor accounts: percli uses a custom `percmrk` discriminator plus a Borsh header, and the v16 wrapper uses header + config + engine. An Anchor IDL decoder will not work, so a pinned SDK or hand-written parser per version is required. Devnet IDs change on redeploy.
- The percolator-launch "pool address as price source" mode is the closest match to the meter's thesis ("cost to push a DEX pool = cost to push the perp oracle"). Whether that price is read on-chain from pool reserves or pushed by an off-chain keeper (a `Dockerfile.oracle-keeper` exists) changes the attack model and must be verified in `dcccrypto/percolator-prog`.
- Perk's PerkOracle (Jupiter + Birdeye, crank-pushed) means the manipulation target is the aggregator's view of DEX pools, not one pool. Cost-to-manipulate there is roughly the cost of moving the deepest pools Jupiter routes through.
- Drift's fields are the cleanest (`amm.max_open_interest` is a direct OI cap). However, the post-exploit relaunch restricts markets to liquid pairs, so Drift is now a weak long-tail demo target. The CVT exploit (a fake token with about $500 liquidity valued by an attacker-chosen feed) is a strong motivating case study for the meter.

### Gaps
- Mainnet program IDs for percolator.trade / percolator-launch: not shown in the README (stored in `app/lib/program-ids.ts` and the `@percolatorct/sdk` defaults). Not fetched.
- Whether Toly's own `percolator-prog` has any mainnet deployment: no source found. The repo says it does not define a deployed program.
- Perk Market struct fields (OI caps, k, insurance), IDL location, and liquidity minimum for listing: docs inaccessible (307/404).
- PerpCore and the "Perks $5k" rule: no source found under these names. The user may have a different spelling or a private source.
- Not researched for lack of budget: Adrena (Scope still has an `AdrenaLp` oracle type, so it likely still exists), Zeta/Bullet, Raydium perps, and pump.fun-attached perps. No source checked.
- Drift program ID `dRiftyHA39MWEi3m9aunc5MzRF1JYuBsbn6VPcn33UH`, Jupiter Perps program `PERPHjGBqRHArX4DySjwM6UJHiR3sWAatqfdBS2qQJu`, and SDK `@drift-labs/sdk`: from prior knowledge, not re-verified in this session — UNVERIFIED.

## Q2. Long-tail lending: which Solana lenders accept long-tail/memecoin collateral, which oracle and pool they use, and which on-chain fields hold caps/LTV?

### Takeaway
Two lenders combine permissionless isolated markets, readable cap fields and oracle choice: Kamino Lend v2 (curator-created markets) and marginfi/Project 0 (permissionless "Arena" banks for new tokens). Kamino's Scope oracle can price directly from Orca Whirlpool, Raydium CLMM and Meteora DLMM pool accounts, with TWAP variants. Both programs use zero-copy accounts with documented field names (Kamino `deposit_limit`, `borrow_limit`, `loan_to_value_pct`; marginfi `deposit_limit`, `borrow_limit`, `asset_weight_init`, `total_asset_value_init_limit`, `oracle_setup`). Save permissionless pools exist on paper; Rain.fi appears wound down.

### Cited Findings

**Kamino Lend (klend) + Scope**
- `Reserve` is `#[account(zero_copy)]` and `#[repr(C)]`. Fields:
  - `config.deposit_limit: u64`, `config.borrow_limit: u64`
  - `config.loan_to_value_pct: u8`, `config.liquidation_threshold_pct: u8`, `config.borrow_factor_pct: u64`
  - `config.status: u8`, `config.elevation_groups: [u8; 20]`
  - `config.borrow_limit_outside_elevation_group`, `config.borrow_limit_against_this_collateral_in_elevation_group: [u64; 32]`
  - `config.deposit_withdrawal_cap` / `config.debt_withdrawal_cap` (`WithdrawalCaps { config_capacity, current_total, last_interval_start_timestamp, config_interval_length_seconds }`)
  - `liquidity.total_available_amount: u64`, `liquidity.borrowed_amount_sf: u128`, `liquidity.market_price_sf: u128`, `liquidity.market_price_last_updated_ts`
  - — [klend reserve.rs](https://raw.githubusercontent.com/Kamino-Finance/klend/master/programs/klend/src/state/reserve.rs) (fetched)
- Oracle config per reserve: `config.token_info` = `TokenInfo { name, heuristic { lower, upper, exp }, max_twap_divergence_bps, max_age_price_seconds, max_age_twap_seconds, scope_configuration { price_feed, price_chain, twap_chain }, switchboard_configuration { price_aggregator, twap_aggregator }, pyth_configuration { price }, block_price_usage }` — [klend token_info.rs](https://raw.githubusercontent.com/Kamino-Finance/klend/master/programs/klend/src/state/token_info.rs) (fetched)
- Scope `OracleType` includes direct DEX-pool readers `OrcaWhirlpoolAtoB/BtoA`, `RaydiumAmmV3AtoB/BtoA` and `MeteoraDlmmAtoB/BtoA`. It also has TWAP types `ScopeTwap1h/8h/24h/7d`, combinators (`MostRecentOf`, `CappedMostRecentOf`, `CappedFloored`, `MultiplicationChain`, `Conditional`), `PythLazer`/`PythLazerEMA`, the Chainlink family, `RedStone`, `JupiterLpFetch`, `AdrenaLp` and `FlashtradeLp`. No `PumpSwap` or plain `Pyth` variant appears in the match arms — [Kamino-Finance/scope oracles/mod.rs](https://raw.githubusercontent.com/Kamino-Finance/scope/master/programs/scope/src/oracles/mod.rs) (fetched)
- Kamino v2 lets outside "curators" create isolated markets "each with its own assets, price feeds and limits", and vaults allocate across markets — [Allez Labs, "Inside Kamino V2"](https://allezlabs.substack.com/p/inside-kamino-v2) (search excerpt); [Kamino docs: permissioned markets](https://kamino.com/docs/curators/markets/permissioned-markets)
- Kamino's collateral base is mainly LSTs, stablecoins, cbBTC and RWAs, with no memecoins listed. Spot Leverage offers "selected memecoins" — [DefiLlama Kamino analytics](https://defillama.com/pro/kamino-finance-analytics-5vud3z) (search excerpt)

**marginfi v2 / Project 0 (P0)**
- The repo README heading reads "Project 0 (P0): Built on the Marginfi v2 Program". All assets on app.0.xyz sit in one foundation-overseen group. Switchboard is typically used, Pyth is supported, and some banks use a fixed price. The repo contains `idls` and `idls-complete` directories — [github.com/mrgnlabs/marginfi-v2](https://github.com/mrgnlabs/marginfi-v2) (fetched)
- `Bank` is zero-copy under the `anchor` feature and asserted at 3,904 bytes. Fields: `mint`, `group`, `liquidity_vault`, `asset_share_value`, `total_asset_shares`, `total_liability_shares` (`WrappedI80F48`).
  - `config.operational_state` values: Paused, Operational, ReduceOnly, KilledByBankruptcy, ReduceOnlyWithBorrowingPower, CircuitBroken.
  - `OracleSetup` (u8, 0–28): None, PythLegacy*, SwitchboardV2*, PythPushOracle, SwitchboardPull, StakedWithPythPush, KaminoPythPush, KaminoSwitchboardPull, Fixed, DriftPythPull, DriftSwitchboardPull, SolendPythPull, SolendSwitchboardPull, FixedKamino, FixedDrift, JuplendPythPull, JuplendSwitchboardPull, FixedJuplend, Scope, PythMSOL, KaminoMSOL, JuplendMSOL, PythLST, KaminoLST, JuplendLST, PTPyth, PTFixed, ScopeKamino, ScopeJuplend. (*deprecated)
  - — [marginfi-v2 type-crate bank.rs](https://raw.githubusercontent.com/mrgnlabs/marginfi-v2/main/type-crate/src/types/bank.rs) (fetched)
- `BankConfig` fields:
  - `deposit_limit: u64` (native units, 0 = no limit), `borrow_limit: u64` (0 = no limit)
  - `asset_weight_init` / `asset_weight_maint`, `liability_weight_init` / `liability_weight_maint` (I80F48)
  - `total_asset_value_init_limit: u64` (USD, UI units)
  - `oracle_max_age: u16` (seconds), `oracle_max_confidence: u32`
  - `risk_tier` (Collateral | Isolated), `oracle_setup`, `oracle_keys: [Pubkey; MAX_ORACLE_KEYS]`
  - — [marginfi-v2 type-crate bank_config.rs](https://raw.githubusercontent.com/mrgnlabs/marginfi-v2/main/type-crate/src/types/bank_config.rs) (fetched)
- The Arena: a leveraged trading venue for new Solana tokens built on isolated permissionless banks. Anyone can create a bank via app, CLI or TS SDK and choose "the tokens, parameters of pool and oracles". Arena banks are separate from the main mrgnlend pool — [mrgn substack "Welcome to the Arena"](https://mrgn.substack.com/p/welcome-to-the-arena); [Bankless](https://www.bankless.com/marginfi-launches-new-lending-platform-the-arena) (search excerpts; 2025)
- The standalone marginfi dApp was deprecated and redirected to Project 0; the program remains live on mainnet (search excerpt, source page not identified). DefiLlama labels "marginfi Lending" as Deprecated — [DefiLlama](https://defillama.com/protocol/marginfi-lending). Headline only: withdrawal delays, with the founder calling the Arena a "small beta" — [Blocmates](https://www.blocmates.com/news-posts/defi-drama-on-solana-withdrawal-delays-spark-user-frustration-as-founder-calls-the-arena-small-beta)
- P0 docs: "Each Bank has an oracle … The Group admin is responsible for picking and maintaining the Oracle"; confidence intervals above 5% may be clamped or the transaction aborted — [docs.0.xyz getting started](https://docs.0.xyz/docs/getting-started) (search excerpt)

**Save (ex-Solend)**
- Permissionless pools: "Anyone can create a lending pool for any Solana token". The creator earns 20% of origination fees. Older docs list a 100 SLND creation fee; current applicability is UNVERIFIED — [Solend docs: permissionless pools](https://docs.solend.fi/permissionless-pools/introduction) (search excerpt; docs are Solend-era). Rebranded to Save in July 2024 alongside dumpy.fun, a memecoin shorting product — [Decrypt](https://decrypt.co/241709/solend-save-rebrand-susd-savesol-dumpy-fun)

**Rain.fi**
- Described as acquired by Jupiter and wound down; the app has shut down and the team builds Jupiter Offerbook — [Solana Compass: RainFi](https://solanacompass.com/projects/rainfi). This conflicts with a directory showing 100% uptime — [MadeOnSol](https://madeonsol.com/tools/rain-fi). The SDK `@rainfi/sdk` exists — [unpkg](https://app.unpkg.com/@rainfi/sdk@1.3.44/files/README.md)

### Inferences
- A Kamino reserve whose `scope_configuration.price_chain` points at a Scope entry of type `OrcaWhirlpool*`, `RaydiumAmmV3*` or `MeteoraDlmm*` is a true "DEX-pool oracle". The meter can then read the exact pool and compute the cost to move it. A `ScopeTwap*` in `twap_chain` with `max_twap_divergence_bps` adds resistance, which the meter should model (cost to sustain a move for the TWAP window).
- Lending "prize" ≈ `min(borrow headroom of other assets in the market, deposit_limit × price × LTV)`. For Kamino: `borrow_limit − borrowed_amount_sf/2^60` (sf = scaled fraction, UNVERIFIED scale constant) and `total_available_amount` of borrowable reserves. For marginfi: `deposit_limit`, `total_asset_value_init_limit` (USD cap on collateral value counted for borrowing) and the other banks' `liquidity_vault` balances.
- marginfi `total_asset_value_init_limit` is effectively a built-in manipulation-prize cap. It limits how much USD value of an inflated collateral counts toward borrowing, so it should be a first-class meter input.
- Both Kamino and marginfi are zero-copy Anchor programs. `getProgramAccounts` with a `dataSize` filter (marginfi Bank = 3,904 + 8 discriminator, UNVERIFIED) or a discriminator `memcmp`, then decoding with the Anchor IDL / SDK, enumerates all reserves/banks without manual input.

### Gaps
- Whether any live Kamino v2 market currently lists a memecoin/pump token with a DEX-pool Scope price: not verified (no market list fetched).
- Whether Arena banks are still live in late 2026, and how many exist: not verified.
- Jupiter Lend and Loopscale: not researched (budget). No sourced claims about long-tail collateral or oracle setup.
- Program IDs from prior knowledge, not verified this session — UNVERIFIED: klend `KLend2g3cP87fffoy8q1mQqGKjrxjC8boSyAYavgmjD`, marginfi `MFv2hWf31Z9kbCa1snEPYctwafyhdvnV7FZnsebVacA`.
- SDK names from prior knowledge — UNVERIFIED: `@kamino-finance/klend-sdk`, `@mrgnlabs/marginfi-client-v2`. A marginfi TS SDK docs page exists — [marginfi TS SDK docs](https://marginfi-v2-docs-64o71wfiu-mrgn.vercel.app/ts-sdk) (search result).
- Exact `RESERVE_SIZE` and the `_sf` fixed-point scale: not shown in the fetched excerpt.

## Q3. Prediction markets on token prices: which Solana programs create markets on long-tail token prices, and are pot size and resolution source readable on-chain?

### Takeaway
I found no live Solana prediction market that systematically creates price markets on long-tail tokens with an on-chain DEX-pool resolution price. Triad's on-chain "Fast Markets" cover only BTC/ETH/SOL, resolved by Pyth. PumpMarket runs pump.fun "graduation" markets (parimutuel SOL pots) and only plans price markets. Its resolution uses off-chain data providers. Kalshi/DFlow tokenized markets and Polymarket-in-pump.fun settle off-chain. Prediction markets are therefore a weak source for the meter's "prize" today.

### Cited Findings
- Triad (Triadmarkets):
  - TS SDK `@triadxyz/triad-protocol` v4.1.8 can fetch markets by ID and create markets with question, timing, fee and starting price — [pkgstats @triadxyz/triad-protocol](https://www.pkgstats.com/pkg:@triadxyz/triad-protocol)
  - It is an Anchor program — [Triad integration guide (Notion)](https://helix-toque-683.notion.site/Docs-para-integra-o-2fe0e3d770f28083b969eabf1114126f)
  - Fast Markets are hourly on BTC, ETH, SOL and resolved with Pyth; USDC is staked on binary outcomes — [Solana Compass: Triad](https://solanacompass.com/projects/triad) (search excerpts)
- PumpMarket:
  - Live on mainnet; markets on whether a new Pump.fun token "graduates" within 1 hour. Anyone can create a market on a new token, and stakes are a parimutuel SOL pool.
  - Price-decline, market-cap and volume markets are planned.
  - Resolution is "anchored to objective on-chain state changes", verified during devnet via Bitquery/Helius/Birdeye. No program ID is given.
  - — [Cointelegraph sponsored press release, 2026-02-26](https://cointelegraph.com/press-releases/pumpmarket-brings-prediction-markets-to-pump-fun-build-in-public-hackathon)
- Melee Markets: permissionless creator-launched markets ("under a minute, no centralized approval"). Pricing is described as either bonding-curve or "Parimutuel Market Maker", and sources conflict — [Solana Compass: Melee](https://solanacompass.com/projects/melee-markets); [Binance Square post](https://www.binance.com/ar/square/post/351501437770306) (search excerpts)
- Hxro parimutuel: SDK `@hxronetwork/parimutuelsdk` (`ParimutuelWeb3` maps to program instructions) — [npm](https://npmjs.com/package/@hxronetwork/parimutuelsdk). Reported rebrand to ODDSFi between March and September 2026 — [RootData](https://www.rootdata.com/projects/detail/oddsfi?k=MzAyNg%3D%3D) (search excerpt). Market list (historically SOL/BTC/ETH) not verified for 2026.
- Kalshi launched tokenized prediction markets on Solana — [CoinGape, 2025-12-02](https://coingape.com/kalshi-launches-tokenized-prediction-markets-on-solana). DFlow prediction markets API — [Solana news, 2025-12-01](https://solana.com/news/dflow-prediction-markets-api)
- Pump.fun's app added Polymarket markets (not Solana-native) — [Solana Compass](https://solanacompass.com/news/pumpfun-adds-polymarket-prediction-markets-to-its-mobile-app). "World" launched inside Phantom — [KuCoin flash](https://www.kucoin.com/news/flash/solana-native-prediction-market-world-launches-in-phantom-s-20m-user-wallet) (headline only)
- Hedgehog is positioned as permissionless on-chain creation and resolution — [Solana Compass / Unlayered](https://solanacompass.com/learn/Unlayered/hedgehog-what-next-for-prediction-markets). Current status not verified.
- Hackathons: Solana Foundation "Prediction Markets Hack" offers $30,000 to the top 3 (SF prizes $15k / $10k plus a $5k bounty pool; partner prizes "coming soon") — [solana.com/prediction-markets-hack](https://solana.com/prediction-markets-hack) (search excerpt; direct fetch returned HTTP 429)
  - hackathons.solana.com launched on September 11, and a Perps & Prediction Markets hackathon ($100k) was slated to open September 18 — [Solana Compass](https://solanacompass.com/news/solana-foundation-launches-hackathonssolanacom-a-self-serve-builder-competition-hub) (search excerpt; year not shown)
  - A sidebar headline mentions a "$51K Solana perps and prediction markets hackathon" with Superteam and CoinGecko (Dec 01) — [Solana Compass sidebar](https://solanacompass.com/news/solana-foundation-backs-fully-onchain-perpetuals-push-to-challenge-hyperliquid). Partner/resource list not found.

### Inferences
- For prediction markets, the readable "prize" is the parimutuel pool token account (or market account total) when the program is on-chain (Triad, Hxro, PumpMarket). The resolution source is Pyth (majors) or off-chain indexers (PumpMarket), not a DEX pool. Pump.fun graduation markets are indirectly manipulable by buying into the bonding curve, which is a separate "cost to push" model from oracle manipulation.
- If the meter needs a prediction-market example on a long-tail token, the realistic option is one the team creates on its own demo, not an existing third-party market.

### Gaps
- No program IDs found for Triad, PumpMarket or Melee in sources read. No pm-AMM bounty project list found, because the hackathon resource page was rate-limited (429).
- Jupiter's prediction product, "Space", "Path" and the DFlow on-chain account model: not researched (budget).
- Whether any 2026 Solana program resolves markets from a DEX pool price: no source found.

## Q4. Can a script enumerate all markets and read cap/size fields without manual input? Gotchas

### Takeaway
Yes for Drift, Kamino and marginfi: documented zero-copy Anchor accounts, IDLs or SDKs, and `getProgramAccounts` with discriminator/size filters. It is partly possible for Percolator forks and Perk: an SDK exists, but layouts are custom and version-churned, and the vault token balance is the safe fallback. It is not currently possible for Arqen, OpenPerps and PumpMarket, which have no program ID or docs.

### Cited Findings
- Drift `PerpMarket` is `zero_copy(unsafe)`, so fields are at fixed offsets and the IDL describes the struct — [perp_market.rs](https://raw.githubusercontent.com/drift-labs/protocol-v2/master/programs/drift/src/state/perp_market.rs)
- Kamino `Reserve` is `zero_copy` with a compile-time size assertion (`RESERVE_SIZE`) — [reserve.rs](https://raw.githubusercontent.com/Kamino-Finance/klend/master/programs/klend/src/state/reserve.rs)
- marginfi `Bank` is zero-copy (anchor feature) at 3,904 bytes, and the repo ships `idls/` and `idls-complete/` — [bank.rs](https://raw.githubusercontent.com/mrgnlabs/marginfi-v2/main/type-crate/src/types/bank.rs); [repo](https://github.com/mrgnlabs/marginfi-v2)
- percli market accounts:
  - Discriminator `percmrk` + version byte; legacy v0.9 accounts use `0x74` and need migration.
  - "Don't assume the total account length is 8 + 168 + E", because migrated accounts keep a larger allocation.
  - Engine field offsets are not documented.
  - — [percolator-engine ABI.md](https://docs.rs/crate/percolator-engine/1.0.0/source/ABI.md)
- percolator-launch pins program IDs to `@percolatorct/sdk` defaults and warns devnet programs get redeployed — [dcccrypto/percolator-launch](https://github.com/dcccrypto/percolator-launch)
- Perk ships `@perk/sdk` and `Anchor.toml`, mainnet program `3L72e4b8wKJ8ReMpLUeXxVNrRGpiK6m4VYxeSnecpNW2` — [perk-protocol-public](https://github.com/kai-builds-ai/perk-protocol-public)
- Jupiter Perps custody accounts are a fixed, documented list (6 custodies) — [Jupiter technical reference](https://docs.jup.ag/user-docs/trade/perps/technical-reference)
- PumpSwap program ID `pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA` (useful for reading pool reserves for the cost side) — [Solana Tracker docs](https://docs.solanatracker.io/guides/pumpfun-amm.md) (search excerpt; verify against pump.fun official sources)

### Inferences
- Gotchas (general Solana knowledge, not sourced in this session; treat as guidance):
  - Public RPC endpoints often reject or throttle unfiltered `getProgramAccounts` on big programs such as Drift (millions of User accounts). Always filter by the 8-byte Anchor discriminator (`memcmp` at offset 0) and/or `dataSize`, or use a paid RPC / indexer.
  - Zero-copy structs contain `u128`/`i128` and fixed-point (`_sf`, I80F48) fields. Decode with the SDK or exact IDL to avoid misreading scale.
  - Anchor IDLs may be on-chain (`anchor idl fetch <programId>`) or only in the repo. Version drift between the deployed program and the repo IDL is common after upgrades, so pin to the deployed version.
  - Percolator-family slabs are large (up to 10 MiB). Fetch them with `getAccountInfo` per market, not in bulk, and use `dataSlice` to read only the header and config where possible.
- A version-agnostic "prize" fallback works across all pool-based venues: read the SPL token balance of each market's vault, reserve supply vault, `liquidity_vault` or custody token account. This gives a hard upper bound on extractable funds without parsing protocol state.

### Gaps
- Not verified this session which of these programs have an on-chain IDL account (needed for IDL-less decoding).
- Rate-limit specifics for particular RPC providers: not researched.

## Q5. Which platforms are the best demo targets (live, long-tail tokens, readable fields, DEX-pool oracle)?

### Takeaway
Best fit: (1) the percolator-launch / percolator.trade fork, the only live venue found whose docs say a DEX pool address is the long-tail price source; (2) Perk, a live mainnet long-tail perps with a known program ID and SDK, priced by a Jupiter/Birdeye aggregate; (3) Kamino Lend v2 with Scope DEX-pool oracle types, which has the best-documented cap fields. marginfi/P0 Arena is a strong lending candidate if still live. Drift has ideal fields but is now majors-only post-exploit. Use the Drift CVT exploit as the narrative, not as the live target.

### Cited Findings
- percolator-launch: mainnet market creation for any token, "the pool address is used as the price source" for PumpSwap/Raydium/Meteora tokens, and admin-oracle fallback when no pool exists — [guide](https://percolator-launch.vercel.app/guide)
- Perk: mainnet, any SPL token, 20x, program `3L72e4b8wKJ8ReMpLUeXxVNrRGpiK6m4VYxeSnecpNW2`, `@perk/sdk`, PerkOracle (Jupiter + Birdeye, cranked) — [perk.fund](https://perk.fund); [repo](https://github.com/kai-builds-ai/perk-protocol-public)
- Kamino: Scope oracle types read Orca/Raydium CLMM/Meteora DLMM pools directly; reserve caps `deposit_limit` / `borrow_limit` / `loan_to_value_pct` — [scope oracles](https://raw.githubusercontent.com/Kamino-Finance/scope/master/programs/scope/src/oracles/mod.rs); [reserve.rs](https://raw.githubusercontent.com/Kamino-Finance/klend/master/programs/klend/src/state/reserve.rs)
- marginfi Arena: permissionless isolated banks for new tokens with creator-chosen oracles; `BankConfig.deposit_limit`, `borrow_limit` and `total_asset_value_init_limit` — [mrgn substack](https://mrgn.substack.com/p/welcome-to-the-arena); [bank_config.rs](https://raw.githubusercontent.com/mrgnlabs/marginfi-v2/main/type-crate/src/types/bank_config.rs)
- Arqen: live long-tail markets with explicit small caps (ANSEM: $50 backing, $250 capacity, $20 max position) but no program ID or oracle found — [Solana Compass, 2026-09-03](https://solanacompass.com/news/arqen-perps-goes-live-on-solana-with-20-long-tail-markets-and-community-funded-isolated-pools)
- Drift: narrowed to "most popular and liquid pairs" for its relaunch — [Drift recovery plan](https://www.drift.trade/updates/recovery-plan-for-affected-users) (search excerpt). CVT exploit used a token with about $500 liquidity priced by an attacker-set feed — [Halborn](https://www.halborn.com/blog/post/explained-the-drift-hack-april-2026) (search excerpt)
- Flash Trade (shut down Aug/Sep 2026) and Jupiter Perps (SOL/ETH/BTC only) are not long-tail targets — [Solana Compass](https://solanacompass.com/projects/flash-trade); [Jupiter docs](https://docs.jup.ag/user-docs/trade/perps/technical-reference)

### Inferences
- Suggested demo ranking for a "cost-to-manipulate vs prize" meter:
  1. **percolator.trade market on a PumpSwap token.** Cost side: PumpSwap pool reserves. Prize side: vault PDA token balance plus OI from `@percolatorct/sdk`. Caveat: confirm whether the pool price is read on-chain or keeper-pushed.
  2. **Perk market on a long-tail token.** Prize: market vault plus any OI/insurance fields from `@perk/sdk`. Cost: the Jupiter/Birdeye-aggregated price, i.e. the deepest pools.
  3. **Kamino reserve with an OrcaWhirlpool/RaydiumAmmV3/MeteoraDlmm Scope chain.** Prize: borrowable liquidity in the same market, capped by `deposit_limit` × LTV. Cost: CLMM liquidity in range, with the TWAP window as a multiplier.
  4. **marginfi/P0 Arena bank.** Prize: `min(total_asset_value_init_limit, deposit_limit × price × asset_weight_init)` against other banks' vault liquidity. Oracle: SwitchboardPull feed (which may itself aggregate DEX pools).
- Read-only on-chain access needs no wallet connection or sign-up, which fits the project's constraint of no logins or forms.

### Gaps
- Not verified: any specific live market address on percolator.trade, Perk, a Kamino v2 long-tail market or an Arena bank that could be hard-coded for a demo.
- Whether percolator.trade or Perk markets currently hold non-trivial TVL/OI (a demo with $0 prize is weak): no data found.
