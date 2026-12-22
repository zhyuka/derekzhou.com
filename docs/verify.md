# Verify

<!-- Moved word for word from CLAUDE.md's section "Verify" (restructure step 7, 2026-11-06). -->

Before a change to the world, its kits or the ink birds:

- CI, every step, locally as the runner runs it (each `run:` step in
  `bash -eo pipefail` from the repository's root; W7's step needs
  playwright-core and a Chrome: PW_CORE and CHROME_PATH name them).
- The world is measured in its dev build (the same source with
  its harness: a seed, a moment, a still, the switches): stills
  of every sky at 393x852, 430x932, 768x1024, 1024x768, 1366x768,
  1440x900, 1920x1080 and 2560x1440 (Chrome on a GPU through ANGLE, or
  Chromium on Mesa llvmpipe or SwiftShader); the words' contrast, every
  role against every ground pixel under it (the lettered name's strokes,
  the line, the credit, each link; the ring 2-6 px about each link),
  through holds of every sky and through every change, at least 4.5:1 and
  the ring 3:1 (stage 2: the name 5.41:1 or more, the line 5.49, the
  credit 4.90, the links 5.34, the ring 4.27); W7 (the composite
  takes nothing from the words: CI's unit test, "Nothing darkens";
  the twin runs against the words' machinery off went with that
  machinery in the deep sweep); W8 (every pixel's OKLab L against
  0.53 outside the moon's footprint and the ink birds); the moon's
  footprint clear of the words, the view turned to face it; the
  camera's pitch at every window shape (9 degrees more from 6:5, exactly
  as before below it); the start, timed on a real GPU, cold and on a
  return, on a desktop and on a throttled phone; the sharpness against a
  reference drawn at the device's own px, and a film under a drag against
  that reference's (nothing may glitter more than it does); the governor
  on synthetic frame clocks; reduced motion both ways, a lost and
  restored context, rotation, print, forced colours (the ink birds
  alone, in CanvasText; and ended again, from the load and begun
  mid-visit, on the real clock: the world shown again within 8 s, a
  failed case run once more, tools/gpu/forced-off.js, which gpu.yml's
  T2 job runs on head's plain build),
  no WebGL2 and no script (the still sky
  and the words, and no bird SVG, script or rule on the page),
  the 404 page. And on a real iPhone (no harness reaches its
  WebKit or its memory; Chrome under an iPhone user agent is not
  WebKit, and passed while every iPhone kept the still sky): the world
  boots and shows, without a frozen page, and a
  10-minute visit with the screen on is never reloaded by Safari (the
  full phone tier draws at 2 device px a CSS px; if it reloads, that
  tier goes down to 1.6).
- Then the dev build is cut to src/'s files by its counted edits
  (each must match exactly once), those built by
  tools/minify.mjs, and the
  build proved to change nothing a visitor sees: both builds
  served side by side, the same visit (the page's one entropy
  read answered alike) and the same hour (the clock faked), the
  frames driven by the harness, a fixed interval each, and at each
  moment the canvas read back and the DOM serialised: identical,
  at 1440x900 and 393x852 at least. In that harness the GPU's name is
  faked and its fences and parallel compiles report done (or llvmpipe
  would rightly get the still sky, and this shared machine's timing would
  decide what is drawn when).
- /work's sweep (docs/css.md; 2026-12-13): frames of the plain build at
  390x844 (2x), 1440x900 and 2560x1440, at the top, mid-scroll and the end,
  and ten small scroll steps while the front crosses one line in mid-scroll
  (its px across a line for each px of scroll, from the pixels); every pixel
  of the scroll with no line lightening from one to the next (a line change
  the two kinds of mask layer see a pixel apart flashes a whole line); the
  first paragraph at the top of the page and the prose at the scroll's end
  equal to the all-ink render, on windows from 360x640 to 2560x1440; every
  letter in the same place with the sweep on and off (its box is rounded to
  whole pixels, never its column); the faint ink against the paper (3 : 1 or
  more); the accessibility tree, the copied text and innerText the same with
  the sweep on and off; frame times under a 4x CPU throttle at 3x density;
  and Safari on a real iPhone.
- /work's two bars (docs/css.md; 2026-12-22): on the same windows and 844x390,
  the name and the links at the same place at every scroll step, the first
  paragraph clear of both fades when the page opens, the last at the end, and
  no row of the words between a fade and its bar.
- The live check after a deploy: the page's words, the world drawing at a
  day and a night hour, the still skies with no WebGL2 and no script; the
  home page served from the build (/build.txt names the commit), and /CLAUDE.md, /%43LAUDE.md,
  /.github/workflows/validate.yml and /subset-fonts.sh each answering 404.
- Known cells (LAND, 2026-11-26; the hub's ruling: accepted, no change): the words' worst contrast
  against the brightest ground pixel under each role, on the two bright horizons of all 16 openings
  (tools/visit/word-contrast.mjs), is at or over the stage-2 4.90 everywhere but two credit cells,
  both over the 4.5 floor and both under it on main before the haze by physics (#550): k7 at the
  laptop's sunset, 4.87, set by a small lit cloud's rim under "Now" (the sky beside it gives 5.03);
  and k11 at the phone's dawn, 4.86, set by the far mesas' lit skyline in the 1 CSS px under the
  credit's baseline (the rows over it give 5.29 or more). Either fix would move a cloud or a skyline
  the owner already sees, for 0.04.
- Known noise (SKY, 2026-11-25): a view turned by hand in T1's harness
  (setting the camera's heading over a few stepped frames) is not frame-exact:
  main against itself, afterglow seed 77 at 1440x900, differs in about 1,100
  px of the land, up to 12 codes. Compare such probes base against base
  first; T1's own null test (base against base, every shard) is exact.
