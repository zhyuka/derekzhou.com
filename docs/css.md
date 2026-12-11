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
selected while a drag steers (data-steer). No keyframes and no
transitions (the owner: "There shouldn't be any fade-ins/outs at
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
lettered name as the home link, 7.5rem wide, 9.5rem from 48rem), main (padding-top clamp(3rem, 10vh, 8rem); its h1
visually hidden, then the cards) and the footer (Home, Email, LinkedIn), at the footer's inline inset. Header, main and
footer share one column, at most 52rem, centred (margin-inline auto: the home page's composition is centred, and a
popover in the window's centre then sits over the cards' centre; the hub's review, 2026-12-11); on a phone the column
is the window less the body's gutters.

The paper's cards (2026-12-11, the owner: "should just be cards for different projects ... have them open popovers";
their words src/work/projects.json, their markup tools/work.mjs's: docs/content.md): `ul.cards`, a grid of one column,
two from 40rem (`repeat(2, minmax(0, 1fr))`), gap 1rem, at most 52rem wide, clamp(3rem, 8vh, 5rem) above the footer.
Each `li` holds a `button` (type=button, popovertarget its popover's id) filling its cell, so a row's cards are one
height: a column (flex) from the top (a button centres its content, and a short card beside a tall one sat low),
padding 1.25rem, `font: inherit`, the words' ink, left-aligned, no fill, a 1px border #b8c2cb (the ink at 30 % on the
paper), radius .375rem, no shadow and no tap highlight; its `.title` the words' size (1.0625rem, 1.55, weight 400) over
its `.fact` (Geist Mono .8125rem dimmed, .25rem below). Nothing answers the pointer: no :hover or :active rule, no
transition, no cursor rule (the OS's); the focus ring is the page's :focus-visible. The popover after it (`[popover]`,
the browser's own, auto): `margin: auto` given back (the reset takes the UA's centring to 0), min(26rem, 100vw - 5rem)
wide (narrower than the cards' column, so on a phone their outlines show either side and it reads as above them, not as
one more card), padding 1.75rem, the paper #fdfcf7 under the ink, a 1px ink border, the same radius; its `::backdrop`
transparent (no-darkening); its h2 the title at the words' size and weight 400, its `.fact` the card's, its last
paragraph ("Please contact me to learn more.") 1.25rem below. No animation.
