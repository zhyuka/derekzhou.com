#!/usr/bin/env bash
# check: No fades: no keyframes, transitions or animations
# enforces: no-fades
# (RULES.json no-fades, automated 2026-11-07) the stylesheet and the shipped scripts, comments blanked (nocomments.mjs):
# no transition, and no script that sets a transition or an animation or calls Element.animate. (2026-12-13, the owner:
# "a by-letter or whatever fade marquee type look and feel maxed out that goes across the copy as you scroll"; then
# "But this just feels like a fade that's just staying in one place lol ?") the one exception, /work's sweep: an
# animation only in the rule `.paper .rest` (the paragraphs after the first), inside @media screen and
# (prefers-reduced-motion: no-preference) and (forced-colors: none), by longhands, on view() or scroll() timelines (never
# the clock), of the stylesheet's own @keyframes that move the sweep's --work-* properties and nothing else, on its
# letters alone (a background clipped to them, a mask over them; no opacity or filter, and under a mask no background
# that is not clipped to the letters)
# (tools/checks/lib/fades.mjs; docs/css.md)
# plant: {"file": "build/site/style.css", "find": "--color-text: #fdfcf7;", "with": "--color-text: #fdfcf7; transition: opacity 1s;", "why": "a transition in the stylesheet"}
# plant: {"file": "build/site/style.css", "find": ".paper .prose p + p,\n.paper .rest {\nmargin-top: 1em;\n}", "with": ".paper .prose p + p,\n.paper .rest {\nmargin-top: 1em;\n}\n.paper .prose {\nanimation-name: work-front;\nanimation-timeline: scroll();\n}", "why": "an animation outside /work's sweep's rule"}
# plant: {"file": "build/site/style.css", "find": "animation-timeline: scroll(root);", "with": "animation-timeline: auto;", "why": "the sweep on the clock's timeline: a fade in time"}
# plant: {"file": "build/site/style.css", "find": "@media screen and (prefers-reduced-motion: no-preference) and (forced-colors: none) {", "with": "@media screen and (forced-colors: none) {", "why": "the sweep under reduced motion too"}
# plant: {"file": "build/site/style.css", "find": "@media screen and (prefers-reduced-motion: no-preference) and (forced-colors: none) {", "with": "@media screen and (prefers-reduced-motion: no-preference) {", "why": "the sweep's mask dimming a forced palette"}
# plant: {"file": "build/site/style.css", "find": "from { --work-p: 0; }", "with": "from { --work-p: 0; opacity: 0; }", "why": "a keyframe that fades the element itself"}
# plant: {"file": "build/site/style.css", "find": "-webkit-background-clip: text;\n", "with": "", "why": "the letters' colour a background painted on the paper under the mask, not clipped to them"}
# plant: {"file": "build/site/style.css", "find": "animation-name: work-front;\n", "with": "animation-name: work-front;\nopacity: .5;\n", "why": "the whole prose dimmed (opacity), not its letters"}
# plant: {"file": "build/site/style.css", "find": "animation-timing-function: linear;\n", "with": "animation-timing-function: linear;\nanimation-duration: 2s;\n", "why": "a duration on the sweep"}
node tools/checks/nocomments.mjs build/site "$RUNNER_TEMP/nc"
fail=0
node tools/checks/lib/fades.mjs "$RUNNER_TEMP/nc/style.css" || fail=1
if grep -nE '\.animate\(|\.style\.(transition|animation)|setProperty\([[:space:]]*["'"'"'](transition|animation)|["'"'"'](transition|animation)(-[a-z-]+)?[[:space:]]*:' "$RUNNER_TEMP"/nc/*.js; then
  echo "::error::a script sets a transition or an animation, or calls Element.animate (no fades anywhere)"; fail=1
fi
[ "$fail" -eq 0 ] && echo "no fades: no transitions, no animation but /work's scroll-linked sweep, nothing set by a script"
exit $fail
