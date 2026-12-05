# Showcase Guide, Checklist and Paper Map

## Before each visit (30 min slot)
Print the right rubric + routing slip. Open: live site (wake it up first), `/docs`, GitHub repo, Actions tab, the paper. Have a Registrar service account ready, or say plainly that the Registrar link is offline. All members present.

## Demo script (15 to 20 min)
1. **Live site**: sign in as `librarian`. Record a borrowing, edit its title/due date, then mark it returned.
2. Report a book **lost** or **damaged** -> a penalty appears -> edit the issue amount -> mark the penalty paid (or waive it as admin) and show the student becomes **Cleared**.
3. **Roles**: sign out, sign in as `librarian`; show **Accounts is not in the menu**, and that edit works while Delete/Waive actions are hidden. In Swagger, show `GET /users` and `DELETE /books/{id}` return **403** for a librarian token and work for admin.
4. **Swagger UI** (`/docs`): Authorize, Try it out on `GET /library`, a `POST` with a bad body (400) and an unknown id (404). Show the row in the database changing (Render dashboard or psql).
5. **Integration**: in Swagger call `GET /integration/status` and `GET /integration/registrar/students/{studentId}`; then break `REGISTRAR_BASE_URL` (or stop Registrar) and show the offline behaviour (503 / "not verified", never invented data).
6. **Pipeline**: Dockerfile, workflow file, green runs in Actions, explain push -> test -> deploy hook -> live version = commit SHA. Name the host and the env vars.

## Questions everyone must be able to answer (rubric criteria)
- **Architecture**: Layers? (browser, gateway, routes, services, repositories, Postgres.) Style and why? (modular monolith + REST; simplest that meets scope.) What if Registrar is offline? (timeout, retry, cache, policy.)
- **API**: Why `/api/v1`? (versioning; breaking changes go to v2.) Error format? (problem+json.) How do you know openapi.yaml is right? (`npm run check` in the pipeline.)
- **Security**: Where is the token kept and how is it sent? How are passwords stored? Why is `.env` not in Git? How is a role enforced? (middleware on the server.) Why is clearance derived, not stored?
- **DevOps**: What happens from `git push` to the live site? Which env vars? Why does the deploy job `need` the test job?
- **Design** (UI/UX visit): why each screen is laid out as it is, what changed after testing, what you would improve, which modules you compared with.
- **Say plainly** what is not implemented: queue, cache, circuit breaker, structured logging, login rate limiting, real Finance payments.

## Checklist before submitting (instructions section K)
- [ ] Live URL opens on someone else's phone · [ ] README has live link + setup steps · [ ] Swagger UI works on the deployed API
- [ ] Login works and a second role is blocked · [ ] A real call to another module works (or documented honestly if offline)
- [ ] Dockerfile + workflow in repo · [ ] Latest Actions run green · [ ] `openapi.yaml` matches live API (`npm run check`)
- [ ] No `.env` or secret in the repo (check history too) · [ ] `main` protected, every member has their own commits via pull requests
- [ ] Six diagrams drawn by the group · [ ] Contribution table filled · [ ] Paper exported as PDF (15 to 25 pages)
- [ ] Three links in Classroom (repo, PDF, live site) · [ ] Rubrics printed per instructor + routing slip signed at every visit (by Dec 5)

## Team contribution record

| Member | Assigned role | Contribution |
|---|---|---|
| Flozer M. Mirabete | Backend | Backend development |
| Jb Pajarillo | Frontend | Frontend development |
| John Paul P. Arisga | Documentation | Project documentation |

For the final paper, add the specific tasks and files each member personally completed. Keep this record accurate to the work actually done.

## Paper map (write it yourselves, in your own words)
The paper is graded as your own work, so only write what you understand and can defend. Where to find the facts:
| Paper section | Source in this repo |
|---|---|
| 1 Introduction, 2 Objectives/Scope/Limitations | `README.md`, `docs/architecture.md` (bonus + not implemented), instructions sections B to D |
| 3 Technologies | `package.json`, `Dockerfile`, `render.yaml` |
| 4 System Architecture | `docs/architecture.md`, diagrams `01` to `03` |
| 5 Data Design | `docs/data-model.md`, `server/db/schema.sql`, diagram `05` |
| 6 API Design | `server/openapi.yaml`, `server/routes/index.js`, error format |
| 7 Security Design | `docs/architecture.md` security table, `server/middleware/auth.js` |
| 8 Integration Design | `docs/integration.md`, `server/integrations/registrar.js`, diagram `07` |
| 9 Deployment and DevOps | `docs/deployment.md`, workflow file, diagram `04` |
| 10 Testing and Quality | `test/`, `scripts/`, a screenshot of green Actions |
| 11 Results | screenshots of the live system with captions, Swagger, Actions |
| Appendices | full `server/openapi.yaml`, contribution table (each member, what they built, which files) |
The starter diagrams in `docs/diagrams/*.mmd` are Mermaid sources: redraw them in your own tool (the instructions say drawn by your group) and make sure they match the system you actually deploy.
