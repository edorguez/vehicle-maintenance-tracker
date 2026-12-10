#!/usr/bin/env bash
# CONSTRAINTS.md: Domain line coverage must be at least 90%.
# The NuGet package is pinned in backend/Directory.Packages.props; this script
# owns the threshold so the check is one command everywhere.
set -euo pipefail

threshold=90
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
results="$root/TestResults/domain-coverage"
report="$results/domain.cobertura.xml"

rm -rf "$results"

dotnet test "$root/backend/tests/VehicleMaintenanceTracker.Domain.Tests/VehicleMaintenanceTracker.Domain.Tests.csproj" \
  --results-directory "$results" \
  -- \
  --coverage \
  --coverage-output domain.cobertura.xml \
  --coverage-output-format cobertura \
  --coverage-settings "$root/backend/tests/coverage-settings.xml"

python3 - "$report" "$threshold" <<'PY'
import sys
import xml.etree.ElementTree as ET

report_path, threshold = sys.argv[1], float(sys.argv[2])
root = ET.parse(report_path).getroot()
line_rate = float(root.get("line-rate", "0"))
covered = int(root.get("lines-covered", "0"))
valid = int(root.get("lines-valid", "0"))
percent = line_rate * 100

print(f"Domain line coverage: {percent:.2f}% ({covered}/{valid} lines), threshold {threshold:.0f}%")

if percent + 1e-9 < threshold:
    print(f"FAILED: Domain line coverage {percent:.2f}% is below {threshold:.0f}%.")
    sys.exit(1)
PY
