#!/bin/bash
set -e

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

install_runtime "python"     "3.10.0"
install_runtime "javascript" "18.15.0"
install_runtime "java"       "15.0.2"

echo "All runtimes ready. Piston is live on port 2000."
wait $PISTON_PID
