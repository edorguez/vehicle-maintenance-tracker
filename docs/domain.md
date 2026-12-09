# Domain rules and data model

## Component catalog (fixed, defined in the Domain project, not in the database)

| Key | Name | Group | Default miles | Default months |
|-----|------|-------|--------------:|---------------:|
| `engine` | Engine (tune-up) | part | 30000 | 36 |
| `battery` | Battery | part | — | 48 |
| `brakes` | Brakes | part | 30000 | 36 |
| `tires` | Tires and wheels | part | 6000 | 6 |
| `suspension` | Suspension | part | 30000 | 24 |
| `steering` | Steering and alignment | part | 12000 | 12 |
| `transmission` | Transmission | part | 60000 | 60 |
| `exhaust` | Exhaust | part | 30000 | 24 |
| `engine-oil` | Engine oil | fluid | 5000 | 6 |
| `coolant` | Coolant | fluid | 60000 | 60 |
| `brake-fluid` | Brake fluid | fluid | 30000 | 36 |
| `transmission-fluid` | Transmission fluid | fluid | 60000 | 48 |
| `washer-fluid` | Washer fluid | fluid | — | 3 |
| `seats` | Seats | untracked | — | — |
| `radio` | Radio and audio | untracked | — | — |
| `body` | Body and glass | untracked | — | — |

There are 13 tracked components and 3 untracked components.

Intervals describe **service or inspection work**, not the physical lifespan measured by a sensor. They are generic starting points. The UI says: "Check your owner's manual."

`untracked` components can be tagged on records, appear in component history and the Parts panel, and are selectable in 3D. Their status is `null` and the UI label is "Untracked".

## Calendar and ordering

- "Today" means the current calendar day in UTC. `TimeProvider` supplies the clock; domain code receives `DateOnly today`.
- The latest service point for a component is the record with the newest `performed_on`, then highest `mileage`, then newest `created_at`, then id.
- History is newest first with the same tie-breakers.
- Month arithmetic uses `DateOnly.AddMonths`; for example, January 31 + 1 month is February 28 or 29.
- Future-dated records are accepted only up to UTC today + 1 day. A future-dated record can become the latest service point and resolve an issue under the same rules as any other record.

## Health rules

Inputs per tracked component: effective interval (override, else default), last service point, open issue flag, current mileage, today.

1. Open issue → **NeedsRepair**, life remaining 0.
2. No service record → **NoData**, life remaining null.
3. `mileageFraction = max(0, current − last.mileage) / intervalMiles` (0 if no mile interval).
4. `timeFraction = max(0, days(last.date → today)) / days(last.date → last.date + intervalMonths)` (0 if no month interval).
5. `used = max(mileageFraction, timeFraction)`.
6. `used ≥ 1.0` → **Overdue**; `used ≥ 0.8` → **DueSoon**; else **Good**.
7. `lifeRemaining = clamp(1 − used, 0, 1)`; `dueAtMileage = last.mileage + intervalMiles`; `dueOn = last.date + intervalMonths`.

Required tests: just below, at and above 0.8 and 1.0; miles-only; months-only; whichever comes first; month-end dates; current mileage below last mileage; today before a permitted future service date; open issue overrides everything; untracked components have no health status.

**Open issue** is derived, not stored as a flag. Only tracked components can have issues, and a component has at most one open issue.

An issue is open while no service record for that component satisfies both:

- `performed_on ≥ reported_on`
- `created_at > issue.created_at`

Any category can resolve an issue. Editing an older record cannot resolve it because its `created_at` does not change. Editing a resolving record so that it no longer qualifies, or deleting it, reopens the issue. Users can also delete an issue directly.

**Renewals:** expired (`expires_on < today`) → Overdue; today through 30 days inclusive → DueSoon; else Good. Renewal status is calculated on read.

**Needs attention order:** all **NeedsRepair**, then **Overdue**, then **DueSoon**. Within one status, components come first, ordered by ascending life remaining then key; renewals follow, ordered by nearest expiry then id. Good and untracked entries never appear. Summary counts cover tracked components only.

## Invariants

- One vehicle per user at most (unique index on `owner_id`). A new account has no vehicle until onboarding.
- Account: display name 1–80 characters; email is normalized and at most 256 characters; password 8–128 characters with uppercase, lowercase, digit and non-alphanumeric requirements.
- Vehicle: make and model 1–80 characters; year 1950 through UTC next year; nickname at most 80; plate at most 20; notes at most 2000.
- VIN is optional. When present it is exactly 17 characters, uppercase, and contains no I, O or Q.
- Mileage: integer 0–2,000,000.
- Record: title 1–120 characters; shop at most 160; notes at most 2000; cost 0–1,000,000.00 with at most 2 decimals; date from 1950 through UTC today + 1 day; component keys must exist and not repeat. Zero components is valid.
- Saving or updating a record with mileage above current mileage raises current mileage. It never lowers it. Deleting or lowering a record does not lower the current mileage.
- Manual odometer correction may lower mileage, but not below the highest existing record mileage.
- Interval override: at least one of miles (500–200,000) or months (1–120); only for tracked components. The override replaces both dimensions (a null disables that dimension).
- Issue note: 1–1000 characters; reported date is the UTC server day and is not client supplied. Only tracked components are eligible.
- Record categories: Maintenance, Repair, Inspection, Upgrade, Cosmetic, Other.
- Renewal: provider at most 160; notes at most 2000; optional cost follows the same money rule; `expires_on` is 1950 or later. Renewal types: Insurance, Registration, Inspection, Warranty, Other.
- Logging an Inspection service record does not automatically renew an Inspection renewal.

## Data model (snake_case, UUIDv7 ids, `numeric(10,2)` money, `date` for calendar days, `timestamptz` for instants)

Application users and all application entities use UUIDv7 ids. ASP.NET Core Identity tables keep their standard names; the application user adds `display_name`.

```
identity tables (ASP.NET Core Identity; user adds display_name; UUIDv7 primary key)
vehicles(id, owner_id UNIQUE FK, make, model, year, nickname?, plate?, vin?, current_mileage, notes?, created_at, updated_at)
interval_overrides(vehicle_id FK, component_key, interval_miles?, interval_months?)  PK(vehicle_id, component_key)
component_issues(id, vehicle_id FK, component_key, note, reported_on, created_at)
service_records(id, vehicle_id FK, performed_on, mileage, title, category, cost, shop?, notes?, created_at, updated_at)
  index (vehicle_id, performed_on DESC, mileage DESC, created_at DESC, id DESC)
service_record_components(service_record_id FK cascade, component_key)  PK(both); index (component_key)
renewals(id, vehicle_id FK, type, provider?, expires_on, cost?, notes?, created_at, updated_at)
  index (vehicle_id, expires_on)
```

Only one unresolved issue per component is enforced in the application transaction.

## Demo seed

Account: `demo@vehicle-maintenance-tracker.app` / `Demo!2345`, name "Alex Rivera". The account is seeded only when it does not exist. Seeding is idempotent and never recreates records the demo user deletes. **All dates are relative to the seeding day** so statuses stay meaningful on a fresh volume.

Car: 2019 Toyota Corolla "Daily", current mileage 52,300.

| # | Months ago | Mileage | Title | Category | Cost | Components |
|---|-----------:|--------:|-------|----------|-----:|------------|
| 1 | 42 | 11300 | Battery replacement | Repair | 189.00 | battery |
| 2 | 31 | 20800 | Cooling, brake and transmission fluid service | Maintenance | 310.00 | coolant, brake-fluid, transmission-fluid |
| 3 | 14 | 38300 | Front brake pads, rotors and suspension check | Repair | 465.00 | brakes, suspension |
| 4 | 12 | 40300 | Tune-up: spark plugs, filters, exhaust check | Maintenance | 320.00 | engine, exhaust |
| 5 | 9 | 43000 | Bluetooth head unit install | Upgrade | 260.00 | radio |
| 6 | 7 | 45200 | Tire rotation and alignment | Maintenance | 119.00 | tires, steering |
| 7 | 6 | 46200 | Annual state inspection | Inspection | 25.00 | (none) |
| 8 | 4 | 47700 | Oil and filter change | Maintenance | 74.00 | engine-oil |
| 9 | 2 | 50100 | Windshield replacement | Repair | 340.00 | body |
| 10 | 1 | 51400 | Interior detail and washer top-off | Cosmetic | 45.00 | seats, washer-fluid |

Issue: `suspension`, reported 5 days ago, "Knocking noise from the front left over bumps".

Renewals: Insurance expires in 21 days; Registration in 210 days; Inspection expires 10 days ago.

Expected health on a fresh seed (assert in an integration test): NeedsRepair = suspension. Overdue = tires, brake-fluid. DueSoon = battery, engine-oil. NoData = transmission. Good = engine, brakes, steering, exhaust, coolant, transmission-fluid, washer-fluid. Untracked = seats, radio, body.

Expected costs (assert in an integration test): all-time = $2,147.00; current UTC calendar month plus the previous 11 months = $863.00. The 12-month window uses the same relative seeding dates, so the record exactly 12 months old is excluded from `byMonth` and `totalLast12Months` but remains in `totalAllTime`.

`docker compose down -v` is the documented way to reset demo state. The five-status expectation applies only to a fresh volume.
