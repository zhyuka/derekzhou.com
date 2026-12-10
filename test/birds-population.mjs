// birds-population.mjs: the sky's population about a moving eye (PR C, the hub, 2026-12-02: ink birds on every sky, no
// empty spell over 60 s), measured in the headless sim (tools/birds/sim.mjs, the page's own frustum): the natural scene on a
// laptop (960x600) and a phone (390x844), the eye flying straight at the page's 12 m/s, a bird counted in view when it is in
// the air, inside the window and PX 4 CSS px across or more (a readable size: B2, the hub's (b), 2026-12-02; PR C counted 2).
//   node --test test/birds-population.mjs        CI (tools/checks/35-birds.sh: a process a test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSim, frustumFor } from '../tools/birds/sim.mjs';
import { SCENES } from './birds-scenes.mjs';

const DT = 0.1, LOOK = 0.5, PX = 4, SPECK = 2, ROW = 30;   // s: the sim's step (the probe's own; the page's loop steps finer) and how often the view is read
/* visits (seeds s0..s1) of secs each on one sky: the longest spell with no bird in view (from the visit's first frame to
   its last), flights coming into view a minute, and the most flocks and birds the world held at once */
function visits(sky, s0, s1, secs, size) {
  let gap = 0, at = 0, enters = 0, flocks = 0, birds = 0, band = 0, bandAt = ''; const o = {}, shares = [];
  for (let seed = s0; seed <= s1; seed++) {
    const sc = SCENES.natural(seed, size); sc.opt.dt = DT; sc.opt.draw = null; sc.opt.sky = sky; sc.opt.yaw = 0; sc.opt.speed = 12;
    const sim = makeSim(sc.opt); sc.setup(sim); const seen = new Set(), every = Math.round(LOOK / DT); let last = 0;
    for (let k = 0; k * DT < secs; k++) {
      sim.step(); if (k % every) continue; const B = sim.B, C = sim.C, f = (sim.W / 2) / B.VW.tanX; let any = false, n = 0, big = 0;
      const hy = sim.H / 2 + (sim.H / 2) / B.VW.tanY * Math.tan(Math.asin(C.f[1])), rows = [];   // (the horizon's height on the window, and the specks above it)
      for (const F of B.FLOCKS) for (const b of F.m) {
        if (b.st !== 'fly') continue; const q = B.projReal(b.p[0], b.p[1], b.p[2], C, o);
        if (!(q.z > 0.5 && q.x > 0 && q.x < sim.W && q.y > 0 && q.y < sim.H)) continue; const px = b.sz / B.MODEL_K * f / q.z; n++;
        if (px >= PX) { big++; any = true; if (!seen.has(F)) { seen.add(F); enters++; } }
        if (px < SPECK && q.y < hy) rows.push(q.y);
      }
      if (any) last = sim.t; else if (sim.t - last > gap) { gap = sim.t - last; at = seed; }
      if (n) shares.push(big / n);
      rows.sort((a, c) => a - c); for (let i = 0, j = 0; i < rows.length; i++) { while (rows[i] - rows[j] > ROW) j++; if (i - j + 1 > band) { band = i - j + 1; bandAt = `seed ${seed} t ${sim.t.toFixed(0)} s`; } }
      flocks = Math.max(flocks, B.FLOCKS.length); birds = Math.max(birds, B.BIRDS.length);
    }
  }
  shares.sort((a, c) => a - c);
  return { gap, at, perMin: enters / ((s1 - s0 + 1) * secs / 60), flocks, birds, size, band, bandAt, share: shares.length ? shares[shares.length >> 1] : 0 };
}
/* the bars: no spell over 60 s with no bird in view, a flight or more a minute, and the world's counts bounded (main's own
   world, left to a long stay, holds 45 flocks and 151 birds; with the crossings, sent at a readable distance 30-45 s apart
   (B2), up to 54 and 248 on a long stay: a done crossing leaves across the eye's way and sleeps once no window could draw it, the
   test below; the frame's cost is birds.mjs's cost test) */
function bars(sky, r, n, secs) {
  console.log(`# ${sky} ${r.size}: ${n} visits of ${secs} s: the longest empty spell ${r.gap.toFixed(1)} s (seed ${r.at}), ${r.perMin.toFixed(2)} flights a minute into view; at most ${r.flocks} flocks and ${r.birds} birds`);
  assert.ok(r.gap <= 60, `${sky}: ${r.gap.toFixed(1)} s with no bird in view (seed ${r.at}; at most 60)`);
  assert.ok(r.perMin >= 1, `${sky}: ${r.perMin.toFixed(2)} flights a minute (at least 1)`);
  assert.ok(r.flocks <= 64 && r.birds <= 256, `${sky}: ${r.flocks} flocks, ${r.birds} birds at once (at most 64 and 256)`);
}
/* (the hub's by-eye review, 2026-12-02, 1: dust on the horizon, a row of specks) over the long stays: at most DUST birds
   under SPECK CSS px in view at once in any ROW px band above the horizon, and the median share (over the looks) of the
   birds in view at PX or more at least SHARE. A far speck may still be; a row of them may not. Main's own sky held 52-140
   in a band and 0-4 % at 4 px: its far flocks seeded anywhere to 2,600 m, its crossings coming in from the distance */
const DUST = 12, SHARE = 0.25;
function dust(sky, r) {
  console.log(`# ${sky} ${r.size}: at most ${r.band} specks in a ${ROW} px band above the horizon (${r.bandAt}); the median share at ${PX} px or more ${(100 * r.share).toFixed(0)} %`);
  assert.ok(r.band <= DUST, `${sky} ${r.size}: ${r.band} birds under ${SPECK} px in one ${ROW} px band above the horizon (${r.bandAt}; at most ${DUST})`);
  assert.ok(r.share >= SHARE, `${sky} ${r.size}: the median share at ${PX} px or more ${(100 * r.share).toFixed(0)} % (at least ${100 * SHARE} %)`);
}
/* a visit's opening: 1,000 visits a sky, the first minute of each, half on a laptop and half on a phone (the crossings
   placed before its first frame) */
const N = +(process.env.BIRDS_VISITS || 1000), OPEN = 60, H = Math.ceil(N / 2);
function opening(sky) { for (const size of ['960x600', '390x844']) bars(sky, visits(sky, 1, H, OPEN, size), H, OPEN); }
test('every sky has birds from the first minute: fair weather, 1,000 visits', () => opening('fair'));
test('every sky has birds from the first minute: afterglow, 1,000 visits', () => opening('afterglow'));
test('every sky has birds from the first minute: blue hour, 1,000 visits', () => opening('bluehour'));
test('every sky has birds from the first minute: first light, 1,000 visits', () => opening('firstlight'));
test('every sky has birds from the first minute: moonlit, 1,000 visits', () => opening('moonlit'));
test('every sky has birds from the first minute: aurora, 1,000 visits', () => opening('aurora'));
/* a long stay: the crossings sent from beyond sight once the opening's are flown (the schedule's horizon is 420 s) */
const SKIES = ['fair', 'afterglow', 'bluehour', 'firstlight', 'moonlit', 'aurora'];
test('a long stay keeps birds on every sky, laptop: 6 visits of 15 minutes each, six skies', () => { for (const sky of SKIES) { const r = visits(sky, 1, 6, 900, '960x600'); bars(sky, r, 6, 900); dust(sky, r); } });
test('a long stay keeps birds on every sky, phone: 6 visits of 15 minutes each, six skies', () => { for (const sky of SKIES) { const r = visits(sky, 1, 6, 900, '390x844'); bars(sky, r, 6, 900); dust(sky, r); } });
/* (the hub's ruling of 2026-12-02) a done crossing is put to sleep behind the view, never where it could be drawn: at the
   moment each sleeps, every bird of it projected through the largest window's frustum (2560x1440, the page's own) at the
   view's yaw and after a drag's turn of a second (70 deg) either way, a span's margin about the frame. The eye turns, 3 deg/s
   one way or the other by seed, as the natural scenes' own eye does (the hub, 2026-12-09: since the crossings fly square
   across, dd39bc0, a straight eye leaves one far behind before it is beyond sight, so the sleep's bound off the view never
   bound, and its plant (CROSS_VIEW alone) went uncaught; turning, the eye brings a far crossing round to its side: with the
   plant, 461 birds a window could draw; without it, none of 295) */
test('a crossing is put to sleep only where no window draws it, nor after a drag of a second', () => {
  const FR = frustumFor(2560 / 1440), DRAG = 70 * Math.PI / 180; let n = 0, bad = 0, at = '';
  for (const sky of ['fair', 'moonlit']) for (const size of ['960x600', '390x844']) for (let seed = 1; seed <= 8; seed++) {
    const sc = SCENES.natural(seed, size); sc.opt.dt = DT; sc.opt.draw = null; sc.opt.sky = sky; sc.opt.yaw = seed % 2 ? 3 : -3; sc.opt.speed = 12;
    const sim = makeSim(sc.opt); sc.setup(sim); const slept = new Set();
    for (let k = 0; k * DT < 900; k++) {
      sim.step(); const B = sim.B, C = sim.C;
      for (const F of B.SLEEP) {
        if (!F.crossA || slept.has(F)) continue; slept.add(F); n++;
        for (const b of F.m) for (const a of [0, DRAG, -DRAG]) {
          const ca = Math.cos(a), sa = Math.sin(a), rot = (v) => [v[0] * ca + v[2] * sa, v[1], -v[0] * sa + v[2] * ca], f = rot(C.f), r = rot(C.r), u = rot(C.u);
          const dx = b.p[0] - C.pos[0], dy = b.p[1] - C.pos[1], dz = b.p[2] - C.pos[2], z = dx * f[0] + dy * f[1] + dz * f[2];
          if (z <= 0) continue; const m = 2 * b.sz / z, x = (dx * r[0] + dy * r[1] + dz * r[2]) / z, y = (dx * u[0] + dy * u[1] + dz * u[2]) / z;
          if (Math.abs(x) < FR.tanX + m && Math.abs(y) < FR.tanY + m) { bad++; at = `${sky} ${size} seed ${seed} t ${sim.t.toFixed(1)} turn ${Math.round(a * 180 / Math.PI)}`; }
        }
      }
    }
  }
  console.log(`# crossings put to sleep: ${n}; birds a window could draw then (now or after a 1 s drag): ${bad}${bad ? ' (' + at + ')' : ''}`);
  assert.ok(n >= 20, `only ${n} crossings put to sleep`);
  assert.equal(bad, 0, `a crossing put to sleep where a window could draw it (${at})`);
});

/* (the hub, 2026-12-10 03:53Z) the cost bound, BIRDS_MAX 256, true by construction: the sky's own flocks are trimmed to the
   room left, none made with none left. No natural scene reaches it now (with the trim taken out, first light's seed 2,
   258 birds when the bound came in, holds 256 at most after #614 and #617; first light seeds 1-34, fair, afterglow seeds
   1-6, blue hour and moonlit seeds 1-14, 15 minutes each: 120-256), so a crowd is forced: on a long stay's opening, the
   sky's flocks of nine made ahead of the eye until one is refused. The world reaches 256 and never passes it, then or
   over the next 30 s */
test('the world never holds more than 256 birds: the sky\'s flocks forced past it are trimmed, then refused (laptop)', () => {
  const sc = SCENES.natural(2, '960x600'); sc.opt.dt = DT; sc.opt.draw = null; sc.opt.sky = 'firstlight'; sc.opt.yaw = 0; sc.opt.speed = 12;
  const sim = makeSim(sc.opt); sc.setup(sim); sim.run(1);
  const B = sim.B; let made = 0, refused = 0, most = B.BIRDS.length;
  for (let i = 0; i < 60 && !refused; i++) {
    const p = sim.ahead(400 + 20 * i, 0.3 * ((i % 5) - 2), 40), F = B.newFlock(p[0], p[1], p[2], 0, B.skyCls(), ['loose', 'gull', 9]);
    if (F) made++; else refused++;
    most = Math.max(most, B.BIRDS.length);
  }
  for (let k = 0; k * DT < 30; k++) { sim.step(); most = Math.max(most, B.BIRDS.length); }
  console.log(`# forced: ${made} flocks made, ${refused ? 'then one refused' : 'none refused'}; the most birds at once ${most}`);
  assert.ok(refused, `no flock refused after ${made} of nine (the world at ${B.BIRDS.length})`);
  assert.equal(most, 256, `the most birds at once ${most}, not the bound's 256`);
});
