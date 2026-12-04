# TEAM.md: how the TenMon team works

Status: revised 2026-12-04, third version, on the user's choice. OpenBot is not used. Claude is the manager, and three worker CLIs run on the user's machine in WSL. The reasons are in `docs/DECISIONS.md` (2026-12-04).

"TenMon" is the product name. "ListGate" was the working name; the local folder keeps it.

## 1. Roles

| Role | Who | Runs in | Owns | Never does |
|---|---|---|---|---|
| **Decision maker** | The user | — | Decisions, accounts, keys, budget; starts each card; merges PRs to `main`; deploys, posts and submits | — |
| **Brain and manager** | Claude | Claude Code (Windows), the main repo folder | `docs/BLUEPRINT.md`, `docs/PLAN.md`, `docs/DECISIONS.md`, `AGENTS.md`, this file, `docs/workers/`, `docs/STATUS.md`, `docs/tasks/` (fix lists); hand vectors; choosing each worker's next card; the **final review** | Product code, unless the user asks |
| **Worker** | DeepSeek V4.1 Flash | OpenCode CLI (signed in with the user's OpenCode account), in WSL, clone `~/tenmon/deepseek` | CORE math (`packages/core`); the board program and its SDK | Reading `tools/reference/` |
| **Worker** | Gemini 4 Hydrogen | Antigravity CLI (`agy`), in WSL, clone `~/tenmon/hydrogen` | Scaffold and tooling; RPC readers; the pm-AMM resolver; web logic and pages; the independent math reference (`tools/reference/`) | Reading `packages/core` while it writes the reference |
| **Worker** | GPT-6 Luna | Codex CLI, in WSL, clone `~/tenmon/luna` | Narrow, doc-driven tasks: the CoinGecko client, verify notes, web copy, the board page, the badge, README and submission texts | Precision math, on-chain code, anything security-critical |

Why this split. These are vendor claims, not proof:
- **DeepSeek V4.1 Flash** (released 10 Sep 2026): DeepSeek reports strong coding and reasoning results (self-reported: Codeforces 3471, Terminal-Bench 2.1 90.6, GPQA Diamond 90.9) and a 1M-token context. So it gets the precision math and the Rust program. Sources: api-docs.deepseek.com/news/news260910, huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash.
- **Gemini 4 Hydrogen** (Google, Nov 2026): positioned for fast, cheap coding and agentic work; knowledge cutoff March 2026.
- **GPT-6 Luna** (OpenAI, Sep 2026): the lower-cost model of the GPT-6 family, for narrow, high-volume work.

**Two models check the math independently.** DeepSeek writes `packages/core` with closed forms. Hydrogen writes `tools/reference/` from the swap rule alone, solving by bisection, without reading `packages/core`. Claude's hand vectors are the third check, and a parity test compares all three.

**Re-check the split with evidence.** After each worker's first two cards, Claude compares how they went (rounds of fixes, test failures, invented facts) and moves lanes if the results say so.

## 2. Lanes (who may edit what)

| Lane | Paths | Owner |
|---|---|---|
| SCAFFOLD | root config (`package.json`, `pnpm-workspace.yaml`, `tsconfig*.json`, CI) | Hydrogen |
| CORE | `packages/core/` | DeepSeek |
| REF | `tools/reference/` | Hydrogen |
| DATA | `packages/data/`: RPC and stake readers → Hydrogen; CoinGecko client and its fixtures → Luna | Hydrogen, Luna |
| CHAIN | `programs/board/`, `packages/board-sdk/` → DeepSeek; `apps/resolver/` → Hydrogen | DeepSeek, Hydrogen |
| WEB | `apps/web/`: logic and pages → Hydrogen; copy, board page and badge → Luna | Hydrogen, Luna |
| SUPPORT | `README.md`, `submission/` | Luna |
| DOCS | everything under `docs/` except verify notes, plus `AGENTS.md` | Claude |
| VERIFY | `docs/research/verify/` (one note per verify card, on the worker's branch) | the card's owner |

Rules:
- One active card per worker.
- Two active cards never touch the same file. Claude checks before naming the next card.
- A card that needs a file outside its list stops and asks.

## 3. How a card flows

1. **Claude** names the next card for each worker, in its reply to the user and in `docs/STATUS.md`.
2. **The user** opens a WSL terminal and types `tenmon <worker> <card>`, for example `tenmon luna V-02`. The launcher does three things:
   - fetches the repo;
   - activates Node 24;
   - starts the worker's CLI with one instruction: read `docs/workers/<worker>.md` from `ops` and do the card.
3. **The worker** works on `w/<worker>/<card>`, runs the verification command, and makes its last commit the report (`<card>: report`). Then it pushes its branch and says "`<card>` selesai".
4. **The user** tells Claude: "`<card>` selesai".
5. **Claude** reviews:
   - `git fetch`, then `git diff main...origin/w/<worker>/<card>`;
   - reads the report commit;
   - reruns the verification command;
   - checks the math, the hard rules and the labels.
6. The review ends one of two ways:
   - **APPROVE.** Claude gives the user the PR link (`https://github.com/Axlnd3r/TenMon/compare/main...w/<worker>/<card>`). The user clicks "Create pull request" and then "Merge". Verify notes go into `ops` instead; Claude merges them.
   - **Fixes.** Claude writes `docs/tasks/<card>.md` on `ops`, and the user runs `tenmon <worker> <card>` again.
7. After 3 rounds of fixes on one card, Claude re-scopes it.

Status lifecycle (`docs/STATUS.md`, kept by Claude):
`TODO → IN_PROGRESS → CLAUDE_REVIEW → (CHANGES → IN_PROGRESS …) → APPROVED → MERGED`

## 4. Branches

| Branch | Holds | Who pushes |
|---|---|---|
| `main` | Reviewed code and docs. Protected: PRs only, no bypass, only the user merges | nobody directly |
| `ops` | The newest docs: rules, plan, status, worker instructions, fix lists, verify notes | Claude only (with the user's standing yes) |
| `w/<worker>/<card>` | One card's work, branched from `origin/main` | only that worker |
| `data` | Published evidence: `assumptions/<hash>.json` and `markets/<market>.*` (PLAN Tasks 13–14) | the user's machine only |

Rules:
- Workers read docs with `git show origin/ops:<path>`.
- No one force-pushes anything.
- Workers never edit `docs/`, except their own verify note.
- From time to time Claude asks the user to merge a PR `ops → main`. This keeps the `AGENTS.md` and `GEMINI.md` that the CLIs load automatically up to date.

## 5. Setup on the user's machine (WSL Ubuntu)

- **Clones:** `~/tenmon/deepseek`, `~/tenmon/hydrogen`, `~/tenmon/luna`. Each has a repo-local git identity (GitHub noreply). Pushes use the user's Git Credential Manager.
- **Launcher:** `~/.local/bin/tenmon`. It is not in the repo.
- **Toolchain:**
  - Node 24 via nvm;
  - Python 3 and Rust from the system;
  - Solana CLI and Anchor, installed during V-04.
- **Models:**
  - **DeepSeek:** OpenCode CLI v2 (`opencode --prompt "<instruction>"`), signed in with the user's OpenCode account through `opencode auth login` (or `/connect` in the TUI, then **OpenCode**). The account has an **OpenCode Go** subscription, which includes DeepSeek V4.1 Flash; Go models use the id format `opencode-go/<model-id>`, so the expected id is `opencode-go/deepseek-v4.1-flash` (Claude confirms it with `opencode models` after sign-in). If DeepSeek is missing from the list, the Go docs say to enable the **Global** region in the OpenCode Console. Fallback without Go: `opencode/deepseek-v4.1-flash-free` ("free for a limited time", daily request limit). No DeepSeek API key is needed. The model and the permission rules live in `~/tenmon/deepseek/opencode.json`, which is excluded from git. OpenCode's default policy allows everything, so this file makes shell commands ask, allows read-only git, and denies force pushes and pushes to `main` or `ops`. The launcher sets `OPENCODE_DISABLE_CLAUDE_CODE_PROMPT=1` so the user's personal Claude instructions are not loaded. Sources: opencode.ai/docs/config, opencode.ai/docs/permissions, opencode.ai/docs/models.
  - **Hydrogen:** `agy --model gemini-4-hydrogen-high -i "<instruction>"`, signed in with the user's Google account. Antigravity CLI replaced Gemini CLI for personal accounts on 18 Jun 2026. **Install it with the official script** (`curl -fsSL https://antigravity.google/cli/install.sh | bash`, binary in `~/.local/bin/agy`), not the snap `antigravity-cli`. The snap is published by a community developer, not Google. It is strictly confined, so commands that agy runs get a remapped HOME, a PATH without Node 24, and no `~/.gitconfig` (so no credential helper for `git push`). The launcher refuses the snap build. Sources: antigravity.google/download, antigravity.google/docs/cli/headless.
  - **Luna:** `codex -m gpt-6-luna -s workspace-write -a on-request -c approvals_reviewer=user -c sandbox_workspace_write.network_access=true "<instruction>"`, signed in with ChatGPT. Codex's Linux sandbox needs **bubblewrap** (`sudo apt install -y bubblewrap`). In workspace-write mode `.git` is read-only by design, so `git commit` and `git push` stop for the user's approval. The user's global `approvals_reviewer = "auto_review"` would let a reviewer model approve them instead, so the launcher routes approvals back to the user. Network is on for docs, pnpm and push. Sources: learn.chatgpt.com/codex/models, learn.chatgpt.com/docs/agent-approvals-security.
- **Always start a worker with `tenmon <worker> <card>`.** Never run `codex`, `agy` or `opencode` by hand in the Windows folder (`/mnt/c/.../ListGate`). That folder is Claude's: it holds `private/` and is on `ops`. Started by hand, a worker also misses Node 24 and its own clone.
- **Approvals:** keep each CLI's default mode, which asks before risky commands. Never use the skip-permissions flags.
- **The real guard:** the workers push with the user's GitHub credentials. So the rulesets on `main` (PR required, no bypass) and `ops` (no force push, no deletion) are what keep a mistake off those branches. No worker gets deploy, posting or payment credentials.

## 6. Worker instructions

Each worker's full instructions are in `docs/workers/deepseek.md`, `docs/workers/hydrogen.md` and `docs/workers/luna.md`, read from `ops` at the start of every card. Claude edits them; workers never do.

## 7. Known risks

- **Vendor claims are not proof.** The re-check after two cards per worker is how we find out.
- **DeepSeek runs through OpenCode Go** (the user's subscription). Its usage counts against the Go limits: a per-model monthly allowance (DeepSeek V4.1 Flash: $100 of usage on Go), of which at most 20% per 5-hour window and 50% per week (reset Monday 00:00 UTC). At a limit, the docs offer a free model or paid Extra Usage; we take neither without the user's yes. Privacy per the Go docs: zero data retention, no training; the DeepSeek ZDR agreement is renewed monthly and valid through 31 Dec 2026. Sources: opencode.ai/docs/go, opencode.ai/go (read 2026-12-04).
- **Knowledge cutoffs differ** (Hydrogen: March 2026). Every worker reads the docs and never codes an API from memory (AGENTS.md rule 1).
- **The user starts every card.** That costs one line per card, but it keeps a human in the loop.
- **Costs:** DeepSeek uses the OpenCode Go subscription ($10/month); Google and ChatGPT use plan quotas. No pay-per-token top-up.
- **Sponsor RPCs:** code reads the generic `MAINNET_RPC_URL`, so the OrbitFlare free week can end without breaking anything; Helius or another RPC then takes its place.
- **Deadline 8 Dec:** keep M0–M3 narrow.
