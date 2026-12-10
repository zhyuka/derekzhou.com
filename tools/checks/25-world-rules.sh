#!/usr/bin/env bash
# check: The world's rules
# enforces: no-darkening
# enforces: no-masking-boxes
# enforces: csp-scoping
# (moved verbatim from validate.yml; run from the repository root by tools/check.mjs, in bash -eo pipefail)
# Every script tagged for Rocket Loader; production blind (every home-scope
# CSP lets in Cloudflare Web Analytics' two origins and nothing else, no
# diagnostics, control or lab page);
# the world's files' absences (DOM, URL hooks, storage, sound, network,
# one entropy draw above INIT-END, no clock but clockNow, listeners only
# in the world and only by name, pointer moves only during a drag); the
# scripts' order; and the owner's rule, nothing darkens: the composite
# takes no words input (its uniforms a fixed list), the old lift's parts
# are named nowhere, nothing is drawn onto the canvas after it but what
# is named.
# plant: {"file": "build/src/world.js", "find": "  function clockNow() { return performance.now(); }", "with": "  function clockNow() { document.createElement('i'); return performance.now(); }", "why": "DOM built in the world"}
# plant: {"file": "build/src/world.js", "find": "  function clockNow() { return performance.now(); }", "with": "  function clockNow() { fetch('/x.json'); return performance.now(); }", "why": "a fetch by the world of anything but the opening still's sidecar"}
# plant: {"expect": "pass", "file": "build/src/world.js", "find": "  function clockNow() { return performance.now(); }", "with": "  var PRE_SIDE = '/assets/still/';\n  function clockNow() { return performance.now(); }\n  function preSide(n) { return fetch(PRE_SIDE + n); }", "why": "the world's one allowed fetch, the opening still's sidecar (the owner, 2026-12-09)"}
# plant: {"file": "build/src/world.js", "find": "  function clockNow() { return performance.now(); }", "with": "  var PRE_SIDE = '/assets/still/';\n  function clockNow() { return performance.now(); }\n  function preSide(n) { fetch(PRE_SIDE + 'a'); return fetch(PRE_SIDE + n); }", "why": "a second fetch by the world"}
# plant: {"file": "build/src/inkbirds.js", "find": "  var gl = HOST.gl;", "with": "  var gl = HOST.gl; fetch('/assets/still/a');", "why": "a fetch outside the world"}
python3 tools/checks/lib/world_rules.py build/site build/src
