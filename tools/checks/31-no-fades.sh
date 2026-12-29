#!/usr/bin/env bash
node tools/checks/nocomments.mjs build/site "$RUNNER_TEMP/nc"
fail=0
node tools/checks/lib/fades.mjs "$RUNNER_TEMP/nc/style.css" || fail=1
if grep -nE '\.animate\(|startViewTransition|\b(Animation|KeyframeEffect)\(|\.style(\.|\[["'"'"'])(webkit|Webkit)?([Tt]ransition|[Aa]nimation)|cssText.{0,200}(transition|animation)|setProperty\([[:space:]]*["'"'"'](transition|animation)|["'"'"'](transition|animation)(-[a-z-]+)?[[:space:]]*:' "$RUNNER_TEMP"/nc/*.js; then
  echo "::error::a script sets a transition or an animation, or calls Element.animate (no fades anywhere)"; fail=1
fi
if grep -niE '<(animate|animateTransform|animateMotion|set)[[:space:]/>]' build/site/*.html $(find build/site -name '*.svg'); then
  echo "::error::a page or a drawing animates itself (SVG's own animation: no fades anywhere)"; fail=1
fi
[ "$fail" -eq 0 ] && echo "no fades: no transitions, no animation but /work's scroll-linked sweep, nothing set by a script"
exit $fail
