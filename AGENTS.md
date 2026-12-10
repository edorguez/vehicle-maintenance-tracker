# Vehicle Maintenance Tracker: agent rules

Vehicle maintenance tracker. ASP.NET Core 11 + EF Core + PostgreSQL 19 API, Next.js 16 web, Docker Compose.

## Sources of truth (read only what the task needs)
- `SPEC.md`: scope, stack, structure, commands, boundaries
- `docs/domain.md`: business rules, data model, demo seed
- `docs/api.md`: HTTP contract
- `DESIGN.md`: visuals, 3D, motion, accessibility
- `CONSTRAINTS.md`: definition of done
- `tasks/plan.md`, `tasks/todo.md`: order of work

The spec and plan already exist. **Do not regenerate or overwrite them.** If something is wrong or missing, say so, propose the smallest edit, and wait.

## Skills
Check for a matching skill before acting, load it with the `skill` tool, and follow it fully.

| Intent | Skill |
|--------|-------|
| Build a task | `incremental-implementation`, `test-driven-development` |
| Any library or framework API | `source-driven-development` |
| API design | `api-and-interface-design`, `dotnet-webapi` |
| UI | `frontend-ui-engineering`, `frontend-design`, `web-design-guidelines`, `vercel-react-best-practices`, `vercel-composition-patterns` |
| Animation | `gsap-core`, `gsap-react`, `gsap-timeline`, `gsap-performance`, `gsap-plugins` |
| EF Core queries | `optimizing-ef-core-queries`; verify .NET 11 APIs with `source-driven-development` |
| Coverage | `coverage-analysis` |
| Auth, input, storage | `security-and-hardening` |
| Bug or failing check | `debugging-and-error-recovery` |
| Review | `code-review-and-quality`, `accessibility-engineering` |
| Commits | `git-workflow-and-versioning` |
| Release | `shipping-and-launch` |
| Decisions and docs | `documentation-and-adrs` |

Precedence: `SPEC.md` and `DESIGN.md` beat any skill's general advice. `design-taste-frontend` is intentionally not installed because its marketing-site rules conflict with this application.

Installed third-party skills are local development tooling. Review them before use and never add their bodies, scripts or hooks to the product bundle or public API.

## Working rules
1. One task from `tasks/todo.md` at a time. State the plan in a few lines, then implement.
2. Your training data is probably older than this stack. Check official docs for .NET 11, EF Core 11, Next.js 16, React 19 and three.js r187 before using an API.
3. Verify with real commands and show the output. "Should work" is not evidence.
4. Tick the task in `tasks/todo.md`, then commit: Conventional Commits, one task per commit or a few small ones.
5. Stop at every checkpoint and wait for the owner.
6. Do not add features, dependencies or abstractions that the task does not need.
7. Regenerate and commit the API client whenever the contract changes.
8. Use the full `backend/VehicleMaintenanceTracker.slnx` paths and root-relative commands in `SPEC.md`; bare `dotnet test` from the repository root is not a valid verification step.
9. The owner must defend this code in an interview: prefer clear over clever, and explain non-obvious 3D and animation code.
10. Use `opencode-go/deepseek-v4.1-flash` for every agent, subagent and session. It is the only model allowed for this project (owner decision 2026-12-10).
