# Spec: Vehicle Maintenance Tracker — V1

Status: **approved 2026-12-09**.
Companion documents: `DESIGN.md` (look and motion), `docs/domain.md` (rules and data), `docs/api.md` (contract), `CONSTRAINTS.md` (quality bar), `tasks/` (plan).

## Objective

A web app where a car owner records everything done to their car and sees at a glance what needs attention, through an interactive X-ray style 3D car.

**Context:** hiring challenge for a Senior Full-Stack role (Challenge, Project 3). The brief: *"track maintenance performed on their car, log details such as cost, record any kind of maintenance or job done to the vehicle, as well as anything else that is relevant to the vehicle."* Deliverables: public GitHub repo, descriptive README with run steps, 5-minute video.

**Priority order when trade-offs appear:**
1. Logging and reading maintenance works flawlessly (this is the brief).
2. Anyone can run it with one command.
3. Code quality the author can explain in an interview.
4. The 3D and motion experience.

**User:** a US car owner (miles, USD, English). An account has at most one gasoline car; a new account has none until onboarding.

## User stories and acceptance criteria

| ID | Story | Accepted when |
|----|-------|---------------|
| US-1 | Try the app without signing up | "Explore demo" on the login page opens a seeded garage in one click |
| US-2 | Create an account and sign in | Register, sign in, sign out; the session survives a page reload and an API restart |
| US-3 | Add my car | A new account is sent to onboarding and cannot reach the garage without a car |
| US-4 | Log any job | Date, mileage, title, category, cost, shop, notes, and zero or more components |
| US-5 | Correct mistakes | Edit and delete a record; records, health, component history and cost totals update |
| US-6 | See car health | Every tracked component shows Good, Due soon, Overdue, Needs repair or No data; untracked components show Untracked |
| US-7 | Explore the car in 3D | Rotate, zoom, hover (name and status), click (details); fully synced with the list below, including untracked components |
| US-8 | Switch Parts / Fluids | A pill switches both the 3D emphasis and the panel below |
| US-9 | Report a problem | Flagging a tracked component turns it Needs repair until a later service record covers it or the issue is deleted |
| US-10 | Tune intervals | Override miles and/or months per tracked component, and reset to default |
| US-11 | Keep paperwork | Track insurance, registration, inspection, warranty expiry dates |
| US-12 | Understand spending | All-time and last-12-calendar-month service-record totals, by category and by month |
| US-13 | Keep mileage current | Update the odometer from the header; statuses recalculate |

## Screens

| Route | Contents |
|-------|----------|
| `/login` | Email and password, "Explore demo" (primary), link to register, animated SVG car outline |
| `/register` | Display name, email, password |
| `/onboarding` | Make, model, year, current mileage; optional nickname, plate, VIN |
| `/garage` | 3D stage, Parts/Fluids pill, component panel, "Needs attention" rail, component drawer |
| `/history` | Timeline of records, filters (component, category, date range), edit, delete |
| `/costs` | Totals, by category, last 12 months |
| `/paperwork` | Renewals list with status; add, edit, delete |
| `/settings` | Car details, vehicle notes, service intervals |

"Log service" is reachable from every authenticated route once the account has a vehicle; onboarding has no vehicle yet. Every list has loading, empty and error states.

## Key flows

1. **Reviewer path (design for this):** login → Explore demo → diagnostic sweep reveals statuses → click the red tires → drawer shows history → Log service → save → tires turn green with a visible transition → cost totals update.
2. **New user:** register → onboarding → garage with all 13 tracked components "No data", untracked components "Untracked", and a "Log your first service" prompt.
3. **Problem report:** click suspension → "Report a problem" → turns Needs repair → log the repair → clears.

## Tech stack (versions checked 2026-12-08)

| Area | Choice |
|------|--------|
| Runtime | .NET 11 SDK, C# 15; Node 26 LTS; pnpm 12.28.0 |
| API | ASP.NET Core 11 Minimal APIs, built-in validation, built-in OpenAPI, Scalar.AspNetCore 3.4.4 |
| Data | EF Core 11.0.1, Npgsql.EntityFrameworkCore.PostgreSQL 11.0.0, EFCore.NamingConventions 11.0.0, PostgreSQL 19 |
| Auth | ASP.NET Core Identity 11.0.1 with HttpOnly cookie |
| Backend tests | xunit.v3 4.0.4, Microsoft.AspNetCore.Mvc.Testing 11.0.1, Testcontainers.PostgreSql 4.17.0, pinned coverage tool |
| Web | Next.js 16.5.1 (App Router), React 19.3.1, TypeScript 6.0.3, Tailwind CSS 4.3.5 |
| 3D | three 0.187.0, @react-three/fiber 9.8.2, @react-three/drei 10.7.9 |
| Motion | gsap 3.15.1, @gsap/react 2.1.2 |
| State and forms | @tanstack/react-query 5.108.7, zustand 5.1.0, react-hook-form 7.93.0, zod 4.6.7, @hookform/resolvers 7.0.12 |
| UI primitives | radix-ui 1.8.4 (unstyled, accessible dialog, tabs, select) |
| API client | @hey-api/openapi-ts 0.99.0, generated and committed |
| Web tests | vitest 5.1.2, @testing-library/react 16.3.3, @playwright/test 1.65.2, @axe-core/playwright 4.14.1, pinned Lighthouse CLI |
| Delivery | Docker, Docker Compose, GitHub Actions, pinned secret-history scanner |

**Deliberately not the newest** (record in `docs/decisions.md`):
- TypeScript 6.0.3, not 7: `typescript-eslint` and `eslint-config-next` require `<6.1.0`.
- ESLint 9.x, not 10: plugins inside `eslint-config-next` do not declare ESLint 10 support.
- React stays on 19.3.x: React Three Fiber 9 requires `<19.4`.

Before adding any package: confirm the latest compatible version in the registry, then pin it exactly. Re-check Next.js on or after 2026-12-15 (scheduled security release).

## Architecture

```
Browser ──> web (Next.js :3000) ──/api/* rewrite──> api (ASP.NET Core :8080) ──> db (PostgreSQL :5432)
```
- Same origin for the browser, so no CORS and a `SameSite=Strict` HttpOnly cookie.
- Backend layers: `Api → Application → Domain`, `Infrastructure → Application, Domain`. Domain has no package dependencies. `Api` references Infrastructure only for dependency injection wiring.
- Light DDD: aggregates `Vehicle` (including interval overrides and component issues), `ServiceRecord`, `Renewal`; value objects `Money`, `Mileage`, `ServiceInterval`; domain service `HealthCalculator`. Use cases are plain classes (no MediatR). One repository per aggregate; no generic repository.
- Health and renewal status are **calculated on read**, never stored.
- All application entities and Identity users use UUIDv7 identifiers. Calendar-day rules use UTC for V1.

## Commands

```bash
# Run everything (the only command a reviewer needs)
docker compose up --build            # web http://localhost:3000 , API docs http://localhost:8080/scalar
docker compose down -v               # reset data, including the demo account

# Local development
docker compose up -d db
dotnet run --project backend/src/VehicleMaintenanceTracker.Api
pnpm -C web install && pnpm -C web dev

# Backend
dotnet tool restore
dotnet build backend/VehicleMaintenanceTracker.slnx -warnaserror
dotnet test backend/VehicleMaintenanceTracker.slnx
dotnet format backend/VehicleMaintenanceTracker.slnx --verify-no-changes
dotnet ef migrations add <Name> -p backend/src/VehicleMaintenanceTracker.Infrastructure -s backend/src/VehicleMaintenanceTracker.Api

# Web
pnpm -C web lint && pnpm -C web typecheck && pnpm -C web test && pnpm -C web build
pnpm -C web e2e                      # needs the compose stack running
pnpm -C web gen:api                  # needs the API running
pnpm -C web gen:api:check            # fails if the committed client is stale

# Dependency and secret-history checks
dotnet list backend/VehicleMaintenanceTracker.slnx package --vulnerable
pnpm -C web audit
gitleaks git --log-opts="--all" .
```

## Project structure

```
backend/
  VehicleMaintenanceTracker.slnx
  Directory.Build.props, Directory.Packages.props   # shared settings, central versions
  src/VehicleMaintenanceTracker.Domain/            # entities, value objects, catalog, HealthCalculator
  src/VehicleMaintenanceTracker.Application/       # use cases, DTOs, repository interfaces
  src/VehicleMaintenanceTracker.Infrastructure/    # DbContext, configurations, migrations, Identity, seeding
  src/VehicleMaintenanceTracker.Api/               # endpoints, auth, ProblemDetails, composition root
  tests/VehicleMaintenanceTracker.Domain.Tests/
  tests/VehicleMaintenanceTracker.Api.IntegrationTests/
web/
  src/app/                         # routes only
  src/features/<feature>/          # auth, garage, history, costs, paperwork, settings
  src/features/garage/three/       # scene, car parts, materials, camera rig
  src/components/ui/               # shared primitives
  src/lib/                         # generated API client, motion presets, formatting
  e2e/
docs/                              # domain, api, decisions
tasks/                             # plan.md, todo.md
compose.yaml, .env.example, .github/workflows/ci.yml, README.md
```

## Docker requirements

- `docker compose up --build` works on a clean clone with **no `.env` file** and no local SDKs.
- Multi-stage builds, non-root runtime users, `.dockerignore` for both images.
- Images: `mcr.microsoft.com/dotnet/sdk:11.0`, `mcr.microsoft.com/dotnet/aspnet:11.0`, `node:26-alpine`, `postgres:19`.
- Health checks with `depends_on: condition: service_healthy`. The aspnet image has no `curl`; install it or provide another check.
- Publish ports on `127.0.0.1` by default; the database is not exposed beyond the local machine.
- **PostgreSQL 18+ images:** mount the volume at `/var/lib/postgresql`, not `/var/lib/postgresql/data`.
- **Node 25+ has no Corepack:** `npm install -g pnpm@12.28.0` in the web image.
- **Next.js rewrites are fixed at build time:** pass `API_INTERNAL_URL=http://api:8080` as a build argument; default `http://localhost:8080` for local dev.
- Persist ASP.NET Data Protection keys in a volume, so sessions survive restarts.
- The API applies migrations and seeds the demo account on startup (`Demo__Enabled=true`).

## Code style

```csharp
// Domain: pure, deterministic, no framework types. Time is passed in.
public static class HealthCalculator
{
    private const double DueSoonThreshold = 0.8;

    public static ComponentHealth Evaluate(
        ServiceInterval interval, ServicePoint? last, bool hasOpenIssue,
        int currentMileage, DateOnly today)
    {
        if (hasOpenIssue) return new(HealthStatus.NeedsRepair, 0);
        if (last is null) return new(HealthStatus.NoData, null);

        var used = Math.Max(
            interval.MileageFraction(last, currentMileage),
            interval.TimeFraction(last, today));

        var status = used switch
        {
            >= 1.0 => HealthStatus.Overdue,
            >= DueSoonThreshold => HealthStatus.DueSoon,
            _ => HealthStatus.Good,
        };
        return new(status, Math.Clamp(1 - used, 0, 1));
    }
}
```

```tsx
// Web: typed props, server state from TanStack Query, UI state from zustand.
export function ComponentRow({ component }: { component: ComponentHealth }) {
  const select = useGarageStore((s) => s.select);
  const hover = useGarageStore((s) => s.hover);
  return (
    <button
      type="button"
      onClick={() => select(component.key)}
      onPointerEnter={() => hover(component.key)}
      onPointerLeave={() => hover(null)}
      onFocus={() => hover(component.key)}
      onBlur={() => hover(null)}
    >
      <span>{component.name}</span>
      <StatusBadge status={component.status} />
      <LifeBar value={component.lifeRemaining} status={component.status} />
    </button>
  );
}
```

- C#: file-scoped namespaces, nullable enabled, `sealed` by default, records for DTOs, `CancellationToken` on all async I/O, `TimeProvider` instead of `DateTime.Now`.
- TS: strict, no `any`, named exports (except Next.js route files), kebab-case files, PascalCase components.
- Comments explain *why*. Everything in the repo is in English.

## Testing strategy

| Level | What | Tooling |
|-------|------|---------|
| Unit (most) | Health rules and boundaries, value objects, invariants; web formatting, schemas, status mapping | xUnit, Vitest |
| Integration | Every endpoint: success, unauthenticated, CSRF, validation, and another user's data returns 404; cookie/session restart and security headers | WebApplicationFactory + Testcontainers (real PostgreSQL, never in-memory) |
| Component | Log form validation, component panel states, mutation cache invalidation | Testing Library |
| E2E (few) | Demo login; register + onboarding; log a service and see status change; sign-out; reload and API-restart session survival | Playwright with `reducedMotion: 'reduce'`, driven through the list, not the canvas |
| Accessibility | Axe on every route plus critical drawer/dialog; keyboard reviewer path; Lighthouse accessibility ≥95 | @axe-core/playwright, Lighthouse |

Domain logic is written test-first. Domain line coverage is enforced at ≥90%. Repeated E2E runs use unique accounts and reset state, never a mutable shared demo assertion. The five-status demo guarantee applies to a fresh database volume.

## Security requirements

- Ownership is derived from the signed-in user; never accept a vehicle or user id from the client. Foreign records return 404.
- Unsafe methods require header `X-CSRF: 1`; a missing or invalid header returns `403` ProblemDetails. No CORS policy is enabled.
- Passwords are 8–128 characters. Identity requires a digit, lowercase letter, uppercase letter and non-alphanumeric character. Failed login returns a generic message.
- Identity lockout (5 failures, 5 minutes) and rate limiting on all auth endpoints, including demo login.
- Validate on the server regardless of client validation. Errors use RFC 9457 ProblemDetails with no stack traces.
- Security headers on the web app: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Content-Security-Policy: frame-ancestors 'none'`.
- The auth cookie is HttpOnly, SameSite=Strict, and Secure when served over HTTPS.
- No secrets in the repo. Local database credentials and demo credentials are clearly marked development defaults. Release verifies the full Git history with a pinned secret scanner.

## Boundaries

- **Always:** follow the task order; write domain tests first; run the checks in `CONSTRAINTS.md` before committing; update this spec before changing behavior.
- **Ask first:** new dependency, schema change not in `docs/domain.md`, change to the API contract, dropping an acceptance criterion.
- **Never:** commit secrets; skip, delete or weaken tests to get green; use preview packages; add deferred features; present service-life estimates as sensor readings.

## Success criteria

- [x] A clean clone runs with `docker compose up --build` and the demo works with no setup
- [x] US-1 to US-13 pass
- [x] Demo data shows all five statuses
- [x] 3D stage holds about 60 fps for a 10-second idle sample on the recorded test laptop/browser, stays under 150 draw calls, and remains usable without WebGL and with reduced motion
- [x] All checks in `CONSTRAINTS.md` pass in CI or are owner-checked where CI cannot run them (3D frame rate, browser console, `/login` chunk inspection, the full no-WebGL pass)
- [x] README lets a stranger run, understand and evaluate the project
- [x] Owner approves the public repository, clean-machine result and 5-minute video

## Out of scope (deferred)

- Fuel log: stretch goal, only after every success criterion passes
- CSV export, receipt attachments: stretch goals
- AI-assisted entry: owner chose manual entry for V1
- Multiple cars, EV and hybrid: owner chose one gasoline car per account
- MongoDB, Redis: no workload that needs them at this scale
- Online deployment (Vercel, AWS): local Docker only for V1; described in the README
- Metric units, other currencies, email reminders, password reset, native mobile app

## Owner decisions (2026-12-09)

1. Repository and product name: Vehicle Maintenance Tracker; code namespaces use `VehicleMaintenanceTracker`.
2. Keep both the "Report a problem" flag (US-9) and Paperwork (US-11) in V1.
3. Accept the default intervals in `docs/domain.md` as generic service/inspection estimates; the UI must say "Check your owner's manual".
4. Omit the marketing-oriented `design-taste-frontend` skill.
5. Configure .NET 11, Node 26 and pnpm 12 globally using Homebrew and nvm.
6. Treat the six-day schedule as an estimate; quality and all acceptance criteria take precedence.
