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
node tools/checks/nocomments.mjs build/site "$RUNNER_TEMP/nc"
fail=0
node tools/checks/lib/fades.mjs "$RUNNER_TEMP/nc/style.css" || fail=1
if grep -nE '\.animate\(|\.style\.(transition|animation)|setProperty\([[:space:]]*["'"'"'](transition|animation)|["'"'"'](transition|animation)(-[a-z-]+)?[[:space:]]*:' "$RUNNER_TEMP"/nc/*.js; then
  echo "::error::a script sets a transition or an animation, or calls Element.animate (no fades anywhere)"; fail=1
fi
[ "$fail" -eq 0 ] && echo "no fades: no transitions, no animation but /work's scroll-linked sweep, nothing set by a script"
exit $fail
