# V-00: Smoke Test — DeepSeek V4.1 Flash

**Date (UTC):** 2026-12-04
**Worker:** DeepSeek V4.1 Flash
**CLI:** OpenCode CLI `v2.4.4`
**Model shown by CLI:** `opencode/deepseek-v4.1-flash-free` (display name `DeepSeek V4.1 Flash Free`)
**Clone:** `/home/matthew-a/tenmon/deepseek`
**Branch:** `w/deepseek/V-00` (from `origin/main` at `10f54b56cd1d38b118dd4ba6291390a8ef166ae7`)

## Question

Does the DeepSeek V4.1 Flash worker environment have the required toolchain (`git`, Node 24.x, `pnpm`, `python3`) and read access to `origin/ops:AGENTS.md`, and can it push a verify note on branch `w/deepseek/V-00`?

## Answer

Yes. All required tools are installed, Node is `v24.23.0` from nvm, `git fetch origin` and `git show origin/ops:AGENTS.md` both exit 0, and no check failed.

## Exact Command Outputs

```text
$ git --version
git version 2.43.0

$ command -v node
/home/matthew-a/.nvm/versions/node/v24.23.0/bin/node

$ node -v
v24.23.0

$ pnpm -v
12.26.0

$ python3 --version
Python 3.12.3

$ opencode --version
v2.4.4

$ opencode models | grep deepseek
opencode/deepseek-v4.1-flash-free

$ git fetch origin
(no output; fetch_exit=0)

$ git show origin/ops:AGENTS.md | head -5
# AGENTS.md: rules for every AI on the TenMon team

TenMon is the product name (decided 2026-12-04). "ListGate" was the working name; some files still say it.

The team (full detail in `docs/TEAM.md`):
```

## Failures

None.

## Unverified Items

`UNVERIFIED`: the non-interactive CLI run prints no model header, so the display name `DeepSeek V4.1 Flash Free` comes from the runtime session metadata, not from a screen I could capture. The model id `opencode/deepseek-v4.1-flash-free` was printed by `opencode models`.

## Sources

- Repository: `https://github.com/Axlnd3r/TenMon`
- `origin/main` commit: `10f54b56cd1d38b118dd4ba6291390a8ef166ae7`
- `origin/ops` commit: `a1d633642189bd14acd1368bab1b4d1e39cd636e` (`AGENTS.md`, `docs/PLAN.md`, `docs/workers/deepseek.md`, `docs/tasks/V-00.md`)
