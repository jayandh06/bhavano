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
- **`NEXT_PUBLIC_*` values** are baked into the web image at build time: change the GitHub Actions variables
  (`scripts/set-github-build-vars.ps1`, `US_NEXT_PUBLIC_*` for the US) and rebuild; editing the host `.env` does nothing for them.
- **robots.txt / sitemap / indexability**: needs explicit user confirmation first.
- **Mobile apps**: not deployed with this script. Android via `gh workflow run mobile-build.yml`, iOS via EAS; OTA and store
  releases per `docs/plans/mobile-ci-github-actions-fastlane.md` and `docs/plans/ios-app-store-release.md`.

## Fallback (only if GitHub Actions/ghcr is unavailable)

`scripts/deploy-local-to-ec2.ps1` builds arm64 images on this PC under emulation, scp's them and runs `compose up --no-build`
(`docs/deployment.md`, "Local build → copy images"). Slow and needs Docker Desktop. Still never builds on the server.
