# Docker Deployment (database + backend + frontend)

This project runs as three containers:

```
browser :8080
   │
   ▼
frontend (Nginx)  ── /api, /health, /docs, /openapi.yaml ──▶  backend (Express :3007)  ──▶  db (PostgreSQL :5432)
```

| Service | Image / build | Published port | Purpose |
|---|---|---|---|
| `db` | `postgres:16-alpine` | none (internal) | Persistent database (`pgdata` volume) |
| `backend` | `Dockerfile` (Node 22) | none (internal 3007) | REST API, JWT auth, migrations + seed on startup |
| `frontend` | `frontend/Dockerfile` (Nginx) | `8080:80` | Serves `public/`, proxies API and Swagger |
| `test` | same image as backend, profile `test` | none | Runs `npm test` against `library_test` |

## First run

```bash
cp .env.example .env
```

Fill in:
- `DB_PASSWORD` — password for the PostgreSQL container
- `JWT_SECRET` — at least 32 random characters
- `SEED_ADMIN_PASSWORD`, `SEED_LIBRARIAN_PASSWORD`, `SEED_SERVICE_PASSWORD` — at least 8 characters

Generate a JWT secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Start everything:

```bash
docker compose up --build
```

Open <http://localhost:8080>. The backend creates/migrates the schema and seeds the first accounts automatically.

## Useful commands

```bash
docker compose ps                      # container status and health
docker compose logs -f backend         # API logs
docker compose logs -f frontend        # Nginx logs
docker compose down                    # stop
docker compose down -v                 # stop and delete the database volume
docker compose up --build -d           # rebuild and run detached
```

Tests (separate `library_test` database, never touches application data):

```bash
docker compose --profile test run --rm test
```

Database shell / backup:

```bash
docker compose exec db psql -U library -d library
docker compose exec db pg_dump -U library -d library > backup.sql
```

## How startup works

1. `db` starts and passes `pg_isready`.
2. `backend` waits for the healthy DB, then runs `server/db/migrate.js` (idempotent `schema.sql`) and `server/db/seed.js` (first accounts only; no sample records).
3. `frontend` starts after the backend `/health` check passes.

The PostgreSQL volume is named by Compose (`pgdata`). It keeps data across `docker compose down`; only `down -v` removes it.

## Environment notes

- `.env` is git-ignored; only `.env.example` is committed.
- Compose overrides `DATABASE_URL` to `postgres://...@db:5432/...` for the backend container, so the same `.env` can still point at `localhost` for a non-Docker run.
- The database port is not published. Add `ports: ["5433:5432"]` to the `db` service only if a desktop client needs direct access.
- Keep `REGISTRAR_MODE=offline` until the Registrar team confirms its contract.

## Troubleshooting

| Symptom | Check |
|---|---|
| Backend restarts repeatedly | `docker compose logs backend`; usually a missing `JWT_SECRET`, `DB_PASSWORD`, or seed password shorter than 8 characters |
| `frontend` cannot reach API | `docker compose ps` — backend must be `healthy`; test `docker compose exec frontend wget -qO- http://backend:3007/health` |
| Port 8080 already in use | Change `FRONTEND_PORT` in `.env` |
| Schema looks outdated | `docker compose down -v && docker compose up --build` (destroys data) |
