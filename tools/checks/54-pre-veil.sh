#!/usr/bin/env bash
# check: Over the still before the show, the ink birds alone: no veil, no bird held mid-air
# plant: {"file": "src/world/497-pre-birds.js", "find": "gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);", "with": "gl.clearColor(0, 0, 0, 0.03); gl.clear(gl.COLOR_BUFFER_BIT);", "why": "a veil over the still: the canvas cleared to a step of black in place of nothing"}
# plant: {"file": "src/world/497-pre-birds.js", "find": "M.step(SIM_DT);", "with": "0;", "why": "the birds over the still held mid-air: drawn, never stepped"}
# (SPEED, 2026-12-10; the hub's ask at 00:36Z and 03:40Z) PRE (src/world/497-pre-birds.js: until the world shows, the ink
# birds fly over the opening's still). A --side twin of this build (tools/gpu/twin.js --side: the world made from src/, as
# the stills job makes it), its still's preload put back (tools/stills-twin.mjs); one opening's sidecar baked on
# SwiftShader (tools/gpu/bake-stills.js --side: dusk-9-hi-393x861, the gates' phone at dusk under the harness's
# entropy); then tools/pre-veil.mjs on the gates' phone: with the boot held (the GPU's fences unsignalled) PRE draws for
# 3 s; no page pixel off a bird or its halo more than a step from the still's, no two 96 ms frames the same, the show
# once the fences are let go. playwright-core pinned as W7's.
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
