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
(100lvh: a phone's toolbar coming and going never resizes the world),
unseen until drawn; touch-action pinch-zoom (pan-y too where the page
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
the reference's 93; growing with the type, as the reference's does) is the one left edge the lettered name, the paragraphs and the footer's first link all stand on. main's padding-top
max(5rem, min(40vh, 28vw)) puts the first paragraph about 45 % down a desktop's first screen (y 444 of 900 at 1440 by
900, 660 of 1440 at 2560 by 1440) and about a fifth down a phone's (171 of 844 at 390 by 844; 307 of 1180 at 820 by
1180): lots of empty paper above it.

The paper's prose (2026-12-12, the owner: "No cards. Research what these projects are/could be and make like this"; the
words src/work/projects.json, the markup tools/work.mjs's: docs/content.md): `div.prose`, every paragraph a plain `p` in
Geist 400, the ink, at font-size clamp(2.125rem, 1.25rem + 3.6vw, 7rem) (34 px at 390, 50 at 820, 72 at 1440, 89 at
1920, 112 at 2560, the most: the owner, 2026-12-13, "Larger text maybe?", about a fifth over the reference's 58, 70 and
93), line-height 1, letter-spacing -0.015em, at most 17em wide, so the column grows with the type and keeps air on its
right (1,221 px at 1440; 1,904 at 2560), 1em
between paragraphs and 5em (five lines) after the last before the footer, `text-wrap: pretty`. No line ends on a
one-letter word and no paragraph's last line is one word: tools/work.mjs puts a no-break space after each one-letter word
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
maxed out that goes across the copy as you scroll"; RULES.json no-fades, its third exception, /work's prose only): a
soft band runs across the prose letter by letter, in reading order, as the page scrolls; the words behind it are the
ink, #173a63, the words ahead a faint ink, #7b8fa6 (the ink 54 % of the way to the paper in OKLab: 3.23 : 1 on the
paper, over large text's 3 : 1). The paper never changes: the letters' own colour is all that moves. It is CSS alone,
in style.css after the prose's rules, with no script and no markup per letter (the page's words are as tools/work.mjs
writes them, so screen readers, find and copy read whole words):
- one linear gradient on each paragraph after the first (`.paper .prose p + p`), clipped to its letters
  (`-webkit-background-clip: text`, which every engine with scroll timelines takes; `color: transparent`, which a
  link's `color: inherit` takes too, so a link's letters and underline are clipped with its words and sweep as they
  do), five colour stops from the ink to the faint ink eased by smoothstep in OKLab, 0.9 em of the gradient wide
  (±0.45 em: about one line of letters in between);
- tilted by `atan2(1em, min(17em, 100cqi))` from the vertical (`.paper main` is an inline-size container for
  `cqi`): one line height down is one column across, so the band's edge crosses each line from left to right and
  goes on at the start of the next. Anything lower on a line meets the band a little later: a link's underline, 0.3 em
  under its letters' middle, reaches the ink half a line of scroll after them (measured: 22 to 28 px at 1440x900, 8 to
  10 px at 390x844), as a descender does;
- its place on each paragraph's gradient is `--work-lift + --work-tide`, two registered custom properties:
  `--work-lift`, from the paragraph's own view timeline (`view()`, its cover range, linear), is its top's distance
  above the window's top, so the band stands still on the window while the words rise through it; `--work-tide`, from
  the root's scroll timeline (`scroll(root)`), is the band's height on the window, the same for every paragraph, 70 %
  down at the top of the page (where the reference's fog is half white), easing to 4 em above the window's bottom at
  its end;
- the first paragraph is not swept (the hub, 2026-12-13: "The first thing a visitor reads must be whole": at the top of
  the page, on every window from 360x640 to 2560x1440, the first paragraph fully ink and the band after it): plain
  ink, painted once (an ink of its own over the gradient would paint its letters' edges twice, 57 levels heavier).
  The band only ever moves on through the copy as the page scrolls down. Measured at thirteen windows from 360x640 to
  2560x1440: at the top of the page the first paragraph equals the all-ink render exactly and the first letter not
  ink is the second paragraph's or later (test/unit/work.mjs pins the rule);
- at the scroll's end the last line stands the prose's 5 em and the footer above the window's bottom, so every
  letter is ink there, on every window (measured: the end frame equals the all-ink one within 6 levels at
  390x844, 1440x900 and 2560x1440); a page that does not scroll has no active timeline and the base values put the
  band past the last letter: all ink;
- a quarter em of padding over and under each swept paragraph, given back by its margins (.75 em over, -.25 em under:
  the blank line between paragraphs and the five lines after the last kept; the text clip paints only inside the box,
  and at line-height 1 a descender hangs 0.14 em below its last line's), so no letter is cut and nothing moves.
Only under `@media screen and (prefers-reduced-motion: no-preference)` and `@supports` the text clip and `view()`
timelines (every engine with them has `atan2()` and `cqi`): reduced motion, print, a browser without them (Firefox
today) and forced colours (Chrome's drop the gradient and force the letters' colour opaque: measured, no rule needed)
show the prose all ink and still. tools/checks/31-no-fades.sh (tools/checks/lib/fades.mjs) holds it there: no
transition anywhere, and an animation only in `.paper .prose p + p`, by longhands, on view() or scroll() timelines, of keyframes
that move only the sweep's `--work-*` properties, its background clipped to its letters. The reference page's grey
(measured 2026-12-13, at 390 and 1440 wide) is not per letter at all: two fixed white inset shadows fog the window's
top and bottom (half at 29 % and 71 % of its height, blurred over about a third of the window, about 11 % white even
at its middle), so its words go nearly white at the window's edges; here the faint words stay readable and only the
copy moves.
