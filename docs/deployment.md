# Deployment and DevOps

## Pipeline (`.github/workflows/ci-cd.yml`)
`git push` to `main` -> **test** job (Postgres service, `npm run lint`, `npm run check` contract, `npm test`, `docker build`) -> **deploy** job (only if tests pass): POST to the Render deploy hook, then poll `/api/v1/health` until `version` equals the pushed commit SHA.
Pull requests run the test job only. Protect `main` (Settings > Branches): require pull request and the **Test** check.

## Hosting (Render, free)
1. Push the repository to GitHub.
2. Render > New > **Blueprint** > pick the repo (uses `render.yaml`: a Docker web service + a Postgres database). Fill the prompted secrets: `SEED_ADMIN_PASSWORD`, `SEED_LIBRARIAN_PASSWORD`, `SEED_SERVICE_PASSWORD` (8+ chars each). Optionally `REGISTRAR_*`.
3. Service > Settings > **Deploy Hook**: copy the URL.
4. GitHub repo > Settings > Secrets and variables > Actions: secret `RENDER_DEPLOY_HOOK_URL` (the hook), **variable** `LIVE_URL` (e.g. `https://library-module.onrender.com`).
5. Push to `main`; the Actions tab should show green runs. Put the live URL in `README.md`.
Notes: the free web service sleeps when idle (open the site a few minutes before a showcase and say so); Render's free Postgres expires after a period, so check it before grading and keep the DB online until grades are released. Any host with Docker + Postgres works (set `DATABASE_URL`, and `DATABASE_SSL=true` if required). If the host does not set `RENDER_GIT_COMMIT`, set `APP_VERSION` to the commit in the deploy step.

## Environment variables the app needs
`DATABASE_URL`, `JWT_SECRET` (32+ chars), `SEED_*` accounts, `NODE_ENV=production`, optional `REGISTRAR_*` (see `.env.example`). Render supplies `PORT`.

## Run locally
```bash
cp .env.example .env          # fill JWT_SECRET and passwords
docker compose up --build     # app + Postgres at http://localhost:3007
# or without Docker: needs a local Postgres, then  npm install && npm start
```
`npm test` needs `DATABASE_URL` pointing at a **disposable** database (tests truncate tables); without it the database tests are skipped.

## Docker
`Dockerfile`: Node 22 Alpine, production dependencies only, runs as non-root `node`, health check on `/api/v1/health`. The app creates its tables and first accounts on startup.
