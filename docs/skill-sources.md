# Reviewed OpenCode skill sources

Installed locally by `scripts/setup-skills.sh` under OpenCode-discovered paths. Third-party skill bodies are ignored by Git; `skills-lock.json` pins every source commit and content hash so another machine can restore them. Upstream license notices are kept under the ignored `.agents/licenses/` directory when the upstream repository provides one.

| Source | Commit | Selected skills | License |
|--------|--------|-----------------|---------|
| `addyosmani/agent-skills` | `57d90c8b288b6d87787e6451f24af6e095ef4488` | 22 lifecycle and engineering skills | MIT |
| `anthropics/skills` | `c82f95bc9d46711013adb11f692bcd915f559ce0` | `frontend-design` | Per-skill `LICENSE.txt` |
| `greensock/gsap-skills` | `aed9cfd3277740755f6bfc1155c7aa645403b760` | `gsap-core`, `gsap-react`, `gsap-timeline`, `gsap-performance`, `gsap-plugins` | MIT |
| `vercel-labs/agent-skills` | `5a37a6329fbad3666c3207392a6a7c0110e92efb` | `vercel-react-best-practices`, `web-design-guidelines`, `vercel-composition-patterns` | No repository license file was published at the reviewed commit; installed locally only and not redistributed |
| `dotnet/skills` | `9303d2c59faa933076fb5f9b9efdb6bd6e72fcc0` | `dotnet-webapi`, `optimizing-ef-core-queries`, `coverage-analysis` | MIT |

## Deliberately excluded

- `leonxlnx/taste-skill` / `design-taste-frontend`: its static-export, marketing-page, photography-led rules conflict with this data application and the approved diagnostic-bay design.

## Browser tooling

`opencode.json` configures `chrome-devtools-mcp@1.16.0` with an isolated browser profile and telemetry disabled. It never attaches to the owner's personal Chrome profile.

## Update policy

Do not enable automatic skill updates. A skill update requires:

1. Reviewing the upstream diff and security audit.
2. Updating the pinned commit in `scripts/setup-skills.sh`.
3. Regenerating `skills-lock.json`.
4. Re-running the relevant quality gates.
