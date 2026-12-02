// birds-population.mjs: the sky's population about a moving eye (PR C, the hub, 2026-12-02: ink birds on every sky, no
// empty spell over 60 s), measured in the headless sim (tools/birds/sim.mjs): the natural scene at 960x600, the eye flying
// straight at the page's 12 m/s, a bird counted in view when it is in the air, inside the window and 2 px across or more.
//   node --test test/birds-population.mjs        CI (tools/checks/35-birds.sh: a process a test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSim } from '../tools/birds/sim.mjs';
import { SCENES } from './birds-scenes.mjs';

const DT = 0.1, LOOK = 0.5;   // s: the sim's step (the probe's own; the page's loop steps finer) and how often the view is read
/* visits (seeds s0..s1) of secs each on one sky: the longest spell with no bird in view (from the visit's first frame to
   its last), flights coming into view a minute, and the most flocks and birds the world held at once */
function visits(sky, s0, s1, secs) {
  let gap = 0, at = 0, enters = 0, flocks = 0, birds = 0; const o = {};
  for (let seed = s0; seed <= s1; seed++) {
    const sc = SCENES.natural(seed, '960x600'); sc.opt.dt = DT; sc.opt.draw = null; sc.opt.sky = sky; sc.opt.yaw = 0; sc.opt.speed = 12;
    const sim = makeSim(sc.opt); sc.setup(sim); const seen = new Set(), every = Math.round(LOOK / DT); let last = 0;
    for (let k = 0; k * DT < secs; k++) {
      sim.step(); if (k % every) continue; const B = sim.B, C = sim.C, f = (sim.W / 2) / B.VW.tanX; let any = false;
      for (const F of B.FLOCKS) for (const b of F.m) {
        if (b.st !== 'fly') continue; const q = B.projReal(b.p[0], b.p[1], b.p[2], C, o);
        if (q.z > 0.5 && q.x > 0 && q.x < sim.W && q.y > 0 && q.y < sim.H && b.sz / B.MODEL_K * f / q.z >= 2) { any = true; if (!seen.has(F)) { seen.add(F); enters++; } }
      }
      if (any) last = sim.t; else if (sim.t - last > gap) { gap = sim.t - last; at = seed; }
      flocks = Math.max(flocks, B.FLOCKS.length); birds = Math.max(birds, B.BIRDS.length);
    }
  }
  return { gap, at, perMin: enters / ((s1 - s0 + 1) * secs / 60), flocks, birds };
}
/* the bars: no spell over 60 s with no bird in view, a flight or more a minute, and the world's counts bounded (main's own
   world, left to a long stay, holds 45 flocks and 151 birds; with the crossings 35-54 and up to 211, most of the rest
   crossings done and on their way out: the frame's cost is birds.mjs's cost test) */
function bars(sky, r, n, secs) {
  console.log(`# ${sky}: ${n} visits of ${secs} s: the longest empty spell ${r.gap.toFixed(1)} s (seed ${r.at}), ${r.perMin.toFixed(2)} flights a minute into view; at most ${r.flocks} flocks and ${r.birds} birds`);
  assert.ok(r.gap <= 60, `${sky}: ${r.gap.toFixed(1)} s with no bird in view (seed ${r.at}; at most 60)`);
  assert.ok(r.perMin >= 1, `${sky}: ${r.perMin.toFixed(2)} flights a minute (at least 1)`);
  assert.ok(r.flocks <= 64 && r.birds <= 256, `${sky}: ${r.flocks} flocks, ${r.birds} birds at once (at most 64 and 256)`);
}
/* a visit's opening: 1,000 visits a sky, the first minute of each (the crossings placed before its first frame) */
const N = +(process.env.BIRDS_VISITS || 1000), OPEN = 60;
test('every sky has birds from the first minute: fair weather, 1,000 visits', () => bars('fair', visits('fair', 1, N, OPEN), N, OPEN));
test('every sky has birds from the first minute: afterglow, 1,000 visits', () => bars('afterglow', visits('afterglow', 1, N, OPEN), N, OPEN));
test('every sky has birds from the first minute: blue hour, 1,000 visits', () => bars('bluehour', visits('bluehour', 1, N, OPEN), N, OPEN));
test('every sky has birds from the first minute: first light, 1,000 visits', () => bars('firstlight', visits('firstlight', 1, N, OPEN), N, OPEN));
test('every sky has birds from the first minute: moonlit, 1,000 visits', () => bars('moonlit', visits('moonlit', 1, N, OPEN), N, OPEN));
test('every sky has birds from the first minute: aurora, 1,000 visits', () => bars('aurora', visits('aurora', 1, N, OPEN), N, OPEN));
/* a long stay: the crossings sent from beyond sight once the opening's are flown (the schedule's horizon is 420 s) */
test('a long stay keeps birds on every sky: 6 visits of 15 minutes each, six skies', () => {
  for (const sky of ['fair', 'afterglow', 'bluehour', 'firstlight', 'moonlit', 'aurora']) bars(sky, visits(sky, 1, 6, 900), 6, 900);
});
