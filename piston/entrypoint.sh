#!/bin/bash
set -e

# Piston's data_directory defaults to /piston; ensure it exists before the base
# startup chowns it (the volume mounts here on Fly).
mkdir -p /piston/packages /piston/jobs

# Install the runtimes the grader needs, in the background, once the API is up.
# Only python + node (typescript runs on the node runtime). Java is unused.
# Idempotent: skips a runtime already present so restarts stay fast.
(
  until curl -sf http://localhost:2000/api/v2/runtimes > /dev/null 2>&1; do
    sleep 3
  done
  echo "Piston API is ready; ensuring runtimes."
  for entry in "python 3.10.0" "node 18.15.0"; do
    set -- $entry
    if [ "$(curl -s http://localhost:2000/api/v2/runtimes | grep -c "\"$1\"")" = "0" ]; then
      echo "Installing $1 $2..."
      curl -s -XPOST http://localhost:2000/api/v2/packages \
        -H 'Content-Type: application/json' \
        -d "{\"language\":\"$1\",\"version\":\"$2\"}"
      echo "$1 $2 installed."
    else
      echo "$1 already installed, skipping."
    fi
  done
  echo "All runtimes ready."
) &

# Hand off to the real Piston startup: it initializes the isolate cgroup v2
# hierarchy and runs the API as the piston user. Skipping this (as we did before)
# leaves isolate without a cgroup, so every /execute crashes the request.
exec /piston_api/src/docker-entrypoint.sh
