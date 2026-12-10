# Architecture decisions

| # | Decision | Why | Cost accepted |
|---|----------|-----|---------------|
| 1 | PostgreSQL only; no MongoDB or Redis | Data is relational and small; no measured need for a cache | Does not demo NoSQL (README explains where it would fit) |
| 2 | Cookie auth through a Next.js `/api` rewrite | HttpOnly cookie, same origin, no tokens in JavaScript, no CORS | A future mobile client needs token auth |
| 3 | Health and renewal status calculated on read | No stale or duplicated state | Recalculated per request (trivial at this size) |
| 4 | Procedural 3D car | Every component is addressable; no asset licensing | Stylized, not photorealistic |
| 5 | Light DDD, plain use-case classes | Shows boundaries without ceremony | No mediator pipeline |
| 6 | Migrate and seed on API startup | One-command run for reviewers | Production would use a separate migration step |
| 7 | At most one car per account (unique index) | Owner's scope | Multi-car needs the index dropped and routes with ids |
| 8 | TypeScript 6, ESLint 9, React 19.3 pins | Peer dependency limits of the toolchain | Revisit when the ecosystem catches up |
| 9 | .NET 11 (STS) rather than .NET 10 LTS | Requested latest stack; supported to Nov 2028 | If blocked in Task 3, fall back to .NET 10 LTS and record why |
| 10 | Costs use current UTC calendar month plus previous 11 | Keeps 12 buckets and totalLast12Months mutually consistent | Not a rolling 365-day window |
| 11 | Demo data is seeded once and reset with the database volume | Reviewers get one-command deterministic data without resurrecting edits | The five-status demo guarantee requires `docker compose down -v` |
| 12 | Third-party OpenCode skills are local-only and lock-pinned | Avoids redistributing unlicensed content and prevents moving-branch supply-chain drift | A new machine runs `./scripts/setup-skills.sh` |
| 13 | Untracked components appear in the Parts panel and 3D | Keeps the car and list synchronized for every selectable mesh | They show "Untracked", not a health estimate |
| 14 | API client generation is checked in CI | Prevents the committed client drifting from the OpenAPI contract | Regeneration requires a running API |
| 15 | Sharing one mutable demo account is local-only | Deployment is out of V1 scope; E2E tests use isolated state | Not suitable for a public shared deployment without reset/isolation |
| 16 | Motion runs on the Web Animations API, with presets in `web/src/lib/motion.ts` | `SPEC.md` names GSAP but it is not an installed dependency, and adding one is an ask-first change | Sequencing is per moment instead of a timeline library; adopting GSAP later means rewriting the runner in one file |
