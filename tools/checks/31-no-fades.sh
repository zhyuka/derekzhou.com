#!/usr/bin/env bash
# check: No fades: no keyframes, transitions or animations
# enforces: no-fades
# (RULES.json no-fades, automated 2026-11-07) the stylesheet and the shipped scripts, comments blanked (nocomments.mjs):
# no transition, and no script that sets a transition or an animation or calls Element.animate. (2026-12-13, the owner:
# "a by-letter or whatever fade marquee type look and feel maxed out that goes across the copy as you scroll") the one
# exception, /work's sweep: an animation only in the rule `.paper .prose p + p`, inside @media screen and
# (prefers-reduced-motion: no-preference), by longhands, on view() or scroll() timelines (never the clock), of the
# stylesheet's own @keyframes that move the sweep's --work-* properties and nothing else, its background clipped to
# its letters (tools/checks/lib/fades.mjs; docs/css.md)
# plant: {"file": "build/site/style.css", "find": "--color-text: #fdfcf7;", "with": "--color-text: #fdfcf7; transition: opacity 1s;", "why": "a transition in the stylesheet"}
# plant: {"file": "build/site/style.css", "find": ".paper .prose p + p {\nmargin-top: 1em;", "with": ".paper .prose p + p {\nmargin-top: 1em;\n}\n.paper .prose {\nanimation-name: work-tide;\nanimation-timeline: scroll();", "why": "an animation outside /work's prose rule"}
# plant: {"file": "build/site/style.css", "find": "animation-timeline: view(), scroll(root);", "with": "animation-timeline: auto, scroll(root);", "why": "the sweep on the clock's timeline: a fade in time"}
# plant: {"file": "build/site/style.css", "find": "@media screen and (prefers-reduced-motion: no-preference) {", "with": "@media screen {", "why": "the sweep under reduced motion too"}
# plant: {"file": "build/site/style.css", "find": "from { --work-tide: 70vh; }", "with": "from { --work-tide: 70vh; opacity: 0; }", "why": "a keyframe that fades the element itself"}
# plant: {"file": "build/site/style.css", "find": "-webkit-background-clip: text;\n", "with": "", "why": "the sweep's gradient painted on the paper, not clipped to the letters"}
# plant: {"file": "build/site/style.css", "find": "animation-timing-function: linear;\n", "with": "animation-timing-function: linear;\nanimation-duration: 2s;\n", "why": "a duration on the sweep"}
node tools/checks/nocomments.mjs build/site "$RUNNER_TEMP/nc"
fail=0
node tools/checks/lib/fades.mjs "$RUNNER_TEMP/nc/style.css" || fail=1
if grep -nE '\.animate\(|\.style\.(transition|animation)|setProperty\([[:space:]]*["'"'"'](transition|animation)|["'"'"'](transition|animation)(-[a-z-]+)?[[:space:]]*:' "$RUNNER_TEMP"/nc/*.js; then
  echo "::error::a script sets a transition or an animation, or calls Element.animate (no fades anywhere)"; fail=1
fi
[ "$fail" -eq 0 ] && echo "no fades: no transitions, no animation but /work's scroll-linked sweep, nothing set by a script"
exit $fail
