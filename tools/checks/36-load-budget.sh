#!/usr/bin/env bash
# check: The page loads within its budget
# enforces: load-budget
# alone: it times the first paint
# (load-perf, 2026-11-07) The plain build (build/site) served on 127.0.0.1 as Cloudflare Pages serves it, the text
# compressed at Brotli 11 as the deploy build stores it, with the 103 Early Hints (tools/loadperf.mjs), loaded cold
# 3 times in headless Chrome under Lighthouse's mobile profile (150 ms RTT, 1.6 Mbps, CPU 4x). It fails when:
#   - a file the page loads is over its budget (its body as sent: Brotli for text, as is for fonts and images), or
#     the page loads a file that has no budget (give it one here), or anything from another origin;
#   - the bytes the first paint waits for (the document, the stylesheet, the hour, both fonts) are over theirs;
#   - every byte the page loads is over the total's;
#   - the first paint waits for anything but its own: a file the browser marks render-blocking other than the
#     stylesheet and the hour (Resource Timing's renderBlockingStatus), or, in any run, the first-paint hold's link
#     (rel=expect, blocking=render) still in the head when the body begins. The profile loads as an Android phone (tools/loadperf.mjs), so
#     hour.js takes the hold out as on a phone, on any machine: on a CI runner (more than 4 cores, 8 GB) the hold once
#     stayed, and the first paint waited for the world's scripts (1,580 ms, main's gate at cd5df2e). Both rules read
#     what the page is, never a clock, so a busy runner cannot move them (load-perf, 2026-11-23: the old wall-clock
#     bar, 1,200 ms, failed six bird PRs that could not move the paint, 1,224-1,968 ms with five gates on one runner,
#     each green on a re-run; and a busy runner paints after the world's scripts arrive, 2,092-2,396 ms against
#     1,482-1,824, since the paint is CPU and the arrival is the link's: so no rule here compares the two);
#   - the first paint (medians of the 3) is later than 4,000 ms: a net for a gross regression only (~580 ms here, up
#     to 2,400 ms on a busy runner, 2026-11-23). Over it, it is measured once more and the earlier median kept.
# Budgets: today's bytes and about a tenth more (at least 1 KB), so ordinary work fits and a regression does not
# (2026-11-07: the stylesheet's 8 KB of notes coming back, a full font, a new unbudgeted script). A deliberate
# growth raises its line here, in the PR that grows it, with the reason. Measure a change in under a minute:
#   node tools/build.mjs --plain build/site && node tools/loadperf.mjs build/site --profiles mobile --runs 3 --cold-only --br 11
# The runner's Chrome, driven by playwright-core (pinned as W7's; PW_CORE and CHROME_PATH name others where set).
# plant: {"file": "build/site/style.css", "find": "Geist-400-500.sub7.woff2", "with": "Geist-Variable.woff2", "why": "the full 69 KB font loaded for the words"}
# plant: {"file": "build/site/index.html", "find": "<script data-cfasync=\"false\" src=\"/hour.js\"></script>", "with": "<script data-cfasync=\"false\" src=\"/hour.js\"></script><script data-cfasync=\"false\" src=\"/world.js\"></script>", "why": "the world's script in the head: the first paint waits for it"}
# plant: {"file": "build/site/hour.js", "find": "hold.remove()", "with": "void 0", "why": "the first-paint hold left on for the phone profile"}
if [ -z "${PW_CORE:-}" ]; then
  npm install --no-save --no-audit --no-fund --prefix "$RUNNER_TEMP/w7" playwright-core@1.49.1 >/dev/null
  export PW_CORE="$RUNNER_TEMP/w7/node_modules/playwright-core"
fi
# (2026-12-02) the fonts' budgets grow with the letters the pages show: /work's paragraphs (src/work/projects.json) may
# bring new ones, and the fonts re-cut for them (npm run fonts) grow about 100 B a letter in Geist and 70 in Geist Mono.
# Geist's line is 6.5 K at the 47 letters of 2026-12-02 and 120 B a letter more, Geist Mono's 5.5 K at its 23 and 80 B
# more; the first paint's and the total's budgets (the home page's and /work's) grow by as much, and /work's document by
# 100 B a paragraph. Sized so twelve paragraphs fit with room (test/fixtures/work-projects.json, 2026-12-12, re-cut:
# Geist 8,696 B for 77 letters; /work's document 4,936 B), and a full face never does.
SANS_N=$(node tools/fontglyphs.mjs --count sans build/site); MONO_N=$(node tools/fontglyphs.mjs --count mono build/site)
PROJECTS=$( (grep -o '<p>' build/site/work.html || true) | wc -l)   # (2026-12-12: the projects as prose, a paragraph a plain <p>)
export SANS_N MONO_N PROJECTS
node tools/loadperf.mjs build/site --profiles mobile --runs 3 --cold-only --br 11 --json "$RUNNER_TEMP/load.json"
# (a first paint over its budget is measured once more, and the earlier of the two medians kept: a runner busy for a
# moment with the checks beside this one slows a run, it never speeds one)
if node -e "process.exit(require('$RUNNER_TEMP/load.json')['mobile cold'].fcp > 4000 ? 0 : 1)"; then
  node tools/loadperf.mjs build/site --profiles mobile --runs 3 --cold-only --br 11 --json "$RUNNER_TEMP/load2.json"
fi
node - "$RUNNER_TEMP/load.json" "$RUNNER_TEMP/load2.json" <<'JS'
const fs = require('fs');
const m = require(process.argv[2])['mobile cold'];
if (fs.existsSync(process.argv[3])) { const m2 = require(process.argv[3])['mobile cold']; if (m2.fcp < m.fcp) { m.fcp = m2.fcp; m.fcpAll = m2.fcpAll; m.holdAll = m2.holdAll; } }
const K = 1024;
// each file the page loads: its budget in bytes, as sent (by its plain name: the deploy build adds the content hash)
const BUDGET = {
  '/': 6 * K,                      // 4,650 (the document; Cloudflare sends it at about Brotli 4: ~5.6 KB)
  '/style.css': 3.5 * K,           // 3,460 (2026-12-22: /work's fixed name and links and the fades beside them); 3,209 (2026-12-13: /work's sweep, its front run through the copy by the scroll: a colour clipped
                                   // to the paragraphs after the first and a mask over them, +141 B over the band it replaced; 2,151 served comment-free
                                   // since #135; 4,995 with its notes)
  '/hour.js': 2.5 * K,             // 1,262; 2,125 with the still's sidecar's preload (the owner, 2026-12-10: "Yes go ahead with both")
  '/site.js': 3.65 * K,            // 3,218 B with the clip fed through ManagedMediaSource on iOS (SPEED, 2026-12-26), measured + 512 (3,730); 1,866 B with the clip started at the first frame (#728); 1,252 B over the wire with the clip's platform rule (SPEED, 2026-12-24: no clip on Android, here outside the clips' key), measured + 512 (1,764), the hub's rule. Before: 1 K; 134
  '/sound.js': 1.5 * K,            // 922 (2,240 before Brotli) (the sound icon's switch, 2026-11-07). Its sheet of notes,
                                   // /assets/sound/notes-N.mp3, has no line on purpose: it is fetched only at the press, so a cold visit
                                   // that loads it fails here
  '/score.js': 10 * K,             // 9,810 (26,624 before Brotli) (the score the switch plays, deferred, low priority, 2026-11-12; its passages the same day; no chord under it, 2026-11-13; its tuning, room and wind, the same day; the night's quiet, 2026-11-16; the air heard and the sand, 2026-11-25; the sheet in parts, the same day: HYGIENE found nothing to cut)
  '/assets/fonts/Geist-': 6.5 * K,  // 5,652 for 47 letters (Geist 400-500 cut to the pages' letters; any .subN), and 120 B a letter more (below)
  '/assets/fonts/GeistMono-': 5.5 * K,    // 4,556 for 23 (the facts' letters), and 80 B a letter more (below)
  '/world.js': 117.61 * K,          // 119,916 B with the frame after the cut (FLIGHT, 2026-12-28: the birds' ahead work at the end of each boot frame and the wind held for the seed's later flocks, 460 and 490), +333 B on main a584110's 119,583; measured + 512 (120,428), the hub's rule. Before: 117.10 K, 119,396 B with the clip's cut (SPEED, 2026-12-23: 456, "Ok go instant everywhere pls"), measured + 512 (119,908), the hub's rule. Before: 116.56 K, 118,840 B: the flood removed (the owner, 2026-12-11: 346's click, cover and Back, its hooks, and the held birds program it alone used), -1,215 B on main b392622c's 120,055; measured + 512 (119,352), the hub's rule. Before: 123 K, 125,005 on main d5314482, 2026-11-25 03:45Z: 122 K -> 123 K by the hub's ruling (#427 ripples, #432, #437 the hard rule's wedge each fit alone; together 77 B over; #424 the cloud sea's re-cut about 300 B more; load-perf is listing world.js's dead bytes for trims). 121,861 on main d8751198, 2026-11-25: 124 K -> 122 K by the hub's ruling of 2026-11-25 (the particle pipeline's removal, fcbc18ee, -3,259 B; the split measured and declined, #397; #405 the one queued world.js change, about 1.5 K of room left for it). 124,636 on main, 2026-11-24 (125,315 with the fog pools); 122 K -> 124 K by the hub's ruling of 2026-11-24: fog pools #375 + the next queued set; load-perf is weighing a split. 122,533 on main, 2026-11-24; 120 K -> 122 K by the hub's ruling of 2026-11-24 for the next queued set (#355 +454 B, #373 +199, #354 +118, #265 +1,026; about 124.3 K together); 111,129 on main, 2026-11-23 (102,463 at the first line). 113 K -> 120 K by the hub's ruling of 2026-11-23 for the queued night and sky set (#352 with #303 114,618 B, #335 112,589, #353 111,322, #340 111,404, #333 116,046; about 121.5 K together); the clouds' drift (#267, physics: clouds/drift) adds 1,839 B: trims in world.js follow as their own PRs
  '/realm-kit.js': 5 * K,          // 4,114
  '/realm-dunes.js': 13 * K,       // 12,898 (the clouds' shadows on the land: the map's read, the beam's share lost and the cloud's scattered light given back, physics: light/cloud-shadow, 2026-11-24); 12,338 (main 12,266, 22 B under 12 K; +72 B here for the air cells' ranges, laid along the low layer's wind: physics: clouds/drift, 2026-11-21; 9,190 before the sand physics: the slip face, physics: sand/S1, and the brink rebuilt per fragment, S2, 2026-11-15)
  '/realm-above.js': 4.5 * K,      // 3,406
  '/plan.js': 15 * K,              // 13,268
  '/facetform.js': 3.5 * K,        // 2,301
  '/facetpose.js': 6 * K,          // 5,139
  '/wingmodel.js': 4 * K,          // 2,991
  '/model.js': 6.5 * K,            // 5,502
  '/labbird.js': 13 * K,           // 11,938
  '/birdwing.js': 10.5 * K,        // 9,257
  '/inkbirds.js': 46.39 * K,       // 46,986 B with the frame after the cut (FLIGHT, 2026-12-28, the hub's 12:59Z: the seed spread over the first steps, the beat means and the name's ledges made in the boot's slices, the first arrival's scan once), +983 B on main a584110's 46,003; measured + 512 (47,498), the hub's rule. Before: 45.4 K, 45,903 B: the life on the words (the hub, 2026-12-26 21:33Z: each perched bird its own pitch and its shifts of weight, the roost's body, ledges on every word drawn by block, word and letter, a passing flock's share down together and leaving in ones and twos, the small text's smaller birds, the last leg kept off the eye), +4,106 B on b8b9ccb's 41,797; measured + 512 (46,415), the hub's rule. Before: 41,364 B: one bird, its own wings folded round its breast (235's wrap of the folded wings on the hub's outline, their chord shares, each facet's side of the body, the fold number from the wings' tips; the hub's review of #727, 2026-12-26 05:16Z), +728 B on dd6b04f's 40,636; measured + 512 (41,876), the hub's rule. Before: 40,636 B: the hub's drawn body (235's head, eight spheres, three-station tail and beak, fourteen window points; 264's head turn and its looks round; the hub's next review of #727, 2026-12-26), +592 B on 55849c6's 40,044; measured + 512 (41,148), the hub's rule. Before: 40,044 B: a perched bird's body (235's form, its growth, the folded wings' squeeze, its nine window points and six sides' light; 240's pack: the hub's review of #727, 2026-12-26, "If a size budget is in the way, name it and raise it by what this needs"), +2,103 B on c577d81's 37,941; measured + 512 (40,556), the hub's rule. Before: 38,256 B: the flood removed (the owner, 2026-12-11: "Remove swoop stuff completely E2E": 245's handle, 246's drawn-only birds, 212's call, 264's press, call and leap), -2,054 B on main b392622c's 40,152, then main's bank cap near the ray (04a28ac) +158; measured + 512 (38,768), the hub's rule. Before: 40,622 B: a slack perch's gate beside it at its own depth, 9 m or more off (262 slackPerch, SLACK_GATE: click 960x600 seed 12 in view from the pick to the touch, 390x844 seed 12 down 16.7 s against 29.2; the hub, 2026-12-11 10:18Z and 10:44Z), +53 B on main ec9e8ef5's 40,054 = 40,107 measured + 512 (40,619), the hub's rule. Before: 40,566 B: the land phase's bank taken down to 10 deg (262 LAND_BANK, (B'): side-wind -6.5 seed 8's wings no longer held up as a slash; the hub, 2026-12-11 09:13Z), +95 B on main c9c615bc's 39,959 = 40,054 measured + 512, the hub's rule. Before: 39,977 B: the first arrival merged with the name's letters (#638) and the seated gull (#650): measured 39,465 + 512, the hub's rule; the letters' own line was 37.27 K. Before: 39,045 B: the visit's first arrival on the name (264 firstArrival: a gull in from an edge at the cut, down on a letter by 3-4 s; the hub, 2026-12-09), read from its first frame (a spiral about the eye, its wings' band off the ray, the raised glide; the hub, 2026-12-10 09:28Z and 09:48Z), onto the name's ledges found fresh on five letters, the letter first (260 inkIn, pickLedge; the hub, 12:00Z and 13:08Z), a way in solved for each draw (264 faSolve): 39,035 B, +1,864 B over its base's 37,171 (main with #629), the line raised by that growth alone (the hub's rule). Before (this PR): 38,717 B, the ledges alone; 38,646 B, the u's tail alone. Before (this PR, the arrival alone): 37,806 B, +452 B. Before: 36,835 B: the flood's birds drawn by the ink birds' own pass (246, FLH.extra: the stoop, and the governor's cap held a flood; the hub, 2026-12-09, route B), +1,025 B over main's 35,810, the line raised by that growth alone (the hub's rule). Before: 35,810 B: the perches' fixes (claude/birds-ledge-room: no name ledge with a stroke beside it, no walk past the stroke's level, a gull ahead of an oncoming perch never turned about at its slowest; +139 B on main's 35,671); measured + 512 B, the hub's rule (2026-12-02 23:03Z; for this PR 2026-12-10 03:04Z). Before: 35,195 B: main's room trim (#593: 37,032 B, -830 B Brotli) merged with the flood's move out to flood.js (claude/flood-over-the-shoulder); measured + 512 B, the hub's ruling of 2026-12-02 23:03Z
  '/assets/favicon.png': 1 * K,    // 390
  '/assets/favicon.svg': 1 * K,    // 156
  // the opening's still (one per visit, by the window's shape; any sky, opening and tier: tools/gpu/bake-stills.js's
  // largest of each shape in the bake of 2026-11-12: 2,304 stills, 57.1 MB). It does not hold the first paint (an image)
  '/assets/still/393x861': 56 * K,     // 53,718
  '/assets/still/393x817': 55 * K,     // 52,317
  '/assets/still/393x770': 53 * K,     // 50,527
  '/assets/still/393x724': 50 * K,     // 47,265
  '/assets/still/393x676': 48 * K,     // 46,058
  '/assets/still/393x629': 47 * K,     // 44,647
  '/assets/still/393x524': 40 * K,     // 38,501
  '/assets/still/1080x1080': 54 * K,   // 51,567
  '/assets/still/1350x1080': 59 * K,   // 56,762
  '/assets/still/1728x1080': 67 * K,   // 64,770
  '/assets/still/1920x1080': 72 * K,   // 69,489
  '/assets/still/2268x1080': 80 * K,   // 77,334
};
// (2026-12-02) the fonts' lines grow with the letters the pages show (above); the first paint's and the total's by as much
const GROW = { '/assets/fonts/Geist-': [47, 120, +process.env.SANS_N], '/assets/fonts/GeistMono-': [23, 80, +process.env.MONO_N] };
let MORE = 0;
for (const [k, [at, per, n]] of Object.entries(GROW)) {
  if (!(n >= 0)) { console.log('::error::the pages\' letters were not counted (tools/fontglyphs.mjs --count)'); process.exit(1); }
  BUDGET[k] += per * Math.max(0, n - at); MORE += per * Math.max(0, n - at);
}
const FIRST = 20 * K + 512 + 768 + MORE;   // (+ 768 B, 2026-12-23, the clip: hour.js's choice, the video and its rules in the stylesheet: 21,559 measured + 512; + 256 B, 2026-12-22, for /work's two bars in the stylesheet; + the fonts' growth, above; + 256 B, 2026-12-13, for /work's sweep in the stylesheet: 20,896) 18,117 (31,269 before #135's stylesheet and #150's fonts): the document, the stylesheet, the hour and both fonts (the first paint waits for them)
const TOTAL = 315 * K + MORE;  // (+ the fonts' growth) 211,968: everything, cold; + the opening's still, its largest budget (80 K, 2026-11-12)
const PAINT = 4000;     // ms, the first paint's median
const key = (p) => p.startsWith('/assets/fonts/') ? Object.keys(BUDGET).find((k) => k.startsWith('/assets/fonts/') && p.startsWith(k))
  : p.startsWith('/assets/still/') ? p.replace(/^\/assets\/still\/(?:[0-9a-f]{8}\/)?[a-z]+-\d+-(hi|lo)-(\d+x\d+)\.avif$/, '/assets/still/$2') : p;   // (a still in its set's own folder: tools/build.mjs setFolders)
let fail = 0, first = m.doc.encoded, total = m.doc.encoded;
const err = (s) => { console.log('::error::' + s); fail = 1; };
const row = (p, b, lim) => console.log(`${p.padEnd(44)} ${String(b).padStart(7)} B  budget ${String(Math.round(lim)).padStart(7)} B`);
row('/ (the document)', m.doc.encoded, BUDGET['/']);
if (m.doc.encoded > BUDGET['/']) err(`the document is ${m.doc.encoded} B, over its ${BUDGET['/']} B`);
for (const r of m.res) {
  if (/^[a-z]+:/.test(r.name)) { err(`a file from another origin: ${r.name}`); continue; }
  const k = key(r.name), lim = k && BUDGET[k], body = r.encoded;   // (the body as sent, without its headers)
  if (!lim) { err(`${r.name} (${body} B) is loaded and has no budget: give it one in tools/checks/36-load-budget.sh`); continue; }
  row(r.name, body, lim);
  if (body > lim) err(`${r.name} is ${body} B, over its budget of ${Math.round(lim)} B`);
  total += body;
  if (/\.woff2$/.test(r.name) || r.name === '/style.css' || r.name === '/hour.js') first += body;
}
console.log(`the first paint's bytes ${first} B (budget ${FIRST}), all ${total} B (budget ${TOTAL}), first paint ${Math.round(m.fcp)} ms (runs ${m.fcpAll.join(', ')}; budget ${PAINT})`);
if (first > FIRST) err(`the first paint waits for ${first} B, over its ${FIRST} B`);
if (total > TOTAL) err(`the page loads ${total} B, over its ${TOTAL} B`);
const PAINT_BLOCK = ['/style.css', '/hour.js'];   // what the first paint may wait for (the document aside)
for (const r of m.res) if (r.blocking === 'blocking' && !PAINT_BLOCK.includes(r.name)) err(`${r.name} blocks the first paint (render-blocking; only ${PAINT_BLOCK.join(' and ')} may)`);
(m.holdAll || []).forEach((h, i) => { if (h !== false) err(`run ${i + 1}: the first-paint hold's link (rel=expect, blocking=render) still in the head when the body begins, on the phone profile (or not read: ${h}): the paint waits for the world`); });
if (!m.holdAll || m.holdAll.length !== m.runs) err('the load measure did not report the hold\'s link for every run');
if (!(m.fcp <= PAINT)) err(`the first paint at ${Math.round(m.fcp)} ms, later than ${PAINT} ms (Lighthouse's mobile profile, cold, the median of 3)`);
if (!fail) console.log(`load budget: ${m.res.length + 1} files, ${(total / K).toFixed(1)} KB of ${TOTAL / K}, the first paint's ${(first / K).toFixed(1)} KB of ${FIRST / K}, painted at ${Math.round(m.fcp)} ms of ${PAINT}`);
process.exit(fail);
JS
# /work (2026-11-30, the paper page): its document at most 6 KB as sent and 100 B a paragraph (2026-12-12, the projects
# as prose: 4,742 B with the owner's nine; the cards were 4,620 with popovers), the bytes its first paint waits for (the document, the stylesheet, the fonts) at most 20 KB and
# the fonts' growth (above), nothing from another origin, and its largest contentful paint (the median of 3, the same
# mobile profile) by 1,000 ms (496 ms here, 2026-11-30)
node tools/loadperf.mjs build/site --profiles mobile --runs 3 --cold-only --br 11 --path /work --json "$RUNNER_TEMP/work.json"
node - "$RUNNER_TEMP/work.json" <<'JS'
const m = require(process.argv[2])['mobile cold'], K = 1024;
const grow = (base, at, per, n) => base + per * Math.max(0, n - at), N = +process.env.PROJECTS;
const MORE = grow(6.5 * K, 47, 120, +process.env.SANS_N) + grow(5.5 * K, 23, 80, +process.env.MONO_N) - 12 * K, DOC = 6 * K + 100 * N, FIRST = 20 * K + 256 + MORE;   // (+ 256 B as the home page's, 2026-12-13)
let fail = 0, first = m.doc.encoded;
if (!(MORE >= 0 && N >= 0)) { console.log('::error::/work: the pages\' letters or its paragraphs were not counted'); process.exit(1); }
const err = (s) => { console.log('::error::/work: ' + s); fail = 1; };
if (m.doc.encoded > DOC) err(`the document is ${m.doc.encoded} B, over its ${DOC} B (6 KB and 100 B for each of its ${N} paragraph(s))`);
for (const r of m.res) { if (/^[a-z]+:/.test(r.name)) err(`a file from another origin: ${r.name}`); if (/\.woff2$/.test(r.name) || r.name === '/style.css') first += r.encoded; }
if (first > FIRST) err(`the first paint waits for ${first} B, over its ${FIRST} B (20 KB and the fonts' growth)`);
if (m.res.some((r) => /^\/(hour|world|realm-|inkbirds|sound|score|plan)/.test(r.name))) err('loads the home page\'s hour, world, birds or sound');
if (!(m.lcp <= 1000)) err(`the largest contentful paint at ${Math.round(m.lcp)} ms, later than 1,000 ms`);
console.log(`/work: ${N} paragraph(s); the document ${m.doc.encoded} B of ${DOC}, the first paint's ${first} B of ${FIRST}, LCP ${Math.round(m.lcp)} ms`);
process.exit(fail);
JS
