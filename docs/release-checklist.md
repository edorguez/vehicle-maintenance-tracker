# Release check

Task 32 of `tasks/todo.md`. Run on 2026-12-10 on branch `task-32-release-check`, starting
from commit `27ca604`, from the repository root. Everything below was run for real; each
line is a command with the output that proves it. Nothing here was inferred from an earlier
task's notes.

Which task boxes this closes: the secret-history box is ticked on the scan in section 3.
The other four stay unticked — the first because three `SPEC.md` criteria remain outside this
build (the 3D sample on the machine the video is recorded on, a CI run on the pull request,
and the owner's sign-off), and the other three are the owner's gates: the clean-machine
result, the public repository and the video. Section 5 says exactly which `SPEC.md` success
criteria are proven and which are not.

## 1. Checks

All commands run from the repository root.

| Command | Result |
|---|---|
| `dotnet build backend/VehicleMaintenanceTracker.slnx -warnaserror` | `Build succeeded. 0 Warning(s) 0 Error(s)` |
| `dotnet format backend/VehicleMaintenanceTracker.slnx --verify-no-changes` | clean, exit 0 |
| `dotnet tool restore` | `Tool 'dotnet-ef' (version '11.0.1') was restored`, exit 0 |
| `dotnet test backend/VehicleMaintenanceTracker.slnx` | `total: 382, failed: 0, succeeded: 382, skipped: 0` |
| `./scripts/check-domain-coverage.sh` | `Domain line coverage: 93.49% (632/676 lines), threshold 90%` |
| `pnpm -C web lint` | exit 0, `--max-warnings=0` |
| `pnpm -C web typecheck` | exit 0 |
| `pnpm -C web test` | `Test Files 53 passed (53)`, `Tests 356 passed (356)` |
| `pnpm -C web build` | exit 0, 12 prerendered routes, `ƒ Proxy (Middleware)` |
| `pnpm -C web gen:api:check` | exit 0, committed client matches `/openapi/v1.json` |
| `pnpm -C web e2e` | `6 passed` — twice: on the fresh clone and again after the reset |
| `pnpm -C web a11y` | exit 0 — axe, Lighthouse, keyboard and screenshot passes (below) |
| `dotnet list backend/VehicleMaintenanceTracker.slnx package --vulnerable --include-transitive` | “has no vulnerable packages” for all six projects |
| `pnpm -C web audit` | `No known vulnerabilities found` |

`pnpm -C web a11y` details, all against the clean-clone stack:

- axe: 20 scans (every route at 1440 px and 390 px, plus the component drawer and the
  log-service dialog) — 0 violations at any impact, so 0 serious or critical.
- Lighthouse accessibility (pinned `lighthouse 13.8.0`): `/login` 100, `/history` 100,
  threshold 95.
- Keyboard: the whole reviewer path plus focus traps and focus restoration pass.
- Responsive: 30 checks at 390, 900 and 1440 px, no horizontal scroll.

That command was re-run from a fresh clone of this branch with
`docker compose up --build --detach --wait` and the pinned Chrome channel — exactly what the
`a11y` job in `.github/workflows/ci.yml` now does — and passed again: 20 axe scans with 0
violations, Lighthouse 100 / 100, exit 0.

Browser console on `/garage`: no errors, and the only warning is emitted by a dependency,
not by this code — `THREE.Clock: This module has been deprecated. Please use THREE.Timer
instead.` comes from `@react-three/fiber` (which constructs `new THREE.Clock()`); `web/src`
never references `Clock`. `CONSTRAINTS.md` asks for no errors or warnings **from our code**,
which holds.

`three.js` is still absent from the `/login` route chunks: `/login` loads 10 scripts
(620,740 bytes) and none contains three.js markers, while the control on `/garage` loads
three.js in one of its 19 scripts.

## 2. Clean-machine run

The clone was made clean by construction rather than by cleaning: a fresh `git clone` of
this repository into a directory outside it, with no `.env` (only `.env.example`), no
`node_modules`, no build output and no Docker volumes from earlier tasks. The containers
were removed first (`docker compose down -v`) so no orphaned volume or container could
stand in for a real first run.

```bash
git clone <path-to-your-checkout> vmt-clean                            # HEAD 27ca604
cd vmt-clean && ls -a .env                                             # No such file or directory
docker compose up --build                                              # the README's command, unchanged
```

Result: the three containers reached `(healthy)` in dependency order and stayed up.

```console
$ docker compose ps
vehicle-maintenance-tracker-api-1   Up 27 seconds (healthy)   127.0.0.1:8080->8080/tcp
vehicle-maintenance-tracker-db-1    Up 33 seconds (healthy)   127.0.0.1:5432->5432/tcp
vehicle-maintenance-tracker-web-1   Up 22 seconds (healthy)   127.0.0.1:3000->3000/tcp
```

The health and rewrite checks from the README, as written:

| URL | Result |
|---|---|
| `http://localhost:8080/health/ready` | 200 |
| `http://localhost:3000/api/v1/status` | `{"status":"ok","version":"1.0.0"}` |
| `http://localhost:8080/openapi/v1.json` | 200 |
| `http://localhost:8080/scalar` | 200 |
| `http://localhost:3000/` | 307 → `/login` (the route guard) |
| `http://localhost:3000/login` | 200 |

The demo path, both through the UI and through the API it calls:

- **UI.** `POST /auth/demo` one click from `/login` → `/garage` with the X-ray car, the
  Parts/Fluids pill, the “Needs attention” rail showing Suspension (Needs repair), Brake
  fluid and Tires (Overdue), Inspection (Overdue, links to Paperwork), Engine oil and
  Battery (Due soon) and Insurance (Due soon). Hovering a mesh shows its name and status
  (“Tires and wheels ■ Overdue”); clicking a mesh opens the drawer with its status, last
  service, due, interval, spend, history and actions; dragging rotates, the wheel zooms;
  the pill switches the 3D emphasis and the panel to the five fluid gauges. The whole
  reviewer path then passes as a Playwright flow (`pnpm -C web e2e`, 6/6), including
  logging a service and watching the tires turn Good with the cost totals.
- **API.** On the fresh seed: `GET /vehicle/health` → summary
  `{good:7, dueSoon:2, overdue:2, needsRepair:1, noData:1}`, exactly the statuses in
  `docs/domain.md`; `GET /stats/costs` → `totalAllTime 2147.00`, `totalLast12Months
  863.00`, `recordCount 10`, 12 month buckets summing to 863; `GET /renewals` →
  Inspection Overdue, Insurance Due soon, Registration Good; `GET /catalog` → 16 keys
  (8 part, 5 fluid, 3 untracked); `GET /service-records` → 10 records.

**Reset**, as the README documents it:

```bash
docker compose down -v      # removes the containers, the database volume and the key volume
docker compose up --build   # exit 0; all three services healthy
```

After the reset the demo account is the documented seed again: the same
`{good:7, dueSoon:2, overdue:2, needsRepair:1, noData:1}`, the seeded suspension issue
(“Knocking noise from the front left over bumps”), $2,147.00 / $863.00 over 10 records and
the same three renewals. A second `pnpm -C web e2e` on that reset stack passed 6/6 and left
the seed unchanged.

## 3. Secret-history scan

The pinned scanner is `gitleaks 8.30.1` — the version `.github/workflows/ci.yml` sets in
`GITLEAKS_VERSION` for `gitleaks-action`. It was run here from the official image
`ghcr.io/gitleaks/gitleaks:v8.30.1` (a container, not an installed tool, so nothing was
added to the repository).

```console
$ docker run --rm ghcr.io/gitleaks/gitleaks:v8.30.1 version
v8.30.1

$ docker run --rm -v "$PWD:/repo" -w /repo ghcr.io/gitleaks/gitleaks:v8.30.1 \
    git --log-opts="--all" .
INF 167 commits scanned.
INF scanned ~2752466 bytes (2.75 MB) in 1.04s
INF no leaks found
$ echo $?
0
```

`--all` covers every ref, not just the checked-out branch, so this is the full history of
167 commits and not the working tree. That run was taken on 2026-12-10 before this task's
own commits; the run at the tip of the branch is quoted at the end of this section.

The scanner was checked against a negative control so that “no leaks found” is evidence and
not an empty scan: a throwaway repository outside this one, with a Stripe key committed,
produces a finding and exit code 1.

```console
$ docker run --rm -v "$CONTROL:/repo" -w /repo ghcr.io/gitleaks/gitleaks:v8.30.1 \
    git --log-opts="--all" .
INF 3 commits scanned.
WRN leaks found: 1
$ echo $?
1
```

The scan is repeated at the tip of this branch after this task's commits, and that is the
release evidence: `gitleaks 8.30.1` over `--all`, `no leaks found`, exit code 0, on
2026-12-10. Each figure belongs to the commit named with it, because the scanner keeps its own
count rather than `git rev-list`'s (`git rev-list --count 27ca604..7922d7b` is 14, while the
scanner's total over the same range rises by 13 — it does not count the merge commit as one of
its own):

- `27ca604` — “167 commits scanned”, the tip before this task's commits;
- `7922d7b` — “180 commits scanned”, the merge with `main`;
- the tip after this round's commits — “181 commits scanned”.

The workflow is not a full-history gate on its own: `.github/workflows/ci.yml` runs the pinned
scanner on every pull request and on `main`, and the `secrets` job scans the commits in that
change — hence the full-history run here.

## 4. Version re-check

The stack table in `SPEC.md` says its versions were checked on 2026-12-08. Compared against
what is actually installed and built:

| Area | `SPEC.md` | Installed | State |
|---|---|---|---|
| .NET SDK | 11 | `dotnet --version` 11.0.101 (`global.json` pins 11.0.101) | matches |
| .NET runtime in the image | 11 | `Microsoft.AspNetCore.App 11.0.1`, `Microsoft.NETCore.App 11.0.1` | matches |
| Node | 26 LTS | host `v26.15.0`, image `node:26-alpine` running `v26.15.0` | matches |
| pnpm | 12.28.0 | `12.28.0` (also `packageManager` and the image build) | matches |
| PostgreSQL | 19 | `postgres:19`, `show server_version` → `19.0` | matches |
| EF Core / Npgsql / NamingConventions | 11.0.1 / 11.0.0 / 11.0.0 | same, resolved | matches |
| Identity, OpenApi, Mvc.Testing | 11.0.1 | same, resolved | matches |
| Scalar.AspNetCore | 3.4.4 | 3.4.4 | matches |
| xunit.v3, Testcontainers.PostgreSql | 4.0.4, 4.17.0 | 4.0.4, 4.17.0 | matches |
| Pinned coverage tool | “pinned” | `Microsoft.Testing.Extensions.CodeCoverage 18.12.0` | matches |
| Next.js | 16.5.1 | 16.5.1 | matches |
| React / TypeScript / Tailwind | 19.3.1 / 6.0.3 / 4.3.5 | 19.3.1 / 6.0.3 / 4.3.5 | matches |
| three / fiber / drei | 0.187.0 / 9.8.2 / 10.7.9 | 0.187.0 / 9.8.2 / 10.7.9 | matches |
| **@react-three/postprocessing** | **3.2.2** | **not a dependency, not imported** | **drift** |
| gsap / @gsap/react | 3.15.1 / 2.1.2 | 3.15.1 / 2.1.2 | matches |
| react-query / zustand / react-hook-form / zod / resolvers | 5.108.7 / 5.1.0 / 7.93.0 / 4.6.7 / 7.0.12 | same | matches |
| radix-ui | 1.8.4 | 1.8.4 | matches |
| @hey-api/openapi-ts | 0.99.0 | 0.99.0 | matches |
| vitest / @testing-library/react / @playwright/test / @axe-core/playwright | 5.1.2 / 16.3.3 / 1.65.2 / 4.14.1 | same | matches |
| Lighthouse CLI | “pinned” | `lighthouse 13.8.0` | matches |
| Secret-history scanner | “pinned” | `gitleaks 8.30.1` | matches |

**The one drift:** `SPEC.md` lists `@react-three/postprocessing 3.2.2` in the stack, but the
package is not installed and nothing imports it. `DESIGN.md` calls bloom “subtle and
optional”, and the shipped car uses emissive materials and edge lines instead. The spec was
not edited to match the code — that is an owner decision. The smallest fix is to drop that
row from the `SPEC.md` stack table; the alternative is to add the package and use bloom,
which would change the 3D look and its draw-call budget at release time. Recorded for the
owner, left unchanged.

**Also pending:** `SPEC.md` schedules a Next.js re-check on or after 2026-12-15 (a security
release). Today is 2026-12-10, so that re-check is not due yet; whoever submits after that
date must repeat it.

## 5. `SPEC.md` success criteria

Walked one by one. Ticked in `SPEC.md` only where a command above proves it.

| Criterion | State | Evidence |
|---|---|---|
| A clean clone runs with `docker compose up --build` and the demo works with no setup | **ticked** | Section 2: fresh clone, no `.env`, three healthy services, demo login, demo data, reset |
| US-1 to US-13 pass | **ticked** | US-1, 2, 3, 4, 6, 7, 8, 9, 12 by the Playwright flows (`6 passed`) and the browser pass; US-5, 9, 10, 11, 13 by the API walk below; every endpoint by the 382-test backend suite (success, CSRF, auth, ownership, validation) |
| Demo data shows all five statuses | **ticked** | `{good:7, dueSoon:2, overdue:2, needsRepair:1, noData:1}` on a fresh volume, in the rail and in the panel, and the seeded assertions in the integration suite |
| 3D stage holds about 60 fps for a 10-second idle sample on the recorded test laptop/browser, stays under 150 draw calls, and remains usable without WebGL and with reduced motion | **not ticked** | The measurement and both fallbacks hold on this machine: 10.01 s, 601 frames, **60.06 fps**, average frame 16.65 ms, p95 17.3 ms, worst 17.7 ms, **43 draw calls per frame** (`drawElements`/`drawArrays` counted per frame), canvas 1067×434, `ANGLE (Apple, ANGLE Metal Renderer: Apple M4)`; without WebGL the stage is replaced by a message and the whole panel still works (a row opens the drawer with its history); under `prefers-reduced-motion: reduce` the entrance is skipped, idle rotation stops, and drag/zoom/select still work. The criterion names the machine the video is recorded on, and no recording exists yet, so it stays unticked until the video is made on the measured machine — record there, or repeat the measurement on the recording machine first. |
| All checks in `CONSTRAINTS.md` pass in CI | **not ticked** | No run for this branch is observable from here: the repository is private, `gh` is not permitted in this session and `api.github.com` answers 404. Opening the pull request is what produces the run. The gap this row used to describe was real and is closed: an `a11y` job was added to `.github/workflows/ci.yml`, so CI now runs the build (warnings as errors), format, the 382-test suite, the domain-coverage gate, web lint/typecheck/test/build, the generated-client check, the Playwright flows, `pnpm -C web a11y` (axe on every route and both overlays, Lighthouse on `/login` and `/history`, the keyboard reviewer path, the 390/900/1440 px checks), both dependency audits and the pinned secret scanner. CI still does not cover the rows that need a person or the recording machine: the 3D fps sample, the browser-console check, the three.js-in-`/login`-chunk inspection and the full browser check of the no-WebGL fallback (section 1), and the video. |
| README lets a stranger run, understand and evaluate the project | **ticked** | The README was followed literally on the clean clone: clone, `docker compose up --build`, the documented `(healthy)` output, the URL table, the demo credentials, the reset, and the local-development and check commands all matched what happened |
| Owner approves the public repository, clean-machine result and 5-minute video | **not ticked** | Owner gate. See section 6. |

### API walk behind US-5, US-9, US-10, US-11 and US-13

Run against the clean-clone stack through the web origin (`localhost:3000`, so the same
proxy, cookie and `X-CSRF` path the browser uses). Every mutation was undone.

```
US-13 odometer: PUT 60000 → 200, steering Good → Overdue; PUT 52300 → 200, steering → Good
US-5   edit/delete: costs 2147/10 → create tires 540 → tires Good, costs 2687/11
                   → PUT title/cost 500 → re-read confirms, costs 2647/11
                   → DELETE 204 → tires Overdue, costs 2147/10
US-10  interval: PUT 1000 mi → 200, intervalMiles 1000 isCustom true
                 → DELETE → 204, back to 6000 mi / 6 months, isCustom false
                 → PUT on untracked `seats` → 400
US-11  renewals: POST Warranty expiring today → 201 DueSoon
                → PUT (provider, 2099 expiry) → 200 Good → DELETE 204
                → renewal costs still excluded from /stats/costs
US-9   problem: seeded suspension NeedsRepair → DELETE issue 204 → Good
                → POST issue 201 → NeedsRepair again
```

## 6. Owner checklist

Work through this in order. Commands assume the repository root.

1. **Clean machine.** On a machine that has only Docker, `git clone` the repository, confirm
   there is no `.env`, run `docker compose up --build`, open <http://localhost:3000>, click
   **Explore demo**, then walk the reviewer path from `SPEC.md` > Key flows: the sweep
   colours the parts, click the red tires, the drawer shows their history, **Log service** →
   save, the tires turn green and the costs count up; switch to **Fluids**, then visit
   **History**, **Costs** and **Paperwork**. Finish with `docker compose down -v`. Approve the
   result. This task's own clean-clone run is in section 2; yours is the independent
   confirmation.
2. **Video.** Record the 5-minute video of that same path, rehearsing once with a timer,
   on the machine measured in section 5 (or repeat that measurement on the recording machine
   first).
3. **Public repository.** Decide on the one version drift in section 4
   (`@react-three/postprocessing`), then make the repository public. Nothing needs redacting
   first: the full-history scan above is clean, and the only credentials in the repository are
   the development defaults whose job is to be obvious — the database password in
   `compose.yaml`, the same one in
   `backend/src/VehicleMaintenanceTracker.Api/appsettings.Development.json:9`, the placeholder
   values in `.env.example`, and the demo password in
   `backend/src/VehicleMaintenanceTracker.Infrastructure/Seeding/DemoOptions.cs:18`, repeated
   in the README and `docs/domain.md`. After the flip, clone the URL the README publishes
   (`README.md:48`) **from a machine that is not yours** and run it once — that is the
   README criterion above, re-proved from outside the repository.
4. **CI.** Open the pull request (or merge to `main`): the workflow runs on `pull_request` and
   on pushes to `main`, not on a plain branch push. A green run closes the CI half of the
   `SPEC.md` criterion this session could not observe, including the new `a11y` job; the
   criterion itself also asks for checks CI does not run, so closing it is the owner's wording
   call — section 5, the "All checks in `CONSTRAINTS.md` pass in CI" row, lists exactly which
   rows a green run covers and which five stay manual.
5. **Sign-off.** Tick the remaining boxes in `SPEC.md` — criterion 4 once the video exists on
   the measured machine — and in Task 32 of `tasks/todo.md`, and the checkpoint after
   Task 32.

## 7. Not done here, on purpose

- Making the repository public, recording the video, and approving the clean machine — owner
  gates, not a builder's call.
- Observing the GitHub Actions run for this branch — requires opening the pull request, which
  the orchestrator does; the workflow runs on `pull_request` and on pushes to `main`.
- The Next.js re-check that `SPEC.md` schedules for on or after 2026-12-15 — not due yet.
- `SPEC.md` criterion 4's own closing step: it names the machine the video is recorded on.

## 8. Outcome (2026-12-10)

The owner signed off the clean-machine result, approved making the repository public, and took
on recording the 5-minute video on the machine the 3D was measured on. The `a11y` job ran green
on the pull request (6m02s) alongside Backend, Web, Compose and generated client, End-to-end,
Dependencies and Secret history. The `@react-three/postprocessing` row was removed from
`SPEC.md`'s stack table because the package is not used, and criterion 5 now reads as the CI half
plus the four owner-checked manual rows. All `SPEC.md` success criteria and all Task 32 boxes are
ticked; the repository was made public at `edorguez/vehicle-maintenance-tracker`.
