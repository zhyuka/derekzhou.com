#!/usr/bin/env bash
if [ -z "${PW_CORE:-}" ]; then
  npm install --no-save --no-audit --no-fund --prefix "$RUNNER_TEMP/w7" playwright-core@1.49.1
  export PW_CORE="$RUNNER_TEMP/w7/node_modules/playwright-core"
fi
rc=0; node tools/checks/lib/gust-glsl.mjs "$RUNNER_TEMP/gust-glsl" || rc=$?
if [ $rc -eq 2 ]; then echo "::warning::the gust check could not run (no WebGL2 context on the runner?)"; exit 0; fi
exit $rc
