#!/usr/bin/env bash
# check: No comment in the code
# kind: fast
# enforces: no-comments
# plant: {"file": "site/hour.js", "find": "var DAY = [", "with": "var DAY = /* a note */ [", "why": "a comment in a served script"}
# plant: {"file": "src/world/glsl/fs-comp.glsl", "find": "  oC = vec4(s, 1.0);", "with": "  oC = vec4(s, 1.0);   // a note", "why": "a comment in a shader"}
# plant: {"file": "site/style.css", "find": ":root {", "with": "/* a note */\n:root {", "why": "a comment in the stylesheet"}
# plant: {"file": "site/index.html", "find": "<head>\n", "with": "<head>\n<!-- a note -->\n", "why": "a comment in a page"}
# plant: {"file": "site/_headers", "find": "  X-Frame-Options: DENY\n", "with": "  # a note\n  X-Frame-Options: DENY\n", "why": "a comment in _headers"}
node tools/checks/nocomments.mjs --check
