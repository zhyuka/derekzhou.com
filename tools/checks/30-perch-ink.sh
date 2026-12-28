#!/usr/bin/env bash
if [ -z "${PW_CORE:-}" ] && ! node -e "require.resolve('playwright')" 2>/dev/null; then
  npm install --no-save --no-audit --no-fund --prefix "$RUNNER_TEMP/pw" playwright-core@1.49.1 > /dev/null
  export PW_CORE="$RUNNER_TEMP/pw/node_modules/playwright-core"
fi
node tools/birds/perch/make.mjs --check
