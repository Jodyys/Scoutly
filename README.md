# Scoutly

Personal AI Job Hunter & Application Assistant — self-hosted on PostgreSQL 17 + Docker (no Supabase, no Chrome extension).

## Stack

- **Web App:** Next.js 16 (App Router, Server Actions, standalone build on Node 22)
- **Database:** PostgreSQL 17 (`pg` driver, pure SQL migrations in `db/migrations/`)
- **Storage:** Private local volume (`/data/documents`) for original CVs & generated documents
- **Deployment:** Docker Compose (`docker-compose.yml`)

## Quick Start on VPS (Docker Compose)

```bash
git clone <your-repo-url> scoutly
cd scoutly
cp .env.example .env
```

Edit `.env` and set at least a strong `POSTGRES_PASSWORD`:

```dotenv
POSTGRES_USER=scoutly
POSTGRES_PASSWORD=change_me_strong_password
POSTGRES_DB=scoutly
DATABASE_URL=postgres://scoutly:change_me_strong_password@postgres:5432/scoutly
STORAGE_DIR=/data/documents
```

Start PostgreSQL and Scoutly Web:

```bash
docker compose up -d --build
```

Verify health:

```bash
curl -s http://127.0.0.1:3000/api/health
```

Expected response: `{"status":"ok","database":"connected",...}`

Open `http://<VPS_IP>:3000` (put behind Nginx/Caddy reverse proxy with HTTPS in production) and register your account at `/daftar`.

## Database Migrations

Fresh containers automatically apply `db/migrations/*.sql` on first Postgres init. For subsequent migrations on an existing database:

```bash
docker compose exec web node db/migrate.mjs
```

## Backup & Restore (VPS)

Backup PostgreSQL + private CV volume:

```bash
# Database dump
docker compose exec -T postgres pg_dump -U scoutly scoutly | gzip > scoutly_db_$(date +%F).sql.gz

# Documents volume
docker run --rm -v scoutly_scoutly_documents:/data -v $(pwd):/backup alpine \
  tar czf /backup/scoutly_docs_$(date +%F).tar.gz -C /data .
```

Restore PostgreSQL:

```bash
gunzip -c scoutly_db_YYYY-MM-DD.sql.gz | docker compose exec -T postgres psql -U scoutly scoutly
```

## Local Development

Requires **Node.js >= 22.13.0** and Docker (for PostgreSQL 17):

```bash
npm ci
docker compose up -d postgres
cp .env.example apps/web/.env.local
npm run db:migrate
npm run dev
```

Checks:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Documentation

- Refactor audit & architecture mapping: `docs/REFACTOR_AUDIT.md`
