#!/usr/bin/env bash
set -euo pipefail
base_sha="$1"; rm -rf "$2"; mkdir -p "$2"; out="$(cd "$2" && pwd)"
wt="$(mktemp -d)/base"
twin="$(pwd)/tools/gpu/twin.js"
git worktree add --detach "$wt" "$base_sha" >/dev/null
( cd "$wt" && npm ci --no-audit --no-fund --ignore-scripts >/dev/null && node tools/build.mjs --plain "$out/base" >/dev/null && { [ ! -f "$twin" ] || node "$twin" "$wt" "$out/base" "$out/base-twin" >/dev/null; } ) &
b=$!
npm ci --no-audit --no-fund --ignore-scripts >/dev/null
node tools/build.mjs --plain "$out/head" >/dev/null
[ ! -f "$twin" ] || node "$twin" "$(pwd)" "$out/head" "$out/head-twin" >/dev/null
wait "$b"
git worktree remove --force "$wt"
echo "built: base $base_sha -> $out/base ($(find "$out/base" -type f | wc -l) files), head -> $out/head ($(find "$out/head" -type f | wc -l) files)"
