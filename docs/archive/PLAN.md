# TenMon M0–M3 Implementation Plan

> **For workers:** each Task below is one card, and so is each row of the "Verify cards" table. Claude, the manager, names which card you do, and the user starts you with its id (`docs/TEAM.md` §3). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** by 8 Dec 12:00 UTC, a live web app where anyone pastes a Solana token or PumpSwap pool and gets the cost to fake its price, a PASS/WARN/FAIL verdict and a max safe market size. The verdict is published to a devnet board program, and gated pm-AMM devnet markets are sized by it.

**Architecture:** `packages/core` is pure math (decimal.js, no I/O). `packages/data` reads CoinGecko and mainnet RPC (read-only) into `Sourced<…>` values. `apps/web` (Next.js) serves the gate. `programs/board` (Anchor, devnet) stores verdicts, and `packages/board-sdk` writes and reads them. `apps/resolver` runs gated pm-AMM markets from the user's machine. Published evidence (assumptions JSON, resolver samples) lives on the git branch `data`.

**Tech Stack:** Node 24, pnpm workspace, TypeScript strict, vitest, fast-check, decimal.js, @noble/hashes, @solana/web3.js 1.x, Anchor (version from V-04), Next.js (App Router), @testing-library/react, Python 3 stdlib (reference only).

**Spec:** `docs/BLUEPRINT.md` (APPROVED v1). Rules: `AGENTS.md`. Team and branches: `docs/TEAM.md`.

## Global Constraints

- `decimal.js` with precision 50 for all money, reserve and price math; never JS `number` for those. `packages/core` does no I/O. (AGENTS.md rule 7)
- Every displayed number carries source (`coingecko` | `rpc` | `computed` | `assumed` | `manual`), time or slot, and exactness (`exact` | `approx` | `assumed` | `unverified`). (rule 2)
- "Data provided by CoinGecko" linked to https://www.coingecko.com/en/api wherever CoinGecko data is shown. (rule 8)
- Mainnet is read-only. Every write goes to devnet. pm-AMM: devnet RPC and devnet mUSDC mint `3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ`. (rule 4)
- Safety factor `S` = 3 by default, shown on every verdict. (D3)
- Disclaimer on every page: "Research tool, not financial advice. Estimates with stated assumptions. Devnet only." (BLUEPRINT §15)
- No claim of endorsement by Solana, CoinGecko, PREDICT, Helius, OrbitFlare, percolator or Kamino. (§15)
- No secrets in code, commits, logs, test output or fixtures. `.env.example` keeps secret values empty. (rule 3)
- Code runs on Windows and Linux: no OS-specific paths; use `node:path`.
- Honesty labels: "assumed" on the arbitrage close time; "unverified" on any fact a verify note did not confirm. (rule 9)
- Internal packages are named `@tenmon/<name>` and export TypeScript source (`"exports": { ".": "./src/index.ts" }`, `"type": "module"`). No build step for internal packages.
- Explorer links point to devnet: `https://explorer.solana.com/<kind>/<id>?cluster=devnet`.

## Review Focus

1. **A token with no PumpSwap pool, or a pasted address that is not a PumpSwap pool.** The page lists the token's pools, marks them "not supported in v1", and shows no cost numbers. It never crashes and never computes on an unsupported pool. Test: Task 5 (reader rejects a non-PumpSwap owner) and Task 10 (page).
2. **CoinGecko returns 429/5xx, the quote USD price is missing, or the RPC fails.** The API returns an error naming the failed source. No number is shown, and there is no fallback to fixtures or placeholders. Test: Task 4 (client) and Task 9 (service and route).
3. **Zero money at stake, or a pm-AMM strike equal to spot.** A zero reward gives ratio `null` and PASS. A strike at spot gives a 1 bps target, and market creation refuses when the max safe size is below the pm-AMM minimum. Test: Task 7 and Task 14.
4. **Impossible moves or empty pools:** down ≥ 100%, a non-integer bps, or reserves ≤ 0. The function throws `RangeError`; it never returns NaN or a negative cost. Test: Task 2.
5. **Rounding at boundaries.** `42 / 0.4` must give exactly 105 pushes, which only works in Decimal, not float. On-chain e6 values round conservatively: costs down, reward up. Test: Task 6 and Task 13.

---

## How this plan runs

- **Approval.** Claude approves every Task here as written (2026-12-04), gated or not. Files, interfaces, tests or vectors change only through a fix list from Claude (`docs/tasks/<card>.md` on `ops`).
- **Standard cycle for every Task:**
  1. Write the failing tests listed.
  2. Run the verification command and see it fail for the stated reason.
  3. Implement the listed signatures.
  4. Run the verification command and see it pass.
  5. Commit on `w/<owner>/<card>`. The last commit is the report, `<card>: report` (AGENTS.md). Push the branch.
- **Verification commands** start from a clean checkout of the task branch and always begin with `pnpm install --frozen-lockfile`. Exception: Task 1 creates the lockfile.
- **Tolerance in math tests.** Vectors below have 15 significant digits. Assert a relative difference ≤ `1e-12`. For an expected 0, assert an absolute value ≤ `1e-30`. Helper: `close(actual: Decimal, expected: string, rel = "1e-12")`.
- **Docs PRs.** Claude asks the user to merge a PR `ops → main` whenever `AGENTS.md` or the worker instructions change, and again before submission.
- **Lockfile conflicts** (`pnpm-lock.yaml`): rebase the task branch on `main` and run `pnpm install`. Never hand-edit the lockfile.

### Verify cards (facts needed before the Tasks that use them)

| Card | Question | Owner | Needed by |
|---|---|---|---|
| V-00 | Smoke test, one per worker, **before any other card**. Write the note `docs/research/verify/V-00-<worker>.md` with: the model name your CLI shows; the output of `git --version`, `node -v` (must be 24.x), `pnpm -v` and `python3 --version`; and confirmation that `git show origin/ops:AGENTS.md` works. Push the branch `w/<worker>/V-00` with only that note. List anything that failed. Never push to `main` or `ops` | each worker | everything |
| V-01 | PumpSwap: pool and vault layout; how reserves are read (vault balances, any fee accrual to subtract); fee rule mapped to this plan's `FeeModel` (`side`, `lpBps`, `otherBps`, including creator fees); where fee values live on-chain | DeepSeek | Task 5 |
| V-02 | CoinGecko: base URL and auth header for the Analyst/demo key; exact paths and params for token pools, pool by address, and token price by mint on Solana; the `dex` id for PumpSwap; rate limits; the attribution text and link | Luna | Task 4 |
| V-03 | pm-AMM devnet: SDK package and version; exact signatures of `createMarket`, `resolveMarket` and the market account fields (`endTs`, vault); minimum deposit; name length limit; faucet; burner link format; the web3.js major version it uses | Hydrogen | Task 14 |
| V-04 | Toolchain in WSL (DeepSeek's clone). Install the Solana CLI and Anchor from their official docs (ask the user before each install command), and record the versions and exact commands. Does a hello-world `anchor build` plus `anchor test` on localnet pass? Do it in a temp folder outside the repo | DeepSeek | Task 12 |
| V-05 | percolator keeper (`dcccrypto/percolator-oracle-keeper`, `dcccrypto/percolator-launch`): median window, sample cadence, circuit-breaker parameters, engine mark clamp in bps per slot, `MIN_POOL_LIQUIDITY_USD`. Cite file and commit | Luna | Task 6 (labels) |
| V-06 | pm-AMM SDK on devnet, end to end: real signatures, units, market state, and the measured payout bound (how much an informed buyer can extract versus the deposit). Card file: `docs/tasks/V-06.md` | Astra | TenMon Markets |
| T-18 | Markets UI in the "blacklight terminal" style (Rarible structure, TenMon red): `/markets` with traction strip, featured one-tap ticket, newest coins row, markets table, refusals, why pm-AMM; `/markets/[pda]` with buy/sell ticket, YES chart from fills, gate and evidence panels. Card file: `docs/tasks/T-18.md` | Astra | TenMon Markets |

### Schedule (UTC; one active card per worker)

| Task | Title | Lane | Owner | Gated | Depends on | Target |
|---|---|---|---|---|---|---|
| V-00 | Smoke test (each worker) | verify | all three | no | U-1, U-2 | 4 Dec, first |
| V-01 | PumpSwap facts | verify | deepseek | no | V-00 | 4 Dec |
| V-02 | CoinGecko facts | verify | luna | no | — | 4 Dec |
| V-03 | pm-AMM facts | verify | hydrogen | no | — | 4 Dec |
| V-05 | percolator keeper facts | verify | luna | no | — | 5 Dec |
| V-04 | Anchor toolchain | verify | deepseek | no | — | 5 Dec |
| T-01 | Workspace scaffold | SCAFFOLD | hydrogen | no | — | 4 Dec |
| T-02 | Constant-product math | CORE | deepseek | yes | T-01 | 4–5 Dec |
| T-03 | Independent reference | REF | hydrogen | yes | T-01 | 5 Dec |
| T-04 | CoinGecko client | DATA | luna | no | T-01, V-02 | 5 Dec |
| T-05 | PumpSwap reader | DATA | hydrogen | no | T-02, V-01 | 5 Dec |
| T-06 | Profiles and scenarios | CORE | deepseek | yes | T-02 | 5 Dec |
| T-07 | Reward, verdict, gate, hash | CORE | deepseek | yes | T-06 | 5–6 Dec |
| T-08 | Parity test | REF | hydrogen | yes | T-02, T-03 | 5 Dec |
| T-09 | Gate service and API | WEB | hydrogen | no | T-04, T-05, T-07 | 6 Dec |
| T-10 | Home and token report pages | WEB | hydrogen | no | T-09 | 6 Dec |
| T-11 | Web content (copy) | WEB | luna | no | T-09 | 6 Dec |
| T-12 | Board program | CHAIN | deepseek | yes | V-04 | 6 Dec |
| T-13 | Board SDK and publish CLI | CHAIN | deepseek | yes | T-07, T-12 | 7 Dec |
| T-14 | Gated pm-AMM markets | CHAIN | hydrogen | yes | T-13, V-03 | 7 Dec |
| T-15 | Board page | WEB | luna | no | T-10, T-13 | 7 Dec |
| T-16 | Badge (cut first if late) | WEB | luna | no | T-13 | 7 Dec |
| T-17 | README and submission texts | SUPPORT | luna | no | T-10 | 7–8 Dec |

Critical path: T-02 → T-06 → T-07 → T-09 → T-10. Cut order if late: T-16, then board page polish (BLUEPRINT §12).

---

## The math (shared by Task 2 and Task 3)

A pool has base reserve `X`, quote reserve `Y` (token units after decimals), quote price in USD `q`, and a fee model `{ side, lpBps, otherBps }`. Write `fT = (lpBps + otherBps)/1e4` and `fL = lpBps/1e4`. The price is `P = Y/X`. **"up"** = pay quote, receive base. **"down"** = pay base, receive quote. The LP part of a fee stays in the reserves; the other part leaves the pool.

**Swap rule `swapExactIn(pool, dir, a)`:**

| side | dir | fee (token) | amount out | reserves after |
|---|---|---|---|---|
| input | up | `F = a·fT` (quote) | `X·e/(Y+e)`, `e = a − F` | `Y + e + a·fL`, `X − out` |
| input | down | `F = a·fT` (base) | `Y·e/(X+e)`, `e = a − F` | `X + e + a·fL`, `Y − out` |
| quote | up | `F = c·fT` (quote), `c = a/(1+fT)` | `X·c/(Y+c)` | `Y + c + c·fL`, `X − out` |
| quote | down | `F = o·fT` (quote), `o = Y·a/(X+a)` | `o − F` | `X + a`, `Y − o + o·fL` |

**Push cost (closed form, Task 2 only).** The target ratio is `r = 1 + bps/1e4` (up) or `1 − bps/1e4` (down). Find the `a` that makes the price after the swap equal `r·P`:
- For (input, up), (quote, up) and (input, down): `R = r` (up) or `1/r` (down). `ρ = fL/(1 − fT)` (input) or `fL` (quote). Then `t = 2(R−1) / ((2+ρ) + sqrt((2+ρ)² + 4(1+ρ)(R−1)))`. The curve amount is `c = t·Y` (up) or `t·X` (down). Then `a = c/(1 − fT)` (input), `c·(1+fT)` (quote, up).
- For (quote, down): `B = 2r − fL`, `t = 2(1−r) / (B + sqrt(B² + 4r(1−r)))`, `a = t·X`.
- With no fees, these reduce to BLUEPRINT §5.1: `ΔY = Y(√(1+u) − 1)` and `ΔX = X(1/√(1−d) − 1)`.

**USD conversion.** Use the price before the push: quote amounts × `q`; base amounts × `P·q`.

**Round-trip cost** (scenarios A and B): push with `a`, then immediately `swapExactIn` the received amount in the opposite direction on the new reserves. The cost is `a − amountBack`, in the input token, converted to USD.

**Loss against arbitrage** (scenario C, per push; BLUEPRINT §5.3): `L = Y·(s−1)²/s·q`, with `s = √(1+u)` (up) or `1/√(1−d)` (down). Add the attacker's push fee in USD. The arbitrageur's fees are ignored, and this is stated in the scenario reason.

---

### Task 1 (T-01): Workspace scaffold

Lane SCAFFOLD · Owner hydrogen · Gated no

**Files:**
- Create:
  - `package.json` (root, private, `"packageManager": "pnpm@<exact version>"`, scripts `typecheck` = `pnpm -r typecheck`, `test` = `pnpm -r test`)
  - `pnpm-workspace.yaml` (`packages/*`, `apps/*`)
  - `tsconfig.base.json` (`strict`, `noUncheckedIndexedAccess`, `target` ES2022, `module` ESNext, `moduleResolution` Bundler)
  - `.nvmrc` (`24`)
  - `.github/workflows/ci.yml` (ubuntu, Node 24, pnpm, `pnpm install --frozen-lockfile && pnpm typecheck && pnpm test`)
  - `packages/core/{package.json,tsconfig.json,vitest.config.ts,src/index.ts,test/smoke.test.ts}`
  - `packages/data/{package.json,tsconfig.json,vitest.config.ts,test/smoke.test.ts}`. `package.json` uses subpath exports so Tasks 4 and 5 never edit the same file: `"exports": { "./coingecko": "./src/coingecko/index.ts", "./pumpswap": "./src/pumpswap/index.ts" }`
- Modify: `.env.example`. Add three entries with empty or public values: `TENMON_DATA_DIR=` (local worktree of the `data` branch), `TENMON_DATA_BASE_URL=https://raw.githubusercontent.com/Axlnd3r/TenMon/data`, and `BOARD_PROGRAM_ID=`.

**Interfaces:** Produces `@tenmon/core` and `@tenmon/data`. Each package has scripts `typecheck` (`tsc --noEmit`) and `test` (`vitest run`). `@tenmon/core` dependencies: `decimal.js`, `@noble/hashes`; dev: `vitest`, `fast-check`, `typescript`. `@tenmon/data` depends on `@tenmon/core` (`workspace:*`) and `@solana/web3.js` 1.x.

- [ ] Smoke tests: `expect(1 + 1).toBe(2)` in each package (removed by later tasks).
- [ ] Verify: `pnpm install && pnpm typecheck && pnpm test` (Task 1 creates the lockfile). Expected: exit 0, 2 test files pass.
- [ ] Commit `pnpm-lock.yaml` with the rest. Report the exact pnpm, TypeScript and vitest versions.

### Task 2 (T-02): Constant-product math

Lane CORE · Owner deepseek · Gated yes · Depends T-01

**Files:**
- Create: `packages/core/src/decimal.ts`, `packages/core/src/types.ts`, `packages/core/src/cp.ts`, `packages/core/test/cp.test.ts`, `packages/core/test/cp.props.test.ts`, `packages/core/test/helpers.ts`
- Modify: `packages/core/src/index.ts` (re-export). Delete `packages/core/test/smoke.test.ts`.

**Interfaces (Produces):**
```ts
// decimal.ts
export const D: typeof Decimal;            // Decimal.clone({ precision: 50, rounding: Decimal.ROUND_HALF_EVEN })
// types.ts (refines BLUEPRINT §4: fee model replaces feeBps)
export type Exactness = "exact" | "approx" | "assumed" | "unverified";
export type Source = "coingecko" | "rpc" | "computed" | "assumed" | "manual";
export interface Sourced<T> { value: T; source: Source; at: string; slot?: number; exactness: Exactness; note?: string }
export type Dex = "pumpswap" | "raydium-cpmm" | "raydium-amm-v4" | "raydium-clmm" | "orca-whirlpool" | "meteora-dlmm" | "saber-stableswap";
export interface FeeModel { side: "input" | "quote"; lpBps: number; otherBps: number }
export interface PoolState {
  address: string; dex: Dex; baseMint: string; quoteMint: string;
  baseReserve: Sourced<Decimal>; quoteReserve: Sourced<Decimal>; quoteUsd: Sourced<Decimal>;
  fee: Sourced<FeeModel>; slot: number;
}
export type Direction = "up" | "down";
export function worstExactness(...e: Exactness[]): Exactness;   // order: exact < approx < assumed < unverified
// cp.ts
export interface SwapResult { amountOut: Decimal; feePaid: Decimal; feeToken: "base" | "quote"; baseReserveAfter: Decimal; quoteReserveAfter: Decimal }
export function swapExactIn(pool: PoolState, dir: Direction, amountIn: Decimal): SwapResult;
export interface PushCost { direction: Direction; moveBps: number; amountIn: Decimal; amountInToken: "base" | "quote"; capitalUsd: Decimal; exactness: Exactness }
export function pushCost(pool: PoolState, dir: Direction, moveBps: number): PushCost;
export function roundTripCostUsd(pool: PoolState, dir: Direction, moveBps: number): Decimal;
export function arbLossUsd(pool: PoolState, dir: Direction, moveBps: number): Decimal;   // L + own push fee
```
Implement per "The math" above. `exactness` = `worstExactness` of the reserves, `quoteUsd` and `fee`. Validation: `moveBps` must be an integer, 1…100000 for up and 1…9999 for down. Reserves must be > 0 and `amountIn` ≥ 0. Anything else throws `RangeError`.

- [ ] **Tests, `cp.test.ts` (hand vectors, Claude 2026-12-04).** Pools are `pool(X, Y, q, side, lpBps, otherBps)`, all labeled `exact`:

| id | X | Y | q | fee | dir | bps | amountIn | capitalUsd | roundTripCostUsd | arbLossUsd |
|---|---|---|---|---|---|---|---|---|---|---|
| V1 | 1e6 | 1000 | 1 | input 0/0 | up | 1000 | 48.8088481701516 | 48.8088481701516 | 0 | 2.27143741574387 |
| V2 | 1e6 | 1000 | 1 | input 0/0 | up | 2500 | 118.033988749895 | 118.033988749895 | 0 | 12.4611797498107 |
| V3 | 1e6 | 25000 | 1 | input 0/0 | up | 2500 | 2950.84971874737 | 2950.84971874737 | 0 | 311.529493745268 |
| V4 | 1e6 | 1000 | 1 | input 0/0 | down | 1000 | 54092.5533894598 | 54.0925533894598 | 0 | 2.77585143997358 |
| V5 | 1e6 | 1000 | 1 | input 30/0 | up | 1000 | 48.8821739941936 | 48.8821739941936 | 0.279282936193468 | 2.41808393772645 |
| V6 | 1e6 | 1000 | 1 | quote 20/5 | up | 1000 | 48.8819894374239 | 48.8819894374239 | 0.239277767417711 | 2.39333763877984 |
| V7 | 1e6 | 1000 | 1 | quote 20/5 | down | 1000 | 54149.6305664965 | 54.1496305664965 | 0.261803144687277 | 2.9042716115421 |
| V8 | 1e6 | 1000 | 1 | input 25/5 | down | 1000 | 54187.383486806 | 54.187383486806 | 0.309429245978623 | 2.938413590434 |
| V9 | 1e6 | 10 | 150 | input 0/0 | up | 1000 | 0.488088481701516 | 73.2132722552274 | 0 | 3.4071561236158 |
| V10 | 1e6 | 1000 | 1 | quote 20/5 | up | 500 | 24.7320825026701 | 24.7320825026701 | 0.122167051622878 | 0.656825560709157 |

  Swap vectors:
  - S1: `swapExactIn(pool(1e6,1000,1,input,30,0), "up", 100)`. Expect out 90661.0893880149, fee 0.3 (quote), base after 909338.910611985, quote after 1100.
  - S2: `swapExactIn(pool(1e6,1000,1,quote,20,5), "down", 50000)`. Expect out 47.5, fee 0.119047619047619 (quote), base after 1050000, quote after 952.47619047619.

  Validation: `RangeError` for bps 0, 10000 (down), 100001 (up) and 2.5, and for `quoteReserve` 0. Exactness: a pool whose fee is `unverified` gives a `pushCost(...).exactness` of `"unverified"`.
- [ ] **Tests, `cp.props.test.ts` (fast-check, 200 runs each).** X and Y in [1e3, 1e12], q in [0.01, 1e4], lp and other in 0…100 bps, both sides, both directions, bps 1…100000 (up) and 1…9999 (down).
  1. Inverse: `swapExactIn(pool, dir, pushCost(...).amountIn)` gives a price after (`quoteAfter/baseAfter`) equal to `r·P` within relative `1e-30`.
  2. `capitalUsd` rises strictly with bps.
  3. `roundTripCostUsd` ≥ 0 and `arbLossUsd` > 0.
  4. With zero fees, `roundTripCostUsd` is within `1e-30` of 0.
- [ ] Verify: `pnpm install --frozen-lockfile && pnpm --filter @tenmon/core typecheck && pnpm --filter @tenmon/core test`. It fails first on missing exports, then passes.

### Task 3 (T-03): Independent math reference

Lane REF · Owner hydrogen · Gated yes · Depends T-01. **Do not open `packages/core`.**

**Files:** Create `tools/reference/cp_ref.py`, `tools/reference/test_cp_ref.py`, `tools/reference/vectors.json`, `tools/reference/README.md` (one paragraph: purpose and how to regenerate).

**Interfaces (Produces):** `vectors.json` is an array of case objects. Every field is a string except `bps`:
`{ "id", "X", "Y", "q", "side", "lpBps", "otherBps", "dir", "bps", "amountIn", "capitalUsd", "roundTripCostUsd", "arbLossUsd" }`

Python 3 stdlib only. Use `decimal` with `getcontext().prec = 50`. Implement `swap_exact_in` from the swap table in "The math". Find `amountIn` by **bisection** on `swap_exact_in` until the relative price error is below `1e-40`. Do not use the closed forms: a different method makes the check independent. Round trip and loss against arbitrage follow "The math".

- [ ] Test `test_cp_ref.py` (`unittest`): V1–V10 from Task 2, relative tolerance `1e-12`.
- [ ] Generator: `python3 tools/reference/cp_ref.py > tools/reference/vectors.json`. Write the 10 named vectors plus a grid: X 1e6; Y ∈ {1e3, 2.5e4, 1e6}; q 1; fees {input 0/0, input 30/0, quote 20/5, input 25/5}; dir up and down; bps ∈ {1, 500, 1000, 2500, 9999 (down only), 50000 (up only)}.
- [ ] Verify: `python3 -m unittest tools/reference/test_cp_ref.py && python3 tools/reference/cp_ref.py | diff - tools/reference/vectors.json`. Expected: OK and no diff.

### Task 4 (T-04): CoinGecko client

Lane DATA · Owner luna · Gated no · Depends T-01, V-02

**Files:** Create `packages/data/src/coingecko/{index.ts,client.ts,types.ts}`, `packages/data/fixtures/coingecko/*.json` (recorded responses, no keys), `packages/data/test/coingecko.test.ts`. Delete `packages/data/test/smoke.test.ts`. Import path: `@tenmon/data/coingecko`.

**Interfaces (Produces):**
```ts
export interface CgPool { address: string; dex: Dex | null; dexId: string; name: string; baseMint: string; quoteMint: string;
  reserveUsd: Sourced<Decimal>; volume24hUsd: Sourced<Decimal>; priceUsd: Sourced<Decimal> }   // source "coingecko", exactness "approx"
export interface CoinGeckoClient {
  tokenPools(mint: string): Promise<CgPool[]>;
  pool(address: string): Promise<CgPool>;
  tokenPriceUsd(mint: string): Promise<Sourced<Decimal>>;
}
export function createCoinGeckoClient(opts: { apiKey: string; baseUrl: string; fetch?: typeof fetch; now?: () => Date; ttlMs?: number }): CoinGeckoClient;
export class CoinGeckoError extends Error { status: number; endpoint: string }
export const COINGECKO_ATTRIBUTION: { text: "Data provided by CoinGecko"; url: "https://www.coingecko.com/en/api" };   // V-02 + DECISIONS 2026-12-04
```
Paths, headers and the PumpSwap `dexId` come from the V-02 note; cite its URL in a comment. Cache in memory with `ttlMs` (default 60000). `at` is the response time from `now()`. `dex` is `"pumpswap"` for the PumpSwap id and `null` for unmapped ids.

- [ ] Tests, from fixtures through an injected `fetch`:
  - `tokenPools` parses the recorded token into the recorded count, with addresses and dex ids;
  - every numeric field is `Sourced` with source `coingecko`;
  - a second call within the TTL does not call `fetch`;
  - a 429 response throws `CoinGeckoError` with `status === 429` and returns no data (Review Focus 2);
  - the API key is sent in the header and never appears in an error message.
- [ ] Live smoke test, skipped unless `TENMON_LIVE=1`. It reads `COINGECKO_API_KEY` and `COINGECKO_BASE_URL` from `process.env` only. Never load or open an env file yourself. Claude runs it in review with the user's key.
- [ ] Fixtures (added 2026-12-04): you have no key, so record them from GeckoTerminal's public API (`https://api.geckoterminal.com/api/v2`, same paths without the `/onchain` prefix, no key). CoinGecko serves the same on-chain data through `/onchain`. Keep the 30 calls/min limit. Write `packages/data/fixtures/coingecko/SOURCES.md` with each fixture's URL and UTC time. That the GeckoTerminal and CoinGecko response shapes are the same is **UNVERIFIED** until Claude's live smoke test passes; say so in the report.
- [ ] Verify: `pnpm install --frozen-lockfile && pnpm --filter @tenmon/data typecheck && pnpm --filter @tenmon/data test`.

### Task 5 (T-05): PumpSwap reader

Lane DATA · Owner hydrogen · Gated no · Depends T-02, V-01

**Source of every layout, offset and fee rule:** `docs/research/verify/V-01-pumpswap.md` on `ops` (approved by Claude 2026-12-04; re-checked live at slot 477317664). Cite it in a code comment.

**Files:** Create `packages/data/src/pumpswap/{index.ts,layout.ts,fees.ts,reader.ts}`, `packages/data/scripts/record-pumpswap-fixture.ts`, `packages/data/fixtures/pumpswap/<pool>.json` (two pools, below), `packages/data/test/pumpswap.test.ts`. Import path: `@tenmon/data/pumpswap`.

**Interfaces** (extended 2026-12-04 per V-01 §5, approved by Claude):
- Consumes `PoolState` and `FeeModel` (Task 2).
- Produces:
```ts
export const PUMPSWAP_PROGRAM_ID = "pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA";      // V-01 §1
export const PUMPSWAP_GLOBAL_CONFIG = "ADyA8hdefvWN2dbGGWFotbzWxrAvLW83WG6QCVXvJKqw";   // V-01 §1
export const PUMP_FEE_CONFIG = "5PHirr8joyTMp9JMm6nW7hNDVyEYdkzDqazxPD7RaTjx";          // V-01 §1
export interface RawAccount { owner: string; data: Buffer }
export interface PumpSwapAccounts {
  pool: RawAccount; baseVault: RawAccount; quoteVault: RawAccount;
  baseMint: RawAccount; quoteMint: RawAccount;
  globalConfig: RawAccount; feeConfig: RawAccount | null;
  slot: number; at: string;
}
export function parsePumpSwapPool(address: string, acc: PumpSwapAccounts, quoteUsd: Sourced<Decimal>): PoolState;
export async function readPumpSwapPool(conn: Connection, address: string, quoteUsd: (quoteMint: string) => Promise<Sourced<Decimal>>): Promise<PoolState>;
export class NotPumpSwapPoolError extends Error {}
```
Rules:
- **Read.** `readPumpSwapPool` fetches the pool once, only to learn the vault and mint addresses. It then makes **one** `getMultipleAccounts` call for `[pool, baseVault, quoteVault, baseMint, quoteMint, PUMPSWAP_GLOBAL_CONFIG, PUMP_FEE_CONFIG]`, takes `slot` from that call's context, and parses the pool **from that second read**, so no field mixes two slots.
- **Owner check.** The pool owner must be `PUMPSWAP_PROGRAM_ID`, otherwise throw `NotPumpSwapPoolError`. The discriminator must be `f19a6d0411b16dbc`. Missing trailing fields on short (older) pools read as 0 / false.
- **Reserves** (V-01 §2):
  - `baseReserve = baseVault.amount / 10^baseDecimals`;
  - `quoteReserve = (quoteVault.amount + virtual_quote_reserves) / 10^quoteDecimals`, where `virtual_quote_reserves` is a **signed i128** that may be negative;
  - never subtract `protocol_fees` or `creator_fees` again;
  - decimals and supply come from the mint accounts (offsets 44 and 36), never hardcoded;
  - label: source `rpc`, the slot, `exact`.
- **Fee** (V-01 §3.2–3.3, in `fees.ts`):
  - selection: the canonical-pool check, SOL-like / USDC / exotic quote branches, tiers by market cap (effective quote reserve, mayhem-mode supply constant), the per-pool creator override, and creator fee 0 when `coin_creator` is the default pubkey;
  - result: `FeeModel = { side: "quote", lpBps: lp, otherBps: protocol + creator }`, labeled `exact` at the slot;
  - if `feeConfig` is `null`, use the GlobalConfig fallback and label it `unverified` with a note;
  - if either mint's owner is the Token-2022 program, label the fee `unverified` with the note "Token-2022 mint: transfer fees not modelled". The reserves stay `exact`.
- **Rounding.** On-chain fees round **up** per fee (ceil). `FeeModel` does not model this (≤ 1 raw unit per fee), so say so in a code comment (DECISIONS 2026-12-04).

- [ ] The fixture recorder (read-only, public RPC allowed) records two real pools: the canonical pool `GseMAnNDvntR5uFePZ51yZBXzNSn7GdFPkfHwfr6d77J` and the permissionless pool `DTP27hzwHy4HiDCqNAkTsCa1dpR4Gr7Zz6ymP29J87Y8` (V-01 §3.6). For each it writes all seven accounts (owner plus base64 data) and the slot, and prints the expected reserves and fee. Commit the fixtures.
- [ ] Tests:
  - parsing each fixture gives the recorded reserves and fee (compared against the recorder's printout);
  - the canonical fixture uses the tier from `FeeConfig`, and the permissionless one uses `flat_fees`;
  - a negative `virtual_quote_reserves` lowers the quote reserve (a fixture byte edit in the test is fine);
  - a default `coin_creator` gives creator 0;
  - a Token-2022 mint owner makes the fee `unverified`;
  - `dex === "pumpswap"` and `slot` equals the fixture slot;
  - an owner other than `PUMPSWAP_PROGRAM_ID` throws `NotPumpSwapPoolError` (Review Focus 1);
  - `pushCost` on the parsed pool runs without error.
- [ ] Verify: `pnpm install --frozen-lockfile && pnpm --filter @tenmon/data typecheck && pnpm --filter @tenmon/data test`.

### Task 6 (T-06): Oracle profiles and scenarios

Lane CORE · Owner deepseek · Gated yes · Depends T-02

**Files:** Create `packages/core/src/profiles.ts`, `packages/core/src/scenarios.ts`, `packages/core/test/scenarios.test.ts`. Modify `packages/core/src/index.ts`.

**Interfaces (Produces):**
```ts
export type ProfileKind = "SPOT_AT_READ" | "KEEPER_MEDIAN" | "RESOLVER_MEDIAN";   // TWAP/EMA profiles are M4
export const PROFILE_KIND_CODE: Record<ProfileKind, number>;   // SPOT_AT_READ 0, KEEPER_MEDIAN 1, RESOLVER_MEDIAN 2 (on-chain u8; 3,4 reserved for M4)
export interface OracleProfile { kind: ProfileKind; samplesTotal: Sourced<number>; samplesNeeded: Sourced<number>;
  sampleSpacingSec: Sourced<Decimal>; holdSec: Sourced<Decimal>; atomicReadable: Sourced<boolean> }
export function spotAtRead(atomicReadable: Sourced<boolean>): OracleProfile;  // 1 sample, needed 1, spacing 0, hold 0
export function keeperMedian(): OracleProfile;     // total 12, needed 7, spacing 7 s, hold (7−1)·7 = 42 s; atomic false
export function resolverMedian(): OracleProfile;   // total 30, needed 16, spacing 20 s, hold 300 s; atomic false; source "manual", exact (our design, BLUEPRINT §6, §9)
export function spotMoveBps(profile: OracleProfile, targetMoveBps: number): number;   // = targetMoveBps for these three
export type Scenario = "A_ATOMIC_BUNDLE" | "B_LEADER_WINDOW" | "C_TIMED" | "C_CONTINUOUS";
export const SCENARIO_CODE: Record<Scenario, number>;    // A 0, B 1, C_TIMED 2, C_CONTINUOUS 3
export interface ScenarioCost { scenario: Scenario; direction: Direction; applicable: boolean; reason: string; costUsd?: Decimal; pushes?: number }
export interface CostRange { targetMoveBps: number; spotMoveBps: number; scenarios: ScenarioCost[];  // 4 scenarios × 2 directions
  headline: ScenarioCost; upper: ScenarioCost; capitalUsd: Decimal; exactness: Exactness }
export function costRange(pool: PoolState, profile: OracleProfile, targetMoveBps: number,
  arbCloseSec: Sourced<Decimal>, bundleTipUsd: Sourced<Decimal>): CostRange;
export const DEFAULT_ARB_CLOSE_SEC: Sourced<Decimal>;   // 0.4 (one slot), source "assumed", exactness "assumed" (BLUEPRINT §10)
export const DEFAULT_BUNDLE_TIP_USD: Sourced<Decimal>;  // 0, "assumed", note "lower bound"
```
Keeper values come from the 2026-12-03 code read. Label them `manual` / `unverified`, with the note "percolator keeper; confirm in V-05; mark clamp time not included". Claude upgrades the label once V-05 lands.

Scenario rules (BLUEPRINT §5.4), for each direction:
- **A** is applicable iff `atomicReadable && samplesNeeded === 1`. Cost = `roundTripCostUsd + bundleTipUsd`.
- **B** is applicable iff `(samplesNeeded−1)·spacing ≤ 1.6` and `holdSec ≤ 1.6`. Cost = `roundTripCostUsd`. Reason: "needs a validator or collusion".
- **C_TIMED** is always applicable. Cost = `samplesNeeded × arbLossUsd`.
- **C_CONTINUOUS** is always applicable. `pushes = max(1, ceil(holdSec / arbCloseSec))`, computed in Decimal. Cost = `pushes × arbLossUsd`.

`headline` = the cheapest applicable scenario over both directions. `upper` = the most expensive applicable scenario in the headline's direction. Equal costs (for both `headline` and `upper`) go to the earlier scenario in the order A, B, C_TIMED, C_CONTINUOUS, then to up before down. `capitalUsd` = `pushCost(headline direction, spotMoveBps).capitalUsd`. `exactness` = worst of the pool, profile, `arbCloseSec` and tip labels.

- [ ] Tests (hand vectors, Claude 2026-12-04). Pool G is `pool(1e6, 1000, 1, quote, 20, 5)`, with `DEFAULT_ARB_CLOSE_SEC` and `DEFAULT_BUNDLE_TIP_USD`:

| profile | target | headline | upper | other asserts |
|---|---|---|---|---|
| `spotAtRead(true)` | 1000 | A, up, 0.239277767417711 | C_TIMED, up, 2.39333763877984 (ties with C_CONTINUOUS, pushes 1) | B applicable, cost 0.239277767417711; capitalUsd 48.8819894374239 |
| `keeperMedian()` | 1000 | C_TIMED, up, 16.7533634714589 | C_CONTINUOUS, up, 251.300452071883, pushes 105 | A and B not applicable; C_TIMED down = 20.3299012807947 |
| `keeperMedian()` | 500 | C_TIMED, up, 4.5977789249641 | C_CONTINUOUS, up, 68.9666838744615 | — |
| `resolverMedian()` | 1000 | C_TIMED, up, 38.2934022204774 | C_CONTINUOUS, up, 1795.00322908488, pushes 750 | — |

  Also: `keeperMedian()` gives `CostRange.exactness === "unverified"`, and `spotAtRead(false)` makes A not applicable.
- [ ] Verify: `pnpm install --frozen-lockfile && pnpm --filter @tenmon/core typecheck && pnpm --filter @tenmon/core test`.

### Task 7 (T-07): Reward, verdict, gate and assumptions hash

Lane CORE · Owner deepseek · Gated yes · Depends T-06

**Files:** Create `packages/core/src/verdict.ts`, `packages/core/src/gate.ts`, `packages/core/src/canonical.ts`, `packages/core/test/verdict.test.ts`, `packages/core/test/canonical.test.ts`. Modify `packages/core/src/index.ts`.

**Interfaces (Produces):**
```ts
export type StakeModel =
  | { kind: "perps"; positionLimitUsd: Sourced<Decimal>; vaultUsd?: Sourced<Decimal> }
  | { kind: "pm"; vaultUsd: Sourced<Decimal> };          // lending is M4
export function reward(stake: StakeModel, targetMoveBps: number): Decimal;   // perps min(limit·u, vault?); pm vault
export interface Verdict { verdict: "PASS" | "WARN" | "FAIL"; ratio: Decimal | null; rewardUsd: Decimal; maxSafeUsd: Decimal; safetyFactor: Decimal; targetMoveBps: number }
export function verdict(range: CostRange, stake: StakeModel, safetyFactor: Decimal): Verdict;
export interface GateInput { pool: PoolState; profile: OracleProfile; stake: StakeModel; targetsBps: number[];
  arbCloseSec: Sourced<Decimal>; bundleTipUsd: Sourced<Decimal>; safetyFactor: Sourced<Decimal> }
export interface GateReport { input: GateInput; pushTable: PushCost[]; perTarget: { range: CostRange; verdict: Verdict }[];
  overall: Verdict; exactness: Exactness; assumptionsHash: string }
export function runGate(input: GateInput): GateReport;
export const DEFAULT_TARGETS_BPS: readonly number[];      // [500, 1000, 2500]
export const DEFAULT_SAFETY_FACTOR: Sourced<Decimal>;     // 3, source "manual", exact (D3)
export function pmTargetBps(spotUsd: Decimal, strikeUsd: Decimal): number;   // max(1, ceil(|strike/spot − 1|·1e4))
export function canonicalJson(x: unknown): string;
export function assumptionsHash(input: GateInput): string;   // sha256 hex (lowercase) of canonicalJson(input), via @noble/hashes
```
Rules:
- `ratio = headline.costUsd / reward`. If the reward is 0, the ratio is `null` and the verdict is PASS. PASS if ratio ≥ S; WARN if 1 ≤ ratio < S; FAIL if ratio < 1 (BLUEPRINT §7).
- `maxSafeUsd`: perps `cost / (u·S)`; pm `cost / S`, with `u = targetMoveBps/1e4`.
- `pushTable`: `pushCost` for up and down × `DEFAULT_TARGETS_BPS`.
- `overall`: the per-target verdict with the lowest ratio (`null` counts as infinite), with `maxSafeUsd` = the minimum over targets.
- `canonicalJson`:
  - sort keys recursively; omit `undefined`; no whitespace;
  - Decimal → `toFixed()` string;
  - integers → JSON numbers;
  - a non-integer JS number throws `TypeError`, which forces Decimal for fractions.

- [ ] Tests, `verdict.test.ts` (hand vectors, Claude 2026-12-04). Profile `keeperMedian()`, perps, `positionLimitUsd` 1000, default targets, S = 3:

| pool | overall | target | ratio | maxSafeUsd |
|---|---|---|---|---|
| G = `pool(1e6, 1000, 1, quote, 20, 5)` | FAIL | 500 | 0.091955578499282 | 30.6518594997607 |
| `pool(2.5e7, 25000, 1, quote, 20, 5)` | WARN | 500 | 2.29888946248204 | 766.296487494013 |
| `pool(1e9, 1e6, 1, quote, 20, 5)` | PASS | 500 | 91.955578499282 | 30651.8594997607 |

  Further cases:
  - On G, the per-target ratios are 1000 → 0.167533634714589 and 2500 → 0.357167158516941.
  - pm on G: `resolverMedian()`, `vaultUsd` 100, targets [1000] → FAIL, ratio 0.382934022204774, maxSafeUsd 12.7644674068258.
  - Reward zero: G with `positionLimitUsd` 0 gives ratio `null`, PASS, maxSafeUsd 30.6518594997607 (Review Focus 3).
  - `pmTargetBps`: (0.001, 0.0011) → 1000; (0.001, 0.00095) → 500; (0.001, 0.001) → 1; (0.001, 0.00100015) → 2.
- [ ] Tests, `canonical.test.ts`:
  - `canonicalJson({ b: 1, a: [new D("1.50"), "x"], c: { z: true, y: null } })` equals `{"a":["1.5","x"],"b":1,"c":{"y":null,"z":true}}`, and its sha256 is `ad557b717448266e71fb5749325163fb4a55f2ae7c1c73a46cbf984781fde2e4`;
  - `canonicalJson(1.5)` throws;
  - `assumptionsHash` is equal for two equal inputs and differs when `safetyFactor` changes.
- [ ] Verify: `pnpm install --frozen-lockfile && pnpm --filter @tenmon/core typecheck && pnpm --filter @tenmon/core test`.

### Task 8 (T-08): Parity test

Lane REF · Owner hydrogen (lane exception: it may create one file in `packages/core/test/`) · Gated yes · Depends T-02 and T-03 merged

**Files:** Create `packages/core/test/parity.test.ts`.

- [ ] Read `tools/reference/vectors.json` (`node:fs`, path from `import.meta.url`; test files may do I/O). For every case, assert that core's `pushCost(...).amountIn`, `capitalUsd`, `roundTripCostUsd` and `arbLossUsd` match within relative `1e-20` (absolute `1e-30` for zero).
- [ ] Verify: `pnpm install --frozen-lockfile && pnpm --filter @tenmon/core test`. Expected: all parity cases pass. If one fails, report the case id and both values, and do not change either side's code.

### Task 9 (T-09): Gate service and API

Lane WEB · Owner hydrogen · Gated no · Depends T-04, T-05, T-07

**Files:**
- Create the Next.js app: `apps/web/{package.json,next.config.ts,tsconfig.json,vitest.config.ts}`, `apps/web/app/layout.tsx` (renders `{children}` only; Task 11 adds the shared content).
- Create the service: `apps/web/lib/gate-service.ts`, `apps/web/lib/serialize.ts`.
- Create the routes: `apps/web/app/api/gate/route.ts`, `apps/web/app/api/assumptions/[hash]/route.ts`.
- Create the tests: `apps/web/test/gate-service.test.ts`, `apps/web/test/api.test.ts`.

**Interfaces:**
- Consumes `createCoinGeckoClient`, `readPumpSwapPool`, `runGate`, `keeperMedian`, `spotAtRead`, `resolverMedian`, and the defaults.
- Produces:
```ts
export type GateParams = { pool: string; profile: ProfileKind; stake: { kind: "perps"; positionLimitUsd: string } | { kind: "pm"; vaultUsd: string; strikeUsd: string } };
export interface CrossCheck { cgPriceUsd: Sourced<Decimal>; rpcPriceUsd: Sourced<Decimal>; deviationBps: number }   // BLUEPRINT §10, M0
export async function buildGateReport(p: GateParams, deps: { cg: CoinGeckoClient; conn: Connection; now: () => Date }): Promise<{ report: GateReport; crossCheck: CrossCheck }>;
export class GateSourceError extends Error { source: "coingecko" | "rpc"; detail: string }
export function toJson(report: GateReport): unknown;   // Decimal → string, keeps every Sourced label
```
- **Profiles:** `SPOT_AT_READ` uses `spotAtRead({ value: true, source: "assumed", exactness: "assumed", ... })`.
- **pm stake:** targets = `[pmTargetBps(spot, strike)]`. Otherwise `DEFAULT_TARGETS_BPS`.
- **Stake sizes** are labeled `manual` (typed by the user).
- **Cross-check:** `rpcPriceUsd = quoteReserve/baseReserve × quoteUsd` (`computed`, with the RPC slot). `cgPriceUsd` is the CoinGecko pool's base token price (`coingecko`, with its time). `deviationBps = round(|rpc/cg − 1| × 1e4)`, ROUND_HALF_EVEN. The cross-check is displayed only; it never changes the verdict.
- **`GET /api/gate`** takes `pool`, `profile` (default `KEEPER_MEDIAN`), `stake` and the size params. It returns 200 with `toJson(report)`, 400 for bad params, and 502 `{ error, source }` on `GateSourceError`.
- **`GET /api/assumptions/[hash]`** checks for 64 hex chars and redirects 302 to `${TENMON_DATA_BASE_URL}/assumptions/<hash>.json`.
- **`next.config.ts`** sets `transpilePackages: ["@tenmon/core", "@tenmon/data", "@tenmon/board-sdk"]`.

- [ ] Tests, using the Task 5 fixture pool through an injected fake `Connection` and a fake `cg`:
  - the report's `assumptionsHash` is 64 hex chars;
  - with `rpcPriceUsd` 0.0011 and `cgPriceUsd` 0.001, `deviationBps` is 1000;
  - `toJson` keeps `source`, `at` and `exactness` on every Sourced value;
  - CoinGecko 429 → 502 with `source: "coingecko"` and no `overall` in the body;
  - RPC failure → 502 with `source: "rpc"`;
  - a missing quote price → 502 (Review Focus 2);
  - `profile=FOO` → 400;
  - the assumptions route returns 302 for a valid hash and 400 for `abc`.
- [ ] Verify: `pnpm install --frozen-lockfile && pnpm --filter @tenmon/web typecheck && pnpm --filter @tenmon/web test`.

### Task 10 (T-10): Home and token report pages

Lane WEB · Owner hydrogen · Gated no · Depends T-09

**Files:** Create `apps/web/app/page.tsx`, `apps/web/app/token/[mint]/page.tsx`, `apps/web/components/SourcedNumber.tsx`, `apps/web/components/PushTable.tsx`, `apps/web/components/ScenarioTable.tsx`, `apps/web/components/VerdictCard.tsx`, `apps/web/components/AssumptionsPanel.tsx`, `apps/web/components/SourcesPanel.tsx`, `apps/web/test/pages.test.tsx`.

**Interfaces:**
- Consumes `buildGateReport` and `toJson` (Task 9), plus the content components from Task 11 when present.
- Produces: `<SourcedNumber value={…} format="usd" | "bps" | "plain" />`, which renders `<span data-source data-at data-exactness>` and a visible label chip.

Page `/token/[mint]?pool=&profile=&size=`:
- lists the token's pools from CoinGecko with attribution;
- PumpSwap pools are selectable. Other dex types show "not supported in v1 (planned)" and no numbers.
- `size` defaults to 1000 and is labeled `manual`.
- For the selected pool it shows:
  - the push table;
  - the scenario table per target (all 8 rows, non-applicable ones with their reason);
  - the verdict and max safe size, showing `S`;
  - the assumptions panel (every input with its label);
  - the sources panel (CoinGecko endpoints, RPC slot, and the CoinGecko-vs-RPC cross-check);
  - the assumptions hash.

The home page has a search box for a mint or pool address. It is plain UI, with no polish beyond readable tables (no UI polish before Claude's review of the core).

- [ ] Tests (React Testing Library, fixture report):
  - every rendered number has `data-source`, `data-at` and `data-exactness`;
  - a token whose fixture pools are all non-PumpSwap renders "not supported in v1" and no `[data-source]` elements (Review Focus 1);
  - an error report renders the failing source and no numbers.
- [ ] Verify: `pnpm install --frozen-lockfile && pnpm --filter @tenmon/web typecheck && pnpm --filter @tenmon/web test`.

### Task 11 (T-11): Web content

Lane WEB · Owner luna · Gated no · Depends T-09

**Files:**
- Create `apps/web/components/content/Disclaimer.tsx`, `CoinGeckoAttribution.tsx`, `LabelLegend.tsx`, `ScenarioHelp.tsx`, `Limits.tsx`, `Credits.tsx`, and `apps/web/test/content.test.tsx`.
- Modify `apps/web/app/layout.tsx`: add `Disclaimer` and `CoinGeckoAttribution` to every page.

Content sources:
- **`Disclaimer`:** the Global Constraints text.
- **`CoinGeckoAttribution`:** `COINGECKO_ATTRIBUTION`.
- **`LabelLegend`:** one line per source and exactness value.
- **`ScenarioHelp`:** A/B/C in plain English, two sentences each, from BLUEPRINT §5.4.
- **`Limits`:** what TenMon does not catch (BLUEPRINT §13 step 6).
- **`Credits`:** prior art (BLUEPRINT §18).

No numbers and no endorsement wording.

- [ ] Tests: each component renders its key phrase; the layout renders the disclaimer and the attribution link; none of the components contains "endorsed", "partner" or "official".
- [ ] Verify: `pnpm install --frozen-lockfile && pnpm --filter @tenmon/web test`.

### Task 12 (T-12): Board program

Lane CHAIN · Owner deepseek · Gated yes · Depends V-04

**Files:** Create `programs/board/{Anchor.toml,Cargo.toml,package.json,tsconfig.json}`, `programs/board/programs/tenmon_board/{Cargo.toml,src/lib.rs}`, `programs/board/tests/board.ts`. This Anchor workspace is outside the pnpm workspace.

**Interfaces (Produces):** program `tenmon_board`, per BLUEPRINT §8. Its IDL is `programs/board/target/idl/tenmon_board.json`; Task 13 copies it.
- **`init_config(publisher: Pubkey)`**: Config PDA `[b"config"]` = `{ admin, publisher, bump }`. Created once; the admin is the signer.
- **`publish_verdict(args: VerdictArgs)`**:
  - the signer must equal `config.publisher`, otherwise error `Unauthorized`;
  - the Verdict PDA `[b"verdict", subject, &[profile_kind]]` is created or overwritten (`init_if_needed`);
  - `published_at` comes from `Clock`;
  - emits `VerdictPublished` with every field.
- **`VerdictArgs` / Verdict fields:**
  - `version u8 (=1)`, `subject Pubkey`, `profile_kind u8 (≤4)`, `verdict u8 (≤2)`, `scenario u8 (≤3)`, `target_move_bps u32`;
  - USD fields, all `u64` in e6: `capital_usd_e6`, `headline_cost_usd_e6`, `upper_cost_usd_e6`, `reward_usd_e6`, `max_safe_usd_e6`;
  - `safety_factor_bps u32`, `assumptions_hash [u8;32]`, `data_slot u64`, plus stored `published_at i64` and `publisher Pubkey`.
  - Out-of-range codes give error `InvalidField`.
- The program holds no funds.

- [ ] Tests (`anchor test`, localnet):
  - init once; a second init fails;
  - the publisher publishes and every field round-trips;
  - a different signer gets `Unauthorized`;
  - publishing the same subject and profile again overwrites it;
  - `verdict = 3` gets `InvalidField`;
  - the `VerdictPublished` event is emitted with the same fields.
- [ ] Verify: `cd programs/board && anchor test`. Expected: all pass. Report the program ID from `anchor keys list`.
- [ ] Devnet deploy is a **user step** (U-4), done after Claude's APPROVE. Never commit the deploy keypair.

### Task 13 (T-13): Board SDK and publish CLI

Lane CHAIN · Owner deepseek · Gated yes · Depends T-07, T-12

**Files:** Create `packages/board-sdk/{package.json,tsconfig.json,vitest.config.ts}`, `packages/board-sdk/src/{index.ts,idl/tenmon_board.json,programId.ts,encode.ts,client.ts}`, `packages/board-sdk/scripts/publish-verdict.ts`, `packages/board-sdk/test/encode.test.ts`.

**Interfaces (Produces):**
```ts
export const BOARD_PROGRAM_ID: PublicKey;   // from env BOARD_PROGRAM_ID; programId.ts throws a clear error if unset
export interface VerdictArgs { /* the Task 12 fields, bigint for u64 */ }
export function toVerdictArgs(report: GateReport, subject: string, dataSlot: number): VerdictArgs;
export async function publishVerdict(conn: Connection, publisher: Keypair, args: VerdictArgs): Promise<string>;   // tx signature
export interface VerdictAccount extends VerdictArgs { publishedAt: number; publisher: string; address: string }
export async function getVerdict(conn: Connection, subject: string, profileKind: number): Promise<VerdictAccount | null>;
export async function listVerdicts(conn: Connection): Promise<VerdictAccount[]>;
```
Encoding:
- e6 values round **down** for capital, headline, upper and max safe, and **up** for the reward;
- `safety_factor_bps` = S × 10000;
- codes come from `PROFILE_KIND_CODE` and `SCENARIO_CODE`; verdict codes are PASS 0, WARN 1, FAIL 2;
- the hash is hex → 32 bytes;
- source the overall target's range and verdict from `perTarget`.

CLI: `pnpm --filter @tenmon/board-sdk publish-verdict -- --pool <addr> --profile <kind> --stake perps --position-limit-usd <n> [--subject <pubkey>]`
- reads the pool, runs the gate and publishes on **devnet**;
- writes `canonicalJson(input)` to `$TENMON_DATA_DIR/assumptions/<hash>.json`;
- prints the signature and the devnet explorer link.

The publisher key is read from `PUBLISHER_KEYPAIR_PATH`.

- [ ] Tests (hand vectors, Claude 2026-12-04). Take the WARN pool from Task 7, `pool(2.5e7, 25000, 1, quote, 20, 5)` with keeper and perps 1000, and run `toVerdictArgs`. Expect:

  | field | value |
  |---|---|
  | `verdict` | 1 |
  | `scenario` | 2 |
  | `profile_kind` | 1 |
  | `target_move_bps` | 500 |
  | `headline_cost_usd_e6` | 114944473n |
  | `upper_cost_usd_e6` | 1724167096n |
  | `capital_usd_e6` | 618302062n |
  | `reward_usd_e6` | 50000000n |
  | `max_safe_usd_e6` | 766296487n |
  | `safety_factor_bps` | 30000 |

  Also: the 32 hash bytes round-trip to the hex string; a reward of 0.0000001 encodes as 1n (rounds up) (Review Focus 5).
- [ ] Optional localnet integration, behind `TENMON_LOCALNET=1`.
- [ ] Verify: `pnpm install --frozen-lockfile && pnpm --filter @tenmon/board-sdk typecheck && pnpm --filter @tenmon/board-sdk test`.

### Task 14 (T-14): Gated pm-AMM markets (devnet)

Lane CHAIN · Owner hydrogen · Gated yes · Depends T-13, V-03

**Files:** Create `apps/resolver/{package.json,tsconfig.json,vitest.config.ts}`, `apps/resolver/src/{config.ts,median.ts,create.ts,sample.ts,resolve.ts,evidence.ts}`, `apps/resolver/test/{median.test.ts,create.test.ts}`.

**Interfaces:**
- Consumes `runGate`, `resolverMedian`, `pmTargetBps`, `canonicalJson`, `readPumpSwapPool`, `publishVerdict` and `toVerdictArgs`, plus the pm-AMM SDK per V-03.
- Produces:
  - `median(xs: Decimal[]): Decimal`: the mean of the middle two for an even count; throws on empty;
  - `outcome(median: Decimal, strike: Decimal): "yes" | "no"`: yes iff median ≥ strike;
  - CLIs `create`, `sample`, `resolve`.

Config:
- `DEVNET_RPC_URL` (default `https://api.devnet.solana.com`);
- `PM_AMM_MUSDC_MINT = "3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ"`;
- the pm-AMM program and SDK from V-03.

**`create`** (`--mint --pool --strike-usd --end <ISO UTC> --deposit-usdc`):
1. Run the gate with `resolverMedian()`, pm stake `vaultUsd = deposit`, and targets `[pmTargetBps(spot, strike)]`.
2. `deposit = min(requested, overall.maxSafeUsd)`, rounded down to 6 decimals.
3. If the deposit is below the pm-AMM minimum (V-03), exit 1 with "max safe size below pm-AMM minimum; market not created".
4. Name: `Will <SYMBOL> be ≥ $<strike> at <HH:MM> UTC? (gated by TenMon)`, shortened to the V-03 limit.
5. Create the market on devnet with the publisher key.
6. Publish the verdict with `subject` = the market pubkey.
7. Write `$TENMON_DATA_DIR/markets/<market>.json`.

**`sample`** runs from `endTs − 600 s` to `endTs`, every 20 s. For each configured pool it appends `{ slot, at, pool, priceUsd }` to `$TENMON_DATA_DIR/markets/<market>.samples.jsonl`.

**`resolve`** runs after `endTs`:
1. Take the median of all samples across pools.
2. Compute the outcome.
3. Write the evidence JSON (rule, strike, samples, median, outcome) and its sha256 to `$TENMON_DATA_DIR/markets/<market>.evidence.json`.
4. Call the SDK's resolve on devnet.

- [ ] Tests:
  - `median([1,3,2]) = 2`, `median([1,2,3,10]) = 2.5`, and `median([])` throws;
  - `outcome(1.0, 1.0) = "yes"` and `outcome(0.99, 1.0) = "no"`;
  - `create` with a strike at spot and a deposit of 100 hits the minimum check and does not call the SDK (Review Focus 3);
  - `create` never passes a mint other than `PM_AMM_MUSDC_MINT` or an RPC other than devnet (assert on the mocked SDK call).
- [ ] Verify: `pnpm install --frozen-lockfile && pnpm --filter @tenmon/resolver typecheck && pnpm --filter @tenmon/resolver test`. Running on devnet is user step U-5.

### Task 15 (T-15): Board page

Lane WEB · Owner luna · Gated no · Depends T-10, T-13

**Files:** Create `apps/web/app/board/page.tsx`, `apps/web/test/board.test.tsx`. Modify `apps/web/package.json` (add `@tenmon/board-sdk`).

The page states who resolves the gated markets (D4): "Gated markets are resolved by the TenMon devnet key `<publisher pubkey>` from the median rule; evidence is linked per market."

`listVerdicts` runs on devnet and renders a table:
- subject, with a devnet explorer link;
- profile, verdict, headline cost, reward, max safe, target and S;
- `published_at` and `data_slot`;
- the assumptions link (`/api/assumptions/<hash>`).

Numbers use `<SourcedNumber>` with source `rpc`, the account's `data_slot`, and exactness `exact` (the published value). A row whose subject is a pm-AMM market also links to the burner trading page (format from V-03).

- [ ] Tests: fixture verdicts render every column; an empty list renders "No verdicts published yet"; an RPC error renders the error and no numbers.
- [ ] Verify: `pnpm install --frozen-lockfile && pnpm --filter @tenmon/web test`.

### Task 16 (T-16): Badge (cut first if late)

Lane WEB · Owner luna · Gated no · Depends T-13

**Files:** Create `apps/web/lib/badge.ts`, `apps/web/app/api/badge/route.ts`, `apps/web/test/badge.test.ts`.

`renderBadge({ verdict, maxSafeUsd, hash }): string` returns an SVG. Its text is `TenMon: <VERDICT> · max safe $<amount, 2 decimals, rounded down> · <first 8 of hash>`. `GET /api/badge?subject=&profile=` reads `getVerdict` on devnet and returns the SVG with `content-type: image/svg+xml`. A missing verdict returns a grey "TenMon: no verdict" badge.

- [ ] Tests: FAIL with max safe 30.6518594997607 renders "TenMon: FAIL · max safe $30.65"; output is valid XML (parse with DOMParser).
- [ ] Verify: `pnpm install --frozen-lockfile && pnpm --filter @tenmon/web test`.

### Task 17 (T-17): README and submission texts

Lane SUPPORT · Owner luna · Gated no · Depends T-10 (final pass after T-14)

**Files:** Modify `README.md`. Create `submission/solana.md` (answers for the Solana form), `submission/video-script.md` (≤ 3 min, from BLUEPRINT §13).

README content:
- describe only what is shipped and verified on the day; keep "(planned)" on the rest;
- setup steps;
- how CoinGecko and Solana are used (from the code, with file links);
- credits (BLUEPRINT §18), disclaimer and the no-endorsement line.

Every number in the texts comes from a real run, with its date, or it is left out.

- [ ] Check: `git grep -n "endorse\|partner" README.md submission/` finds only the no-endorsement line. Every claim in the README maps to a file.
- [ ] Verify: `pnpm install --frozen-lockfile && pnpm test` still passes (README-only change).

---

## User steps (the user, with Claude guiding)

| Step | When | What |
|---|---|---|
| U-1 | now | GitHub rulesets (`main`: PR required, block force push, no bypass; `ops`: block force push and deletion). Workers push with your own git credentials, so do this before the first card |
| U-2 | now | In WSL: sign in once to OpenCode (`opencode auth login`, the user's OpenCode account, for DeepSeek), `agy` (Google) and `codex` (ChatGPT). Fill the local `.env` with the CoinGecko, Helius and OrbitFlare keys when the live tests need them |
| U-3 | by 6 Dec | Devnet publisher keypair at `keys/devnet-publisher.json` (git-ignored); devnet SOL from the faucet. A `data` branch worktree: `git worktree add ../TenMon-data data`, with `TENMON_DATA_DIR` pointing to it |
| U-4 | after T-12 APPROVE | Deploy the board program to devnet (explicit yes); put the program ID in `BOARD_PROGRAM_ID` and DECISIONS |
| U-5 | 7 Dec | Run `create`, `sample` and `resolve` for 1–2 gated markets; commit and push the `data` branch |
| U-6 | 7–8 Dec | Vercel deploy of `apps/web` (explicit yes) with env `COINGECKO_API_KEY`, `COINGECKO_BASE_URL`, `MAINNET_RPC_URL`, `DEVNET_RPC_URL`, `BOARD_PROGRAM_ID`, `TENMON_DATA_BASE_URL` |
| U-7 | 8 Dec by 12:00 UTC | Record the video, make the final checks, submit to Solana |

## Out of scope for M0–M3 (BLUEPRINT §12, M4)

The CoinGecko OHLCV price chart and realized volatility (moved from M1: not on the 8 Dec critical path; the CoinGecko submission is due 15 Dec); CLMM and DLMM readers; TWAP and EMA profiles; lending reward and the Kamino reader; the percolator stake reader and floor drop-in; the arbitrage close-time measurement; megafilter, holders, trades, WebSocket and derivatives; the Solend replay; on-chain event history pages.
