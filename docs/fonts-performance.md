# Fonts + performance

<!-- Moved word for word from CLAUDE.md's section "Fonts + performance" (restructure step 7, 2026-11-06). -->

Served fonts are cut to the letters the pages show (Geist-400-500.sub8, 6,024 B,
one cut shared by index.html, 404.html and work.html, and GeistMono-Regular.sub6,
4,556 B; a cut is renamed .subN+1 when its letters change; until 2026-11-07, .sub2, they were
Latin basic and · – — ‘ ’ “ ” …: 10,932 + 9,320 B):
Geist to every page's text, Geist Mono to the credit row's (/work, prose since 2026-12-12, sets none)
(tools/fontglyphs.mjs says which). ./download-fonts.sh fetches the sources
from Vercel's own geist package (pinned) into site/assets/fonts;
./subset-fonts.sh cuts the subsets there. Geist is one variable file cut to
the two weights the site sets, wght 400-500 (6.0 KB); Geist Mono Regular
is 4.6 KB: 10.6 KB of fonts in all, before the first paint. The subsets keep
the copyright and the OFL notice in their name tables (IDs 0, 13, 14), and
assets/fonts/OFL.txt ships beside them. A page that shows a letter its
font lacks would draw it in the fallback face: CI's check "Every letter the
pages show is in its font" (tools/checks/40-font-glyphs.sh) fails then.
When the words gain a letter, run `npm run fonts` (tools/fonts.mjs, 2026-12-02): it re-cuts
each font that lacks one, renames it .subN+1, repoints every tracked file that names it and
removes the old file, for one commit (it needs python3's fonttools and brotli, and says how
to install them). `npm run work` runs it when /work's paragraphs bring a letter. (2026-12-12: Geist's instancing keeps the source's own timestamp, so the same letters cut
again are the same bytes and keep their name; Geist Mono went back to the credit row's 23 letters, 4,556 B, once
/work stopped setting mono.) A font cut
to all of printable Latin-1 and the common punctuation would hold any project's words, but
weighs 15.9 + 13.6 KB (measured 2026-12-02), past the first paint's budget: so the cut
follows the words, and the load budget's font lines grow with the letters the pages show
(Geist 6.5 KB at 47 letters and 120 B a letter more, Geist Mono 5.5 KB at 23 and 80 B
more; twelve sample projects re-cut to 8,756 + 6,892 B).
font-display: optional + the metric-matched fallbacks give CLS = 0 by
construction: 'Geist Fallback' (Arial) and 'Geist Fallback Android'
(Roboto), 400 and 500 apart, their size-adjust the page's own text set in
Geist over the same text in the system face and their ascent and descent
Geist's (1.005, 0.295) over it; 'Geist Mono Fallback' (Menlo, Courier New)
by the advance, 0.6 em. Both subsets are used (Geist: the line, the links,
the h1's hidden words, the 404's heading; Geist Mono: the credit), so both
are preloaded in index.html and Early-Hinted via Link headers on / in
\_headers. Never preload a font no rule uses (Chrome warns, and every
first visit pays for it).

The world's scripts are on the path to the first paint only where the
first-paint hold runs (World: BOOT): there the page paints once, with the
world's first frame; where hour.js skips the hold they are not (parser-
blocking, but the paint is not held: Chrome paints while they come). The world's and the kits' are fetched
from the page at high priority; the wing model and the ink birds after
them, at low. (2026-11-06: the world's four scripts are no longer
early-hinted. The build stores them Brotli 11, ready to send whole, and
hinted they went out ahead of the fonts on a slow link.) As
built, before Brotli (2026-12-29): world.js 353 KB (119 KB as sent), the kits 46 KB,
inkbirds.js 122 KB (47 as sent), its wing model 109 KB (model.js 25 KB of it: its
notes stay in tools/birds/model/model_full.json, 2026-11-06), the
plan's worker 28 KB (node tools/minify.mjs --report build/ship, after a
build: the seven minified, before and after, raw and brotli).

theme-color is #173a63 in the HTML (the day still's top: a visit with no
script), takes the top of the hour's still sky (hour.js, before the
first paint), the world's still top for the hour (the wide windows' own
on a window 6:5 or wider) as the world's script's first act, and follows
the top of the drawn world. The favicon is SVG-first with PNG fallback.

The load budget (load-perf, 2026-11-07; RULES.json load-budget, CI's
check "The page loads within its budget", tools/checks/36-load-budget.sh):
the plain build served as Cloudflare Pages serves it (Brotli 11, the 103
Early Hints) and loaded cold three times under Lighthouse's mobile profile
(150 ms RTT, 1.6 Mbps, CPU 4x). Each file the page loads has a byte budget
as sent, about a tenth over its size that day; so do the bytes the first
paint waits for (the document, the stylesheet, the hour, both fonts) and
the whole; the first paint may wait for nothing but its own (only the
stylesheet and the hour render-blocking, and the first-paint hold's link out of
the head on the phone profile: both read what the page is, never a clock), and
its median must be within 4,000 ms, a net for a gross regression (about 580 ms
here, up to 2,400 ms on a busy runner, on 2026-11-23; the
old bar, 1,200 ms of wall clock, failed six PRs on busy runners that could not
move the paint). The sound icon's switch (sound.js, 956 B as sent) and its score (score.js, 9,870 B,
deferred) have lines; its sheet of notes (site/assets/sound/) has none on purpose, as it loads only
at the visitor's press
(docs/sound.md). A new file needs a budget line; a deliberate growth raises its
line in the PR that grows it. tools/loadperf.mjs is the measure: a build
or a URL, three profiles (desktop; Lighthouse's mobile; Chrome's Slow 4G),
cold and warm, each request's bytes and timing, medians (one profile and
three runs in under 20 s). Headless Chrome has a software GL, so the world
stands down there (520-start.js) and "the world's scripts in" stands for
the world shown; the world's own first frame is measured on a GPU.
