#!/usr/bin/env bash
# check: The boot shows within its frames, its GPU work before the show no heavier, on every device profile
# (the PC fast-checks lane, 2026-11-07) the boot on the fake page: each device profile's frames to the world's show
# against test/golden/boot-frames.json, in seconds without a GPU; a boot that shows later, or not at all, fails; and
# (load-perf, 2026-11-25) its GPU work before the show, the 3D texels made and the draws, against
# test/golden/boot-bakes.json: more than 3% over fails
node test/sims/boot.mjs build/site
