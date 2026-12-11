# STATUS (kept by Claude)

## Sprint to the CoinGecko deadline (from 2026-12-10; see DECISIONS 2026-12-10)

Entry: **ListGate**, track Trading & Financial Markets. Hard close 15 Dec 23:59:59 UTC; planned submission **15 Dec 12:00 UTC**. Repo `Axlnd3r/ListGate` (full history pushed 10 Dec; `main` a65ed51, `ops` 70a77fd). TenMon repo and site frozen for the Solana entry. Plan APPROVED by the user on 10 Dec; Claude writes the code on `w/claude/<card>` branches, the user merges the PRs.

| Order | Work | Who | Target (UTC) | State |
|---|---|---|---|---|
| L-0 | Repo `Axlnd3r/ListGate` with full history; local `origin` = ListGate, `tenmon` = TenMon | user + Claude | 10 Dec | DONE |
| L-0b | Rulesets on ListGate (`main`: PR only, no deletion, no force-push; `ops`: no deletion, no force-push) | user | 10 Dec | TODO |
| L-0c | Vercel project `listgate` (root `apps/web`, same env as `tenmon`, plus `KEEPER_AUTO_OPEN=0`), imported in the dashboard (option A) | user | 10 Dec | TODO |
| L-1 | Rebrand, user-facing only: title, header, meta, README name, video name. Memo prefixes, `@tenmon/*` and paths stay | Claude | 10–11 Dec | PR: `w/claude/rebrand` (242d4e2). typecheck 0, tests 42 + 15 (1 skip) + 18, `next build` ok |
| L-2 | **Real-token check** (the new, separate feature built from 9 Dec). From CoinGecko: listed coin for this mint (`/coins/solana/contract/{mint}`, token info `coingecko_coin_id`), tokens with the same or look-alike ticker (`/onchain/search/pools` + base tokens), mint/freeze authority, holder count and top-10 share (token info, `top_holders`), pool age. Deterministic rules, every row with source and time; the verdict says "matches the CoinGecko-listed token", never "safe". Issuer-controlled tokens (xStocks: mint and freeze authority are normal) are labelled, not failed | Claude | 11–12 Dec | PR: `w/claude/realtoken` (d9bc90c, stacked on L-1). typecheck 0; tests core 58, data 18 (+1 skip), web 18 (+2 live skips); `next build` ok; live run and local browser check at 1280 and 390 px (no horizontal scroll) |
| L-3 | Agent interface: `GET /api/check?mint=&size_usd=` (real-token check + cost to fake + max safe size) and an MCP tool `listgate_check` over it | Claude | 12 Dec | NEXT |
| L-4 | Trader framing: home "check a token before you size a position"; token page leads with the three answers (real? fair? cost to fake vs your size) | Claude | 13 Dec | TODO |
| L-5 | README to the track list: setup, `.env.example`, "How CoinGecko API is used", "How Solana is used", 2–4 screenshots, "Started as TenMon (Solana entry, link); built from 9 Dec: …"; attribution checked against brand.coingecko.com | Claude | 13 Dec | TODO |
| L-6 | Video ≤ 3 min (Remotion project reused) | Claude + user | 14 Dec | TODO |
| L-7 | Submit (form: repo, video, pitch, CoinGecko role, Solana use, team X handles, feedback) | user | 15 Dec 12:00 | TODO |
| opt | Only if L-1..L-5 are done by 13 Dec 18:00 UTC: recovery meter (measured price recovery from CoinGecko trades + 15 s candles) or xStocks premium vs a reference price | — | — | GATED |

Checked live 10 Dec with the Analyst key: `/onchain/networks/solana/tokens/{mint}/info` returns `coingecko_coin_id`, `gt_score`, holders (count, top-10 %), mint/freeze authority, `is_honeypot`; `/top_holders` and `/coins/solana/contract/{mint}` answer. Search "NVDAx" also returns "NVDA - Backpack Securities" (another issuer) and unrelated tokens: the look-alike rule must separate other issuers from copies.

## Sprint to the Solana deadline (from 2026-12-07; see DECISIONS 2026-12-07)

Planned submission **8 Dec 12:00 UTC** (19:00 WIB); hard close 21:00 UTC. **Go/no-go: MET** on 7 Dec 06:20 UTC (live at https://tenmon-pink.vercel.app). Remaining (8 Dec): merge T-18, production check, visual pass if approved, record the video, submit. PR #8 (SOL-base pools) merged 01:14 UTC.

| Order | Work | Who | State |
|---|---|---|---|
| 1 | Merge T-02 PR | user | DONE (PR #3) |
| 2 | Fill `~/.config/tenmon/.env` (Helius) | user + Claude | DONE: Helius mainnet + devnet, OrbitFlare fallback, CoinGecko Pro all answer (2026-12-07) |
| 3 | T-05 PumpSwap reader (+ T-04 reduced) | Claude | DONE on `w/claude/sprint` (fixtures at slot 478403810) |
| 4 | T-06 + T-07 | Claude | DONE on `w/claude/sprint`; keeper = V-05 values (26 samples, 14 needed, 91 s) |
| 5 | T-09 `/api/gate` + T-10 report page | Claude | DONE on `w/claude/sprint`; `next build` ok; local run checked |
| 6 | Devnet Memo publish of the verdict hash | Claude | DONE: tx 547jahmH…pys5EQ (devnet), sha256(inputs) == hash verified. Publisher 6ZRPW2RFyk9Qt8Hvhi61i6ay4HLNxsys1b1CkuB7Rg12 (key in WSL `~/.config/tenmon/devnet-publisher.json`) |
| 7 | U-6 Vercel deploy | user + Claude | DONE 2026-12-07 06:20 UTC: https://tenmon-pink.vercel.app (main 4542931). Verified: pages/APIs 200, live data filled, devnet publish from production tx 2YH53ab5…YnU, sha256(inputs) == hash |
| 8 | T-17 README, `submission/solana.md`, `submission/video-script.md` | Claude | DONE on `w/claude/sprint` (5ac9967); live URL and video link to fill in |
| 9 | TenMon Markets on pm-AMM (devnet) | Claude | DONE on `w/claude/sprint` (5566116, ff842c4): gated create, burner trade, median resolve, claim, all verified on devnet and in the browser UI. Live after the PR is merged |
| 9a | V-06 pm-AMM SDK spike (parallel check) | astra | Not needed any more (Markets verified end to end by Claude); Claude recommends not rerunning it |
| 9b | Markets data layer: traction from chain, live coins, sell + quotes, keeper, refusals, fixture mode | Claude | DONE on `w/claude/sprint` (772c995, d321e33); sell matched devnet to 0.00002 tUSD; keeper opened its first market |
| 9c | T-18 Markets UI (Rarible structure, TenMon red) | astra | MERGED (PR #9, 8ba2a88). Production check 02:15 UTC: /markets renders, YES/NO quotes load, coin images load. Trade code unchanged since the 7 Dec live test |
| 9e | T-19 Markets visual pass (pump.fun-style coin page) | astra | APPROVED 02:42 UTC (aca53b5). Claude rerun: typecheck 0, tests 42+14(1 skip)+18, build ok, ownership ok. Live test with keys and the team burner 3U2p…: faucet 6 s; preset 5 → buy 9.694221 YES (quote 9.694288); Max sell +4.801774 tUSD (quote 4.801842); production counted both as team trades (teamTrades 8 → 10, outside 0). 500 px: no horizontal scroll. Nits left: Max wraps at narrow width; end line hidden while the end is past the candle axis. PR: compare/main...w/luna/T-19 |
| 9f | Team review burner `3U2pZqeB…bYqky` (key in WSL `~/.config/tenmon/review-burner.json`) added to TEAM_WALLETS | Claude | PR from `w/claude/team-burner` (77274ea) for the user to merge before the T-19 live test |
| 9h | A+B: keeper min pool age 60 min; live re-check of open markets, flag memos, buys stopped on flagged markets | Claude | DONE on `w/claude/regate` (d0cbe2f, includes T-19). Verified on devnet: Btqshld $0.000127 vs $1,677.47 at open → FAIL, buy refused, sell built; flag memos for Btqshld and AINEX. PR for the user |
| 9i | C+D+F: activity basis (quiet pools priced uncorrected), re-check fix (move priced at open; flag v2), one pool per ticker, traders note | Claude | DONE on `w/claude/activity` (7c83b1f). Verified live 03:00–03:05 UTC (CUPSEY refused $2.09 quiet; Squirrel opened active $660.43; re-check Squirrel/ballhog hold, Btqshld/AINEX fail). PR for the user — urgent: production runs the over-strict v1 re-check until merged |
| 9j | Activity PR merged (#12) and checked in production 03:23 UTC: v1 flags ignored; Squirrel/ballhog PASS (active); CALLING FAIL (quiet, flagged v2); CoinGecko 429 burst at deploy, monthly use 11.5k/500k | Claude | DONE |
| 9k | WARN no longer stops buys (PR #13) and README/submission/video copy (PR #14) | Claude | MERGED, deployed 03:35 UTC. Production: 6 open (5 tradeable, CALLING flagged), outside trades 0, publisher 5.08 SOL. Deadline re-read on the live page 03:36 UTC: Tue 8 Dec 4:00 pm ET (21:00 UTC), edits allowed until close |
| 9g | Top up devnet SOL in the publisher | user | DONE 02:20 UTC: 5.255 SOL (+5). Room for ~500 faucet drips (0.01 SOL each, stop < 0.2) |
| 9d | Markets on SOL-base pools, read-failure flags, review burner as team wallet | Claude | DONE on `w/claude/sprint` (64468ce); 大A market opened on devnet with the coin-price strike |
| 9l | Submission text refreshed with 8 Dec 03:38 UTC numbers (`w/claude/submission`, 971cc1e) | Claude | PR for the user; traction numbers filled by the user at submit time |
| 9m | Pitch video (Remotion, git-ignored `private/video/tenmon-pitch`): Julian TTS narration; intro rebuilt to the user's reference (code-built torii in still water, red sun, fog, logo, fog parts into the landing page); 9 of 10 T-20 clips placed | Claude + Astra | DONE 07:36 UTC: final pitch 2:37.6 (1080p) and a 52.5 s 1:1 cut for X, in the user's Videos\TenMon. Intro ambience by Higgsfield Seed Audio (1.8 credits; 23.06 left). The user uploads and posts |
| 10 | Video and submission (U-7) | user | 8 Dec. Plan: submit early (~06:00 UTC) with GitHub + demo links, add the video link later (edits allowed until 21:00 UTC) |


Lifecycle: TODO → IN_PROGRESS → CLAUDE_REVIEW → (CHANGES → IN_PROGRESS) → APPROVED → MERGED. See `docs/TEAM.md` §3.

| Card | Title | Worker | Branch | State | Updated (UTC) |
|---|---|---|---|---|---|
| V-00 | Smoke test | deepseek | `w/deepseek/V-00` | MERGED to `ops` (`a8fc393`) | 2026-12-04 |
| V-00 | Smoke test | hydrogen | `w/hydrogen/V-00` | MERGED to `ops` (`a8fc393`) | 2026-12-04 |
| V-00 | Smoke test | luna | `w/luna/V-00` | MERGED to `ops` (`a8fc393`), after one fix round | 2026-12-04 |
| V-01 | PumpSwap facts | deepseek | `w/deepseek/V-01` | MERGED to `ops` (re-checked live by Claude; T-05 interface extended) | 2026-12-04 |
| T-02 | Constant-product math | deepseek | `w/deepseek/T-02` | APPROVED (Claude rerun: typecheck 0, 20/20 tests, diff --check ok); PR for the user to merge | 2026-12-07 |
| T-01 | Workspace scaffold | hydrogen | `w/hydrogen/T-01` | MERGED to `main` (PR #2, `c5a0f6e`; CI green on PR and on `main`) | 2026-12-04 |
| V-03 | pm-AMM facts | hydrogen | `w/hydrogen/V-03` | TODO (next) | 2026-12-04 |
| V-02 | CoinGecko facts | luna | `w/luna/V-02` | MERGED to `ops` (attribution text corrected by Claude, see DECISIONS) | 2026-12-04 |
| V-05 | percolator keeper facts | luna | `w/luna/V-05` | APPROVED (Claude re-read mark-smoother.ts at 3537cf0: 180 s window, 7 s cycle confirmed); merge to `ops` pending | 2026-12-07 |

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

Sponsors: OrbitFlare access granted; free week ends about 11 Dec 2026 (user, 2026-12-04). Plans: ChatGPT free (Luna), OpenCode free (DeepSeek). CoinGecko Analyst key received (user, 2026-12-04); all keys go in WSL `~/.config/tenmon/.env` (DECISIONS). If a worker hits its quota, Claude takes the card over (DECISIONS). Helius Developer plan requested, pending; the free key works meanwhile. CoinGecko Analyst key: form closes 12 Dec 23:59 UTC.

T-01 review (Claude, 2026-12-04). Rerun in a fresh WSL clone: `pnpm install --frozen-lockfile` passed ("Lockfile passes supply-chain policies"), `pnpm typecheck` exit 0, `pnpm test` 2 files / 2 tests passed. Versions: pnpm 12.26.0, TypeScript 5.9.3, vitest 5.1.2, `@solana/web3.js` 1.99.0. Accepted deviations: TypeScript 5.9 instead of 7 (web3.js peer range), `@types/node` in `@tenmon/data`, and `allowBuilds` false for the optional native `bufferutil`/`utf-8-validate` (no install scripts run). `pnpm audit`: 4 moderate, 0 high.

V-02 review (Claude, 2026-12-04):
- Spot-checked against the docs and confirmed: roots and headers, routes, 20 pools per page with pages beyond 10 on Analyst, 100 addresses on Analyst, Demo 100/min, Analyst 500/min with 500k credits. The DEX id `pumpswap` was confirmed live in the public GeckoTerminal Solana DEX list.
- Missed by the note: Demo's 10k credits per month, and the license's "Data provided by Coingecko" wording (fixed in DECISIONS).
- Luna still used `rtk` in its report excerpts, because Codex loads the user's personal `~/.codex/AGENTS.md`. Known issue, low impact for doc cards.
