# The moon at 07c0c84: MOON_CEIL 0.85, before and after

Made as in rounds 1 and 2: this branch's build and main's, each served from a local folder to headless Chromium under
SwiftShader with the CI harness's stubs, seed 1, the clock at 2026-12-28 04:56 UTC (a moonlit opening), frames at 0,
10, 60 and 180 s from the cut.

- before/: main at 606a076.
- after/: this branch at 07c0c84 (world.js the same bytes as at 0b84f6a). Each frame is the same, pixel for pixel, as
  round 2's 0.85 frame at 11ff721 (moon/7625f95/after-085).
- compare-<window>.png: main above, this branch below, at CSS size.
- drag/: a mouse drag at 5 s from the moon to the name (402x650 at 3x) and to the words (1440x900), then the page
  left alone; <window>-<target>-<t>s.png are the frames after the drag, <window>-<target>.json the moon's place each
  second (CSS px).

Windows: 402x650 at 3x is Safari on a 402 px iPhone with its bars shown (the layout 874 tall, 650 of it visible);
402x874 at 3x the bars hidden; 390x844 at 3x; 1440x900 at 1x.
