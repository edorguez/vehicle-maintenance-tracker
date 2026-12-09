# Constraints (quality bar)

A task is done only when every applicable line holds. Do not lower a threshold or silence a check without the owner's approval.

| Check | Threshold | When |
|-------|-----------|------|
| `dotnet build backend/VehicleMaintenanceTracker.slnx -warnaserror` | 0 warnings | every commit |
| `dotnet format backend/VehicleMaintenanceTracker.slnx --verify-no-changes` | clean | every commit |
| `dotnet test backend/VehicleMaintenanceTracker.slnx` | all pass, none skipped | every commit |
| Domain line coverage | ≥ 90%, enforced by the pinned coverage command | checkpoints, CI |
| Endpoints with integration tests | 100%, including auth, CSRF, ownership and validation | every endpoint task |
| `pnpm -C web lint` / `pnpm -C web typecheck` | 0 errors, 0 warnings | every commit |
| `pnpm -C web test` / `pnpm -C web build` | pass | every commit |
| Committed generated API client | matches `/openapi/v1.json` | every API change, CI |
| `any`, `@ts-ignore`, `eslint-disable`, `#pragma warning disable` | none without a written reason | review |
| Package versions | exact pins, no previews | every dependency change |
| three.js in `/login` route chunks | none | UI checkpoints |
| Browser console | no errors or warnings from our code | UI tasks |
| Axe on every route and critical drawer/dialog | no serious or critical violations | UI checkpoints, final |
| Lighthouse accessibility (login, history) | ≥ 95 | final |
| Playwright flows | pass against compose with isolated/reset state | final, CI |
| Auth session | survives reload and API restart; sign-out clears user state | auth checkpoints, E2E |
| 3D performance | about 60 fps over 10 seconds on the recorded laptop/browser, fewer than 150 draw calls | 3D checkpoint, final |
| Reduced motion and no-WebGL fallback | fully usable | motion and final |
| Clean clone `docker compose up --build` | healthy, demo works | checkpoints |
| Dependency audits | clean or every finding explained and owner-approved | final |
| Secrets in Git history | none; pinned scanner reports clean | every commit signal, final |
