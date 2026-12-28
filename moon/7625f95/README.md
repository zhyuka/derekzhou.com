# The moon, round 2 (7625f95)

Frames for PR #763 after the hub's review at f5f353c. They were made the same way as round 1 (../f5f353c/README.md): the CI harness's stubs under SwiftShader, seed 1, the clock at 2026-12-28 04:56 UTC (a moonlit opening), at 0, 10, 60 and 180 s from the cut. The views are 402x650 (layout 874, visible 650: Safari's bars shown), 402x874 and 390x844 at 3x, and 1440x900 at 1x.

- **main**: main at 61e5d3e (round 1's before/).
- **this, 0.525**: 7625f95 as pushed, with `MOON_CEIL` (225) at 0.525, the sky's own ceiling. The composite then lifts nothing.
- **this, 0.85**: the same tree with that one constant at 0.85.

The merge of main (0dadcf6) brings only the revert of #737: the boot's wait for the clip's first frame. Nothing in these frames comes from it.

## Files

- `compare-<view>.png`: main, this at 0.525 and this at 0.85, top to bottom, at CSS size.
- `after-0525/`, `after-085/`: every frame at full size.
- `face-402x874.png`: the disc at 3x and at CSS size, for main, f5f353c's face E, and this head at both ceilings.
- `drag/`: the moon dragged onto the words.

## Only the disc changes at 0.85

Each 0.85 frame was compared with its 0.525 twin. Every pixel outside a box the disc's own size (34 CSS px on the phones, 64 px on the desktop) is the same to within 3 levels of 255. Inside the box the disc reaches OKLab L 0.85.

## The drag (drag/)

The drag was a mouse drag through the page, the world stepped between moves. It started on the moon at 5 s and aimed it at the centre of the name, or of the paragraph. On phones each correction was damped to 0.35: there 1 px of drag turns the scene 2.3 to 2.7 px.

Where the moon was shown on screen came from inside the world's scope, in a scratch copy only. It used the drawn moon direction (`MOON.s.d`), `CR`/`CU`/`CF`, `PROJ` and `MOON_R`. It was followed every second for 30 s, then every 5 s to 60 s.

- `drag-<view>-085.png`: before the drag, at the moment of letting go, and 60 s later, all at 0.85.
- `drag-1440x900-true-size.png`: the desktop at true size, at 0.525 and at 0.85.
- `drag-<view>-085-3x.png`: the phones at 3x.
- `*.json`: each run's track: the moon's place, its radius, and whether it overlaps each element.
