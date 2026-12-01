#!/usr/bin/env bash
# check: The flood's shape: one pageshow, one link click(), never location. or history.
# enforces: work-flood
# (work-flood, the spec's PR 2, 2026-11-30) The Work link's flood. First its shape in the shipped world: exactly one
# pageshow listener and exactly one link click() (FLOOD.link.click()) in world.js, and no location. or history. in the
# flood's section. The flood itself is measured in the gates' browser by the gate's own job (gate.yml's flood:
# .github/ci/flood.mjs, minutes on SwiftShader, too long for a validate shard); the planner's proofs (no hole, the caps)
# are test/unit/flood.mjs, in check 24.
# plant: {"file": "src/world/346-work-flood.js", "find": "    FLOOD.link.click();\n", "with": "    FLOOD.link.click(); FLOOD.link.click();\n", "why": "the link followed twice"}
set -e
W=build/src/world.js
[ -f "$W" ] || W=build/site/world.js
n=$(grep -o "addEventListener('pageshow'" "$W" | wc -l)
[ "$n" = 1 ] || { echo "::error::$n pageshow listeners in the world (exactly one: the flood's)"; exit 1; }
n=$(grep -o "FLOOD\.link\.click()" src/world/346-work-flood.js | wc -l)
[ "$n" = 1 ] || { echo "::error::$n link click() calls in the flood (exactly one)"; exit 1; }
if grep -nE '\blocation\.|\bhistory\.' src/world/346-work-flood.js; then echo "::error::the flood follows the link by location. or history., never by its click()"; exit 1; fi
