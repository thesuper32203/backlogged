#!/bin/bash
set -e

# Piston's data_directory defaults to /piston; the official compose creates it via a
# volume mount. On Railway the volume mounts elsewhere, so create it ourselves or the
# API fails config validation ("Directory /piston does not exist") and never binds.
mkdir -p /piston/packages /piston/jobs

# Start Piston API in background
node /piston_api/src/index.js &
PISTON_PID=$!

echo "Waiting for Piston API to be ready..."
until curl -sf http://localhost:2000/api/v2/runtimes > /dev/null 2>&1; do
  sleep 3
done
echo "Piston API is ready."

install_runtime() {
  local lang=$1
  local version=$2
  local already_installed
  already_installed=$(curl -s http://localhost:2000/api/v2/runtimes | grep -c "\"$lang\"" || true)
  if [ "$already_installed" -eq "0" ]; then
    echo "Installing $lang $version..."
    curl -s -XPOST http://localhost:2000/api/v2/packages \
      -H 'Content-Type: application/json' \
      -d "{\"language\":\"$lang\",\"version\":\"$version\"}"
    echo "$lang $version installed."
  else
    echo "$lang already installed, skipping."
  fi
}

# Grader only supports python + javascript (typescript runs on the js runtime).
# Java is unused and is the largest package — installing it filled the volume
# ("No space left on device" during python extraction). Keep this list minimal.
install_runtime "python"     "3.10.0"
install_runtime "javascript" "18.15.0"

echo "All runtimes ready. Piston is live on port 2000."
wait $PISTON_PID
