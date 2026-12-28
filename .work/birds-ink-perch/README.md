# The perched bird as one ink stroke: pictures (scratch, never to land)

Main is b337aa6e; "PR" is branch claude/birds-ink-perch at 8c1c9b02 (the second set: the stroke hung from its feet where they were on main, and the strip's cells holding the pen, so the stroke's round ends are no longer cut off). 06 is from the first set; the anchor moves the stroke, not its shape.

- 01: the landing strip's flying, folding and perched frames for a gull at yaw 90, 45 and 0. The top row of each pair is 75 px at 1x; the bottom row is 25 px at 3x. Main is above, this PR below.
- 02: a gull at yaw 45, every frame at 60 fps. Two rows: the landing's last 24 frames (the M flattens, lifts to an inverted V, closes into the stroke). One row: the leap's first frames (the stroke opens back into the M).
- 03: all four kinds, awake and roosting, at yaw 0, 45, 90, 135 and 180, at 75 px and 25 px (true size; 03b at 2x).
- 04: the page at 402x874 at 3x, seed 1, at 4, 9 and 14 s. These are device px, not scaled. Main is on the left, this PR on the right.
- 05: the whole page at 4 s, main (a) and this PR (b).
- 06: the stroke's top: now (stations .09 and .11, which read as a square end on the page) against T1 (.05 and .08, chosen), T2 (.04 and .065, a point at both ends) and T3 (root .07, the bend stronger).
- 07, 08: the full strips for gull and crow, main (a) and this PR (b): yaw 90, 45, 0 and 180, landing and leap, at 75 px and 25 px.

tools/birds/strip.mjs renders the strips and stills. The page shots come from the built site in headless Chromium (SwiftShader).
