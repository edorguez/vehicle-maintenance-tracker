#!/usr/bin/env bash
# Install reviewed, pinned OpenCode skills into local agent paths.
# Run from the repository root after activating Node 26.
set -euo pipefail

SKILLS_CLI_VERSION="1.10.1"
ADDY_COMMIT="57d90c8b288b6d87787e6451f24af6e095ef4488"
ANTHROPIC_COMMIT="c82f95bc9d46711013adb11f692bcd915f559ce0"
GSAP_COMMIT="aed9cfd3277740755f6bfc1155c7aa645403b760"
VERCEL_COMMIT="5a37a6329fbad3666c3207392a6a7c0110e92efb"
DOTNET_COMMIT="9303d2c59faa933076fb5f9b9efdb6bd6e72fcc0"

ADDY_SKILLS=(
  using-agent-skills spec-driven-development planning-and-task-breakdown
  constraint-driven-development incremental-implementation test-driven-development
  context-engineering source-driven-development doubt-driven-development
  frontend-ui-engineering api-and-interface-design browser-testing-with-devtools
  debugging-and-error-recovery code-review-and-quality code-simplification
  security-and-hardening performance-optimization accessibility-engineering
  git-workflow-and-versioning ci-cd-and-automation documentation-and-adrs
  shipping-and-launch
)
GSAP_SKILLS=(gsap-core gsap-react gsap-timeline gsap-performance gsap-plugins)

export DISABLE_TELEMETRY=1
mkdir -p .agents/references .agents/licenses

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

skill_add() {
  npx --yes "skills@${SKILLS_CLI_VERSION}" add "$@" -a opencode --copy -y
}

add_repo_skills() {
  local source="$1"
  shift
  local args=()
  local skill
  for skill in "$@"; do
    args+=(--skill "$skill")
  done
  skill_add "$source" "${args[@]}"
}

skill_add "https://github.com/anthropics/skills/tree/${ANTHROPIC_COMMIT}/skills/frontend-design"
add_repo_skills "greensock/gsap-skills@${GSAP_COMMIT}" "${GSAP_SKILLS[@]}"
skill_add "https://github.com/vercel-labs/agent-skills/tree/${VERCEL_COMMIT}/skills/react-best-practices"
skill_add "https://github.com/vercel-labs/agent-skills/tree/${VERCEL_COMMIT}/skills/web-design-guidelines"
skill_add "https://github.com/vercel-labs/agent-skills/tree/${VERCEL_COMMIT}/skills/composition-patterns"

skill_add "https://github.com/dotnet/skills/tree/${DOTNET_COMMIT}/plugins/dotnet-aspnetcore/skills/dotnet-webapi"
skill_add "https://github.com/dotnet/skills/tree/${DOTNET_COMMIT}/plugins/dotnet-data/skills/optimizing-ef-core-queries"
skill_add "https://github.com/dotnet/skills/tree/${DOTNET_COMMIT}/plugins/dotnet-test/skills/coverage-analysis"

# Addy's skills share references across the pack; the CLI installs each skill
# independently, so fetch the referenced pack material at the same revision.
git clone --quiet --no-checkout https://github.com/addyosmani/agent-skills "$tmp/agent-skills"
git -C "$tmp/agent-skills" checkout --quiet "$ADDY_COMMIT"
cp -R "$tmp/agent-skills/references/." .agents/references/
add_repo_skills "addyosmani/agent-skills@${ADDY_COMMIT}" "${ADDY_SKILLS[@]}"

# Keep upstream license notices beside the local-only copies.
cp "$tmp/agent-skills/LICENSE" .agents/licenses/addyosmani-agent-skills-LICENSE.txt
curl -fsSL "https://raw.githubusercontent.com/anthropics/skills/${ANTHROPIC_COMMIT}/skills/frontend-design/LICENSE.txt" \
  -o .agents/licenses/anthropic-frontend-design-LICENSE.txt
curl -fsSL "https://raw.githubusercontent.com/greensock/gsap-skills/${GSAP_COMMIT}/LICENSE" \
  -o .agents/licenses/greensock-gsap-skills-LICENSE.txt
curl -fsSL "https://raw.githubusercontent.com/dotnet/skills/${DOTNET_COMMIT}/LICENSE" \
  -o .agents/licenses/dotnet-skills-LICENSE.txt

echo "Installed pinned OpenCode skills. Review .agents/skills and skills-lock.json before use."
