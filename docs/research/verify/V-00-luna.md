# V-00 smoke test — GPT-6 Luna

**Date:** 2026-12-04 UTC

## Question

Can the Luna worker checkout read the current `ops` instructions and run the required tools?

## Answer

Yes. Node 24.23.0 is available from the configured `~/.nvm` path, all required version commands succeed, and `git show origin/ops:AGENTS.md` succeeds. Codex reports version 0.174.0; it also warns that it cannot create PATH aliases because the file system is read-only.

## Exact outputs

- Model: GPT-6 Luna (Codex CLI session model).
- `rtk git --version` — exit 0: `git version 2.43.0`
- `rtk sh -c 'command -v node'` — exit 0: `/home/matthew-a/.nvm/versions/node/v24.23.0/bin/node`
- `rtk node -v` — exit 0: `v24.23.0`
- `rtk pnpm -v` — exit 0: `12.26.0`
- `rtk python3 --version` — exit 0: `Python 3.12.3`
- `rtk git fetch origin` — exit 0: `ok fetched (1 new refs)`
- `rtk git show origin/ops:AGENTS.md | head -5` — exit 0; output began with `# AGENTS.md: rules for every AI on the TenMon team` and the next four lines of the file.
- `rtk codex --version` — exit 0: `codex-cli 0.174.0`; warning: `proceeding, even though we could not create PATH aliases: Read-only file system (os error 30)`.

## Source

- `origin/ops:AGENTS.md`, read 2026-12-04 UTC; `git show` succeeded after fetching origin.

## Failures / unverified

- First run was outside the launcher (Node 18); superseded.
- No required check failed. The Codex PATH-alias warning is recorded above.
