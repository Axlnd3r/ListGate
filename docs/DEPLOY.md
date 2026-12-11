# Deploying ListGate (Vercel)

The live app is a Next.js app in `apps/web`, inside a pnpm workspace (`packages/core`, `packages/data`). These steps are for the repo owner. Nothing here needs a paid Vercel plan.

> **Rules that still apply:** mainnet is read only; every write goes to devnet; secrets live only in the Vercel dashboard and your local `.env`, never in the repo, a screenshot or the demo video.

## 1. Create the project

1. In the Vercel dashboard: **Add New → Project → Import** `Axlnd3r/ListGate`.
2. **Root Directory:** `apps/web`. Vercel detects the Next.js framework from there.
3. **Install and build commands:** leave the defaults. These are the settings the TenMon deployment of the same code used on 7 Dec 2026, with the pnpm version taken from `packageManager` in the root `package.json`.
4. **Include files outside the Root Directory:** leave it on (the default for new projects). The app imports `packages/core` and `packages/data` from outside `apps/web`. See [Monorepo FAQ](https://vercel.com/docs/monorepos/monorepo-faq) and [Configure a build](https://vercel.com/docs/builds/configure-a-build).
5. **Node.js version** (Settings → Build and Deployment): `24.x`, matching `engines.node` and CI.
6. Add the environment variables from section 2, then deploy.

The production branch is `main`. Branch pushes create Preview deployments. For the evidence branch, see section 5.

## 2. Environment variables

`.env.example` is the full list, with one comment per variable. It matches every `process.env` read in the code. Set these in **Settings → Environment Variables** (Production, and Preview if you use previews):

| Variable | Secret? | Needed for | Value |
|---|---|---|---|
| `COINGECKO_API_KEY` | **yes** | every pool and coin page | the hackathon Analyst key (paid-plan header `x-cg-pro-api-key`) |
| `COINGECKO_BASE_URL` | no | same | `https://pro-api.coingecko.com/api/v3` |
| `MAINNET_RPC_URL` | **yes** (the URL carries a key) | pool reads, read only | e.g. your Helius mainnet URL |
| `DEVNET_RPC_URL` | no (unless it carries a key) | publish, markets, keeper | `https://api.devnet.solana.com` or a devnet provider URL; must contain `devnet` |
| `PUBLISHER_SECRET_KEY` | **yes** | publish, markets, keeper, `/markets` | the devnet publisher keypair as a JSON array of 64 numbers |
| `EVIDENCE_GITHUB_TOKEN` | **yes** | stored evidence for `pnpm verify` | fine-grained token, Contents read/write on the evidence repo only (section 5) |
| `KEEPER_SECRET` | **yes** | `POST /api/keeper` (the scheduler) | a long random string, e.g. `openssl rand -hex 32` |
| `KEEPER_AUTO_OPEN` | no | keeper | `0` (see section 3) |
| `TUSD_MINT` | no | markets | empty = default devnet test-USD mint |
| `TEAM_WALLETS` | no | `/markets` traction count | empty, or extra team wallets, comma-separated |
| `KEEPER_TARGET_OPEN`, `KEEPER_DURATION_SECS`, `KEEPER_MIN_POOL_AGE_SECS`, `ACTIVE_TRADES_15M` | no | keeper and market sizing | empty = defaults 3, 7200, 3600, 60 |

Do not set `MARKETS_FIXTURE` (local only; ignored on Vercel), `VERCEL` (Vercel sets it), or the test-only variables (`TENMON_LIVE`, `TENMON_POOL`, `TENMON_LIVE_OUT`, `LISTGATE_LIVE`).

After changing a variable, redeploy. Vercel applies env changes to new deployments only.

## 3. The market keeper

The keeper resolves ended markets, re-checks open ones (writes a flag memo and stops buys if faking would now pay), and can open new markets on fresh coins. It only touches devnet.

- **Page views run it.** Each server instance runs it after a response, at most once every 2 minutes (`apps/web/lib/keeper.ts`).
- **A scheduler runs it when nobody visits.** `.github/workflows/keeper.yml` calls `POST /api/keeper` with `Authorization: Bearer $KEEPER_SECRET` every 10 minutes. To turn it on, add two **repository secrets** (GitHub → Settings → Secrets and variables → Actions):
  - `APP_URL`: the production URL, e.g. `https://<project>.vercel.app`, no trailing slash;
  - `KEEPER_SECRET`: the same value as the Vercel env var.

  Then run the workflow once by hand (Actions → Keeper → Run workflow) and check that it answers `HTTP 200`. GitHub runs scheduled workflows from the default branch only. The shortest interval is 5 minutes, and runs can start late under load ([GitHub docs](https://docs.github.com/en/actions/writing-workflows/choosing-when-your-workflow-runs/events-that-trigger-workflows#schedule)). Without the two secrets, the job skips and passes.
- **Only one deployment should open markets.** The frozen TenMon deployment uses the same publisher. Keep `KEEPER_AUTO_OPEN=0` on ListGate until you switch auto-open off on TenMon, or decide that ListGate takes over. With `0`, the ListGate keeper still resolves and re-checks. A market already resolved is not resolved twice: `resolveMarket` checks the existing resolve memo and the on-chain `resolved` flag first.

## 4. Devnet publisher balance

Every publish, market, refusal, flag and resolution is a devnet transaction paid by the publisher. The keeper stops opening markets below 0.15 SOL (`OPEN_FLOOR_SOL`), and the faucet in `/markets` stops below 0.2 SOL.

Check the balance (read only; no key needed). The current publisher is `6ZRPW2RFyk9Qt8Hvhi61i6ay4HLNxsys1b1CkuB7Rg12`:

```sh
curl -s https://api.devnet.solana.com -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"getBalance","params":["6ZRPW2RFyk9Qt8Hvhi61i6ay4HLNxsys1b1CkuB7Rg12"]}'
# "value" is in lamports: 1 SOL = 1,000,000,000 lamports
```

Or, with the Solana CLI: `solana balance 6ZRPW2RFyk9Qt8Hvhi61i6ay4HLNxsys1b1CkuB7Rg12 --url devnet`. To get the address of another keypair file: `solana-keygen pubkey <file>`. Top up with devnet SOL from a faucet, never real SOL. On 11 Dec 2026 (slot 531,732,956) the balance was 4.760767325 SOL.

## 5. The evidence branch and Vercel

From milestone M1 the app stores each published input file (the "evidence") in git, so anyone can re-run a verdict. Each evidence write is a commit. **A commit to a repo connected to Vercel triggers a deployment**, so the evidence must not land where Vercel builds.

**Option A (chosen, 11 Dec): a separate evidence repo.** [`Axlnd3r/listgate-evidence`](https://github.com/Axlnd3r/listgate-evidence) is public and is **not** imported into Vercel, so its commits can never trigger a ListGate deployment. To turn evidence storage on:

1. GitHub → Settings → Developer settings → Fine-grained tokens → **Generate new token**.
   - Repository access: **Only select repositories** → `Axlnd3r/listgate-evidence`.
   - Permissions: **Contents: Read and write**, nothing else.
   - Expiry: a short one is fine, e.g. 30 days.
2. Put the token in Vercel as `EVIDENCE_GITHUB_TOKEN` (secret), and in your local `.env` if you publish locally. `EVIDENCE_REPO` and `EVIDENCE_BRANCH` default to `Axlnd3r/listgate-evidence` and `main`.
3. Redeploy, publish one verdict, and check that the response shows `evidence.persisted: true` and that the file appears in the repo.

Without the token, records still publish, and each response reports `evidence: { persisted: false, reason }`.

**Option B: branch `data` in this repo.** Vercel offers two switches. The docs do not say how either behaves on a branch that has no `apps/web` folder (an orphan evidence branch), so **test once before relying on it**:

1. `git.deploymentEnabled` in `apps/web/vercel.json`:
   ```json
   { "$schema": "https://openapi.vercel.sh/vercel.json", "git": { "deploymentEnabled": { "data": false } } }
   ```
   ([Git configuration](https://vercel.com/docs/project-configuration/git-configuration): "Specify branches that should not trigger a deployment upon commits.") UNVERIFIED: the docs do not say whether Vercel reads this file from `main` or from the pushed commit. An orphan `data` branch does not contain it.
2. **Ignored Build Step** (Project Settings, "Ignored Build Step" section; a project setting, but a `vercel.json` `ignoreCommand` in the pushed commit overrides it), custom command:
   ```sh
   [ "$VERCEL_GIT_COMMIT_REF" = "data" ] && exit 0 || exit 1
   ```
   Exit 0 cancels the build ([Project settings](https://vercel.com/docs/project-configuration/project-settings#ignored-build-step)). `VERCEL_GIT_COMMIT_REF` is the branch name ([System environment variables](https://vercel.com/docs/environment-variables/system-environment-variables)). Caveats from the same docs:
   - the command runs inside the Root Directory, which does not exist on an orphan branch;
   - a cancelled build still counts as a deployment.

Option A avoids both unknowns, which is why it was chosen.

## 6. Check the deployment

Open the production URL and check:

- `/` loads the live board. The footer names the RPC provider and shows "Data provided by CoinGecko".
- `/pool/<a PumpSwap pool address>` shows a verdict with source, slot and exactness on each number.
- `/api/gate?pool=<address>&size=1000` returns JSON.
- `/api/realtoken?mint=<mint>` returns the real-token check.
- `/markets` loads. It needs `PUBLISHER_SECRET_KEY` and `DEVNET_RPC_URL`.

If a page shows "Missing environment variable X", add X (section 2) and redeploy.
