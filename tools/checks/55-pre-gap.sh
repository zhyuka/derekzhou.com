#!/usr/bin/env bash
# check: Over the still before the show, on the real clock: PRE adds no freeze, and never runs on a CPU renderer
# alone: it times the frames (SwiftShader on the real clock: the checks beside it would lengthen every gap)
# plant: {"file": "src/world/497-pre-birds.js", "find": "    if (!PRE.wd) {\n", "with": "    if (false) {\n", "why": "PRE begun before the warm table's draws have run: the canvas shown over queued work, the birds held seconds"}
# plant: {"file": "src/world/497-pre-birds.js", "find": "    if (!WARM.done && !pfWarmed()) return;", "with": "    if ((!WARM.done && !pfWarmed()) || !BOOT.world) return;", "why": "PRE waits for a later stage (the world ready): the first motion comes only with the show"}
# plant: {"file": "src/world/520-start.js", "find": "booted = true; BOOT.startAt = clockNow();\n    recMark('boot start');\n    boot();\n", "with": "booted = true; BOOT.startAt = clockNow();\n    recMark('boot start');\n    setTimeout(boot, 2000);\n", "why": "the boot 2 s late before its work (stage C): the first motion 2 s later"}
# plant: {"file": "src/world/520-start.js", "find": "    if (cpuGL()) { DEAD = true; return; }\n    preFetch();", "with": "    preFetch();\n    if (cpuGL()) { DEAD = true; return; }", "why": "the sidecar asked for on a CPU renderer, where the world keeps the still sky"}
# (SPEED, 2026-12-10; the hub's ask at 09:36Z) PRE (src/world/497-pre-birds.js) on the real clock. A --side twin of this
# build with one sidecar baked (as 54-pre-veil), then tools/pre-gap.mjs: three loads of the gates' phone on SwiftShader,
# real fences. With PRE, the longest gap between frames over the 1.5 s from its first bird is no more than the no-PRE
# boot's longest over the same span of the boot + 250 ms (tools/pre-gap.mjs SLACK; the span placed as far after its warm table's
# last draw as PRE's first bird was after the PRE boot's: the two boots are not aligned in time, #648's gate); under a CPU renderer's name PRE never starts and the world never fetches
# the sidecar (hour.js's preload may ask once: never twice; cpuGL). The first motion barred (the hub, 2026-12-10): PRE's first bird by 5,840 ms and the show with PRE by 22,260 ms
# after navigation (1.5 x the medians of 25 gates), the world's first program link in the PRE load, the browser's first, by 657 ms (its runner median, 157, + 500) (tools/pre-gap.mjs PRE_MAX, SHOW_MAX, LINK_MAX). playwright-core pinned as W7's.
set -e
if [ -z "${PW_CORE:-}" ]; then
  npm install --no-save --no-audit --no-fund --prefix "$RUNNER_TEMP/w7" playwright-core@1.49.1 > /dev/null
  export PW_CORE="$RUNNER_TEMP/w7/node_modules/playwright-core"
fi
TW="$RUNNER_TEMP/gap-twin"; SIDE="$RUNNER_TEMP/gap-side"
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
node tools/pre-gap.mjs "http://127.0.0.1:$PORT/"
