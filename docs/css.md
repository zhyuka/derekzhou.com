# CSS

<!-- Moved word for word from CLAUDE.md's section "CSS" (restructure step 7, 2026-11-06). -->

One file: style.css. Plain CSS. Custom properties for theming.
All @font-face declarations (subsets + metric fallbacks) at top of file.
Clamp-based spacing for fluid layout across viewports. One set of the
words' colours (:root, the light set: no colours per sky). Two families
of still skies, each a gradient on the body: the hour's (:root[data-sky],
six times of day; the 404 page, and the home page's no-script day sky)
and the world's (:root[data-sky]:has(canvas.sky)), the same skies: each
time of day's kept landing skies (dawn and day first light, rain and
sunset the afterglow, dusk the blue hour, night the moonlit sea, the
Milky Way and the aurora together) as the world draws them at 393x852
and 1440x900 with the camera of a window narrower than 6:5, the words
hidden, objects in, averaged row by row in OKLab, the horizon 55-58%
down; and on a window 6:5 or wider (@media (min-aspect-ratio: 6/5), the
query the camera reads) the world's own taken again from the pitched
camera at 1440x900, the horizon about 72% down; so the world cuts
in over its own still on every window. The colours hold against every
gradient wherever a window puts the words (as CI computes them: text
7.09:1 or more, the dimmed grey 6.33, the focus ring 5.67; CI samples
every gradient, wants each world sky's base still and its 6:5 one
exactly once each, and fails below 4.5 and 3). The canvas
(.sky) is fixed behind everything (z-index -1) on the large viewport
(100lvh: a phone's toolbar coming and going never resizes the world;
:root's --lvh reads it back in px, so hour.js picks the still by the
canvas's own shape), unseen until drawn (`.on`, or `.pre` while the ink birds alone fly over
the still). Under it, on the same box: the opening's still, body::before with
background var(--still) (z-index -2, gone once the canvas is on), and its clip,
`video.clip` (z-index -3, under the still until its first frame, then `.on`, -1, over
it): docs/world.md, THE OPENINGS and THE CLIP. touch-action pinch-zoom (pan-y too where the page
scrolls, everything the browser's while zoomed: data-touch), no text
selected while a drag steers (data-steer). No transitions, and no
keyframes but /work's sweep's (below; the owner: "There shouldn't be any fade-ins/outs at
all"): the canvas shows at once (`.sky.on`: opacity 1, a cut, its
frame drawn whole first). Under forced colours the stylesheet keeps
the canvas laid out and sets color: CanvasText and background-color:
Canvas on it, the two colours the world reads from it: it clears
the canvas to Canvas and draws the ink birds alone over it in
CanvasText (docs/world.md, ## FALLBACKS). A window under 500 px tall (a
phone held sideways) lays the stack out again to fit, so the page never
scrolls. :focus-visible is a 2px outline in the focus colour, offset 3px,
on every focusable. The name's two rules live here (CSP: style-src 'self',
no inline style): `.name svg` (display block, width min(25.25rem, 100vw
less main's padding), height auto, aspect-ratio 1310 / 314) and
`.visually-hidden` (the clip pattern); print sets the drawing 16rem wide.
`.words` is the words' role for a paragraph (the line under the name, the
404's line). `.sound` is the sound icon (docs/sound.md): an unstyled button at the footer's right end (its left margin auto), a 44 px
target given back by its margin, its SVG stroked in currentColor (1.4 units, round
ends), shown once sound.js lifts `hidden`; `.sound[aria-pressed]` hides one of its two
drawings, at once (no transition).

The footer (2026-11-30: Work, Email, LinkedIn, then the sound icon at the line's right end): flex, wrapping,
baseline-aligned, 1.5rem apart; its inline inset main's, clamp(1.5rem, 4vw, 3rem), so the first link's left edge and
the speaker's right edge stand on the stack's edges, and its block inset clamp(1.25rem, 3vw, 2.5rem) (under 500 px tall
clamp(0.5rem, 4vh, 1.25rem)), each side at least the safe-area inset. `footer a` is position: relative with no tap
highlight (iOS would paint a grey box: a darkening), and its `::after` (inset -11.5px -12px) makes each link a 44 px
target without growing the link's box (the perches read it). `.sound` is always inline-block and `.sound[hidden]` is
visibility: hidden, so its slot is kept and showing it moves nothing (tools/checks/51-footer.sh measures all of it).

`:root.paper` is /work's page (docs/design.md): the one fixed set of ink on #fdfcf7 (text #173a63, dimmed #544460,
the ring #173a63, selection #173a63 under #fdfcf7), touch-action auto so it scrolls; its body a column of header (the
lettered name as the home link, 7.5rem wide, 9.5rem from 48rem), main (its h1 visually hidden, then the prose) and the
footer (Home, Email, LinkedIn). The column is anchored left (2026-12-12, after a reference page the owner linked:
docs/content.md): the body's side padding clamp(1.5rem, 3.6vw, 6rem) (24 px on a phone, 52 at 1440 wide, 92 at 2560:
the reference's 93; growing with the type, as the reference's does) is the one left edge the lettered name, the paragraphs and the footer's first link all stand on. main's padding-top,
calc(50svh - max(5.3rem, 1.5 x the type)), stands the first paragraph about the window's middle on every window, lots of
empty paper above it (since 2026-12-23; before, about 45 % down a desktop's first screen and a fifth down a phone's).

The paper's prose (2026-12-12, the owner: "No cards. Research what these projects are/could be and make like this"; the
words src/work/projects.json, the markup tools/work.mjs's: docs/content.md): `div.prose`, every paragraph a plain `p` in
Geist 400, the ink, at font-size clamp(2.125rem, 1.25rem + 3.6vw, 7rem) (34 px at 390, 50 at 820, 72 at 1440, 89 at
1920, 112 at 2560, the most: the owner, 2026-12-13, "Larger text maybe?", about a fifth over the reference's 58, 70 and
93), line-height 1, letter-spacing -0.015em, at most 17em wide, so the column grows with the type and keeps air on its
right (1,221 px at 1440; 1,904 at 2560), 1em
between paragraphs and calc(50svh - max(6.4rem, 1.5 x the type)) after the last, so it too stands about the window's
middle at the scroll's end, `text-wrap: pretty`. No line ends on a
one-letter word, no paragraph's last line is one word and no hyphenated word breaks (since 2026-12-23 a bare `<span>`,
`white-space: nowrap`): tools/work.mjs puts a no-break space after each one-letter word
(I, a) and between a paragraph's last two words when together they are at most 15 characters (at 2560 the browser's
pretty wrapping alone left "rewards." alone; 15 characters at 28 px still fit the narrowest phone's column). Line-height 1 is the tightest the
spec's 1.0 to 1.05 allows and still clear: measured on Geist (2026-12-12), the prose's tallest letters reach 0.726 em
over the baseline and the deepest ('g') 0.162 under it, so 0.11 em of paper stays between a descender and the next
line's capitals. No box, border, fill or list; nothing on it answers the pointer.

A link in the prose (2026-12-13, the owner: "And hyperlink stuff too"; `.paper .prose a`, a plain `<a href>` that
tools/work.mjs writes from `[words](https://...)`) is the reference page's inline link in the paper's ink, measured
headless on the reference (2026-12-13, at 390, 1440 and 2560 wide): the link the text's own colour, its underline the
same colour (currentColor), about 0.09 em thick (3 px at its 32 px, 5 at 58, 9 at 93) and its top about 0.05 em under
the baseline. Here: `color: inherit` (#173a63, visited too), `text-decoration-thickness: .09em`,
`text-underline-offset: .05em`, ink skipped round descenders as the reference's is; measured on the plain build, 3 px at
28 px, 5 at 58 and 8 at 90, its top 0.04 to 0.06 em under the baseline. It ends 0.14 em under the baseline, above the
deepest descender's 0.162, so the 0.11 em to the next line's capitals holds. No hover reply, no cursor rule, no tap
flash (`-webkit-tap-highlight-color: transparent`, as the footer's links); focus shows the page's `:focus-visible` ring
(2 px of the ink, 3 px out), which at line-height 1 touches the lines above and below while it shows.

The sweep (2026-12-13, the owner: "Start new sessions to get a by-letter or whatever fade marquee type look and feel
maxed out that goes across the copy as you scroll"; then, of the first sweep, a soft band that stood still on the window
while the words rose through it: "But this just feels like a fade that's just staying in one place lol ?"; RULES.json
no-fades, its third exception, /work's prose only): the ink's front runs through the prose as the page scrolls, in
reading order, letter by letter along a line, then the next line, like a karaoke highlight driven by the scroll. The
words behind it are the ink, #173a63; the words ahead the same ink at 56 % (#7c8fa4 on the paper: 3.23 : 1, over large
text's 3 : 1). The paper never changes: the letters' own colour is all that moves. It is CSS alone, in style.css after
the prose's rules, with no script and no markup per letter (the page's words are as tools/work.mjs writes them, so
screen readers, find and copy read whole words):
- the paragraphs after the first stand in one `<div class="rest">` (tools/work.mjs writes it; a page of one paragraph
  has none), each letter painted once, a link's letters and underline with them;
- `--work-p`, a registered number, is the scroll's progress, 0 at the top of the page to 1 at its end (the root's
  scroll timeline, `scroll(root)`, linear). p times the lines' height (the box's less its padding: every line is 1 em,
  a blank line between paragraphs one more) is how far the front is through them, in lines: its whole ems the line
  under way, the rest its place along that line;
- two things show the front. The letters' colour is one gradient clipped to them (`-webkit-background-clip: text`,
  `color: transparent`, which a link's `color: inherit` takes, so a link's letters and underline go with its words):
  the ink down to the foot of the line under way, the faint ink below. Over them, a mask of two layers, added: all of
  it above and below the line under way, and on it the front, all of it to its left and 56 % to its right, its edge
  3 em wide (six letters or so; 1 em until 2026-12-23, "The ink effect feels too fast overall"), soft. Line k's band runs from 0.09 em plus k em under the text's top, between its
  letters and the next line's in both faces (measured, 2026-12-13: Geist's letters 0.129 to 1.019 em down their 1 em
  line box, its fallback's, which a first visit may draw in, 0.092 to 1.088). The bands are 180-degree gradients, whose
  100 % is the box's height; the front's layer is tilted 10 degrees, so its 100 % is the box's width x cos 10deg plus
  its height x sin 10deg, from which the same height. It runs from half its edge before a line's start to half past
  its end, so a line is whole before the next begins; the tilt leans it 0.16 em across a letter's height, unseen
  inside the soft edge;
- why so: two background layers clipped to the letters paint a letter's edges twice (Chrome clips each layer on its
  own: measured 71 levels heavier, the three channels summed, against 15 for one), so the colour is one layer; and a
  mask of three or more layers drew at 30 fps on a phone (390x844 at 3x, even unthrottled), two at 60;
- the two layers' heights differ by a hair (Chrome measures them apart), so at a line change the bands' upper edge
  moves a pixel of progress ahead of the front's line and their lower edge a pixel behind it: for that moment the
  finishing line is ink and the next faint whatever the front's layer says (without it a whole line flashed for a
  pixel of scroll at 1920x1080), and a line's last few pixels go ink a moment early;
- the box is a whole number of pixels wide, `round(up, min(17em, 100cqi) - .02px, 1px)` plus its room (`.paper main` is an
  inline-size container for `cqi`), and the mask whole pixels both ways (`mask-size`): the mask is drawn at whole
  pixels, and a fraction set its layers a line apart (a line flashed back to faint at 1440x900 and 768x1024 before
  this). The .02 px: at some widths `100cqi` comes out a hair over a whole pixel, so the box was a pixel wider than the
  front reckoned with, six pixels of progress at the front, and a finished line went back to faint for a few frames before
  the next began (2026-12-24, the owner: "I see flickering sometimes"; in Chrome 17 of the widths from 320 to 760, all
  from 459 to 559, by the pixels at every width; none since). The column's own fraction goes to the right-hand room, so the lines break exactly where they do without the
  sweep (measured: every letter in the same place at thirteen windows from 360x640 to 2560x1440). 6 px of room all
  round, given back by the margins, holds a link's focus ring (2 px, 3 px out) and the descenders;
- the type is a whole number of pixels, `round(down, var(--type), 1px)`, so the box's height is one too, and the colour's
  bands and the mask's take the same height (2026-12-24, the owner's iPhone recording: a line under the front paler than
  faint for one frame, as the ink slowed). At 34.47 px and 3 device pixels to the px, Safari's mask reached the next line
  up to 0.7 px of progress before the colour did, so its letters were the faint ink at 56 % again. Reproduced in
  WebKitGTK at a scale of 3, at 34.15, 34.47 and 35.84 px, and at none at 34, 35 or 71; at a scale of 1 it never shows;
- so at the top of the page the front stands at the second paragraph's start, and at the scroll's end past the last
  letter, and across each line many times faster than the page moves (by the geometry, about 18 px across for
  each px of scroll at 1440x900 and 13 at 390x844; until 2026-12-22, with 70 % of the window's height of paper after the
  last paragraph, 12 and 9). The line under way
  stays about the window's middle, where the fades (below) leave the ink;
- the first paragraph is not swept (the hub, 2026-12-13: "The first thing a visitor reads must be whole"): plain ink,
  painted once. Measured at thirteen windows from 360x640 to 2560x1440: at the top of the page the first paragraph
  equals the all-ink render exactly and the first letter not ink is the second paragraph's first; at the scroll's end,
  and a pixel before it, the prose is the all-ink render within 6 levels (the text clip's anti-aliasing, as the first
  sweep's was); at ten windows, over every pixel of the scroll, no line ever lightens from one pixel to the next; in
  both faces lines run ink, then at most one filling, then faint (test/unit/work.mjs pins the rule and the geometry). A
  page that does not scroll has no active timeline, and the base value (2) puts the front past the last letter.
  Frames, 390x844 at 3x with the CPU slowed 4x: half under 16.7 ms, 13 to 22 of 238 over 20 ms (none over 50; the
  first sweep had none over 20, a four-layer mask nearly all); unslowed, none over 20 ms. Most of a frame is style
  (about 3.8 ms of 7.5 at 4x); registering the derived properties did not lower it (measured).
Only under `@media screen and (prefers-reduced-motion: no-preference) and (forced-colors: none)` and `@supports`
scroll timelines, `mask-composite` and `rem()` (every engine with them has `round()`, `atan2()` and `cqi`): reduced
motion, print, forced colours (a mask would dim the forced palette) and a browser without them (Firefox today) show the
prose all ink, still. tools/checks/31-no-fades.sh (tools/checks/lib/fades.mjs) holds it there: no
transition anywhere, and an animation only in `.paper .rest`, by longhands, on view() or scroll() timelines, of
keyframes that move only the sweep's `--work-*` properties, on its letters alone (its colour clipped to them and a mask
over them; no opacity or filter). The reference page's grey (measured 2026-12-13, at 390 and 1440 wide) is not per letter at all:
two fixed white inset shadows fog the window's top and bottom (half at 29 % and 71 % of its height, blurred over about a
third of the window, about 11 % white even at its middle), so its words go nearly white at the window's edges; here the
fades are at the two bars only, the faint words between them stay readable, and the front moves through the copy.

Since 2026-12-23 the ink also has some weight: site.js holds `--work-p` a little behind the scroll's progress while the
page moves, and lets it run on when the page stops (docs/js.md). The geometry above is the same; only the progress lags.

The two bars and their fades (2026-12-22, the owner: "The work page shouldn't scroll like that. Since the bottom nav part thing should be at bottom of screen when on work too so the text on work shouldn't look like it reaches bottom of page either. Same w the Derek Zhou logo. - shouldn't move. And add a fade to above and below the main text on work"): the header and the footer are
`position: fixed` on the paper (`@media screen`), so the lettered name and the links never move and the copy alone
scrolls between them (the root still scrolls: the wheel, keys, a phone's own bars and the sweep's `scroll(root)` as
before). Beside each bar a
gradient of the paper's own colour (`header::after`, `footer::before`) lies over the words, from the bar to the window's
middle, so the copy goes into the paper on the way to either. It is the reference page's fade (2026-12-23, the owner:
"do u see how huge and nice this top/bottom fade is. We need that", after two shorter ones: "I still feel like it 'cuts
off' too suddenly"). Measured there at 390x844 and 1440x900: two inset white shadows, half at 29 % of the window's
height from its edge, a bell-shaped blur whose spread is 14.5 % of it, about 14 % white left on the middle line. Here the ink left is
smoothstep(t), t from the bar to the middle, in nine even stops after 8 % of clear paper beside the bar: half at about the same place, nothing at the bar
(the name and the links stay on clean paper) and all of it on the middle line. It overlaps the bar by 1 px: at a fractional edge a row of the words
showed between them. It takes no presses (`pointer-events: none`), is off in forced colours and print, and stays under
reduced motion: nothing moves in time, a word's fade is its place on the window. `scroll-padding` keeps a focused link
clear of it. The first paragraph stands about the window's middle when the page opens, and the
last at the scroll's end: at thirteen windows from 360x640 to 2560x1440 and 844x390. Under 500 px of height the name, its margin and the prose are smaller, so both fit.
