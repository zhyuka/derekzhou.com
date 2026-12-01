#!/usr/bin/env bash
# check: The footer: Work, Email, LinkedIn and the sound icon, laid out on every window
# enforces: page-words
# (2026-11-30, the owner: "add a \"Work\" text link thing to left of Email") the home page's footer measured in Chromium
# on the build (tools/footer.mjs, a layout only, about 10 s) at 280x653, 320x568, 390x844, 844x390, 768x1024 and
# 1440x900: the sound icon shown or hidden moves nothing, no sideways scroll, every target 44 x 44 and clear of the
# others inside the window, the links and the speaker on the stack's edges below 600 px, the speaker on the links' line
# plant: {"file": "build/site/style.css", "find": ".sound[hidden] {\nvisibility: hidden;", "with": ".sound[hidden] {\ndisplay: none;", "why": "the icon's slot not kept: showing it moves the line"}
if [ -z "${PW_CORE:-}" ] && ! node -e "require.resolve('playwright')" 2>/dev/null; then
  npm install --no-save --no-audit --no-fund --prefix "$RUNNER_TEMP/w7" playwright-core@1.49.1 >/dev/null
  export PW_CORE="$RUNNER_TEMP/w7/node_modules/playwright-core"
fi
node tools/footer.mjs build/site
