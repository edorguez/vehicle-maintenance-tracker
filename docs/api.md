# API contract (v1)

Base path `/api/v1`. JSON uses camelCase; enums are case-sensitive strings; dates are `YYYY-MM-DD`; instants are ISO 8601 UTC. Auth cookie required except where marked *public*. Unsafe methods require `X-CSRF: 1`.

All errors use RFC 9457 ProblemDetails with `type`, `title`, `status`, `detail`, `instance`, and an optional `errors` map whose keys are camelCase field names. No stack traces or internal exception details are returned.

| Status | Meaning |
|-------:|---------|
| 400 | Validation, malformed JSON, invalid filter, or unknown path component key |
| 401 | Not authenticated, invalid login, or locked-out login; never a redirect |
| 403 | Missing or invalid CSRF header |
| 404 | Missing resource or a record owned by another user |
| 409 | Duplicate vehicle/account/open issue, or conflicting state |
| 429 | Rate limit exceeded; includes `Retry-After` |

## Common auth shape

```json
// AuthUser
{ "id": "019b...uuidv7", "email": "alex@example.com", "displayName": "Alex Rivera",
  "hasVehicle": true, "isDemo": false }
```

The auth cookie is HttpOnly, SameSite=Strict, Path=`/`, and Secure when served over HTTPS. Authentication failures return `401`; API requests are never redirected to an HTML login page.

## Endpoints

| Method and path | Purpose | Success |
|-----------------|---------|---------|
| GET `/status` *public* | `{status:"ok",version}`; proves the web → API rewrite works | 200 |
| POST `/auth/register` *public* | `{displayName,email,password}` and sign in; duplicate email is 409 | 201 `AuthUser` |
| POST `/auth/login` *public* | `{email,password}`; all credential failures use one generic message | 200 `AuthUser` |
| POST `/auth/demo` *public* | Sign in as the demo user; 404 when demo is disabled | 200 `AuthUser` |
| POST `/auth/logout` | Clear the auth cookie | 204 |
| GET `/auth/me` | Current user | 200 `AuthUser` |
| POST `/vehicle` | Create my car; 409 if one exists | 201 `Vehicle` |
| GET `/vehicle` | My car; 404 if none | 200 `Vehicle` |
| PUT `/vehicle` | Update make/model/year, nickname, plate, VIN and notes | 200 `Vehicle` |
| PUT `/vehicle/odometer` | `{mileage}`; cannot go below the highest record mileage | 200 `Vehicle` |
| GET `/vehicle/health` | Component statuses, summary, attention list | 200 `Health` |
| PUT `/vehicle/components/{key}/interval` | Set a custom interval; key must be tracked | 200 `ComponentHealth` |
| DELETE `/vehicle/components/{key}/interval` | Restore both defaults | 204 |
| POST `/vehicle/components/{key}/issues` | `{note}` for a tracked component; second open issue is 409 | 201 `Issue` |
| DELETE `/vehicle/issues/{id}` | Delete an issue, reopening the derived state if applicable | 204 |
| GET `/catalog` | Fixed component catalog | 200 `{items: CatalogComponent[]}` |
| GET `/service-records` | `?component&category&from&to&page=1&pageSize=20` | 200 `ServiceRecordPage` |
| POST `/service-records` | Create a record | 201 `ServiceRecord` |
| GET `/service-records/{id}` | One record | 200 `ServiceRecord` |
| PUT `/service-records/{id}` | Replace a record; validation matches create | 200 `ServiceRecord` |
| DELETE `/service-records/{id}` | Delete a record | 204 |
| GET `/renewals` | All renewals, soonest expiry first | 200 `{items: Renewal[]}` |
| POST `/renewals` | Create a renewal | 201 `Renewal` |
| PUT `/renewals/{id}` | Replace a renewal | 200 `Renewal` |
| DELETE `/renewals/{id}` | Delete a renewal | 204 |
| GET `/stats/costs` | Service-record spending totals | 200 `CostStats` |

Not under `/api/v1`: `GET /health/live`, `GET /health/ready` (checks the database), `/openapi/v1.json`, `/scalar`.

All unsafe requests require `X-CSRF: 1`, including register, login and demo. The browser client adds this header itself; there is no separate CSRF token endpoint. Missing or invalid values return `403` ProblemDetails.

## Request and response shapes

### Vehicle

```json
// POST /vehicle
{ "make": "Toyota", "model": "Corolla", "year": 2019, "currentMileage": 52300,
  "nickname": "Daily", "plate": "ABC1234", "vin": "1ABCDE4EF5GH67890",
  "notes": "Commute car" }

// PUT /vehicle
{ "make": "Toyota", "model": "Corolla", "year": 2019, "nickname": "Daily",
  "plate": "ABC1234", "vin": "1ABCDE4EF5GH67890", "notes": "Commute car" }

// Vehicle
{ "id": "019b...uuidv7", "make": "Toyota", "model": "Corolla", "year": 2019,
  "currentMileage": 52300, "nickname": "Daily", "plate": "ABC1234",
  "vin": "1ABCDE4EF5GH67890", "notes": "Commute car",
  "createdAt": "2026-01-02T15:04:05Z", "updatedAt": "2026-01-02T15:04:05Z" }
```

Optional string fields accept `null` or an omitted value and are trimmed. Empty optional strings are stored as `null`. `currentMileage` is changed only by onboarding, odometer update, or a record with a higher mileage.

### Catalog

```json
// CatalogComponent
{ "key": "tires", "name": "Tires and wheels", "group": "part",
  "defaultIntervalMiles": 6000, "defaultIntervalMonths": 6 }
```

`group` is `part`, `fluid` or `untracked`. Untracked defaults are `null`.

### Health

```json
// GET /vehicle/health
{
  "currentMileage": 52300,
  "summary": { "good": 7, "dueSoon": 2, "overdue": 2, "needsRepair": 1, "noData": 1 },
  "components": [
    { "key": "tires", "name": "Tires and wheels", "group": "part", "status": "Overdue",
      "lifeRemaining": 0, "lastServicedOn": "2026-05-08", "lastServicedMileage": 45200,
      "dueOn": "2026-11-08", "dueAtMileage": 51200,
      "intervalMiles": 6000, "intervalMonths": 6, "isCustomInterval": false,
      "totalSpent": 119.00,
      "openIssue": { "id": "019b...uuidv7", "componentKey": "tires",
                     "note": "Vibration at highway speed", "reportedOn": "2026-12-01",
                     "createdAt": "2026-12-01T18:22:00Z" } }
  ],
  "attention": [
    { "kind": "component", "key": "suspension", "label": "Suspension", "status": "NeedsRepair" },
    { "kind": "renewal", "key": "019b...uuidv7", "label": "Inspection", "status": "Overdue" }
  ]
}
```

- `status` is `Good`, `DueSoon`, `Overdue`, `NeedsRepair`, or `null` for untracked components.
- `lifeRemaining`, `lastServicedOn`, `lastServicedMileage`, `dueOn`, `dueAtMileage`, `intervalMiles`, `intervalMonths` and `openIssue` are nullable.
- `summary` counts only tracked components. The five counts sum to 13.
- `attention` contains only NeedsRepair, Overdue and DueSoon entries using the order in `docs/domain.md`. `status` is never null or Good there.
- `totalSpent` sums the full cost of every service record containing the component; the UI labels it "Spent on jobs including this".

```json
// PUT /vehicle/components/tires/interval
{ "intervalMiles": 5000, "intervalMonths": null }
```

At least one dimension must be non-null. Only tracked keys are accepted. The response is that component's updated `ComponentHealth`.

### Issues

```json
// POST /vehicle/components/suspension/issues
{ "note": "Knocking noise from the front left over bumps" }

// Issue
{ "id": "019b...uuidv7", "componentKey": "suspension",
  "note": "Knocking noise from the front left over bumps",
  "reportedOn": "2026-12-04", "createdAt": "2026-12-04T16:10:00Z" }
```

### Service records

```json
// POST or PUT /service-records
{ "performedOn": "2026-12-08", "mileage": 52300, "title": "Tire replacement",
  "category": "Repair", "cost": 540.00, "shop": "Main Street Tire", "notes": "",
  "componentKeys": ["tires"] }

// ServiceRecord
{ "id": "019b...uuidv7", "performedOn": "2026-12-08", "mileage": 52300,
  "title": "Tire replacement", "category": "Repair", "cost": 540.00,
  "shop": "Main Street Tire", "notes": "", "componentKeys": ["tires"],
  "createdAt": "2026-12-08T17:00:00Z", "updatedAt": "2026-12-08T17:00:00Z" }

// ServiceRecordPage
{ "items": [], "page": 1, "pageSize": 20, "total": 0 }
```

`from` and `to` are inclusive dates. `page` is at least 1; `pageSize` is 1–100. An unknown component or category filter, or `from > to`, returns 400. An unknown path id or another user's record returns 404. Component keys must exist and must not repeat. Zero components is valid. The list is newest first with the deterministic ordering defined in `docs/domain.md`.

`PUT` uses the same body as `POST`. Raising the record mileage raises the vehicle odometer; lowering or deleting it does not lower the odometer.

### Renewals

```json
// POST or PUT /renewals
{ "type": "Insurance", "provider": "Example Mutual", "expiresOn": "2026-12-30",
  "cost": 720.00, "notes": "Policy 123" }

// Renewal
{ "id": "019b...uuidv7", "type": "Insurance", "provider": "Example Mutual",
  "expiresOn": "2026-12-30", "cost": 720.00, "notes": "Policy 123",
  "status": "DueSoon", "createdAt": "2026-01-02T15:04:05Z",
  "updatedAt": "2026-01-02T15:04:05Z" }
```

`status` is calculated on read and is `Good`, `DueSoon` or `Overdue`. Renewals are ordered by `expiresOn` then id. Renewal costs do not appear in `CostStats`.

### Costs

```json
// GET /stats/costs
{
  "totalAllTime": 2147.00,
  "totalLast12Months": 863.00,
  "recordCount": 10,
  "byCategory": [
    { "category": "Maintenance", "total": 823.00 },
    { "category": "Repair", "total": 994.00 },
    { "category": "Inspection", "total": 25.00 },
    { "category": "Upgrade", "total": 260.00 },
    { "category": "Cosmetic", "total": 45.00 },
    { "category": "Other", "total": 0.00 }
  ],
  "byMonth": [
    { "month": "2026-01", "total": 0.00 }
  ]
}
```

- Only service records are included; renewal costs are excluded and the UI says "Service records only".
- `totalAllTime`, `byCategory` and `recordCount` cover all service records. All six categories are returned, including zero totals.
- `byMonth` always has exactly 12 chronological entries from oldest to newest, including zero months. The newest entry is the current UTC calendar month.
- `totalLast12Months` equals the sum of `byMonth`. It is not a rolling 365-day window.

## Ownership and visibility

Ownership is always derived from the signed-in account. The API never accepts a vehicle id or owner id from the client. A record belonging to another user is indistinguishable from a missing record and returns 404.

All text is UTF-8 and trimmed where the domain defines length limits. Unknown JSON fields are ignored by default; missing required fields and invalid enum values return 400.
