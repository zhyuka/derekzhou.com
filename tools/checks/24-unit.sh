#!/usr/bin/env bash
part=0; parts=1
if [[ "${CHECK_PART:-}" =~ ^([0-9]+)/([0-9]+)$ ]]; then part=${BASH_REMATCH[1]}; parts=${BASH_REMATCH[2]}; fi
files=$(node -e '
  const W = { "flight-sim": 14, air: 12, aurora: 11, stills: 14, ruler: 10, maps: 15, band: 10, "bird-first": 9, dunes: 6, drift: 6, sky: 5, lenticular: 4, clipmap: 4, sound: 3, drag: 2, handoff: 2 };
  const [part, parts] = process.argv.slice(1).map(Number), fs = require("fs"), w = (f) => W[f.replace(/\.mjs$/, "")] || 1;
  const all = fs.readdirSync("test/unit").filter((f) => /\.mjs$/.test(f)).sort().sort((a, b) => w(b) - w(a)), load = Array(parts).fill(0), mine = [];
  for (const f of all) { const k = load.indexOf(Math.min(...load)); load[k] += w(f); if (k === part) mine.push("test/unit/" + f); }
  console.log(mine.sort().join(" "));' "$part" "$parts")
[ -n "$files" ] || { echo "::error::no area file in part $part/$parts"; exit 1; }
if [[ "${CHECK_PLANT_AT:-}" =~ ^test/unit/[A-Za-z0-9_-]+\.mjs$ ]] && [ -f "$CHECK_PLANT_AT" ]; then files="$CHECK_PLANT_AT"; fi
node --test --test-reporter=tap $files > "$RUNNER_TEMP/u" 2>&1 || rc=$?
cat "$RUNNER_TEMP/u"
if grep -E '^(ok|not ok) [0-9]+ - .*test/unit/[A-Za-z0-9_-]+\.mjs$' "$RUNNER_TEMP/u"; then echo "::error::an area file above holds no test: node passes it as one"; rc=1; fi
if grep -E '^ok [0-9]+ - .* # SKIP' "$RUNNER_TEMP/u"; then echo "::error::a test above was skipped: node passes it unrun"; rc=1; fi
n=$(grep -cE '^(ok|not ok) [0-9]+ - ' "$RUNNER_TEMP/u" || true); f=$(ls $files | wc -l); todo=$(grep -cE '^not ok [0-9]+ - .* # TODO' "$RUNNER_TEMP/u" || true)
echo "unit: $n tests in $f area files$([ "$todo" -eq 0 ] || echo ", $todo marked todo and failing")"
exit ${rc:-0}
