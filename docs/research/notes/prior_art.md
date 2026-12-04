# Prior art: per-token / per-market oracle cost-to-manipulate tools (focus: Solana long-tail)

Research date: 2026-12-02. "Live" checks were done on that date (DNS / HTTP fetch / browser). Anything not directly confirmed is marked UNVERIFIED. All findings are paraphrased from sources.

## Q1. EVM prior art: who computes "cost to manipulate" per pool/market, and is it still live?

### Takeaway
The only public tools that ever published a per-pool USD cost-to-manipulate were EVM / Uniswap v3 tools from 2021-2023 (Euler's oracle rater and Chaos Labs' TWAP Market Risk portal). Both hosts no longer resolve as of 2026-12-02 and Euler's code repo is archived. The large risk firms (Chaos Labs, Gauntlet, LlamaRisk, Credora, B.Protocol/Risk DAO) publish liquidity, oracle-quality or rating work, but none was found publishing a live, per-asset USD manipulation-cost number. Real-time security vendors (Hypernative, Forta) detect staleness and deviation, not cost.

### Cited Findings
**Euler (v1) oracle risk grading + Uniswap Oracle Attack Simulator (EVM, Uniswap v3)**
- Euler added an oracle risk grade to its v1 front end that ranked each market's Uniswap v3 TWAP oracle by liquidity and manipulation exposure. Pool TVL and liquidity concentration were the main drivers. — [Euler Medium: Oracle Risk Grading System](https://medium.com/eulerfinance/eulers-oracle-risk-grading-system-93f47d68205c) (post date not retrievable, HTTP 403; Euler v1 era); [Euler v1 docs: Oracle Rating](https://docs-v1.euler.finance/euler-protocol/getting-started/methodology/oracle-rating)
- The simulator at oracle.euler.finance binary-searched the trade size needed to push the Uniswap v3 TWAP to a target price via the QuoterV2 contract, and reported the cost. — [Euler Medium: Uniswap Oracle Attack Simulator](https://medium.com/eulerfinance/uniswap-oracle-attack-simulator-42d18adf65af); [hackmd write-up of Euler tool](https://hackmd.io/@price-oracle/H1I5EHNKo)
- Example output reported for USDC/WETH: a $10M trade moves price about 14% down at about $1M cost, or about 56% up at about $1.7M cost. Euler forum oracle reports (UNI, WBTC, MKR, wstETH) published per-asset estimates. — [hackmd write-up](https://hackmd.io/@price-oracle/H1I5EHNKo); [Euler forum: WBTC Oracle Report](https://forum.euler.finance/t/wbtc-oracle-report/35)
- LIVE STATUS: oracle.euler.finance returned DNS ENOTFOUND on 2026-12-02 (defunct). The GitHub repo euler-xyz/euler-oracle-tools ("Uniswap Oracle Attack Simulator") shows "archived by the owner on Apr 20, 2026", read-only. — [GitHub euler-xyz/euler-oracle-tools](https://github.com/euler-xyz/euler-oracle-tools) (fetched 2026-12-02)
- Euler v2 now has a modular oracle router and an "Euler Oracles Dashboard" listing deployed adapters. The search found no evidence that it computes manipulation cost (UNVERIFIED). — [Euler docs: oracle routers](https://docs.euler.finance/creator-tools/oracles/routers); [Euler docs: price oracles](https://docs.euler.finance/concepts/core/price-oracles)
- Also from Euler (2022): a cost-of-attack PDF for Uniswap v3 TWAP manipulation. — [euler-xyz/uni-v3-twap-manipulation (ecosyste.ms index)](https://awesome.ecosyste.ms/api/v1/projects/github.com%2Feuler-xyz%2Funi-v3-twap-manipulation%2Fblob%2Fmaster%2Fcost-of-attack.pdf)

**Uniswap Labs research (EVM)**
- Published 2022-10-27 by Austin Adams, Xin Wan and Noah Zinsmeister (Uniswap Labs). It computes the cost of moving the 30-minute v3 TWAP by 20% using 2-block and multi-block attacks under PoS. Key numbers: a 2-block attack on USDC/WETH 5bp needs about $709B of swap, and a 3-block attack about $978M. One ~$1M wide-range mint adds about $360B to the 2-block cost. It also models validator odds of controlling consecutive blocks. It is research only, with no tool or dashboard. — [Uniswap blog: Uniswap v3 TWAP Oracles in Proof of Stake](https://blog.uniswap.org/uniswap-v3-oracles)

**Chaos Labs (EVM; Solana via Jupiter)**
- "Uniswap v3 TWAP Market Risk" app (Uniswap Foundation grant), published 2023-04-23. For every v3 pool on Ethereum, Arbitrum, Celo, Optimism and Polygon it computed: the capital to move spot price by X% to shift the TWAP, the pool-exhaustion cost as an upper bound, and how cost falls with the number of consecutive blocks the attacker controls (validator-share model). — [Chaos Labs: Uniswap v3 TWAP Market Risk](https://chaoslabs.xyz/posts/chaos-labs-uniswap-v3-twap-market-risk); [Chaos Labs research PDF (Goldberg, Haimowitz, Apr 2023)](https://chaoslabs.xyz/resources/chaos_uniswap_v3_twap_oracle_manipulation.pdf); [Chaos Labs grant post](https://chaoslabs.xyz/posts/chaos-labs-uniswap-v3-twap-oracles)
- LIVE STATUS: the app's host community.chaoslabs.xyz (path /uniswap/twap) returned DNS ENOTFOUND on 2026-12-02 (defunct or moved; no replacement found).
- Chaos Labs "Oracle Risk Portal" (post 2024-05-08) shows per-asset price, cross-provider deviation, latency, lead/lag (Granger) and exchange volume. It does not mention manipulation cost or chains. The /solutions/oracle-risk-portal page returned 404 on 2026-12-02. — [Chaos Labs: Oracle Risk Portal post](https://chaoslabs.xyz/posts/oracle-risk-portal)
- Solana: Chaos Labs' Edge oracle became Jupiter Perps' oracle (emerged Sept 2024). — [Decrypt, Sept 2024](https://decrypt.co/249123/edge-the-new-decentralized-oracle-protocol-by-chaos-labs-emerges-from-stealth-with-jupiter-30b-volume-secured-over-the-last-2-months); [Chaos Labs x Jupiter](https://chaoslabs.xyz/posts/chaos-labs-partners-with-jupiter-protocol)
- Chaos Labs Risk Oracles for Jupiter (forum post 2025-07-05) dynamically adjust open-interest caps for Jupiter Perps. The post calls the system "manipulation-aware" but publishes no cost method. An Edge Oracle Dashboard shows decision logic and parameter history. Scope: Jupiter's listed (major) perps, not long-tail. — [Jupiter forum: Chaos Labs Risk Oracles](https://discuss.jup.ag/t/chaos-labs-risk-oracles/39091)
- 2026 context: Chaos Labs stepped down from Aave risk management in April 2026, and LlamaRisk took over (LlamaRisk criticised the prior model as a closed-source black box). On 2026-05-04 Tydro halted its markets after Chaos Labs, its sole price provider, disclosed an infrastructure attack. — [Aave forum: LlamaRisk continuity post](https://governance.aave.com/t/llamarisk-ensuring-continuity-of-aaves-risk-management/24397); [DefiLlama research: white-label Aave](https://defillama.com/research/spotlight/white-label-aave-deployment-the-risk-function-an-operator-cannot-rebuild-alone); [Cointelegraph, 2026-05-08](https://cointelegraph.com/news/chaos-labs-nation-state-wallet-attack-oracles-secure)

**Gauntlet**
- "How to think about oracle risk from the trenches" (Tarun Chitra, 2024-11-13) covers oracle KPIs, exchange-rate feeds for LSTs/LRTs and AI oracles. It offers no public manipulation-cost tool. — [Gauntlet resource](https://www.gauntlet.xyz/resources/how-to-think-about-oracle-risk-from-the-trenches)
- Gauntlet ran Drift vaults (hJLP etc.). Its docs flag thin Drift liquidity for hedging. A secondary source says these vaults were wound down in Feb 2026 (UNVERIFIED). — [Gauntlet vaultbook: Drift risk considerations](https://vaultbook.gauntlet.xyz/vaults/drift-vaults/risk-considerations-and-security)
- No public per-token manipulation-cost output from Gauntlet was found.

**Risk DAO / B.Protocol (EVM)**
- SmartLTV and the Risk Level Index compute LTVs on-chain from "Risk Oracle" feeds of DEX liquidity (amount sellable within a given slippage) and volatility. SmartLTV went live on mainnet for Morpho vaults. The model assumes liquidity refills every 30 minutes. — [Risk DAO: Smart contract formula for LTV](https://medium.com/risk-dao/a-smart-contract-formula-for-ltv-ratio-a60a8373d54d); [B.Protocol: SmartLTV live on mainnet (Morpho)](https://medium.com/b-protocol/smartltv-is-live-on-mainnet-automating-risk-management-on-morpho-vaults-bcd290d1ee08); [Risk DAO: Risk Level Index](https://medium.com/risk-dao/announcing-the-risk-level-index-ca5dcef95303)
- The Aurigami dashboard (Sept 2022) compared the oracle with CEX/DEX prices and showed the maximum single-transaction liquidation size. The Kinza monitor shows DEX liquidity at a slippage equal to the liquidation bonus. — [Risk DAO: Aurigami dashboard](https://medium.com/risk-dao/risk-dao-releases-risk-management-dashboard-for-aurigami-finance-3ba2187e42d2); [B.Protocol: Kinza SmartLTV monitor](https://medium.com/b-protocol/smartltv-monitor-for-kinza-finance-is-live-305d8c4a3d5d)
- Live status in late 2026: UNVERIFIED. These tools measure liquidation depth, not manipulation cost, and all are EVM.

**LlamaRisk (Aave, Curve/LlamaLend)**
- The Aave Risk Framework ARFC treats oracle stability as a function of the depth of the asset's secondary market. It is qualitative, with no published per-asset USD manipulation cost found. — [Aave forum: ARFC Aave Risk Framework](https://governance.aave.com/t/arfc-aave-risk-framework/25114)
- For LlamaLend, LlamaRisk planned oracle monitoring that flags when pools used by price oracles fall to low TVL (H2 2025 update). — [Curve gov: LlamaRisk progress update Jul-Dec 2025](https://gov.curve.finance/t/llamarisk-progress-update-july-december-2025/10981)
- Historical: an Oct 2022 Aave forum analysis compared Mango-style manipulation risk for Aave V2 assets. — [Aave forum: Price Manipulation Implications on Aave, Oct 2022](https://governance.aave.com/t/arc-price-manipulation-implications-on-aave-october-2022/10262)

**Credora (by RedStone), Morpho curators, Steakhouse, Block Analitica**
- Credora market scoring simulates live loans using collateral volatility and liquidity, with a separate oracle adjustment. Ratings run from A+ to D, mainly for Morpho and Spark. — [RedStone docs: how to rate Morpho](https://docs.redstone.finance/docs/redstone-credora/how-to-rate-morpho/); [RedStone blog, 2025-11-06](https://blog.redstone.finance/2025/11/06/redstone-brings-credora-to-market-following-acquisition-introducing-defi-risk-ratings-to-morpho-and-spark/)
- The acquisition date conflicts: RedStone's blog says Sept 2025 while RootData says March 2026. — [RedStone blog 2025-09-04](https://blog.redstone.finance/2025/09/04/redstone-acquires-credora-strategic-expansion-into-risk-ratings/); [RootData](https://www.rootdata.com/Projects/detail/Credora?k=MzA3Mg%3D%3D)
- No confirmed Credora rating of Solana/Kamino markets. A Staking Rewards page shows Credora-style grades for Kamino vaults, but the issuer is UNVERIFIED. — [Staking Rewards Kamino vault page](https://www.stakingrewards.com/defi/a2wsxha7pf4b2ukvfxocb6taap9ipfjam6omkgde5bk)
- On Morpho, oracle choice sits with curators. — [The Block Research: Vaults and Oracle Risk](https://www.theblock.co/research/defi-protocols/vaults-oracle-risk-who-decides-who-pays-417418)
- DefiLlama yield "risk" pages for Steakhouse Morpho vaults map each price feed to who can change it and stress-test bad debt. No manipulation-cost figure was found (from search snippet; UNVERIFIED in detail). — [DefiLlama pool risk page example](https://defillama.com/yields/pool/cd35c563-0b37-47f6-a522-c7e5240b3f65/risk)
- Block Analitica: no source found describing a manipulation-cost tool (gap).

**Real-time detection: Hypernative, Forta**
- Hypernative monitors 300+ risk types including oracle manipulation. Its oracle monitoring covers staleness, paired-asset deviation, cross-checks against CoinGecko/DefiLlama/CMC, and automated pauses. Its 2026-05-28 blog launches no product, does not measure manipulation cost or pool depth, and does not mention Solana. — [Hypernative blog 2026-05-28](https://www.hypernative.io/blog/the-price-feed-running-your-defi-portfolio-has-never-been-independently-verified); [Hypernative financial risk](https://www.hypernative.io/solution/financial-risk)
- Hypernative's Solana coverage is described as bridges, multisigs and treasuries, not oracle depth. — [Solana Compass: Hypernative](https://solanacompass.com/projects/hypernative)
- Forta: oracle detection is built as custom bots (deviation thresholds). A developer blog claims Forta has no Solana equivalent (low-quality source; UNVERIFIED). — [dev.to: Forta vs Tenderly vs Guardrail 2026](https://dev.to/ohmygod/building-a-real-time-defi-security-monitoring-stack-forta-vs-tenderly-vs-guardrail-2026-guide-2a15); [dev.to: Solana mempool blind spot](https://dev.to/ohmygod/the-solana-mempool-blind-spot-why-evm-style-runtime-monitoring-fails-on-svm-and-how-to-build-1ke6)

**Other raters**
- Exponential.fi gives A-F ratings using chain, protocol, asset and pool layers. Asset liquidity is weighed relative to collateral, and oracle type is a factor. A Solana Compass page says its standalone ratings site is gone (UNVERIFIED). — [Exponential risk rating](https://exponential.fi/learn/risk-rating); [Solana Compass: Exponential](https://solanacompass.com/projects/exponential); [DefiLlama: Evaluating Risk in DeFi](https://defillama.com/research/report/exponentialfi-report-evaluating-risk-in-defi)

**Open-source calculators (GitHub API search, 2026-12-02)**
- cognis-digital/oraclewatch (pushed 2026-06-30, 0 stars, v0.1.0, source-available license) is a CLI that checks feeds for staleness, deviation and "manipulation exposure" and claims to simulate TWAP/spot attack profitability per pool. The model is undocumented and no chain is named (Ethereum tag only). — [GitHub oraclewatch](https://github.com/cognis-digital/oraclewatch)
- tapired/curve-oracle-manipulations (pushed 2026-10-18) simulates manipulation cost of Curve stableswap price_oracle(). — [GitHub search result](https://github.com/tapired/curve-oracle-manipulations)
- Many "manipulation-resistant TWAP oracle" repos exist, including Solana ones (e.g. josephinney/manipulation-resistant-twap-poc, Cass402/solana-multi-tier-oracle). They are oracle designs, not cost meters. — [GitHub josephinney/manipulation-resistant-twap-poc](https://github.com/josephinney/manipulation-resistant-twap-poc); [GitHub Cass402/solana-multi-tier-oracle](https://github.com/Cass402/solana-multi-tier-oracle)

### Inferences
- The "cost-to-manipulate per pool" idea has clear EVM precedent (Euler 2021-22, Chaos Labs 2023, Uniswap 2022). The meter is not novel as a metric. What is new is that no live public instance was found today, on any chain.
- Prior EVM tools centred on Uniswap v3 TWAP under PoS block-control models. Solana has different mechanics (slots, leader schedule, Jito bundles, CLMM/DLMM pools, oracles that read pools via aggregators), so a Solana-native model is not a port.
- Risk firms moved to closed, client-specific "risk oracles" (Chaos Labs) or ratings (Credora). Public, open methodology for long-tail assets is a gap that LlamaRisk itself criticised.

### Gaps
- The Euler Medium post date and the exact Euler v1 grade scale could not be fetched (HTTP 403).
- Whether Chaos Labs' TWAP app moved to another domain is unknown. Only the original host was checked.
- Block Analitica and Steakhouse tooling details were not found.
- Whether B.Protocol/Risk DAO dashboards are still online was not checked.

## Q2. Solana: does any protocol dashboard, oracle provider, token-safety tool or permissionless perp compute manipulation cost?

### Takeaway
No Solana tool found publishes USD cost-to-manipulate per token. The closest are Kamino's KRAF dashboard (price impact at fixed USD sizes for listed assets, framed as liquidation feasibility), Kamino's qualitative oracle-quality tiers, Chaos Labs' closed OI-cap risk oracle for Jupiter Perps, and OracleCanary (oracle dependency and health map for Solana lending, no cost). Token-safety tools (RugCheck, SolSniffer, Jupiter Organic Score, GT Score, Solana Tracker) measure rug and wash-trading signals, not manipulation cost. Permissionless perp launchers on Percolator price markets straight off DEX pools with no published depth or manipulation-cost gate.

### Cited Findings
**Kamino (KRAF dashboard, Allez Labs)**
- KRAF at risk.kamino.finance is a public, real-time dashboard maintained by Allez Labs. Its liquidity tab shows % price impact of buy and sell Jupiter swaps at $10K, $50K, $100K, $500K and $1M+, compares assets, and shows historical trends. The stated use is checking whether a max-size position at the supply cap could be liquidated profitably: if the impact exceeds the liquidation bonus, the cap may need lowering. It also covers Parkinson volatility, price-shock stress tests and liquidation-at-risk. — [Kamino docs: KRAF Dashboard](https://docs.kamino.com/risk/kraf-dashboard) (read 2026-12-02 via browser; kamino.com/docs returns 403 to fetchers)
- risk.kamino.finance served a Streamlit shell on 2026-12-02, so it is live but rendered client-side. — [risk.kamino.finance](https://risk.kamino.finance/)
- Kamino oracle-pricing risk: the Scope aggregator cross-validates Chainlink Data Streams and Pyth Pro, and applies TWAP/EWMA smoothing, price bands and heuristic rules. Oracle quality is tiered High/Medium/Low and mapped to LTV and borrow factor. A token with no reliable feed cannot be listed. There is no USD manipulation-cost metric. — [Kamino docs: Oracle Pricing Risk](https://docs.kamino.com/risk/asset-risk/oracle-pricing)
- Kamino's 2025-26 risk reporting comes from Allez Labs. No Chaos Labs role was found. — [Kamino docs: risk](https://kamino.com/docs/risk)

**Chaos Labs on Solana**
- Edge oracle for Jupiter Perps, plus risk oracles for Jupiter Perps OI caps (closed methodology; see Q1). — [Jupiter forum](https://discuss.jup.ag/t/chaos-labs-risk-oracles/39091)

**Drift (exploit context)**
- On 2026-04-01 Drift lost about $285M (Hypernative). Other figures are about $286M (bex.co) and about $295.7M (Blockworks), so the sources conflict. Root cause was compromise of admin/Security Council control. The attacker then listed a fake token CVT (about 750M supply) as a spot market. Its price came from a small Raydium pool wash-traded to about $1 and an attacker-chosen oracle (reported as a Switchboard feed). It deposited 500M CVT counted as about $500M collateral. — [Hypernative, 2026-04-05](https://www.hypernative.io/blog/the-drift-exploit-when-privileged-access-has-no-limits); [4pillars research](https://research.4pillars.io/en/research/reflections-on-the-drift-protocol-exploit); [Blockworks token transparency: Drift](https://blockworks.com/token-transparency/filing/drift-protocol); [BlockSec analysis](https://blocksec.com/blog/drift-protocol-incident-multisig-governance-compromise-via-durable-nonce-exploitation)
- The pool size also conflicts. 4pillars says roughly $500. Hypernative's text says "small" and its illustrative policy example says "$500 in liquidity".
- Hypernative recommends objective listing gates: no new market if the oracle has under 7 days of continuous history, or the backing pool holds under $500,000, or initial asset weight exceeds 80%. These are illustrative recommendations, and no adoption by Drift was found. — [Hypernative, 2026-04-05](https://www.hypernative.io/blog/the-drift-exploit-when-privileged-access-has-no-limits)
- Drift was rebuilt as "Velocity Exchange", and its whitelist was removed on 2026-09-21 (single source). — [Blockworks token transparency: Drift](https://blockworks.com/token-transparency/filing/drift-protocol)

**Oracle providers**
- Switchboard announced shutdown on 2026-09-19 and ended all support on 2026-09-25, across Solana and about 10 other chains (550+ feeds, 53 Solana programs). It named Pyth and RedStone as replacements. These are secondary reports only, and no primary post was located. — [Crypto Briefing](https://cryptobriefing.com/switchboard-oracle-shuts-down-migration/); [KuCoin flash](https://www.kucoin.com/news/flash/oracle-protocol-switchboard-announces-shutdown-services-to-end-on-september-25); [crypto.news](https://crypto.news/a-solana-oracles-support-ends-today-who-still-relies-on-its-prices/); [Solana Compass](https://solanacompass.com/news/switchboard-oracle-protocol-shuts-down-giving-solana-defi-six-days-to-migrate)
- Earlier (2022), OtterSec showed Switchboard LP-token feeds were manipulable via pool balances. — [OtterSec: The $200m bluff](https://osec.io/blog/2022-02-16-lp-token-oracle-manipulation/)
- Pyth gives integrators confidence intervals: use the lower bound against downward manipulation and the upper bound against upward. Integrators must enforce freshness themselves. No manipulability scoring tool was found. — [Pyth docs: best practices](https://docs.pyth.network/price-feeds/best-practices)
- Raydium docs say long-tail mints without external oracle coverage fall back to pool-derived prices, and recommend ObservationState TWAPs over instant prices. — [Raydium docs: oracle and token risks](https://docs.raydium.io/security/oracle-and-token-risks)

**Token-safety tools (rug or wash signals, not manipulation cost)**
- Jupiter Organic Score is a 0-100 score of real vs wash trading (organic volume, holders, traders). The formula is undisclosed. Jupiter verification considers market cap, organic score, holders and on-chain liquidity, with no numeric depth or cost metric. — [Jupiter dev blog: What is Organic Score](https://developers.jup.ag/blog/what-is-organic-score); [Jupiter docs: token verification](https://docs.jup.ag/user-docs/launch/vrfd/token-verification)
- RugCheck checks mint and freeze authority, LP burn and holder concentration. JupShield combines Jupiter's own checks with RugCheck and Blockaid. — [DEXTools: RugCheck vs Token Sniffer](https://www.dextools.io/tutorials/rugcheck-vs-token-sniffer-comparison); [Meteora docs: staying safe](https://docs.meteora.ag/user-guide/usage/staying-safe)
- SolSniffer gives a 0-100 safety score from liquidity lock, holders and socials. — [MadeOnSol: best Solana token scanners](https://madeonsol.com/blog/best-solana-token-scanners-rugcheck-solsniffer-defi)
- Solana Tracker's risk API gives a 0-10 score from liquidity factors, snipers and insiders. — [Solana Tracker docs: risk](https://docs.solanatracker.io/data-api/risk)
- GeckoTerminal (CoinGecko) GT Score is a composite pool or token health score. The API's good_gt_score filter keeps pools scoring 75 or more. Inputs reportedly include honeypot, tax, proxy and liquidity. The official formula was not retrieved. — [CoinGecko API: pools megafilter](https://docs.coingecko.com/reference/pools-megafilter); [Solana Compass: GeckoTerminal](https://solanacompass.com/projects/geckoterminal)
- Birdeye and GoPlus: no published manipulation-cost or depth score was found (gap).

**Permissionless perps (Percolator ecosystem)**
- Percolator is Anatoly Yakovenko's open-source perps risk engine, first reported in Oct 2025. He flagged oracle manipulation risk in thin markets. — [The Block, 2025-10-20](https://theblock.co/news/defi/2025-10-20-solana-co-founder-anatoly-yakovenko-designing-perps-dex-github-375325); [Cointelegraph](https://cointelegraph.com/news/solana-founder-new-perp-dex-percolator)
- The community launcher "percolator-launch" (repo dcccrypto/percolator-launch; operator not established) lets anyone create a market from a token mint on devnet or mainnet. Its oracle modes are: admin push (devnet), Pyth feed ID, and DexScreener/Jupiter pool price auto-detected for PumpSwap, Raydium and Meteora pools. It documents no minimum liquidity, manipulation-cost threshold or depth-linked OI cap. Its only safeguards are an insurance fund, stale-price crank pauses, and leverage up to 20x. — [percolator-launch guide](https://percolator-launch.vercel.app/guide) (fetched 2026-12-02)
- Another Percolator front end advertises that any token with a DEX pool gets a perp market without gatekeeping, and labels itself devnet. — [Percolator site](https://tg-percolator-trade-com.pages.dev/)
- A Sept 2026 Solana podcast describes Percolator as closed beta, targeting permissionless access by end of 2027 (from a search snippet). — [Solana podcast: Pirates Parley](https://solana.com/podcasts/pirates-parley/episodes/percolator-tolys-risk-engine-two-vibe-coders-and-the-pump-fun-for-perps-e3ovmfb)
- "Accelerated" (GitHub, 2026) offers permissionless perps on graduated Pump.fun coins. It uses a confidence-weighted TWAP oracle and liquidity tiers based on AMM liquidity: over $2M allows 5x leverage and $50K max position, down to $30K-$100K allowing 2x and $2K max. Tiers are recomputed each funding interval. These are static thresholds, with no manipulation-cost computation documented. — [GitHub devharrisonlynch/accelerated](https://github.com/devharrisonlynch/accelerated)

### Inferences
- On Solana, depth is measured either for liquidation feasibility (Kamino, major assets only) or as fixed liquidity tiers (Accelerated). Nobody turns depth plus oracle-window mechanics into "USD to move the oracle +X% and hold it", then compares that with OI or borrows.
- The Switchboard shutdown (Sept 2026) pushes long-tail Solana tokens further toward pool-derived prices (DexScreener/Jupiter/Raydium TWAP) or Pyth. The question "which pool does my oracle read" therefore gets more urgent, and that is exactly the meter's pool-identification step.
- The Drift CVT case is a natural back-test and demo: a $500-to-small pool backing about $500M of credited collateral. Root cause was admin compromise, though, so the meter should be framed as a listing gate or watchdog, not as something that would have stopped the key compromise.

### Gaps
- Exact KRAF on-screen metrics could not be scraped (Streamlit). The docs description is the source.
- Birdeye security scoring and GoPlus Solana fields were not confirmed.
- Whether Velocity Exchange (ex-Drift) adopted listing gates is not known.
- The operator of percolator-launch and its live mainnet market count were not verified.

## Q3. Hackathon projects (Colosseum, Superteam Earn, ETHGlobal, Devpost)

### Takeaway
A browser search of the Colosseum product directory across all programs (Crypto World's Fair, Frontier, Cypherpunk, Breakout, Radar, Renaissance, Eternal) found no project named for oracle-manipulation cost. Adjacent projects exist: OracleCanary (oracle dependency and health for Solana lending), Liquidity Radar (exit-cost proxy for one SOL/USDC pool), Authority Risk Oracle (on-chain readable authority-risk scores), Stratalink "Proof-of-Liquidity oracle" (liquidity scoring) and Depth (Meteora graduation liquidity sizing). ETHGlobal showed only manipulation-resistant oracle designs. Devpost and Superteam Earn yielded nothing.

### Cited Findings
- Colosseum directory name search on 2026-12-02, all programs selected: "manipulat", "twap", "slippage" and "listing" returned 0 projects. "oracle" returned 14 projects, none about manipulation cost. Caveat: the search box matches project names only, not descriptions. — [Colosseum product directory](https://colosseum.com/arena/projects/explore)
- OracleCanary (Crypto World's Fair, Data & Analytics) maps which oracle feed each Solana lending market (Kamino, Jupiter Lend, marginfi) depends on and checks staleness, deviation, deprecated providers and missing fallbacks, giving each reserve a 0-100 health score. Liquidity thresholds ($250K/$25K) only choose reference prices. It computes no manipulation cost or pool depth. Its pitch cites the Sept 2026 Switchboard shutdown. Claimed live at oraclecanary.com (not fetched; UNVERIFIED). — [Colosseum: OracleCanary](https://colosseum.com/arena/projects/oraclecanary); [GitHub joseneves-dev/oraclecanary](https://github.com/joseneves-dev/oraclecanary)
- Liquidity Radar (Crypto World's Fair) uses Helius historical swaps for a single SOL/USDC pool. It produces liquidity time series, risk states, and exit-cost estimates for $10K-$1M positions through a volatility/turnover proxy that the author says is not executable slippage. It has no oracle or perps link. — [Colosseum: Liquidity Radar](https://colosseum.com/arena/projects/liquidity-radar); [GitHub gabrielmoreira9/liquidity-radar](https://github.com/gabrielmoreira9/liquidity-radar)
- Authority Risk Oracle (Crypto World's Fair, Security Tools) is an independent on-chain oracle that any contract can read in one call. It scores admin keys, multisigs, timelocks, price feeds and shared signers for 197 targets on nine networks. This is a precedent for an on-chain risk board, but the dimension is control, not market depth. Solana coverage is not confirmed. — [Colosseum: Authority Risk Oracle](https://colosseum.com/arena/projects/authority-risk-oracle)
- Stratalink Labs "Liquidity Truth Layer" (Cypherpunk) describes a Proof-of-Liquidity oracle network that scores token liquidity in real time with AI. No manipulation-cost method is shown. — [Colosseum: Stratalink Labs](https://colosseum.com/arena/projects/stratalink-labs-liquidity-truth-layer)
- Depth (Crypto World's Fair) helps Meteora launchpad builders size graduation liquidity for a target trade and execution-cost budget. It is liquidity sizing for launch, not oracle risk. — [Colosseum: Depth](https://colosseum.com/arena/projects/depth)
- Colosseum Cypherpunk winners (2025-12-13): the grand prize went to Unruggable (hardware wallet). No oracle-risk winner was found. — [Colosseum blog: Cypherpunk winners](https://blog.colosseum.com/announcing-the-winners-of-the-solana-cypherpunk-hackathon/)
- ETHGlobal: "Median Price Oracles" (ETHGlobal Paris, Uniswap v4, prize winner) and "CrossPoolOracleHook" are manipulation-resistant oracle designs, not cost meters. — [ETHGlobal: Median Price Oracles](https://ethglobal.com/showcase/median-price-oracles-uniswap-v4-qpof2); [ETHGlobal: CrossPoolOracleHook](https://ethglobal.com/showcase/crosspooloraclehook-nbs2m)
- Superteam Earn: no oracle-manipulation-risk submission was found by search. — [search result context: RECTOR-LABS audit bounty repo](https://github.com/RECTOR-LABS/solana-security-audit)

### Inferences
- Within Colosseum, the nearest competitor for judges' attention is OracleCanary (same "which oracle does X rely on" framing, Solana lending only, health not cost). The meter should explicitly position itself as the cost layer that OracleCanary lacks, and cover perps and prediction markets, not lending only.
- Authority Risk Oracle shows judges have seen "on-chain readable risk score" ideas. The meter's on-chain board should stress the market-depth dimension and a machine-readable safe max size.

### Gaps
- Colosseum search is name-only, so a differently named project with this idea may exist. A description-level search (Colosseum Copilot) was not available without login.
- The ETHGlobal showcase search did not filter in the browser session, and Devpost returned 403. Coverage of those two is incomplete.
- Superteam Earn listings were not browsed directly.

## Q4. Academic work on measuring manipulation cost / oracle risk scoring (2021-2026)

### Takeaway
There is a solid theoretical base. Closed-form CPMM manipulation cost with mean vs median aggregation (Müller et al., FC'26 / arXiv June 2026), multi-block TWAP attack economics (Mackinga et al., ICBC 2022; Uniswap Labs 2022; Chaos Labs 2023) and oracle-integrity scoring in credit-risk models (arXiv 2604.17579) all exist. No paper found ships a per-token public tool, and none targets Solana or CLMM/DLMM pools.

### Cited Findings
- Müller, Moumeni, Messaoudi, "Cost of Manipulation in AMM-Based Oracles", arXiv:2606.03548, 2026-06-02 (DeFi Workshop at FC'26). It defines cost of manipulation as the minimal mark-to-market loss to move an oracle by a multiplicative factor. It gives closed forms for CPMMs with cross-pool arbitrage, compares weighted means and medians (means become fragile for large distortions), and covers multi-asset star architectures, dwell times and rate limits. It is theory only, with no tool and no Solana. — [arXiv 2606.03548](https://arxiv.org/abs/2606.03548); [FC'26 paper PDF](https://ifca.ai/fc26/defi/papers/cost-manipulation-amm-oracles.pdf)
- Mackinga, Nadahalli, Wattenhofer, "TWAP Oracle Attacks: Easier Done than Said?" (ICBC 2022; ePrint 2022/445, 2022-04-12). It shows single-block attacks can be cheaper than multi-block ones, and that multi-block MEV collusion makes attacks orders of magnitude cheaper. — [IACR ePrint 2022/445](https://eprint.iacr.org/2022/445)
- Chaos Labs (Goldberg, Haimowitz), April 2023 paper on Uniswap v3 TWAP manipulation under PoS, with mitigations and median oracles. — [Chaos Labs PDF](https://chaoslabs.xyz/resources/chaos_uniswap_v3_twap_oracle_manipulation.pdf)
- arXiv 2604.17579 ("Vault as a credit instrument") folds oracle error into a credit-risk model and proposes an oracle integrity score separating latency and manipulation channels. — [arXiv 2604.17579](https://arxiv.org/pdf/2604.17579)
- The SoK on DeFi says instantaneous AMM prices can be manipulated at near-zero cost and should not be used as oracles. — [arXiv 2101.08778](https://arxiv.org/pdf/2101.08778)
- Trading fees as manipulation resistance for CPMM oracles (arXiv 2602.12104), and SecPLF, a lending protocol defence against oracle manipulation (arXiv 2401.08520). — [arXiv 2602.12104](https://arxiv.org/html/2602.12104v1); [arXiv 2401.08520](https://arxiv.org/pdf/2401.08520)
- Solana rug-pull study (arXiv 2603.24625) covers token scams, not oracle cost. — [arXiv 2603.24625](https://arxiv.org/pdf/2603.24625)

### Inferences
- The meter can cite Müller et al. for the single-pool CPMM cost and for why a median across pools beats a liquidity-weighted mean for large moves. It can cite Mackinga et al. and Uniswap 2022 for why "hold over the window" cost depends on consecutive-block or slot control. Adapting those to Solana leader schedules and CLMM/DLMM tick or bin liquidity is unpublished, which makes it a differentiator.

### Gaps
- No paper found that empirically measures manipulation cost across Solana long-tail tokens, or across Raydium CLMM, Orca Whirlpool and Meteora DLMM pools.
- The full texts of 2606.03548 and 2604.17579 were not read. Only abstracts were.

## Q5. Prediction markets: does any tool check whether a settlement price source is manipulable relative to pot size?

### Takeaway
No such tool was found. Research in 2026 documents real settlement manipulation for short-horizon price-settled contracts (Polymarket 5-minute BTC) and proposes design fixes (longer horizons, averaged settlement, stake-backed resolution). Nobody publishes a "cost to move the settlement source vs. open interest" check, least of all for Solana long-tail tokens.

### Cited Findings
- Dai, Jia, Yu, "Settlement Manipulation in Prediction Markets", arXiv:2606.31675 (June 2026). After Polymarket launched a 5-minute BTC contract, spot order flow spiked at settlement and then reversed. Profits came mostly from retail, while 15-minute contracts showed little effect. The remedy is a longer horizon or an averaged settlement price (e.g. a 60-second average). No cost-vs-OI metric or tool is proposed in the abstract. — [arXiv 2606.31675](https://arxiv.org/abs/2606.31675); [SMU SKBI PDF](https://skbi.smu.edu.sg/sites/skbi.smu.edu.sg/files/Research/Settlement%20Manipulation%20in%20Prediction%20Markets.pdf)
- Liu, Yang, Zhao, Nayak, Zhang, "The Oracle Is Not Enough: Secure Settlement for Prediction Markets", arXiv:2611.31866, 2026-11-24. It proposes layered, stake-backed settlement for outcome resolution and claims manipulation is unprofitable for every settled market. It was evaluated on Polymarket and UMA data. It is about outcome-resolution manipulation, not price-source depth, and no tool was released. — [arXiv 2611.31866](https://arxiv.org/abs/2611.31866)
- An Allium blog on settlement manipulation exists per search, but the URL returned 404 on 2026-12-02. — [Allium blog (404)](https://allium.so/blog/how-settlement-manipulation-bends-prediction-markets/)

### Inferences
- A prediction-market mode ("this market settles on TOKEN's price from pool P; moving P by Y% for the settlement window costs $C; the pot is $X; verdict red if C < X") has research backing and no tooling competitor. It fits the Solana Perps & Prediction Markets hackathon directly.

### Gaps
- Solana prediction-market protocols' settlement sources for long-tail tokens were not surveyed.

## Q6. Remaining white space and how to differentiate

### Takeaway
As of 2026-12-02, no live public tool was found, on any chain, that publishes per-token USD cost-to-manipulate. On Solana, none does it for long-tail tokens, maps the exact pool an oracle reads, prices "hold over TWAP/EWMA window" cost, compares it with money at stake across perps, lending and prediction markets, and publishes the verdict on-chain. Each piece exists separately elsewhere: EVM cost calculators (defunct), Kamino price-impact (majors, liquidation framing), OracleCanary (dependency and health), Chaos Labs OI-cap risk oracle (closed, Jupiter majors), Accelerated tiers (static) and Authority Risk Oracle (on-chain scores, different dimension).

### Cited Findings
- EVM cost tools are defunct: oracle.euler.finance and community.chaoslabs.xyz do not resolve, and Euler's repo was archived 2026-04-20. — [GitHub euler-oracle-tools](https://github.com/euler-xyz/euler-oracle-tools); [Chaos Labs TWAP post](https://chaoslabs.xyz/posts/chaos-labs-uniswap-v3-twap-market-risk)
- Depth-vs-exposure logic exists only for liquidation on Kamino (price impact at cap vs liquidation bonus). — [Kamino docs: KRAF](https://docs.kamino.com/risk/kraf-dashboard)
- Static listing gates are being recommended after Drift ($500K pool floor, 7-day history) but are not computed per market. — [Hypernative](https://www.hypernative.io/blog/the-drift-exploit-when-privileged-access-has-no-limits)
- Permissionless perp launchers price long-tail markets directly from DEX pools without a depth gate. — [percolator-launch guide](https://percolator-launch.vercel.app/guide)
- Oracle supply shock: Switchboard ended support on 2026-09-25. — [Crypto Briefing](https://cryptobriefing.com/switchboard-oracle-shuts-down-migration/)
- Prediction-market settlement manipulation has been documented empirically, but no tooling addresses it. — [arXiv 2606.31675](https://arxiv.org/abs/2606.31675)
- CoinGecko's own pool score (GT Score) is a health or security composite, not a cost metric. — [CoinGecko API docs](https://docs.coingecko.com/reference/pools-megafilter)

### Inferences
- Novelty claim that holds up: "first live, open, per-token cost-to-manipulate meter for Solana long-tail tokens, tied to the money at stake, with an on-chain verdict." Do not claim the metric itself is new, because Euler, Chaos Labs and Uniswap did it on EVM. Credit them and explain the Solana-specific modelling.
- Differentiators to emphasise:
  1. Pool-the-oracle-reads identification: which pool DexScreener/Jupiter/Raydium TWAP or Pyth sources from. This is OracleCanary's question, answered for perps and prediction markets with a cost attached.
  2. Liquidity-shape-aware cost on CLMM/DLMM: Orca Whirlpools, Raydium CLMM, Meteora DLMM ticks and bins, not only CPMM.
  3. "Hold" cost over TWAP/EWMA windows, including arbitrage refill. Prior EVM tools focused on block control.
  4. Exposure comparison and a safe max market size. Only Kamino (for liquidation) and Chaos Labs (closed) do anything similar.
  5. On-chain risk board readable by programs: a gate for permissionless launchers like Percolator front ends.
  6. Back-tests on known incidents: Drift CVT (Apr 2026), Mango (2022).
  7. For the CoinGecko hackathon, use the CoinGecko on-chain API (GeckoTerminal pools) and show how the meter complements GT Score (health) with cost.
- Risks to the novelty claim: Chaos Labs' "manipulation-aware" OI-cap risk oracle for Jupiter may compute something similar internally (closed). A Colosseum project with a non-obvious name could overlap, because only name search was possible.

### Gaps
- Not verified: whether any closed or internal tool (Chaos Labs Edge risk oracles, Allez Labs, Gauntlet) computes per-token manipulation cost for Solana clients.
- Not verified: Birdeye, GoPlus, DexScreener for any depth-to-cost metric.
- Not verified: Velocity Exchange (ex-Drift) and the Jupiter Lend listing framework for any depth-based listing math.
