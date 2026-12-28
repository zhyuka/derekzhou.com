// test/sims/boot.mjs: the boot on the fake page (test/fakepage.cjs), in seconds and without a GPU: each of the five device
// profiles (the reference desktop, a phone, WebKit, a half-float desktop, a byte-target phone) visited once, the world's
// frames to its show counted, against test/golden/boot-frames.json. A boot that needs more frames to show, or no longer
// shows, fails; one that needs fewer passes and says so (node test/sims/boot.mjs SITE --write records the new counts).
// The fake page's compiles and fences finish at once, so the count is the boot's own staging, not a GPU's speed.
//   node test/sims/boot.mjs build/site [--write]
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url), FP = require('../fakepage.cjs');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), GOLD = path.join(ROOT, 'test/golden/boot-frames.json'), GOLDB = path.join(ROOT, 'test/golden/boot-bakes.json');
const site = process.argv[2], WRITE = process.argv.includes('--write');
if (!site || !fs.existsSync(path.join(site, 'index.html'))) { console.error('usage: node test/sims/boot.mjs SITE_DIR [--write]'); process.exit(2); }
const page = FP.loadScripts(site, FP.scriptsOf(site)), now = {}, bakes = {}, bad = [];
for (const d of FP.DEVICES) {
  const w = d.wins[0], R = await FP.run({ dev: d, n: 0, seed: 0x9e3779b9, hour: 11.5, w: w[0], h: w[1], dpr: w[2], hz: 60, t0: 200 }, page);
  if (!R.shown) bad.push(`${d.id}: the world never showed (${R.frames} frames${R.errors.length ? '; ' + R.errors[0].slice(0, 120) : ''})`);
  else if (R.errors.length) bad.push(`${d.id}: page errors: ${R.errors[0].slice(0, 160)}`);
  now[d.id] = R.shownF; bakes[d.id] = { vox: R.vox, draws: R.draws };
}
/* (load-perf, the lab's runs 20 and 21, 2026-11-14) on a page with the opening's still, the programs' batch and its one
   flush wait for the still's file (its resource entry; then its decode and paint: afterStill), while the boot's stages
   A and B (the context, the objects) do not wait; a still that never comes holds the batch no longer than STILL_WAIT
   (1 s, 60 frames here): the reference phone, the still in at frame 30 and never */
{
  const d = FP.DEVICES.find((x) => x.id === 'phone'), w = d.wins[0], V = { dev: d, n: 0, seed: 0x9e3779b9, hour: 11.5, w: w[0], h: w[1], dpr: w[2], hz: 60, t0: 200 };
  const A = await FP.run(V, page, { still: 30 }), B = await FP.run(V, page, { still: 1e9 });
  if (!(A.stillF === 30 && A.flushF > A.stillF && A.shown)) bad.push(`the still in at frame ${A.stillF}: the programs' batch flushed at frame ${A.flushF} (it must come after the still), shown ${A.shown}`);
  if (!(A.ctxF >= 0 && A.ctxF < A.stillF)) bad.push(`the still in at frame ${A.stillF}: the context made at frame ${A.ctxF} (the boot's stages A and B must not wait for the still)`);
  if (!(B.shown && B.flushF > 0 && B.flushF <= 70)) bad.push(`a still that never comes: the batch flushed at frame ${B.flushF}, shown ${B.shown} (it must go on by about frame 62)`);
  if (!bad.length) console.log(`boot: the still in at frame 30: the context at ${A.ctxF}, the batch at ${A.flushF}; no still: the batch at ${B.flushF}`);
}
/* (the hub, 2026-12-28) the opening clip goes first: on the WebKit profile (the iPhone's) no program is linked and nothing is
   drawn before the clip's first frame is on screen (the context, made in the boot, comes after it); a clip that never comes
   holds the boot no longer than CLIP_WAIT (600 ms, 36 frames), and one refused (no autoplay) not at all; the world shows
   in every case, no later than the wait behind the same page with no clip */
{
  const d = FP.DEVICES.find((x) => x.id === 'webkit'), w = d.wins[0], V = { dev: d, n: 0, seed: 0x9e3779b9, hour: 11.5, w: w[0], h: w[1], dpr: w[2], hz: 60, t0: 200 };
  const [N, A, B, C] = [await FP.run(V, page, {}), await FP.run(V, page, { clip: 20 }), await FP.run(V, page, { clip: 1e9 }), await FP.run(V, page, { clip: 'refused' })];
  if (!(A.shown && A.clipF === 20 && A.ctxF > A.clipF && A.ctxF <= A.clipF + 4)) bad.push(`the clip's first frame at ${A.clipF}: the world's context made at frame ${A.ctxF} (it must come in the 4 frames after), shown ${A.shown}`);
  if (!(B.shown && B.ctxF >= 36 && B.ctxF <= 42)) bad.push(`a clip that never comes: the world's context made at frame ${B.ctxF}, shown ${B.shown} (it must go on by about frame 38)`);
  if (!(C.shown && C.ctxF <= N.ctxF + 1 && C.shownF <= N.shownF + 1)) bad.push(`a clip refused: the world's context at frame ${C.ctxF}, shown at ${C.shownF}; with no clip ${N.ctxF} and ${N.shownF} (it must not wait)`);
  for (const [n, R] of [['', A], [' that never comes', B], [' refused', C]]) if (R.errors.length) bad.push(`a clip${n}: page errors: ${R.errors[0].slice(0, 160)}`);
  if (!bad.length) console.log(`boot: the clip's first frame at 20: the context at ${A.ctxF}, shown at ${A.shownF}; no clip: ${N.ctxF}, ${N.shownF}; one that never comes: ${B.ctxF}, ${B.shownF}; one refused: ${C.ctxF}, ${C.shownF}`);
}
/* (load-perf, the audit's boot-fence-gated-poll, 2026-11-14) no program's status is read before the fence behind the
   batch signals: a GPU process busy 40 frames with the batch (a serial compile) holds the first read off 40 frames, and
   the world still shows; a fence that never signals holds it no longer than PFENCE_MAX (600 frames) */
{
  const d = FP.DEVICES.find((x) => x.id === 'phone'), w = d.wins[0], V = { dev: d, n: 0, seed: 0x9e3779b9, hour: 11.5, w: w[0], h: w[1], dpr: w[2], hz: 60, t0: 200 };
  const A = await FP.run(V, page, {}), B = await FP.run(V, page, { fenceLag: 40 });
  if (!(B.shown && B.statusF >= B.flushF + 40)) bad.push(`a fence 40 frames late: the batch flushed at frame ${B.flushF}, the first status read at ${B.statusF} (it must wait for the fence), shown ${B.shown}`);
  if (!(A.statusF > A.flushF && A.statusF <= A.flushF + 2)) bad.push(`a fence at once: the first status read at frame ${A.statusF}, the batch at ${A.flushF} (it must come the next frame)`);
  /* (the hub's review) and the late ink birds' reads too: their file in at frame 10, after stage B, their programs
     issued late with a fence of their own; no status read, theirs or the boot's, before it signals 40 frames on */
  const C = await FP.run(V, page, { fenceLag: 40, lateScript: ['inkbirds.js', 10] });
  if (!(C.shown && C.lateF === 10 && C.lateStatusF >= 50 && C.statusF >= 50)) bad.push(`the ink birds in at frame ${C.lateF} with fences 40 frames late: the first status read after them at ${C.lateStatusF}, the first at all at ${C.statusF} (none before 50), shown ${C.shown}`);
  if (!bad.length) console.log(`boot: the first status read ${A.statusF - A.flushF} frame(s) after the batch; with the fence 40 frames late, ${B.statusF - B.flushF}; the ink birds late at frame 10, the first read at ${C.lateStatusF}`);
}
/* (BOOT lane, 2026-12-28) WebKit's GPU process modelled (fakepage's O.compileLag, O.buildMs: the A15's cold batch over about
   2 s, one program after another, and each first draw's pipeline built behind the compiles, the next query waiting for
   it): no program's first draw while another still compiles (the A15 was held 379-534 ms four times so), and no query
   waiting longer than the largest single build (a longer wait is builds queued one behind another, drawn while wkHold
   held: an 813 ms wait so); and no synchronous call waiting on a link (the filter probe's LINK_STATUS, asked in B while
   its program compiled, held the A15 about 300 ms, the compiler's cold start in it: read after C, 360) */
{
  const d = FP.DEVICES.find((x) => x.id === 'webkit'), w = d.wins[0], V = { dev: d, n: 0, seed: 0x9e3779b9, hour: 11.5, w: w[0], h: w[1], dpr: w[2], hz: 60, t0: 200 };
  const LAG = 10, BMS = 6, R = await FP.run(V, page, { compileLag: LAG, buildMs: BMS });
  const big = BMS * Math.max(...R.programs.map((p) => Math.round((p.vs.length + p.fs.length) / 1024))), ws = R.waits.filter((x) => x[0] <= R.shownF), max = Math.max(0, ...ws.map((x) => x[1]));
  if (!R.shown) bad.push(`webkit, its GPU process modelled: the world never showed (${R.frames} frames${R.errors.length ? '; ' + R.errors[0].slice(0, 120) : ''})`);
  if (R.drawsInC.length) bad.push(`webkit, its GPU process modelled: ${R.drawsInC[0][2] || "a program's first draw"} at frame ${R.drawsInC[0][0]} while ${R.drawsInC[0][1]} programs still compiled (on a slow compile the warm table, the filter probe and the noise's upload wait for C on WebKit: 455)`);
  if (max > 50) bad.push(`webkit, its GPU process modelled: a query waited ${max} ms for the pipelines' builds (over 50 ms; the largest one build is ${big} ms: a hold too short for this device's builds, 425's wkPrior from C's own rate, or builds queued behind the compiles)`);
  if (R.linkWaits) bad.push(`webkit, its GPU process modelled: ${R.linkWaits} synchronous call(s) waited for a program's link (LINK_STATUS or the like asked while it compiled: the filter probe's link is read after C on WebKit, 360's probeOwed)`);
  const RF = await FP.run(V, page, { compileLag: 1, buildMs: 1.5, cached: true }), fd = RF.drawsInC.filter((x) => !x[2]);
  if (!RF.shown) bad.push(`webkit, a fast compile modelled: the world never showed (${RF.frames} frames${RF.errors.length ? '; ' + RF.errors[0].slice(0, 120) : ''})`);
  if (!fd.length) bad.push(`webkit, a fast compile modelled (1 ms a KB and the builds cached, a return visit's): no warm entry drawn before C was through (on a fast compile, its pipelines cached, the warm table goes beside C: 425's wkFast)`);
  if (RF.linkWaits) bad.push(`webkit, a fast compile modelled: ${RF.linkWaits} synchronous call(s) waited for a program's link`);
  if (!bad.length) console.log(`boot: webkit, its GPU process modelled: no first draw while a program compiles, no call waiting on a link; on a fast compile the warm table from frame ${fd.length ? fd[0][0] : -1}, beside C; ${ws.length} queries waited for a build before the show, ${ws.reduce((a, x) => a + x[1], 0)} ms in all, the longest ${max} ms (the largest build ${big} ms)`);
}
if (WRITE) {
  fs.writeFileSync(GOLD, JSON.stringify(now, null, 1) + '\n'); fs.writeFileSync(GOLDB, JSON.stringify(bakes, null, 1) + '\n');
  console.log('boot: wrote ' + path.relative(ROOT, GOLD) + ': ' + JSON.stringify(now) + ' and ' + path.relative(ROOT, GOLDB) + ': ' + JSON.stringify(bakes)); process.exit(bad.length ? 1 : 0);
}
const gold = JSON.parse(fs.readFileSync(GOLD, 'utf8')), better = [];
for (const [id, f] of Object.entries(now)) {
  if (!(id in gold)) bad.push(`${id}: no count in ${path.relative(ROOT, GOLD)} (node test/sims/boot.mjs ${site} --write)`);
  else if (f > gold[id]) bad.push(`${id}: the world shows at frame ${f}, was ${gold[id]} (a boot regression)`);
  else if (f < gold[id]) better.push(`${id} ${gold[id]} -> ${f}`);
}
/* (load-perf, 2026-11-25: #494's sixth layout scale, its three empty 16 km cells, moved which cloud bodies the boot
   bakes before the show: the phone's 3D texels +14.5%, its draws +88, the gate's paint +138 ms, while the frames to the
   show stayed 5) the boot's GPU work before the show, on the same fake page: the 3D texels it makes (the noise and every
   cloud body baked for the first frame) and its draw calls (the bakes' slices among them), each device against
   test/golden/boot-bakes.json; more than BAKE_TOL over fails (the fake page is exact: the same build, the same counts),
   less passes and says so */
const BAKE_TOL = 0.03, goldB = fs.existsSync(GOLDB) ? JSON.parse(fs.readFileSync(GOLDB, 'utf8')) : {};
for (const [id, b] of Object.entries(bakes)) {
  const g = goldB[id];
  if (!g) { bad.push(`${id}: no bake counts in ${path.relative(ROOT, GOLDB)} (node test/sims/boot.mjs ${site} --write)`); continue; }
  for (const [k, what] of [['vox', '3D texels'], ['draws', 'draw calls']]) {
    if (b[k] > g[k] * (1 + BAKE_TOL)) bad.push(`${id}: the boot makes ${b[k]} ${what} before the show, was ${g[k]} (+${((b[k] / g[k] - 1) * 100).toFixed(1)}%, over ${BAKE_TOL * 100}%: more GPU work before the first frame)`);
    else if (b[k] < g[k] * (1 - BAKE_TOL)) better.push(`${id} ${what} ${g[k]} -> ${b[k]}`);
  }
}
for (const b of bad) console.log('::error::boot: ' + b);
if (better.length) console.log('::notice::boot: sooner or lighter (' + better.join(', ') + '): node test/sims/boot.mjs ' + site + ' --write');
if (!bad.length) console.log('boot: frames to the show ' + Object.entries(now).map(([k, v]) => k + ' ' + v).join(', ') + ' (at most the golden counts); before it, 3D texels and draws ' + Object.entries(bakes).map(([k, v]) => k + ' ' + v.vox + '/' + v.draws).join(', ') + ' (within ' + BAKE_TOL * 100 + '% of the golden)');
process.exit(bad.length ? 1 : 0);
