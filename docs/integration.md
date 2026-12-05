# Integration and Agreements Log

## What Library integrates with
| Direction | Module | What |
|---|---|---|
| Library **calls** | Registrar | Confirm a student exists (login, then student lookup) |
| Others **call** | Library | `GET /api/v1/library/{studentId}` clearance, `GET /api/v1/penalties?studentId=` |
| Link only | Landing page | Landing links to Library's public URL (`VITE_SYSTEM_LIBRARY_URL`) |

## The real call: Library to Registrar
Code: `server/integrations/registrar.js`, used through `server/services/students.js`. Triggered by `POST /library`, `POST /books`, `POST /book-damages`
(the first time a student is seen) and by `GET /api/v1/integration/registrar/students/{studentId}` (a direct lookup, good for the showcase).

```
Library                              Registrar (via gateway / direct)
  | POST /api/v1/auth/login  {username,password}      -> { token }      (service account, token cached)
  | GET  /api/v1/students    Authorization: Bearer    -> [ { studentNumber, firstName, lastName, course, yearLevel, status } ]
  |      Library finds the student with studentNumber = "2026-00123"
```
Works with Registrar **as it exists today** (`REGISTRAR_LOOKUP_STYLE=list`). Preferred once Registrar adds it
(`REGISTRAR_LOOKUP_STYLE=by-number`): `GET /api/v1/students/by-number/{studentNumber}` returning one student or 404.

### What Library needs from Registrar
1. A **service account** for Library (role Admin or Registrar today, since students endpoints are restricted) -> `REGISTRAR_USERNAME` / `REGISTRAR_PASSWORD`.
2. The exact **student number format** (Library accepts `YYYY-NNNN` and `YYYY-NNNNN`).
3. Registrar's URL (or gateway route) -> `REGISTRAR_BASE_URL`. Registrar's `/health` is used for the status page.

### When Registrar is offline (required by the rubric)
- Every call has a **timeout** (`REGISTRAR_TIMEOUT_MS`, 3 s) and **one retry** (`REGISTRAR_RETRIES`).
- Policy `REGISTRAR_OFFLINE_POLICY`:
  - `allow_unverified` (default): the record is saved with `studentVerified=false`, the response carries `X-Registrar-Status: unavailable`, the UI warns the librarian and shows a "Not verified by Registrar" badge. It is verified on the next successful call.
  - `reject`: the API answers `503 Service Unavailable` with a plain-language message.
- A student already verified once is **cached** (`student_verified=true`) and is not asked again, so a Registrar outage does not stop daily work.
- Unknown student -> `400` with a field message. Registrar refusing Library's account -> treated as unavailable with a clear reason (see `/integration/status`).
- Tested without a network in `test/registrar.test.js` (timeout, retry, 404, 401) and against the API in `test/api.test.js`.

## Calls INTO Library
| Caller | Endpoint | Role needed | Response |
|---|---|---|---|
| Registrar / Student Portal | `GET /api/v1/library/{studentId}` | SERVICE | `{ studentId, status: CLEARED/NOT_CLEARED, openIssues, unpaidTotal, manualHold, ... }` |
| Finance (if it exists) | `GET /api/v1/penalties?studentId=` | SERVICE | list of penalties with `paymentStatus` |
| Any | `GET /api/v1/health` | none | `{ status: "ok" }` |

Library creates one SERVICE account per caller on request (`POST /api/v1/users`, ADMIN only). If Library is offline the caller must treat clearance as **unknown** (not "cleared").

## Agreements log (fill in dates and names; keep it in Git)
| # | Date | Caller | Callee | Endpoint | Contract version | Fallback when offline | Agreed by |
|---|---|---|---|---|---|---|---|
| 1 | _date_ | Library | Registrar | `POST /api/v1/auth/login`, `GET /api/v1/students` | Registrar openapi v_ | save unverified + warn | _names_ |
| 2 | _date_ | Registrar | Library | `GET /api/v1/library/{studentId}` | Library openapi v2.0.0 | treat as "clearance unknown" | _names_ |
| 3 | _date_ | Landing page | Library | link `VITE_SYSTEM_LIBRARY_URL` | n/a | n/a | _names_ |

### Open items to settle with the other groups
- Registrar's student number format and whether a `by-number` lookup will be added.
- Whether the class API gateway exists (none found in the repositories); if yes, its URL pattern.
- Finance: who owns official payments. Until then PAID in Library means "confirmed at the library counter".
