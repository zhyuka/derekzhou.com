// test/sims/soak.mjs: the world over time and through interruptions, on the fake page (test/fakepage.cjs, O.soak: its
// ledger of the context and its hand on the visit), in seconds and without a GPU (the SOAK lane, 2026-12-28).
//   node --expose-gc test/sims/soak.mjs SITE            both parts, side by side (each in a process of its own)
//   node --expose-gc test/sims/soak.mjs SITE turns DEV  one device's visit through the interruptions
//   node --expose-gc test/sims/soak.mjs SITE long       the long visit
// THE INTERRUPTIONS: one visit a device (the reference desktop, a phone), each interruption in turn after a minute of
// flight: the page hidden 30 s and shown; frozen in the back/forward cache 60 s (away to /work and back); its context
// lost and restored 2 s later; the phone turned and turned back; reduced motion on 10 s and off; and the phone locked
// (hidden, the context lost under it, restored, shown). After each: the world drawn again at once (a restore: within
// RESTORE_F frames, its boot run again), one loop (exactly one animation frame callback a frame once settled), and the
// same GL objects live as before it, by kind (a restore's programs too: virga's, 360), the same listeners and timers;
// after a hidden page and the back/forward cache, the first frame back the frame left (the score's sky feed, WORLD.sky:
// the flight's place, wind and sky, the same: a gap over 1 s moves nothing, 460). Throughout: no page error, no GL call while
// the context is lost, none handed an object of a lost context or one already deleted (a real context answers
// INVALID_OPERATION), none while the page is hidden or frozen (the first hidden frame aside: the browser stops the loop).
// THE LONG VISIT: a phone's ten minutes of flight: the GL objects live by kind the same at its end as at minute 2, the
// GL calls a frame no more than CALLS_GROW over minute 2's, and the JS heap, after a full collection each minute from
// minute 2 to 10, growing by at most HEAP_SLOPE MB a minute (a least-squares line through the nine).
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url), FP = require('../fakepage.cjs'), ME = fileURLToPath(import.meta.url);
const site = process.argv[2], part = process.argv[3] || 'all', devArg = process.argv[4];
if (!site || !fs.existsSync(path.join(site, 'index.html'))) { console.error('usage: node --expose-gc test/sims/soak.mjs SITE_DIR [turns DEV | long]'); process.exit(2); }
const MIN = 3600, S = 60;   // (frames: the fake page's 60 Hz)
const RESTORE_F = 12, SETTLE = 60, AFTER = 600;
/* (#744, 2026-12-28) the heap: 0.275-0.277 MB a minute with the director's N family gone (0.466-0.470 with it, three
   runs; an hour on a phone 0.048 MB a minute from minute 10); the calls 386 -> 444, the land in view */
const HEAP_SLOPE = 0.35, CALLS_GROW = 0.5;

function visit(id) { const d = FP.DEVICES.find((x) => x.id === id), w = d.wins[0]; return { dev: d, n: 0, seed: 0x9e3779b9, hour: 11.5, w: w[0], h: w[1], dpr: w[2], hz: 60, t0: 200 }; }
const heap = () => { global.gc(); global.gc(); return process.memoryUsage().heapUsed / 1048576; };
const liveOf = (R) => Object.fromEntries(Object.entries(R.gl.live).filter(([, v]) => v));

async function turns(id) {
  const page = FP.loadScripts(site, FP.scriptsOf(site)), bad = [], notes = [];
  // [name, at (s past the show), steps [s after at, act], the second the page is back]
  const T = [
    ['hidden 30 s', 60, [[0, 'hide'], [30, 'show']], 30],
    ['back/forward cache 60 s', 110, [[0, 'freeze'], [60, 'thaw']], 60],
    ['context lost 2 s', 190, [[0, 'lose'], [2, 'restore']], 2],
    ['turned and back', 212, [[0, 'turn'], [2, 'turn']], 2],
    ['reduced motion 10 s', 234, [[0, 'reducedOn'], [10, 'reducedOff']], 10],
    ['locked: hidden, lost, restored, shown', 264, [[0, 'hide'], [1, 'lose'], [11, 'restore'], [21, 'show']], 21]
  ];
  const ACT = { hide: (a) => a.hide(), show: (a) => a.show(), freeze: (a) => a.freeze(), thaw: (a) => a.thaw(), lose: (a) => a.lose(), restore: (a) => a.restore(),
    turn: (a) => a.resize(a.V.h, a.V.w), reducedOn: (a) => a.reduced(true), reducedOff: (a) => a.reduced(false) };
  const at = new Map(); for (const [n, s, steps] of T) for (const [d, a] of steps) at.set((s + d) * S, [n, a]);
  const st = T.map(([n, s, , back]) => ({ n, from: s * S, back: (s + back) * S, restore: /lost/.test(n), same: /^hidden|^back\/forward/.test(n), hiddenCalls: 0, drawnAt: -1, loops: [], before: null, after: null, leftFeed: null, backFeed: null }));
  const end = (T[T.length - 1][1] + T[T.length - 1][3]) * S + AFTER + 1;
  let lastCalls = 0, lastDraws = 0, hiddenNow = false;
  const snapOf = (api, R) => ({ live: liveOf(R), lis: api.listeners(), tim: api.timers() });
  const feedOf = (api) => { const w = api.ctx.WORLD, s = w && w.sky ? w.sky() : null; return s ? JSON.stringify(s) : null; };   // (the flight's place, wind and sky, as the score reads them: 512)
  const R = await FP.run(visit(id), page, { soak: true, frames: end, hook(api, R) {
    if (R.shownF < 0) return;
    const f = R.frames - R.shownF, L = R.gl, calls = L.calls - lastCalls, draws = L.draws - lastDraws;   // (the last frame's)
    lastCalls = L.calls; lastDraws = L.draws;
    for (const x of st) {
      if (f === x.from) { x.before = snapOf(api, R); x.leftFeed = feedOf(api); }
      if (f > x.from + 1 && f <= x.back && hiddenNow) x.hiddenCalls += calls;   // (the frames the page was hidden or frozen, the first aside)
      if (f > x.back && x.drawnAt < 0 && draws > 0 && api.canvas.classList.contains('on')) { x.drawnAt = f - 1 - x.back; x.backFeed = feedOf(api); }
      if (f > x.back + SETTLE && f <= x.back + AFTER) x.loops.push(R.rafN || 0);
      if (f === x.back + AFTER) x.after = snapOf(api, R);
    }
    const a = at.get(f); if (a) { ACT[a[1]](api); if (a[1] === 'hide' || a[1] === 'freeze') hiddenNow = true; if (a[1] === 'show' || a[1] === 'thaw') hiddenNow = false; }
  } });
  if (R.errors.length) bad.push(`page errors: ${R.errors.slice(0, 2).join(' / ')}`);
  if (R.gl.lostCalls) bad.push(`${R.gl.lostCalls} GL calls while the context was lost (its loop must stop)`);
  if (Object.keys(R.gl.stale).length) bad.push(`GL calls handed an object of a lost context: ${JSON.stringify(R.gl.stale)}`);
  if (Object.keys(R.gl.deadUse).length) bad.push(`GL calls handed an object already deleted: ${JSON.stringify(R.gl.deadUse)}`);
  for (const x of st) {
    const lim = x.restore ? RESTORE_F : 1;
    if (x.drawnAt < 0 || x.drawnAt >= lim) bad.push(`${x.n}: the world drawn ${x.drawnAt < 0 ? 'never' : x.drawnAt + ' frames'} after it came back (at most ${lim - 1})`);
    if (x.hiddenCalls) bad.push(`${x.n}: ${x.hiddenCalls} GL calls while hidden (nothing is drawn)`);
    const odd = x.loops.filter((n) => n !== 1).length;
    if (odd) bad.push(`${x.n}: ${odd} of ${x.loops.length} settled frames ran ${Math.max(...x.loops)} animation frame callbacks, not one (two loops?)`);
    if (!x.before || !x.after) { bad.push(`${x.n}: not measured (the visit ended early: ${R.frames} frames)`); continue; }
    if (x.same && (!x.leftFeed || x.backFeed !== x.leftFeed)) bad.push(`${x.n}: the first frame back is not the frame left (the score's sky feed moved over the gap: the flight went on)`);
    const want = Object.assign({}, x.before.live);
    for (const k of new Set([...Object.keys(want), ...Object.keys(x.after.live)])) if ((want[k] || 0) !== (x.after.live[k] || 0)) bad.push(`${x.n}: ${x.after.live[k] || 0} GL ${k} objects live after, ${want[k] || 0} before`);
    if (x.after.lis !== x.before.lis) bad.push(`${x.n}: ${x.after.lis} listeners after, ${x.before.lis} before`);
    if (x.after.tim !== x.before.tim) bad.push(`${x.n}: ${x.after.tim} timers after, ${x.before.tim} before`);
    notes.push(`${x.n} ${x.drawnAt}`);
  }
  return { bad, line: `${id}: drawn again (frames after each return): ${notes.join(', ')}; the first frame back after hidden and the back/forward cache the frame left; one loop, the same GL objects, listeners and timers after each; no GL call while lost or hidden` };
}

async function long() {
  const page = FP.loadScripts(site, FP.scriptsOf(site)), bad = [], hs = [];
  let live2 = null, liveE = null, c2 = [0, 0], cE = [0, 0], lastCalls = 0;
  const R = await FP.run(visit('phone'), page, { soak: true, frames: 10 * MIN + 1, hook(api, R) {
    if (R.shownF < 0) return;
    const f = R.frames - R.shownF, d = R.gl.calls - lastCalls; lastCalls = R.gl.calls;
    if (f > 1 * MIN && f <= 2 * MIN) { c2[0] += d; c2[1]++; }
    if (f > 9 * MIN && f <= 10 * MIN) { cE[0] += d; cE[1]++; }
    if (f % MIN === 0 && f >= 2 * MIN) hs.push([f / MIN, heap()]);
    if (f === 2 * MIN) live2 = liveOf(R);
    if (f === 10 * MIN) liveE = liveOf(R);
  } });
  if (R.errors.length) bad.push(`page errors: ${R.errors.slice(0, 2).join(' / ')}`);
  if (!liveE) return { bad: bad.concat(`the visit ended at frame ${R.frames}`), line: '' };
  for (const k of new Set([...Object.keys(live2), ...Object.keys(liveE)])) if (live2[k] !== liveE[k]) bad.push(`GL ${k} objects live: ${live2[k] || 0} at minute 2, ${liveE[k] || 0} at minute 10`);
  const k2 = c2[0] / c2[1], kE = cE[0] / cE[1];
  if (kE > k2 * (1 + CALLS_GROW)) bad.push(`GL calls a frame: ${kE.toFixed(0)} in minute 10, ${k2.toFixed(0)} in minute 2 (+${((kE / k2 - 1) * 100).toFixed(0)}%, over ${CALLS_GROW * 100}%)`);
  const n = hs.length, mx = hs.reduce((s, p) => s + p[0], 0) / n, my = hs.reduce((s, p) => s + p[1], 0) / n;
  const slope = hs.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / hs.reduce((s, p) => s + (p[0] - mx) ** 2, 0);
  if (!(slope <= HEAP_SLOPE)) bad.push(`the JS heap grows ${slope.toFixed(3)} MB a minute over minutes 2-10 (at most ${HEAP_SLOPE}): ${hs.map((p) => p[1].toFixed(1)).join(', ')} MB`);
  return { bad, line: `the long visit (a phone, 10 min): GL objects the same at minutes 2 and 10 (${Object.values(liveE).reduce((a, b) => a + b, 0)}), GL calls a frame ${k2.toFixed(0)} -> ${kE.toFixed(0)}, the JS heap ${slope.toFixed(3)} MB a minute (at most ${HEAP_SLOPE})` };
}

if (typeof global.gc !== 'function') { console.error('soak: run with node --expose-gc'); process.exit(2); }
if (part === 'turns' || part === 'long') {
  const r = part === 'long' ? await long() : await turns(devArg || 'desktop');
  process.stdout.write(JSON.stringify(r) + '\n'); process.exit(0);
}
// both parts, each in a process of its own (the heap is the long visit's alone), side by side
const run = (args) => new Promise((res) => { let o = ''; const p = spawn(process.execPath, ['--expose-gc', ME, site, ...args], { stdio: ['ignore', 'pipe', 'inherit'] }); p.stdout.on('data', (d) => { o += d; }); p.on('close', (c) => { try { res(JSON.parse(o.trim().split('\n').pop())); } catch (e) { res({ bad: [`${args.join(' ')}: exited ${c} (${o.slice(0, 200)})`], line: '' }); } }); });
const out = await Promise.all([run(['turns', 'desktop']), run(['turns', 'phone']), run(['long'])]);
let fail = 0;
for (const r of out) { for (const b of r.bad) { console.log('::error::soak: ' + b); fail++; } if (!r.bad.length) console.log('soak: ' + r.line); }
process.exit(fail ? 1 : 0);
