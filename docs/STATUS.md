# STATUS (kept by Claude)

Lifecycle: TODO → IN_PROGRESS → CLAUDE_REVIEW → (CHANGES → IN_PROGRESS) → APPROVED → MERGED. See `docs/TEAM.md` §3.

| Card | Title | Worker | Branch | State | Updated (UTC) |
|---|---|---|---|---|---|
| V-00 | Smoke test | deepseek | `w/deepseek/V-00` | MERGED to `ops` (`a8fc393`) | 2026-12-04 |
| V-00 | Smoke test | hydrogen | `w/hydrogen/V-00` | MERGED to `ops` (`a8fc393`) | 2026-12-04 |
| V-00 | Smoke test | luna | `w/luna/V-00` | MERGED to `ops` (`a8fc393`), after one fix round | 2026-12-04 |
| V-01 | PumpSwap facts | deepseek | `w/deepseek/V-01` | TODO (next) | 2026-12-04 |
| T-01 | Workspace scaffold | hydrogen | `w/hydrogen/T-01` | TODO (next) | 2026-12-04 |
| V-02 | CoinGecko facts | luna | `w/luna/V-02` | TODO (next) | 2026-12-04 |

V-00 review (Claude, 2026-12-04). All three: Node v24.23.0 from nvm, pnpm 12.26.0, Python 3.12.3, git 2.43.0, `git show origin/ops:AGENTS.md` OK, push of their own branch OK, one file each, no secrets. Models seen: DeepSeek `opencode/deepseek-v4.1-flash-free`, Hydrogen "Gemini 4 Hydrogen (High)" (agy 1.5.24), Luna GPT-6 Luna (Codex 0.174.0). Process notes for the lane re-check:
- Luna's report commit had no body, and it ran commands through `rtk`, so its quoted output was condensed. Cause: Codex loads the user's personal `~/.codex/AGENTS.md`. AGENTS.md now requires plain commands and the report body.
- Claude replaced the home path with `~` in the `ops` copies of the notes.

Queue after V-00, from the `docs/PLAN.md` schedule:

| Worker | Queue |
|---|---|
| deepseek | V-01 → T-02 → T-06 → T-07 → V-04 → T-12 → T-13 |
| hydrogen | T-01 → V-03 → T-03 → T-05 → T-08 → T-09 → T-10 → T-14 |
| luna | V-02 → V-05 → T-04 → T-11 → T-15 → T-16 → T-17 |

Setup before V-00 (checked by Claude 2026-12-04):

| Item | State |
|---|---|
| U-1 GitHub rulesets | Done. `main`: deletion, non_fast_forward, pull_request; `ops`: deletion, non_fast_forward (public rules API) |
| U-2 Codex (Luna) | Done: "Logged in using ChatGPT" |
| U-2 `agy` (Hydrogen) | Done: the snap was removed and the official script installed `~/.local/bin/agy` 1.5.24; `agy models` lists Hydrogen |
| U-2 bubblewrap (Codex sandbox) | Done: `/usr/bin/bwrap` |
| Launcher dry run | All three pass (2026-12-04) |
| U-2 OpenCode (DeepSeek) | Done. Signed in (`OpenCode  Personal`), free account with no Go subscription (user, 2026-12-04). Claude set `"model": "opencode/deepseek-v4.1-flash-free"` in `~/tenmon/deepseek/opencode.json`; `opencode debug config` accepts it, and the launcher dry run passes. The OpenCode background service runs with Node 24 first on PATH |
| PR `ops → main` | Done: PR #1 merged as a merge commit (`10f54b5`, 2026-12-04); `main` now has the current `AGENTS.md` |

**V-00 first attempt (2026-12-04, blocked; no files changed, no branch pushed).** Root causes, found by Claude in WSL:
1. The CLIs were started by hand (`codex`, `agy`, `opencode`) in `/mnt/c/.../ListGate`, not with `tenmon`. So they ran in Claude's folder, on `ops`, with Node 18 (`/usr/bin/node`) instead of Node 24.
2. Codex: bubblewrap is not installed (the daemon log says so), `.git` is read-only by design in workspace-write, and network is off by default. Together these explain "read-only .git" and the pnpm socket error.
3. agy is the snap `antigravity-cli` (community publisher, strict confinement): inside it `node` is missing, HOME is remapped, and `~/.gitconfig` is unreadable.

Fixes:
- Claude: the launcher now passes the Codex sandbox flags and refuses to start without bubblewrap or with the snap agy.
- User: install bubblewrap; replace the snap with the official agy script and sign in again; `opencode auth login`; then rerun V-00 with `tenmon` only.

Sponsors: OrbitFlare access granted (user, 2026-12-04; end date of the free week still to note). Helius Developer plan requested, pending; the free key works meanwhile. CoinGecko Analyst key: form closes 12 Dec 23:59 UTC.
