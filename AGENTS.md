# AGENTS.md: rules for every AI on the TenMon team

TenMon is the product name (decided 2026-12-04). "ListGate" was the working name; some files still say it.

The team (full detail in `docs/TEAM.md`):
- **Claude**: the brain and the manager. It owns the design, the plan and the status board, and does the final review of every card. It runs in its own Claude Code session on the user's machine.
- **DeepSeek V4.1 Flash**, **Gemini 4 Hydrogen** and **GPT-6 Luna**: workers. Each runs in its own CLI and its own clone, inside WSL on the user's machine. Lanes are in `docs/TEAM.md` §2.
- **The user**: decides; owns every account and key; starts each card; merges PRs to `main`; is the only one who deploys, posts or submits.

## Branches (detail in `docs/TEAM.md` §4)

- `ops`: every doc, including the newest version of this file. **Read docs from `ops`** with `git fetch origin` and then `git show origin/ops:<path>`. Workers never push to `ops`.
- `w/<you>/<card>`: your card's work, branched from `origin/main`.
- `main`: protected. Only the user merges PRs into it.

## Read first, in this order

1. `AGENTS.md` (this file), all of it, from `ops`.
2. Your worker instructions: `docs/workers/<you>.md` on `ops`.
3. Your card: a Task section in `docs/PLAN.md`, or a row of its "Verify cards" table, plus `docs/tasks/<card>.md` if Claude wrote fixes there.
4. As needed: `docs/BLUEPRINT.md` (what we build and why), `docs/DECISIONS.md` (what was decided and why), `docs/TEAM.md`.

## How a card works (workers)

1. The user starts you with one card id. Do only that card.
2. Work on branch `w/<you>/<card>`. Touch only the files the card lists. If you need anything outside them, stop and say so in your report under "Blocked / needs decision".
3. Tests first for every function in `packages/core`. Write the failing test, then the code.
4. Run the card's verification command and keep the raw output. Run commands plainly, without wrappers that shorten output (for example `rtk`), because notes and reports quote raw output. In anything you commit, write your home directory as `~`, never `/home/<name>`.
5. Your last commit is the report. Its message is `<card>: report`, **with this body; a report commit without the body is incomplete**:
   ```
   Model: <model>   Date (UTC): <date>
   Files changed:
   Commands run (with exit codes) and a short raw-output excerpt:
   Tests: N passed / N failed
   Deviations from the card and why:
   Unverified assumptions (anything marked UNVERIFIED):
   Blocked / needs decision:
   ```
6. Push **only your branch**: `git push -u origin w/<you>/<card>`. Never push to, merge into, or rebase `main` or `ops`. Never force-push.
7. Tell the user, in one line of Indonesian: "`<card>` selesai, branch `w/<you>/<card>`". Then stop.

A verify card (`V-xx`) produces one note and no product code. Write it at `docs/research/verify/<card>-<slug>.md` on your branch. The note holds:
- the question and the answer;
- exact quotes or code lines;
- source URLs, with a commit hash or a doc date;
- `UNVERIFIED` for anything not confirmed.

Claude merges verify notes into `ops`.

## Manager duties (Claude)

- Chooses the next card for each worker from `docs/PLAN.md`, so that no two active cards touch the same file.
- Reviews every finished card:
  - `git diff main...origin/w/<worker>/<card>`;
  - reruns the verification command;
  - checks the math by hand, the hard rules and the honesty labels.
- On APPROVE: gives the user the PR link to create and merge. On fixes: writes them to `docs/tasks/<card>.md` on `ops`.
- Keeps `docs/STATUS.md` current. After 3 rounds of fixes on one card, re-scopes it.

## Hard rules for everyone (breaking one rejects the card)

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
5. **No attacks on anything we do not own.** Never execute or rehearse a price manipulation against a mainnet pool or a third-party protocol. Attack demos run only on devnet pools and markets we create. Any attack idea against a third-party oracle is an untested hypothesis, handled privately by Claude and the user. Never build or run one unless a Claude-approved card says "local fork only".
6. **Outward actions need the user's explicit yes:** deploys, posts on X, messages or email, issues or PRs on other repos, form submissions, purchases and paid services. The only push allowed is your own `w/<you>/<card>` branch.
7. **Math:** cost math in `packages/core` uses `decimal.js` (precision 50). Never use JS `number` for money or reserves. `packages/core` does no I/O.
8. **Attribution:** every screen that shows CoinGecko data shows "Data provided by CoinGecko" linked to https://www.coingecko.com/en/api (the API license wording; see DECISIONS 2026-12-04).
9. **Honesty labels:** keep "approx" on CLMM and DLMM depth until it is exact, "assumed" on the arbitrage close time until it is measured, and "untested hypothesis" on scenario A against any third-party spot-at-read oracle.

## Tech stack

- Node 24, pnpm workspace, TypeScript strict, vitest, fast-check. Next.js in `apps/web`. Anchor (Rust) in `programs/board`, devnet.
- `tools/reference/` is the independent math reference. It may use Python with the standard-library `decimal` module, so it shares no code or library with `packages/core`.
- Workers run in WSL Ubuntu on the user's Windows 11 machine; CI runs on Ubuntu. Code must also run on Windows: no OS-specific paths in code.
- Small files, one purpose each, English code and comments. Layout: `docs/BLUEPRINT.md` §4.

## When unsure

Stop and say so in your report. "I could not verify X" is worth more than a confident guess.
