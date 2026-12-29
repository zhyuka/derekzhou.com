import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSim, frustumFor } from '../tools/birds/sim.mjs';
import { SCENES, skiesApart } from './birds-scenes.mjs';

const DT = 0.1, LOOK = 0.5, PX = 4, SPECK = 2, ROW = 30;
function visits(sky, s0, s1, secs, size) {
  let gap = 0, at = 0, enters = 0, flocks = 0, birds = 0, band = 0, bandAt = ''; const o = {}, shares = [];
  for (let seed = s0; seed <= s1; seed++) {
    const sc = SCENES.natural(seed, size); sc.opt.dt = DT; sc.opt.draw = null; sc.opt.sky = sky; sc.opt.yaw = 0; sc.opt.speed = 12;
    const sim = makeSim(sc.opt); sc.setup(sim); const seen = new Set(), every = Math.round(LOOK / DT); let last = 0;
    for (let k = 0; k * DT < secs; k++) {
      sim.step(); if (k % every) continue; const B = sim.B, C = sim.C, f = (sim.W / 2) / B.VW.tanX; let any = false, n = 0, big = 0;
      const hy = sim.H / 2 + (sim.H / 2) / B.VW.tanY * Math.tan(Math.asin(C.f[1])), rows = [];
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
function bars(sky, r, n, secs) {
  console.log(`# ${sky} ${r.size}: ${n} visits of ${secs} s: the longest empty spell ${r.gap.toFixed(1)} s (seed ${r.at}), ${r.perMin.toFixed(2)} flights a minute into view; at most ${r.flocks} flocks and ${r.birds} birds`);
  assert.ok(r.gap <= 60, `${sky}: ${r.gap.toFixed(1)} s with no bird in view (seed ${r.at}; at most 60)`);
  assert.ok(r.perMin >= 1, `${sky}: ${r.perMin.toFixed(2)} flights a minute (at least 1)`);
  assert.ok(r.flocks <= 64 && r.birds <= 256, `${sky}: ${r.flocks} flocks, ${r.birds} birds at once (at most 64 and 256)`);
}
const DUST = 12, SHARE = 0.25;
function dust(sky, r) {
  console.log(`# ${sky} ${r.size}: at most ${r.band} specks in a ${ROW} px band above the horizon (${r.bandAt}); the median share at ${PX} px or more ${(100 * r.share).toFixed(0)} %`);
  assert.ok(r.band <= DUST, `${sky} ${r.size}: ${r.band} birds under ${SPECK} px in one ${ROW} px band above the horizon (${r.bandAt}; at most ${DUST})`);
  assert.ok(r.share >= SHARE, `${sky} ${r.size}: the median share at ${PX} px or more ${(100 * r.share).toFixed(0)} % (at least ${100 * SHARE} %)`);
}
const N = +(process.env.BIRDS_VISITS || 1000), OPEN = 60, H = Math.ceil(N / 2);
const SAMPLE = 8, MOONLIT = new Map();
function asMoonlit(sky) {
  const run = (id, seed, size) => {
    const sc = SCENES.natural(seed, size); sc.opt.dt = DT; sc.opt.draw = null; sc.opt.sky = id; sc.opt.yaw = 0; sc.opt.speed = 12;
    const sim = makeSim(sc.opt); sc.setup(sim); const out = [], every = Math.round(LOOK / DT);
    for (let k = 0; k * DT < OPEN; k++) { sim.step(); if (k % every === 0) out.push(sim.B.skyCls(), ...sim.B.BIRDS.map((b) => [b.kind, b.st, b.sz, b.psi, ...b.p].join())); }
    return out;
  };
  let n = 0;
  for (const size of ['960x600', '390x844']) for (let seed = 1; seed <= SAMPLE; seed++) { const a = run(sky, seed, size), at = size + ' ' + seed, b = MOONLIT.get(at) || run('moonlit', seed, size); MOONLIT.set(at, b); if (a.length !== b.length || a.some((x, i) => x !== b[i])) return false; n += a.length; }
  console.log(`# ${sky}: the moonlit night's birds, bird for bird, in ${2 * SAMPLE} visits of ${OPEN} s (${n} places): moonlit's visits are its own`);
  return n > 0;
}
function opening(sky) { for (const size of ['960x600', '390x844']) bars(sky, visits(sky, 1, H, OPEN, size), H, OPEN); }
test('every sky has birds from the first minute: fair weather, 1,000 visits', () => opening('fair'));
test('every sky has birds from the first minute: afterglow, 1,000 visits', () => opening('afterglow'));
test('every sky has birds from the first minute: blue hour, 1,000 visits', () => opening('bluehour'));
test('every sky has birds from the first minute: first light, 1,000 visits', () => opening('firstlight'));
test('every sky has birds from the first minute: moonlit, 1,000 visits', () => opening('moonlit'));
test('every sky has birds from the first minute: aurora, 1,000 visits', () => { for (const sky of ['aurora', 'milkyway']) if (!asMoonlit(sky)) opening(sky); });
const SKIES = ['fair', 'afterglow', 'bluehour', 'firstlight', 'moonlit', 'aurora'];
test('a long stay keeps birds on every sky, laptop: 6 visits of 15 minutes each, six skies', () => { for (const sky of skiesApart(SKIES)) { const r = visits(sky, 1, 6, 900, '960x600'); bars(sky, r, 6, 900); dust(sky, r); } });
test('a long stay keeps birds on every sky, phone: 6 visits of 15 minutes each, six skies', () => { for (const sky of skiesApart(SKIES)) { const r = visits(sky, 1, 6, 900, '390x844'); bars(sky, r, 6, 900); dust(sky, r); } });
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
