# Vehicle Maintenance Tracker

A car owner records every job done to their car — cost, mileage, shop, notes, the parts and
fluids involved — and sees at a glance what needs attention, through an interactive X-ray-style
3D car.

Service life is **calculated on read** from your records, never stored: a component turns
*Due soon*, *Overdue* or *Needs repair* the moment the numbers say so, and logging the job that
fixes it turns it green again.

**One command runs everything.** Docker is the only requirement:

```bash
docker compose up --build
```

Then open <http://localhost:3000> and click **Explore demo**.

![The garage: an X-ray car with the tires and brake fluid overdue, suspension flagged for repair, battery and engine oil due soon, and transmission with no history](docs/screenshots/garage.png)

## Contents

- [Run it](#run-it)
- [What you get](#what-you-get)
- [How it works](#how-it-works)
- [The 5-minute walkthrough](#the-5-minute-walkthrough)
- [Testing](#testing)
- [Spec-Driven Development](#spec-driven-development)
- [Trade-offs](#trade-offs)
- [Security](#security)
- [Deployment notes](#deployment-notes)
- [Skills and AI tooling](#skills-and-ai-tooling)
- [Local development](#local-development)
- [Project layout](#project-layout)
- [Docs](#docs)
- [Not built (deliberately)](#not-built-deliberately)

## Run it

### Requirements

- Docker with Compose v2. Nothing else: no .NET SDK, no Node, no database, no `.env` file.
  The images are built from `mcr.microsoft.com/dotnet/sdk:11.0`, `mcr.microsoft.com/dotnet/aspnet:11.0`,
  `node:26-alpine` and `postgres:19`.

### Start

```bash
git clone https://github.com/edorguez/vehicle-maintenance-tracker.git
cd vehicle-maintenance-tracker
docker compose up --build
```

The first run builds both images (a few minutes); later runs start in seconds.

### When it is healthy

The three services start in order and Compose waits for each health check before starting the
next: `db` (`pg_isready`) → `api` (`GET /health/ready`, which also opens the database) → `web`
(an HTTP fetch of `/`). Three containers, all `(healthy)`:

```console
$ docker compose ps
NAME                                SERVICE   STATUS                        PORTS
vehicle-maintenance-tracker-db-1    db        Up 5 minutes (healthy)        127.0.0.1:5432->5432/tcp
vehicle-maintenance-tracker-api-1   api       Up About a minute (healthy)   127.0.0.1:8080->8080/tcp
vehicle-maintenance-tracker-web-1   web       Up 5 minutes (healthy)        127.0.0.1:3000->3000/tcp
```

When the web container prints `✓ Ready`, open:

| URL | What |
|-----|------|
| <http://localhost:3000> | the app |
| <http://localhost:3000/api/v1/status> | `{"status":"ok","version":"..."}` — proves the web → API rewrite works |
| <http://localhost:8080/scalar> | the API reference, generated from `/openapi/v1.json` |
| <http://localhost:8080/health/live>, `/health/ready` | liveness and readiness |

Every port is published on `127.0.0.1` only; the database is not reachable from another machine.

### Demo login

The API applies migrations and seeds the demo account on startup (`Demo__Enabled=true` in
`compose.yaml`).

| Field | Value |
|-------|-------|
| Email | `demo@vehicle-maintenance-tracker.app` |
| Password | `Demo!2345` |

The login page's primary button, **Explore demo**, signs in with those credentials in one click.

The demo account owns a 2019 Toyota Corolla "Daily" at 52,300 mi with 10 service records, an open
suspension issue and three renewals. On a fresh database it shows **all five health states at
once**: Needs repair — suspension; Overdue — tires and brake fluid; Due soon — battery and engine
oil; No data — transmission; Good — engine, brakes, steering, exhaust, coolant, transmission fluid
and washer fluid. Its paperwork adds an Overdue Inspection renewal and a Due soon Insurance
renewal, and its costs read $2,147.00 all time and $863.00 over the last 12 calendar months. All
seeded dates are relative to the day the volume was created, so the statuses stay meaningful
instead of drifting.

### Reset

The demo account is shared and mutable: log a service and the car stays green. To get the fresh
seed back, delete the database volume:

```bash
docker compose down -v     # stop and remove containers, the database volume and the key volume
docker compose up --build  # a new volume, a new seed
```

Seeding is idempotent and only runs when the demo account is missing, so it never resurrects
records you deleted. The five-status guarantee applies to a **fresh volume** only.

## What you get

| | |
|---|---|
| ![Login page: an animated car outline and the Explore demo action](docs/screenshots/login.png) | **Sign in / register.** Email and password, one-click demo, and an animated SVG car outline. |
| ![The component drawer for tires: status, last service, due, spend, history and actions](docs/screenshots/component-drawer.png) | **The component drawer.** Click a part on the car or a row in the list: status, last service, due, spend on jobs including it, its history, and Log service / Report a problem / Edit interval. |
| ![History: ten records newest first with filters](docs/screenshots/history.png) | **History.** Every record newest first, filters by component, category and date range (kept in the URL), edit and delete behind a confirmation. |
| ![Costs: all-time and 12-month totals, category bars and a monthly chart](docs/screenshots/costs.png) | **Costs.** Service-record totals by category and by calendar month. Renewal costs are tracked on Paperwork and never counted here. |
| ![Paperwork: three renewals with statuses](docs/screenshots/paperwork.png) | **Paperwork.** Insurance, registration, inspection and warranty expiry dates with Good / Due soon / Overdue status. |

The parts/fluids pill switches both the 3D emphasis and the panel below; untracked parts (seats,
radio, body) keep their history and stay selectable. Everything the car can do is also a keyboard
operable list, so the 3D stage is never the only route to a feature.

## How it works

```
Browser ──> web (Next.js :3000) ──/api/* rewrite──> api (ASP.NET Core :8080) ──> db (PostgreSQL :5432)
```

- **One origin.** The browser only talks to `localhost:3000`; Next.js rewrites `/api/*` to the API
  container. No CORS anywhere, and the session cookie can be `SameSite=Strict` + `HttpOnly`
  because it never crosses a site boundary.
- **Backend layers.** `Api → Application → Domain`, plus `Infrastructure → Application, Domain`.
  Domain has no package references at all; `Api` references Infrastructure only to wire
  dependency injection. Aggregates are `Vehicle` (with interval overrides and issues),
  `ServiceRecord` and `Renewal`; value objects `Money`, `Mileage`, `ServiceInterval`; the health
  rules live in the pure `HealthCalculator`. Use cases are plain classes — no MediatR — and the
  repositories are hand-written per aggregate, plus one for health and one for cost stats; there
  is no generic repository.
- **Status is derived.** `GET /vehicle/health` issues a fixed set of queries — the vehicle, every
  service entry with the components it covered, the issues, the interval overrides and the
  renewals — then picks each component's latest service point in memory and evaluates all 16
  catalog keys (an untracked key has no interval, so it gets no status). Nothing caches a status,
  so no screen can show a stale one.
- **Ownership is implicit.** No endpoint accepts a vehicle or user id; it comes from the signed-in
  account's cookie, and a record belonging to another account is indistinguishable from a missing
  one (404).
- **Unsafe methods need `X-CSRF: 1`.** The browser client adds it once; a missing header is a 403
  ProblemDetails, before the rate limiter spends a permit.
- **Startup** applies EF Core migrations and seeds the demo account, so a reviewer with a clean
  clone never runs a migration step.

The full contract is in [`docs/api.md`](docs/api.md); the rules, the catalog and the seed are in
[`docs/domain.md`](docs/domain.md).

## The 5-minute walkthrough

The video script lives in [`docs/demo-script.md`](docs/demo-script.md). This is the same table:

| Time | Show | Say |
|------|------|-----|
| 0:00–0:30 | Login page | The problem, and the idea: see your car's health, keep every job |
| 0:30–2:30 | Explore demo, sweep, rotate, hover, click tires, log a service, red → green, untracked parts, fluids pill, history, costs, Inspection paperwork | The reviewer path from SPEC.md |
| 2:30–3:30 | Folder structure, HealthCalculator and its tests, one integration test | Architecture and why status is calculated, not stored; costs use service records only |
| 3:30–4:30 | SPEC.md, tasks, OpenCode session, a review finding | Spec Driven Development: what you decided, what AI did, what you caught and fixed |
| 4:30–5:00 | `docker compose up`, the green GitHub Actions run | Trade-offs, next steps (Vercel + AWS, multi-car, AI-assisted entry) |

To rehearse without a video, follow that path in the running app: **Explore demo** → the
diagnostic sweep colours the parts and fluids in front-to-back order (the shell keeps its scan
look) → drag to rotate, scroll to zoom, hover a part for its name and status → click the red tires
(May 2026, 45,200 mi) → **Log service** → save → the tires turn green and the cost totals count up
→ switch to **Fluids** → **History** → **Costs** → **Paperwork**.

## Testing

```bash
# Backend: unit + integration (integration tests start a real PostgreSQL in a container)
dotnet test backend/VehicleMaintenanceTracker.slnx        # 382 tests, 0 skipped
./scripts/check-domain-coverage.sh                        # domain line coverage, threshold 90%

# Web: unit, component and end-to-end (e2e needs the compose stack running)
pnpm -C web test                                          # 356 tests
pnpm -C web e2e                                           # 6 Playwright flows
```

| Level | What it proves | Tooling |
|-------|----------------|---------|
| Domain unit | The health rules at every boundary (0.8, 1.0), miles-only, months-only, month ends, issues overriding, untracked components | xUnit |
| Integration | Every endpoint: success, unauthenticated, missing CSRF, validation, another account's data returning 404; cookie and session survival across an API restart; the seeded demo statuses and totals | `WebApplicationFactory` + Testcontainers (real PostgreSQL, never in-memory) |
| Component | Log form validation, the component panel states, cache invalidation after a mutation | Vitest + Testing Library |
| End-to-end | Demo reviewer path, register + onboarding, report and clear a problem, reload, API restart, sign-out | Playwright, `reducedMotion: 'reduce'`, driven through the list, never the canvas |
| Accessibility | Axe on every route plus the drawer and the log-service dialog, a keyboard pass of the reviewer path, Lighthouse accessibility ≥ 95 | `pnpm -C web a11y` |

Domain line coverage is 93.49% (632/676 lines) against a 90% threshold, enforced by
[`scripts/check-domain-coverage.sh`](scripts/check-domain-coverage.sh). Nothing is skipped and no
assertion is weakened; [`docs/security-review.md`](docs/security-review.md) records mutation
checks that break each security control on purpose to prove the tests fail.

GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs seven jobs on every
pull request and on `main`: Backend (build with warnings as errors, format, tests, coverage), Web
(lint, typecheck, tests, build), Compose and generated client (starts the stack, curls the
skeleton, fails on a stale client), End-to-end (Playwright against a fresh stack), Accessibility
(`pnpm -C web a11y` against a fresh stack: axe on every route and overlay, Lighthouse on `/login`
and `/history`, the keyboard path and the 390/900/1440 px checks), Dependencies (NuGet vulnerable
packages and `pnpm audit --audit-level high`) and Secret history (the pinned gitleaks version over
the pull request and, on `main`, the merged history). Third-party actions are pinned by commit SHA.

The committed API client (`web/src/lib/api`) is generated from the running API's
`/openapi/v1.json`; `pnpm -C web gen:api:check` fails CI when it drifts from the contract.

## Spec-Driven Development

The project was built spec-first, and the artifacts are in the repository:

| Artifact | Role |
|----------|------|
| [`SPEC.md`](SPEC.md) | Approved scope: user stories US-1…US-13, screens, stack with exact versions, architecture, commands, testing and security requirements, out-of-scope list. Behavior changes need a spec change first. |
| [`DESIGN.md`](DESIGN.md) | Design direction: the "diagnostic bay" palette, type, layout, 3D art direction, the motion table, accessibility bar. |
| [`docs/domain.md`](docs/domain.md) | Rules CI can test: the 16-key component catalog, health and renewal rules, invariants, the data model, the exact demo seed and its expected statuses and totals. |
| [`docs/api.md`](docs/api.md) | The HTTP contract, fixed before the endpoints were written. |
| [`tasks/plan.md`](tasks/plan.md), [`tasks/todo.md`](tasks/todo.md) | Phases, dependency order, checkpoints, and one task at a time with acceptance criteria and a verification command. |
| [`CONSTRAINTS.md`](CONSTRAINTS.md) | The quality bar: a task is done only when every applicable line holds, and a threshold is never lowered silently. |
| [`docs/decisions.md`](docs/decisions.md) | Every decision worth defending, with the cost it accepts. |
| [`docs/security-review.md`](docs/security-review.md) | The review record, including findings, fixes and the residual risk left on purpose. |

The working loop: pick one task, load the matching skills, write the failing domain test first,
implement, run the gates below, tick the task, commit. Checkpoints at Tasks 4, 5, 10, 15, 21, 27
and 32 stopped the build for owner approval. The plan asks for a review by a model that did not
write the latest changes; Task 30 in [`tasks/todo.md`](tasks/todo.md) records that the
single-model rule (`AGENTS.md` rule 10) forced a deviation there.

Quality gates before every commit (`CONSTRAINTS.md`):

```bash
dotnet build backend/VehicleMaintenanceTracker.slnx -warnaserror
dotnet format backend/VehicleMaintenanceTracker.slnx --verify-no-changes
dotnet test backend/VehicleMaintenanceTracker.slnx
pnpm -C web lint && pnpm -C web typecheck && pnpm -C web test && pnpm -C web build
```

## Trade-offs

The short version of [`docs/decisions.md`](docs/decisions.md):

| Decision | Why | What it costs |
|----------|-----|---------------|
| Health and renewal status calculated on read | Nothing can go stale or disagree with the records | Recalculated per request — trivial at one user per vehicle |
| Cookie auth through the Next.js `/api` rewrite | `HttpOnly` cookie, same origin, no tokens in JavaScript, no CORS | A future mobile client would need token auth |
| PostgreSQL only, no MongoDB or Redis | The data is relational and small; there is no measured caching need | Does not demo NoSQL |
| A procedural 3D car built from three.js geometry | Every component is addressable in one map of key → meshes, with no asset licensing | Stylized, not photorealistic |
| Light DDD with plain use-case classes | Shows the boundaries without ceremony | No mediator pipeline, no generic repository |
| Migrate and seed on API startup | One-command run for a reviewer | A real deployment wants a separate migration step |
| At most one car per account (unique index on `owner_id`) | Owner's scope for V1 | Multi-car needs the index dropped and ids in the routes |
| Untracked components stay selectable in 3D and the list | The car and the list never disagree about what exists | They show "Untracked", not a health estimate |
| The demo account is shared and mutable | One-command deterministic data without sign-up | Unsuitable for a public instance without per-visitor reset |
| TypeScript 6.0.3, ESLint 9, React 19.3.x | Peer dependency limits of `typescript-eslint`, `eslint-config-next` and React Three Fiber 9 | Pinned behind the newest until that toolchain catches up |
| .NET 11 (STS) rather than .NET 10 (LTS) | The requested latest stack. STS is supported for two years, so .NET 11 (released 10 November 2026) ends support on 14 November 2028 — the same day as .NET 10 LTS | Two years of support, not three |
| Costs use the current UTC month plus the previous 11 | 12 buckets and the 12-month total stay mutually consistent | Not a rolling 365-day window |

Service intervals are maintenance **estimates**, not sensor readings: the UI says "Check your
owner's manual" wherever an interval is shown or edited.

## Security

All of it is written up in [`docs/security-review.md`](docs/security-review.md), including three
findings that were fixed and the risks left on purpose. The controls that matter:

- Identity with a `HttpOnly`, `SameSite=Strict` cookie (`Secure` over HTTPS), lockout after five
  failures, and per-account plus process-wide rate limits on every auth endpoint.
- `X-CSRF: 1` required on every unsafe method, enforced in middleware before the rate limiter.
- Ownership derived from the session on every query; another account's data returns 404.
- RFC 9457 ProblemDetails everywhere, with no stack traces; server-side validation is the boundary.
- `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` and
  `Content-Security-Policy: frame-ancestors 'none'` on every web route.
- No secrets in the repository: the database and demo credentials are labelled development
  defaults, `.env` files are ignored except `.env.example`, CI runs the pinned gitleaks version on
  every pull request and on `main`, and the release check scans the full history.

## Deployment notes

**This repository does not deploy anywhere.** `SPEC.md` scopes V1 to local Docker, so there is no
cloud configuration, no registry push and no hosted demo to point at. Running it is
`docker compose up --build` on your machine.

For an online deployment the following would be required first; several are listed as accepted
risk in `docs/security-review.md`:

1. **TLS everywhere**, with `Secure` cookies and HSTS. Prefer a `__Host-` cookie prefix.
2. **A server-side ticket store** (or security-stamp rotation on sign-out), so sign-out revokes a
   copied cookie; today the cookie is cleared locally and the ticket expires on its own.
3. **A shared rate-limit store.** The current limiter is in-process and correct for the single
   process this stack runs; it is not correct across replicas.
4. **The demo account disabled or reset per visitor.** It is shared and mutable by design.
5. **A broader Content-Security-Policy.** V1 ships exactly the header `SPEC.md` mandates.
6. **A separate migration step** instead of migrating and seeding at startup, plus managed
   PostgreSQL with backups, secrets from a secret manager, and an image registry.

## Skills and AI tooling

The agent setup is part of the repository, and only the **configuration** is published here —
third-party skill bodies are not redistributed:

- [`opencode.json`](opencode.json) pins the model (`opencode-go/deepseek-v4.1-flash`) and the
  `chrome-devtools-mcp@1.16.0` browser tool, with an isolated browser profile and telemetry off.
- [`AGENTS.md`](AGENTS.md) maps each kind of work to the skills that govern it and sets its
  working rules: one task from `tasks/todo.md` at a time, verify with real commands and show their
  output, and stop at every checkpoint for the owner. Skipping, deleting or weakening a test is
  forbidden by `SPEC.md` > Boundaries, and `CONSTRAINTS.md` forbids lowering a threshold or
  silencing a check without the owner's approval.
- [`scripts/setup-skills.sh`](scripts/setup-skills.sh) installs the reviewed skills from five
  upstream repositories at **pinned commits** into `.agents/skills/`, which is git-ignored; the
  pins are recorded in `skills-lock.json`.
- [`docs/skill-sources.md`](docs/skill-sources.md) lists the sources, the selected skill names and
  each license. Upstream license notices are copied into `.agents/licenses/`.
- [`skills-lock.json`](skills-lock.json) is the lockfile: another machine runs
  `./scripts/setup-skills.sh` and gets the same reviewed revisions. There are no automatic updates;
  an update means reviewing the upstream diff, bumping the commit, regenerating the lockfile and
  re-running the gates.
- [`START-HERE.md`](START-HERE.md) is the setup and build-loop guide used to start the project.

## Local development

Run the database in Docker and the app on your machine, with hot reload:

```bash
# Toolchain: .NET 11 SDK (global.json pins 11.0.101), Node 26 LTS, pnpm 12.28.0
docker compose up -d db
dotnet run --project backend/src/VehicleMaintenanceTracker.Api      # http://localhost:5244
pnpm -C web install
API_INTERNAL_URL=http://localhost:5244 pnpm -C web dev              # http://localhost:3000
```

`dotnet run` uses the API's `http` launch profile, so it listens on **5244** (`Properties/launchSettings.json`) rather than the container's 8080. `appsettings.Development.json` points the API at the compose database and enables the demo account, and the rewrites are fixed at start time, so the dev server needs `API_INTERNAL_URL` — with the default it would proxy to `http://localhost:8080` and answer 500.

Useful commands:

```bash
dotnet tool restore                                                  # pinned dotnet-ef
dotnet ef migrations add <Name> -p backend/src/VehicleMaintenanceTracker.Infrastructure \
  -s backend/src/VehicleMaintenanceTracker.Api
pnpm -C web gen:api                    # regenerate the committed client (needs the API running)
pnpm -C web gen:api:check              # fail if the committed client is stale
pnpm -C web a11y                       # axe, Lighthouse, keyboard and screenshot evidence
dotnet list backend/VehicleMaintenanceTracker.slnx package --vulnerable
pnpm -C web audit
gitleaks git --log-opts="--all" .
```

## Project layout

```
backend/
  VehicleMaintenanceTracker.slnx
  Directory.Build.props, Directory.Packages.props   # shared settings, central package versions
  src/VehicleMaintenanceTracker.Domain/             # entities, value objects, catalog, HealthCalculator
  src/VehicleMaintenanceTracker.Application/        # use cases, DTOs, repository interfaces
  src/VehicleMaintenanceTracker.Infrastructure/     # DbContext, configurations, migrations, Identity, seeding
  src/VehicleMaintenanceTracker.Api/                # endpoints, auth, ProblemDetails, composition root
  tests/VehicleMaintenanceTracker.Domain.Tests/
  tests/VehicleMaintenanceTracker.Api.IntegrationTests/
web/
  src/app/                                          # routes only
  src/features/<feature>/                           # auth, garage, history, costs, paperwork, settings
  src/features/garage/three/                        # procedural car, materials, camera rig
  src/components/ui/                                # shared primitives
  src/lib/                                          # generated API client, motion presets, formatting
  e2e/                                              # Playwright flows
docs/                                               # domain, api, decisions, demo script, security review, screenshots
tasks/                                              # plan.md, todo.md
scripts/                                            # skills setup, domain coverage gate
compose.yaml, .env.example, .github/workflows/ci.yml
```

## Docs

| File | Contents |
|------|----------|
| [`SPEC.md`](SPEC.md) | Scope, stack, architecture, commands, testing and security requirements |
| [`DESIGN.md`](DESIGN.md) | Visual direction, tokens, layout, 3D art direction, motion table, accessibility |
| [`docs/domain.md`](docs/domain.md) | Component catalog, health and renewal rules, invariants, data model, demo seed |
| [`docs/api.md`](docs/api.md) | The v1 HTTP contract |
| [`docs/decisions.md`](docs/decisions.md) | Architecture decisions and their accepted costs |
| [`docs/security-review.md`](docs/security-review.md) | Security and code review: bounds, findings, mutations, residual risk |
| [`docs/demo-script.md`](docs/demo-script.md) | The 5-minute video outline |
| [`docs/release-checklist.md`](docs/release-checklist.md) | The release check: clean clone, secret-history scan, version re-check and the owner's sign-off steps |
| [`docs/skill-sources.md`](docs/skill-sources.md) | Reviewed skill sources, pins and licenses |
| [`CONSTRAINTS.md`](CONSTRAINTS.md) | The quality bar every commit must clear |
| [`tasks/plan.md`](tasks/plan.md), [`tasks/todo.md`](tasks/todo.md) | The plan and the task-by-task record |

## Not built (deliberately)

One account, one gasoline car; US units, USD and English only. Deferred by the approved spec:
fuel log, CSV export and receipt attachments, AI-assisted entry, multiple cars and EVs, MongoDB or
Redis, online deployment, metric units, other currencies, email reminders, password reset, and a
native mobile app. See [`SPEC.md`](SPEC.md) > Out of scope.

Service life is a generic maintenance estimate, not a measurement: check your owner's manual.
