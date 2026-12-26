# Deploying Bhavano (India and US)

Source of truth: `docs/plans/registry-based-deploy.md`, `docs/plans/us-stack-setup.md`, `docs/deployment.md`.
Read them if anything below does not match what you see; then fix this file.

## How a release flows

1. Merge to `master` (or push a branch and dispatch the build). `.github/workflows/build-images.yml` builds `bff`, `web`, `admin`
   (and `web-us` when the `US_NEXT_PUBLIC_*` repo variables exist) for `linux/arm64` and pushes
   `ghcr.io/<owner>/bhavano-<service>:sha-<8 chars>`.
2. `scripts/deploy-from-registry.ps1` (Windows PowerShell 5.1) SSHes to the host and runs: `git pull --ff-only`, prune to 2 releases,
   **disk check (3 GB free)**, `docker pull`, arm64 check, `docker create` probe, retag as `bhavano-<svc>:latest` +
   `<timestamp>_<sha>`, optionally starts `bff` alone and runs `prisma migrate deploy`, then `compose up -d --no-build <services>`.
3. The compose files never build on the server: `docker-compose.prod.yml` (India, project `bhavano`) and `docker-compose.us.yml`
   (US, project `bhavano-us`).

## Preferred procedure

Run from the **deploy worktree `D:\Repo\bhavano-deploy`** checked out at `origin/master`, not from a feature-branch checkout:

```powershell
git -C D:\Repo\bhavano-deploy fetch origin; git -C D:\Repo\bhavano-deploy checkout --detach origin/master
gh run list --workflow build-images.yml --limit 3     # wait for the push-triggered build of that commit
gh run watch <run-id> --exit-status
```

Then, from `D:\Repo\bhavano-deploy`:

```powershell
# India (BHAVANO_EC2_HOST / BHAVANO_EC2_SSH_KEY are set as user env vars on the deploy PC)
.\scripts\deploy-from-registry.ps1 -Services web -SkipMigrate -Tag sha-<8>
.\scripts\deploy-from-registry.ps1 -Services bff -Tag sha-<8>              # runs prisma migrate deploy
# US (web = bhavano-web-us; bff and admin reuse the India images)
.\scripts\deploy-from-registry.ps1 -Stack us -Ec2Host <US app EIP> -SshKey $HOME\.ssh\bhavano-us-prod.pem -Services web -SkipMigrate -Tag sha-<8>
```

- Pass `-Tag sha-<8>` when running from the detached deploy worktree: without it the script tries to dispatch a build from
  `HEAD` and fails with "No ref found for: HEAD" if the push build is still running.
- `-Services` takes `web`, `bff`, `admin` (comma-joined is fine). Deploy only what changed.
- Drop `-SkipMigrate` only when the release includes a new folder under `apps/bff/prisma/migrations/` and `bff` is in `-Services`.
  Migrations must be backward-compatible: the old web/admin keep running against the migrated schema.
- A change in `packages/types` usually affects all apps: deploy every service that imports what changed.
- A US change that is shared code (bff, admin) usually needs **both** stacks deployed; check whether India needs it too.
- Do not call the script with `2>&1`, and never kill it while `compose up` is recreating containers (the service stays down).

## Check what is live first

Know what you are replacing, on each stack, before deploying (the tag suffix is the 8-char commit):

```powershell
ssh bhavano-app "df -h / | tail -1; docker images --format '{{.Repository}} {{.Tag}} {{.CreatedSince}}' | grep -E '^bhavano-(bff|web|admin) [0-9]'"
ssh -i $HOME\.ssh\bhavano-us-prod.pem ubuntu@52.45.78.97 "df -h / | tail -1; docker images --format '{{.Repository}} {{.Tag}} {{.CreatedSince}}' | grep -E '^bhavano-us-(bff|web|admin) [0-9]'"
```

Then `git log --oneline <live sha>..<new sha> -- apps packages` shows everything the deploy brings, not just your change. The US
often lags India (it may sit on a pre-merge branch build), so a US deploy can carry several master changes at once: say so in the report.
Also look for a recent deploy by another session (a container "Up N minutes"); do not undo someone else's release unknowingly.

## US deploy, step by step

The US stack (`us-east-1`) runs `web`, `bff`, `admin` and its own Caddy under compose project `bhavano-us`
(`docker-compose.us.yml`). Public site `www.bhavano.com/us` (proxied by India's Caddy), API `api.us.bhavano.com`, admin
`admin-us.bhavano.com`. Host and key: `docs/plans/us-stack-setup.md` (app EIP `52.45.78.97`, key `~/.ssh/bhavano-us-prod.pem`).

1. **Images.** `bff` and `admin` are the same images as India's. `web` is a separate image, `bhavano-web-us` (built with
   basePath `/us` and the `US_NEXT_PUBLIC_*` repo variables). A push to master builds it automatically; for a branch commit or a
   missing build start it yourself and wait:
   ```powershell
   gh workflow run build-images.yml --ref <branch> -f services=web-us,bff
   gh run list --workflow build-images.yml --branch <branch> --limit 2
   gh run watch <run-id> --exit-status
   ```
   The script, when it starts a build itself, maps `web` to `web-us` for `-Stack us`; but when India and the US deploy the same commit,
   build `bff,web` and `web-us` up front so neither deploy waits.
2. **Order.** Deploy India first, check it, then the US. A migration runs on each stack's own database, once per stack (the
   `bff` deploy with migration on each). The US database is separate (`10.20.1.10`, reachable only from the US app host).
3. **Deploy:**
   ```powershell
   $us = @{ Stack = "us"; Ec2Host = "52.45.78.97"; SshKey = "$HOME\.ssh\bhavano-us-prod.pem"; Tag = "sha-<8>" }
   .\scripts\deploy-from-registry.ps1 @us -Services bff              # with migration
   .\scripts\deploy-from-registry.ps1 @us -Services web -SkipMigrate
   .\scripts\deploy-from-registry.ps1 @us -Services admin -SkipMigrate   # only if admin changed
   ```
   The script also (re)starts the US Caddy, which India's deploy never touches.
4. **Check:** `https://api.us.bhavano.com/health` (200), `https://www.bhavano.com/us` (200, US title and `$` prices),
   `https://admin-us.bhavano.com`. For web changes open `/us` in a real browser: Server Actions go through India's Caddy and fail only
   there (2026-11-26).
5. **Market gates.** Many features are off in the US by design (no payments card on web, no MSG91/SMS, no Razorpay). A deploy that
   shows nothing new on `/us` may be correct: check the plan doc's US line before calling it broken, and record "deployed, hidden in US".

## Deploying a branch commit (not yet on master)

Allowed when the branch is pushed and CI is green on that commit, e.g. an urgent fix or the owner asks for it before merging.
First confirm that the branch's app code differs from master only by the intended change
(`git diff --stat origin/master..origin/<branch> -- apps/bff apps/web apps/admin packages`); a long-lived branch can carry unmerged
work you would ship by accident. Build with `--ref <branch>`, deploy with `-Tag sha-<8>`, and note in the plan doc that what is live is
ahead of master until the PR merges.

## After a deploy

- India: `https://www.bhavano.com`, `https://api.bhavano.com/health`, `https://admin.bhavano.com`, and the page you changed.
- US: `https://www.bhavano.com/us`, `https://api.us.bhavano.com/health`, `https://admin-us.bhavano.com`.
- For browser-side changes check a real browser (console + network), not only curl: the Server Actions proxy bug (2026-11-26) only
  showed in a browser.
- Update the relevant `docs/plans/` doc ("deployed to India <date>, sha-<8>; US not yet").
- Report: tag, stacks, services, migrations applied, health results, anything not verified.

## Rollback

`.\scripts\deploy-from-registry.ps1 -Tag sha-<previous good> -Services <svc> -SkipMigrate` (add `-Stack us ...` for the US).
The server keeps the newest 2 timestamped releases locally; older tags are re-pulled from ghcr. A bad migration is undone by a new
forward migration or a DB restore (`docs/deployment.md`, Postgres backups) — never by hand-editing `_prisma_migrations`.

## Changes that are not image deploys

- **Caddy** (`Caddyfile`, `Caddyfile.us`, `caddy/market-routes/`): validate in a throwaway container first, then recreate only Caddy:
  `docker compose -f docker-compose.prod.yml --env-file .env up -d --no-deps --force-recreate caddy` (seconds of downtime) or
  `caddy reload`. Do not leave host files edited in place; the next `git pull --ff-only` will fail.
- **`.env` on a host**: back it up first (`cp .env .env.bak-before-<change>`), edit, recreate only the affected service
  (`up -d --no-deps --no-build <svc>`). Never print secret values; compare lengths if you must check.
  **On the US host run `export COMPOSE_PROJECT_NAME=bhavano-us` first.** Without it compose uses the folder's name and starts a second copy of the
  service beside the real one, with its scheduled jobs (happened 2026-12-26; removed within a minute, nothing sent).
- **`NEXT_PUBLIC_*` values** are baked into the web image at build time: change the GitHub Actions variables
  (`scripts/set-github-build-vars.ps1`, `US_NEXT_PUBLIC_*` for the US) and rebuild; editing the host `.env` does nothing for them.
- **robots.txt / sitemap / indexability**: needs explicit user confirmation first.
- **Mobile apps**: not deployed with this script. Android via `gh workflow run mobile-build.yml`, iOS via EAS; OTA and store
  releases per `docs/plans/mobile-ci-github-actions-fastlane.md` and `docs/plans/ios-app-store-release.md`.

## Fallback (only if GitHub Actions/ghcr is unavailable)

`scripts/deploy-local-to-ec2.ps1` builds arm64 images on this PC under emulation, scp's them and runs `compose up --no-build`
(`docs/deployment.md`, "Local build → copy images"). Slow and needs Docker Desktop. Still never builds on the server.
