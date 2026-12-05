# Class Integration Standard (proposed by the Library module)

One page every module follows, so the modules **talk the same way and look the same**. Library is the reference
implementation: copy what Library does, change the names. Propose changes by pull request, and record every
agreement in your own `docs/integration.md` (agreements log).

## 1. Golden rules
1. **Own your data.** Another module's database is never touched. Ask its API.
2. **Store only IDs from other modules** (e.g. `studentId`), never copies of their records.
3. **Every call between modules is logged** in the agreements log: who calls whom, endpoint, date agreed, contract version.
4. **Every module survives the other being offline** (timeout + a defined fallback) and writes down which fallback.

## 2. API conventions (every module)
| Topic | Standard |
|---|---|
| Base path | `/api/v1/...` |
| Health | `GET /api/v1/health` and `GET /health` return `200 {"status":"ok","service":"<module>","version":"<git sha>"}` |
| Docs | Swagger UI at `/docs`, contract at `/openapi.yaml` |
| JSON names | camelCase (`studentId`, `dueDate`) |
| Dates / money | Dates `YYYY-MM-DD` in JSON; money is a number in PHP (`500`, `1500.5`). On screen: `Sep 25, 2026` and `₱1,500.00` |
| Errors | RFC 7807 `application/problem+json`: `{type,title,status,detail,instance,errors?[]}` |
| Status codes | 200/201/204, 400 bad input, 401 not signed in, 403 wrong role, 404 not found, 409 conflict, 503 dependency offline |
| IDs | Path ids are integers; student ids are `YYYY-NNNN[N]` (see section 4) |

## 3. Authentication (every module)
- `POST /api/v1/auth/login` with `{ "username", "password" }` returns `{ "token", "tokenType":"Bearer", "expiresIn", "user":{id,username,fullName,role} }`.
- Send `Authorization: Bearer <token>` on every protected call. Tokens are JWT HS256, 8 h, issued and checked by the module that owns the login.
- Passwords are hashed (bcrypt). **No `.env`, password or secret in Git**: use `.env.example` with empty values.
- Roles: every module has at least an **ADMIN**, one **staff** role, and a read-only **SERVICE** role.
- **Module-to-module calls use a SERVICE account**: the callee creates one account per caller (e.g. Library creates `registrar-svc`),
  the caller logs in with it and caches the token. Credentials are shared in person / chat, stored only in env vars.

## 4. Shared identifiers
- **Student ID**: `YYYY-NNNN` or `YYYY-NNNNN` (regex `^\d{4}-\d{4,5}$`). **Registrar owns students** and the exact format. Other modules validate the pattern, then ask Registrar.
- **Registrar must provide** (see `docs/integration.md`): login, a student list or lookup by student number, and `/health`.

## 5. Who calls whom (first agreements)
| Caller | Callee | Endpoint | Purpose |
|---|---|---|---|
| Library | Registrar | `POST /api/v1/auth/login`, `GET /api/v1/students` (or `/students/by-number/{studentNumber}`) | Confirm the student exists before creating library records |
| Registrar | Library | `GET /api/v1/library/{studentId}` | Library clearance for graduation / clearance |
| Clinic | Library | `GET /api/v1/library/{studentId}` | Optional: clearance badge on the student view |
| Landing page | all | link only (`VITE_SYSTEM_<NAME>_URL`) | Needs each module's final public URL |

Each group must make **at least one real call** to another module and handle the offline case.
Suggested for others: Clinic and Finance-style modules call **Registrar** to confirm students (same pattern as `server/integrations/registrar.js`),
Registrar calls **Library** (and Clinic) for clearance.

## 6. Gateway
No shared gateway exists in the repositories. Until the class has one, set `<MODULE>_BASE_URL` to the callee's own URL and write
"direct, no gateway yet" in the log. When a gateway exists, only the base URL changes (e.g. `https://gateway/registrar`), the code does not.

## 7. Environment variable names (same everywhere)
`PORT`, `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `SEED_<ROLE>_USERNAME/PASSWORD`, `<MODULE>_BASE_URL`, `<MODULE>_USERNAME`, `<MODULE>_PASSWORD`,
`<MODULE>_TIMEOUT_MS`, `<MODULE>_OFFLINE_POLICY` (`allow_unverified` | `reject`).

## 8. Deployment standard
Dockerfile in the repo root, GitHub Actions `test` then `deploy` on push to `main`, hosted Postgres, a public URL in `README.md`,
Swagger UI on the live site, `main` protected, every member has commits.

## 9. Design standard
Copy `public/design-tokens.css` unchanged. Same logo block, sidebar shell (left, same order: Overview first), buttons, status badges
(dot + word, never color alone), date and money formats, and action wording: **Save, Cancel, Delete, Add, Sign in, Sign out**.
Status badge colors: Green `#2E7D4F` = done/success, Dark gold `#9A7B12` = in progress/warning, Brick `#B5452F` = blocked/error. Fonts: Cambria (titles), Calibri (text), Consolas (IDs/code).
See `docs/design-system.md`.
