#!/usr/bin/env bash
# Regenerate the subset fonts served by the site from the full faces.
# Manual tooling, like download-fonts.sh — not a build step. It cuts under
# today's names; after the pages' words gain a letter, use npm run fonts
# instead (tools/fonts.mjs, 2026-12-02: the same cut, the .subN suffix
# bumped and every reference repointed in one step; CI's check "Every
# letter the pages show is in its font" names it). Assets are
# immutable-cached, so changed bytes need a new filename.
# Requires: pip install fonttools brotli; node.
# (load-perf, 2026-11-07: .sub3) Each font is cut to the letters the pages
# show (tools/fontglyphs.mjs): Geist to every page's text, Geist Mono to
# the credit row's. Before, both were cut to Latin basic and a few marks
# (.sub2: 10,932 + 9,320 B); cut to the pages, the first paint waits for
# about 9 KB fewer. (2026-11-30: Geist .sub4, the Work link's W and the
# letters /work shows, one shared cut.) Space is always kept. The name table keeps the
# copyright and the OFL notice (IDs 0, 13 and 14).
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
f = TTFont('Geist-Variable.woff2')
f.flavor = None
instancer.instantiateVariableFont(f, {'wght': (400, 500)}).save(sys.argv[1])
PY
pyftsubset "$tmp/Geist-400-500.ttf" "${SUBSET[@]}" --text="$SANS" --output-file=Geist-400-500.sub4.woff2
pyftsubset GeistMono-Regular.woff2 "${SUBSET[@]}" --text="$MONO" --output-file=GeistMono-Regular.sub3.woff2
for f in Geist-400-500.sub4 GeistMono-Regular.sub3; do echo "$f.woff2: $(wc -c < "$f.woff2") bytes"; done
