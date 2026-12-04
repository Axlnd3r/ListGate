# Oracle and price-manipulation incidents on thinly traded tokens (Solana focus): backtest cases for a cost-to-manipulate meter

Research date: 2 Dec 2026. Confidence labels used throughout:
- **VERIFIED**: read in a primary source (regulator filing or release, the protocol's own docs or quoted official statement).
- **REPORTED-forensic**: a security firm's write-up that publishes on-chain identifiers (tx hashes, addresses). It can be checked on-chain, but I did not open an explorer to check it.
- **REPORTED**: secondary media or aggregators only. "(search excerpt)" means the fact came from a search-result summary of that page and the page itself was not fetched.
- **UNVERIFIED / REFUTED**: no source found, or the sources contradict the claim.

---

## Q1. Which incidents are usable as backtest cases, and how do they rank?

### Takeaway
The two best backtest cases are the ones where the oracle read **one on-chain market** and the attack transactions are public: **Solend USDH via Saber (Solana, Nov 2022)** and **YieldBlox USTRY via Reflector/SDEX (Stellar, Feb 2026)**. **Mango MNGO** is the canonical Solana case, but two of its three oracle inputs were centralized exchanges (FTX, AscendEX) whose order books cannot be rebuilt from public data. The Hyperliquid cases (JELLY, POPCAT, XPL, FARTCOIN) are perp cases with CEX-median or own-book pricing, not DEX-pool oracles. Drift (Apr 2026) is real but was an admin takeover, not a market push.

### Cited Findings: ranked table

Ranking criteria: (a) the oracle read one or a few on-chain pools, (b) the venue is identified, (c) attacker capital and price move are known, (d) the money at stake is known, (e) tx-level data is public.

| Rank | Incident | Date | Chain | Market type | Oracle and venue read | Mechanics | Attacker capital | Price move | Loss / profit | Pool-level data public? | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Solend USDH | 2 Nov 2022 | Solana | Lending (isolated pools: Stable, Coin98, Kamino) | Switchboard feed that tracked only the Saber USDH price | Spot push on Saber, then spamming the Saber account to write-lock it so no arbitrage could land in the same slot | 113k USDC (test pump); 203k USDC on the failed 28 Oct attempt | USDH ~$1 to ~$8.8, later ~$15 | $1.26M bad debt (drains of ~$400k and ~$800k) | Partly: Solend pool IDs and some tx signatures published. Saber pool address not in the sources read | REPORTED |
| 2 | YieldBlox (Blend V2 pool) | 22 Feb 2026 | Stellar | Lending | Reflector, reading the USTRY/USDC market on the Stellar DEX (SDEX) | Trade into an illiquid market; the oracle took the manipulated price | Not stated | ~$1.06 to ~$107 (~100x) | ~$10M+ (1M USDC + ~$9.85M XLM borrowed); $10.2M to $10.97M in other tallies | Yes: pool, oracle and issuer addresses plus every tx hash published | REPORTED-forensic |
| 3 | Mango Markets MNGO | 11 Oct 2022 | Solana | Perp + cross-margin lending | Pyth and Switchboard; Switchboard inputs were FTX, AscendEX and the on-chain MNGO-USDC pair | Long MNGO-PERP against own short, then buying MNGO spot on the oracle venues; borrowing against unrealized PnL | ~$10M USDC over two accounts (CoinDesk); ≥$5.5M USDC from FTX (rekt) | Oracle price up >13x in 30 min (CFTC); spot $0.03 to $0.91 (rekt) | >$110M (CFTC) / ~$116M (SEC); $67M returned | Partial: on-chain leg (Serum MNGO-USDC) yes; FTX/AscendEX books no | VERIFIED (CFTC) + REPORTED |
| 4 | Hyperliquid JELLY | 26 Mar 2025 | Hyperliquid (token lives on Solana) | Perp (vault HLP as backstop) | Hyperliquid oracle = weighted median of CEX spot + HL spot (current docs); the venues used for JELLY are not documented | $4.1M short self-liquidated into HLP, then the JELLY spot price was pushed ~400% | $7.17M deposited in 3 accounts | ~+400% at peak | HLP unrealized −$12M to −$13.5M; market force-settled at $0.0095; HLP +$700k over 24h | Hyperliquid fills are on its L1; the Solana DEX pool used for the pump is not identified | REPORTED |
| 5 | Drift Protocol (CVT collateral) | 1 Apr 2026 | Solana | Perp DEX + spot borrow/lend vaults | Attacker-controlled oracle for the fake token CVT, switched in after an admin takeover (one source says Switchboard) | Admin takeover via pre-signed durable-nonce txs; listed CVT as collateral; CVT price history built by wash trading a tiny Raydium pool | 10 ETH from Tornado Cash to deploy CVT; pool liquidity ~$500 to "a few thousand dollars" | CVT held near $1 by wash trading | $285,279,417.69 (BlockSec); $295.7M across 26 assets in a later tally | Attacker accounts and the admin-transfer txs are published; CVT pool address not found | Incident VERIFIED (Drift statement); CVT details REPORTED |
| 6 | Polymarket 5-min BTC up/down | ~Mar to Aug 2026 | Polygon (settles on CEX price) | Prediction market | Instant price snapshot (oracle not named pre-fix); after 7 Aug 2026, TWAP via Chainlink Data Streams | Large Polymarket position, then large Binance orders in the final seconds to push BTC across the strike | Illustrative only | Small moves at the strike | $8.2M collected by 821 accounts in windows flagged as likely manipulated (~2 months) | Binance trades are public; the study was not retrieved | REPORTED |
| 7 | Hyperliquid POPCAT | 12 to 13 Nov 2025 | Hyperliquid | Perp | CEX-median oracle (not the attack vector) | Spoofing: ~$20M buy wall at $0.21, pulled; 19 leveraged longs liquidated into HLP | ~$3M USDC from OKX over 19 wallets | Rise, then crash after the bids were pulled | HLP bad debt ~$4.9M; attacker lost ~$3M | No (an order-book event) | REPORTED |
| 8 | Hyperliquid XPL pre-launch (hyperp) | 26 to 27 Aug 2025 | Hyperliquid | Pre-launch perp | No external oracle; priced from its own book | Whales swept a thin book; short liquidations, then ADL | $16M USDC deposit (Lookonchain) | ~$0.60 to ~$1.80 | >$17M liquidated (CoinGlass); whales' profit >$46M (analyst); no bad debt | No | REPORTED + Hyperliquid quotes |
| 9 | Loopscale (RateX PT collateral) | 26 Apr 2025 | Solana | Lending (Genesis vaults) | Loopscale's own pricing of RateX PT tokens; mechanism disputed | Either a flash loan moving the PT pool price, or an unvalidated oracle account passed in | Not stated | Not stated | ~5.7M USDC + 1,211.4 SOL (~$5.8M), ~12% of TVL; returned for a 10% bounty | No | REPORTED |
| 10 | Nirvana Finance (ANA) | 28 Jul 2022 | Solana | Algorithmic-token treasury | Internal pricing / bonding curve, not an external oracle | Flash-loaned USDC used to mint ANA, then ANA redeemed at the inflated price | $10M flash loan from Solend | ANA ~$8 to ~$24 | $3.5M | Attack tx and treasury address published | REPORTED |
| 11 | Hyperliquid FARTCOIN | 9 Apr 2026 | Hyperliquid | Perp | CEX-median oracle | 4 wallets pushed price via longs; liquidation cascade; ADL | Not stated | ~+27% (headline) | HLP ~−$1.5M | No | REPORTED (search excerpt) |

Sources for each row are listed in Q2 to Q4.

### Inferences
- For a "would the meter have flagged it" page, only rows 1 to 3 (and arguably 4) give both a **cost to move the oracle** and **money at stake** with real numbers. Rough ratios from the cited figures: Solend ~$113k of pump capital (net cost reportedly ~$600 on the test run) against ~$1.2M drained, about 10x. Mango ~$10M of capital against >$110M taken, about 11x. YieldBlox: a ~100x price move in a "very shallow" market against ~$10M borrowed. Drift: ~$500 to a few thousand dollars of pool liquidity against $285M credited, about 10^5x, but that only worked because the attacker had admin control.
- Rows 6 to 8 and 11 manipulate the **perp or prediction market's own book or settlement snapshot**, not an oracle-read DEX pool. A pool-based meter would not model them. They belong on the proof page as "out of scope / different attack class" examples.
- Row 9 (Loopscale) is a pool-manipulation case only if the flash-loan account is right. If the Rekt / audit-table account is right (unvalidated `oracle_account`), it is an account-validation bug, and a meter would not have caught it.

### Gaps
- No row has a published **pre-attack pool reserve figure** in the sources read. For Solend, YieldBlox and Nirvana the attack tx hashes allow rebuilding it (see Q5).
- The official Solend USDH post-mortem (blog.solend.fi) and the Loopscale technical post-mortem were not retrieved.

---

## Q2. Solana cases: what are the verified facts per incident?

### Takeaway
Mango, Solend USDH, Nirvana and Loopscale are all real and dated. Only Solend USDH is a clean "single thin DEX pool → oracle → lending" case with tx-level detail. The Drift April 2026 incident is **verified as real**: $285M, 1 Apr 2026. Its thin-pool element (fake CVT token, tiny Raydium pool, wash trading) only mattered because the attacker first took over admin powers.

### Cited Findings

**Mango Markets (MNGO), 11 Oct 2022, Solana, perp + cross-margin lending**
- CFTC: the manipulation took place 11 Oct 2022; the MNGO price feed "jumped over 13-fold during a 30-minute span"; the oracle took input from "three digital asset exchanges"; over $110M was taken; Eisenberg returned ~$67M and kept ~$47M. CFTC release dated 9 Jan 2023. **VERIFIED.** [CFTC Release 8647-23](https://www.cftc.gov/PressRoom/PressReleases/8647-23)
- SEC put the amount at ~$116M; complaint filed 20 Jan 2023. **VERIFIED** (search excerpt of the SEC release). [SEC press release 2023-13](https://www.sec.gov/news/press-release/2023-13)
- CFTC complaint (as summarised in search results): a swap position of ~400 million MNGO-USDC swaps worth ~$19M; MNGO on Mango went from ~$0.04 to ~$0.54 within ~30 minutes. REPORTED (search excerpt). [CFTC complaint PDF](https://cftc.gov/media/8046/enfeisenbergcomplaint010923/download)
- Oracle: Mango used Pyth and Switchboard. Kaiko says the Switchboard oracle "incorporated data from FTX, AscendEX, and the MNGO-USDC DEX pair". Kaiko reports a Pyth MNGO high of $0.155; CF Benchmarks says the Pyth MNGO price went from ~$0.04 to as high as $0.91. **These figures conflict.** REPORTED (search excerpts). [Kaiko blog, Oct 2022](https://blog.kaiko.com/mango-markets-and-the-benefits-and-limitations-of-oracles-753ce6d2a732); [CF Benchmarks](https://blog.cfbenchmarks.com/we-need-to-talk-about-crypto-oracles)
- Capital: ~$10M USDC split across two Mango accounts to short and buy 488M MNGO. REPORTED (search excerpt). [CoinDesk, 12 Oct 2022](https://dev.coindesk.com/zh/markets/2022/10/12/how-market-manipulation-led-to-a-100m-exploit-on-solana-defi-exchange-mango). Rekt instead shows 2M + 3.5M USDC funded from FTX to the attacker address `yUJw9a2PyoqKkH47i4yEGf4WXomSHMiK7Lp29Xs2NqM` (Mango account `4ND8FVPjUGGjx9VuGFuJefDWpg3THb58c277hbVRnjNa`); spot MNGO $0.03 to $0.91; $115M bad debt on the account; "over 4000 short liquidations". REPORTED. [rekt.news, Oct 2022](https://rekt.news/mango-markets-rekt/)
- Mango's own position: "not an oracle failure, but rather genuine price manipulation" (quoted by rekt; Mango tweet `twitter.com/mangomarkets/status/1580074498174652416`). REPORTED. [rekt.news](https://rekt.news/mango-markets-rekt/)
- Eisenberg was convicted on all three counts in April 2024. REPORTED. [Axios, 18 Apr 2024](https://www.axios.com/2024/04/18/avi-eisenberg-convicted-crypto-defi-mango-markets)

**Solend USDH via Saber, 2 Nov 2022, Solana, lending (isolated pools)**
- $1.26M bad debt across the Stable, Coin98 and Kamino isolated pools; the pools were disabled. REPORTED. [The Block, 2 Nov 2022](https://www.theblock.co/post/182055/solend-exploited-attack)
- "Solend's price feed only tracked Saber's $USDH price." Oracle: Switchboard. Timeline (UTC):
  - **28 Oct, 2:30 AM:** 203k USDC spent pumping USDH; same-slot arbitrage reversed it.
  - **2 Nov, 12:15 AM:** 113k USDC pumped USDH from ~$1 to ~$8.8. The attacker spammed the Saber account, "essentially write-locking the account", so arbitrage could not land in the same slot. Self-arbitrage in the next slot meant "the attacker only lost 600 USDC".
  - **2 Nov, 2:16 AM:** pumped to ~$15; pools drained by ~$400k.
  - **2 Nov, 2:53 AM:** pools drained by ~$800k.
  - **3:53 AM:** borrowing disabled.

  Solend pool IDs: Kamino USDH `Epa6Sy5rhxCxEdmYu6iKKoFjJamJUJw8myjxuhfX2YJi`, Stable `GktVYgkstojYd8nVXGXKJHi7SstvgZ6pkQqQhUPD7y7Q`, Coin98 `7tiNvRHSjYDfc6usrWnSNPyuN68xQfKs1ZG2oqtR5F46`. Oct 28 pump tx `3EBSM7nD5YFf28swj7Tm5bCERymzN8twfoirkEZX2sN2FCuDMzyQ2zYLDX3DiZ6ScUak3XCFwHaAEUvqDHZZQ7MM`. REPORTED (community HackMD note, undated). [HackMD, prastut](https://hackmd.io/@prastut/Bkxx_JC-h)
- Sources differ on the attack capital (100k vs 200k USDC); the 200k figure refers to the failed 28 Oct attempt. Anatoly Yakovenko said the oracle relied on "a single low liquidity pool". REPORTED (search excerpts). [The Block](https://www.theblock.co/post/182055/solend-exploited-attack); [Ackee blog](https://ackee.xyz/blog/?p=455)

**Nirvana Finance (ANA), 28 Jul 2022, Solana, algorithmic-token treasury**
- Details:
  - Attack: a $10M flash loan from Solend was "used to mint ANA, inflating the price of ANA from ~$8 to ~$24"; ~$3.5M profit, cashed out as USDT from Nirvana's treasury.
  - Attacker address `76w4SBe2of2wWUsx2FjkkwD29rRznfvEkBa1upSbTAWH`; treasury `CxuuSEv67PzNkMxqCvHeDUr6HKaadoz8NhTfxbQSJnaG`; attack tx `LyUnvdY9KBQiVRFqmSzGUfCuPGqYX1xNHCWLWxWZ4MvgLcNis2Kui6T25Ayai5UzpTAFkSRSgriKb3pM8tAoeR5`.
  - The price came from Nirvana's own minting logic, not an external oracle.

  REPORTED. [rekt.news, 29 Jul 2022](https://rekt.news/nirvana-rekt/)

**Loopscale (RateX PT collateral), 26 Apr 2025, Solana, lending vaults**
- ~5.7M USDC and ~1,200 SOL drained from the USDC and SOL Genesis Vaults (~$5.8M, ~12% of deposits). The protocol "incorrectly assessed the value of RateX PT tokens". The attacker returned the funds for a 10% bounty. REPORTED. [Halborn, 30 Apr 2025](https://www.halborn.com/blog/post/explained-the-loopscale-hack-april-2025)
- Loopscale X posts linked by Halborn: `x.com/LoopscaleLabs/status/1916460302704509372` and `x.com/LoopscaleLabs/status/1917212052029931624`. [Halborn](https://www.halborn.com/blog/post/explained-the-loopscale-hack-april-2025)
- Cryptobriefing gives 1,211.4 SOL. REPORTED (search excerpt). [Cryptobriefing](https://cryptobriefing.com/loopscale-pauses-operations-genesis-vaults-attack/)
- Mechanism (disputed):
  - Cryptoninjas: a single, time-point pool price, moved by a flash loan just before the loan was created.
  - Rekt: a malicious price feed was deployed and passed to `create_loan`.
  - Audit-style table: missing validation of `oracle_account` from the remaining accounts.
  - Habr: loans used ~0.001 PTUSDe or PTkySOL of collateral to withdraw large amounts.

  All REPORTED (search excerpts). [Cryptoninjas](https://www.cryptoninjas.net/news/solanas-loopscale-suspends-lending-after-5-8m-exploit/); [rekt.news](https://rekt.news/loopscale-rekt); [Habr](https://habr.com/en/sandbox/245718)

**Drift Protocol, 1 Apr 2026, Solana, perp DEX + borrow/lend vaults: the "April 2026 Drift incident" is VERIFIED as real**
- Drift exploited for at least $200M on 1 Apr 2026. REPORTED. [The Block, 1 Apr 2026](https://www.theblock.co/news/regulation/2026-04-01-solana-trading-platform-drift-exploited-at-least-200-million-396107)
- Drift's own statement (quoted): access gained "through a novel attack involving durable nonces". Initial statement: `x.com/DriftProtocol/status/2039564437795836039`. VERIFIED as a quoted statement. [BlockSec, 3 Apr 2026](https://blocksec.com/blog/drift-protocol-incident-multisig-governance-compromise-via-durable-nonce-exploitation)
- BlockSec (forensic) timeline:
  - **11 Mar:** 10 ETH from Tornado Cash used to deploy CarbonVote Token (CVT), 750M minted.
  - **Following weeks:** "seeded a small amount of liquidity on Raydium" and wash-traded to build a price history near $1.
  - **23 Mar:** durable-nonce accounts created.
  - **1 Apr, ~16:05 UTC:** two pre-signed txs transferred admin control.
  - **After the takeover:** a CVT collateral market was created with lenient parameters, the oracle was switched "to an attacker-controlled oracle", withdrawal protections were relaxed, and 31 withdrawals were made over ~12 minutes.
  - **Assets taken:** USDC, JLP, SOL, cbBTC, USDT, wETH, dSOL, WBTC, JTO, FARTCOIN.
  - **Loss:** $285,279,417.69.
  - **Identifiers:** attacker withdrawal account `HkGz4KmoZ7Zmk7HN6ndJ31UJ1qZ2qgwQxgVqQwovpZES`; admin-transfer txs `2HvMSgDE…2C4H` and `4BKBmAJn…RsN1`.

  REPORTED-forensic. [BlockSec, 3 Apr 2026](https://blocksec.com/blog/drift-protocol-incident-multisig-governance-compromise-via-durable-nonce-exploitation)
- Drift's follow-up of 4 Apr 2026 linked the attack to a ~6-month social-engineering operation starting at a conference in fall 2025, attributed "with medium-high confidence" to suspected North Korean actors. REPORTED. [The Block, 5 Apr 2026](https://www.theblock.co/post/396361)
- CVT details conflict across secondary sources: seeded liquidity "~$500" vs "a few thousand dollars"; deposit ~500M vs ~785M CVT; one source names a Switchboard feed; a later tally gives $295.7M across 26 assets. REPORTED (search excerpts). [Breach Ledger](https://thebreachledger.substack.com/p/one-285m-heist-two-bsc-flash-drains); [dev.to](https://dev.to/sai_93caeceb4f6a4d9969910/how-the-285m-drift-hack-happened-durable-nonces-a-fake-oracle-a-defensive-read-for-solana-5cj4); [Credshields](https://discover.credshields.com/drift-protocol-incident-post-mortem/)
- Vault balance "collapsed from $309 million to $41 million"; Arkham tracked "over $268 million" moving out. REPORTED. [rekt.news](https://newsletter.rekt.news/p/drift-protocol-rekt)

### Inferences
- Solend USDH is the closest real-world template for the meter: one AMM pool, a known pump size, an arbitrage-blocking trick (write-lock spam), and a known borrowable amount. Note that the cost was mostly **recoverable capital**, not spent capital: net loss ~600 USDC on the test run. So the meter should compare stake against the **capital needed** to move the price, not only the slippage lost.
- Mango shows the multi-venue problem: an oracle that averages a thin CEX book with a thin on-chain book is only as strong as the cheapest combination of its inputs.
- In Drift, the CVT pool was so small that any liquidity-based meter would rate CVT as near-zero cost to manipulate. The real failure was that an admin could list it and point it at an arbitrary oracle. The case shows the meter only protects against **listed** markets and does not replace listing governance.

### Gaps
- Saber USDH-USDC pool address and reserves at 2 Nov 2022: not in any source read.
- Solend's official blog post-mortem was not retrieved (the Ackee URL returned 404).
- The CVT Raydium pool address, its exact liquidity, and the exact CVT credited value are not in any source read. Drift's full technical post-mortem was not located.
- Loopscale: which RateX PT market and pool, and whether a pool price was actually moved, are unresolved. No official post-mortem was found.

---

## Q3. Is the "~$25M drained from perp vaults, Mar 2025 to Mar 2026" claim real, and were there incidents on newer permissionless Solana perps or long-tail Solana lending?

### Takeaway
**UNVERIFIED:** no primary or secondary source states "~$25M drained from perp vaults between Mar 2025 and Mar 2026". No oracle-manipulation incident was found for Kamino, Save, MarginFi/project0 or Jupiter Lend in 2025 to 2026, and none for PerpCore or Perks. Percolator's "drains" were an authorized security challenge on designated test funds.

### Cited Findings
- A targeted search found no source matching ~$25M + perp vaults + oracle manipulation + long-tail tokens. The closest figures are:
  - Ostium (Arbitrum): ~$18M, an oracle signer key compromise, July 2026, RWA markets.
  - Resolv USR: ~$23M to $25M, a stablecoin mint exploit.

  [Decrypt (Ostium)](https://decrypt.co/373566/defi-exploit-ostium-oracle-hack); [Depegwatch, 24 Mar 2026 (Resolv)](https://depegwatch.com/2026/03/24/resolv-labs-stablecoin-depeg-after-attacker-mints-millions-hedging-tactics-for-defi-portfolios)
- The shattered.io roundup (10 Sep 2026) cites TRM Labs: 32 price-manipulation attacks in 2026 vs 12 in 2025. It names no perp-vault incident, no ~$25M figure and no 2025 to 2026 Solana case. REPORTED. [shattered.io, 10 Sep 2026](https://shattered.io/defi-price-manipulation-exploits-triple-32-2026/)
- Hyperliquid HLP thin-token losses in that window, for comparison:
  - JELLY (Mar 2025): unrealized −$12M to −$13.5M, ended at +$700k.
  - ETH whale (Mar 2025): ~$4M; Hyperliquid said it was not an exploit.
  - POPCAT (Nov 2025): ~$4.9M.
  - FARTCOIN (Apr 2026): ~$1.5M.

  REPORTED. [The Block, Mar 2025](https://www.theblock.co/post/345866/hype-drop-hlp-vault-loss-hyperliquid-whale-liquidation); [CoinGecko HLP analysis](https://www.coingecko.com/learn/hyperliquid-hlp-vault-analysis); [Forklog (FARTCOIN), search excerpt](https://forklog.com/en/unknown-attackers-exploit-hyperliquid-storage-via-fartcoin-pump/amp)
- Percolator: Anatoly Yakovenko said on 30 Nov 2026 that "All 16 rust version of percolator were drained or had a lof within 24 hours". This was a public security challenge with designated mainnet funds. The final Rust build was retired on 30 Nov and work moved to a Lean rewrite. One researcher found only an "11 basis point pricing discrepancy" with no loss of funds. REPORTED. [toly on X](https://x.com/toly/status/2127312826733928673); [KuCoin](https://www.kucoin.com/news/flash/solana-co-founder-reveals-all-16-rust-percolator-versions-drained-in-24-hours); [Phemex](https://phemex.com/news/article/solana-cofounder-reveals-all-16-rust-versions-of-percolator-were-hacked-within-24-hours-105244)
- PerpCore / Perks: no incident reports found.
- Long-tail Solana lending, 2025 to 2026: no oracle-manipulation incident found for Kamino, Save, MarginFi or Jupiter Lend. The only nearby Solana items:
  - Loopscale (Apr 2025).
  - Allbridge (Jul 2026): ~$1.65M pool manipulation (a bridge pool, not an oracle), using a ~$1.12M USDC flash loan sourced from Kamino. REPORTED (search excerpt). [CryptoDaily, Jul 2026](https://cryptodaily.co.uk/2026/07/allbridge-flash-loan-exploit-pool-manipulation)

### Inferences
- The "$25M" figure may be a sum of Hyperliquid HLP events. JELLY's peak paper loss (~$13.5M) + ETH whale (~$4M) + POPCAT (~$4.9M) + FARTCOIN (~$1.5M) ≈ $24M. That set is on Hyperliquid, not Solana, mostly not oracle-pool attacks, and JELLY's loss was not realized. **This is speculation; do not present it as the source.**
- Treat the claim as UNVERIFIED and do not use it on the proof page unless its primary source is found.

### Gaps
- No primary source for the "$25M" claim was found.
- Whether any permissionless Solana perp (Percolator forks, PerpCore, Perks) or permissionless lending market (Save permissionless pools, Kamino long-tail markets) has had a thin-pool oracle incident: none found. Absence of reports is not proof that none occurred.

---

## Q4. Non-Solana reference cases with the same pattern (Hyperliquid JELLY, POPCAT, XPL, 2026 equivalents)

### Takeaway
Hyperliquid's thin-token losses repeat, but they come from the **CEX-median oracle combined with HLP as backstop liquidator**, or from **own-book pricing** (hyperps), rather than from a single DEX-pool oracle. The closest non-Solana analogue to the meter's model is **YieldBlox on Stellar (Feb 2026)**: a lending pool priced from one illiquid on-chain DEX market.

### Cited Findings

**Hyperliquid oracle design (primary)**
- Perp oracle is a weighted median of spot prices: Binance 3, OKX 2, Bybit 2, Kraken 1, KuCoin 1, Gate IO 1, MEXC 1, Hyperliquid spot 1. Validators publish "every 3 seconds". Hyperliquid spot is excluded for assets whose primary liquidity is elsewhere; external sources are excluded for assets whose primary liquidity is on Hyperliquid. **VERIFIED** (current docs, accessed 2 Dec 2026; the 2025 configuration may have differed). [Hyperliquid docs: Oracle](https://hyperliquid.gitbook.io/hyperliquid-docs/hypercore/oracle)
- Mark price is the median of three inputs:
  1. The oracle price + a 150 s EMA of (HL mid − oracle).
  2. The median of HL best bid, best ask and last trade.
  3. A weighted median of CEX perp mids: Binance 3, OKX 2, Bybit 2, Gate 1, MEXC 1.

  **VERIFIED.** [Hyperliquid docs: Robust price indices](https://hyperliquid.gitbook.io/hyperliquid-docs/trading/robust-price-indices)

**JELLY (26 Mar 2025)**
- Accounts and positions: $7.17M deposited across three accounts; longs of $2.15M and $1.9M; a $4.1M short on a third account, passed to HLP because it was too large to liquidate.
- Price and withdrawals: JELLY +400% at peak; $6.26M withdrawn.
- Settlement: market closed at $0.0095; HLP "positive net income was $700,000 over the last 24 hours".
- Token context: market cap ~$25M on 26 Mar.
- Arkham post-mortem: `x.com/arkham/status/1905003328464883896`.

REPORTED. [Cointelegraph, 28 Mar 2025](https://cointelegraph.com/news/timeline-jelly-token-exploit-hyperliquid)
- HLP unrealized PnL briefly −$13.5M (CoinDesk); ~$12M (The Block / Lookonchain). REPORTED (search excerpts). [CoinDesk, 26 Mar 2025](https://hotfix.coindesk.com/markets/2025/03/26/hyperliquid-delists-jellyjelly-after-vault-squeezed-in-usd13m-tussle); [The Block, 26 Mar 2025](https://www.theblock.co/post/348314)
- Blockworks says settlement was at $0.0095 "as opposed to $0.50 that was being fed to oracles via decentralized exchanges". REPORTED (search excerpt); **likely a decimal error**, since +400% from ~$0.01 is ~$0.05. [Blockworks](https://blockworks.co/news/hyperliquid-decentralization-validator-put)

**POPCAT (12 to 13 Nov 2025)**
- ~$3M USDC from OKX split across 19 wallets; longs over $20M; a ~$20M buy order at $0.21 that was later pulled. Losses: "$4.9 million" bad debt for the vault; the attacker lost ~$3M. REPORTED. [Halborn, 14 Nov 2025](https://halborn.com/blog/post/explained-the-hyperliquid-hack-november-2025)
- Hyperliquid paused deposits and withdrawals. REPORTED (search excerpt). [The Block, 12 Nov 2025](https://www.theblock.co/news/defi/2025-11-12-hyperliquid-pauses-deposits-withdrawals-popcat-trading-scheme-speculation-378606)

**XPL pre-launch hyperp (26 to 27 Aug 2025)**
- Price and liquidations: XPL hyperp peaked near $1.80 (Binance pre-market peaked at $0.55); over $17M liquidated, mostly shorts (CoinGlass); liquidations then switched to ADL.
- Hyperliquid's statements: no bad debt; isolated-only margin; hyperps use no external spot oracle.
- New safeguards: mark price capped at 10x the 8-hour EMA, and external perp prices (e.g. Binance XPL) added to the mark formula. Hyperliquid said the cap "would not have changed any of today's liquidations or ADLs".
- One analyst: four addresses made >$46M.

REPORTED + quoted Hyperliquid statements. [The Block, 27 Aug 2025](https://www.theblock.co/amp/post/368486/hyperliquid-new-safeguards-following-whale-driven-xpl-pre-market-liquidations)
- One wallet bought ~15.2M XPL in ~2 minutes, moving the price from $0.60 to $1.80; a $16M USDC deposit (Lookonchain). REPORTED (search excerpt). [The Defiant](https://thedefiant.io/news/defi/whale-trades-on-hyperliquid-wipe-out-xpl-order-book-triggering-mass-liquidations)

**2026 equivalents**
- **Hyperliquid FARTCOIN, 9 Apr 2026:** four wallets; HLP ~−$1.5M. REPORTED (search excerpt). [Forklog](https://forklog.com/en/unknown-attackers-exploit-hyperliquid-storage-via-fartcoin-pump/amp); [Cointelegraph](https://cointelegraph.com/news/trader-loses-3m-fartcoin-hyperliquid-adl-liquidation)
- **YieldBlox (Blend V2 on Stellar), 22 Feb 2026:**
  - Market: borrow XLM/USDC against USTRY collateral.
  - Oracle: Reflector `CALI2BYU2JE6WVRUFYTS6MSBNEHGJ35P4AVCZYF3B6QOE3QKOB2PLE6M`, reading the USTRY/USDC SDEX market.
  - Price: ~$1.06 to ~$107.
  - Borrows: 1M USDC + 61.2M XLM ($9.85M).
  - Identifiers: pool `CCCCIQSDILITHMM7PBSLVDT5MISSY7R26MNZXCX4H7J5JQ5FPIYOGYFS`; manipulation txs `09e1a9d1…7cdb`, `60fe039e…5bef1`; oracle update tx `56466ad6…be51`.
  - Note: the XLM raw amounts in BlockSec's table do not reconcile with "61.2M XLM"; check on-chain.

  REPORTED-forensic. [BlockSec, 26 Feb 2026](https://blocksec.com/blog/yieldblox-dao-incident-on-stellar-oracle-misconfiguration-enabled-a-10m-drain)
- **YieldBlox detail from other sources:**
  - "No additional trades occurred within the VWAP window", so one trade set the price.
  - Loss figures: $10.2M vs Rekt's $10.97M.
  - Reflector says its infrastructure was not compromised.
  - Rekt says the adapter did not take a median.
  - ~$7.5M was frozen by Stellar validators.

  REPORTED (search excerpts). [rekt.news](https://rekt.news/yieldblox-rekt); [Halborn](https://www.halborn.com/blog/post/explained-the-yieldblox-hack-february-2026); [Blockaid](https://blockaid.io/blog/73-quarantined-how-blockaid-and-stellar-validators-contained-a-10m-price-manipulation-attack)
- **Tectonic (Cronos), early Sep 2026:** a thin-liquidity token pumped ~100x in 20 minutes; ~$75M borrowing exposure. The protocol identification is shattered.io's inference; it is unnamed in KuCoin's account. REPORTED, weak. [shattered.io](https://shattered.io/defi-price-manipulation-exploits-triple-32-2026/)

### Inferences
- For JELLY, the attack path ran through the token's **Solana DEX liquidity**: the spot pump that fed the CEX-median oracle (and HL spot) started there. A Solana-pool meter could estimate the cost to move JELLY spot, but the oracle's exact venue mix for JELLY is undocumented, so a backtest needs assumptions.
- POPCAT and XPL show a different attack class: thin **perp book** liquidity and spoofing, with no oracle manipulation. A "cost to move the oracle" meter would miss them unless it also models the perp venue's own book.

### Gaps
- Which venues fed Hyperliquid's JELLY oracle in March 2025, and which Solana pool was pumped: not found.
- YieldBlox attacker capital and the SDEX depth before the attack: not stated in BlockSec. Rekt or QuillAudits may have them but were not fetched.

---

## Q5. Prediction-market resolution manipulation tied to thin price sources

### Takeaway
Yes, there are 2026 cases. Polymarket's short-dated crypto up/down markets settled on an instant price snapshot that traders moved with Binance orders in the final seconds, especially in thin hours. Polymarket switched to 30 s and 60 s TWAPs on 7 Aug 2026. The underlying assets are deep (BTC, XRP), so the "thinness" is in time (the final seconds, overnight, weekends) rather than in the token.

### Cited Findings
- Stanford and Singapore Management University study of five-minute BTC contracts:
  - Scale: $8.2M collected by 821 accounts in windows classified as likely manipulated, over ~2 months.
  - Who lost: retail bore 93% of losses, excluding market makers.
  - Method: "accumulate a large position on Polymarket, then move the price on Binance during the settlement window".
- Polymarket's fix (announced 7 Aug 2026): TWAP of 30 s for five-minute markets and 60 s for 15-minute and four-hour markets, via Chainlink Data Streams.

REPORTED. [crypto.news, 10 Aug 2026](https://crypto.news/polymarket-five-second-exploit-manipulation-twap-fix/)
- About 16,000 five-minute contracts were studied. Settlement matched Binance's direction ~85% of the time. Flagged episodes were ~56% overnight UTC and ~44% on weekends. REPORTED (search excerpt). [Bloomberg Law](https://news.bloomberglaw.com/crypto/stanford-study-says-polymarket-crypto-bets-are-being-manipulated); [SMU SKBI PDF, 30 Jul 2026](https://skbi.smu.edu.sg/sites/skbi.smu.edu.sg/files/%5Bcurrent-domain%3Amachine_name%5D/news_room/20260730_CryptoNexa_Stanford%20study%20pins%20Polymarket%20bitcoin%20settlement%20manipulation%20on%20contract%20design.pdf)
- XRP 15-minute markets, January 2026: a trader extracted ~$233k. A ~$1M Binance spot buy two minutes before settlement moved XRP only ~0.5%. REPORTED (search excerpt). [Kaiko](https://www.kaiko.com/news/prediction-markets-face-a-pricing-infrastructure-problem); [Yahoo Finance](https://finance.yahoo.com/news/polymarket-trader-nets-233-000-061703636.html)
- Separate class: UMA vote manipulation of the $7M Ukraine minerals market (Mar 2025). This is not a price-source case. REPORTED. [CoinMarketCap](https://coinmarketcap.com/academy/article/polymarket-faces-backlash-as-dollar7m-ukraine-mineral-deal-bet-resolves-incorrectly-raising-manipulation-concerns)

### Inferences
- For a prediction-market module, the meter's input should be "cost to move the resolution source over its averaging window". Polymarket's own fix shows that a TWAP window raises the cost but does not remove the attack: a sustained push over the full window still works, as crypto.news noted.

### Gaps
- The arXiv paper itself was not retrieved. An arXiv link (2603.03136) appeared in search results, but its match to this study is unconfirmed. No prediction-market case was found whose resolution source was a **thin DEX pool on Solana**.

---

## Q6. Which cases have pool-level data (pool address, pre-attack reserves) available publicly, so the meter's numbers can be recomputed?

### Takeaway
None of the sources publishes pre-attack reserves directly. Three cases publish enough on-chain identifiers to rebuild them: **YieldBlox** (all tx hashes, oracle and pool addresses), **Solend USDH** (pool IDs and some tx signatures, but no Saber pool address), and **Nirvana** (attack tx and treasury). Mango can be rebuilt only for its on-chain leg. Drift, Loopscale and the Hyperliquid cases lack pool identifiers in the sources read.

### Cited Findings
- **YieldBlox:** pool, oracle and USTRY/USDC issuer addresses, plus the manipulation, oracle-update, supply and borrow tx hashes. [BlockSec, 26 Feb 2026](https://blocksec.com/blog/yieldblox-dao-incident-on-stellar-oracle-misconfiguration-enabled-a-10m-drain)
- **Solend USDH:** Solend pool IDs, the 28 Oct pump and arbitrage tx signatures, the USDC sizes (203k, 113k) and UTC times. No Saber pool address or reserves. [HackMD](https://hackmd.io/@prastut/Bkxx_JC-h)
- **Nirvana:** attack tx, treasury and attacker addresses. [rekt.news, 29 Jul 2022](https://rekt.news/nirvana-rekt/)
- **Mango:** attacker wallet, Mango account and funding/deposit txs. [rekt.news](https://rekt.news/mango-markets-rekt/). Two of the three oracle inputs were CEXs (FTX, AscendEX) per [Kaiko](https://blog.kaiko.com/mango-markets-and-the-benefits-and-limitations-of-oracles-753ce6d2a732).
- **Drift:** the attacker withdrawal account and the admin-transfer txs only. No CVT mint or Raydium pool address. [BlockSec, 3 Apr 2026](https://blocksec.com/blog/drift-protocol-incident-multisig-governance-compromise-via-durable-nonce-exploitation)
- **Loopscale, JELLY, POPCAT, XPL, FARTCOIN:** no pool or tx identifiers in the sources read. [Halborn (Loopscale)](https://www.halborn.com/blog/post/explained-the-loopscale-hack-april-2025); [Halborn (POPCAT)](https://halborn.com/blog/post/explained-the-hyperliquid-hack-november-2025)

### Inferences
- On Solana, each confirmed transaction stores pre- and post-token balances for every account it touches. Given an attack tx signature, the AMM vault reserves **immediately before** the pump can be read from the tx metadata (Solscan or an archive RPC). This works for Solend USDH once the 2 Nov pump signatures are found (the HackMD note links them only as "(tx)"), and for Nirvana. This is my inference from how Solana tx metadata works; I did not test it on these txs.
- For Stellar (YieldBlox), the SDEX order book and trades for the USTRY/USDC pair can be queried historically. Stellar Horizon trade history is my assumption and was not checked in this research.
- For Mango, only the on-chain MNGO-USDC market leg can be rebuilt. Historical FTX and AscendEX depth would need a commercial data vendor; Kaiko's analysis implies it holds such data, but this is unconfirmed.
- Suggested backtest priority given the data:
  1. Solend USDH: single AMM pool, known pump size, known stake.
  2. YieldBlox: single DEX market, full tx list.
  3. Mango: on-chain leg plus CEX caveat.
  4. Drift CVT: a near-zero-liquidity "sanity" case, flagged as needing admin compromise.
  5. JELLY: a Solana-token spot pump feeding a perp oracle; venue mix assumed.

### Gaps
- Saber USDH-USDC pool address and pre-attack reserves; the 2 Nov 2022 pump tx signatures.
- The CVT Raydium pool address and the CVT mint address.
- The RateX PT market and pool that Loopscale priced.
- JELLY's Solana DEX pool and Hyperliquid's JELLY oracle venue mix in March 2025.
- Pre-attack SDEX depth for USTRY/USDC.
