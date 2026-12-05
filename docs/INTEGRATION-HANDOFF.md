# Library API Integration Handoff

**Purpose:** Give Registrar, Clinic, Student Portal, Finance, and the Landing Page group the information they need to connect to the Library module.

**Contract source of truth:** `server/openapi.yaml` (OpenAPI 3.0.3, Library API version 2.0.0). The live Swagger UI is `/docs`; the raw contract is `/openapi.yaml`.

> Important: Replace `<LIBRARY_BASE_URL>` with the actual deployed Library URL, or with the Library route on the class-agreed API Gateway. Do not treat localhost or this placeholder as a public URL. No class Gateway URL is confirmed in this repository yet.

## 1. Information required for an API connection

Before two systems exchange protected information, each side needs to know:

1. **Where to contact the other side:** the base URL / Gateway route.
2. **What to say:** the HTTP method, endpoint path, parameters, and JSON fields in the OpenAPI contract.
3. **How the caller proves its identity:** a service-account login and a short-lived JWT.
4. **What the receiver permits:** the caller's role and which endpoints that role may access.
5. **What to do if there is no answer:** timeouts and a documented offline response.

The JWT is the caller's temporary access pass. It is not the API address and it is not the API contract. Never share the JWT signing secret or database credentials with another group.

For two-way communication, each module must publish its own API details and separately authorize the other module as a caller. Library's SERVICE account lets another module call Library; Registrar must separately authorize Library to call Registrar.

## 2. Library connection details to give other groups

| Item | Value |
|---|---|
| Module | Library |
| Base URL | `<LIBRARY_BASE_URL>` (to be filled after deployment / Gateway agreement) |
| API prefix | `/api/v1` |
| Swagger UI | `<LIBRARY_BASE_URL>/docs` |
| OpenAPI file | `<LIBRARY_BASE_URL>/openapi.yaml` |
| Health check | `GET <LIBRARY_BASE_URL>/api/v1/health` (also `GET /health`) |
| Data format | JSON; camelCase fields |
| Student identifier | Registrar-owned student number, e.g. `2026-00123`; accepted format `YYYY-NNNN` or `YYYY-NNNNN` |
| Authentication | `POST /api/v1/auth/login`, then `Authorization: Bearer <token>` |
| External-module role | `SERVICE` (read-only) |

## 3. Endpoints other modules can call on Library

These are the existing Library routes and role permissions in `server/routes/index.js` and `server/openapi.yaml`.

| Method | Path | Who may call | Purpose |
|---|---|---|---|
| `POST` | `/api/v1/auth/login` | Public | Exchange the caller's Library service-account credentials for a Library JWT |
| `GET` | `/api/v1/auth/me` | Any authenticated user | Check the token identity and role |
| `GET` | `/api/v1/health` | Public | Check Library API and database health |
| `GET` | `/api/v1/library` | `ADMIN`, `LIBRARIAN`, `SERVICE` | List Library clearance records |
| `GET` | `/api/v1/library/{studentId}` | `ADMIN`, `LIBRARIAN`, `SERVICE` | Get one student's Library clearance |
| `GET` | `/api/v1/penalties?studentId={studentId}` | `ADMIN`, `LIBRARIAN`, `SERVICE` | Read penalties for a student |

`SERVICE` is read-only. It cannot create borrowings, change penalties, create users, or change clearance holds. Staff-only and admin-only routes are documented in the full OpenAPI file.

### Recommended call: check one student's Library clearance

```http
GET <LIBRARY_BASE_URL>/api/v1/library/2026-00123
Authorization: Bearer <LIBRARY_SERVICE_JWT>
Accept: application/json
```

Example successful response (illustrative values; actual values come from the Library database):

```json
{
  "id": 12,
  "studentId": "2026-00123",
  "status": "NOT_CLEARED",
  "studentVerified": true,
  "manualHold": false,
  "holdNote": null,
  "openIssues": 1,
  "unpaidTotal": 500,
  "updatedAt": "2026-12-03T01:00:00.000Z"
}
```

`status` is `CLEARED` only if there is no manual hold, no unresolved lost/damaged issue, and no unpaid penalty. If Library cannot be reached, the caller must treat clearance as **unknown**, never assume the student is cleared.

### Recommended call: read a student's penalties

```http
GET <LIBRARY_BASE_URL>/api/v1/penalties?studentId=2026-00123
Authorization: Bearer <LIBRARY_SERVICE_JWT>
Accept: application/json
```

Example response shape:

```json
[
  {
    "id": 4,
    "damageId": 2,
    "bookId": "BK-0003",
    "studentId": "2026-00123",
    "penaltyType": "LOST",
    "amount": 500,
    "paymentStatus": "UNPAID",
    "paidAt": null,
    "createdAt": "2026-12-03T01:00:00.000Z"
  }
]
```

## 4. How a partner group gets permission to call Library

Library issues a separate `SERVICE` account for each calling module (for example `registrar-svc` and `clinic-svc`). A Library administrator creates the account through the protected admin endpoint. Share that module's username and password privately with its designated developer; do not commit them to GitHub or put them in frontend code.

First, an existing Library administrator signs in and creates the caller account:

```http
POST <LIBRARY_BASE_URL>/api/v1/users
Authorization: Bearer <LIBRARY_ADMIN_JWT>
Content-Type: application/json

{
  "username": "registrar-svc",
  "password": "<LONG_RANDOM_PASSWORD>",
  "role": "SERVICE",
  "fullName": "Registrar module service account"
}
```

The caller then signs in using its own server-side backend (not the browser):

```http
POST <LIBRARY_BASE_URL>/api/v1/auth/login
Content-Type: application/json

{
  "username": "registrar-svc",
  "password": "<PASSWORD_SHARED_PRIVATELY>"
}
```

Library returns:

```json
{
  "token": "<JWT>",
  "tokenType": "Bearer",
  "expiresIn": "8h",
  "user": {
    "id": 3,
    "username": "registrar-svc",
    "fullName": "Registrar module service account",
    "role": "SERVICE"
  }
}
```

The caller caches the token securely until near expiry, then logs in again. It sends the token in the `Authorization` header on each protected request. Credentials and tokens belong only on the calling module's backend, never in public frontend JavaScript.

### Copyable cURL example

```bash
# 1. Sign in. Save the returned token securely in the caller's backend.
curl -X POST "$LIBRARY_BASE_URL/api/v1/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"username":"registrar-svc","password":"YOUR_PRIVATE_PASSWORD"}'

# 2. Use the returned token to request clearance.
curl "$LIBRARY_BASE_URL/api/v1/library/2026-00123" \
  -H "Authorization: Bearer YOUR_RETURNED_TOKEN" \
  -H "Accept: application/json"
```

## 5. Expected errors and caller behavior

| HTTP status | Meaning | Caller behavior |
|---|---|---|
| `200` | Request succeeded | Read the JSON response |
| `400` | Invalid student ID or request | Correct the input; do not retry unchanged |
| `401` | Missing, invalid, or expired JWT | Sign in again once; if still rejected, report an auth/configuration issue |
| `403` | Token is valid but role is not allowed | Ask Library admin to check that the account is `SERVICE` |
| `404` | No Library record for that student | Treat as no record; do not assume cleared |
| `503` | Library or its database is unavailable | Treat result as unknown and retry later according to the caller's policy |

Library API errors use `application/problem+json` with fields such as `type`, `title`, `status`, `detail`, and optional `errors`.

## 6. What Library needs to call Registrar (outbound integration)

Library is also an API consumer. Its current Registrar adapter (`server/integrations/registrar.js`) is designed to:

1. Send `POST /api/v1/auth/login` to Registrar using a Registrar-issued service credential.
2. Read the returned JWT (`token`, or `accessToken` / `access_token`).
3. Send `GET /api/v1/students` with `Authorization: Bearer <REGISTRAR_JWT>`.
4. Match the returned `studentNumber` to the Library's `studentId`.

Current Registrar ZIP inspection found these constraints:

- Its login currently accepts only accounts with role `Admin` or `Registrar`; it does not currently accept a `SERVICE` role.
- Its student controller is protected for roles `Admin` and `Registrar`.
- `GET /api/v1/students/{id}` expects an integer database ID, not the student number.
- `GET /api/v1/students` returns the student list, which the current Library adapter filters by `studentNumber`.

Therefore the two groups must agree to provision a dedicated least-privilege Registrar-side account accepted by the current Registrar code, or update Registrar to support a read-only service role and a lookup by student number. Do not use a personal administrator account as a permanent integration credential if a restricted service account can be added.

Library environment variables for the outbound connection (set on the Library server/host, never in Git):

```env
REGISTRAR_MODE=live
REGISTRAR_BASE_URL=https://<REGISTRAR-OR-GATEWAY-URL>
REGISTRAR_LOGIN_PATH=/api/v1/auth/login
REGISTRAR_LOOKUP_STYLE=list
REGISTRAR_LOOKUP_PATH=/api/v1/students
REGISTRAR_HEALTH_PATH=/health
REGISTRAR_USERNAME=<LIBRARY-SERVICE-USERNAME-ON-REGISTRAR>
REGISTRAR_PASSWORD=<PRIVATE-PASSWORD>
REGISTRAR_TIMEOUT_MS=3000
REGISTRAR_RETRIES=1
REGISTRAR_OFFLINE_POLICY=allow_unverified
```

The `list` lookup style matches the Registrar repository currently provided. The adapter also supports `by-number`, but do not enable it until Registrar actually implements and documents `/api/v1/students/by-number/{studentNumber}`.

## 7. API Gateway and deployment details

- If the class provides a Gateway, the groups must agree on its public base URL and route mapping (for example, a Gateway prefix that forwards to the Library service). The Gateway must forward the HTTP method, path, query string, JSON body, and `Authorization` header without breaking them.
- If there is no class Gateway yet, the groups can test against each other's deployed service URLs directly and record **“direct connection; no shared gateway provided”** in their agreements log. Confirm with the instructor that this satisfies the required gateway wording before the final showcase; the assignment says the real call must go through the agreed API Gateway.
- The Library public URL is not known until deployment is completed. Update this document and README with the actual URL after deployment.
- Never publish `.env`, passwords, JWT secrets, database URLs, or live tokens in the repository, screenshots, or technical paper.

## 8. Agreement log entries to complete together

| Date | Caller | Callee | Purpose / endpoint | Gateway route | Auth agreed | Offline behavior | Approved by |
|---|---|---|---|---|---|---|---|
| To agree | Registrar | Library | `GET /api/v1/library/{studentId}` | To agree | Library-issued `SERVICE` account | Treat clearance as unknown; retry later | To agree |
| To agree | Library | Registrar | `POST /api/v1/auth/login`, then `GET /api/v1/students` | To agree | Registrar-issued integration account | Save unverified with warning, or reject with `503` per agreed policy | To agree |
| To agree | Clinic | Library (optional) | `GET /api/v1/library/{studentId}` | To agree | Library-issued `SERVICE` account | Treat clearance as unknown | To agree |

These rows are templates, not proof that the groups have approved or tested the connections. Fill in the real dates, names, gateway route, contract versions, and credentials handoff method after the meeting.

## 9. Pre-integration checklist

- [ ] Library is deployed and its public base URL is known.
- [ ] `GET /api/v1/health` returns `200` and reports the database as up.
- [ ] `/docs` and `/openapi.yaml` are reachable on the deployed site.
- [ ] A separate `SERVICE` account exists for each partner that needs to call Library.
- [ ] Partner backend has logged in and successfully called `GET /api/v1/library/{studentId}`.
- [ ] Registrar has provided a dedicated account and Library has successfully verified a real student through Registrar.
- [ ] The agreed Gateway route is used for the required showcase integration call.
- [ ] Both sides have tested unauthorized access and the partner-offline case.
- [ ] Final endpoint, auth, identifier, Gateway and fallback agreements are recorded in `docs/integration.md`.

---

**Contract reminder:** If an endpoint or response changes, update `server/openapi.yaml`, this handoff guide, and the agreements log together. The OpenAPI file is the authoritative technical contract.
