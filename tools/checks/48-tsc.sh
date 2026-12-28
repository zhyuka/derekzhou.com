#!/usr/bin/env bash
# (HYGIENE lane, 2026-11-24) tools/tsc.mjs (a pinned TypeScript through npx, not a dependency) over the assembled
# world and src/realm-*.js, with tools/types/world.d.ts: the shared objects' types (window.WORLD's air, events and kit,
# EXT, the targets) held to what the sections export and the realms read. It was zero by hand; this keeps it there.
node tools/tsc.mjs
