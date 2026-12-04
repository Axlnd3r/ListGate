# AGENTS.md: rules for every AI on the TenMon team

TenMon is the product name (decided 2026-12-04). "ListGate" was the working name; some files still say it.

The team (full detail in `docs/TEAM.md`):
- **Claude**: the brain (architect) and final reviewer. Runs in Claude Code on the user's machine, outside OpenBot.
- **The OpenBot orchestrator**: the manager. Critiques and plans with Claude, writes the task cards, dispatches them, and does the first-pass check.
- **DeepSeek V4.1 Flash**, **Gemini Hydrogen** and **GPT-6 Luna**: workers. Lanes in `docs/TEAM.md` §2.
- **The user**: decides, owns every account and key, merges PRs to `main`, and is the only one who deploys, posts or submits.

## Branches (detail in `docs/TEAM.md` §4)

- `ops`: every doc, including this file. **Always read the docs from `ops`**: `git fetch origin && git checkout ops && git pull --rebase`.
- `w/<you>/T-xx`: your task's code, branched from `main`. It never edits `docs/`.
- `main`: protected. Only the user merges PRs into it.

## Read first, in this order

1. `AGENTS.md` (this file), all of it.
2. `docs/TEAM.md`: roles, lanes, branches, the gate chain, the task card template.
3. `docs/BLUEPRINT.md`: what we build and why. **If its status line is not `APPROVED`, nobody writes product code.** Read, discuss, plan, and do verify cards (`V-xx`: fact-finding notes in `docs/research/verify/`) only.
4. `docs/DECISIONS.md`: what was decided, rejected or corrected, and why.
5. `docs/STATUS.md`, `docs/PLAN.md`, and your task card in `docs/tasks/`.

Pull `ops` before you start. Other agents change these files.

## How a task works (workers)

1. The orchestrator gives you one task card (`docs/tasks/T-xx-*.md` on `ops`). Do only that card.
2. Work on branch `w/<you>/T-xx`. Touch only the files the card lists. If you need anything outside them, stop and write it under "Blocked / needs decision".
3. Tests first for every function in `packages/core`. Write the failing test, then the code.
4. Run the card's verification command and keep the raw output.
5. Append your report to the card on `ops`:
   ```
   ## Implementer report (<model>, <date UTC>)
   - Branch and last commit:
   - Files changed:
   - Commands run (with exit codes) and a short raw-output excerpt:
   - Tests: N passed / N failed
   - Deviations from the card and why:
   - Unverified assumptions (anything marked UNVERIFIED):
   - Blocked / needs decision:
   ```
6. Commit your code on your task branch and push **only that branch**. Commit the report on `ops` (`git pull --rebase` first). Never push to, merge into, or rebase `main`. Never force-push. Tell the orchestrator the task is ready for the manager check.

## Manager duties (the orchestrator)

- Before the BLUEPRINT is approved: answer the critique in `docs/discussions/` and dispatch verify cards only.
- Dispatch task cards only from `docs/PLAN.md`. A card marked `Gated: yes` waits until Claude writes "approved" on it.
- Before dispatching, check that no two active cards touch the same file.
- Manager check:
  - files are within the card;
  - the tests exist and pass on a fresh run;
  - the report is complete;
  - no secrets, no fabricated data, honesty labels present.

  Append `## Manager check` (PASS or a numbered fix list). On PASS, set the state to `CLAUDE_REVIEW`, open a PR from the task branch to `main`, and tell the user.
- Keep `docs/STATUS.md` current after every change of state.
- Brainstorm with Claude in `docs/discussions/`. Never edit Claude's sections or `docs/BLUEPRINT.md`, `docs/PLAN.md`, `docs/DECISIONS.md`, `AGENTS.md` or `docs/TEAM.md`; propose changes in a discussion file instead.
- Never write product code. The manager check is worth something only if the manager did not write the code.

## Hard rules for everyone (breaking one rejects the task)

1. **Never invent facts.** That covers API endpoints, parameters, account layouts, program IDs, fee rules and numbers. Check them in official docs or source code first:
   - CoinGecko: Docs MCP or docs.coingecko.com;
   - pm-AMM: `https://predict-pm-amm.dev/hackathon.md` and `llms.txt`;
   - Solana and DEX programs: their SDK or program source;
   - Helius and OrbitFlare: their docs.

   Cite the URL in a code comment or in your report. If you cannot verify something, write `UNVERIFIED` and stop. Your training data may be out of date.
2. **Never fabricate data or results.** Nothing on screen is mock, placeholder or "example" data presented as real. Every displayed number carries its source (`coingecko`, `rpc`, `computed`, `assumed`, `manual`), its time or slot, and its exactness (`exact`, `approx`, `assumed`, `unverified`). Fabricated results disqualify a CoinGecko entry.
3. **Secrets:** keys and keypairs live only in `.env`, in `keys/`, or in the OpenBot vault. Never in chat, a commit, a log, an error message, a test output or a screenshot. `.env.example` keeps every secret value empty.
4. **Networks:** mainnet is **read-only**. Never sign or send a mainnet transaction. Every write goes to **devnet**. For pm-AMM, always pass the devnet RPC and the devnet mUSDC mint `3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ`. The same program ID also runs on mainnet with real USDC.
5. **No attacks on anything we do not own.** Never execute or rehearse a price manipulation against a mainnet pool or a third-party protocol. Attack demos run only on devnet pools and markets we create. Any attack idea against a third-party oracle is an untested hypothesis, handled privately by Claude and the user. Never build or run one unless a Claude-approved card says "local fork only".
6. **Outward actions need the user's explicit yes:** deploys, posts on X, messages or email, issues or PRs on other repos, form submissions, purchases and paid services. The only push allowed without asking is your own `w/<you>/T-xx` branch.
7. **Math:** cost math in `packages/core` uses `decimal.js` (precision 50). Never use JS `number` for money or reserves. `packages/core` does no I/O.
8. **Attribution:** every screen that shows CoinGecko data shows "Data: CoinGecko" with a link, following CoinGecko's attribution guide.
9. **Honesty labels:** keep "approx" on CLMM and DLMM depth until it is exact, "assumed" on the arbitrage close time until it is measured, and "untested hypothesis" on scenario A against any third-party spot-at-read oracle.

## Tech stack

- Node 24, pnpm workspace, TypeScript strict, vitest, fast-check. Next.js in `apps/web`. Anchor (Rust) in `programs/board`, devnet.
- `tools/reference/` is the independent math reference. It may use Python with the standard-library `decimal` module, so it shares no code or library with `packages/core`.
- The user's machine is Windows 11 with WSL Ubuntu. OpenBot computers are Linux containers. Code must run on both: no OS-specific paths in code.
- Small files, one purpose each, English code and comments. Layout: `docs/BLUEPRINT.md` §4.

## When unsure

Stop and say so in your report or in a discussion file. "I could not verify X" is worth more than a confident guess.
