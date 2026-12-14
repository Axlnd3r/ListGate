> Historical design notes from TenMon (2–8 Dec 2026). Current behaviour is described in README.md.

# Decision log

Newest last. Each entry: what was decided, why, and what it replaced. Claude keeps this file current.

## 2026-12-02 (in the Skern folder)

- **Starting point.** The user asked for a critical review of Skern (a Base Sepolia prediction game). Verdict: technically strong, but no 10-second pitch, no clear user problem, no proven live round, and scope creep into UI. The user wants a useful project they understand and can demo, judged with Peter Thiel's *Zero to One*.
- **Targets.** A new project for the Solana Perps & Prediction Markets hackathon and the CoinGecko Long Tail hackathon. Skern stays a separate Base entry (deadline 12 Dec), paused until after 8 Dec.
- **Rejected idea: Blink long-tail markets.** Mimetic: 16 Solana prediction-market protocols already exist.
- **Rejected idea: weekend-gap insurance for tokenized stocks.** Prior art exists: Weekend Markets (Stocklana, Sep 2026).
- **Parked: "Celah 2", a pre-launch resolution checker.** Weak fit for CoinGecko data.
- **Chosen: "Celah 1", a manipulation-cost meter.** Deep research (5 parts, `docs/research/`) reshaped it:
  - Pitch it as a **listing gate**, not "one manipulation-cost number".
  - Show a **range over 3 scenarios** (A atomic bundle, B leader window, C open arbitrage). The headline is the cheapest scenario, over both directions.
  - Show **capital** and **net cost** separately. Solend's attacker reportedly lost about 600 USDC net.
  - **Credit the EVM prior art** (Euler, Chaos Labs, Uniswap Labs). All of it is offline now.
- **Claims dropped (no source found):** "$25M drained from perp vaults"; "PerpCore"; "Perks requires ≥ $5k liquidity"; "Percolator reads one pinned Raydium pool". Toly's code does not do that. The dcccrypto fork uses a keeper, see 2026-12-03.
- **Corrections:**
  - Drift (1 Apr 2026, $285M) was mainly an admin-key takeover. It is used only as a sanity check.
  - Saber is a StableSwap AMM, so the Solend backtest needs StableSwap math.
- **Roles.** Claude is the brain and advisor. Another AI is the worker and is responsible for the code. The user: "Tidak usah diberi batasan pasti bisa, I want it I got it."

## 2026-12-03

- **Celah 1 locked** by the user ("gas celah 1").
- **Check 1, percolator.trade** (code read from `dcccrypto/percolator-launch` and `dcccrypto/percolator-oracle-keeper`):
  - Markets are on devnet. Mainnet trading is gated on an audit.
  - The price comes from an off-chain keeper. It reads mainnet PumpSwap, Meteora DLMM and Raydium CLMM spot every ~7 s, takes a 90 s median, applies a circuit breaker, and pushes with `PushAuthMark`. The keeper is the oracle authority.
  - The only gate is `MIN_POOL_LIQUIDITY_USD` = $1,000 of quote depth, and only on PumpSwap. DLMM is not floored. The app once offered a BOME pool with $1.64 of depth.
  - Their own code comment admits that sustained holds bypass the per-step bound.
  - Effect on our design: a new `KEEPER_MEDIAN` profile. The floor is our integration point.
- **Check 2, live long-tail markets with real money:**
  - Perk is inactive (last mainnet tx 25 Apr 2026).
  - No live real-money long-tail perps were found.
  - Kamino has real-money memecoin collateral: the Altcoins Market holds BONK, PENGU, POPCAT and WIF, with about $143k USDC borrowable. There are also isolated Fartcoin, Bonk and PUMP markets and many curated markets.
  - Demo plan: real mainnet pools behind percolator's devnet markets, Kamino as the real-money example, and our own pm-AMM devnet markets.
- **Check 3, one project in both hackathons:** neither live page forbids it. Solana allows one submission per team. CoinGecko allows one project per track, built from 1 Dec.
- **Distribution and durability plan** (the two weak rows of the Zero to One scorecard):
  - Distribution:
    - a drop-in replacement for percolator's floor;
    - an open verdict schema, SDK, API and embeddable badge;
    - Kamino curators as the second segment;
    - build in public;
    - CoinGecko as a natural partner.
  - Durability:
    - a time-stamped on-chain verdict track record;
    - measured arbitrage close time per pool (no public Solana measurement exists);
    - a cross-venue oracle-profile registry;
    - the open standard with us as its main publisher.
- **Sponsor map** (live pages read 2026-12-03):
  - Solana main track ($50k). It names risk dashboards, price feeds, risk engines, and resolution and oracles.
  - pm-AMM bounty ($1k investment).
  - Helius and OrbitFlare free RPC.
  - CoinGecko **Trading & Financial Markets** track. It names risk dashboards; its lens: "are the numbers right, and is the risk handled?".
  - Fix: CoinGecko must be **core**. Pool discovery alone is too thin, so OHLCV, trades, holders, megafilter, WebSocket and derivatives are added (BLUEPRINT §10).
- **pm-AMM: join**, as the prediction-market module:
  - It is live on devnet, has an SDK, and runs a market cycle in about 5 minutes.
  - Its resolution is manual, and it explicitly asks for oracle adapters.
  - Risk: bounty judging weights traction.
- **Worker:** Gemini 4 Neon (Google), used in Google Antigravity. Instructions live in `AGENTS.md` (`GEMINI.md` imports it).
- **Project moved** out of the Skern repo into its own folder: `C:\Users\User\Documents\ListGate` (working name).
- **Team structure** (user, later the same day). This supersedes "Worker: Gemini 4 Neon in Antigravity".
  - Claude = brain and orchestrator, and the final review gate.
  - **Gemini 4 Neon** = manager and right hand: brainstorms with Claude, writes the task cards, dispatches them, does the first-pass check, owns the CHAIN lane.
  - Workers: **Gemini 4 Hydrogen** (code lanes) and **GPT-6 Luna** (narrow tasks).
  - Harness: OpenBot (assumed CopilotKit OpenBot; not yet confirmed).
  - The bus is a GitHub repo with a protected `main`; bots push only `w/<owner>/T-xx` branches; the user relays short messages between Claude and Neon.
  - Full detail: `docs/TEAM.md`. Lane split chosen from each vendor's positioning: Neon for complex engineering, Hydrogen for fast everyday coding, Luna for narrow high-volume work.
- **Open:** Neon's critique (`docs/discussions/01`), approval of BLUEPRINT §0 (D1–D7), then the implementation plan (`docs/PLAN.md` plus task cards).

## 2026-12-04

- **Name: TenMon** (user). D1 is decided. "ListGate" was the working name; the local folder and the history keep it.
- **Team change** (user): Gemini 4 Neon is not available. The manager is now the **OpenBot orchestrator**. The workers are **DeepSeek V4.1 Flash**, **Gemini Hydrogen** and **GPT-6 Luna**. This supersedes the 2026-12-03 team structure. Claude stays the brain and the final review gate.
- **Lanes** (Claude, from vendor claims; detail in `docs/TEAM.md` §2):
  - DeepSeek V4.1 Flash: CORE math and the board program. DeepSeek reports strong coding and reasoning results for it (self-reported, not independently verified).
  - Hydrogen: scaffold, RPC readers, the pm-AMM resolver, web logic, and the independent reference.
  - Luna: CoinGecko client from the docs, fixtures, verify notes, copy, badge, README and submission text.
  - The orchestrator writes no product code, so its manager check stays independent.
  - After each worker's first two tasks, the orchestrator reports how the cards went and lanes move if the evidence says so.
- **Independent math reference** (`tools/reference/`, Hydrogen, Python stdlib `decimal` allowed). It is written from BLUEPRINT §5 only, without reading `packages/core`, and a parity test compares it with `packages/core` and Claude's hand vectors. Why: without Neon there is no strong engineer between the workers and Claude, and two vendors rarely make the same math mistake.
- **Branch flow** (Claude; the 2026-12-03 design left out where cards and STATUS live while `main` is protected):
  - `ops` holds every doc; everyone reads and writes docs there.
  - `w/<worker>/T-xx` holds one task's code, branched from `main`.
  - The orchestrator opens a PR to `main` after a manager-check PASS; the user merges after Claude's APPROVE.
  - Claude pushes its docs to `ops` only with the user's standing yes.
- **Verify cards before approval** (Claude): V-01 PumpSwap fee rule and layout, V-02 CoinGecko endpoints and tiers, V-03 pm-AMM devnet SDK, V-04 Anchor toolchain in OpenBot. They are fact-finding notes in `docs/research/verify/`, not product code, so they may run while the BLUEPRINT is a draft. Why: we are about a day behind M0, and these are the facts most likely to be wrong.
- **Discussion 01** is re-addressed to the orchestrator, with two new questions (repo flow; board program fallback if Anchor cannot run in OpenBot).
- **Repo: `github.com/Axlnd3r/TenMon`** (user). It is public, so D5 ("public from day 1") is in effect. Before the first commit, Claude moved the protocol-specific part of the third-party oracle hypothesis out of the research notes, the BLUEPRINT, AGENTS.md and PANDUAN into `private/` (git-ignored). The generic scenario A (an atomic bundle defeats spot-at-read oracles) stays public: it is part of the product's model. Why: publishing a named, untested attack path against a live protocol before a private report would break our own disclosure rule.
- **Line endings:** `.gitattributes` forces LF, because the user works on Windows and the bots on Linux.
- **BLUEPRINT approved** by the user ("Ya saya setuju"), §0 as listed:
  - D1: the name TenMon.
  - D2: M0–M3 for 8 Dec.
  - D3: S = 3.
  - D4: a project devnet key as the pm-AMM resolver, disclosed.
  - D5: public repo, already in effect.
  - D6: Vercel for `apps/web`; resolver and sampler on the user's machine.
  - D7: `decimal.js`, precision 50.

  The orchestrator's critique (`docs/discussions/01`) and the verify cards V-01..V-04 still run. Their outcomes change the BLUEPRINT only through new entries here. Why approve before the critique: we are about a day behind M0, and the §0 choices are policy defaults the critique is unlikely to overturn.
- **`docs/PLAN.md` written** (Claude, superpowers:writing-plans). It has 17 tasks (T-01..T-17) and 5 verify cards (V-01..V-05), with hand vectors computed by Claude. Decisions inside it:
  - **Fee model refines BLUEPRINT §4.** `PoolState.fee` is `{ side: "input" | "quote", lpBps, otherBps }` instead of `feeBps`. The LP part stays in the reserves, which makes the closed-form push cost exact. Why: PumpSwap charges its fees in quote on both buys and sells (to be confirmed by V-01), and a single `feeBps` cannot say that.
  - **The independent reference uses bisection**, not the closed forms. A different method, as well as a different model and language, makes parity meaningful.
  - **The gate checks targets of 5/10/25%.** The overall verdict is the lowest ratio, and the max safe size is the minimum over targets. For pm markets, the target is the distance to the strike.
  - **Money at stake is typed by the user** (`manual`) in M0–M3. The percolator and Kamino stake readers stay in M4.
  - **Published evidence lives on a git branch `data`**, served from raw.githubusercontent.com. This gives content-addressed, public storage with no new paid service.
  - **Lanes:** the board page goes to Luna; V-04 runs just before T-12, in DeepSeek's container; V-05 is new (percolator keeper parameters, Luna).
  - **Gated cards copied verbatim from PLAN are pre-approved by Claude.** This saves one relay round per card; any change needs a fresh approval.
  - **OHLCV chart and realized volatility move from M1 to M4.** They are not on the 8 Dec critical path.
- **Hand-vector check of the BLUEPRINT anchors:**
  - $1,000 at +10% → $48.8088 ✓;
  - $25,000 at +25% → capital $2,950.85 ✓;
  - `L` = $311.5295 (the BLUEPRINT said "≈ $311" ✓).
  - Under the keeper's 90 s median, a $1,000-deep PumpSwap pool with 0.25% quote fees has a cheapest attack of about $4.60 for a 5% move. That puts the max safe perps position at about $30.65 (S = 3).
- **OpenBot facts checked** in the CopilotKit/OpenBot docs (main branch, read 2026-12-04). Detail and sources: `docs/TEAM.md` §6.5. Three corrections to earlier advice:
  1. **Retracted:** "store the GitHub token in the OpenBot vault". The docs say no bot sees the vault, so a vault token cannot give a bot `git push`.
  2. Commands a bot runs on its own computer do not trigger approvals by default. The GitHub rulesets are therefore the real guard against a push to `main`, and bots get no deploy or posting credentials.
  3. No built-in orchestrator role is documented. The orchestrator is a normal bot granted the three workers through `message_bot`, with a paste fallback.
- **New verify card V-00**, a smoke test for each bot, runs before everything else. Why: git access, network egress and per-bot model choice are not documented, and every later card depends on them. DeepSeek is not a named provider, so V-00 also confirms which model each bot really runs.
- **OpenBot dropped; Claude is the manager** (user chose option A). Why: OpenBot's personal edition on Windows documents one AI provider at a time, does not name DeepSeek, calls its local engine a macOS preview, and does not document git access for bots. Each of these could cost a day.
  - The workers now run as official CLIs in WSL on the user's machine, each in its own clone:
    - DeepSeek V4.1 Flash runs in Claude Code pointed at DeepSeek's Anthropic-compatible API (DeepSeek's own guide);
    - Gemini 4 Hydrogen runs in Antigravity CLI `agy`, which replaced Gemini CLI for personal accounts on 2026-06-18;
    - GPT-6 Luna runs in Codex CLI.
  - The user starts each card with `tenmon <worker> <card>`, and workers push only their own branch.
  - The report is now the worker's last commit (`<card>: report`), not an appended card section.
  - PLAN Tasks are the cards; fix lists go to `docs/tasks/<card>.md`.
  - Only Claude pushes to `ops`.
  - Worker instructions live in `docs/workers/`.
  - Discussion 01 is closed: PLAN answers it.
  - This supersedes the 2026-12-04 OpenBot team entries.
- **DeepSeek worker moved to OpenCode CLI** (user: "saya menggunakan deepseek dari opencode", no DeepSeek API key). OpenCode v2.4.4 runs in WSL and signs in with the user's OpenCode account. The model id is set in a git-excluded `~/tenmon/deepseek/opencode.json` once the account is signed in.
  - OpenCode's default policy allows every action. The project config therefore makes shell commands ask, allows read-only git, and denies force pushes and pushes to `main` and `ops`.
  - Claude Code with DeepSeek env vars is no longer used.
- **DeepSeek runs on the user's OpenCode Go subscription** (user: "saya menggunakan akun langganan Go"). The Go docs list DeepSeek V4.1 Flash among Go models with zero data retention and no training, and give the id format `opencode-go/<model-id>`; the Go models endpoint lists `deepseek-v4.1-flash`. Expected config id: `opencode-go/deepseek-v4.1-flash`, confirmed with `opencode models` after sign-in. This replaces the "prepaid balance" cost line in TEAM §7. Not used: the free `opencode/deepseek-v4.1-flash-free` (limited time, daily cap), kept only as a fallback if Go limits are hit and the user agrees. Sources: opencode.ai/docs/go, opencode.ai/go, read 2026-12-04.
- **Freebuff considered for DeepSeek, not used** (user asked, 2026-12-04). It is free and offers DeepSeek V4.1 Flash, but its own pages say:
  - some models collect prompts and project data "for AI training", and that data may be sold;
  - project text can reach ad processors;
  - agents "can read files, run commands, and access environment variables", including outside the project;
  - there is no documented approval step, permission config or push denylist;
  - its Terms bar automation and let it change limits at any time.

  OpenCode Go, already paid, gives the same model with zero retention, no training and our permission rules. Why it matters here: a worker that can read `.env` must not send keys to an ad-funded service, because a leaked key disqualifies the CoinGecko entry. Sources: github.com/CodebuffAI/freebuff README, freebuff.com/privacy-policy, freebuff.com/terms-of-service, read 2026-12-04.
- **V-00 first attempt blocked; worker setup hardened** (Claude, 2026-12-04, from evidence in WSL; detail in STATUS):
  - Workers are started only with `tenmon`. The CLIs had been opened by hand in Claude's Windows folder, which holds `private/`.
  - Codex runs with `-s workspace-write -a on-request -c approvals_reviewer=user -c sandbox_workspace_write.network_access=true` and requires bubblewrap. Why: `.git` is read-only in that sandbox, so git writes must come to the user, not to the auto-review model the user enabled globally.
  - agy comes from Google's install script, not the community snap `antigravity-cli`. Why: the snap's strict confinement hides Node 24 and `~/.gitconfig` from the commands agy runs.
  - These are launcher and setup changes, not product changes.
- **Retracted: "DeepSeek runs on OpenCode Go."** Claude read the user's "akun langganan Go" as OpenCode Go. The user then said OpenCode is the **free** account with no subscription. DeepSeek therefore uses `opencode/deepseek-v4.1-flash-free`: free "for a limited time", with an unpublished daily cap, and zero retention and no training per OpenCode's model page. If it stalls, the user chooses between OpenCode Go ($10/month) and moving the CORE lane. Which product the "Go" subscription belongs to is still to be confirmed with the user. The earlier Go entries above stand only as a record of the mistake.
- **Sponsor RPC status** (user, 2026-12-04): OrbitFlare access granted; Helius Developer plan pending. No design change: code reads the generic `MAINNET_RPC_URL`, so either sponsor, or the public RPC, can fill it.
- **Plans confirmed by the user (2026-12-04):**
  - ChatGPT is the **free** plan, so Luna runs on Codex under free-plan limits.
  - OpenCode is free.
  - OrbitFlare's free week ends about **11 Dec 2026**, which covers the 8 Dec submission but not the 15 Dec CoinGecko deadline; `MAINNET_RPC_URL` then switches to Helius or a public RPC.
  - What "langganan Go" referred to is now moot.
- **CoinGecko attribution text changed to "Data provided by CoinGecko", linked to https://www.coingecko.com/en/api** (Claude, from the V-02 review). The old repo string "Data: CoinGecko" appears nowhere in CoinGecko's guidance. Claude's check found that the API pricing page's license text asks to "prominently display attribution 'Data provided by Coingecko' and include a hyperlink to" `https://www.coingecko.com/en/api`, and that the attribution guide lists "Data provided by Coingecko" among its options. The guide also asks for placement "close to where the data is displayed" and for official logos only. Changed in AGENTS rule 8, BLUEPRINT, PLAN (`COINGECKO_ATTRIBUTION`) and `docs/workers/luna.md`. Sources: brand.coingecko.com/resources/attribution-guide, coingecko.com/en/api/pricing, read 2026-12-04.
- **Secrets live in one file in WSL: `~/.config/tenmon/.env`** (Claude, 2026-12-04, after the user received the CoinGecko Analyst key). It is outside every clone, and every worker's instructions already forbid opening it. It holds `COINGECKO_API_KEY`, `COINGECKO_BASE_URL` (Pro root, since Analyst is a paid plan per V-02), the OrbitFlare URLs, `MAINNET_RPC_URL` (OrbitFlare until about 11 Dec, then Helius) and later `HELIUS_API_KEY`. Live tests load it only in Claude's review runs or the user's own runs, never inside a worker session. Vercel gets its values through its dashboard at deploy time (U-6).
- **T-04 fixtures come from GeckoTerminal's public API** (Claude). Workers have no key, and GeckoTerminal serves the same on-chain data without one. Shape parity with CoinGecko's `/onchain` routes stays UNVERIFIED until Claude runs the live smoke test with the key. Fixture sources and times go in `fixtures/coingecko/SOURCES.md`.
- **Claude may take over a card when a worker runs out of quota** (user: "Nanti semisal limitnya tidak cukup tolong lanjutkan kamu ya"). Rules:
  - Claude takes over only when the worker shows a quota or limit message, and tells the user which card it takes.
  - It works in its own clone (`~/tenmon/claude`, branch `w/claude/<card>`) with the same card, TDD, verification command and report commit.
  - It goes through the same PR flow: the user merges.
  - For CORE math, the independent checks stay: Hydrogen's reference, the parity test and Claude's earlier hand vectors. Another worker reads the diff when it has quota.
  - This amends "Claude writes no product code unless the user asks": the user has asked, for this case.
- **V-01 approved; T-05 interface extended** (Claude, 2026-12-04). DeepSeek's PumpSwap note was re-checked live by Claude at slot 477317664, and every decoded value matched:
  - discriminators, pool and FeeConfig offsets, and `virtual_quote_reserves = −946809` netting `creator_fees`;
  - FeeConfig: flat `(25, 5, 0)`, 25 tiers starting `(2, 93, 30)`, exotic `(20, 5, 5)`;
  - GlobalConfig `(20, 5, 5)`, buyback 5000;
  - market cap 181.5356 SOL;
  - the ceil arithmetic of the fee events.

  Decisions taken from it:
  - the quote reserve is `quoteVault + virtual_quote_reserves` (signed);
  - the fee comes from the Pump Fees `FeeConfig` at runtime, not from constants;
  - `PumpSwapAccounts` gains both mints, `GlobalConfig` and `FeeConfig`, all read in the same `getMultipleAccounts` as the pool and vaults (one slot);
  - Token-2022 mints make the fee `unverified`;
  - the on-chain per-fee ceil rounding (≤ 1 raw unit per fee) is not modelled and is stated in the methodology. That is far below the precision of any verdict.

  Why: without these, T-05 could not honestly label reserves or fees `exact`.

## 2026-12-07

- **Scope cut for the Solana deadline (user: "A1, B1").** At 7 Dec 00:45 UTC only T-01 was merged and T-02 was waiting for review; 13 cards had not started, with about 35 hours left to the planned submission (8 Dec 12:00 UTC). The 8 Dec scope is now:
  - **Kept (core demo):** T-02 math, PumpSwap reader (T-05), profiles `SPOT_AT_READ` and `KEEPER_MEDIAN` with scenarios (T-06, reduced), reward, verdict and hash (T-07), `/api/gate` (T-09), one token report page (T-10), README and submission text (T-17), deploy (U-6), video (U-7).
  - **Replaced:** the Anchor board program (T-12, T-13) becomes a devnet **SPL Memo** transaction that carries the verdict hash. Still checkable on-chain, a few hours instead of more than a day, and no Anchor toolchain (V-04 dropped for 8 Dec).
  - **Stretch, only if the core is live by 8 Dec 00:00 UTC:** pm-AMM gated market (T-14, needs V-03).
  - **Moved to the CoinGecko phase (15 Dec):** T-03 and T-08 (independent reference and parity; the T-02 hand vectors stay as the check), T-04 depth beyond what the page needs, T-12, T-13, T-15, T-16, T-11 (folded into T-10 and T-17).
  - **Go/no-go:** if `/api/gate` and the report page are not live by **8 Dec 00:00 UTC**, the Solana entry is dropped and work moves to the CoinGecko track.
  - Weakness, stated plainly: without pm-AMM, the link to prediction markets is in the story ("check before you list a market"), not in the demo.
- **Claude writes the critical-path code** (user, B1). This lifts the "no product code" rule for the cards above until 8 Dec. Workers take side cards in parallel (Luna: README and submission text; Hydrogen: V-03). Claude's code still goes through a `w/claude/<card>` branch and a PR that the user merges; CI must be green.
- **Mainnet RPC moves to Helius** (user got Helius access, 2026-12-07). Why: it does not end on 11 Dec like the OrbitFlare free week, and its key-in-URL form works from Vercel. OrbitFlare stays as `ORBITFLARE_RPC_URL`, a fallback. Both are credited as sponsors.
- **UI rebuilt as an infra product** (user, after seeing the first page: "kenapa bentuknya malah seperti documentation"). Claude retracts "rapi dan jelas" for the T-10 page: it followed the PLAN's "plain UI" spec and read like an audit report. The home page is now a live manipulation board (CoinGecko megafilter, re-checked on-chain) and the pool page an interactive explorer (oracle switch, size slider, cost-vs-prize chart); details sit behind "show the math".
- **Board candidates come from the megafilter, not the top-volume list.** Most top-volume PumpSwap pools on 7 Dec held ~$0 on-chain (wash-traded). Two pools CoinGecko listed at $100–200k had 1–2 lamports in the SOL vault; Claude checked the reader against the raw vaults and it was right. Pools under $1,000 of on-chain quote depth are left off the board.
- **pm-AMM bounty skipped for 8 Dec** (user: "lewati pm-AMM"). Why: the bounty requires pm-AMM as the core of the product and weights real on-chain traction; TenMon uses it as a side feature and writes only to devnet. It stays on the roadmap.
- **Design follows codex.io (live site)** (user references: a Pinterest "3D sphere carousel", the refero Codex style page, and screenshots of codex.io sections). Claude first followed the refero text (cube style) and the user said it was still far off; Claude then studied the live site's motion (blur-fade reveals, glare sweep, bracket ticker, auto-advancing accordion, halftone globe canvas) and rebuilt the home page on it, keeping TenMon's content: newest-coin sphere, live prices, a prediction-market style verdict card, and "See the gate in action" backed by real API calls.
- **Accent is red #FF453A** (user: "ubah warnanya dari lime green menjadi merah"). Candles use green up / red down.
- **Live price chart per coin** (user request): CoinGecko pool OHLCV (15 s to 1 h, checked live with the Analyst key) plus the on-chain spot price every 5 s; dashed bands show the cost of ±5/10% pushes under the selected oracle. Display only (JS floats); the verdict math stays in Decimal.
- **Every cost is shown with its low case** (user asked whether the numbers are certain). Headline = bots correct the price within seconds; low case = nobody corrects it (equals the cost against a spot oracle). Claude retracted presenting a single number as certain.
- **Bug fixed: pools with SOL as the base.** Prices and chart bands were shown for SOL instead of the coin; now the coin side is detected and bands are mapped exactly (pool −m → coin 1/(1−m) − 1).
- **Deployed to Vercel** (user: "lanjut deploy ke Vercel"): project `tenmon` (team axlnd3rs-projects), root `apps/web`, Node 24, Git integration to `Axlnd3r/TenMon` (pushes to `main` redeploy). Env vars uploaded as sensitive from WSL without printing. Production: https://tenmon-pink.vercel.app. Go/no-go met on 7 Dec 06:20 UTC.
- **The ChatGPT lane now runs GPT-6.2-Astra** (user: enterprise account with Sol and Astra models; "gunakan model astra langsung"). Codex in WSL was re-logged into that account; the launcher `~/.local/bin/tenmon` (backup `tenmon.bak-202612071343`) now runs `codex -m gpt-6.2-astra` and accepts `tenmon astra <CARD>` as an alias of the `luna` clone. The exact model id came from the account's model catalog (`gpt-6.2-astra`: "most capable model for complex coding and professional work"), and a one-line `codex exec` ping answered. Note: `/usr/local/bin/codex` is the old 0.149.1 and does not list Astra; workers must start through `tenmon`, which uses `~/.local/npm-global/bin/codex` 0.174.0. Astra can take larger cards than Luna did, but every card is still reviewed by Claude before a PR.
- **TenMon Markets on PREDICT pm-AMM, devnet** (user: "A, dan buat semaksimal mungkin"). This reverses "pm-AMM skipped for 8 Dec". Why: the gate becomes a product action, not only advice, and it uses pm-AMM as the core of the markets. Hard cutoff was 8 Dec 06:00 UTC; it worked end to end on 7 Dec ~08:00 UTC (Claude built it; Astra's V-06 spike is a parallel check).
  - **Sizing:** deposit = the cost to fake the resolution under TenMon's resolver profile ÷ S (3), capped at 250 tUSD; under 5 tUSD TenMon refuses (HTTP 422). A refused or failed attempt costs no rent and does not count against the rate limit.
  - **Resolver:** median of the coin's USD price at 30 times, 15 s apart, before the end; each sample is the close of the last *completed* CoinGecko 15-second candle; YES iff median > strike; resolution opens 45 s after the end. `resolverMedian()` is now 30 × 15 s (16 to win, 225 s hold); the PLAN's 20 s vectors stay as a test of `medianProfile`. Why 15 s: it matches CoinGecko's finest candles, so every sample is a real observed price.
  - **Collateral: TenMon's own devnet tUSD** (mint `6F41BwZgTNcxXSdr6i2mGsW2gWqtnhBN7zVahNxjvoUF`, authority = the devnet publisher). PREDICT's mUSDC faucet hit a global daily cap; pm-AMM accepts any SPL collateral.
  - **Registry = devnet memos** from the publisher (`tenmon:market:v1`, `tenmon:resolve:v1` with the samples' sha256). No database.
  - **Trading:** a burner keypair in the browser's localStorage; the server builds swap and claim transactions and relays only pm-AMM, SPL Token, ATA and compute-budget instructions with a valid fee-payer signature.
  - **Guards for a public demo:** faucet 100 tUSD (+0.01 SOL if the burner has < 0.005), one drip per 10 min per wallet and per IP, 30 per hour, stops below 0.2 SOL in the publisher; market creation needs ≥ 0.08 SOL, one per minute overall and one per 5 min per IP. The limits are in memory per server instance (weak on Vercel); acceptable for devnet test dollars.
  - **Trust, stated plainly:** pm-AMM has no oracle; the market authority (TenMon's publisher) resolves it from CoinGecko candles. Auditable through the evidence memo, not trustless. Said in the README, the page and the submission.
  - **Bugs found on devnet, for the V-06 review:** pm-AMM reserves are I80F48 like `l_zero` (decode before pricing); a swap needs the protocol DAO's collateral ATA, which does not exist for a new mint (error 3012); a swap uses more than 345k CU (limit set to 1.4M); `create_market` needs ≥ 300 s (360 s used); the market name is a byte array.
  - **Verified run:** market `Ev2XMefe…` (LAURA, +5%, 10 min): fake cost $77.77 → 25 tUSD; burner bought YES 10 / NO 5; median 0.000017962259 < strike 0.00001926 → NO (tx 23TE1pJm…); claim returned 11.992925 tUSD for 11.992925 NO (tx 4gRjDYu7…). The same flow through the browser UI on market `4XvG3yfg…`: YES 50% → 61% after 10 tUSD; vault 25 → 34.80.
- **Correction: the main track pays 6 places, not "top 8"** (live page read 7 Dec: $9,900, $9,000, $8,500, $8,000, $7,500, $7,100; one question, "could this be a real product that people will actually use?"). The only cash bounty is PREDICT's "Best use of the pm-AMM" ($1,000 investment plus Spark support), whose criteria are, in order: **traction (biggest weight: "real, on-chain results", users, trades, volume, fees)**, why pm-AMM versus order book / LMSR / constant product / parimutuel, narrative, depth of integration, product today, standalone potential. The kit (predict-pm-amm.dev/hackathon.md) asks for a devnet URL with burner wallets so the jury can trade in one tap.
- **Traction is counted from the chain and never manufactured.** TenMon counts confirmed pm-AMM swaps on its markets (buys and sells; not faucets, deposits, claims or keeper actions), with size and side from token-balance changes and fees as 2× the DAO's share. The team's test wallets are listed in `lib/markets-stats.ts` and excluded from the totals (shown separately). **No bot, script or team wallet may trade to raise the numbers**; that would be a fabricated result. Traction must come from people the user invites (the user decides any post or message).
- **Collateral stays tUSD for the submission.** The official mUSDC faucet answered "daily cap, try again in 10 h" on 7 Dec 08:30 UTC; it is global, so judges' burners cannot depend on it. The kit says to pass mUSDC, but neither the brief nor the kit says other collateral is excluded. Suggested to the user: ask the PREDICT team on Telegram whether tUSD markets count (an outward message, so the user decides). The mUSDC mint is in the code for a later switch.
- **Keeper** (`lib/keeper.ts`): after page views (at most every 2 min per server) and from `POST /api/keeper` (bearer `KEEPER_SECRET`, optional scheduler). It resolves markets 45 s after their end (two per run) and keeps 3 markets open on the newest board coins: strike alternately +10% and −10%, 2 hours, deposit from the gate, and a **published refusal memo** (`tenmon:refuse:v1`) when the gate finds no safe size. It stops opening below 0.15 SOL in the publisher. Budget: about 0.026 SOL of rent per market (not reclaimable), so about 36 markets/day at most; the user tops up devnet SOL when needed. v1 skips pools whose base is SOL.
- **Sell** (`yesToUsdc`/`noToUsdc`) added with a bisection estimate on the pm-AMM curve (the SDK only estimates buys); verified on devnet: 18.943265 YES sold for 9.603934 tUSD against a quote of 9.603955.
- **Astra discussed the design first** (user: "Diskusikan dengan Astra"): Claude ran Astra once in a read-only `codex exec` (no file access beyond reading, no commits) and saved the answer in `docs/discussions/T-18-astra.md`. The implementation card T-18 goes through the normal flow (`tenmon astra T-18`, started by the user). Astra's "three days" estimate was cut to a 4-hour box with a priority list.
- **UI style for Markets:** Rarible's structure and density (hairlines, flat surfaces, mono numbers, one highlighter), but the single accent stays TenMon red (#FF453A) for site consistency; YES/NO get equal weight (labels and a check), not red/green.
- **T-18 review, round 1** (Claude, 7 Dec 09:30 UTC). Astra's first run met every acceptance item, and the live test with real keys passed: one tap from an empty burner (Funding → Signing → Confirming → "−1 tUSD / +1.951666 YES", quote 1.951694); Sell with Max (+0.96039 tUSD, quote 0.960392); 390 px without horizontal scroll; CSS scoped to the Markets pages. Fixes asked for: the tradeable question must come before the traction strip (with 0 outside trades, a zero strip on top reads as "nobody uses it"), image fallback, and the tile action "Open a market".
- **Markets on SOL-base pools** (most of the newest PumpSwap coins on 7 Dec had SOL as the pool's base, so the keeper could not open markets on them). The coin price is baseReserve / quoteReserve × SOL USD, and a coin move ×k is priced as a pool-base move ×1/k (exact). CoinGecko's pool candles already quote the coin (CoinGecko lists the coin as base), so the resolver is unchanged.

## 2026-12-08

- **The gate re-checks open markets; the keeper waits for 60-minute-old pools** (user: "Kerjakan A + B", after Claude found the Btqshld case in the T-19 review). The keeper had opened markets about 50 s after their pools were created (Btqshld, a copy-ticker AINEX); both pools were drained within 90 minutes (AINEX reserve $0.0000003 on CoinGecko, 02:50 UTC), so faking those resolutions cost under a cent against a 250 tUSD payout. Rules now:
  - The gate is re-run at the pool's liquidity now (resolver profile, same SOL-base mapping), at most once a minute per market. It fails when the cost to fake < S × the market vault (the same rule as at creation; a vault that grows from trading can also trip it).
  - A failed re-check is published as `tenmon:flag:v1` (memo, sticky). TenMon then builds no new buys for that market; sells and claims stay open; the market still resolves by its rule. A failed read alone never blocks a trade.
  - Flagged markets do not count toward the keeper's 3 open markets. New markets only on pools at least 60 minutes old (`KEEPER_MIN_POOL_AGE_SECS`). Age is a filter, not a guarantee; the re-check is the safety.
  - Stated plainly on the page: pm-AMM is permissionless, so TenMon can stop its own buy button, not direct trades on the program.
- **The gate prices quiet pools as if nobody corrects a fake** (user: "Kerjakan C + D + F"). The headline cost assumes other traders push a faked price back within seconds; a new coin trades on one pool, so there is no second market to arbitrage against. TenMon uses the headline only when the pool had ≥ 60 trades in its last 15 minutes (CoinGecko `transactions.m15`, about one per 15-second resolver sample; an assumed threshold). Otherwise the pool is "quiet" and the cost is the one-push-held case (the cost against a spot read). Sample of 30 board pools older than an hour (03:00 UTC): 22 active, 8 quiet. Memos carry `basis=` and `trades15m=`.
- **Correction (Claude): the re-check from earlier today was wrong.** It measured today's distance to the strike, which falls to zero whenever the price drifts near the strike in any yes/no market; it flagged a healthy market (Squirrel) 30 s after it opened. The re-check now re-prices the move priced at open (e.g. 10%) from today's price toward the strike, so it catches drained or quiet pools, not price drift. Flags are `tenmon:flag:v2`; v1 flags are ignored. Stated plainly on the page: near the target any yes/no market is cheap to tip; the defence there is the resolver's 30-sample median (16 needed, about 4 minutes), not the gate. So "faking costs ≥ 3× the payout" holds at the move priced at open, not for the whole life of the market.
- **One pool per ticker for the keeper** (copy tickers: a drained copy "AINEX" sat next to a $74k one). The keeper picks only the deepest pool of each symbol and never a symbol that already has an open market; pages show the exact pool.
- **"Traders" are distinct wallets**, and a burner is free to create, so one person can appear as several. Said in "What is counted".
- **Buys stop only when faking would pay (FAIL); WARN is a warning** (Claude, after PILLY at 03:23 UTC). Markets open with their deposit right at cost ÷ 3, so a 10% dip in liquidity gave WARN (cost $214 vs 80 tUSD, still 2.7×) and stopped buys on a market where faking still loses money. Only FAIL (cost below the payout) is flagged; flag memos with `verdict=WARN` are ignored. The page shows "thin margin" for WARN.


## 2026-12-10

- **Solana entry submitted; focus moves to the CoinGecko Long Tail track** (user). Deadline 15 Dec 23:59:59 UTC (listing API), winners 22 Dec. Criteria in order: usefulness, CoinGecko data at work, execution from the README, Solana integration, design and 3-minute demo; lens "are the numbers right, and is the risk handled?". An existing project needs "a new, clearly separate feature built from 1 Dec", described in the README.
- **One project, one track** (rule text on all five Long Tail tracks). The user wanted both Trading and AI Agents; Claude recommended one entry: GoldenRules-style token checks for agents are crowded (RugCheck, GoPlus, Solana Tracker, several MCP servers) and appear in the AI Agents track's own example ideas, while TenMon's cost-to-fake vs position size has no Solana equivalent found. User: "maksimalkan potensi TenMon dulu". A second project (GoldenRules for Solana xStocks, AI Agents track) stays an option only if time is left, in its own repo, after asking the sponsor.
- **Rebrand for the CoinGecko entry: ListGate, repo `Axlnd3r/ListGate`** (user). Rules:
  - `Axlnd3r/TenMon` and https://tenmon-pink.vercel.app are frozen as submitted to Solana (bug fixes only), so the Solana judges see what was submitted.
  - ListGate carries the full git history (the commits are the proof it was built from 2 Dec) and its README says plainly that it started as TenMon and links the Solana entry. Nothing hides the link.
  - Only user-facing names change. On-chain memo prefixes (`tenmon:*:v1/v2`), package names (`@tenmon/*`) and WSL paths stay, because published memos cannot change.
  - Same devnet publisher (user), so markets and traction carry over. Only one deployment may run the keeper's auto-open: ListGate starts with `KEEPER_AUTO_OPEN=0` until the user switches it.
  - Logo unchanged (user).
- **Sprint plan approved; Claude writes the code; Vercel by dashboard import** (user: "Setuju, kamu langsung yang kerjakan, Vercel pakai cara A"). Claude works in the WSL clone `~/tenmon/review` (origin now ListGate), on `w/claude/<card>` branches, and the user merges the PRs. Claude found the clone committing with a non-noreply email; that commit was amended before any push, the clone now uses the repo's noreply identity, and every commit on both public repos was checked: noreply only.
- **L-2 real-token check: rules and thresholds** (Claude, user approved the design: "Lanjut buat yang terbaik"). Identity: LISTED (CoinGecko coin id for this mint), TICKER_TAKEN = STOP (unlisted, and a listed token owns the same ticker after folding look-alike letters; a name-only match never makes TICKER_TAKEN), LOOKALIKE = CAUTION (a token with ≥ 10× this token's liquidity and ≥ $10k uses the ticker or name; no claim when our own liquidity is unknown), UNLISTED. Risk rows warn at top-10 ≥ 50%, < 100 holders, creator ≥ 10%, oldest pool < 24 h; a honeypot flag is STOP. Mint/freeze authority and holder concentration are info, not warnings, for tokenized stocks, RWAs and stablecoins (CoinGecko categories). The GeckoTerminal score is shown but never used. All thresholds are policy, not measurements. Missing data is "unknown", never a pass; the wording never says "safe". Live finding (10 Dec): the top-volume PumpSwap "STRN" pool held $0.18 against $47M of 24 h volume while another STRN held $320k, and its creator held 78.55%.

## 2026-12-11

- **The Long Tail sprint replaces the multi-worker process** (user). `docs/LONGTAIL_SPRINT.md` is the plan for 11–15 Dec: one agent (Claude) writes the code on `longtail/M<n>` branches; the user merges to `main`. The old process docs (TEAM, STATUS, PLAN, PANDUAN, workers, tasks, discussions) moved to `docs/archive/`. `ops` is no longer used for docs.
- **L-2 real-token check merged** (PR #2, `b33ad04`). It is the first feature built for Long Tail and stays in the README's "Built during the hackathon". **L-3 (agent API + MCP tool) is dropped:** the sprint puts AI agents out of scope, and the re-run work (M1) answers the judges' "are the numbers right?" lens better.
- **Visual identity, so ListGate does not look like the frozen TenMon site** (user): an identity pass of at most half a day **after M2** (new accent colour, a trader-first home page, header links to the new pages), and a **new logo**, shown to the user for approval before it ships. This supersedes "Logo unchanged" (2026-12-10).
- **RPC fallback: footer text corrected, no fallback built** (sprint M0 task 6, option b). The code reads mainnet through one `MAINNET_RPC_URL`; the OrbitFlare free week ended about 11 Dec, so a fallback to it would not have held.
- **Node:** `engines.node >= 24`. The web tests failed to load on Node 22 because `@pm-amm/sdk`'s ESM build imports named exports from CommonJS `@anchor-lang/core`; vitest now inlines that SDK, and the tests pass on 22.24.0 and 24.19.0.
- **The resolver refuses thin data (option A)** (user: "boleh saya ikuti saranmu yang A"). Found in the M2 review: the Bichon market (ended 8 Dec 10:55 UTC, resolved 11 Dec 02:48 UTC) took all 30 samples from one CoinGecko candle that closed 86 minutes before the end, at an outlier print, and resolved YES; the re-run matched, so arithmetic checks alone did not catch it. Rule from 11 Dec (core `isThin`, policy not measurement): thin when fewer distinct candles than the median needs (16) AND either at most 3 candles, or a sample reused a candle that closed 5+ minutes before it. Then ListGate picks no winner and publishes `tenmon:noresolve:v1` (candle counts, median, samples hash; evidence with the candles, so the refusal is re-runnable). pm-AMM's plain market has no void outcome (`resolveMarket` takes YES or NO only), so a refused market stays unresolved and its tUSD (no value) stays locked; this was told to the user. Options rejected: B (resolve and only note it) still lets one print pick the winner; C (only warn in verify) leaves the flaw in place. Running the keeper on a schedule (`KEEPER_SECRET` + the GitHub workflow) makes late resolutions, and so missing candles, less likely.

## 2026-12-14

- **A missing key degrades per feature, never crashes** (sprint M4 task 3). An empty `COINGECKO_API_KEY` makes every CoinGecko call fail with "key not set", and pages show that instead of numbers. A Demo key works through `COINGECKO_BASE_URL=https://api.coingecko.com/api/v3` (the client then sends `x-cg-demo-api-key`). Per CoinGecko's plan docs, Demo covers the pool, token, search and minute/hour OHLCV endpoints, but not megafilter (the board, the keeper, new measurement runs) or 15-second candles (resolution). The README table "Which key runs what" says so, and states that only the Analyst key was run. An empty `MAINNET_RPC_URL` uses Solana's public RPC, labelled rate-limited; an empty `DEVNET_RPC_URL` uses the public devnet RPC for reads. Without `PUBLISHER_SECRET_KEY`, markets are read through a read-only wallet, and any signature still refuses. This is not the failover rejected on 11 Dec: a set endpoint that fails still fails.
- **Dates: TenMon is "4–8 Dec"** (first commit 4 Dec 09:34 WIB in `Axlnd3r/TenMon`). `/judges` and the submission draft said 3–8 Dec; both now match the README.
- **Found, not changed (user to decide):** production has 0 open markets since 11 Dec. The GitHub keeper cron (`*/10`) ran only 4 times between 11 and 13 Dec, because GitHub throttles scheduled runs. Likely main cause, not confirmed: production was set up on 11 Dec with `KEEPER_AUTO_OPEN=0` (it resolves and re-checks, but never opens).
- **UI identity pass: "midnight command center", blue only** (user, 14 Dec: the refero style page, blue instead of the reference's coral, a layout unlike TenMon, "jangan tampak AI slop"). We copy the reference's system (tokens, Inter + Geist Mono, key-edge cards, a glass nav, neutral light buttons, one atmospheric hero), not its brand: no name, logo or copy from it.
  - **Accent:** blue `#63a1ff` everywhere. FAIL is a solid blue badge, WARN an outlined blue badge, PASS gray. Candles are blue (up) and gray (down).
  - **Home:** a command window (search the board and the newest pools, or paste an address) replaces TenMon's globe, ticker, sphere and accordion. The hero light is a gate (two beams and a lintel).
  - **Motion:** only for interaction. The blur-in reveals, glare sweep, marquee and auto-advancing accordion are removed.
  - **Logo:** a keycap holding a straight gate with two list rows (not the curved torii).
  - **Second pass, same day** (user: the structure still looked like TenMon). Claude retracts "a layout unlike TenMon" for the first pass: it kept TenMon's headline, copy and section order (centered hero, two cards, three cards, tabbed API panel, board, who, CTA) and only changed colours. The home page now has:
    - its own headline ("Before you list a coin, price the attack.");
    - a left-aligned hero, with the gate of light on the right framing three live numbers;
    - a two-pane app window (list and the selected coin's numbers);
    - numbered chapters: 01 three steps with live numbers, 02 proof (proof pages next to a real `pnpm verify` run, shortened and labelled), 03 board, 04 API.
    - The "who" grid, the bracket CTA and the live-prices card are gone.
  - **Fix found on the way:** `backdrop-filter` must come after `-webkit-backdrop-filter`, or the CSS minifier keeps only the prefixed one, which Chrome ignores.

### ListGate UI review (14 Dec 2026)

The [Refero Raycast reference](https://styles.refero.design/style/3b6a17f0-3bdf-418c-a95e-0b89e5a8b2f8) informed the glass navigation, inset edges, Inter and Geist Mono. ListGate uses blue as its only interface accent. The layered gate mark and the matching SVG illustration distinguish it from [TenMon](https://tenmon-pink.vercel.app/). The mark is a proposal for owner review before deployment.

The home page opens with a two-column introduction and a keyboard-searchable list. The board and newest pools share a search field. Published records stay separate, with their date and signature, and remain accessible when the live feed is unavailable. The four signatures are the records documented in the README for 11 Dec. All four passed a fresh `pnpm verify` run on 14 Dec. The AU79 settlement preview also discloses the limited candle coverage.

Local production screenshots from 14 Dec 2026 show the published records view without a CoinGecko key. See [desktop](img/listgate-desktop.png), [mobile](img/listgate-mobile.png) and the [judges' tour](img/listgate-tour.png).
