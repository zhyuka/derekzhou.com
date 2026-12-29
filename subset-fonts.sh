#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")" && pwd)"
cd "$root/site/assets/fonts"
SANS="$(node "$root/tools/fontglyphs.mjs" --text sans) "
MONO="$(node "$root/tools/fontglyphs.mjs" --text mono) "
SUBSET=(--flavor=woff2 --layout-features=kern,liga,calt --name-IDs=0,1,2,3,4,5,6,13,14)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
python3 - "$tmp/Geist-400-500.ttf" <<'PY'
import sys
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
f = TTFont('Geist-Variable.woff2', recalcTimestamp=False)
f.flavor = None
instancer.instantiateVariableFont(f, {'wght': (400, 500)}).save(sys.argv[1])
PY
pyftsubset "$tmp/Geist-400-500.ttf" "${SUBSET[@]}" --text="$SANS" --output-file=Geist-400-500.sub8.woff2
pyftsubset GeistMono-Regular.woff2 "${SUBSET[@]}" --text="$MONO" --output-file=GeistMono-Regular.sub6.woff2
for f in Geist-400-500.sub8 GeistMono-Regular.sub6; do echo "$f.woff2: $(wc -c < "$f.woff2") bytes"; done
