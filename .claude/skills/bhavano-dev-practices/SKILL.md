---
name: bhavano-dev-practices
description: Bhavano house rules for building, verifying, committing and shipping changes, and where to find production access and deploy runbooks for the India (www.bhavano.com) and US (www.bhavano.com/us) stacks. Use before implementing a feature or fix in this repo, before committing or opening a PR, before any deploy, migration, SSH session, prod database query or server change, and when diagnosing a production outage.
---

# Bhavano development practices

The monorepo: `apps/web` (Next.js public site), `apps/bff` (NestJS API + Prisma), `apps/admin` (Next.js moderation),
`apps/mobile` (Expo), `packages/types` (shared, compiled output committed). pnpm + turbo, Node 22+.

## 1. Before writing code

1. **Search `docs/plans/` first** (`Grep` the feature's keywords). A plan doc there usually holds the design reasoning, rejected
   options and caveats. Follow it; do not re-derive or silently contradict it.
2. **SEO and URL rules** in `.claude/claude.md` apply to anything a user or crawler lands on directly: keep pages Server Components,
   keep `generateMetadata`/canonicals/JSON-LD, slugs not ids in URLs, keep old URL shapes resolving. Flag SEO impact before changing it.
3. **Market awareness:** the same code serves India and the US. Market behaviour comes from `packages/types/src/market.ts`
   (`MARKET` on the BFF, `NEXT_PUBLIC_MARKET` / basePath `/us` on web). Never hard-code India-only values (₹, +91, IST, MSG91,
   Razorpay) in shared paths. Raw `fetch("/api/...")`, `window.location`, `window.open` and Auth.js `redirectTo` must go through
   `withBasePath` / `underBasePath` (`apps/web/src/lib/basePath.ts`).
4. **Mobile:** read `apps/mobile/AGENTS.md`. Never set the forced-update minimum version; the user does that after store release.

## 2. Plan docs

- A non-trivial feature gets a plan in `docs/plans/<descriptive-slug>.md` (also copy any approved plan-mode plan there).
- When the change lands and behaviour differs from the doc, **update the doc in the same commit**. Record what was deployed, when
  (absolute dates), and what is **not done / not verified**. Plain, factual wording; no marketing tone.

## 3. Verify before commit

Run what CI runs (`.github/workflows/ci.yml`, see `docs/plans/ci-checks.md`) for the apps you touched:

```powershell
pnpm --filter @bhavano/types build      # if packages/types/src changed: commit the rebuilt dist/ too, CI fails otherwise
pnpm --filter @bhavano/bff typecheck; pnpm --filter @bhavano/bff test
pnpm --filter @bhavano/web typecheck; pnpm --filter @bhavano/web test
pnpm --filter @bhavano/admin typecheck; pnpm --filter @bhavano/admin test
```

Mobile typecheck needs `node --stack-size=8000`. For UI changes, run the dev server (`.claude/launch.json`: `bff`, `web`, `admin`,
or `web-prod-api` to point local web at the live India API read-only) and check it in the browser, console and network included.
Add or update unit tests for new logic; e2e lives in `apps/web/e2e`.

**Schema changes:** edit `apps/bff/prisma/schema.prisma`; `prisma migrate dev` fails in a non-interactive shell, so use the
`migrate diff` → hand-made folder → `migrate deploy` recipe in `docs/deployment.md` ("Updating the database schema"). Read the SQL.
Migrations must be additive/backward-compatible with the running code; there is no down-migration.

## 4. Git and PRs

- Work on a branch (`<topic>` or `docs/<topic>`), PR into `master`, owner merges. Commit messages: one imperative sentence of what
  changed for users ("Skip unpublished-ad reminders when ..."); docs-only commits start with `Docs:`.
- Never commit secrets: `.env*` (except `*.example`), `.pem`, `rzp-key.csv`, `client_secret*`, tokens. The repo is **public**.
- Do not commit the user's unrelated in-progress files; stage only what this change touched.
- Once a change is verified, commit/push/deploy without asking "shall I?" (user preference), but still stop and ask on anything
  destructive, ambiguous, or that touches the DB host, payments, or live data.

## 5. Deploying to production

**Read [references/deploy.md](references/deploy.md) before every deploy.** Summary:

- Images are built by GitHub Actions (`build-images.yml`, native arm64) and pulled by the server via
  `scripts/deploy-from-registry.ps1`. **Never `docker build` / `compose up --build` on a prod host** (took India down 2026-10-14).
- India: `.\scripts\deploy-from-registry.ps1 -Services web -SkipMigrate` (env `BHAVANO_EC2_HOST`, `BHAVANO_EC2_SSH_KEY`).
- US: same script with `-Stack us -Ec2Host <US app EIP> -SshKey <US pem>`. US `web` = image `bhavano-web-us` (build it with
  `-f services=web-us`); `bff`/`admin` shared. Deploy India first, then the US; each stack migrates its own database. Full steps:
  "US deploy, step by step" in deploy.md.
- Check what is live on each stack before deploying; the US often lags and a deploy may carry more than your change.
- Deploy what is on `master` (or a pushed commit via `-Tag sha-<8>`); uncommitted work is never deployed.
- Afterwards verify health (`https://api.bhavano.com/health`, the changed page) and report tag, services, and result.

## 6. Production access

**Read [references/prod-access.md](references/prod-access.md)** for hosts, SSH, DB queries, logs and safety rules. Key rules:
check `df -h /` before deploying; never kill a running `docker compose up`; read-only prod queries are fine, writes need the user's
OK; **ask before connecting to or changing a DB host**; never print secrets from `.env`.

## 7. Outage first response

1. `curl -sI https://www.bhavano.com`, `https://api.bhavano.com/health` (US: `https://api.us.bhavano.com/health`).
2. App host: `docker ps -a`, `df -h /`, `docker compose -f docker-compose.prod.yml logs --tail 200 bff`.
3. If 500/503 with a healthy app host, suspect the DB host disk (it filled on 2026-11-27) — ask, then check via the jump host.
4. Roll back with `deploy-from-registry.ps1 -Tag sha-<previous> -SkipMigrate` (the server keeps the last 2 releases).
