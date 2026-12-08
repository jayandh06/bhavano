# Production environments and access

Hosts, IDs and history live in the docs below; this file is a map plus the safety rules. Nothing secret belongs here (the repo is
public): keys and passwords stay on the deploy PC and in each host's `~/bhavano/.env`.

| Topic | Read |
|---|---|
| India topology, host setup, migrations, R2/CDN, logging, backups, disk resize | `docs/deployment.md` |
| Registry deploy | `docs/plans/registry-based-deploy.md` |
| US stack, provisioned resources, keys, DNS, Caddy routing of `/us` | `docs/plans/us-stack-setup.md`, `docs/plans/us-admin-site.md` |
| Backups, DB host incident and jump-host access | `docs/plans/postgres-backup-finfolia.md` |
| Alarms, site-down checks | `docs/plans/ops-alerts.md` |
| BFF logs (Loki/Grafana) | `docs/plans/bff-loki-grafana-logging.md` |
| CI | `docs/plans/ci-checks.md` |

## India (AWS `ap-south-1`, Mumbai)

- **App host** `t4g.medium` arm64, Elastic IP in `docs/deployment.md` (Postgres backups table). SSH alias **`bhavano-app`** in
  `~/.ssh/config` (user `ubuntu`, Mumbai key pair). Repo at `~/bhavano`, compose `docker-compose.prod.yml`, containers
  `bhavano-web-1`, `bhavano-bff-1`, `bhavano-admin-1`, Caddy, Alloy/Loki/Grafana. 38 GB disk, 3.8 GB RAM.
- **DB host** (Postgres 16, not containerised), private IP only, 8 GB disk. Reach it through the app host:
  `ssh -i <Mumbai .pem> -o "ProxyCommand=ssh -W %h:%p bhavano-app" ubuntu@<DB private IP>`. **Ask the user before connecting.**
- Domains: `www.bhavano.com` (apex redirects), `api.bhavano.com`, `admin.bhavano.com` (Cloudflare-proxied), Grafana on
  `LOGS_DOMAIN` (in the host `.env`). Photos: R2 bucket `bhavano-photos` behind the CDN host in `CDN_BASE_URL`.
- Backups: nightly `pg_dump` to the Finfolia EC2, plus daily EBS snapshots (DLM). Alerts → SNS `bhavano-india-alerts`.

## US (AWS `us-east-1`, profile `bhavano-us`)

- **App host** `bhavano-us-app` (`t4g.medium`, Elastic IP listed in `docs/plans/us-stack-setup.md`), key `~/.ssh/bhavano-us-prod.pem`,
  user `ubuntu`, repo `~/bhavano`, compose `docker-compose.us.yml`, project `bhavano-us` (containers `bhavano-us-*-1`).
  SSH allows one admin IP; if SSH times out, the user's IP probably changed and the security-group rule needs updating.
- **DB host** `bhavano-us-db`, private `10.20.1.10`, reachable only from the app host.
- Domains: public site `www.bhavano.com/us` (India's Caddy proxies `/us*` to `us-origin.bhavano.com`), API `api.us.bhavano.com`,
  admin `admin-us.bhavano.com` (hyphen; `admin.us.bhavano.com` does not exist). Photos: R2 `bhavano-photos-us`, `cdn-us.bhavano.com`.
- Payments: Stripe (web), Apple IAP, Google Play alternative billing (switch-on state in `docs/plans/us-android-payments.md`).

## Everyday commands

```powershell
ssh bhavano-app "cd ~/bhavano && docker compose -f docker-compose.prod.yml ps && df -h /"
ssh bhavano-app "cd ~/bhavano && docker compose -f docker-compose.prod.yml logs --tail 200 bff"
```

**Read-only prod SQL** (India; for the US use the US host and `docker-compose.us.yml`/`bhavano-us-bff-1`):

`psql` is installed on the app host (not in the bff image). Take the URL from the running bff container inside the same
command, so it is never printed:

```bash
# save as q.sql locally, then:
ssh bhavano-app 'psql "$(docker exec bhavano-bff-1 printenv DATABASE_URL)" -v ON_ERROR_STOP=1 -f -' < q.sql
```

Table names are Prisma model names, quoted (`SELECT count(*) FROM "Listing";`). Start read sessions with
`SET default_transaction_read_only = on;` at the top of the file.

## Safety rules

- **Reads are fine; writes need the user's explicit OK** (UPDATE/DELETE, settings rows, sending notifications, refunds).
  Wrap approved writes in a transaction and show the row counts before committing.
- Never print or paste secrets from `.env` or `docker inspect`. Never copy prod data to third-party services.
- `df -h /` before any deploy or large operation. Freeing disk (prune, Docker restart) needs the user's OK; a Docker restart is
  ~25 s of downtime.
- Never run `docker compose ... --build` or `docker build` on a prod host. Never kill `compose up` mid-recreate.
- Never touch `robots.txt`, sitemaps, `noindex`, DNS, security groups, IAM, billing, or reservations without confirmation.
- Admin-settings changes in the live admin (e.g. forced-update minimum version, Seeker contact, pricing) are the user's decisions.
- After any ops change, record it (date, what, backup file name, rollback) in the relevant `docs/plans/` doc.
