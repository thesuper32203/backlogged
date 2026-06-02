#!/usr/bin/env bash
# Install the language runtimes backlogged grades against into a running Piston instance.
# A fresh Piston container has zero runtimes, so /runtimes is empty until this runs.
#
# Usage:  ./install-runtimes.sh            # uses http://localhost:2000/api/v2
#         PISTON_URL=http://host:2000/api/v2 ./install-runtimes.sh
set -euo pipefail

BASE="${PISTON_URL:-http://localhost:2000/api/v2}"

# language:version pairs to install. Bump versions as needed; piston.ts resolves
# whatever is installed, so the app does not care about the exact numbers.
RUNTIMES=(
  "python:3.10.0"
  "node:18.15.0"
  "typescript:5.0.3"
)

echo "Waiting for Piston at ${BASE} ..."
for i in $(seq 1 60); do
  if curl -sf "${BASE}/runtimes" >/dev/null 2>&1; then
    echo "Piston is up."
    break
  fi
  if [ "$i" -eq 60 ]; then
    echo "Timed out waiting for Piston. Is the container running? (docker compose ps)" >&2
    exit 1
  fi
  sleep 1
done

for entry in "${RUNTIMES[@]}"; do
  lang="${entry%%:*}"
  ver="${entry##*:}"
  echo "Installing ${lang} ${ver} ..."
  curl -sf -X POST "${BASE}/packages" \
    -H "Content-Type: application/json" \
    -d "{\"language\":\"${lang}\",\"version\":\"${ver}\"}" \
    && echo " ok" \
    || echo " (already installed or unavailable — check ${BASE}/packages)"
done

echo
echo "Installed runtimes:"
curl -sf "${BASE}/runtimes"
echo
echo "Done. Set PISTON_URL=${BASE} in frontend/.env.local"
