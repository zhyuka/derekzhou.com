#!/usr/bin/env bash
W=build/src/world.js
[ -n "$W" ] && [ -f "$W" ] || { echo "::error::no build/src/world.js for W7's unit test"; exit 1; }
if [ -z "${PW_CORE:-}" ]; then
  npm install --no-save --no-audit --no-fund --prefix "$RUNNER_TEMP/w7" playwright-core@1.49.1
  export PW_CORE="$RUNNER_TEMP/w7/node_modules/playwright-core"
fi
rc=0; node tools/checks/lib/w7_unit.js "$W" --engine chromium > "$RUNNER_TEMP/w7.json" || rc=$?
tail -1 "$RUNNER_TEMP/w7.json"
if [ $rc -eq 2 ]; then
  if [ -n "${GITHUB_ACTIONS:-}" ]; then echo "::error::W7's unit test could not run (its reason is above): on a runner that is a failure, not a pass"; exit 1; fi
  echo "::warning::W7's unit test: skipped here, it could not run (no WebGL2 on this machine?)"; exit 0
fi
if [ $rc -ne 0 ]; then cat "$RUNNER_TEMP/w7.json"; echo "::error::W7's unit test: the composite's tail is not the encode and the dither"; exit 1; fi
for m in lift dark panel; do
  rc=0; node tools/checks/lib/w7_unit.js "$W" --engine chromium --mutate $m > /dev/null || rc=$?
  if [ $rc -ne 1 ]; then echo "::error::W7's unit test no longer catches a planted $m (exit $rc)"; exit 1; fi
  echo "a planted $m is caught"
done
