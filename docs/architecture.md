# Architecture, Security and Design Decisions

## Style
**Modular monolith per module, integrated over REST** (layered architecture). One deployable container for Library; other modules are separate deployables reached only through their APIs.
Why: simplest thing that meets the scope, easy to explain, and the course puts microservice splitting and orchestration out of scope.

## Layers (browser to database)
```
Browser (public/*.html, app.js)  --HTTPS-->  [API gateway, when the class has one]  -->  Express app
   Express app:  middleware (JSON, security headers)  ->  routes  ->  auth + role check  ->  services (rules)  ->  repositories (SQL)  ->  PostgreSQL
                                                                         \-> integrations/registrar.js  --HTTP-->  Registrar module
```
| Layer | Folder | Job |
|---|---|---|
| Presentation | `public/` | UI, token in `sessionStorage`, role-aware navigation |
| Routes | `server/routes/index.js` | URL + method + allowed roles, nothing else |
| Middleware | `server/middleware/auth.js`, `server/errors.js` | JWT check, role check, problem+json errors |
| Services | `server/services/` | business rules (penalty on lost book, clearance, offline policy) |
| Repositories | `server/repositories/` | SQL only |
| Integration | `server/integrations/registrar.js` | the only code that talks to another module |
| Database | `server/db/schema.sql` | tables, constraints, indexes, `library_clearance` view |

Request example, `POST /api/v1/book-damages`: route -> `authenticate` (JWT) -> `requireRole(ADMIN, LIBRARIAN)` -> `damages.service.create` -> validate -> `ensureRecord` (Registrar check, cached) -> transaction: insert damage + insert penalty -> `201`.

## Key business rule
A student is **NOT_CLEARED** if there is a manual hold, an unresolved lost/damaged issue, or an unpaid penalty. It is **computed in a SQL view**, never stored, so no code path can leave it wrong.
Reporting a book lost/damaged creates one issue and one unpaid penalty in a single transaction. Paying resolves the issue; reversing re-opens it.

## Security design
| Topic | What we do |
|---|---|
| Login | `POST /api/v1/auth/login` checks the bcrypt hash and returns a JWT (HS256, issuer `library-module`, 8 h). Wrong user or password returns the same 401 message and takes the same time (dummy hash). |
| Where the token lives | Browser `sessionStorage` (cleared when the tab closes), sent as `Authorization: Bearer`. Never in a URL. |
| Roles | `ADMIN`: everything. `LIBRARIAN`: staff work, no deletes, no accounts. `SERVICE`: read-only clearance and penalties for other modules. Enforced **on the server** per route; the UI only hides buttons. |
| Passwords | bcrypt (cost 10), min 8 characters, never logged or returned. |
| Secrets | `JWT_SECRET`, DB URL and passwords come from environment variables. `.env` is in `.gitignore`; `.env.example` has empty values; the app refuses to start without a 32+ character secret. First accounts are created from env vars, not from code. |
| Input | Validated in `server/rules.js`; SQL uses parameters (`$1`), never string concatenation; the UI escapes all text it renders. |
| Errors | Consistent problem+json, no stack traces to the client. |
| Known limits (say so honestly) | No login rate limiting, no refresh tokens, a deactivated user's token works until it expires, HTTPS is provided by the host. |

## Decisions (ADR summary)
| # | Decision | Reason |
|---|---|---|
| 1 | Node + Express + `pg` (no ORM) | Same stack as midterm; plain SQL is easy to explain |
| 2 | PostgreSQL | Hosted free tiers exist, real constraints and views |
| 3 | Clearance as a SQL view | The rule cannot drift |
| 4 | Contract-first `openapi.yaml` + `npm run check` | The pipeline fails if routes and contract differ |
| 5 | Registrar answers cached once verified | Registrar outage does not stop the library |
| 6 | Vanilla JS front end served by the API | One container, one URL, no build step |
| 7 | Render + GitHub Actions deploy hook | Free, public URL, tests gate the deploy |

## Bonus items included
Timeouts + retry on the Registrar call (Week 11), database indexes (Week 15), automated tests with a real database (Week 8).
Not implemented: message queue, caching layer, circuit breaker, structured logging.
