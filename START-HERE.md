# Start here

## 1. Prepare (completed 2026-12-09)

1. Install Git, Docker, .NET 11 SDK, Node 26, pnpm 12, GitHub CLI and OpenCode using Homebrew, nvm or the existing installer if a version is missing.
2. Copy the planning pack into this repository, including the hidden `.opencode` folder, then `git init`.
3. Run `./scripts/setup-skills.sh`. It installs project-local skills for OpenCode, pins their source revisions and writes `skills-lock.json`.
4. In OpenCode: `/connect` (sign in with your Go account), then `/models`.
5. Read `SPEC.md` and answer its owner decisions. The status is now "approved".
6. Commit: `docs: add approved spec, design and plan`.
7. Create a **private** GitHub repository and push, so Task 4 can obtain a green CI run. Make it public only in Task 32 after owner approval.

## 2. Validation (completed)

The specification and plan were challenged without writing product code. The approved corrections cover the API contract, issue rules, cost window, auth persistence, quality tooling, task dependencies, naming and release checks.

If a later change is needed, write a delta spec (`SPEC-<change>.md`) and wait for owner approval before changing behavior.

## 3. Build loop

1. New session for each task (keeps context small and cheap).
2. Pick the full model id listed on the task with `/models`.
3. Run `/next`.
4. Try it yourself.
5. At checkpoints: run `/review` with the *other* model.
6. After 3D, motion or auth tasks: run `/explain`.
7. Tick a task only after verification passes, then commit.

## Models and allowance

Use the full ids with the `opencode-go/` prefix (confirm with `/models`). All Go models draw from the same allowance.

| Model id | Use for |
|----------|---------|
| `opencode-go/kimi-k3.1-pro` | Validation, 3D, motion, visual review. The strongest model, so ration it |
| `opencode-go/glm-5.3` | Default builder: backend, forms, ordinary UI |
| `opencode-go/deepseek-v4.1-flash` | Docker, CI, docs, boilerplate |

Check the OpenCode console for current limits and image support before relying on an unverified claim. Never pick a model marked "Contributor" or "Free"; those may retain or train on prompts.

## When you review the demo

Write changes as a short delta spec (`SPEC-<change>.md`), as the spec-driven-development skill describes, instead of free-form requests. Stop at every checkpoint for owner approval.
