# Security and code review

Task 30 of `tasks/todo.md`. Review date: 2026-12-10. Scope: the whole application —
auth and sessions, CSRF, cookies, rate limits, lockout, ownership on every resource,
input validation, error handling, security headers, CORS and the Next.js proxy,
secrets handling, the generated-client boundary, dependency audits, and the state of
the test suite itself.

Methods: read `SPEC.md`, `docs/domain.md`, `docs/api.md` and `docs/decisions.md`,
walked the code against them, probed the running compose stack, repeated the
`CONSTRAINTS.md` checks, and mutation-tested the security checks (see "Do the checks
bite?"). `security-and-hardening`, `code-review-and-quality`, `dotnet-webapi` and
`optimizing-ef-core-queries` were loaded and followed.

## Trust boundaries

| Boundary | Untrusted input | Controls |
|---|---|---|
| Browser → Next.js (`:3000`) | URL, cookies, headers, form bodies | `src/proxy.ts` cookie gate, security headers, `/api` rewrite only |
| Next.js → API (`:8080`) | Everything above | Cookie is `HttpOnly`; no CORS policy; API re-checks the session on every request |
| API → PostgreSQL | IDs, filters, bodies | EF Core parameterized queries; one raw SQL statement uses an interpolated `FormattableString` (parameterized) |
| API → browser | Stored user text | React escapes; no `dangerouslySetInnerHTML`, `innerHTML` or `eval` anywhere in `web/src` |
| Build → product | Generated client, migrations | `gen:api:check` in CI; migrations are generated, never hand-edited |
| Repository → public | Committed files | `.env*` gitignored except `.env.example`; the pinned gitleaks version (8.30.1) runs on every pull request and on `main`; the release check scans the full history |

## What was checked and found sound

- **Ownership.** Every repository call is scoped by `owner_id → vehicle_id`; no
  endpoint accepts a vehicle or owner id from the client (`VehicleEndpoints`,
  `ServiceRecordEndpoints`, `RenewalEndpoints`, `HealthEndpoints`,
  `CostStatsEndpoints` all parse the user id from the `NameIdentifier` claim).
  A foreign id is indistinguishable from a missing one and returns 404.
- **CSRF.** `CsrfHeaderMiddleware` rejects unsafe `/api` requests without
  `X-CSRF: 1` with a 403 ProblemDetails, before the rate limiter spends a permit.
  The browser client sets the header once in `web/src/lib/api-client.ts`, and an
  ESLint `no-restricted-imports` rule stops features importing the unconfigured
  generated singleton.
- **Cookies.** `HttpOnly`, `SameSite=Strict`, `Path=/`, `Secure` when the request
  is HTTPS; observed live as `path=/; samesite=strict; httponly` over HTTP on the
  compose stack.
- **Rate limits.** Process-wide fixed window on every auth endpoint, per-account
  fixed window on register/login/demo, 429 with `Retry-After` and ProblemDetails.
  Session checks (`/auth/me`) spend the shared budget but not the credential one.
- **Lockout.** Identity lockout after 5 failures for 5 minutes, and a locked
  account's correct password is still rejected with the same generic 401.
- **Validation.** Server-side validation is the boundary: every request contract
  that needs it carries data annotations, and the domain enforces the lengths and
  ranges in `docs/domain.md` (mirrored by the EF column lengths). Client-side
  schemas are convenience only.
- **Errors.** RFC 9457 ProblemDetails everywhere, camelCase validation keys, no
  stack traces or exception text (covered by `ErrorHandlingTests`), unknown JSON
  properties ignored, enum values case-sensitive.
- **Headers, CORS, proxy.** The three headers `SPEC.md` names are applied to every
  web route and asserted in `web/src/next-config.test.ts`; no CORS policy exists;
  the `/api` rewrite is the only path to the API from the browser.
- **Secrets.** No credentials in git history beyond the clearly labelled
  development defaults; the pinned gitleaks version runs on every pull request and
  on `main`.
- **Queries.** Health loads four sets per vehicle and joins the rest in memory;
  costs aggregate with `GROUP BY` in PostgreSQL; record listing pages with a
  bounded `pageSize` and a stable unique order; a single `ExecuteUpdate` raises the
  odometer (race-safe) instead of read-modify-write.
- **Tests.** 382 backend tests and 356 web tests pass, none skipped; the mutation
  results below show the security assertions fail when the behaviour is broken.

## Findings fixed

### F1 — The Next.js proxy guarded only three of the seven signed-in routes (low)

**Before:** `web/src/proxy.ts` matched `["/", "/garage", "/onboarding"]`. A request
with no session cookie was redirected to `/login` for those routes but answered
`200` for `/history`, `/costs`, `/paperwork` and `/settings`
(`curl -o /dev/null -w '%{http_code}' http://localhost:3000/history` → `200`). Those
four pages rendered and only bounced once the client-side `(app)` layout had called
`/auth/me` and seen a 401, so `SPEC.md`'s "signed-out users are sent to `/login`"
held only after a flash of the signed-in shell. No user data was exposed: every
screen reads through the API, which enforces the cookie.

**After:** every signed-in route from `SPEC.md` is in the matcher and answers
`307 → /login` before anything renders. `web/src/proxy.test.ts` walks
`src/app/(app)` for `page.tsx` files and fails for any route no matcher entry
covers (nested pages need a `/<path>/:path*` entry), so adding a page without
guarding it turns the suite red; `/login` and `/register` must stay uncovered.

### F2 — Unauthenticated API requests advertised an HTML login page (low)

**Before:** a protected endpoint answered `401` but also carried
`Location: http://api:8080/Account/Login?ReturnUrl=%2Fapi%2Fv1%2Fvehicle`. Through
the web proxy the browser received the internal service host name, and
`docs/api.md` promises that API requests are never redirected to an HTML login page
(no such route exists, so following it would 404).

**After:** `ConfigureApplicationCookie` overrides `OnRedirectToLogin` and
`OnRedirectToAccessDenied` to write the bare status code, so a signed-out request
gets a 401 ProblemDetails with no `Location`, for every route and content type.
`AuthSessionTests.ProtectedEndpoint_WhenSignedOut_Returns401WithoutAnHtmlLoginRedirect`
fails on the old behaviour and passes now.

### F3 — A documentation "fix" that was itself wrong (documentation)

The original `DemoOptions` summary said the demo stays off until a stack sets
`Demo:Enabled`. That was accurate: `Enabled` defaults to `false`, the base
`appsettings.json` has no `Demo` section, and only `appsettings.Development.json`
(the Development environment) and `compose.yaml` set it. The first round of this
review misread those two files and replaced a correct comment with a false one
("`appsettings.json` enables the demo"). Fix round 1 restored the original claim
and names the two files that enable the demo, so the comment describes the real
configuration; it is kept in this record because a review that quietly deletes its
own mistake is not evidence.

## Deliberately left, with the reasoning

| Observation | Why it stays |
|---|---|
| Login timing differs for a known account (~28 ms, password hash) and an unknown one (~4 ms) | `POST /auth/register` returns the documented `409` for a duplicate email, so account existence is already observable by contract; a dummy hash would add work without closing a channel the contract opens. The response body is identical and attempts are rate limited per account and process-wide. |
| Logout clears the cookie but does not revoke a copied ticket | Cookie authentication has no server-side ticket store; the ticket expires on its own and the security stamp is revalidated periodically. A revocation requirement belongs to a real deployment (ticket store or stamp rotation on sign-out), not V1's local scope. |
| `AuthAttemptLimiter` keeps one fixed-window partition per account email for the process lifetime | The process-wide budget (120 requests/minute) bounds how fast partitions can be created; the alternative is a hand-built expiring dictionary that duplicates framework machinery. V1 is local Docker only (`SPEC.md` > Out of scope, "Online deployment"), so one process serves the stack and an in-memory limiter is sufficient. |
| `X-Powered-By: Next.js` and `Server: Kestrel` are visible | Framework name only, no version; the header list in `SPEC.md` is met and adding more is out of scope. |
| The demo account is seeded in local runs (`appsettings.Development.json`, `compose.yaml`); `DemoOptions.Enabled` defaults to `false` and the base `appsettings.json` leaves it off | US-1 needs it for the one-command run, and `docs/decisions.md` #15 scopes the shared mutable demo to local use. |
| Registration answers `409` for an existing email | Documented contract (`docs/api.md`), and rate limited. |
| CSP is `frame-ancestors 'none'` only | Exactly what `SPEC.md` mandates; the app loads no third-party script and a broader policy was not approved. |
| Suppressions in generated output: `#pragma warning disable 612, 618` in EF migrations, two `eslint-disable-next-line` lines in `src/lib/api` | Generator-owned. Hand-editing them would be undone by `dotnet ef` / `gen:api:check`; the generated client is otherwise excluded from lint with a written reason in `eslint.config.mjs`. No product source carries a suppression, skip or `any`. |

## Do the checks bite?

Each security check was broken on purpose in a scratch edit, the focused tests were
run, and the file was restored (`git status` clean afterwards). The mutations and
the tests that caught them:

| Mutation | Tests run | Result |
|---|---|---|
| CSRF middleware accepts any header value | `AuthCsrfTests`, `*_WithoutCsrfHeader_` | 14 of 15 failed, e.g. `UnsafeAuthRequests_WithoutValidCsrfHeader_Return403`; the safe-method test still passed, as it should |
| Cookie `SameSite=Strict` → `Lax` | `AuthSessionTests`, `AuthLoginTests` | `IdentityCookie_IsHttpOnlyStrictAndSecureOnlyOverHttps` failed |
| `lockoutOnFailure: false` | `AuthSessionTests`, `AuthLoginTests` | `Login_AfterFiveFailures_LocksOutEvenTheCorrectPassword` failed |
| Issue lookup drops the owner join | `IssueApiTests` | `DeleteIssue_ForAnotherUsersIssue_Returns404` failed |
| Per-account login key → one shared key | `AuthRateLimitTests` | `CredentialRateLimit_GivesEachAccountItsOwnBucket` failed |
| Record lookup drops the vehicle predicate | record read/update/delete tests | `Get_ForAnotherUsersRecord_Returns404`, `Update_ForAnotherUsersRecord_Returns404AndLeavesItUnchanged`, `Delete_ForAnotherUsersRecord_Returns404AndLeavesItInPlace` failed |
| Two pages added under `src/app/(app)` (`temp-check`, `history/[id]`) with no matcher entry | `src/proxy.test.ts` | the route-coverage test failed with `expected [ '/history/[id]', '/temp-check' ] to deeply equal []`; both files were removed and the suite went green |

## Evidence

```
dotnet build backend/VehicleMaintenanceTracker.slnx -warnaserror   → 0 warnings, 0 errors
dotnet format backend/VehicleMaintenanceTracker.slnx --verify-no-changes → clean (exit 0)
dotnet test backend/VehicleMaintenanceTracker.slnx                → 382 passed, 0 failed, 0 skipped
pnpm -C web lint / typecheck / test / build                       → 0 warnings; 356 tests passed
pnpm -C web gen:api:check                                         → no diff
dotnet list backend/VehicleMaintenanceTracker.slnx package --vulnerable
dotnet list backend/VehicleMaintenanceTracker.slnx package --vulnerable --include-transitive
                                                                 → "has no vulnerable packages" for all six projects
pnpm -C web audit / pnpm -C web audit --audit-level high          → "No known vulnerabilities found"
```

Both dependency audits are clean, so there is nothing to explain or approve. The
audits only see known advisories: the pinning policy in `SPEC.md` and the review of
the lockfile diff remain the controls for a new or compromised package.

## Residual risk

Local Docker only (`SPEC.md` out of scope: online deployment). Before this ran on a
public host it would need: HTTPS with `Secure`/`__Host-` cookies and HSTS, a
server-side ticket store (or stamp rotation on sign-out) so sign-out revokes, a
shared rate-limit store because the current limiter is per process, demo disabled or
reset per visitor, and a CSP broader than `frame-ancestors`.
