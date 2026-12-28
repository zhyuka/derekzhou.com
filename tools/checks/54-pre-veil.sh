#!/usr/bin/env bash
set -e
if [ -z "${PW_CORE:-}" ]; then
  npm install --no-save --no-audit --no-fund --prefix "$RUNNER_TEMP/w7" playwright-core@1.49.1 > /dev/null
  export PW_CORE="$RUNNER_TEMP/w7/node_modules/playwright-core"
fi
TW="$RUNNER_TEMP/pre-twin"; SIDE="$RUNNER_TEMP/pre-side"
rm -rf "$TW" "$SIDE"
node tools/gpu/twin.js --side "$(pwd)" build/site "$TW" > "$RUNNER_TEMP/twin.log" 2>&1 || { cat "$RUNNER_TEMP/twin.log"; exit 1; }
node tools/stills-twin.mjs site/index.html "$TW" > /dev/null
PORT=$((20000 + RANDOM % 20000))
node tools/gpu/cfserve.js "$TW" "$PORT" > "$RUNNER_TEMP/serve.log" 2>&1 &
SRV=$!
trap 'kill $SRV 2>/dev/null || true' EXIT
for t in $(seq 1 50); do curl -fsS -o /dev/null "http://127.0.0.1:$PORT/" && break; sleep 0.2; done
node tools/gpu/bake-stills.js --soft --side --url "http://127.0.0.1:$PORT/" --twin "$TW" --out "$SIDE" --skies dusk --ks 9 --tiers hi --shapes 393x861 > "$RUNNER_TEMP/bake.log" 2>&1 || { cat "$RUNNER_TEMP/bake.log"; exit 1; }
mkdir -p "$TW/assets/still"
cp "$SIDE/dusk-9-hi-393x861.side.json" "$TW/assets/still/"
node tools/pre-veil.mjs "http://127.0.0.1:$PORT/"
