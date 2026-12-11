> Historical design notes from TenMon (2–8 Dec 2026). Current behaviour is described in README.md.

# TenMon: Blueprint

**Status: APPROVED (v1, 2026-12-04, by the user: §0 D1–D7 as listed below).**
Implementation follows `docs/PLAN.md`. Any change after approval is recorded in `docs/DECISIONS.md` first.
Owner of this document: Claude (the brain and manager). Workers: DeepSeek V4.1 Flash, Gemini 4 Hydrogen, GPT-6 Luna, running as CLIs on the user's machine (see `docs/TEAM.md`). Decision maker: the user.

"TenMon" is the product name, chosen by the user on 2026-12-04. "ListGate" was the working name.

---

## 0. Decisions to confirm before approval

The user approves the blueprint by accepting these defaults or changing them.

| # | Decision | Recommended default | Why |
|---|---|---|---|
| D1 | Project name | **TenMon** (decided by the user, 2026-12-04) | A gate before a market lists a token. Working name was ListGate |
| D2 | Scope for 8 Dec (Solana) | Milestones M0–M3 (§12): PumpSwap gate, on-chain board, pm-AMM gated market | "Pick one wedge and make it excellent" (Solana judges). PumpSwap is the pool type percolator.trade floors today |
| D3 | Safety factor `S` | 3 | Policy choice, shown on every verdict. Not a prediction |
| D4 | pm-AMM resolver authority | A project devnet key, disclosed on the page | pm-AMM resolution is manual today; we publish the rule and the evidence |
| D5 | Repo visibility | Public from day 1 | Both hackathons want a public repo, and build-in-public posts point to it |
| D6 | Hosting | Vercel for `apps/web`; resolver and sampler run from the user's machine | Judges need a live URL. Background processes stay simple |
| D7 | Math library in `packages/core` | `decimal.js`, precision 50, no JS `number` in cost math | "Are the numbers right?" is the CoinGecko Trading track lens |

---

## 1. One-liner and problem

**One-liner:** before a market lists a long-tail Solana token, TenMon shows what it costs to fake that token's price, compares it with the money the market puts at stake, and publishes the verdict on-chain.

**Problem.** Perps, lending and prediction markets read a token's price from an oracle. For small tokens the oracle often reads one thin DEX pool. If moving that pool costs less than what the attacker can take from the market, the market will be drained. Real case: Solend USDH (2 Nov 2022). The oracle tracked one Saber pool. The attacker used 113k USDC to push USDH from about $1 to about $8.8, blocked arbitrage by spamming the pool account, borrowed against the inflated collateral, and left $1.26M of bad debt. The reported net loss of the pump itself was about 600 USDC.

**Why now.** Permissionless perps launchers on Solana price markets straight from DEX pools. percolator.trade (open source, devnet) lets anyone launch a perp for any token with a PumpSwap or Meteora pool. Its only gate is a static $1,000 quote-depth floor, and only on PumpSwap. Switchboard shut down in Sep 2026 (secondary source), which pushes more long-tail tokens to pool-derived prices.

**Contrarian truth (the pitch):** there is no single "correct" manipulation cost. It ranges over 100x to 1000x depending on who controls transaction ordering and how the oracle samples. The value is a range with written, checkable assumptions. A single traffic-light colour is not enough.

## 2. Users

1. **Primary:** market creators on permissionless launchers (percolator.trade) and prediction-market creators (pm-AMM). They decide whether to list and how big.
2. **Secondary:** lending curators (Kamino has many "curated" markets) choosing collateral and caps.
3. **Tertiary:** traders checking whether a market they use is safe.

Success for a user: in under a minute they get a verdict, the cheapest attack path, the max safe market size, and every assumption behind it.

## 3. What the user sees

1. **Home:** search by token (mint or symbol) or paste a pool, market or reserve address.
2. **Token report:**
   - the token's pools (from CoinGecko), with the pool the oracle reads highlighted;
   - the push cost table: +5/+10/+25% and −5/−10/−25%, showing capital needed and exactness;
   - the cost range per scenario on a log-scale bar, with the headline (cheapest) number first;
   - the verdict (PASS/WARN/FAIL) and the max safe size for each oracle profile;
   - an "Assumptions" panel and a "Sources" panel. Every number carries its source, time or slot, and an exactness label.
3. **Market check:** a percolator market, a Kamino reserve or a pm-AMM market. Shows money at stake and the verdict.
4. **Board:** the on-chain verdict log (devnet) with explorer links. This is the track record.
5. **Gated markets:** pm-AMM devnet price markets whose liquidity is capped by the gate. Judges trade with one tap using burner wallets.
6. **Proof (M4):** the Solend USDH replay: the pool state before the attack, and the verdict TenMon would have given.
7. **Badge:** an embeddable SVG, e.g. "TenMon: PASS · max safe $X · assumptions". This is the distribution loop.

## 4. Architecture

```
            CoinGecko API ──┐                       ┌── Solana mainnet (READ ONLY: pools, vaults, reserves)
   (discovery, OHLCV,       │                       │   via Helius / OrbitFlare RPC
    trades, holders,        ▼                       ▼
    megafilter, WS)   ┌──────────────── packages/data ────────────────┐
                      │ coingecko client · pool readers · stake readers│
                      └──────────────────────┬─────────────────────────┘
                                             │ Sourced<...> values (source, time/slot, exactness)
                                             ▼
                      ┌──────────────── packages/core (pure, no I/O) ───┐
                      │ pool math · oracle profiles · scenarios · verdict│
                      └──────────────────────┬──────────────────────────┘
                 ┌───────────────────────────┼───────────────────────────┐
                 ▼                           ▼                           ▼
          apps/web (Next.js)          apps/resolver (node)        packages/board-sdk
   pages · /api/gate · badge     pm-AMM sampler + resolve        read/write verdicts
                 │                           │                           │
                 └──────────── Solana devnet (ALL WRITES) ───────────────┘
                     programs/board (Anchor)   ·   pm-AMM program
```

Repo layout (pnpm workspace, TypeScript strict, Node 24):

```
TenMon/
  AGENTS.md  GEMINI.md  CLAUDE.md  README.md  .env.example  .gitignore
  docs/        BLUEPRINT.md  DECISIONS.md  PANDUAN.md  tasks/  research/
  packages/core/        pure math: pools, profiles, scenarios, rewards, verdict
  packages/data/        CoinGecko client, Solana readers, stake readers (Kamino, percolator, pm-AMM)
  packages/board-sdk/   TypeScript client for programs/board
  programs/board/       Anchor program (Rust), devnet
  apps/web/             Next.js: pages, /api/gate, /api/badge, /api/assumptions/[hash]
  apps/resolver/        pm-AMM gated markets: sampler + resolver
  apps/backtest/        Solend USDH replay (M4)
  tools/reference/      independent math reference (not packages/core; parity check, see docs/TEAM.md)
```

Each unit has one purpose and a typed interface. `packages/core` never does I/O, so every number it produces can be tested from fixtures.

### Core interfaces (TypeScript sketch)

```ts
type Exactness = "exact" | "approx" | "assumed" | "unverified";
type Source = "coingecko" | "rpc" | "computed" | "assumed" | "manual";
interface Sourced<T> { value: T; source: Source; at: string /* ISO UTC */; slot?: number; exactness: Exactness; note?: string }

type Dex = "pumpswap" | "raydium-cpmm" | "raydium-amm-v4" | "raydium-clmm" | "orca-whirlpool" | "meteora-dlmm" | "saber-stableswap";
interface PoolState {
  address: string; dex: Dex; baseMint: string; quoteMint: string;
  baseReserve: Sourced<Decimal>; quoteReserve: Sourced<Decimal>;   // in token units after decimals
  quoteUsd: Sourced<Decimal>;                                       // USD per 1 quote token
  feeBps: Sourced<number>;
  clmm?: { liquidity: Sourced<Decimal>; sqrtPrice: Sourced<Decimal> /* plus ticks when exact */ };
  stableswap?: { amp: Sourced<Decimal> };
  slot: number;
}

interface PushCost { direction: "up" | "down"; moveBps: number; capitalUsd: Decimal; exactness: Exactness }
function pushCost(pool: PoolState, direction: "up" | "down", moveBps: number): PushCost;
function roundTripLossVsArb(pool: PoolState, direction: "up" | "down", moveBps: number): Decimal; // §5.3

type ProfileKind = "SPOT_AT_READ" | "KEEPER_MEDIAN" | "RESOLVER_MEDIAN" | "TWAP_RAYDIUM_OBS" | "EMA_SCOPE";
interface OracleProfile {
  kind: ProfileKind;
  samplesTotal: number;        // N samples the oracle combines
  samplesNeeded: number;       // k the attacker must control to move the oracle output
  sampleSpacingSec: number;
  holdSec: number;             // time the manipulated price must persist
  atomicReadable: boolean;     // can the oracle read be forced inside the attacker's own bundle?
  spotMoveBpsFor(targetMoveBps: number): number;  // spot move needed for a given oracle move
  params: Record<string, Sourced<number | string>>;
}

type Scenario = "A_ATOMIC_BUNDLE" | "B_LEADER_WINDOW" | "C_TIMED" | "C_CONTINUOUS";
interface ScenarioCost { scenario: Scenario; applicable: boolean; reason: string; costUsd?: Decimal }
interface CostRange { capitalUsd: Decimal; scenarios: ScenarioCost[]; headline: ScenarioCost; upper: ScenarioCost }
function costRange(pool: PoolState, profile: OracleProfile, targetMoveBps: number, arbCloseSec: Sourced<number>): CostRange;

type StakeModel =
  | { kind: "perps"; positionLimitUsd?: Sourced<Decimal>; vaultUsd: Sourced<Decimal> }
  | { kind: "lending"; borrowableUsd: Sourced<Decimal>; depositRoomUsd: Sourced<Decimal>; ltv: Sourced<Decimal> }
  | { kind: "pm"; vaultUsd: Sourced<Decimal> };
function reward(stake: StakeModel, targetMoveBps: number): Decimal;
interface Verdict { verdict: "PASS" | "WARN" | "FAIL"; ratio: Decimal; maxSafeUsd: Decimal; safetyFactor: Decimal; assumptionsHash: string }
function verdict(range: CostRange, stake: StakeModel, targetMoveBps: number, safetyFactor: Decimal): Verdict;
```

## 5. Cost model

All formulas are evaluated with `decimal.js`. Every formula needs hand-checked test vectors (§14).

### 5.1 Constant-product pools (PumpSwap, Raydium CPMM, Raydium AMM v4): exact
Reserves: base `X`, quote `Y`; price `P = Y/X`. Let `s = sqrt(1+u)` for a push up by `u`.

- **Push up** (buy base with quote): quote into the reserves `ΔY = Y·(s − 1)`. Gross quote paid = `ΔY / (1 − f)` when the fee `f` is taken from the input. **Verify how each DEX takes its fee** (input or output side, LP and protocol split) from its program source or SDK before coding, and record it in the reader.
- **Push down** by `d`: base into the reserves `ΔX = X·(1/sqrt(1−d) − 1)`, gross `ΔX/(1−f)`. Capital in USD = gross base × price before the push × quote USD price.
- **Sanity anchor:** for `Y = $1,000` (the percolator floor), +10% needs `ΔY ≈ 0.0488·Y ≈ $48.8` and +25% needs `≈ 0.118·Y ≈ $118`, before fees.

### 5.2 Other pool types
- **CLMM (Raydium CLMM, Orca Whirlpool).** Inside one liquidity range, `ΔY = L·(√P1 − √P0)`. Across ticks, sum the ranges using `liquidity_net` from the tick arrays (exact). v1 may use constant active `L` and must label the result `approx`. Vault balances overstate near-price depth for CL pools, so never use them as depth.
- **DLMM (Meteora).** Sum the quote needed to consume bins from the active bin up to the target price (bin step in bps). Bins outside the fetched range make the result `approx`.
- **StableSwap (Saber, backtest only).** Curve invariant with amplification `A`, solved numerically (Newton). Read `A` and the reserves from the pool account. Saber is NOT constant-product.

### 5.3 Loss per round against arbitrage (constant product, fees ignored)
The attacker pushes the price up by `u`, then an arbitrageur pushes it back. The attacker's loss equals the arbitrageur's profit:

`L(u) = Y·(s − 1)² / s`, with `s = sqrt(1+u)`.

Derivation: the attacker pays `Y(s−1)` quote for `X(1 − 1/s)` base, which is worth `Y(1 − 1/s)` at the true price. The difference is `Y(s − 1 − 1 + 1/s) = Y(s−1)²/s`.
Check: `Y = $25,000`, `u = 25%` → capital ≈ $2,951, `L` ≈ $311. Add the attacker's own fee on each push.
If the attacker reverses its own trade with no trade in between, the loss is only the fees on both legs (constant product is path-independent).

### 5.4 Scenarios (Solana-specific)
Inputs: the profile (`k` samples needed, spacing, `holdSec`, `atomicReadable`), the target oracle move, and the arbitrage close time `a` (seconds; `assumed` until measured, see §10).

| Scenario | Applies when | Cost |
|---|---|---|
| **A. Atomic bundle** (Jito, anyone) | `atomicReadable` and `k = 1` | fees on both legs + tip |
| **B. Leader window** (≤ 4 consecutive slots ≈ 1.6 s; needs a validator or collusion) | all `k` samples fit inside 1.6 s | fees on both legs per push |
| **C-timed** (open market, attacker pushes just before each sample) | always | `k · (L(u_spot) + fee on push)` |
| **C-continuous** (open market, attacker re-pushes every time arbitrage closes the gap) | always | `ceil(holdSec / a) · (L(u_spot) + fee on push)` |

- **Headline** = the minimum over the applicable scenarios, over BOTH directions (up and down). This mirrors Euler's oracle grading.
- **Upper** = C-continuous.
- **Capital required** is shown separately, because it is mostly recoverable working capital, not cost.
- The scenario A result for SPOT_AT_READ oracles of third-party protocols is a **hypothesis** (see §15). Label it "untested".

## 6. Oracle profiles

`u_spot` is the spot move the attacker must create so the oracle output moves by the target.

| Profile | Used by | Parameters (verify in source before use) | k and holdSec | atomicReadable |
|---|---|---|---|---|
| `SPOT_AT_READ` | Oracles that read pool spot when called | none | k = 1, hold 0 | true only if the read is permissionless on-chain and can sit in the same bundle |
| `KEEPER_MEDIAN` | percolator.trade (`dcccrypto/percolator-oracle-keeper`) | median over a 90 s window at about 7 s cadence (about 12 samples); circuit breaker (max move per step, confirm trips, cumulative bound); engine mark clamp in bps per slot; quote-depth floor `MIN_POOL_LIQUIDITY_USD` = 1000 on PumpSwap only | k = majority (7 of 12), hold ≈ (k−1)·7 s plus the clamp time `target/clamp·0.4 s` | false: off-chain reads at times the attacker does not control |
| `RESOLVER_MEDIAN` | Our pm-AMM resolver (§9) | window `W` = 10 min before `endTs`, every 20 s (30 samples), median across all qualifying pools | k = 16, hold ≈ 5 min | false |
| `TWAP_RAYDIUM_OBS` (M4) | Raydium CLMM observation TWAP | write ≥ 15 s apart; the tick is weighted by the whole time since the last write (quiet-pool amplifier) | from the observation state | false |
| `EMA_SCOPE` (M4) | Kamino Scope EMA | EMA 1 h to 7 d, sample ≥ 30 s | from the Scope config | see §15 |

For median profiles with `k` = majority, `u_spot = u_target`. TWAP and EMA profiles derive `u_spot` from their weights (Bentley: `ln(q/p) = (W/w)·ln(1+x)`).

## 7. Money at stake, reward and verdict

- **Perps:** `reward(u) = min(positionLimit·u, vault)`. If no position limit is readable, use the vault balance as the bound and label it.
- **Lending** (token used as collateral): an attacker deposits collateral worth `C` at the true price and borrows `min(borrowable, C·(1+u)·LTV)`. This pays only if `(1+u)·LTV > 1`. The best choice is `C* = borrowable / ((1+u)·LTV)`, which gives `reward = borrowable·(1 − 1/((1+u)·LTV))`, limited by the remaining deposit room. v1 uses max LTV and notes that liquidation threshold and borrow factors are ignored.
- **Prediction market (pm-AMM, price ≥ strike):** `reward ≤ vault USDC`. v1 uses the vault balance as the upper bound.
- **Verdict:** `ratio = headlineCost / reward`. PASS if `ratio ≥ S`, WARN if `1 ≤ ratio < S`, FAIL if `ratio < 1`.
- **Max safe size:** the largest stake whose `reward × S ≤ headlineCost`. Perps: `positionLimit = cost / (u·S)`. PM: `vault = cost / S`. Lending: `borrowable = cost / (S·(1 − 1/((1+u)·LTV)))`.
- **Assumptions hash:** sha256 of the canonical JSON of every input and assumption. It is served at `/api/assumptions/<hash>` and stored on-chain.

## 8. On-chain board (`programs/board`, Anchor, devnet)

- `init_config(publisher)`: a Config PDA (`[b"config"]`) stores the admin and the publisher.
- `publish_verdict(args)`: only the publisher may call it. It creates or updates a Verdict PDA with seeds `[b"verdict", subject, &[profile_kind]]`, where `subject` is the pool, market or reserve pubkey. It emits a `VerdictPublished` event with every field; the event history is the track record.
- Verdict fields: `version u8, subject Pubkey, profile_kind u8, verdict u8 (0 PASS, 1 WARN, 2 FAIL), scenario u8, target_move_bps u32, capital_usd_e6 u64, headline_cost_usd_e6 u64, upper_cost_usd_e6 u64, reward_usd_e6 u64, max_safe_usd_e6 u64, safety_factor_bps u32, assumptions_hash [u8;32], data_slot u64, published_at i64, publisher Pubkey`.
- The program holds no funds. `packages/board-sdk` gives `getVerdict(subject, profile)` and `publishVerdict(...)`.
- "Why Solana": any Solana program can read the account directly to refuse a listing, and the attack model is Solana-specific (Jito bundles, leader windows, keepers).

## 9. pm-AMM gated price markets (devnet)

Facts (from `predict-pm-amm.dev/hackathon.md`, read 2026-12-03):
- Program `GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y` (the same ID on devnet and mainnet).
- Devnet mUSDC `3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ` (6 decimals). Faucet `POST https://pm-amm-devnet.vercel.app/api/faucet`.
- SDK `@pm-amm/sdk`: `client.send.createMarket({ name, durationSecs, initialPriceBps, depositUsdc })`, `swap`, `depositLiquidity`, `resolveMarket(market, "yes"|"no")`, `claimWinnings`.
- 2% swap fee on the USDC leg.
- Resolution is manual: the market creator is the authority and resolves after `endTs`.
- A burner wallet kit is available (`predict-pm-amm.dev/burner/`).
- **Always pass the devnet RPC and the devnet mUSDC mint.**

Flow:
1. A creator picks a token, a strike and an end time.
2. TenMon computes the verdict with `RESOLVER_MEDIAN`. Liquidity is capped at max safe size. The cap is enforced by our app and published on the board, so it is an advisory cap; the pm-AMM program cannot enforce it, and we say so.
3. The market is created with `depositUsdc = min(requested, maxSafe)` and the name "Will TOKEN be ≥ $STRIKE at TIME UTC? (gated by TenMon)".
4. Judges trade with burner wallets.
5. In the last `W` minutes, `apps/resolver` samples every qualifying pool's spot every 20 s (RPC, with slots) and stores the samples.
6. After `endTs` it takes the median, publishes the evidence JSON and its hash, and calls `resolveMarket`.
7. Later, with the user's explicit yes: offer this as an "oracle adapter with manipulation-cost guard" PR to `sparkfun-labs/pm-amm`. They list contributors with a merged PR as authors.

## 10. Data sources and sponsor usage

**CoinGecko must be a core part of the product** (track rule). Verify every endpoint name, parameter and plan tier in the CoinGecko docs (Docs MCP) before coding. Paths below come from research notes.

| Feature | CoinGecko data | Phase |
|---|---|---|
| Find all pools of a token, with dex, reserve and volume | on-chain token pools (`/onchain/networks/solana/tokens/{mint}/pools`) | M0 |
| Cross-check pool price and reserve against RPC | pool by address | M0 |
| Price chart and realized volatility per pool | pool OHLCV (minute; second where available) | M1 |
| **Arbitrage close time per token** (the moat dataset): when one pool deviates from the others, how many seconds until it re-aligns | second/minute OHLCV across all pools of the same token | M4 (v1 uses an `assumed` default of 1 slot, labeled) |
| Idle gaps (quiet pools are easier to move) | pool trades | M4 |
| Holder concentration | token info and holders | M4 |
| Leaderboard of thin pools behind listed markets | on-chain megafilter (Analyst-only) | M4 |
| Live deviation alerts | WebSocket | M4 |
| Money at stake elsewhere (perps OI on other venues) | derivatives tickers | M4 |

- Attribution "Data: CoinGecko" with a link wherever CoinGecko data is shown. Cache responses. Analyst tier: 500 RPM, 500k calls/month.
- **Helius** (free Developer plan for 1 month): mainnet read RPC (`getMultipleAccounts` for pools and vaults); transaction history with pre/post token balances to rebuild past reserves (Solend backtest).
- **OrbitFlare** (free Developer plan for one week from the hackathon start): low-latency RPC and WebSocket for slot-level pool sampling (resolver, arbitrage cross-check).
- **Solana:** board program, pm-AMM devnet markets, wallet (burner) trades, mainnet pool reads.
- **pm-AMM:** §9.

## 11. Known addresses and facts (verify before use)

| Item | Value | Source |
|---|---|---|
| PumpSwap AMM program | `pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA` | percolator-launch `app/lib/dex-pool-owner.ts` |
| percolator devnet wrapper | `ETDLAdiAyWnEUngspYczTXUceT6X8f92eZQvr8nmSkWB` | percolator-launch `app/lib/program-ids.ts` (2026-10 relaunch) |
| percolator mainnet wrapper (lab mode, not public) | `ESa89R5Es3rJ5mnwGybVRG1GrNt9etP11Z5V2QWD4edv` | same file |
| percolator keeper | repo `dcccrypto/percolator-oracle-keeper`; reads MAINNET pools, pushes to DEVNET markets via `PushAuthMark` | its README |
| pm-AMM program | `GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y` | predict-pm-amm.dev |
| Kamino API | `https://api.kamino.finance` (`/v2/kamino-market`, `/kamino-market/{market}/reserves/metrics?env=mainnet-beta`) | queried 2026-12-03 |
| Kamino Altcoins Market | `ByYiZxp8QrdN9qbdtaAiePN8AAr3qvTPppNJDpf5DVJ5` (BONK, PENGU, POPCAT, WIF collateral; about $143k USDC borrowable on 2026-12-03) | same API |
| Perk | program `3L72e4b8wKJ8ReMpLUeXxVNrRGpiK6m4VYxeSnecpNW2`, last tx 2026-04-25: inactive | mainnet RPC |
| Solend USDH pools | Kamino `Epa6Sy5rhxCxEdmYu6iKKoFjJamJUJw8myjxuhfX2YJi`, Stable `GktVYgkstojYd8nVXGXKJHi7SstvgZ6pkQqQhUPD7y7Q`, Coin98 `7tiNvRHSjYDfc6usrWnSNPyuN68xQfKs1ZG2oqtR5F46`; the Saber pool address and the 2 Nov pump txs still have to be traced | research notes |

## 12. Milestones (UTC; WIB = UTC+7)

| Milestone | Target | Content |
|---|---|---|
| M0 | 4 Dec | Monorepo scaffold, env, CoinGecko client + discovery, PumpSwap reader, constant-product math with tests |
| M1 | 6 Dec | Profiles `SPOT_AT_READ`, `KEEPER_MEDIAN`, `RESOLVER_MEDIAN`; scenario engine; reward and verdict; `/api/gate`; token report page |
| M2 | 7 Dec | Board program on devnet plus publish; pm-AMM gated market (create, burner trade, sampler, resolve); board page; badge |
| M3 | **8 Dec 12:00 UTC** (buffer before the **21:00 UTC** hard close = 9 Dec 04:00 WIB) | README, screenshots, ≤ 3 min video, live URL, Solana submission (the user submits) |
| M4 | **15 Dec 18:00 UTC** (hard close 23:59 UTC = 16 Dec 06:59 WIB) | CoinGecko depth (arbitrage meter, megafilter leaderboard, holders, trades idle gaps, WebSocket alerts, derivatives OI); CLMM and DLMM readers; Solend USDH replay; Kamino stake reader; percolator drop-in for `MIN_POOL_LIQUIDITY_USD`; CoinGecko submission (the user submits) |

The CoinGecko free Analyst key form closes **12 Dec 23:59 UTC**. Claim it now.

## 13. Demo script (≤ 3 minutes)

1. 0:00. Solend USDH in 20 seconds: one pool, $113k, $1.26M bad debt.
2. 0:20. "percolator.trade lists any PumpSwap pool with $1,000 of quote depth." Paste such a pool. TenMon shows: +10% needs about $49 of capital. The cheapest hold cost under the keeper's 90 s median is $X. Max safe position is $Y. Verdict FAIL above $Y.
3. 1:10. The verdict on the devnet board, in the explorer.
4. 1:30. A gated pm-AMM market: liquidity capped by the gate; a burner-wallet trade; the resolver evidence.
5. 2:20. CoinGecko at work: pools, OHLCV, and the arbitrage-speed measurement (M4 for the CoinGecko video).
6. 2:40. Why Solana, and what TenMon does not catch (admin key takeovers, order-book spoofing, account-validation bugs).

## 14. Testing and "the numbers must be right"

- `packages/core`: tests first. Hand vectors with the arithmetic written in the test comment, e.g. the $1,000 and $25,000 anchors in §5. Property tests (fast-check): cost rises with `u` and with depth, `L(u) ≥ 0`, self-reversal costs fees only, and up/down consistency. Parity with an independent reference script for constant product and StableSwap.
- `packages/data`: parse tests from recorded account bytes (base64 fixtures). Live smoke tests only behind an env flag.
- `programs/board`: Anchor tests on localnet. Only the publisher writes; fields round-trip; the event is emitted.
- `apps/web`: render tests check that every number shows its source, time and exactness label, and that the CoinGecko attribution and the disclaimer are present.
- No JS `number` in cost math. No fabricated or placeholder data on screen. Leaked keys or fabricated results disqualify a CoinGecko entry.

## 15. Safety, ethics, legal

- Mainnet is **read-only**. Every write goes to devnet. No real funds. No token.
- Never execute or rehearse a manipulation against a mainnet pool or a protocol we do not own. Attack demos use only devnet pools and markets we create.
- **Third-party oracle hypotheses** (scenario A against a live protocol's oracle): untested. The details live in a private note outside this public repo. Test only on a local fork. If one holds, the user reports it privately to that protocol's bug bounty. Never put it in a demo, a post, a bot prompt or this repo.
- A **real-money FAIL** (for example a Kamino reserve) is not published before a private notice. The user decides.
- Disclaimer on every page: research tool, not financial advice; estimates with stated assumptions; devnet.
- No claim of endorsement by Solana, CoinGecko, PREDICT, Helius, OrbitFlare, percolator or Kamino.

## 16. Out of scope (YAGNI)

Own token; mainnet writes; multiple publishers or governance; EVM chains; a mobile app; paid data (Birdeye, Alchemy archive) unless the user approves the cost.

## 17. Risks

- Five days to 8 Dec. Keep M0–M3 narrow (PumpSwap first).
- The arbitrage close time is `assumed` until M4. It is labeled on screen.
- percolator.trade is devnet only, so its money at stake is test money. Kamino supplies the real-money example.
- pm-AMM bounty judging weights traction. The burner kit helps; real traction in 5 days is unlikely.
- The resolver is centralized. It is disclosed, with published evidence.
- Anchor on Windows: use WSL Ubuntu (installed) or Solana Playground.
- Rate limits: cache, batch, and use `getMultipleAccounts`.

## 18. Credits (prior art, cited in the README)

Euler oracle risk grading and Bentley's cost-of-attack note; Chaos Labs Uniswap v3 TWAP Market Risk app; Uniswap Labs "Uniswap v3 oracles"; Mackinga et al. (IACR ePrint 2022/445); Müller et al. (arXiv 2606.03548); Paradigm pm-AMM (Moallemi, Robinson). All EVM-era tools are offline as of 2026-12-02. TenMon claims the live, open, per-token Solana long-tail version, not the metric itself.

Full research: `docs/research/report-manipulation-cost-meter.md` and `docs/research/notes/`.
