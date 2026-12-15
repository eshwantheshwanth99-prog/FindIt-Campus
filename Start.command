#!/bin/bash
set -e
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null || ! command -v npm >/dev/null || ! node -e 'process.exit(Number(process.versions.node.split(".")[0])<24?1:0)'; then
  echo "Install Node.js 24, then run Start.command again."
  exit 1
fi
if ! node -e 'for(const name of Object.keys(require("./package.json").dependencies)) require(name)' >/dev/null 2>&1; then
  echo "Installing FindIt packages. Stay online and keep this window open."
  npm ci --no-audit --no-fund
fi
export PORT=3110
export FINDIT_LAUNCH=1
echo "FindIt Campus | Student and Professor"
echo "Keep this window open. Press Control+C to stop."
exec node server.js --local
