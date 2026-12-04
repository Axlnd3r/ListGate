# STATUS (kept by Claude)

Lifecycle: TODO → IN_PROGRESS → CLAUDE_REVIEW → (CHANGES → IN_PROGRESS) → APPROVED → MERGED. See `docs/TEAM.md` §3.

| Card | Title | Worker | Branch | State | Updated (UTC) |
|---|---|---|---|---|---|
| V-00 | Smoke test | deepseek | `w/deepseek/V-00` | TODO | 2026-12-04 |
| V-00 | Smoke test | hydrogen | `w/hydrogen/V-00` | TODO | 2026-12-04 |
| V-00 | Smoke test | luna | `w/luna/V-00` | TODO | 2026-12-04 |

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
| U-2 `agy` (Hydrogen) | Done: `agy models` lists `gemini-4-hydrogen-high` (agy 1.5.23); launcher dry run OK for hydrogen and luna |
| U-2 OpenCode (DeepSeek) | **Open.** The user has OpenCode Go, but `opencode auth list` in WSL shows "No authenticated integrations". After sign-in, Claude sets `"model": "opencode-go/deepseek-v4.1-flash"` in `~/tenmon/deepseek/opencode.json` |
| PR `ops → main` | **Open, and required before V-00.** `AGENTS.md` on `main` still describes the OpenBot orchestrator and tells workers to `git checkout ops`, which conflicts with `docs/workers/*.md`. Merge with "Create a merge commit" (not squash), so `ops` and `main` keep one history |

Sponsors: OrbitFlare access granted (user, 2026-12-04; end date of the free week still to note). Helius Developer plan requested, pending; the free key works meanwhile. CoinGecko Analyst key: form closes 12 Dec 23:59 UTC.
