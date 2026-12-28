# The moon lane's frames (claude/moon-slow, f5f353c)

Before: main at 61e5d3e. After: 61e5d3e with this branch's change (the same
world as f5f353c: the rebase onto 62400f7 brought only the clip's first-frame
wait, the sound and the soak, none of them the sky).

Made with .github/ci/harness.mjs's stubs in Chromium under SwiftShader, seed 1,
the clock at 2026-12-28 04:56 UTC (a moonlit opening), each frame at its time
from the cut: 0, 10, 60 and 180 s.

- 402x650 at 3x: Safari on a 402 px iPhone with its bars shown. The page is
  laid out 402x874 (the canvas, still and clip are 100lvh), the visible window
  is 650 (innerHeight, 100svh and 100dvh at 650 px, the page not scrolling),
  and the shot is the visible 650.
- 402x874 and 390x844 at 3x: the bars hidden, the whole window.
- 1440x900 at 1x: a desktop.
- safari-mq/: 402x650 again, with the aspect-ratio media queries answered on
  the visible 650 rather than the layout's 874 (which viewport iOS Safari uses
  for them is not settled). Main then picks the 393x629 still; this branch
  picks the still by the canvas's own height (--lvh), so its frames are the
  same either way.
- compare-*.png: before over after at CSS size. face-*.png: the disc at 3x and
  at CSS size; face-hues-ABCD and face-maria-glow-AEFGH are the variants tried
  for the face (A: L 0.7 C 0.008 h 95, maria 0.45; B: h 235 C 0.010;
  C: C 0; D: h 200 C 0.014; E: A with maria 0.7, the one taken; F: E with the
  glow at L 0.42; G: maria 0.8, glow L 0.50; H: maria 0.62, glow L 0.44).
