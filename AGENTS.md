# AGENTS.md: rules for any AI agent working on ListGate

**ListGate** is the product (formerly **TenMon**, 3–8 Dec 2026; see the README). Internal names keep the old spelling on purpose: on-chain memo prefixes (`tenmon:*`), package names (`@tenmon/*`) and `TENMON_*` environment variables. Published memos cannot change, and a rename this late is not worth the risk.

## Who works here

- **One agent** (Claude) writes the code, the docs and the reports.
- **The user** decides; owns every account and key; merges branches into `main`; is the only one who deploys, posts or submits.

The multi-worker process of 3–8 Dec (three CLI workers, task cards, the `ops` branch) is retired. Its files are kept in `docs/archive/` for transparency.

## Read first, in this order

1. `AGENTS.md` (this file), all of it.
2. `docs/LONGTAIL_SPRINT.md`: the current plan, milestones, acceptance criteria and report format. It is the source of truth for the sprint to 15 Dec 2026.
3. As needed: `README.md` (current behaviour), `docs/DECISIONS.md` and `docs/BLUEPRINT.md` (historical design notes and why), `docs/research/` (sources).

## How a milestone works

1. Work on branch `longtail/M<n>`, branched from `origin/main`.
2. Tests first for every function in `packages/core`. Write the failing test, then the code.
3. Run the checks and keep the raw output (`pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm test`, the web build). In anything you commit, write your home directory as `~`, never `/home/<name>` or `C:\Users\<name>`.
4. Push only your branch and give the user the compare link `https://github.com/Axlnd3r/ListGate/compare/main...longtail/M<n>`. Never push to, merge into or rebase `main`. Never force-push.
5. Report in the format of `docs/LONGTAIL_SPRINT.md` §3 (in Indonesian), then stop and wait.

## Hard rules for everyone (breaking one rejects the work)

1. **Never invent facts.** That covers API endpoints, parameters, account layouts, program IDs, fee rules and numbers. Check them in official docs or source code first:
   - CoinGecko: Docs MCP or docs.coingecko.com;
   - pm-AMM: `https://predict-pm-amm.dev/hackathon.md` and `llms.txt`;
   - Solana and DEX programs: their SDK or program source;
   - Helius and OrbitFlare: their docs.

   Cite the URL in a code comment or in your report. If you cannot verify something, write `UNVERIFIED` and stop. Your training data may be out of date.
2. **Never fabricate data or results.** Nothing on screen is mock, placeholder or "example" data presented as real. Every displayed number carries:
   - its source: `coingecko`, `rpc`, `computed`, `assumed` or `manual`;
   - its time or slot;
   - its exactness: `exact`, `approx`, `assumed` or `unverified`.

   Fabricated results disqualify a CoinGecko entry.
3. **Secrets:** keys and keypairs live only in `.env`, in `keys/`, or in the user's private config files. Never read, print, log or commit them. Never put them in chat, an error message, a test output or a screenshot. `.env.example` keeps every secret value empty.
4. **Networks:** mainnet is **read-only**. Never sign or send a mainnet transaction. Every write goes to **devnet**. For pm-AMM, always pass the devnet RPC and the devnet mUSDC mint `3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ`. The same program ID also runs on mainnet with real USDC.
5. **No attacks on anything we do not own.** Never execute or rehearse a price manipulation against a mainnet pool or a third-party protocol. Attack demos run only on devnet pools and markets we create. Any attack idea against a third-party oracle is an untested hypothesis, handled privately by the agent and the user. Never build or run one unless the user approves a plan that says "local fork only".
6. **Outward actions need the user's explicit yes:** deploys, posts on X, messages or email, issues or PRs on other repos, form submissions, purchases and paid services. The only push allowed is your own `longtail/M<n>` branch.
7. **Math:** cost math in `packages/core` uses `decimal.js` (precision 50). Never use JS `number` for money or reserves. `packages/core` does no I/O.
8. **Attribution:** every screen that shows CoinGecko data shows "Data provided by CoinGecko" linked to https://www.coingecko.com/en/api (the API license wording; see `docs/DECISIONS.md` 2026-12-04).
9. **Honesty labels:** keep "approx" on CLMM and DLMM depth until it is exact, "assumed" on the arbitrage close time until it is measured, and "untested hypothesis" on scenario A against any third-party spot-at-read oracle.

## Tech stack

- Node 24 (`engines.node >= 24`), pnpm 12 workspace, TypeScript strict, vitest, fast-check. Next.js in `apps/web`.
- Layout: `packages/core` (pure math, no I/O), `packages/data` (PumpSwap reader over RPC, CoinGecko client), `apps/web` (pages and API routes; devnet publishing and pm-AMM markets).
- Code must run on Windows, macOS and Linux (CI runs on Ubuntu): no OS-specific paths in code.
- Small files, one purpose each, English code and comments.

## When unsure

Stop and say so in your report. "I could not verify X" is worth more than a confident guess.
