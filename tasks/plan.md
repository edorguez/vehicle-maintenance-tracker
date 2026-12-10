# Implementation Plan: Vehicle Maintenance Tracker V1

Source spec: `SPEC.md`. Task details: `tasks/todo.md`.

## Overview

Build thin vertical slices on a running Docker skeleton. Prove the riskiest visual work (the procedural 3D car) with fixture data early, then wire it to the tested domain once records and health exist. The schedule is an estimate, not a deadline; quality and every acceptance criterion take priority.

## Dependency graph

```
skeleton ─┬─> 3D spike ──────────────────────────────┐
          └─> auth ─> vehicle ─> catalog + rules ─> records ─> health ─> garage wiring ─> motion ─> ship
                                                        └─> paperwork, costs ─┘
```

## Phases

| Phase | Tasks | Outcome |
|-------|------:|---------|
| 0. Foundation setup | docs, Git, skills, toolchain | Approved docs, private GitHub remote, reproducible OpenCode environment |
| 1. Walking skeleton | 1–4 | Backend, web, PostgreSQL, Compose and CI running together |
| 2. 3D risk spike | 5 | Procedural car proven with fixture data |
| 3. Identity and vehicle | 6–10 | Registration, demo login, persistent sessions, onboarding and shell |
| 4. Core service log | 11–15 | Tested health rules and complete maintenance CRUD/history |
| 5. Health and garage | 16–21 | Live health, issues, synchronized car/list, drawer and intervals |
| 6. Paperwork and costs | 22–24 | Renewal CRUD, attention entries and deterministic spending reports |
| 7. Motion and accessibility | 25–28 | Reduced-motion-safe animation, responsive and accessible UI |
| 8. Release | 29–32 | Isolated E2E, security review, docs, clean clone and owner release checklist |

## Cut order if the estimate slips

Cut only optional polish, never a user story:

1. Stretch goals (fuel log, CSV, receipts)
2. Bloom, idle rotation, route transitions
3. Two of the less important motion moments
4. By-month chart presentation (keep its API and text totals)

US-10 interval editing and US-12 by-month data remain required. Any change to an acceptance criterion needs an owner-approved delta spec.

## Risks

| Risk | Impact | Mitigation |
|------|--------|------------|
| 3D takes too long | High | Spike in Task 5; primitives only; timebox, then simplify shapes |
| Models use outdated APIs | High | `source-driven-development`; exact versions in SPEC |
| New .NET 11 / PostgreSQL 19 rough edges | Medium | Prove full stack in Task 3; if blocked, use .NET 10 LTS / PostgreSQL 18 with a recorded delta decision |
| Animations break tests or feel slow | Medium | Reduced motion in tests; fixed durations in DESIGN.md; input never blocked |
| Model allowance runs out | Medium | Full model ids per task; short sessions; one task each |
| Owner cannot explain generated code | High | Run `/explain` after every 3D, motion and auth task |
| Shared demo state drifts | Medium | Reset with `docker compose down -v`; E2E tests use isolated users/state |
| Skills drift or contain unsafe instructions | Medium | Pinned commits, local-only installs, reviewed before use, no auto-update |

## Model per kind of work (OpenCode Go)

> Owner decision 2026-12-10: `opencode-go/deepseek-v4.1-flash` is the default and only model for this project, including the task factory. The table below and the per-task **Model** lines in `tasks/todo.md` are planning history; the factory ignores them.

| Work | Model id |
|------|----------|
| Validation, 3D, motion, visual polish | `opencode-go/kimi-k3.1-pro` |
| Backend, forms, ordinary UI | `opencode-go/glm-5.3` |
| Docker, CI, docs, boilerplate | `opencode-go/deepseek-v4.1-flash` |
| Review | the model that did **not** write the code; final security review uses `opencode-go/kimi-k3.1-pro` when GLM or DeepSeek wrote the latest changes |

## Task list

1. Backend solution skeleton
2. Web skeleton with design tokens
3. Docker Compose walking skeleton
4. Continuous integration
5. 3D car spike with fake data
6. Register, sign in, sign out API
7. Demo account sign-in API
8. Login and register screens
9. Vehicle API
10. Onboarding, app shell and sign-out
11. Catalog and health rules (test-first)
12. Create and list service records API
13. Read, update and delete record API
14. Log service form
15. History screen
16. Health and issues API
17. Demo history seed
18. Component panel and Parts/Fluids pill
19. Wire the 3D car to live data
20. Component drawer
21. Service interval settings
22. Paperwork (renewals)
23. Cost statistics API
24. Costs screen
25. Login and ignition motion
26. Garage entrance and diagnostic sweep
27. Interaction and "service saved" motion
28. Responsive and accessibility pass
29. End-to-end tests
30. Security and code review
31. README and docs
32. Release check

## Checkpoints

Stop for owner approval after Tasks 4, 5, 10, 15, 21, 27 and 32. A checkpoint requires all applicable checks, a review with the other model, and an owner decision before continuing.

## Status

Completed: Tasks 1–15. The per-task checkboxes live in `tasks/todo.md`.
