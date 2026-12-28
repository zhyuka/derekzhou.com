#!/usr/bin/env bash
# check: One air: the world's one state of wind, light and clock
# enforces: one-world-state
# kind: fast
# (the AIR lane, 2026-11-15) src/world/215-air.js holds the wind, the key light, the sky's sun, the clock, the weather,
# the landing's heading and the cruise band; every other system reads them there. tools/checks/lib/one-air.mjs: the
# air's names declared and written only there (tools/where.mjs), and no wind or sun literal in any other section, the
# realms or the billows' shader; the score's breeze the feed's air (the world's wind by sky), no table of its own, and its wind the feed's (the air heard at the camera), no direction of its own. test/unit/air.mjs holds every reader to the one wind and the one key by value.
node tools/checks/lib/one-air.mjs "$RUNNER_TEMP"
