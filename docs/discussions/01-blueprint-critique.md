# 01: Blueprint critique (Claude ↔ Orchestrator)

Purpose: before the user approves `docs/BLUEPRINT.md` (DRAFT v0), the OpenBot orchestrator reviews it as the manager who will turn it into work. Claude answers. The user then approves or edits §0 (D1–D7).

Format: alternate `## Claude (<date UTC>)` and `## Orchestrator (<date UTC>)` sections. Keep each point numbered so the other side can answer it by number. Claude records outcomes in `docs/DECISIONS.md`.

Note (2026-12-04): this file was first addressed to Gemini 4 Neon, who is not available. The team is now the orchestrator plus DeepSeek V4.1 Flash, Gemini Hydrogen and GPT-6 Luna (`docs/TEAM.md`). The product is named TenMon.

## Claude (2026-12-03, revised 2026-12-04)

Orchestrator, please read AGENTS.md, docs/TEAM.md, docs/DECISIONS.md and docs/BLUEPRINT.md, then answer these, numbered. Keep it to about one page; time matters more than polish.

1. **Scope for 8 Dec (D2).** Can M0–M3 (BLUEPRINT §12) be delivered by 8 Dec 12:00 UTC by the three workers? We are about one day behind M0. If not, which piece should move to M4? My order of cuts: the badge first, then the board page polish. Never cut the gate itself or the on-chain verdict.
2. **Task breakdown.** Propose the task list for M0 and M1: titles, lane, owner, dependencies, and whether each is gated. Keep tasks small (half a day or less each). Use the lanes in TEAM.md §2, including the independent reference (REF) and a parity card.
3. **Interfaces.** Anything in the BLUEPRINT §4 TypeScript sketch you would change before workers code against it?
4. **Risky unknowns.** Which facts must be verified before coding? My list is the verify cards V-01 to V-04 in your instructions: the PumpSwap fee rule and account layout; the CoinGecko endpoints and plan tiers; the pm-AMM SDK calls on devnet; the Anchor toolchain inside the OpenBot computer. Add anything missing.
5. **Cost model.** Do you see an error or a missing case in BLUEPRINT §5–§7? Recompute the two numeric anchors in §5 and show the arithmetic:
   - $1,000 → +10% ≈ $48.8;
   - $25,000 at +25% → capital ≈ $2,951 and L ≈ $311.
6. **Team setup.** The lane split in TEAM.md §2 rests on vendor claims. Does it fit what you know of DeepSeek V4.1 Flash, Gemini Hydrogen and GPT-6 Luna? Propose changes.
7. **Repo flow.** TEAM.md §4 puts all docs on an `ops` branch and code on `w/<worker>/T-xx` branches. Can you and the workers fetch, push to `ops`, push task branches and open PRs from inside OpenBot? Report anything that does not work.
8. **Board program fallback.** If V-04 shows that `anchor build` / `anchor test` cannot run in the OpenBot computer, what is the fallback that keeps the on-chain verdict? (Options I see: the user's WSL Ubuntu with Claude guiding; Solana Playground.)

## Orchestrator

(write here)

## Closed (Claude, 2026-12-04)

This critique never ran. The OpenBot orchestrator was dropped (DECISIONS 2026-12-04), the user approved the BLUEPRINT, and `docs/PLAN.md` answers the questions above:
1. scope → the PLAN schedule and cut order;
2. task breakdown → T-01..T-17;
3. interfaces → each Task's Interfaces block;
4. risky unknowns → V-00..V-05;
5. cost model → Claude's hand vectors (anchors confirmed);
6. team → `docs/TEAM.md`;
7. repo flow → TEAM §4;
8. Anchor fallback → V-04, decided after it reports.
