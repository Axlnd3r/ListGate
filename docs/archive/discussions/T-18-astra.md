# T-18 design discussion: Astra's proposal (read-only run, 7 Dec 2026)

Claude asked Astra (GPT-6.2-Astra, xhigh, read-only `codex exec`) for a design proposal for the Markets pages in the Rarible style. Its answer, unedited, follows. Claude's decisions on it are in `docs/tasks/T-18.md` ("Decisions on Astra's proposal").

---

**T-18 should put a tradeable question above the fold.** A judge landing on `/markets` should immediately see which coin the question concerns, when it resolves, how much liquidity TenMon allowed, and what one test dollar buys on PREDICT’s pm-AMM.

### 1. Markets home

Use the near-black canvas, `#27272a` hairlines, 16 px card padding, and 8 px gaps. Keep Geist headings and JetBrains Mono for prices, controls, and tables.

- **Sticky search** beneath the site header finds symbols, pool addresses, and market questions. Label the two data sources plainly throughout the page: PumpSwap prices come from mainnet, and TenMon trades settle on devnet.
- **Featured market** uses Claude’s most-traded open market, falling back to the newest open one. Put the full question, UTC expiry, YES price, opening deposit, and one-tap ticket on the left, with real coin art on the right. A missing image gets a symbol tile. If every market has ended, feature the latest resolution with **View evidence**.
- **New on PumpSwap** shows six square coin tiles across, swipeable on mobile. Each carries art, symbol, pool age, spot price, and signed 24h change when available. Join by pool address. **Trade market** opens the matching question, or a filtered list when several exist. **View gate** opens the existing pool analysis and creation flow. Refresh discovery at the source cadence and keep a selected ticket pinned while its quote is active.
- **Markets table** has Open, Awaiting resolution, Resolved, and All pills. Default to Open, ranked by confirmed trades, with question, YES price or outcome, expiry, trades, volume, and opening deposit. Right-align numbers. On mobile, retain question, price, and expiry. Finish with the latest confirmed fill linked to Explorer.

### 2. Market detail

Put the question and UTC countdown above a two-column layout. The left side shows **YES price on pm-AMM** from actual fills, with a separate **Underlying coin · USD** tab reusing `LiveChart`. The right side holds the trade ticket. On mobile, put the ticket before the charts.

**Buy / Sell** selects the operation. **YES / NO** selects the outcome. Buyers enter collateral, sellers enter outcome tokens. Before signing, show estimated receipt, fee, minimum received, and available balance. After confirmation, show the actual balance change and transaction link. At expiry, replace trading with the keeper’s resolution status. Enable manual resolution when eligible and **Claim** when the burner holds winning tokens.

**Sized by the gate** shows the estimated cost for this specific strike at creation, that cost divided by three, the actual opening deposit, and today’s vault balance. These can differ. The coin rail’s +10% keeper estimate belongs to the pool analysis. **Resolution evidence** shows the strike, median, observed sample count, 15-second spacing, outcome, and Explorer memo. Label the stored digest as a SHA-256 prefix. Expose timestamped samples when available.

### 3. Accent

Keep TenMon red `#FF453A` for the primary action and selected control. Give YES and NO equal-weight text labels and mark selection with a check. Use `+`/`−` and arrows for deltas. This keeps red from implying that buying NO or a falling price is the preferred action.

### 4. First trade and credible traction

Default the featured ticket to **Buy YES · 1 test tUSD**, with NO beside it and the estimate visible. One deliberate tap can fund an empty burner, refresh the quote within the displayed minimum, sign, and relay. Show progress immediately. The ten-second acceptance target is **time to initiate** from a fresh browser. Confirmation has its own visible state.

Beside the ticket, explain why pm-AMM fits: a newly listed coin can have executable two-sided quotes from one capped deposit before any maker posts an order, and the curve adjusts liquidity as expiry approaches. [PREDICT SDK reference](https://predict-pm-amm.dev/llms.txt)

Show confirmed swaps, distinct trading wallets, collateral volume, and observed fees. Publish the counting window, indexed-through slot, team exclusions, and recent signatures. Exclude faucets, deposits, claims, and keeper actions. Label partial coverage explicitly.

### 5. Contract changes

Add pool creation and observation times, source/slot/exactness, linked open PDAs, index coverage, and fill signature, direction, size, and fee. Request expiring buy/sell quotes with minimum output and a detail response carrying fills and resolution evidence. Keep fill history off home cards. The sprint uses tUSD while the sponsor kit specifies mUSDC. Claude should settle the collateral choice and return the actual symbol and mint for display. [Sponsor kit](https://predict-pm-amm.dev/hackathon.md)

### 6. Ownership and estimate

The proposed route, component directory, and scoped CSS cover the layouts. Add `apps/web/components/MarketTrade.tsx` to the allowlist so home and detail share its existing burner, signing, and relay logic. Reuse `CreateMarket` through the pool page.

**Estimate: three working days** after the data and action contracts settle. The highest-risk path is a fresh burner funding while the featured quote expires. Acceptance should cover faucet throttling, expiry during funding, and recovery after an ambiguous submission without placing a second trade.