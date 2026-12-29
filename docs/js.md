# JS

<!-- Moved word for word from CLAUDE.md's section "JS" (restructure step 7, 2026-11-06). -->

The home page's scripts, in this order (CI step "The world's page
loads in order", tools/checks/20-script-order.sh; every script tag carries
data-cfasync="false", so Rocket Loader leaves the order as served:
world_rules.py's rule 1). /work loads site.js alone, 404.html hour.js alone:

1. hour.js — in the head, before the first paint (tiny,
   Early-Hinted): which time of day the world opens on (data-sky,
   data-sky-at), the visit's one entropy read (data-seed: it picks the opening and seeds all after),
   the opening's still (--still and the head's preload), its sidecar's
   preload and its clip (--clip, where a set is placed: docs/world.md, THE
   CLIP), the still's look (data-look) and the browser's bar. It also takes
   out the first-paint hold's link where the hold is not wanted.
2. site.js — email obfuscation: HTML has href="#" id="email-link", JS
   assembles mailto from split parts at runtime so bots cannot scrape the
   address. A \<noscript\> fallback shows the email in HTML entities.
   On the home page it also starts the opening's clip: it takes --clip back on
   Android, sets the video's source (on iOS and iPadOS through
   ManagedMediaSource) and shows it at its first presented frame.
   On /work it also gives the sweep's ink some weight (2026-12-23, the owner: "The
   marquee effect should keep going a bit when the page stops scrolling depending how
   fast/strong u scrolled though"): a passive scroll listener starts a frame loop that
   reads the place the scroll asks for (the CSS animation's own progress) and moves
   --work-p toward it, at gap / (0.36 s + gap / top speed): it eases over the last
   stretch, and however hard the flick the ink never runs over 45 of its letters' em a
   second (about 4 lines a second on a phone, 2.6 at 1440 wide; the owner, 2026-12-23:
   "The ink effect feels too fast overall", so 36 and 0.45 s; 2026-12-24: "should be slightly
   faster"). So it trails a moving page and runs on when
   it stops, longer the farther it fell behind. The ink's line is kept between 34 % and
   66 % of the window's height, or at the scroll's own place where that is outside, so
   words already gone up are ink. Once there the loop stops and the inline value is
   removed: the stylesheet's sweep holds. WebKit's animation has no progress for a frame as
   the page leaves its end: the last one known holds. What a step needs of the page (the
   animation, the prose's box, the window's height, the type) is read in the scroll's own
   event, before the frame's animations move the sweep, while the style is clean; read in the
   frame's callback they cost a second style pass every frame (2026-12-28: a slow drag at
   390x844, 3x, the CPU slowed 4x, ran at 30 fps, now 60; the values the same, test/unit/work.mjs). No animation running (reduced motion, print,
   forced colours, no scroll timelines): nothing happens; with JS off the ink sticks to
   the scroll as before.
2b. sound.js — the sound icon's switch (src/sound.js, minified; parser-blocking
   right after site.js, so the icon shows before the first paint): shows the icon,
   adds its one click handler, and at the first press makes the audio context,
   fetches its one sheet of notes, from /assets/sound/, and hands both to the score
   (score.js, the last script: deferred, low priority), which plays live, following the
   sky (docs/sound.md).
3. world.js — the world (parser-blocking after the footer, for the
   first-paint hold; fetchpriority="high"; minified). As its script ends it
   starts the plan's worker, plan.js, by name (no tag: docs/world.md, ## BOOT).
4. realm-kit.js, realm-dunes.js, realm-above.js — the kits
   (parser-blocking, fetchpriority="high", minified; each registers
   itself with WORLD.realm; keep the order: the last one's registration
   runs the hold while the page still parses, or, where there is no hold,
   the boot starts a frame after they have registered).
   The head's link rel=expect href=#world-end blocking=render holds
   Chromium's first paint until the empty, hidden marker
   <div id="world-end" hidden> right after realm-above.js is parsed; hour.js
   takes it out where the hold is skipped, the world where its checks
   skip it.
5. facetform.js, facetpose.js, wingmodel.js, model.js, labbird.js,
   birdwing.js — the ink birds' wing model (src/birds/model/; deferred,
   fetchpriority="low", in that order; each puts its one global on self).
6. inkbirds.js — the ink birds (deferred, fetchpriority="low",
   minified: they take the sky whenever they come).
7. score.js — the score the sound icon plays (deferred, fetchpriority="low",
   last, minified; only defines window.SCORE until a press: docs/sound.md).

Progressive enhancement throughout: with JS off, the page is the
typography on the still day sky.
