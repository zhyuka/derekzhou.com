#!/usr/bin/env bash
if [ -z "${PW_CORE:-}" ]; then
  npm install --no-save --no-audit --no-fund --prefix "$RUNNER_TEMP/w7" playwright-core@1.49.1
  export PW_CORE="$RUNNER_TEMP/w7/node_modules/playwright-core"
fi
rc=0; node test/shaders.mjs build/site --compile || rc=$?
if [ $rc -eq 0 ]; then node test/shaders.mjs build/site --compile --device webkit || rc=$?; fi
if [ $rc -eq 2 ]; then
  if [ -n "${GITHUB_ACTIONS:-}" ]; then echo "::error::the shaders' compile check could not run (its reason is above): on a runner that is a failure, not a pass"; exit 1; fi
  echo "::warning::the shaders' compile check: skipped here, it could not run (no WebGL2 on this machine?)"; exit 0
fi
exit $rc
