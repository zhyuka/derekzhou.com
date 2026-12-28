#!/usr/bin/env bash
# check: The recorded ground is today's world's
# apart: 43-dune-census (the gate's two ground sweeps, each a long CPU-bound run: one a shard, so neither doubles a unit part's)
# (the PC fast-checks lane, 2026-11-07) the sims stand on the world's real ground, recorded on the 4090
# (test/golden/ground/<seed>.json and .bin). (CI lane, 2026-11-14) measured, no longer a hash of a list of land
# sources (that list missed what seed 11 opens on, and passed a recording 47 m stale): tools/ground-fresh.mjs reads the
# world's own probe under SwiftShader on the page the recorder reads, at every third point of each recording, and a
# point off by more than 5 cm (the two devices agree to 3 mm) fails, saying how to re-record. A sky, cloud or star
# edit leaves the ground as it is and passes. playwright-core pinned as W7's.
if [ -z "${PW_CORE:-}" ]; then
  npm install --no-save --no-audit --no-fund --prefix "$RUNNER_TEMP/w7" playwright-core@1.49.1 > /dev/null
  export PW_CORE="$RUNNER_TEMP/w7/node_modules/playwright-core"
fi
node tools/ground-fresh.mjs
