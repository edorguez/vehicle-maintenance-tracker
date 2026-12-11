# Tasks: Vehicle Maintenance Tracker V1

Source: `tasks/plan.md`. Tick a box only after its verification passed. Full model ids belong in the **Model** field. Commands run from the repository root.

> Owner decision 2026-12-10: `opencode-go/deepseek-v4.1-flash` is the only model. The **Model** field on each task below is planning history.

## [x] Task 1: Backend solution skeleton

Create the four projects, two test projects, shared build settings, central package versions, pinned local `dotnet-ef` tool manifest, health live endpoint and the shared ProblemDetails setup.

**Acceptance criteria:**
- [x] Layer references match `SPEC.md`
- [x] `/health/live` returns 200
- [x] Warnings are errors
- [x] `dotnet tool restore` installs the pinned EF tool
- [x] Domain has no package dependencies

**Verification:** `dotnet build backend/VehicleMaintenanceTracker.slnx -warnaserror`; `dotnet test backend/VehicleMaintenanceTracker.slnx`
**Dependencies:** None
**Files likely touched:** `backend/VehicleMaintenanceTracker.slnx`, `backend/Directory.*.props`, `backend/src/*/*.csproj`, `backend/src/VehicleMaintenanceTracker.Api/Program.cs`, `.config/dotnet-tools.json`
**Scope:** M · **Model:** `opencode-go/glm-5.3`

## [x] Task 2: Web skeleton with design tokens

Next.js app with Tailwind theme, self-hosted fonts, lint, typecheck, Vitest, Testing Library and the `/api` rewrite.

**Acceptance criteria:**
- [x] Tokens from `DESIGN.md` exist once as CSS variables and are reused by UI and 3D
- [x] lint, typecheck, test and build pass
- [x] Exact versions are pinned
- [x] `gen:api` and `gen:api:check` scripts are configured with the pinned generator
- [x] No `any` or suppression comments

**Verification:** `pnpm -C web lint && pnpm -C web typecheck && pnpm -C web test && pnpm -C web build`
**Dependencies:** None
**Files likely touched:** `web/package.json`, `web/next.config.ts`, `web/src/app/globals.css`, `web/src/app/layout.tsx`, `web/vitest.config.ts`
**Scope:** M · **Model:** `opencode-go/deepseek-v4.1-flash`

## [x] Task 3: Docker Compose walking skeleton

Run db, api and web together; add DbContext, readiness check, status endpoint, OpenAPI and Scalar.

**Acceptance criteria:**
- [x] `docker compose up --build` is healthy with no `.env`
- [x] `GET localhost:8080/health/ready` returns 200
- [x] `GET localhost:3000/api/v1/status` returns 200 through the web rewrite
- [x] `/openapi/v1.json` and `/scalar` load
- [x] The initial generated API client is committed and `gen:api:check` passes
- [x] Docker rules in `SPEC.md` are followed, including localhost-only published ports and persisted Data Protection keys

**Verification:** `docker compose up --build -d --wait`; curl both URLs plus OpenAPI and Scalar; `pnpm -C web gen:api:check`; `docker compose down -v`
**Dependencies:** 1, 2
**Files likely touched:** `compose.yaml`, `backend/Dockerfile`, `web/Dockerfile`, `.env.example`, `VehicleMaintenanceTrackerDbContext`, status endpoint and test, generated client
**Scope:** M · **Model:** `opencode-go/deepseek-v4.1-flash`

## [x] Task 4: Continuous integration

GitHub Actions for backend, web, Compose build, dependency checks and secret scanning.

**Acceptance criteria:**
- [x] Runs on push and pull request
- [x] Fails on warnings, test failures, stale generated output, audit findings or secrets
- [x] Uses a private GitHub remote created before this task
- [x] Third-party Actions are pinned

**Verification:** A green run on GitHub in the private repository
**Dependencies:** 3
**Files likely touched:** `.github/workflows/ci.yml`
**Scope:** S · **Model:** `opencode-go/deepseek-v4.1-flash`

### Checkpoint after Task 4
- [x] Tests and builds pass
- [x] Clean clone runs; CI is green
- [x] Owner approves before continuing

## [x] Task 5: 3D car spike with fake data

Procedural X-ray car with one named group per catalog key, orbit, hover label, click selection, store and no-WebGL fallback.

**Acceptance criteria:**
- [x] Every part, fluid and untracked key in `docs/domain.md` is hoverable and selectable
- [x] The body shell is selectable without blocking smaller parts
- [x] Statuses come from a local fixture
- [x] Measured 10-second idle sample is about 60 fps and under 150 draw calls on the recorded laptop/browser
- [x] Unit test proves every catalog key has a mesh

**Verification:** Manual browser check with Chrome DevTools MCP screenshots and performance trace; `pnpm -C web test`
**Dependencies:** 2
**Files likely touched:** `web/src/features/garage/three/*`, `web/src/features/garage/store.ts`, `web/src/app/garage/page.tsx`
**Scope:** L (split shell and parts if needed) · **Model:** `opencode-go/kimi-k3.1-pro`

### Checkpoint after Task 5
- [x] Tests and builds pass
- [x] **3D go/no-go:** the car is good enough to continue or is simplified now
- [x] Owner approves before continuing

## [x] Task 6: Register, sign in, sign out API

Identity with cookie auth, UUIDv7 user ids, CSRF header, lockout, rate limit, ProblemDetails and the first migration. Scope is register/login/logout/me.

**Acceptance criteria:**
- [x] Register, login, logout and me endpoints in `docs/api.md` behave as documented
- [x] Missing CSRF returns 403; auth failures return 401, never a redirect
- [x] Password policy, lockout, rate limiting and cookie attributes are tested
- [x] Data Protection keys persist across an API restart
- [x] Integration tests cover success, failure, CSRF, ownership and duplicate email

**Verification:** `dotnet test backend/VehicleMaintenanceTracker.slnx`
**Dependencies:** 3
**Files likely touched:** `Infrastructure/Identity`, migrations, `Api/Endpoints/AuthEndpoints.cs`, tests
**Scope:** M · **Model:** `opencode-go/glm-5.3`

## [x] Task 7: Demo account sign-in API

Seed the demo user and add `/auth/demo`. The vehicle and history arrive in Tasks 9 and 17.

**Acceptance criteria:**
- [x] One call signs in
- [x] 404 when `Demo__Enabled=false`
- [x] Seeding twice creates nothing
- [x] Demo password is checked against the documented policy

**Verification:** `dotnet test backend/VehicleMaintenanceTracker.slnx`
**Dependencies:** 6
**Files likely touched:** `Infrastructure/Seeding`, `AuthEndpoints.cs`, tests
**Scope:** S · **Model:** `opencode-go/glm-5.3`

## [x] Task 8: Login and register screens

Forms, generated API client, route protection and "Explore demo". No animation yet.

**Acceptance criteria:**
- [x] Demo button reaches a signed-in page
- [x] Field errors from the API are shown
- [x] Signed-out users are sent to `/login`
- [x] Generated client is committed and `gen:api:check` passes

**Verification:** `pnpm -C web test`; `pnpm -C web gen:api:check`; manual flow in compose
**Dependencies:** 7
**Files likely touched:** `web/src/app/login`, `web/src/app/register`, `web/src/features/auth/*`, `web/src/lib/api/*`
**Scope:** M · **Model:** `opencode-go/glm-5.3`

## [x] Task 9: Vehicle API

Vehicle aggregate: create, read and update vehicle details. Odometer update arrives with the highest-record floor once records exist.

**Acceptance criteria:**
- [x] Vehicle invariants in `docs/domain.md` are enforced
- [x] Second vehicle returns 409
- [x] Ownership and CSRF tests pass
- [x] No `owner_id` is accepted from the client

**Review fixes:** rebased onto the current Task 6 branch (startup migrations), reused the shared unique-violation helper, and proved update persistence with a re-read test.

**Verification:** `dotnet test backend/VehicleMaintenanceTracker.slnx`
**Dependencies:** 6
**Files likely touched:** `Domain/Vehicles`, `Application/Vehicles`, Infrastructure configuration and migration, endpoints, tests
**Scope:** M · **Model:** `opencode-go/glm-5.3`

## [x] Task 10: Onboarding, app shell and sign-out

Onboarding form, header navigation, odometer update and a sign-out control that clears all user-scoped query caches.

**Acceptance criteria:**
- [x] Accounts without a car are sent to `/onboarding`
- [x] "Log service" appears on authenticated vehicle routes, not onboarding
- [x] Odometer updates from the header and health can refresh
- [x] Sign-out clears cached data before returning to `/login`
- [x] Login survives reload and an API restart in the compose stack

**Verification:** Component test; manual compose flow: login → reload → API restart → reload → sign-out
**Dependencies:** 8, 9
**Files likely touched:** `web/src/app/onboarding`, `web/src/components/shell/*`, odometer component, auth cache reset
**Scope:** M · **Model:** `opencode-go/glm-5.3`

### Checkpoint after Task 10
- [x] Tests and builds pass
- [x] Register → onboarding → garage and demo login work in Docker
- [x] Session survives reload and API restart; sign-out works
- [x] Owner approves before continuing

## [x] Task 11: Catalog and health rules (test-first)

Component catalog, ServiceInterval and HealthCalculator. Pure domain.

**Acceptance criteria:**
- [x] Every required test in `docs/domain.md` is written first and passes
- [x] No framework references in Domain
- [x] `GET /catalog` returns the catalog
- [x] Domain line coverage is at least 90%

**Review fixes:** capped the login password at 128 characters, matching registration, so an unauthenticated request cannot force unbounded password-hashing work (review finding H1).

**Verification:** `dotnet test backend/VehicleMaintenanceTracker.slnx` with the pinned coverage command and threshold
**Dependencies:** 9
**Files likely touched:** `Domain/Components/*`, Domain tests, `Api/Endpoints/CatalogEndpoints.cs`
**Scope:** M · **Model:** `opencode-go/glm-5.3`

## [x] Task 12: Create and list service records API

ServiceRecord aggregate with components, pagination, filters, deterministic ordering and odometer raising.

**Acceptance criteria:**
- [x] Zero components is valid
- [x] Higher mileage raises the odometer
- [x] Filters, pagination and ownership are tested
- [x] Filter validation and date inclusivity match `docs/api.md`

**Review fixes:** bounded paging offsets, race-safe odometer raising under concurrent creates, and deterministic component-key order.

**Verification:** `dotnet test backend/VehicleMaintenanceTracker.slnx`; regenerate client
**Dependencies:** 11
**Files likely touched:** `Domain/Records`, `Application/Records`, configuration and migration, endpoints, tests
**Scope:** M · **Model:** `opencode-go/glm-5.3`

## [x] Task 13: Read, update and delete record API

Finish record CRUD and mutation consistency.

**Acceptance criteria:**
- [x] Validation matches create
- [x] Another user's record returns 404
- [x] Updating to higher mileage raises the odometer; lowering or deleting never lowers it
- [x] Generated client is regenerated and committed

**Review fixes:** rate limits now use the browser address forwarded by the Next.js proxy instead of the web container, the safe session check has its own budget, and the web shows a retry instead of treating a failed session check as a sign-out.

**Verification:** `dotnet test backend/VehicleMaintenanceTracker.slnx`; `pnpm -C web gen:api:check`
**Dependencies:** 12
**Files likely touched:** `Application/Records`, endpoints, tests, generated client
**Scope:** S · **Model:** `opencode-go/glm-5.3`

## [x] Task 14: Log service form

Drawer or dialog available on every authenticated vehicle route, for create and edit.

**Acceptance criteria:**
- [x] All fields of US-4
- [x] Component multi-select grouped Parts, Fluids, Other
- [x] Invalid input is blocked with clear field messages
- [x] Record mutations invalidate records, health, vehicle, component history and costs

**Verification:** Component tests; manual save and edit
**Dependencies:** 10, 13
**Files likely touched:** `features/history/log-service-form.tsx`, schema, shell integration
**Scope:** M · **Model:** `opencode-go/glm-5.3`

## [x] Task 15: History screen

Timeline with filters, edit and delete.

**Acceptance criteria:**
- [x] Filters work and survive reload via the URL
- [x] Delete asks for confirmation
- [x] Loading, empty and error states
- [x] Edit/delete updates health and totals

**Verification:** Component test; manual flow; `pnpm -C web test`
**Dependencies:** 13, 14
**Files likely touched:** `web/src/app/history`, `web/src/features/history/*`
**Scope:** M · **Model:** `opencode-go/glm-5.3`

### Checkpoint after Task 15
- [x] Tests and builds pass
- [x] Record create, edit, delete and filters work end to end
- [x] Owner approves before continuing

## [x] Task 16: Health and issues API

`/vehicle/health` for components plus report and delete problem. Renewal attention is added in Task 22.

**Acceptance criteria:**
- [x] Component response matches `docs/api.md`; renewal attention remains empty until Task 22
- [x] Issue open/resolve/reopen rules and duplicate 409 are tested
- [x] Untracked components cannot receive issues
- [x] No N+1 queries
- [x] Summary counts and attention ordering match `docs/domain.md`

**Review fixes:** credential limits are keyed by the account email (with a process-wide auth budget) instead of a spoofable forwarded address, 429s carry `Retry-After`, sign-out reports a failed logout instead of redirecting with the cookie still valid, whitespace-only display names are rejected, and concurrent issue reports take a per-component advisory lock so only one open issue can be created.

**Verification:** `dotnet test backend/VehicleMaintenanceTracker.slnx`; inspect SQL log; regenerate client
**Dependencies:** 11, 13
**Files likely touched:** `Application/Health`, `Domain/Issues`, migration, endpoints, tests
**Scope:** M · **Model:** `opencode-go/glm-5.3`

## [x] Task 17: Demo history seed

Seed the demo car, records and issue relative to today. Renewals arrive in Task 22.

**Acceptance criteria:**
- [x] Integration test asserts every expected status in `docs/domain.md`
- [x] Seeding is idempotent and does not resurrect deleted records
- [x] Demo account depends on Task 7

**Verification:** `dotnet test backend/VehicleMaintenanceTracker.slnx`; `docker compose down -v && docker compose up --build -d --wait`
**Dependencies:** 7, 16
**Files likely touched:** `Infrastructure/Seeding/*`, tests
**Scope:** S · **Model:** `opencode-go/glm-5.3`

## [x] Task 18: Component panel and Parts/Fluids pill

Rows with bars for parts, tank gauges for fluids, untracked rows, needs-attention rail and states.

**Acceptance criteria:**
- [x] Status shows symbol, text and color
- [x] Untracked parts show Untracked and remain selectable
- [x] Pill is keyboard operable
- [x] New-user state keeps all 13 tracked rows plus untracked rows and a first-service prompt
- [x] Loading, empty and error states are present

**Verification:** Component tests; Chrome DevTools screenshots
**Dependencies:** 16, 17
**Files likely touched:** `features/garage/panel/*`, `web/src/app/garage/page.tsx`
**Scope:** M · **Model:** `opencode-go/glm-5.3`

## [x] Task 19: Wire the 3D car to live data

Replace the fixture; sync hover and selection between the car, list and untracked parts; camera focus.

**Acceptance criteria:**
- [x] Car colors and untracked emphasis match the list
- [x] Hover and select work in both directions
- [x] No-WebGL fallback shows the panel and history
- [x] Component attention opens the drawer

**Verification:** Manual check with WebGL disabled once; screenshots
**Dependencies:** 5, 18
**Files likely touched:** `features/garage/three/*`, store, page
**Scope:** M · **Model:** `opencode-go/kimi-k3.1-pro`

## [x] Task 20: Component drawer

Details, history, log service for this component, report/manage problem and interval link.

> Task 19 left the selection surface as an inline card above the attention rail. This task must turn it into the `DESIGN.md` right drawer (bottom sheet below 900px) instead of layering actions onto the card, per the Task 19 review.

**Acceptance criteria:**
- [x] Saving updates car, list and rail without reload
- [x] Report problem turns the part Needs repair
- [x] Open-issue details and delete/resolve action exist
- [x] Edit interval links to the relevant Settings control
- [x] Untracked components show history but no Report problem action

**Verification:** Manual flows 1 and 3 from SPEC; component tests
**Dependencies:** 14, 19
**Files likely touched:** `features/garage/drawer/*`
**Scope:** M · **Model:** `opencode-go/glm-5.3`

## [x] Task 21: Service interval settings

API and Settings screen: car details, notes, tracked intervals with reset, odometer floor.

**Acceptance criteria:**
- [x] Override changes status immediately
- [x] Reset restores both defaults
- [x] Shows "Check your owner's manual"
- [x] Manual odometer cannot go below the highest existing record
- [x] Untracked intervals are rejected

**Verification:** `dotnet test backend/VehicleMaintenanceTracker.slnx`; manual; regenerate client
**Dependencies:** 16, 10
**Files likely touched:** `Domain/Vehicles`, endpoints, `web/src/app/settings`, `features/settings/*`
**Scope:** M · **Model:** `opencode-go/glm-5.3`

### Checkpoint after Task 21
- [x] Tests and builds pass
- [x] Reviewer path works except costs, paperwork and motion
- [x] Try the demo yourself
- [x] Owner approves before continuing

## [x] Task 22: Paperwork (renewals)

Renewal CRUD, status rules, screen, demo renewals, attention entries and links.

**Acceptance criteria:**
- [x] Status boundaries tested (expired, today, 30, 31 days)
- [x] Renewals appear in Needs attention and link to `/paperwork`
- [x] Loading, empty and error states
- [x] Inspection service records do not auto-renew paperwork
- [x] Seed renewals are idempotent

**Verification:** `dotnet test backend/VehicleMaintenanceTracker.slnx`; manual; regenerate client
**Dependencies:** 16, 17
**Files likely touched:** `Domain/Renewals`, migration, endpoints, `web/src/app/paperwork`, seeding (split API and UI commits)
**Scope:** L · **Model:** `opencode-go/glm-5.3`

## [x] Task 23: Cost statistics API

Totals, categories and 12 calendar buckets.

**Acceptance criteria:**
- [x] 12 months always returned chronologically, including zeros
- [x] `totalLast12Months` equals the bucket sum
- [x] Empty history returns zeros
- [x] Demo totals are $2,147 all-time and $863 last 12 months
- [x] Aggregated in the database

**Verification:** `dotnet test backend/VehicleMaintenanceTracker.slnx`; regenerate client
**Dependencies:** 13, 17
**Files likely touched:** `Application/Stats`, endpoints, tests
**Scope:** S · **Model:** `opencode-go/glm-5.3`

## [x] Task 24: Costs screen

Totals and two small SVG charts, labelled service records only.

**Acceptance criteria:**
- [x] Numbers match the demo records
- [x] Charts have text equivalents
- [x] Totals refresh after record mutations
- [x] Renewal costs are explicitly excluded

**Verification:** Component test; screenshot
**Dependencies:** 17, 23
**Files likely touched:** `web/src/app/costs`, `features/costs/*`
**Scope:** S · **Model:** `opencode-go/glm-5.3`

## [x] Task 25: Login and ignition motion

Outline draw, headline reveal and transition into the garage.

**Acceptance criteria:**
- [x] Form is usable immediately
- [x] Reduced motion is respected
- [x] No three.js in login route chunks
- [x] Tween cleanup is tested

**Verification:** Manual with and without reduced motion; inspect build route chunks
**Dependencies:** 8
**Files likely touched:** `features/auth/*`, `web/src/lib/motion.ts`
**Scope:** M · **Model:** `opencode-go/kimi-k3.1-pro`

**Review fixes:** the entrance now runs on the pinned GSAP/`useGSAP` stack with `matchMedia`, holds its first frame in prerendered CSS so a hard load cannot paint the finished scene and rewind it, the garage uses the shared reduced-motion hook, and the tests cover the disabled-during-sweep contract, failure-path re-enabling and cancellation both on route change and mid-handover.

## [x] Task 26: Garage entrance and diagnostic sweep

Materialize car, color components in sequence, stagger rows.

**Acceptance criteria:**
- [x] At most 2 seconds and skippable by any input
- [x] Plays once per session
- [x] Reduced motion skips motion loops and transitions
- [x] Idle rotation and repair pulse stop under reduced motion

**Verification:** Manual; record a clip
**Dependencies:** 19
**Files likely touched:** `features/garage/three/*`, panel, `web/src/lib/motion.ts`
**Scope:** M · **Model:** `opencode-go/kimi-k3.1-pro`

## [x] Task 27: Interaction and "service saved" motion

Pill, hover, camera, drawer, red-to-green hero moment and count-ups.

**Acceptance criteria:**
- [x] Matches the motion table in `DESIGN.md`
- [x] Input is never blocked
- [x] No leaked tweens after navigation
- [x] Reduced motion uses instant states or short fades

**Verification:** Manual; Chrome performance panel; navigation cleanup test
**Dependencies:** 20, 24, 26
**Files likely touched:** `features/garage/*`, `web/src/lib/motion.ts`
**Scope:** M · **Model:** `opencode-go/kimi-k3.1-pro`

### Checkpoint after Task 27
- [x] Tests and builds pass
- [x] Watch the motion and decide what to trim
- [x] Owner approves before continuing

## [x] Task 28: Responsive and accessibility pass

Check 390, 900 and 1440 px, keyboard and screen-reader basics, axe on every route and critical overlays.

**Acceptance criteria:**
- [x] No horizontal scroll
- [x] Whole reviewer path works by keyboard
- [x] Axe has no serious/critical violations
- [x] Lighthouse accessibility ≥95 on login and history
- [x] Dialog/drawer focus trap and labels pass

**Verification:** Axe command; Lighthouse command; screenshots; keyboard run
**Dependencies:** 27
**Files likely touched:** components and features (fixes only)
**Scope:** M · **Model:** `opencode-go/kimi-k3.1-pro`

## [x] Task 29: End-to-end tests

The three Playwright flows plus reload, API restart and sign-out, using isolated state.

**Acceptance criteria:**
- [x] Pass twice in a row on fresh stacks
- [x] Registration uses unique emails
- [x] Demo reset is explicit; mutable demo state is never assumed across runs
- [x] Run in CI

**Verification:** `pnpm -C web e2e`; CI run
**Dependencies:** 28
**Files likely touched:** `web/e2e/*`, `playwright.config.ts`, CI workflow
**Scope:** M · **Model:** `opencode-go/glm-5.3`

## [x] Task 30: Security and code review

Fresh-session review with security and code-review skills.

**Acceptance criteria:**
- [x] No open critical or high findings
- [x] CSRF, cookies, rate limits, lockout, security headers and ownership tests pass
- [x] Dependency audit is clean or every finding is explained and owner-approved
- [x] No skipped tests or weakened checks

**Review fixes:** the Next.js proxy now guards every signed-in route (the test derives the routes from `web/src/app/`), and unauthenticated API responses no longer advertise `/Account/Login` in `Location`, which leaked the internal `api:8080` host through the proxy. Mutation checks proved the CSRF, cookie, lockout, rate-limit and ownership tests fail when the behaviour breaks. The review ran in the Task 30 session on `opencode-go/deepseek-v4.1-flash`, the only permitted model per `AGENTS.md` rule 10, not the `opencode-go/kimi-k3.1-pro` named in the Verification line. Full record in `docs/security-review.md`.

**Verification:** `opencode-go/kimi-k3.1-pro` review; `dotnet list backend/VehicleMaintenanceTracker.slnx package --vulnerable`; `pnpm -C web audit`
**Dependencies:** 29
**Files likely touched:** as findings require
**Scope:** M · **Model:** `opencode-go/kimi-k3.1-pro`

## [x] Task 31: README and docs

Overview, screenshots/GIF, one-command run, demo login, architecture diagram, testing, SDD workflow, trade-offs, deployment notes, skill setup and reset instructions.

**Acceptance criteria:**
- [x] Steps verified on a clean clone
- [x] Claims match what exists
- [x] No third-party skill bodies are published
- [x] Video script matches `docs/demo-script.md`

**Verification:** Follow the README literally
**Dependencies:** 30
**Files likely touched:** `README.md`, `docs/*`
**Scope:** S · **Model:** `opencode-go/deepseek-v4.1-flash`

## [x] Task 32: Release check

Clean-machine run, versions re-checked, public repository, secret-history scan and owner sign-off.

**Acceptance criteria:**
- [x] All success criteria in `SPEC.md` are ticked
- [x] Pinned secret scanner reports no secrets in history
- [x] Owner approves the clean-machine result
- [x] Owner approves making the repository public
- [x] Owner records and approves the 5-minute video

**Release check:** `gitleaks 8.30.1` (the version CI pins) scanned the full history with `--log-opts="--all"` and found no leaks: 167 commits at `27ca604` before this task's commits, 180 at the merge `7922d7b`, 181 at the tip. A fresh clone with no `.env` came up healthy with `docker compose up --build`, the demo seed matched `docs/domain.md`, the reset restored it, and the full `CONSTRAINTS.md` suite, `pnpm -C web e2e` (6/6, twice) and `pnpm -C web a11y` passed against that stack, with `pnpm -C web a11y` now also a CI job. `SPEC.md` success criteria 1, 2, 3 and 6 are ticked; criterion 4 waits for the video on the measured machine, criterion 5 for the pull request's CI run and criterion 7 for the owner, so the first box above stays unticked. Evidence, the version re-check and the one drift (`@react-three/postprocessing 3.2.2` is in the spec's stack table but not installed or imported) are in `docs/release-checklist.md`. This task ran in the Task 32 session on `opencode-go/deepseek-v4.1-flash`, the only permitted model per `AGENTS.md` rule 10, not the `opencode-go/glm-5.3` in the Model line.

**Verification:** `git clone` fresh; `docker compose up --build`; `gitleaks git --log-opts="--all" .`; owner release checklist
**Dependencies:** 31
**Files likely touched:** `SPEC.md` checkboxes, release notes
**Scope:** S plus owner gate · **Model:** `opencode-go/glm-5.3`

### Checkpoint after Task 32
- [x] Tests and builds pass
- [x] Owner signs off public repo, video and clean-machine result
- [x] Submit

### Checkpoint rules

Stop at Tasks 4, 5, 10, 15, 21, 27 and 32. A checkpoint requires all applicable `CONSTRAINTS.md` checks, a review with a model that did not write the latest changes, and explicit owner approval.
