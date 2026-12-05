# LibraryHub: Library module (SIA 101 Final Project)

Library module of the IDS Colleges college management system. Tracks borrowed books, lost/damaged book issues, penalties and **library clearance**, and confirms students with the **Registrar** module.

**Live site:** Not deployed yet. Add the public URL after deployment.
**Swagger UI:** `<live site>/docs` · **Contract:** `<live site>/openapi.yaml` · **Health:** `<live site>/api/v1/health`

## Main capabilities
- Sign in with a JWT; roles **ADMIN**, **LIBRARIAN**, **SERVICE** (other modules, read-only)
- **Books & Borrowing:** add, search, edit, mark returned, report lost/damaged, delete (ADMIN)
- **Lost & Damaged:** add, edit, resolve/re-open, delete (ADMIN); every report keeps exactly one linked penalty in sync
- **Penalties:** mark paid/unpaid; waive and resolve (ADMIN)
- **Accounts (ADMIN only):** add, edit name/role/sign-in/password, delete. Librarians cannot open this page or call these endpoints.
- Student clearance API, derived from issues and penalties, with manual holds
- Registrar verification through the API with offline handling; offline mode never invents students
- REST API under `/api/v1` with OpenAPI + Swagger UI, PostgreSQL, Docker, GitHub Actions CI/CD

## Quick start (Docker: database + backend + frontend)
```bash
cp .env.example .env     # set JWT_SECRET (32+ chars), DB_PASSWORD and the SEED_*_PASSWORD values
docker compose up --build
# open http://localhost:8080   (sign in with the SEED_* usernames/passwords you chose)
```
Compose starts three containers:
| Service | Container | Role |
|---|---|---|
| `db` | `postgres:16-alpine` | PostgreSQL 16 with a persistent `pgdata` volume |
| `backend` | Node 22 + Express | REST API on internal port 3007, runs migrations and seeds on startup |
| `frontend` | Nginx | Serves `public/` and proxies `/api`, `/health`, `/docs` and `/openapi.yaml` to the backend |

Useful commands:
```bash
docker compose logs -f backend     # API logs
docker compose down                # stop containers
docker compose down -v             # stop and delete the database volume
docker compose --profile test run --rm test   # tests against the separate library_test database
```
The API is also directly reachable inside the Compose network at `http://backend:3007`.
Without Docker: install Node 22 and PostgreSQL, set `DATABASE_URL`, then `npm install && npm start`.
Tests: `npm run lint && npm run check && npm test` (database tests need `DATABASE_URL` of a throwaway database).

## Stack
Node 22 · Express · PostgreSQL (`pg`) · JWT (`jsonwebtoken`) · bcrypt (`bcryptjs`) · Swagger UI · plain HTML/CSS/JS front end · Docker · GitHub Actions · Render.

## Repository map
| Path | What |
|---|---|
| `server/` | API: `routes/`, `services/` (rules), `repositories/` (SQL), `integrations/registrar.js`, `db/schema.sql`, `openapi.yaml` |
| `public/` | UI + `design-tokens.css` (class design system) |
| `frontend/` | Nginx Dockerfile and proxy config for the UI container |
| `db/init/` | First-run PostgreSQL init (creates the `library_test` database) |
| `test/` | unit tests, Registrar client tests, API tests on a real database |
| `scripts/` | `lint` and OpenAPI-vs-routes contract check |
| `docs/` | `TEAM-CONTRACT.md`, `integration.md` (agreements log), `architecture.md`, `data-model.md`, `deployment.md`, `design-system.md`, `showcase-guide.md`, `diagrams/` |
| `Dockerfile`, `docker-compose.yml`, `render.yaml`, `.github/workflows/ci-cd.yml` | container, local stack, hosting blueprint, pipeline |

## Configuration
All settings are environment variables; see `.env.example` (no secrets are committed). Registrar integration: `REGISTRAR_MODE=offline|live` and friends, explained in `docs/integration.md`. The database starts empty; only the accounts named in the environment are created.

## Integration handoff for other modules
See [`docs/INTEGRATION-HANDOFF.md`](docs/INTEGRATION-HANDOFF.md) for the Library base URL placeholder, endpoints, SERVICE-account authentication, copyable request examples, response shapes, offline behavior, and the Registrar outbound connection requirements. Replace placeholders only after deployment and class agreement.

## Contributors
| Member | Assigned role | Responsibility |
|---|---|---|
| Flozer M. Mirabete | Backend | Backend development |
| Jb Pajarillo | Frontend | Frontend development |
| John Paul P. Arisga | Documentation | Project documentation |
