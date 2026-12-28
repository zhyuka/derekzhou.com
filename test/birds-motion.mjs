import { test } from 'node:test';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { makeSim, SIZES } from '../tools/birds/sim.mjs';
import { SCENES, CI_SIZES, SIDE_SIZES } from './birds-scenes.mjs';

const NV = 46, SEEDS = +(process.env.BIRDS_N || 4), RATE = { gull: 1.95, crow: 2.45, swallow: 4.8, finch: 3 };
function run(cs, seed, hz, secs, each, size, all, sched) {
  const sc = SCENES[cs](seed, size || '960x600'); sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null };
  const sim = makeSim(sc.opt); const tags = sc.setup(sim) || [];
  const tr = new Map(), lp = new Map(), nl = new Map(), nn = new Map();
  let tm = 0;
  for (let k = 0; k < Math.round(secs * hz); k++) {
    const fd = sched ? sched(k) : 1 / hz; tm += fd;
    const n = sim.frame(fd); if (!sim.B) continue; const DF = sim.B.DF();
    for (const b of all ? sim.B.BIRDS : tags) {
      if (b.st === 'perch') lp.set(b, k);
      if (b.st === 'land' && b.P && nl.get(b) !== b.P) { nl.set(b, b.P); nn.set(b, (nn.get(b) || 0) + 1); }
      const s = b.s; if (!s || s.seenF !== DF || sim.t < 0.2) continue;
      let a = tr.get(b); if (!a) tr.set(b, a = []);
      a.push({ k, n, span: s.spanPx, hb: [s.HB[0], s.HB[1]], D: Float64Array.from(s.D46), kind: b.kind, st: b.st, lv: lp.has(b) ? k - lp.get(b) : 1e9, nth: nn.get(b) || 0, tm, li: b.P ? b.P.li : -1 });
    }
    if (each) each(sim, tags);
  }
  return tr;
}
const sh = (f, i) => [f.D[2 * i] - f.hb[0], f.D[2 * i + 1] - f.hb[1]];
function d2(a, b, c) { let m = 0; for (let i = 0; i < NV; i++) { const p = sh(a, i), q = sh(b, i), r = sh(c, i); m = Math.max(m, Math.hypot(p[0] - 2 * q[0] + r[0], p[1] - 2 * q[1] + r[1])); } return m; }
const EXTRA = { cursor: [12] };
function seedsOf(cs) { const n = Math.max(SEEDS, 6), out = []; for (let s = 1; s <= n; s++) out.push(s); for (const s of EXTRA[cs] || []) if (s > n) out.push(s); return out; }
function jumps(hz, scenes, states) {
  const k60 = (60 / hz) ** 2; let worst = { f: 0 }, worstB = { b: 0 };
  for (const cs of scenes) for (const size of CI_SIZES) for (const seed of seedsOf(cs)) for (const F of run(cs, seed, hz, 24, null, size).values())
    for (let n = 1; n < F.length - 1; n++) {
      const a = F[n - 1], b = F[n], c = F[n + 1]; if (a.k < 10 || b.k !== a.k + 1 || c.k !== b.k + 1 || b.span < 6 || (states && !states.includes(b.st) && !(b.st === 'fly' && states.includes('takeoff') && b.lv <= 2 * hz))) continue;
      const lim = 0.25 * k60 * Math.max(1, ((RATE[b.kind] || 2) / 1.95) ** 2) * 1.2, f = d2(a, b, c) / b.span / lim;
      const bb = Math.hypot(a.hb[0] - 2 * b.hb[0] + c.hb[0], a.hb[1] - 2 * b.hb[1] + c.hb[1]) / b.span / (0.1 * Math.max(k60, 0.3));
      if (f > worst.f) worst = { f, at: `${cs} ${size} ${seed} frame ${b.k} ${b.st}` };
      if (bb > worstB.b) worstB = { b: bb, at: `${cs} ${size} ${seed} frame ${b.k} ${b.st}` };
    }
  return { worst, worstB };
}

test('60 Hz: no landing or perched bird\'s drawn form or body jumps', () => {
  const { worst, worstB } = jumps(60, ['perch', 'drop', 'click', 'cursor'], ['appr', 'land', 'perch', 'takeoff']);
  console.log(`# 60 Hz: worst form step ${worst.f.toFixed(2)} of its bound (${worst.at}), body ${worstB.b.toFixed(2)} (${worstB.at})`);
  assert.ok(worst.f <= 1, `form jump ${worst.f.toFixed(2)}x its bound at ${worst.at}`);
  assert.ok(worstB.b <= 1, `body jump ${worstB.b.toFixed(2)}x its bound at ${worstB.at}`);
});

test('a landing\'s rest is fixed once in the step, and the drawn bird is never upside down', () => {
  let changed = 0, upside = 0, lands = 0;
  for (const cs of ['perch', 'drop', 'click']) for (let seed = 1; seed <= SEEDS; seed++) {
    const was = new Map();
    run(cs, seed, 60, 24, (sim, tags) => {
      for (const b of tags) {
        if (b.st !== 'land' || !b.P) { was.delete(b); continue; }
        const w = was.get(b); if (w === undefined) { lands++; was.set(b, b.P.rest); } else if (b.P.rest !== w) { changed++; was.set(b, b.P.rest); }
        if (b.s && b.s.seenF === sim.B.DF() && b.s.B[7] < 0) upside++;
      }
    });
  }
  console.log(`# landings: ${lands}; the rest changed in flight ${changed} times; drawn upside down ${upside} frames`);
  assert.ok(lands > 0, 'no landing');
  assert.equal(changed, 0, `the landing's rest changed ${changed} times during the landing (the draw fed it back)`);
  assert.equal(upside, 0, `a landing bird drawn upside down on ${upside} frames`);
});

function d1(a, b) { let m = 0; for (let i = 0; i < NV; i++) { const p = sh(a, i), q = sh(b, i); m = Math.max(m, Math.hypot(p[0] - q[0], p[1] - q[1])); } return m; }
test('144 Hz: the wings and attitude move on every frame, not only on those with a step', () => {
  const S = {};
  for (const cs of ['perch', 'cursor']) for (let seed = 1; seed <= SEEDS; seed++) for (const F of run(cs, seed, 144, 20).values())
    for (let n = 1; n < F.length; n++) {
      const a = F[n - 1], b = F[n]; if (b.k !== a.k + 1 || a.st !== b.st || b.span < 6) continue;
      const d = d1(a, b) / b.span, o = S[b.st] || (S[b.st] = { s0: 0, n0: 0, s1: 0, n1: 0 });
      if (b.n) { o.s1 += d; o.n1++; } else { o.s0 += d; o.n0++; }
    }
  const bad = [];
  for (const st of ['fly', 'appr', 'land', 'perch']) {
    const o = S[st]; if (!o || o.n0 < 20 || o.n1 < 20) continue;
    const r = (o.s0 / o.n0) / (o.s1 / o.n1); console.log(`# 144 Hz ${st}: form change without a step ${r.toFixed(2)} of that with one (${o.n0 + o.n1} frames)`);
    if (!(r > 0.6 && r < 1.6)) bad.push(`${st} ${r.toFixed(2)}`);
  }
  assert.ok(Object.keys(S).length > 0, 'no frames');
  assert.equal(bad.length, 0, `form change without a step out of 0.6-1.6 of that with one: ${bad.join(', ')}`);
});

test('a leap off a perch goes up', () => {
  let n = 0, down = 0, worst = 1e9;
  for (let seed = 1; seed <= SEEDS; seed++) {
    const sc = SCENES.perch(seed, '960x600'); sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null };
    const sim = makeSim(sc.opt); sc.setup(sim); const was = new Map();
    for (let k = 0; k < 95 * 60; k++) {
      const pc = sim.C.pos.slice(); sim.frame(1 / 60);
      for (const b of sim.B.BIRDS) {
        const w = was.get(b);
        if (w === 'L' && b.st === 'fly') { n++; const vy = b.v[1] - (sim.C.pos[1] - pc[1]) * 60; worst = Math.min(worst, vy); if (vy < 0) down++; }
        was.set(b, b.st === 'perch' && b.P && b.P.leaving ? 'L' : b.st);
      }
    }
  }
  console.log(`# leaps: ${n}, ${down} down; the lowest climb ${worst.toFixed(2)} m/s`);
  assert.ok(n > 0 && down === 0, `${down} of ${n} leaps went down`);
});

test('144 Hz: a take-off never steps back on the window', () => {
  let worst = 0, at = '', n = 0;
  for (let seed = 1; seed <= SEEDS; seed++) {
    const sc = SCENES.perch(seed, '960x600'); sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null };
    const sim = makeSim(sc.opt); const [b] = sc.setup(sim); let perchT = -1, left = -1, prev = null;
    for (let k = 0; k < 40 * 144; k++) {
      sim.frame(1 / 144); const s = b.s, DF = sim.B.DF();
      if (b.st === 'perch' && perchT < 0) perchT = sim.t;
      if (perchT >= 0 && left < 0 && sim.t - perchT > 2) { sim.B.leave(b, 'own'); left = k; }
      if (left < 0 || !s || s.seenF !== DF) { prev = null; continue; }
      const cur = [s.HB[0], s.HB[1]];
      if (b.st === 'fly' && prev && prev.st !== 'fly') n++;
      if (prev && prev.st === 'fly' && b.st === 'fly' && prev.v) {
        const dx = cur[0] - prev.x, dy = cur[1] - prev.y, dot = dx * prev.v[0] + dy * prev.v[1], pl = Math.hypot(...prev.v);
        if (pl > 0.05 && -dot / pl > worst) { worst = -dot / pl; at = `seed ${seed} frame ${k}`; }
      }
      prev = { x: cur[0], y: cur[1], st: b.st, v: prev ? [cur[0] - prev.x, cur[1] - prev.y] : null };
      if (k - left > 1.5 * 144) break;
    }
  }
  console.log(`# take-offs: ${n}; the worst step back on the window ${worst.toFixed(2)} px (${at})`);
  assert.ok(n > 0, 'no take-off');
  assert.ok(worst <= 0.3, `a take-off stepped back ${worst.toFixed(2)} px at ${at}`);
});

test('no bird drawn in the window is stepped as unseen', () => {
  let bad = 0, frames = 0, at = '';
  for (const cs of ['drop', 'natural']) for (let seed = 1; seed <= SEEDS * 3; seed++) {
    const sc = SCENES[cs](seed, '960x600'); sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null };
    const sim = makeSim(sc.opt); sc.setup(sim);
    for (let k = 0; k < 30 * 60; k++) {
      sim.frame(1 / 60); const DF = sim.B.DF();
      for (const b of sim.B.BIRDS) {
        const s = b.s; if (!s || s.seenF !== DF) continue; frames++;
        if (b.F && b.F.off && s.HB[0] > 0 && s.HB[0] < 960 && s.HB[1] > 0 && s.HB[1] < 600) { bad++; at = `${cs} ${seed} frame ${k}, ${s.spanPx.toFixed(0)} px`; }
      }
    }
  }
  console.log(`# drawn bird-frames ${frames}; in the window while stepped as unseen ${bad} (${at})`);
  assert.equal(bad, 0, `${bad} drawn bird-frames in the window while stepped as unseen (last ${at})`);
});

function highHz(hz) {
  const { worst, worstB } = jumps(hz, ['perch', 'drop', 'click', 'cursor'], ['appr', 'land', 'perch', 'takeoff']);
  console.log(`# ${hz} Hz: worst form step ${worst.f.toFixed(2)} of its bound (${worst.at}), body ${worstB.b.toFixed(2)} (${worstB.at})`);
  assert.ok(worst.f <= 1, `form jump ${worst.f.toFixed(2)}x its bound at ${worst.at}`);
  assert.ok(worstB.b <= 1, `body jump ${worstB.b.toFixed(2)}x its bound at ${worstB.at}`);
}
test('144 Hz: no landing or perched bird\'s drawn form or body jumps', () => highHz(144));
test('165 Hz: no landing or perched bird\'s drawn form or body jumps', () => highHz(165));
test('240 Hz: no landing or perched bird\'s drawn form or body jumps', () => highHz(240));
function galeJumps(hz) {
  const { worst, worstB } = jumps(hz, ['gale', 'galeCursor'], ['appr', 'land', 'perch', 'takeoff']);
  console.log(`# ${hz} Hz gale: worst form step ${worst.f.toFixed(2)} of its bound (${worst.at}), body ${worstB.b.toFixed(2)} (${worstB.at})`);
  assert.ok(worst.f <= 1, `form jump ${worst.f.toFixed(2)}x its bound at ${worst.at}`);
  assert.ok(worstB.b <= 1, `body jump ${worstB.b.toFixed(2)}x its bound at ${worstB.at}`);
}
test('60 Hz: no landing in a gale flips its attitude (drawn form and body within their bounds)', () => galeJumps(60));
function galeVelocity() {
  let w = { v: 0 };
  for (const cs of ['gale', 'galeCursor']) for (const size of CI_SIZES) for (const seed of seedsOf(cs)) {
    const sc = SCENES[cs](seed, size); sc.opt.dt = 1 / 60; sc.opt.draw = null; const sim = makeSim(sc.opt), tags = sc.setup(sim) || [], prev = new Map();
    for (let k = 0; k < 24 * 60; k++) {
      sim.step();
      for (const b of tags) {
        const q = prev.get(b);
        if (q && b.P && q.P && (b.st === 'appr' || b.st === 'land' || b.st === 'fly')) { const v = Math.hypot(b.v[0] - q.v[0], b.v[1] - q.v[1], b.v[2] - q.v[2]); if (v > w.v) w = { v, at: `${cs} ${size} ${seed} at ${sim.t.toFixed(2)} s, ${b.st}` }; }
        prev.set(b, { v: b.v.slice(), P: !!b.P });
      }
    }
  }
  console.log(`# gale: a bird with a perch steps its velocity at most ${w.v.toFixed(2)} m/s in a 1/60 s step (${w.at})`);
  assert.ok(w.v <= 1.5, `a bird with a perch stepped its velocity ${w.v.toFixed(2)} m/s in a 1/60 s step (${w.at}; 1.5 at most)`);
}
test('144 Hz: no landing in a gale flips its attitude (drawn form and body within their bounds)', () => { galeJumps(144); galeVelocity(); });
test('a landing drifting back through a tail wind is drawn facing its heading, not its drift', () => {
  const PFLARE = 0.6; let n = 0, back = 0, worst = 0, at = '';
  for (const cs of ['gale', 'galeCursor']) for (const size of CI_SIZES) for (const seed of seedsOf(cs)) {
    run(cs, seed, 60, 30, (sim, tags) => {
      const B = sim.B; if (!B) return;
      for (const b of tags) {
        const s = b.s, P = b.P; if (!s || s.seenF !== B.DF() || !(b.st === 'appr' || b.st === 'land')) continue;
        const T = P && P.T, tf = Math.min(PFLARE, T || 0), fu = b.st === 'land' && T > 0 ? Math.min(1, Math.max(0, (Math.max(0, B.TD() - P.tl) - (T - tf)) / tf)) : 0;
        if (fu > 0.25) continue;
        const fl = Math.hypot(s.B[0], s.B[2]); if (fl < 0.3) continue; n++;
        const a = Math.acos(Math.max(-1, Math.min(1, (s.B[0] * Math.sin(b.psi) + s.B[2] * Math.cos(b.psi)) / fl))) * 180 / Math.PI;
        if (a > 90) back++;
        if (a > worst) { worst = a; at = `${cs} ${size} ${seed} t ${sim.t.toFixed(2)} ${b.st}`; }
      }
    }, size);
  }
  console.log(`# gale landings before the flare's turn: ${n} drawn frames, ${back} more than 90 deg off the heading; the worst ${worst.toFixed(0)} deg (${at})`);
  assert.ok(n > 1000, `only ${n} frames`);
  assert.equal(back, 0, `${back} frames drawn facing back along the drift (worst ${worst.toFixed(0)} deg, ${at})`);
});

function toWalkable(sim, b) {
  const B = sim.B, G = B.PW.nameG || []; if (!b || !G.some((g) => g.length > 1)) return;
  const P0 = b.P, i = B.PERCHED.indexOf(b); if (i >= 0) B.PERCHED.splice(i, 1); if (B.PW.appr === b) B.PW.appr = null; b.P = null;
  for (let k = 0; k < 4000; k++) { const P = sim.B.pickLedge(b, b.r, 'name'); if (P && G.some((g) => g.length > 1 && g.includes(P.li))) { sim.B.startApproach(b, P, 0); return; } }
  if (P0) sim.B.startApproach(b, P0, 0);
}
test('144 Hz: a bird walking from one ledge onto the next along the name does not snap', () => {
  const hz = 144, k60 = (60 / hz) ** 2; let walks = 0, cross = 0, worst = 0, at = '';
  for (const size of CI_SIZES) for (let seed = 1; seed <= 12; seed++) {
    const sc = SCENES.life(seed, size); sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null };
    const sim = makeSim(sc.opt); const tags = sc.setup(sim) || [], H = new Map(); let dir = 1; toWalkable(sim, tags[0]);
    for (let k = 0; k < 60 * hz; k++) {
      if (sc.each) sc.each(sim, tags);
      if (sim.B) for (const b of sim.B.PERCHED) {
        const P = b.P; if (b.st !== 'perch' || !P || P.kind !== 'name' || P.walk || P.leaving) continue;
        const w = sim.B.newWalk(P, dir, 3, 0.22 * sim.B.perchSpan(b, P.k), sim.t); dir = -dir; if (w) { P.walk = w; walks++; }
      }
      sim.frame(1 / hz); if (!sim.B) continue; const DF = sim.B.DF();
      for (const b of sim.B.PERCHED) {
        const s = b.s; if (!s || s.seenF !== DF || b.st !== 'perch' || !b.P || b.P.kind === 'pointer' || b.P.leaving) { H.delete(b); continue; }
        let h = H.get(b); if (!h) H.set(b, h = []); h.push({ k, x: s.HB[0], y: s.HB[1], sp: s.spanPx, li: b.P.li }); if (h.length > 3) h.shift();
        if (h.length < 3 || h[2].k !== h[0].k + 2 || h[1].sp < 6 || (h[0].li === h[1].li && h[1].li === h[2].li)) continue;
        cross++; const bb = Math.hypot(h[0].x - 2 * h[1].x + h[2].x, h[0].y - 2 * h[1].y + h[2].y) / h[1].sp / (0.1 * Math.max(k60, 0.3));
        if (bb > worst) { worst = bb; at = `${size} ${seed} frame ${k}`; }
      }
    }
  }
  console.log(`# walks sent along the name ${walks}; frames handing on from one ledge to the next ${cross}; body worst ${worst.toFixed(2)} of the 144 Hz bound (${at})`);
  assert.ok(walks > 100 && cross > 300, `too few walks across a ledge (${walks} walks, ${cross} frames)`);
  assert.ok(worst <= 1, `a walk handing on to the next ledge snapped ${worst.toFixed(2)}x the 144 Hz body bound (${at})`);
});

test('144 Hz: a hop-turn on a narrow glyph does not kink (every perched bird turned round)', () => {
  const hz = 144, k60 = (60 / hz) ** 2; let turns = 0, frames = 0, narrow = 0, worst = 0, at = '';
  for (const size of CI_SIZES) for (let seed = 1; seed <= 8; seed++) {
    const sc = SCENES.life(seed, size); sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null };
    const sim = makeSim(sc.opt); const tags = sc.setup(sim) || [], H = new Map(), next = new Map();
    for (let k = 0; k < 60 * hz; k++) {
      if (sc.each) sc.each(sim, tags);
      if (sim.B) for (const b of sim.B.PERCHED) {
        const P = b.P; if (b.st !== 'perch' || !P || P.kind === 'pointer' || P.leaving || P.walk || P.act || sim.t - P.tt < 2.2) continue;
        if (P.yawTo !== undefined && sim.t - P.yawT < P.yawD + 0.3) continue;
        if ((next.get(b) || 0) > sim.t) continue; next.set(b, sim.t + 1.5);
        const y = P.yaw || 0, to = (y >= 0 ? -1 : 1) * Math.max(60, Math.abs(y));
        P.yaw0 = y; P.yawTo = to; P.yawT = sim.t; P.yawD = 0.2 + 0.2 * ((turns * 7919) % 100) / 100; P.hopTurn = !P.up; P.face = to >= 0 ? 1 : -1;
        P.nextAct = sim.t + P.yawD + 1; turns++;
      }
      sim.frame(1 / hz); if (!sim.B) continue; const DF = sim.B.DF(), L = sim.B.ledges();
      for (const b of sim.B.PERCHED) {
        const s = b.s, P = b.P; if (!s || s.seenF !== DF || b.st !== 'perch' || !P || P.kind === 'pointer' || P.leaving) { H.delete(b); continue; }
        let h = H.get(b); if (!h) H.set(b, h = []); h.push({ k, x: s.HB[0], y: s.HB[1], sp: s.spanPx, turning: sim.t - P.yawT < P.yawD + 0.05 }); if (h.length > 3) h.shift();
        if (h.length < 3 || h[2].k !== h[0].k + 2 || h[1].sp < 6 || !h[1].turning) continue;
        const Lg = L[P.li], w = Lg ? Lg.pts[Lg.pts.length - 1][0] - Lg.pts[0][0] : Infinity; frames++; if (w <= 10) narrow++;
        const bb = Math.hypot(h[0].x - 2 * h[1].x + h[2].x, h[0].y - 2 * h[1].y + h[2].y) / h[1].sp / (0.1 * Math.max(k60, 0.3));
        if (bb > worst) { worst = bb; at = `${size} ${seed} frame ${k}, a ${w.toFixed(1)} px ledge`; }
      }
    }
  }
  console.log(`# hop-turns ${turns}; frames turning ${frames} (on ledges of 10 px or less ${narrow}); body worst ${worst.toFixed(2)} of the 144 Hz bound (${at})`);
  assert.ok(turns > 300 && narrow > 20000, `too few turns (${turns}) or frames on narrow ledges (${narrow})`);
  assert.ok(worst <= 1, `a hop-turn kinked ${worst.toFixed(2)}x the 144 Hz body bound (${at})`);
});

test('no bird in the air loses a step (a state switch flies the step it switches in)', () => {
  let lost = 0, at = '';
  const LOST = { perch: [9, 15, 16, 20], drop: [7, 14], click: [9, 20] };
  for (const cs of ['perch', 'drop', 'click']) for (const seed of [...Array(SEEDS).keys()].map((i) => i + 1).concat(LOST[cs].filter((x) => x > SEEDS))) {
    const sc = SCENES[cs](seed, '960x600'); sc.opt.dt = 1 / 60; const sim = makeSim(sc.opt); sc.setup(sim);
    for (let k = 0; k < 24 * 60; k++) {
      const q = new Map(sim.B.BIRDS.map((b) => [b, [b.p[0], b.p[1], b.p[2], b.st]])); sim.step();
      for (const b of sim.B.BIRDS) {
        const p = q.get(b); if (!p || (b.F && (b.F.off || b.F.far || b.F.spk)) || (p[3] === 'perch' && b.st === 'perch')) continue;
        if (Math.hypot(b.p[0] - p[0], b.p[1] - p[1], b.p[2] - p[2]) < 1e-9 && Math.hypot(...b.v) > 1) { lost++; at = `${cs} ${seed} step ${k} ${p[3]} to ${b.st}`; }
      }
    }
  }
  console.log(`# lost steps: ${lost} (${at})`);
  assert.equal(lost, 0, `${lost} lost steps (last ${at})`);
});

test('every landing starts its flare from none (a second landing keeps nothing of the first)', () => {
  let lands = 0, stale = 0, at = '';
  for (const cs of ['natural', 'cursor', 'click']) for (const size of CI_SIZES) for (let seed = 1; seed <= SEEDS; seed++) {
    const sc = SCENES[cs](seed, size); sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null };
    const sim = makeSim(sc.opt); sc.setup(sim); const was = new Map();
    if (sim.B) for (const b of sim.B.BIRDS) was.set(b, b.st);
    for (let k = 0; k < 80 * 60; k++) {
      sim.frame(1 / 60);
      for (const b of sim.B.BIRDS) {
        if (b.st === 'land' && was.get(b) !== 'land') { lands++; if (b.flareU > 0.5) { stale++; at = `${cs} ${size} ${seed} t ${sim.t.toFixed(2)}`; } }
        was.set(b, b.st);
      }
    }
  }
  console.log(`# landings begun: ${lands}; begun with the last one's flare ${stale}`);
  assert.ok(lands > 0, 'no landing');
  assert.equal(stale, 0, `${stale} landings began with the last landing's flare (${at})`);
});

function footAt(sim, b) {
  const B = sim.B, C = sim.C, W = sim.W, H = sim.H, s = b.s, F = B.footOf(s.kind, b.P ? b.P.fk : undefined), M = s.B, q = s.flat || 0, sp = b.sz;
  const d = [0, 3, 6].map((j) => M[j] * C.f[0] + M[j + 1] * C.f[1] + M[j + 2] * C.f[2]), e = q * (F[0] * d[0] + F[1] * d[1] + F[2] * d[2]);
  const x = (F[0] - e * d[0]) * sp, y = (F[1] - e * d[1]) * sp, z = (F[2] - e * d[2]) * sp, R = [0, 1, 2].map((i) => s.body[i] + x * M[i] + y * M[3 + i] + z * M[6 + i]);
  const zc = R[0] * C.f[0] + R[1] * C.f[1] + R[2] * C.f[2];
  return [W / 2 + (R[0] * C.r[0] + R[1] * C.r[1] + R[2] * C.r[2]) / zc * (W / 2) / B.VW.tanX, H / 2 - (R[0] * C.u[0] + R[1] * C.u[1] + R[2] * C.u[2]) / zc / B.VW.tanY * (H / 2)];
}
function drawnY(sim, b) {
  const B = sim.B, C = sim.C, s = b.s; let y0 = 1e9, y1 = -1e9;
  for (let i = 0; i < NV; i++) { const X = s.X46[3 * i], Y = s.X46[3 * i + 1], Z = s.X46[3 * i + 2], zc = X * C.f[0] + Y * C.f[1] + Z * C.f[2], sy = sim.H / 2 - (X * C.u[0] + Y * C.u[1] + Z * C.u[2]) / zc / B.VW.tanY * (sim.H / 2); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
  if (s.bodyOk && s.bodyG > 0) {
    const Q = s.BT, T0 = [Q[20], Q[21], Q[22]], T1 = [Q[24], Q[25], Q[26]], ny = (T1[0] - T0[0]) / (Math.hypot(T1[0] - T0[0], T1[1] - T0[1]) || 1);
    const up = [Q[33]]; for (let i = 0; i < 5; i++) up.push(Q[4 * i + 1] + Q[4 * i + 2], Q[4 * i + 1] - Q[4 * i + 2]);
    for (const T of [T0, T1]) up.push(T[1] + ny * T[2], T[1] - ny * T[2]);
    for (const v of up) { const sy = sim.H - v; y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
  }
  return [y0, y1];
}
test('no perched bird stands in the air above the ink (its feet over 1 px above it for no more than 0.15 s)', () => {
  const FT = [0, 0]; let n = 0, over = 0, runMax = 0, runAt = '', max = -1e9, at = '', sinkMax = -1e9, sinkAt = '';
  for (const cs of ['drop', 'perch', 'click']) for (const size of CI_SIZES) for (let seed = 1; seed <= 6; seed++) {
    const sc = SCENES[cs](seed, size); sc.opt.dt = 1 / 60; sc.opt.draw = { data: null };
    const sim = makeSim(sc.opt); const tags = sc.setup(sim) || [], run = new Map();
    for (let k = 0; k < 26 * 60; k++) {
      if (sc.each) sc.each(sim, tags);
      sim.step(); const B = sim.B, C = sim.C, W = sim.W, H = sim.H, k2 = (W / 2) / B.VW.tanX;
      for (const b of B.PERCHED) {
        const s = b.s, P = b.P; if (!s || b.st !== 'perch' || !P || P.kind === 'pointer' || P.leaving || s.seenF !== B.DF()) continue;
        if (P.hop || (P.yawTo !== undefined && sim.t - P.yawT < P.yawD)) continue;
        B.perchFoot(P, FT); const sp = B.perchSpan(b, P.k), L = B.ledges(), own = L[P.li]; let air = 1e9, sink = -1e9;
        const ink = L.filter((q) => q === own || (q.kind === own.kind && Math.abs(q.y - own.y) <= 0.6 * sp && Math.abs(q.x - own.x) <= 2.5 * sp)).map((q) => q.pts);
        {
          const [sx, sy] = footAt(sim, b);
          let top = NaN; for (const q of ink) { const n = q.length, xc = Math.max(q[0][0], Math.min(q[n - 1][0], sx)); if (Math.abs(sx - xc) > 2) continue; const y = B.surfY(q, xc); if (y === y && !(y >= top)) top = y; }
          if (top === top) { air = top - sy - 0.5; sink = sy - top; }
        }
        if (sink > sinkMax) { sinkMax = sink; sinkAt = `${cs} ${size} ${seed} t ${sim.t.toFixed(2)}${P.act ? ' act ' + P.act.k : ''}`; }
        if (air > 1e8) continue;
        n++; const r = air > 1 ? (run.get(b) || 0) + 1 : 0; run.set(b, r); if (r > runMax) { runMax = r; runAt = `${cs} ${size} ${seed} t ${sim.t.toFixed(2)}`; }
        if (air > max) { max = air; at = `${cs} ${size} ${seed} t ${sim.t.toFixed(2)}`; }
        if (air > 1) over++;
      }
    }
  }
  console.log(`# perched frames: ${n}; over 1 px of air under the feet ${over}; most ${max.toFixed(2)} px (${at}); longest ${runMax} frames (${runAt}); into the ink at most ${sinkMax.toFixed(2)} px (${sinkAt})`);
  assert.ok(n > 1000, 'too few perched frames');
  assert.ok(sinkMax <= 4, `a perched bird's ink sank ${sinkMax.toFixed(2)} px into the letters (${sinkAt})`);
  assert.ok(runMax <= 9, `a perched bird stood over 1 px above its ink for ${runMax} frames (${runAt})`);
  assert.ok(over <= 0.01 * n, `${over} of ${n} perched frames over 1 px above the ink (most ${max.toFixed(2)} px, ${at})`);
});

test('no bird perched on the name stands under a stroke (its body never behind the ink above its ledge, at most 15 % of it)', () => {
  let n = 0, bad = 0, body = 0, worst = 0, at = '';
  for (const cs of ['drop', 'perch']) for (const size of CI_SIZES) for (let seed = 1; seed <= 4; seed++) {
    const sc = SCENES[cs](seed, size); sc.opt.dt = 1 / 60; sc.opt.draw = { data: null };
    const sim = makeSim(sc.opt); const tags = sc.setup(sim) || [];
    for (let k = 0; k < 26 * 60; k++) {
      if (sc.each) sc.each(sim, tags);
      sim.step(); const B = sim.B, L = B.ledges(); if (!B.nameMap()) continue;
      for (const b of B.PERCHED) {
        const s = b.s, P = b.P; if (!s || b.st !== 'perch' || !P || P.kind === 'pointer' || P.leaving || s.seenF !== B.DF()) continue;
        const own = L[P.li]; if (!own || own.kind !== 'name') continue;
        const bi = behindInk(sim, b); if (!bi) continue;
        n++; worst = Math.max(worst, bi.share);
        if (bi.body) body++; if (bi.share > 0.15) bad++;
        if ((bi.body || bi.share > 0.15) && !at) at = `${cs} ${size} ${seed} t ${sim.t.toFixed(2)} ledge ${P.li}: ${bi.body ? 'its body behind, ' : ''}${(100 * bi.share).toFixed(1)} % behind`;
      }
    }
  }
  console.log(`# frames perched on the name: ${n}; its body behind the ink ${body}; over 15 % of it behind ${bad} (the most ${(100 * worst).toFixed(1)} %; first: ${at || 'none'})`);
  assert.ok(n > 1000, 'too few frames perched on the name');
  assert.equal(body, 0, `${body} of ${n} frames perched on the name had its body behind the ink (${at})`);
  assert.equal(bad, 0, `${bad} of ${n} frames perched on the name were over 15 % behind the ink (${at})`);
});

const MEAN = 165, BASE = 250;
function overTop(B, b, H) {
  const P = b.P, s = b.s, nm = B.nameMap(), I = B.nameInk(), PI = B.PERCH_INK;
  if (!P || P.kind !== 'name' || !s || !s.D46 || !nm) return false;
  let x0 = 1e9, x1 = -1e9; for (let i = 0; i < NV; i++) { x0 = Math.min(x0, s.D46[2 * i]); x1 = Math.max(x1, s.D46[2 * i]); }
  const feet = (P.fy - nm[1]) / nm[2], cx = (x0 + x1) / 2, w6 = (x1 - x0) / 6, u = (x) => (x - nm[0]) / nm[2];
  let hi = Infinity;
  for (let c = Math.max(0, Math.floor(u(cx - w6) / PI.col)); c <= Math.min(I.length - 1, Math.floor(u(cx + w6) / PI.col)); c++) { const r0 = I[c][0]; if (r0 && r0[0] === 0 && r0[1] < PI.h) hi = Math.min(hi, r0[1]); }
  return feet <= (MEAN + BASE) / 2 && feet <= hi + 4;
}
function behindInk(sim, b) {
  const B = sim.B, s = b.s, Q = b.P, C = sim.C, W = sim.W, H = sim.H, k2 = (W / 2) / B.VW.tanX, nm = B.nameMap(), I = B.nameInk(), PI = B.PERCH_INK, own = B.ledges()[Q.li];
  if (!(s && s.seenF === B.DF() && nm && own && s.X46)) return null;
  const pr = (X, Y, Z) => { const zc = X * C.f[0] + Y * C.f[1] + Z * C.f[2]; return [W / 2 + (X * C.r[0] + Y * C.r[1] + Z * C.r[2]) / zc * k2, H / 2 - (X * C.u[0] + Y * C.u[1] + Z * C.u[2]) / zc / B.VW.tanY * (H / 2)]; };
  const inInk = (sx, sy) => { const sf = B.surfY(own.pts, sx); if (sy > (sf === sf ? sf : own.y) - 2) return false; const ux = (sx - nm[0]) / nm[2], uy = (sy - nm[1]) / nm[2], c = Math.floor(ux / PI.col); if (c < 0 || c >= I.length || uy < 0 || uy >= PI.h) return false; return !I[c].some((r) => uy >= r[0] && uy < r[1]); };
  const P = []; for (let i = 0; i < NV; i++) P.push(pr(s.X46[3 * i], s.X46[3 * i + 1], s.X46[3 * i + 2]));
  const tri = B.LB.flexKind(b.kind).tri, seen = new Set(); let n = 0, ink = 0;
  for (let t = 0; t < tri.length; t += 3) {
    const a = P[tri[t]], c = P[tri[t + 1]], d = P[tri[t + 2]], den = (c[1] - d[1]) * (a[0] - d[0]) + (d[0] - c[0]) * (a[1] - d[1]); if (Math.abs(den) < 1e-9) continue;
    for (let gy = Math.floor(2 * Math.min(a[1], c[1], d[1])); gy <= Math.ceil(2 * Math.max(a[1], c[1], d[1])); gy++) for (let gx = Math.floor(2 * Math.min(a[0], c[0], d[0])); gx <= Math.ceil(2 * Math.max(a[0], c[0], d[0])); gx++) {
      const x = gx / 2 + 0.25, y = gy / 2 + 0.25, l1 = ((c[1] - d[1]) * (x - d[0]) + (d[0] - c[0]) * (y - d[1])) / den, l2 = ((d[1] - a[1]) * (x - d[0]) + (a[0] - d[0]) * (y - d[1])) / den;
      if (l1 < 0 || l2 < 0 || l1 + l2 > 1 || seen.has(gy * 1e5 + gx)) continue; seen.add(gy * 1e5 + gx); n++; if (inInk(x, y)) ink++;
    }
  }
  const body = [0, 1, 2, 3].map((i) => P[i]); if (s.body) body.push(pr(s.body[0], s.body[1], s.body[2]));
  return { share: ink / Math.max(n, 1), body: body.some((p) => inInk(p[0], p[1])) };
}
const NO_LEDGE = { r: 'a sharp shoulder, flanks 42-45 deg', u: 'its tail steep, its own arm in the upright gull\'s reach' };
test('the name\'s letters hold ledges: at least 7 of the 9 at every size, the r and the u without, each for its reason', () => {
  for (const size of CI_SIZES) {
    const sc = SCENES.perch(2, size); sc.opt.draw = null; const sim = makeSim(sc.opt); sim.run(0.2);
    const B = sim.B, nm = B.nameMap(), xs = B.ledges().filter((q) => q.kind === 'name').map((q) => (q.x - nm[0]) / nm[2]);
    const held = LETTERS.filter(([, a, z]) => xs.some((x) => x >= a && x < z)).map(([n]) => n), without = LETTERS.map(([n]) => n).filter((n) => !held.includes(n));
    console.log(`# ${size}: ${xs.length} name ledges on ${held.length} letters (${held.join(', ')}); without: ${without.map((n) => n + (NO_LEDGE[n] ? ' (' + NO_LEDGE[n] + ')' : ' (no reason named)')).join('; ')}`);
    assert.ok(held.length >= 7 && held.includes('e'), `${size}: ledges on only ${held.length} of the 9 letters (${held.join(', ')})`);
    assert.deepEqual(without.filter((n) => !NO_LEDGE[n]), [], `${size}: a letter without a ledge and no reason named`);
  }
});

test('every name ledge holds a perched gull before its strokes (its body never behind the ink, at most 15 % of it), and every walk from it ends on its stroke (each ledge, both sizes, the eye flying and held)', () => {
  let ledges = 0, down = 0, frames = 0, bad = 0, walks = 0, off = 0, over = 0, body = 0, worst = 0; const miss = [], at = [];
  for (const size of CI_SIZES) for (const held of [false, true]) {
    let seed = 1; if (held) { while (seed < 64) { const o = SCENES.perch(seed, size).opt; if (Math.hypot(o.wind[0], o.wind[1]) >= 5) break; seed++; } }
    const probe = SCENES.perch(seed, size); probe.opt.draw = { data: null }; if (held) { probe.opt.speed = 0; probe.opt.yaw = 0; }
    const ps = makeSim(probe.opt); ps.run(0.5); const N = ps.B.ledges().filter((l) => l.kind === 'name').length;
    for (let li = 0; li < N; li++) {
      const sc = SCENES.perch(seed, size); sc.opt.dt = 1 / 60; sc.opt.draw = { data: null }; if (held) { sc.opt.speed = 0; sc.opt.yaw = 0; }
      const sim = makeSim(sc.opt); sim.run(0.5); ledges++;
      for (let k = 0; k < 30 * 60; k++) { const fa = sim.B.PERCHED.filter((q) => q.fa); if (!fa.length) break; for (const q of fa) if (q.st === 'perch' && q.P && !q.P.leaving) sim.B.leave(q, 'startle'); sim.step(); }
      let P = null, b = null;
      for (const sd of li % 2 ? [0.7, -0.7] : [-0.7, 0.7]) {
        b = sim.flock(sim.ahead(45, sd, 6), 'single', 'gull', 1, sim.heading()).lead;
        for (let k = 0; k < 4000 && !(P && P.li === li); k++) P = sim.B.pickLedge(b, b.r);
        if (P && P.li === li) break;
      }
      if (!P || P.li !== li) { miss.push(`${size}${held ? ' held' : ''} ledge ${li}: never picked`); continue; }
      sim.B.startApproach(b, P, 0); let t0 = -1, k0 = 0;
      for (let k = 0; k < 60 * 60 && !(t0 >= 0 && sim.t - t0 > 15); k++) {
        sim.step(); const B = sim.B, Q = b.P; if (b.st !== 'perch' || !Q || Q.leaving) continue;
        if (t0 < 0) { t0 = sim.t; k0 = k; down++; } Q.stay = Infinity;
        const s = b.s, C = sim.C, W = sim.W, H = sim.H, k2 = (W / 2) / B.VW.tanX, nm = B.nameMap(), I = B.nameInk(), PI = B.PERCH_INK, L = B.ledges(), own = L[Q.li];
        const bi = behindInk(sim, b);
        if (bi) {
          frames++; worst = Math.max(worst, bi.share);
          if (bi.body) { body++; if (at.length < 3) at.push(`${size}${held ? ' held' : ''} ledge ${li} t ${sim.t.toFixed(1)}: its body behind the ink`); }
          if (bi.share > 0.15) { bad++; if (at.length < 3) at.push(`${size}${held ? ' held' : ''} ledge ${li} t ${sim.t.toFixed(1)}: ${(100 * bi.share).toFixed(1)} % behind the ink`); }
          if (overTop(B, b, H)) over++;
        }
        if ((k - k0) % 30 === 0 && !Q.walk) for (const dir of [-1, 1]) for (const f of [0.08, 0.22]) {
          const w = B.newWalk(Q, dir, 3, f * B.perchSpan(b, Q.k), sim.t); if (!w) continue;
          walks++; const ex = Q.x + dir * w.n * w.step; let best = Infinity;
          for (const q of L) { if (q.kind !== 'name') continue; const y = B.surfY(q.pts, ex); if (y === y) best = Math.min(best, Math.abs(y - Q.fy)); }
          if (best > 2) { off++; if (at.length < 3) at.push(`${size}${held ? ' held' : ''} ledge ${li}: a walk ${dir > 0 ? 'right' : 'left'} ends ${best === Infinity ? 'off the name' : best.toFixed(1) + ' px'} from its height`); }
        }
      }
      if (t0 < 0) miss.push(`${size}${held ? ' held' : ''} ledge ${li}: never down`);
    }
  }
  console.log(`# name ledges asked: ${ledges}, a gull down on ${down}; perched frames ${frames}: its body behind the ink ${body}, over 15 % of it behind ${bad} (the most ${(100 * worst).toFixed(1)} %), over a letter's top ${over} (reported); walks planned ${walks}, ending off the stroke ${off}` + (miss.length ? '\n#   ' + miss.join('\n#   ') : '') + (at.length ? '\n#   ' + at.join('\n#   ') : ''));
  assert.equal(miss.length, 0, miss.join('; '));
  assert.ok(frames > 5000 && walks > 500, `too few frames (${frames}) or walks (${walks})`);
  assert.equal(body, 0, `${body} perched frames with its body behind the ink (${at.join('; ')})`);
  assert.equal(bad, 0, `${bad} perched frames over 15 % behind the ink (${at.join('; ')})`);
  assert.equal(off, 0, `${off} planned walks ended off the stroke (${at.join('; ')})`);
});

test('no bird perched on the name stands behind its strokes (its body never, at most 15 % of it): perch, drop, click and natural scenes', () => {
  let frames = 0, over = 0, body = 0, bad = 0, worst = 0; const at = [];
  for (const cs of ['perch', 'drop', 'click', 'natural']) for (const size of CI_SIZES) for (let seed = 1; seed <= 3; seed++) {
    const sc = SCENES[cs](seed, size); sc.opt.dt = 1 / 60; sc.opt.draw = { data: null }; const sim = makeSim(sc.opt); sc.setup(sim);
    for (let k = 0; k < 30 * 60; k++) {
      sim.step(); if (k % 6) continue; const B = sim.B; if (!B) continue;
      for (const b of B.PERCHED) {
        if (b.st !== 'perch' || !b.P || b.P.kind !== 'name' || !b.s || b.s.seenF !== B.DF()) continue; frames++;
        if (overTop(B, b, sim.H)) over++;
        const bi = behindInk(sim, b); if (!bi) continue; worst = Math.max(worst, bi.share);
        if (bi.body) { body++; if (at.length < 3) at.push(`${cs} ${size} ${seed} t ${sim.t.toFixed(1)}: its body behind the ink`); }
        if (bi.share > 0.15) { bad++; if (at.length < 3) at.push(`${cs} ${size} ${seed} t ${sim.t.toFixed(1)}: ${(100 * bi.share).toFixed(1)} % behind the ink`); }
      }
    }
  }
  console.log(`# perched frames on the name: ${frames}; over a letter's top ${over} (reported); its body behind the ink ${body}; over 15 % behind it ${bad} (the most ${(100 * worst).toFixed(1)} %)${at.length ? ' (' + at.join('; ') + ')' : ''}`);
  assert.ok(frames > 500, `too few perched frames on the name (${frames})`);
  assert.equal(body, 0, `${body} perched frames with its body behind the ink (${at.join('; ')})`);
  assert.equal(bad, 0, `${bad} perched frames over 15 % behind the ink (${at.join('; ')})`);
});

const LETTERS = [['D', 0, 230], ['e', 230, 300], ['r', 300, 420], ['e2', 420, 500], ['k', 500, 700], ['Z', 700, 950], ['h', 950, 1050], ['o', 1050, 1180], ['u', 1180, 1310]];
test('the name offers ledges on at least 5 of its letters (both sizes)', () => {
  for (const size of CI_SIZES) {
    const sc = SCENES.perch(1, size); sc.opt.draw = null; const sim = makeSim(sc.opt); sim.run(0.3); const nm = sim.B.nameMap(), by = {};
    for (const l of sim.B.ledges()) { if (l.kind !== 'name') continue; const x = (l.x - nm[0]) / nm[2], L = LETTERS.find((q) => x >= q[1] && x < q[2]); if (L) by[L[0]] = (by[L[0]] || 0) + 1; }
    const n = Object.keys(by).length;
    console.log(`# ${size}: name ledges ${Object.values(by).reduce((a, b) => a + b, 0)} on ${n} letters (${Object.entries(by).map(([k, v]) => `${k} ${v}`).join(', ')})`);
    assert.ok(n >= 5, `${size}: name ledges on only ${n} letters (${Object.keys(by).join(', ')})`);
  }
});

test('the name\'s landings spread over its letters: every letter with a ledge 5 % of them or more (by day, both sizes)', () => {
  const by = {}, held = new Set(); let n = 0;
  for (const size of CI_SIZES) for (let seed = 1; seed <= 12; seed++) {
    const sc = SCENES.natural(seed, size); sc.opt.dt = 1 / 20; sc.opt.draw = null; sc.opt.sky = 'day';
    const sim = makeSim(sc.opt); if (sc.setup) sc.setup(sim); const was = new Map();
    for (let k = 0; k < 6 * 60 * 20; k++) {
      sim.step(); const B = sim.B, nm = B.nameMap(); if (!nm) continue;
      if (!held.size) for (const l of B.ledges()) { if (l.kind !== 'name') continue; const x = (l.x - nm[0]) / nm[2], q = LETTERS.find((v) => x >= v[1] && x < v[2]); if (q) held.add(q[0]); }
      for (const b of B.BIRDS) { const st0 = was.get(b); was.set(b, b.st); if (st0 !== 'land' || b.st !== 'perch' || !b.P || b.P.kind !== 'name') continue;
        const x = (b.P.x - nm[0]) / nm[2], q = LETTERS.find((v) => x >= v[1] && x < v[2]); if (q) { by[q[0]] = (by[q[0]] || 0) + 1; n++; } }
    }
  }
  console.log(`# the name's landings by day: ${n}; by letter ${[...held].map((k) => `${k} ${by[k] || 0} (${(100 * (by[k] || 0) / n).toFixed(0)} %)`).join(', ')}`);
  assert.ok(n >= 100, `only ${n} landings on the name`);
  for (const k of held) assert.ok((by[k] || 0) >= 0.05 * n, `the ${k} took ${by[k] || 0} of ${n} of the name's landings (under 5 %)`);
});

test('a bird\'s second landing is as smooth as its first (land, leave, land: every frame bounded)', () => {
  const k60 = (60 / 144) ** 2; let worst = { f: 0 }, worstB = { b: 0 }, frames = 0;
  const again = (sim, tags) => { const B = sim.B; for (const b of tags) { const m = b.__again || (b.__again = { st: 'wait', t: 0 });
    if (m.st === 'wait' && b.st === 'perch' && b.P) { m.st = 'perched'; m.t = sim.t; }
    else if (m.st === 'perched' && sim.t - m.t > 3 && b.st === 'perch') { B.leave(b, 'own'); m.st = 'left'; }
    else if (m.st === 'left' && b.st === 'fly') { m.st = 'flying'; m.t = sim.t; }
    else if (m.st === 'flying' && sim.t - m.t > 4 && b.st === 'fly') { const P = B.pickLedge(b, b.r); if (P) { B.startApproach(b, P, 0); m.st = 'again'; } } } };
  for (const size of CI_SIZES) for (let seed = 1; seed <= SEEDS; seed++) for (const F of run('perch', seed, 144, 40, again, size).values())
    for (let n = 1; n < F.length - 1; n++) {
      const a = F[n - 1], b = F[n], c = F[n + 1]; if (b.nth < 2 || b.k !== a.k + 1 || c.k !== b.k + 1 || b.span < 6 || (b.st !== 'land' && b.st !== 'perch')) continue;
      frames++;
      const lim = 0.25 * k60 * Math.max(1, ((RATE[b.kind] || 2) / 1.95) ** 2) * 1.2, f = d2(a, b, c) / b.span / lim;
      const bb = Math.hypot(a.hb[0] - 2 * b.hb[0] + c.hb[0], a.hb[1] - 2 * b.hb[1] + c.hb[1]) / b.span / (0.1 * Math.max(k60, 0.3));
      if (f > worst.f) worst = { f, at: `perch ${size} ${seed} frame ${b.k} ${b.st}` };
      if (bb > worstB.b) worstB = { b: bb, at: `perch ${size} ${seed} frame ${b.k} ${b.st}` };
    }
  console.log(`# second landings: ${frames} frames; worst form ${worst.f.toFixed(2)} of its bound (${worst.at}), body ${worstB.b.toFixed(2)} (${worstB.at})`);
  assert.ok(frames > 100, 'too few frames of a second landing');
  assert.ok(worst.f <= 1, `form jump ${worst.f.toFixed(2)}x its bound at ${worst.at}`);
  assert.ok(worstB.b <= 1, `body jump ${worstB.b.toFixed(2)}x its bound at ${worstB.at}`);
});

test('a landing begun inside a leap eases the leap\'s fold out: its body share never drops more than 0.2 in a 144 Hz frame', () => {
  let n = 0, worst = 0, at = '';
  for (const size of CI_SIZES) for (let seed = 1; seed <= SEEDS; seed++) {
    const sc = SCENES.perch(seed, size); sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null };
    const sim = makeSim(sc.opt), b = (sc.setup(sim) || [])[0], m = { st: 'wait' }; if (!b) continue;
    let prev = -1, tl = -1, began = false;
    for (let k = 0; k < 40 * 144 && !(tl >= 0 && sim.t - tl > 0.4); k++) {
      sim.frame(1 / 144); if (!sim.B) continue; const B = sim.B, f = b.s ? b.s.foldL || 0 : 0;
      if (m.st === 'sent') {
        if (b.st === 'land' && tl < 0) { tl = sim.t; began = prev > 0.5; if (began) n++; }
        if (began && prev >= 0 && prev - f > worst) { worst = prev - f; at = `${size} seed ${seed} ${b.st} at ${sim.t.toFixed(3)} s`; }
        if (tl >= 0 && !began) break;
      }
      prev = f;
      if (m.st === 'wait' && b.st === 'perch' && b.P) { m.st = 'perched'; m.t = sim.t; }
      else if (m.st === 'perched' && sim.t - m.t > 3 && b.st === 'perch') { m.kind = b.P.kind; m.wd = b.P.wd; m.x = b.P.x; B.leave(b, 'own'); m.st = 'left'; }
      else if (m.st === 'left' && b.st === 'fly') {
        let P = null; for (let j = 0; j < 60 && !(P && Math.abs(P.x - m.x) > 4); j++) P = B.pickLedge(b, b.r, m.kind, j < 30 ? m.wd : undefined);
        if (!P || Math.abs(P.x - m.x) <= 4 || m.kind === 'pointer') break;
        B.startApproach(b, P, 0); P.gated = true; m.st = 'sent';
      }
    }
  }
  console.log(`# landings begun inside a leap: ${n}; the fold's largest drop in a frame ${worst.toFixed(3)} (${at})`);
  assert.ok(n >= 6, `only ${n} landings begun inside a leap`);
  assert.ok(worst <= 0.2, `the leap's fold dropped ${worst.toFixed(3)} in a frame at ${at}`);
});

test('a speck moves evenly: its coarse steps are not drawn a share of one step back', () => {
  let sum = 0, n = 0, max = 0, at = '';
  for (const size of CI_SIZES) for (let seed = 1; seed <= SEEDS; seed++) for (const F of run('natural', seed, 60, 30, null, size, true).values())
    for (let i = 1; i < F.length - 1; i++) {
      const a = F[i - 1], b = F[i], c = F[i + 1]; if (b.k !== a.k + 1 || c.k !== b.k + 1 || b.st !== 'fly' || !(b.span > 0 && b.span < 2)) continue;
      const d = Math.hypot(a.hb[0] - 2 * b.hb[0] + c.hb[0], a.hb[1] - 2 * b.hb[1] + c.hb[1]); sum += d; n++;
      if (d > max) { max = d; at = `natural ${size} ${seed} frame ${b.k}`; }
    }
  const mean = sum / Math.max(n, 1);
  console.log(`# speck frames: ${n}; body second difference ${mean.toFixed(3)} px a frame on average, most ${max.toFixed(2)} (${at})`);
  assert.ok(n > 1000, 'too few speck frames');
  assert.ok(mean < 0.005, `specks judder: ${mean.toFixed(3)} px a frame on average (${at})`);
});

function jitter(hz, seed) { let r = seed * 2654435761 % 4294967296; const rnd = () => (r = (r * 1664525 + 1013904223) % 4294967296) / 4294967296;
  return (k) => (rnd() < 0.01 ? 2 : 1) / hz + (rnd() - 0.5) * 0.001; }
function uneven(hz) {
  let worst = { f: 0 }, worstB = { b: 0 }, frames = 0;
  for (const cs of ['perch', 'drop', 'cursor']) for (let seed = 1; seed <= SEEDS; seed++) for (const F of run(cs, seed, hz, 24, null, '960x600', false, jitter(hz, seed)).values())
    for (let n = 1; n < F.length - 1; n++) {
      const a = F[n - 1], b = F[n], c = F[n + 1]; if (a.k < 10 || b.k !== a.k + 1 || c.k !== b.k + 1 || b.span < 6 || (b.st !== 'land' && b.st !== 'perch' && b.st !== 'appr')) continue;
      const h1 = b.tm - a.tm, h2 = c.tm - b.tm, g = 2 / (h1 * h2 * (h1 + h2)) / 3600;
      let m = 0; for (let i = 0; i < NV; i++) { const p = sh(a, i), q = sh(b, i), r = sh(c, i); m = Math.max(m, Math.hypot(h2 * p[0] - (h1 + h2) * q[0] + h1 * r[0], h2 * p[1] - (h1 + h2) * q[1] + h1 * r[1]) * g); }
      const bb = Math.hypot(h2 * a.hb[0] - (h1 + h2) * b.hb[0] + h1 * c.hb[0], h2 * a.hb[1] - (h1 + h2) * b.hb[1] + h1 * c.hb[1]) * g;
      const k60 = hz === 60 ? 1 : 0.3, lim = 0.25 * Math.max(1, ((RATE[b.kind] || 2) / 1.95) ** 2) * 1.2 * (hz === 60 ? 1 : (60 / hz) ** 2) / ((60 / hz) ** 2), f = m / b.span / lim, bq = bb / b.span / (0.1 * k60 / ((60 / hz) ** 2)); frames++;
      if (f > worst.f) worst = { f, at: `${cs} ${seed} frame ${b.k} ${b.st}` };
      if (bq > worstB.b) worstB = { b: bq, at: `${cs} ${seed} frame ${b.k} ${b.st}` };
    }
  console.log(`# ${hz} Hz uneven: ${frames} frames; worst form ${worst.f.toFixed(2)} of its bound (${worst.at}), body ${worstB.b.toFixed(2)} (${worstB.at})`);
  assert.ok(frames > 1000, 'too few frames');
  assert.ok(worst.f <= 1, `form jump ${worst.f.toFixed(2)}x its bound at ${worst.at}`);
  assert.ok(worstB.b <= 1, `body jump ${worstB.b.toFixed(2)}x its bound at ${worstB.at}`);
}
test('60 Hz, uneven (frames off by up to 0.5 ms, now and then one dropped): no landing or perched bird jumps', () => uneven(60));
test('144 Hz, uneven (frames off by up to 0.5 ms, now and then one dropped): no landing or perched bird jumps', () => uneven(144));

test('a standing bird\'s rest moves a little at a time (no support found or lost all at once)', () => {
  let n = 0, big = 0, max = 0, at = '';
  for (const cs of ['drop', 'perch', 'click']) for (const size of CI_SIZES) for (let seed = 1; seed <= 6; seed++) {
    const sc = SCENES[cs](seed, size); sc.opt.dt = 1 / 60; sc.opt.draw = { data: null };
    const sim = makeSim(sc.opt); const tags = sc.setup(sim) || [], was = new Map();
    for (let k = 0; k < 26 * 60; k++) {
      if (sc.each) sc.each(sim, tags);
      sim.step(); const B = sim.B;
      for (const b of B.PERCHED) {
        const s = b.s, P = b.P;
        if (!s || b.st !== 'perch' || !P || P.kind === 'pointer' || P.leaving || P.walk || P.hop || s.seenF !== B.DF() || (P.yawTo !== undefined && sim.t - P.yawT < P.yawD + 0.05) || sim.t < P.tt) { was.delete(b); continue; }
        const r = P.rest, w = was.get(b); was.set(b, r); if (w === undefined) continue;
        const d = Math.abs(r - w); n++;
        if (d > 5) big++; if (d > max) { max = d; at = `${cs} ${size} ${seed} t ${sim.t.toFixed(2)}${P.act ? ' act ' + P.act.k : ''}`; }
      }
    }
  }
  console.log(`# standing steps: ${n}; the rest changed over 5 px in a step ${big} times; most ${max.toFixed(2)} px (${at})`);
  assert.ok(n > 10000, 'too few standing steps');
  assert.ok(max <= 2, `a standing bird's rest changed ${max.toFixed(2)} px in one step (${at})`);
});

test('a seeded bird\'s first way over the ground is its next step\'s (the wind in it)', () => {
  let n = 0, worst = 0, at = '';
  for (let seed = 1; seed <= 6; seed++) {
    const sc = SCENES.natural(seed, '960x600'); sc.opt.dt = 1 / 60; sc.opt.wind = [5 * Math.sin(seed), 5 * Math.cos(seed)];
    const sim = makeSim(sc.opt); if (sc.setup) sc.setup(sim);
    sim.step(); const B = sim.B, first = new Map();
    for (const b of B.BIRDS) if (b.st === 'fly') first.set(b, Math.atan2(b.v0[0], b.v0[2]));
    sim.step();
    for (const [b, a0] of first) { if (b.st !== 'fly') continue; const d = Math.abs(Math.atan2(Math.sin(Math.atan2(b.v[0], b.v[2]) - a0), Math.cos(Math.atan2(b.v[0], b.v[2]) - a0))) * 180 / Math.PI; n++; if (d > worst) { worst = d; at = `natural ${seed} bird ${b.id}`; } }
  }
  console.log(`# seeded birds: ${n}; their first way off the next step's by at most ${worst.toFixed(2)} deg (${at})`);
  assert.ok(n > 20, 'too few seeded birds');
  assert.ok(worst <= 5, `a seeded bird's first way was ${worst.toFixed(2)} deg off its next step's (${at})`);
});

test('144 Hz: a bird leaving in the middle of a hop eases its hop down (no drop)', () => {
  let n = 0, worst = 0, at = '';
  for (const size of CI_SIZES) for (let seed = 1; seed <= 10; seed++) {
    const sc = SCENES.perch(seed, size); sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null };
    const sim = makeSim(sc.opt); const [b] = sc.setup(sim); let st = 0, left = -1; const hb = [];
    for (let k = 0; k < 40 * 144; k++) {
      sim.frame(1 / 144); const P = b.P, s = b.s, B = sim.B;
      if (st === 0 && b.st === 'perch' && P && sim.t - P.tt > 2 && !P.act) { P.walk = { dir: 1, n: 2, step: 0.08 * B.perchSpan(b, P.k), t0: sim.t, x0: P.x }; st = 1; }
      else if (st === 1 && P && P.walk && sim.t - P.walk.t0 > 0.11 && sim.t - P.walk.t0 < 0.13) { B.leave(b, 'own'); st = 2; left = k; }
      if (st === 2 && s && s.seenF === B.DF()) { hb.push([s.HB[0], s.HB[1], s.spanPx, k]); if (k - left > 0.4 * 144) break; }
    }
    if (st < 2) continue; n++;
    for (let i = 1; i + 1 < hb.length; i++) {
      const [a, c, d] = [hb[i - 1], hb[i], hb[i + 1]]; if (c[3] !== a[3] + 1 || d[3] !== c[3] + 1 || c[2] < 6) continue;
      const bb = Math.hypot(a[0] - 2 * c[0] + d[0], a[1] - 2 * c[1] + d[1]) / c[2] / (0.1 * Math.max((60 / 144) ** 2, 0.25));
      if (bb > worst) { worst = bb; at = `perch ${size} ${seed} frame ${c[3] - left} after the leave`; }
    }
  }
  console.log(`# leaves mid-hop: ${n}; the worst body step ${worst.toFixed(2)} of its bound (${at})`);
  assert.ok(n >= 6, `only ${n} leaves mid-hop`);
  assert.ok(worst <= 1, `a leave mid-hop jumped ${worst.toFixed(2)} times the bound (${at})`);
});
test('144 Hz: a bird leaving in the middle of a hop-turn holds its turn (no snap)', () => {
  let n = 0, worst = 0, at = '';
  for (const size of CI_SIZES) for (let seed = 1; seed <= 6; seed++) {
    const sc = SCENES.perch(seed, size); sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null };
    const sim = makeSim(sc.opt); const [b] = sc.setup(sim); let st = 0, left = -1; const hb = [];
    for (let k = 0; k < 40 * 144; k++) {
      sim.frame(1 / 144); const P = b.P, s = b.s, B = sim.B;
      if (st === 0 && b.st === 'perch' && P && sim.t - P.tt > 2.5 && !P.act && !P.walk && !(sim.t - P.yawT < P.yawD)) { P.nextAct = 1e9; P.yaw0 = P.yaw; P.yawTo = P.yaw + 150; P.yawD = 0.3; P.hopTurn = true; P.yawT = sim.t; st = 1; }
      else if (st === 1 && P && sim.t - P.yawT > 0.14 && sim.t - P.yawT < 0.16) { B.leave(b, 'own'); st = 2; left = k; }
      if (st === 2 && s && s.seenF === B.DF()) { hb.push([s.HB[0], s.HB[1], s.spanPx, k]); if (k - left > 0.4 * 144) break; }
    }
    if (st < 2) continue; n++;
    for (let i = 1; i + 1 < hb.length; i++) {
      const [a, c, d] = [hb[i - 1], hb[i], hb[i + 1]]; if (c[3] !== a[3] + 1 || d[3] !== c[3] + 1 || c[2] < 6) continue;
      const bb = Math.hypot(a[0] - 2 * c[0] + d[0], a[1] - 2 * c[1] + d[1]) / c[2] / (0.1 * Math.max((60 / 144) ** 2, 0.25));
      if (bb > worst) { worst = bb; at = `perch ${size} ${seed} frame ${c[3] - left} after the leave`; }
    }
  }
  console.log(`# leaves mid-turn: ${n}; the worst body step ${worst.toFixed(2)} of its bound (${at})`);
  assert.ok(n >= 8, `only ${n} leaves mid-turn`);
  assert.ok(worst <= 1, `a leave mid-turn jumped ${worst.toFixed(2)} times the bound (${at})`);
});

const TOP_BELOW = 0.05;
test('a perched bird stands with part of it below its ledge on the name (30-50 % of its drawn height under its feet), on the small text on its letter\'s top (at most 5 %), on every perched frame', () => {
  let n = 0, out = 0, nt = 0, outT = 0; const lo = [1, ''], hi = [0, ''], hiT = [0, ''];
  for (const cs of ['drop', 'perch', 'click']) for (const size of CI_SIZES) for (let seed = 1; seed <= 6; seed++) {
    const sc = SCENES[cs](seed, size); sc.opt.dt = 1 / 60; sc.opt.draw = { data: null };
    const sim = makeSim(sc.opt); const tags = sc.setup(sim) || [];
    for (let k = 0; k < 26 * 60; k++) {
      if (sc.each) sc.each(sim, tags);
      sim.step(); const B = sim.B;
      for (const b of B.PERCHED) {
        const s = b.s, P = b.P; if (!s || b.st !== 'perch' || !P || s.seenF !== B.DF() || !(s.spanPx > 4)) continue;
        const [y0, y1] = drawnY(sim, b), f = footAt(sim, b), sh = (y1 - f[1]) / Math.max(y1 - y0, 1e-6); n++;
        const at = `${cs} ${size} ${seed} t ${sim.t.toFixed(2)} ${b.kind} yaw ${P.yaw.toFixed(0)}${P.act ? ' (' + P.act.k + ')' : ''}${P.leaving ? ' (leaving)' : ''}${P.kind === 'pointer' ? ' (pointer)' : ''}`;
        if (P.up) { nt++; n--; if (sh > TOP_BELOW) outT++; if (sh > hiT[0]) { hiT[0] = sh; hiT[1] = at; } continue; }
        if (sh < 0.3 || sh > 0.5) out++; if (sh < lo[0]) { lo[0] = sh; lo[1] = at; } if (sh > hi[0]) { hi[0] = sh; hi[1] = at; }
      }
    }
  }
  console.log(`# perched frames on the name and the pointer: ${n}; the share of its height under its feet ${(100 * lo[0]).toFixed(1)} % (${lo[1]}) to ${(100 * hi[0]).toFixed(1)} % (${hi[1]}); outside 30-50 % on ${out}\n# on the small text: ${nt}; under its feet at most ${(100 * hiT[0]).toFixed(1)} % (${hiT[1]}); over ${100 * TOP_BELOW} % on ${outT}`);
  assert.ok(n > 5000 && nt > 5000, `too few perched frames (${n}, ${nt})`);
  assert.equal(outT, 0, `${outT} perched frames on the small text with over ${100 * TOP_BELOW} % of the bird below its feet (${(100 * hiT[0]).toFixed(1)} %, ${hiT[1]})`);
  assert.equal(out, 0, `${out} perched frames with under 30 % or over 50 % of the bird below its feet (${(100 * lo[0]).toFixed(1)} %, ${lo[1]}; ${(100 * hi[0]).toFixed(1)} %, ${hi[1]})`);
});

const perchKinds = (sim) => Object.keys(sim.B.KINDS).filter((k) => sim.B.KINDS[k].perch);
test('a perched bird\'s wings are the M itself: every posed vertex the wing model\'s own (no bump on it)', () => {
  let n = 0, worst = 0, at = ''; const T = new Float64Array(3 * NV);
  for (const size of CI_SIZES) for (let seed = 1; seed <= 3; seed++) {
    const sc = SCENES.perch(seed, size); sc.opt.dt = 1 / 60; sc.opt.draw = { data: null }; const sim = makeSim(sc.opt); sc.setup(sim);
    for (let k = 0; k < 20 * 60; k++) {
      sim.step(); if (k % 4) continue; const B = sim.B;
      for (const b of B.PERCHED) {
        const s = b.s, P = b.P; if (!s || b.st !== 'perch' || !P || s.seenF !== B.DF() || sim.t - P.tt < 1) continue;
        B.LB.geom(s.kind, s.P22, s.B3, T, 'this'); n++;
        for (let i = 0; i < 3 * NV; i++) { const d = Math.abs(T[i] - s.V46[i]); if (d > worst) { worst = d; at = `${size} ${seed} t ${sim.t.toFixed(2)} vertex ${i / 3 | 0}`; } }
      }
    }
  }
  console.log(`# settled perched frames ${n}: the largest move off the wing model's own vertex ${worst.toExponential(1)} span (${at})`);
  assert.ok(n > 500, 'too few settled perched frames');
  assert.ok(worst < 1e-9, `a perched vertex moved ${worst.toFixed(4)} span off the M (${at}): a body or head again`);
});
function silBars(P, T, sub = 3, s = null) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of P) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
  const Q = s && s.bodyOk && s.bodyG > 0 ? s.BT : null; let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9;
  if (Q) for (let i = 0; i < 14; i++) { const r = Q[4 * i + 2]; bx0 = Math.min(bx0, Q[4 * i] - r); bx1 = Math.max(bx1, Q[4 * i] + r); by0 = Math.min(by0, Q[4 * i + 1] - r); by1 = Math.max(by1, Q[4 * i + 1] + r); }
  if (Q) { x0 = Math.min(x0, bx0); x1 = Math.max(x1, bx1); y0 = Math.min(y0, by0); y1 = Math.max(y1, by1); }
  const pad = 3, W = Math.ceil((x1 - x0 + 2 * pad) * sub), H = Math.ceil((y1 - y0 + 2 * pad) * sub), m = new Uint8Array(W * H), X = (q) => (q[0] - x0 + pad) * sub, Y = (q) => (q[1] - y0 + pad) * sub;
  for (let t = 0; t < T.length; t += 3) {
    const a = P[T[t]], b = P[T[t + 1]], c = P[T[t + 2]], ax = X(a), ay = Y(a), bx = X(b), by = Y(b), cx = X(c), cy = Y(c), d = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(d) < 1e-9) continue;
    for (let y = Math.max(0, Math.floor(Math.min(ay, by, cy))); y <= Math.min(H - 1, Math.ceil(Math.max(ay, by, cy))); y++) for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx))); x <= Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx))); x++) {
      const px = x + 0.5, py = y + 0.5, w0 = ((bx - px) * (cy - py) - (cx - px) * (by - py)) / d, w1 = ((cx - px) * (ay - py) - (ax - px) * (cy - py)) / d; if (w0 >= 0 && w1 >= 0 && w0 + w1 <= 1) m[y * W + x] = 1; }
  }
  if (Q) for (let y = Math.max(0, Math.floor((by0 - y0 + pad) * sub)); y <= Math.min(H - 1, Math.ceil((by1 - y0 + pad) * sub)); y++) for (let x = Math.max(0, Math.floor((bx0 - x0 + pad) * sub)); x <= Math.min(W - 1, Math.ceil((bx1 - x0 + pad) * sub)); x++)
    if (!m[y * W + x] && bodyDist(Q, (x + 0.5) / sub + x0 - pad, (y + 0.5) / sub + y0 - pad) <= 0) m[y * W + x] = 1;
  let n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, mx0 = 1e9, mx1 = -1e9, my0 = 1e9, my1 = -1e9;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y * W + x]) { n++; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; mx0 = Math.min(mx0, x); mx1 = Math.max(mx1, x); my0 = Math.min(my0, y); my1 = Math.max(my1, y); }
  if (!n) return null;
  const cxx = sxx / n - (sx / n) ** 2, cyy = syy / n - (sy / n) ** 2, cxy = sxy / n - (sx / n) * (sy / n);
  const axis = 0.5 * Math.atan2(2 * cxy, cxx - cyy) * 180 / Math.PI, hl = (my1 - my0 + 1) / (mx1 - mx0 + 1);
  const r = sub, D = []; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r) D.push([dx, dy]);
  const er = new Uint8Array(W * H), op = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!m[y * W + x]) continue; let ok = 1; for (const [dx, dy] of D) { const u = x + dx, v = y + dy; if (u < 0 || v < 0 || u >= W || v >= H || !m[v * W + u]) { ok = 0; break; } } er[y * W + x] = ok; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (er[y * W + x]) for (const [dx, dy] of D) { const u = x + dx, v = y + dy; if (u >= 0 && v >= 0 && u < W && v < H) op[v * W + u] = 1; }
  let kept = 0; for (let i = 0; i < W * H; i++) if (m[i] && op[i]) kept++;
  const seen = new Uint8Array(W * H); let thin = 0;
  for (let i = 0; i < W * H; i++) { if (!m[i] || op[i] || seen[i]) continue;
    const st = [i], pts = []; seen[i] = 1;
    while (st.length) { const j = st.pop(), x = j % W, y = (j / W) | 0; pts.push([x, y]); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const u = x + dx, v = y + dy, k = v * W + u; if (u >= 0 && v >= 0 && u < W && v < H && m[k] && !op[k] && !seen[k]) { seen[k] = 1; st.push(k); } } }
    if (pts.length < sub) continue;
    let a = 0, b = 0; for (const p of pts) { a += p[0]; b += p[1]; } a /= pts.length; b /= pts.length;
    let qxx = 0, qyy = 0, qxy = 0; for (const p of pts) { qxx += (p[0] - a) ** 2; qyy += (p[1] - b) ** 2; qxy += (p[0] - a) * (p[1] - b); }
    const th = 0.5 * Math.atan2(2 * qxy, qxx - qyy), ux = Math.cos(th), uy = Math.sin(th); let lo = 1e9, hi = -1e9; for (const p of pts) { const v = (p[0] - a) * ux + (p[1] - b) * uy; lo = Math.min(lo, v); hi = Math.max(hi, v); }
    if (Math.abs(90 - Math.abs(th * 180 / Math.PI)) <= 45) thin = Math.max(thin, (hi - lo + 1) / sub);
  }
  return { thin, axis, hl, solid: kept / n };
}
const SOLID = { swallow: 0.45 }, solidOf = (kind) => SOLID[kind] || 0.6;
const upOf = (r) => Math.abs(((r.axis % 180) + 270) % 180 - 90);
const UP_MIN = 40, UP_OWN = 10;
test('a perched bird stands at its own pitch on its letter: its long axis at least 40 deg from level and no flatter than its pitch less 10, and solid (every perched frame, 16 seeds)', () => {
  let n = 0, flat = 0, thin = 0; const W = { up: [90, ''], own: [90, ''], solid: [1, ''] };
  for (const cs of ['perch', 'drop', 'click']) for (const size of CI_SIZES) for (let seed = 1; seed <= 16; seed++) {
    const sc = SCENES[cs](seed, size); sc.opt.dt = 1 / 60; sc.opt.draw = { data: null }; const sim = makeSim(sc.opt); sc.setup(sim);
    for (let k = 0; k < 30 * 60; k++) {
      sim.step(); if (k % 3) continue; const B = sim.B;
      for (const b of B.PERCHED) {
        const s = b.s, P = b.P; if (!s || b.st !== 'perch' || !P || s.seenF !== B.DF() || !(s.spanPx > 4)) continue;
        const pts = []; for (let i = 0; i < NV; i++) pts.push([s.D46[2 * i], s.D46[2 * i + 1]]);
        const r = silBars(pts, B.LB.flexKind(b.kind).tri, 3, s); if (!r) continue; n++;
        const up = upOf(r), at = `${cs} ${size} ${seed} t ${sim.t.toFixed(2)} ${b.kind} yaw ${P.yaw.toFixed(0)}, ${(sim.t - P.tt).toFixed(2)} s down${P.act ? ' (' + P.act.k + ')' : ''}${P.leaving ? ' (leaving)' : ''}`;
        if (up < UP_MIN || up < s.ptY - UP_OWN) flat++; if (r.solid < solidOf(b.kind)) thin++;
        if (up < W.up[0]) W.up = [up, at + `, its pitch ${s.ptY.toFixed(0)}`]; if (up - s.ptY < W.own[0]) W.own = [up - s.ptY, at + `, its pitch ${s.ptY.toFixed(0)}`]; if (r.solid - solidOf(b.kind) < W.solid[0]) W.solid = [r.solid - solidOf(b.kind), at + ` ${(100 * r.solid).toFixed(0)} %`];
      }
    }
  }
  console.log(`# perched frames ${n}: the long axis under ${UP_MIN} deg from level or its pitch less ${UP_OWN} on ${flat} (the least ${W.up[0].toFixed(0)} deg, ${W.up[1]}; the most under its pitch ${(-W.own[0]).toFixed(1)} deg, ${W.own[1]}); under its solid share on ${thin} (the nearest ${W.solid[1]})`);
  assert.ok(n > 20000, `too few perched frames (${n})`);
  assert.equal(flat, 0, `${flat} perched frames lying flatter than ${UP_MIN} deg or its pitch less ${UP_OWN} (${W.up[0].toFixed(0)} deg, ${W.up[1]}; ${(-W.own[0]).toFixed(1)} under its pitch, ${W.own[1]})`);
  assert.equal(thin, 0, `${thin} perched frames less solid than their kind's share (${W.solid[1]})`);
});

const PT_SHARE = 0.03, PT_STEP = 1.6;
test('each perched bird its own pitch: about two in three 68-85 deg, one in four 45-60, the rest between, picked at the landing, now and then a shift of its weight over 0.3-0.6 s, eased, its feet still', () => {
  const sim0 = makeSim({}); sim0.step(); const B0 = sim0.B, cnt = { up: 0, lean: 0, mid: 0 };
  for (let k = 0; k < 4096; k++) { const b = { vK: k, P: {} }; B0.ptInit(b); cnt[b.P.ptB === B0.PT_UP ? 'up' : b.P.ptB === B0.PT_LEAN ? 'lean' : 'mid']++; }
  const sh = { up: cnt.up / 4096, lean: cnt.lean / 4096, mid: cnt.mid / 4096 };
  let perches = 0, out = 0, oAt = '', shifts = 0, dLo = 9, dHi = 0, gap = 1e9, gAt = '', step = 0, sAt = '', air = 0, aAt = '';
  for (const size of ['960x600', '390x844']) for (let seed = 1; seed <= 12; seed++) {
    const sc = SCENES.perch(seed, size); sc.opt.dt = 1 / 60; sc.opt.draw = { data: null }; const sim = makeSim(sc.opt); sc.setup(sim); const B = sim.B, last = new Map();
    for (let k = 0; k < 90 * 60; k++) {
      sim.step();
      for (const b of B.PERCHED) {
        const P = b.P, s = b.s; if (!P || b.st !== 'perch' || !P.ptB) continue;
        let L = last.get(P); if (!L) { last.set(P, L = { T: P.ptT, pv: NaN }); perches++; }
        const at = `${size} ${seed} t ${sim.t.toFixed(2)} ${b.kind}`, pn = B.ptNow(P, sim.t);
        if ((pn < P.ptB[0] - 1e-9 || pn > P.ptB[1] + 1e-9) && !(P.roOn && P.ptD === B.RO_IN && sim.t - P.ptT < P.ptD)) { out++; oAt = `${at} ${pn.toFixed(1)} in [${P.ptB}]`; }
        if (P.ptT !== L.T) { if (!(P.roOn && P.ptD === B.RO_IN)) { shifts++; dLo = Math.min(dLo, P.ptD); dHi = Math.max(dHi, P.ptD); if (L.T > P.tt + 1e-9 && P.ptT - L.T < gap) { gap = P.ptT - L.T; gAt = at; } } L.T = P.ptT; }
        if (s && s.seenF === B.DF()) {
          if (L.pv === L.pv && Math.abs(s.ptY - L.pv) > step) { step = Math.abs(s.ptY - L.pv); sAt = at; } L.pv = s.ptY;
          if (sim.t - P.ptT < P.ptD && P.li >= 0 && !P.hop && !(P.yawTo !== undefined && sim.t - P.yawT < P.yawD)) { const f = footAt(sim, b), y = B.surfY(B.ledges()[P.li].pts, f[0]); if (y === y && Math.abs(f[1] - y) > air) { air = Math.abs(f[1] - y); aAt = at; } }
        } else L.pv = NaN;
      }
    }
  }
  console.log(`# bands over every key: upright ${sh.up.toFixed(3)}, leaning ${sh.lean.toFixed(3)}, between ${sh.mid.toFixed(3)}; perches ${perches}: out of its band ${out}; shifts ${shifts}, ${dLo.toFixed(2)}-${dHi.toFixed(2)} s, the nearest ${gap.toFixed(1)} s apart (${gAt}); the drawn pitch at most ${step.toFixed(2)} deg a frame (${sAt}); its feet off its ledge in a shift at most ${air.toFixed(2)} px (${aAt})`);
  assert.ok(Math.abs(sh.up - 2 / 3) <= PT_SHARE && Math.abs(sh.lean - 1 / 4) <= PT_SHARE && Math.abs(sh.mid - 1 / 12) <= PT_SHARE, `the bands' shares ${sh.up.toFixed(3)} ${sh.lean.toFixed(3)} ${sh.mid.toFixed(3)}`);
  assert.ok(perches >= 60 && shifts >= 60, `too few perches or shifts (${perches}, ${shifts})`);
  assert.equal(out, 0, `a pitch out of its band (${oAt})`);
  assert.ok(dLo >= 0.3 - 1e-9 && dHi <= 0.6 + 1e-9, `a shift of weight ${dLo.toFixed(2)}-${dHi.toFixed(2)} s`);
  assert.ok(gap >= 6 - 1e-9, `two shifts ${gap.toFixed(2)} s apart (${gAt})`);
  assert.ok(step <= PT_STEP, `its drawn pitch jumped ${step.toFixed(2)} deg in a frame (${sAt})`);
  assert.ok(air <= 1, `its feet ${air.toFixed(2)} px off its ledge in a shift (${aAt})`);
});

const RO_SHARE = 0.03, RO_STEP = 0.09, RO_LEAP_ST = 0.05, RO_HEAD = 0.19, RO_SHOWS = 0.1, RO_SLOPE = 3;
test('a bird down a while roosts: one in four by day after 15-40 s, most at dusk and night, drawn in over 1.5 s and still, no look round, awake in 0.3 s before any turn, walk or leave, at once when startled', () => {
  const sh = {};
  for (const sky of ['noon', 'afterglow', 'moonlit']) {
    const sim0 = makeSim({ sky }); sim0.step(); const B0 = sim0.B; let n = 0, lo = 1e9, hi = -1e9;
    for (let k = 0; k < 4096; k++) { const b = { kind: 'gull', P: { li: 0, kind: 'link', ptK: k, stay: 0 } }; B0.roPlan(b); if (b.P.roAt) { n++; lo = Math.min(lo, b.P.roAt - sim0.t); hi = Math.max(hi, b.P.roAt - sim0.t); } }
    sh[sky] = [n / 4096, lo, hi];
  }
  let slope = 0, shows = 1e9, rhead = 0;
  { const sim1 = makeSim({}); sim1.step(); const down = (d) => Math.atan2(d.K[4] - d.K[1], d.K[3] - d.K[0]) * 180 / Math.PI;
    for (const kind of ['gull', 'crow', 'swallow', 'finch']) { const d = sim1.B.bodyDef(kind, 1), a = sim1.B.bodyDef(kind); slope = Math.max(slope, Math.abs(down(d) - down(a))); shows = Math.min(shows, (Math.hypot(d.K[3], d.K[4]) + d.K[5] - d.S[2]) / d.S[2]); rhead = Math.max(rhead, 2 * d.S[2] / d.L); } }
  const M = { perches: 0, roosts: 0, inLo: 9, inHi: 0, outHi: 0, oAt: '', stHi: 0, startles: 0, turnRo: 0, walkRo: 0, leapRo: 0, rAt: '', looks: 0, shifts: 0, step: 0, sAt: '' };
  for (const sky of ['noon', 'moonlit']) for (const size of ['960x600', '390x844']) for (let seed = 1; seed <= 12; seed++) {
    const sc = SCENES.perch(seed, size); sc.opt.dt = 1 / 60; sc.opt.draw = { data: null }; sc.opt.sky = sky; const sim = makeSim(sc.opt); sc.setup(sim); const B = sim.B, last = new Map();
    for (let k = 0; k < 90 * 60; k++) {
      sim.step(); const T = sim.t;
      for (const b of B.BIRDS) {
        const P = b.P, s = b.s; let L = last.get(b);
        if (L && (b.st !== 'perch' || P !== L.P)) {
          if (L.ro > (L.st0 >= 0 ? RO_LEAP_ST : 1e-9)) { M.leapRo++; M.rAt = `${sky} ${size} ${seed} t ${T.toFixed(2)} leapt at ${L.ro.toFixed(3)} (${L.why})`; }
          if (L.st0 >= 0) M.stHi = Math.max(M.stHi, (L.up >= 0 ? L.up : T) - L.st0); last.delete(b); L = null;
        }
        if (!P || b.st !== 'perch' || P.li < 0) continue;
        if (!L) { last.set(b, L = { P, ro: 0, in0: -1, in1: -1, out0: -1, hd: P.hd1, pt: P.ptT, yawT: P.yawT, walk: P.walk, st0: -1, up: -1, roosted: false, sn: false }); M.perches++; }
        const ro = s && s.seenF === B.DF() ? s.roY : B.roNow(P, T), at = `${sky} ${size} ${seed} t ${T.toFixed(2)}`;
        if (ro > 0 && L.in0 < 0) L.in0 = T; if (ro >= 1 - 1e-9 && L.in1 < 0) { L.in1 = T; M.inLo = Math.min(M.inLo, T - L.in0); M.inHi = Math.max(M.inHi, T - L.in0); if (!L.roosted) { L.roosted = true; M.roosts++; } }
        if (L.in1 >= 0 && ro < 1 - 1e-9 && L.out0 < 0) L.out0 = T; if (L.out0 >= 0 && ro <= 1e-9 && !L.outDone) { L.outDone = true; if (!P.leaving || P.leaving.why !== 'startle') { M.outHi = Math.max(M.outHi, T - L.out0); M.oAt = at; } }
        if (P.roOn && P.hd1 !== L.hd) M.looks++; L.hd = P.hd1;
        if (P.roOn && P.ptT !== L.pt && Math.abs(P.ptT - P.roT) > 1e-9) M.shifts++; L.pt = P.ptT;
        if (P.yawT !== L.yawT) { if (ro > 1e-9) { M.turnRo++; M.rAt = `${at} turned at ${ro.toFixed(3)}`; } L.yawT = P.yawT; }
        if (P.walk && T >= P.walk.t0 && L.walk !== P.walk) { if (ro > 1e-9) { M.walkRo++; M.rAt = `${at} walked at ${ro.toFixed(3)}`; } L.walk = P.walk; }
        if (!P.leaving && Math.abs(ro - L.ro) > M.step) { M.step = Math.abs(ro - L.ro); M.sAt = at; }
        if (P.leaving && P.leaving.why === 'startle' && L.st0 < 0) { L.st0 = T; M.startles++; } if (L.st0 >= 0 && ro <= 1e-9 && L.up < 0) L.up = T;
        L.ro = ro; L.why = P.leaving ? P.leaving.why : '';
        if (seed % 2 && L.in1 >= 0 && T - L.in1 > 3 && !P.leaving && !L.sn) { L.sn = true; B.leave(b, 'startle'); }
      }
    }
  }
  console.log(`# roosting chosen, over every key: day ${sh.noon[0].toFixed(3)}, afterglow ${sh.afterglow[0].toFixed(3)}, moon ${sh.moonlit[0].toFixed(3)}, ${sh.noon[1].toFixed(1)}-${sh.noon[2].toFixed(1)} s down; its head ${rhead.toFixed(3)} of its length across at most, its beak past its head by ${shows.toFixed(2)} of its radius and its slope within ${slope.toFixed(1)} deg of the awake beak's`);
  console.log(`# perches ${M.perches}, roosted ${M.roosts}: drawn in over ${M.inLo.toFixed(2)}-${M.inHi.toFixed(2)} s, awake again in ${M.outHi.toFixed(2)} s at most (${M.oAt}); startled ${M.startles}, awake in ${M.stHi.toFixed(3)} s; roosting at a turn ${M.turnRo}, a walk ${M.walkRo}, a leap ${M.leapRo} (${M.rAt}); looks round roosting ${M.looks}, shifts of weight ${M.shifts}; its share at most ${M.step.toFixed(3)} a frame (${M.sAt})`);
  assert.ok(Math.abs(sh.noon[0] - 0.25) <= RO_SHARE, `by day ${sh.noon[0].toFixed(3)} roost`);
  assert.ok(sh.afterglow[0] >= 0.75 && sh.moonlit[0] >= 0.75, `at dusk and night ${sh.afterglow[0].toFixed(3)}, ${sh.moonlit[0].toFixed(3)} roost`);
  assert.ok(sh.noon[1] >= 15 - 1e-9 && sh.noon[2] <= 40 + 1e-9, `roosting ${sh.noon[1].toFixed(1)}-${sh.noon[2].toFixed(1)} s down`);
  assert.ok(rhead <= RO_HEAD, `a roosting head ${rhead.toFixed(3)} of its length across`);
  assert.ok(shows >= RO_SHOWS, `a roosting beak inside its head (${shows.toFixed(2)} of its radius past it)`);
  assert.ok(slope <= RO_SLOPE, `a roosting beak's slope ${slope.toFixed(1)} deg off the awake beak's`);
  assert.ok(M.roosts >= 20 && M.startles >= 5, `too few roosts or startles (${M.roosts}, ${M.startles})`);
  assert.ok(M.inLo >= 1.4 && M.inHi <= 1.6, `drawn in over ${M.inLo.toFixed(2)}-${M.inHi.toFixed(2)} s`);
  assert.ok(M.outHi <= 0.3 + 1 / 60 + 1e-9, `awake in ${M.outHi.toFixed(2)} s (${M.oAt})`);
  assert.ok(M.stHi <= 0.12 + 1 / 60 + 1e-9, `startled, awake in ${M.stHi.toFixed(3)} s`);
  assert.equal(M.turnRo + M.walkRo + M.leapRo, 0, `roosting at a turn, a walk or a leap (${M.rAt})`);
  assert.equal(M.looks, 0, `${M.looks} looks round while roosting`);
  assert.equal(M.shifts, 0, `${M.shifts} shifts of weight while roosting`);
  assert.ok(M.step <= RO_STEP, `its roost's share ${M.step.toFixed(3)} in a frame (${M.sAt})`);
});

test('the stretch stands up as the bird does: asked to stretch at every 10 deg of yaw, on a link it stretches facing any way, on the name never', () => {
  let asked = 0, stretched = 0, n = 0, bad = 0; const W = { up: [90, ''], solid: [1, ''] }, miss = [];
  for (const size of CI_SIZES) for (const where of ['name', 'link']) for (let yaw = 0; yaw < 360; yaw += 10) {
    const sc = SCENES.perch(2, size); sc.opt.dt = 1 / 60; sc.opt.draw = { data: null }; const sim = makeSim(sc.opt); sim.run(0.5);
    const F = sim.flock(sim.ahead(40, 0.6, 6), 'single', 'gull', 1, sim.heading()), b = F.lead;
    let P = null; for (let k = 0; k < 4000 && !(P && P.kind === where); k++) P = sim.B.pickLedge(b, b.r);
    assert.ok(P && P.kind === where, `${size}: no ${where} ledge`);
    sim.B.startApproach(b, P, 0); sim.step(); for (let i = 0; i < 3; i++) b.p[i] = P.at[i]; sim.B.touchDown(b, sim.C);
    for (let k = 0; k < 60; k++) { b.P.act = null; b.P.walk = null; b.P.nextAct = 1e9; b.P.rz = 0; sim.step(); }
    assert.equal(b.st, 'perch', `${size} ${where}: not perched`); const Q = b.P; Q.stay = Infinity;
    Q.yaw = Q.yaw0 = Q.yawTo = yaw; Q.yawT = sim.t - 1; Q.yawD = 0; Q.tt = sim.t - 21; Q.sw = 0; Q.act = null; Q.walk = null; Q.nextAct = 1e9; asked++;
    let did = false;
    for (let k = 0; k < 2 * 60; k++) {
      Q.nextAct = 1e9; sim.step(); const B = sim.B, s = b.s; if (Q.act && Q.act.k === 'wings') did = true;
      if (!s || b.st !== 'perch' || s.seenF !== B.DF() || !(s.spanPx > 4)) continue;
      const pts = []; for (let i = 0; i < NV; i++) pts.push([s.D46[2 * i], s.D46[2 * i + 1]]);
      const r = silBars(pts, B.LB.flexKind(b.kind).tri, 3, s); if (!r) continue; n++;
      const up = upOf(r), at = `${size} ${where} yaw ${yaw}${Q.act ? ' (' + Q.act.k + ' ' + ((sim.t - Q.act.t0) / Q.act.T).toFixed(2) + ')' : ''}`;
      if (up < 55 || r.solid < solidOf(b.kind)) bad++;
      if (up < W.up[0]) W.up = [up, at]; if (r.solid < W.solid[0]) W.solid = [r.solid, at];
    }
    const want = where !== 'name';
    if (did) stretched++; if (did && !want) miss.push(`${size} ${where} yaw ${yaw}: stretched on the name`); if (want && !did) miss.push(`${size} ${where} yaw ${yaw}: never stretched`);
  }
  console.log(`# asked ${asked}: stretched ${stretched}; frames ${n}: under a bar ${bad} (the long axis at least ${W.up[0].toFixed(0)} deg from level, ${W.up[1]}; solid at least ${(100 * W.solid[0]).toFixed(0)} %, ${W.solid[1]})`);
  assert.deepEqual(miss, [], miss.slice(0, 4).join('; '));
  assert.ok(stretched >= CI_SIZES.length * 36 && n > 4 * 36 * 60, `too few stretches or frames (${stretched}, ${n})`);
  assert.equal(bad, 0, `${bad} frames under a bar (axis ${W.up[0].toFixed(0)} deg from level, ${W.up[1]}; solid ${(100 * W.solid[0]).toFixed(0)} %, ${W.solid[1]})`);
});

function instCorner(s) {
  let x0 = 1e9, y0 = 1e9; for (let i = 0; i < NV; i++) { x0 = Math.min(x0, s.D46[2 * i]); y0 = Math.min(y0, s.D46[2 * i + 1]); }
  if (s.bodyOk && s.bodyG > 0) for (let i = 0; i < 14; i++) { const r = s.BT[4 * i + 2]; x0 = Math.min(x0, s.BT[4 * i] - r); y0 = Math.min(y0, s.BT[4 * i + 1] - r); }
  return Math.fround(x0) + ',' + Math.fround(y0);
}
function hullD(px, py, ax, ay, ra, bx, by, rb) {
  const ex = bx - ax, ey = by - ay, h = Math.hypot(ex, ey);
  if (h <= Math.abs(ra - rb) + 1e-4) return Math.min(Math.hypot(px - ax, py - ay) - ra, Math.hypot(px - bx, py - by) - rb);
  const ux = ex / h, uy = ey / h, qx = Math.abs((px - ax) * -uy + (py - ay) * ux), qy = (px - ax) * ux + (py - ay) * uy, bb = (ra - rb) / h, aa = Math.sqrt(1 - bb * bb), k = -bb * qx + aa * qy;
  return k < 0 ? Math.hypot(qx, qy) - ra : k > aa * h ? Math.hypot(qx, qy - h) - rb : aa * qx + bb * qy - ra;
}
function bodyDist(Q, px, py, noBeak) {
  let d = Infinity; const P = (i) => [Q[4 * i], Q[4 * i + 1], Q[4 * i + 2], Q[4 * i + 3]];
  for (let i = 0; i < 8; i++) { const a = P(i), b = P(i + 1); d = Math.min(d, hullD(px, py, a[0], a[1], a[2], b[0], b[1], b[2])); }
  const T0 = P(9), T1 = P(10), T2 = P(11), tl = Math.max(Math.hypot(T2[0] - T0[0], T2[1] - T0[1]), 1e-3), tx = (T2[0] - T0[0]) / tl, ty = (T2[1] - T0[1]) / tl;
  const tu = (px - T0[0]) * tx + (py - T0[1]) * ty, tv = (px - T0[0]) * -ty + (py - T0[1]) * tx, u1 = Math.min(Math.max((T1[0] - T0[0]) * tx + (T1[1] - T0[1]) * ty, 1e-3), tl - 1e-3), tc = Math.min(Math.max(tu, 0), tl);
  const hh = tc < u1 ? T1[2] + (T0[2] - T1[2]) * (1 - tc / u1) ** 2 : T1[2] + (T2[2] - T1[2]) * ((tc - u1) / (tl - u1)) ** 1.6;
  const rcn = Math.min(T0[3], 0.5 * hh), cx = tu - (tl - rcn), cy = Math.abs(tv) - (hh - rcn);
  let dt = Math.max(Math.hypot(Math.max(cx, 0), Math.max(cy, 0)) + Math.min(Math.max(cx, cy), 0) - rcn, -tu);
  if (T1[3] > 0) { const nk = T1[3] / Math.max(0.6 * T2[2], 1e-3); dt = Math.max(dt, -((tl - tu) - T1[3] + Math.abs(tv) * nk) / Math.sqrt(1 + nk * nk)); }
  const K0 = P(12), K1 = P(13);
  return noBeak ? Math.min(d, dt) : Math.min(d, dt, hullD(px, py, K0[0], K0[1], K0[2], K1[0], K1[1], K1[2]));
}
function silBody(s, T, R, noBeak, tf, pen) {
  const D = s.D46, bo = s.bodyOk && s.bodyG > 0, Q = s.BT; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < NV; i++) { x0 = Math.min(x0, D[2 * i]); x1 = Math.max(x1, D[2 * i]); y0 = Math.min(y0, D[2 * i + 1]); y1 = Math.max(y1, D[2 * i + 1]); }
  if (bo) for (let i = 0; i < 14; i++) { const r = Q[4 * i + 2]; x0 = Math.min(x0, Q[4 * i] - r); x1 = Math.max(x1, Q[4 * i] + r); y0 = Math.min(y0, Q[4 * i + 1] - r); y1 = Math.max(y1, Q[4 * i + 1] + r); }
  const pd = 2 + (pen ? s.floorPx : 0); x0 -= pd; y0 -= pd; x1 += pd; y1 += pd;
  const W = Math.ceil((x1 - x0) * R), H = Math.ceil((y1 - y0) * R), m = new Uint8Array(W * H), bd = bo ? new Float32Array(W * H) : null;
  for (let t = 0; t < T.length; t += 3) {
    const v = [T[t], T[t + 1], T[t + 2]].map((i) => [(D[2 * i] - x0) * R, (D[2 * i + 1] - y0) * R]), [[ax, ay], [bx, by], [cx, cy]] = v, d = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(d) < 1e-12) continue;
    for (let y = Math.max(0, Math.floor(Math.min(ay, by, cy))); y <= Math.min(H - 1, Math.ceil(Math.max(ay, by, cy))); y++) for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx))); x <= Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx))); x++) {
      const px = x + 0.5, py = y + 0.5, w0 = ((bx - px) * (cy - py) - (cx - px) * (by - py)) / d, w1 = ((cx - px) * (ay - py) - (ax - px) * (cy - py)) / d; if (w0 >= 0 && w1 >= 0 && w0 + w1 <= 1) m[y * W + x] = !tf || !bo || s.NEAR[tf[t / 3]] > 0.5 ? 1 : m[y * W + x] || 3; }
  }
  if (bo) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = bd[y * W + x] = bodyDist(Q, x0 + (x + 0.5) / R, y0 + (y + 0.5) / R, noBeak); if (v <= 0 && m[y * W + x] !== 1) m[y * W + x] = 2; }
  for (let i = 0; i < W * H; i++) if (m[i] === 3) m[i] = 1;
  if (pen) {
    const hw = 0.5 * s.floorPx, P = pen.map((i) => [D[2 * i], D[2 * i + 1]]);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const px = x0 + (x + 0.5) / R, py = y0 + (y + 0.5) / R;
      for (let i = 0; i < 6; i++) { const [ax, ay] = P[i], bx = P[i + 1][0] - ax, by = P[i + 1][1] - ay, h = Math.min(1, Math.max(0, ((px - ax) * bx + (py - ay) * by) / Math.max(bx * bx + by * by, 1e-12))); if (Math.hypot(px - ax - bx * h, py - ay - by * h) <= hw) { m[y * W + x] = 1; break; } }
    }
  }
  return { m, W, H, bd };
}
function widthProfile({ m, W, H }, extra = 0, N = 20) {
  let n = 0, mx = 0, my = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y * W + x]) { n++; mx += x; my += y; }
  mx /= n; my /= n; let sxx = 0, syy = 0, sxy = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y * W + x]) { const dx = x - mx, dy = y - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
  const th = 0.5 * Math.atan2(2 * sxy, sxx - syy); let ux = Math.cos(th), uy = Math.sin(th); if (uy < 0) { ux = -ux; uy = -uy; }
  let t0 = Infinity, t1 = -Infinity; const pts = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y * W + x]) { const t = (x + 0.5 - mx) * ux + (y + 0.5 - my) * uy; pts.push([t, -(x + 0.5 - mx) * uy + (y + 0.5 - my) * ux]); t0 = Math.min(t0, t - 0.5); t1 = Math.max(t1, t + 0.5); }
  const L = (t1 - t0) / (1 + extra), lo = Array(N).fill(Infinity), hi = Array(N).fill(-Infinity);
  for (const [t, s] of pts) { const u = t1 - t, k = Math.min(N - 1, Math.floor(u / L * N)); if (Math.abs(u - (k + 0.5) * L / N) > 0.75) continue; lo[k] = Math.min(lo[k], s - 0.5); hi[k] = Math.max(hi[k], s + 0.5); }
  return lo.map((v, k) => (hi[k] > v ? (hi[k] - v) / L : 0));
}
function axisCells({ m, W, H }) {
  let n = 0, mx = 0, my = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y * W + x]) { n++; mx += x; my += y; }
  mx /= n; my /= n; let sxx = 0, syy = 0, sxy = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y * W + x]) { const dx = x - mx, dy = y - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
  const th = 0.5 * Math.atan2(2 * sxy, sxx - syy); let ux = Math.cos(th), uy = Math.sin(th); if (uy < 0) { ux = -ux; uy = -uy; }
  let t0 = Infinity, t1 = -Infinity; const pts = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y * W + x]) { const t = (x + 0.5 - mx) * ux + (y + 0.5 - my) * uy; pts.push([t, -(x + 0.5 - mx) * uy + (y + 0.5 - my) * ux]); t0 = Math.min(t0, t - 0.5); t1 = Math.max(t1, t + 0.5); }
  return { pts: pts.map(([t, c]) => [t1 - t, c]), L: t1 - t0, ux, uy };
}
function tailNotch(S, extra = 0) {
  const A = axisCells(S), e = new Map();
  for (const [u, c] of A.pts) { const k = Math.round(c); e.set(k, Math.max(e.has(k) ? e.get(k) : -Infinity, u)); }
  const v = [...e.keys()].sort((a, b) => a - b).map((k) => e.get(k)), n = v.length, lm = Array(n), rm = Array(n);
  let a = -Infinity; for (let i = 0; i < n; i++) { lm[i] = a; a = Math.max(a, v[i]); } a = -Infinity; for (let i = n - 1; i >= 0; i--) { rm[i] = a; a = Math.max(a, v[i]); }
  let d = 0; for (let i = 0; i < n; i++) d = Math.max(d, Math.min(lm[i], rm[i]) - v[i]);
  return d / (A.L / (1 + extra));
}
function napeBump(S, D) {
  const A = axisCells(S), side = Math.sign((D[20] - D[16]) * -A.uy + (D[21] - D[17]) * A.ux), N = 50, b = Array(N).fill(-Infinity);
  for (const [u, c] of A.pts) { const k = Math.min(N - 1, Math.floor(u / A.L * N)); b[k] = Math.max(b[k], side * c); }
  let ub = 15; for (let k = 15; k < 38; k++) if (b[k] > b[ub]) ub = k;
  let h = 0; for (let k = 0; k < ub; k++) { let lo = b[k]; for (let j = k + 1; j <= ub && b[j] < b[k]; j++) lo = Math.min(lo, b[j]); h = Math.max(h, b[k] - lo); }
  return h / A.L;
}
function skyHoles({ m, W, H }) {
  const g = Uint8Array.from(m, (v) => (v ? 1 : 0)), q = [0]; g[0] = 2;
  while (q.length) { const v = q.pop(), x = v % W, y = (v - x) / W; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + dx, w = y + dy; if (u >= 0 && u < W && w >= 0 && w < H && !g[w * W + u]) { g[w * W + u] = 2; q.push(w * W + u); } } }
  let h = 0; for (let i = 0; i < W * H; i++) if (!g[i]) h++; return h;
}
const REF_PITCH = 71;
function settledAt(kind, size, where, yaws, f) {
  const sc = SCENES.perch(2, size); sc.opt.dt = 1 / 60; sc.opt.draw = { data: null }; const sim = makeSim(sc.opt); sim.run(0.5);
  const b = sim.flock(sim.ahead(40, 0.6, 6), 'single', kind, 1, sim.heading()).lead;
  let P = null, li = -1;
  if (where === 'link') { const L = sim.B.ledges(); let bd = Infinity; L.forEach((q, i) => { if (q.kind === 'link' && Math.abs(q.x - sim.W / 2) < bd) { bd = Math.abs(q.x - sim.W / 2); li = i; } }); }
  for (let k = 0; k < 6000 && !(P && P.kind === where && (li < 0 || P.li === li)); k++) P = sim.B.pickLedge(b, b.r, li < 0 ? undefined : 'link');
  assert.ok(P && P.kind === where, `${size}: no ${where} ledge`);
  sim.B.startApproach(b, P, 0); sim.step(); for (let i = 0; i < 3; i++) b.p[i] = P.at[i]; sim.B.touchDown(b, sim.C);
  for (let k = 0; k < 60; k++) { b.P.act = null; b.P.walk = null; b.P.nextAct = 1e9; b.P.rz = 0; sim.step(); }
  const Q = b.P; Q.stay = Infinity;
  Q.ptB = [REF_PITCH, REF_PITCH]; Q.pt0 = Q.pt1 = REF_PITCH; Q.ptD = 0; Q.ptNext = 1e9; Q.roAt = 0;
  for (const yaw of yaws) {
    Q.yaw = Q.yaw0 = Q.yawTo = yaw; Q.yawT = sim.t - 1; Q.yawD = 0; Q.sw = 0; Q.hd0 = Q.hd1 = sim.B.headPick(b, yaw); Q.hdD = 0; Q.hdNext = 1e9;
    for (let k = 0; k < 3; k++) { Q.act = null; Q.walk = null; Q.nextAct = 1e9; Q.rz = 0; sim.step(); }
    f(b, sim);
  }
}
const PHOTO_20 = [0.13, 0.16, 0.17, 0.22, 0.31, 0.35, 0.37, 0.36, 0.36, 0.35, 0.33, 0.33, 0.32, 0.30, 0.25, 0.21, 0.21, 0.22, 0.22, 0.22], HEAD_W = 0.19, BEAK_SHOWS = 0.1;
const BEHIND_WINGS = 0.53, BEFORE_BODY = 0.7;
const PROFILE_OFF = { gull: 0.035, crow: 0.034, swallow: 0.052, finch: 0.030 }, WIDEST = [0.3, 0.55], TAIL_EVEN = 0.044;
const TAIL_NOTCH = 0.02, NAPE_HUMP = 0.01;
function apartCells({ m, W, H }) {
  const seen = new Uint8Array(W * H), q = []; for (let i = 0; i < W * H; i++) if (m[i] === 1) { seen[i] = 1; q.push(i); }
  while (q.length) { const v = q.pop(), x = v % W, y = (v - x) / W; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + dx, w = y + dy; if (u >= 0 && u < W && w >= 0 && w < H && !seen[w * W + u] && m[w * W + u] === 2) { seen[w * W + u] = 1; q.push(w * W + u); } } }
  let n = 0; for (let i = 0; i < W * H; i++) if (m[i] === 2 && !seen[i]) n++; return n;
}
function eyeSide(s) {
  const B = s.B, ex = -s.body[0], ey = -s.body[1], ez = -s.body[2], eY = ex * B[3] + ey * B[4] + ez * B[5], eZ = ex * B[6] + ey * B[7] + ez * B[8];
  return eZ / (Math.hypot(eY, eZ) || 1);
}
test('a perched bird is its own wings folded round its breast: at every 15 deg of yaw its outline the photo\'s birds, no sky enclosed, nearly all wings from behind and its breast between them from before, its head never apart, its beak showing', () => {
  let n = 0, head = 0, hdAt = '', holes = 0, hAt = '', apart = 0, aAt = '', beak = Infinity, bAt = '', back = 1, kAt = '', front = 1, fAt = '', notch = 0, nAt = '', nape = 0, pAt = ''; const yaws = []; for (let y = 0; y < 360; y += 15) yaws.push(y);
  const prof = {}, sim0 = makeSim({}); sim0.step();
  for (const kind of perchKinds(sim0)) for (const size of ['960x600', '390x844']) for (const where of ['name', 'link']) settledAt(kind, size, where, yaws, (b, sim) => {
    const s = b.s, B = sim.B, T = B.LB.flexKind(b.kind).tri, ya = `${kind} ${size} ${where} yaw ${b.P.yaw}, its head ${b.P.hd1.toFixed(0)}`;
    assert.ok(s && s.seenF === B.DF() && s.bodyOk && s.bodyG === 1, `${ya}: no body drawn`);
    const K = B.LB.flexKind(b.kind), ex = (B.BODY.kinds[kind] || {}).tail || 0, w = widthProfile(silBody(s, T, 140 / s.spanPx, true, null, K.chain), ex); n++;
    (prof[kind] || (prof[kind] = PHOTO_20.map(() => []))).forEach((a, k) => a.push(w[k]));
    const hw = Math.max(w[0], w[1], w[2]); if (hw > head) { head = hw; hdAt = ya; }
    const S = silBody(s, T, 2, false, K.tf), SP = silBody(s, T, 2, false, K.tf, K.chain), h = skyHoles(S); if (h > holes) { holes = h; hAt = ya; }
    const S8 = silBody(s, T, 8, true, K.tf, K.chain), nt = tailNotch(S8, ex); if (nt > notch) { notch = nt; nAt = ya; }
    if (Math.abs(eyeSide(s)) <= Math.SQRT1_2) { const nb = napeBump(S8, s.D46); if (nb > nape) { nape = nb; pAt = ya; } }
    const ap = apartCells(SP); if (ap > apart) { apart = ap; aAt = ya; }
    const share = (X) => { let nw = 0, nb = 0; for (const v of X.m) if (v === 1) nw++; else if (v === 2) nb++; return nw / (nw + nb); }, ez = eyeSide(s);
    if (ez > Math.SQRT1_2) { const sw = share(SP); if (sw < back) { back = sw; kAt = ya; } }
    if (ez < -Math.SQRT1_2) { const sb = 1 - share(S); if (sb < front) { front = sb; fAt = ya; } }
    const Q = s.BT, e = (Math.hypot(Q[52] - Q[0], Q[53] - Q[1]) + Q[54] - Q[2]) / Q[2]; if (e < beak) { beak = e; bAt = ya; }
  });
  const med = (a) => { const v = [...a].sort((x, y) => x - y), h = v.length >> 1; return v.length % 2 ? v[h] : 0.5 * (v[h - 1] + v[h]); }, off = {}, widest = {}, even = {};
  console.log(`# the photos: width over length by twentieths, the median ${PHOTO_20.map((v) => v.toFixed(2)).join(' ')}`);
  for (const k in prof) {
    const M = prof[k].map(med); let o = 0, oj = 0, wi = 0; M.forEach((v, j) => { if (Math.abs(v - PHOTO_20[j]) > o) { o = Math.abs(v - PHOTO_20[j]); oj = j; } if (v > M[wi]) wi = j; });
    off[k] = { d: o, at: oj + 1 }; widest[k] = (wi + 0.5) / 20; const tl = M.slice(15); even[k] = Math.max(...tl) - Math.min(...tl);
    console.log(`# ${k}: the median of its birds ${M.map((v) => v.toFixed(2)).join(' ')}; off the photos' ${o.toFixed(3)} at most (its ${oj + 1}th twentieth), widest at ${widest[k].toFixed(3)}, its tail's five ${even[k].toFixed(3)} apart`);
  }
  console.log(`# ${n} settled perched birds: its head at most ${head.toFixed(3)} of its length across (${hdAt}); sky enclosed ${holes} cells (${hAt}); seen from behind its wings at least ${back.toFixed(2)} of it (${kAt}), from before its breast and head ${front.toFixed(2)} (${fAt}); its body apart from its wings ${apart} cells (${aAt}); its beak past its head ${beak.toFixed(2)} of its radius (${bAt})`);
  console.log(`# its tail's notch at most ${notch.toFixed(4)} of its length (${nAt}); side on, its nape's line falling after a hump ${nape.toFixed(4)} (${pAt})`);
  assert.ok(n >= 4 * 2 * 2 * 24, `too few (${n})`);
  assert.ok(head <= HEAD_W, `its head ${head.toFixed(3)} of its length across (${hdAt}), past ${HEAD_W}`);
  assert.ok(notch <= TAIL_NOTCH, `its tail notched ${notch.toFixed(4)} of its length, two legs (${nAt})`);
  assert.ok(nape <= NAPE_HUMP, `a second hump on its nape, ${nape.toFixed(4)} of its length (${pAt})`);
  for (const k in off) assert.ok(off[k].d <= PROFILE_OFF[k], `a perched ${k}'s median ${off[k].d.toFixed(3)} of its length off the photos' at its ${off[k].at}th twentieth, its pin ${PROFILE_OFF[k]}`);
  for (const k in widest) assert.ok(widest[k] >= WIDEST[0] && widest[k] <= WIDEST[1], `a perched ${k} widest ${widest[k].toFixed(3)} of its length from its crown, not within ${WIDEST}`);
  for (const k in even) assert.ok(even[k] <= TAIL_EVEN, `a perched ${k}'s tail not of even width: its last five twentieths ${even[k].toFixed(3)} of its length apart`);
  assert.equal(holes, 0, `sky enclosed by a perched bird: ${holes} cells (${hAt})`);
  assert.ok(back >= BEHIND_WINGS, `seen from behind, its wings only ${back.toFixed(2)} of it (${kAt})`);
  assert.ok(front >= BEFORE_BODY, `seen from before, its breast and head only ${front.toFixed(2)} of it (${fAt})`);
  assert.equal(apart, 0, `its body apart from its wings: ${apart} cells (${aAt})`);
  assert.ok(beak >= BEAK_SHOWS, `its beak hidden in its head: past it ${beak.toFixed(2)} of the head's radius (${bAt})`);
});

test('a perched bird\'s head turns off its body: within 75 deg, its beak off the eye\'s line, a quick look round now and then, never a jump', () => {
  let n = 0, looks = 0, step = 0, sAt = '', gap = Infinity, gAt = ''; const bad = [];
  for (const cs of ['perch', 'drop', 'click']) for (const size of ['960x600', '390x844']) for (let seed = 1; seed <= 6; seed++) {
    const sc = SCENES[cs](seed, size); sc.opt.dt = 1 / 60; sc.opt.draw = { data: null }; const sim = makeSim(sc.opt); const tags = sc.setup(sim) || []; const last = new Map();
    for (let k = 0; k < 30 * 60; k++) {
      if (sc.each) sc.each(sim, tags);
      sim.step(); const B = sim.B, DF = B.DF(), TD = B.TD();
      for (const b of B.PERCHED) {
        const s = b.s, P = b.P; if (!s || !P || b.st !== 'perch' || s.seenF !== DF || P.leaving) { last.delete(b); continue; }
        const th = s.headY, at = `${cs} ${size} ${seed} t ${sim.t.toFixed(2)} ${b.kind} yaw ${P.yaw.toFixed(0)} head ${th.toFixed(1)}`; n++;
        if (!(Math.abs(th) <= 75 + 1e-9)) bad.push(`${at}: past 75 deg`);
        if (TD - P.hdT >= P.hdD && TD - P.yawT >= P.yawD) { const h = (((P.yaw - th) % 180) + 180) % 180; if (h < 40 - 1e-6 || h > 140 + 1e-6) bad.push(`${at}: its beak ${h.toFixed(1)} deg off the eye's line`); }
        const q = last.get(b) || { th, hdT: P.hdT, look: -Infinity };
        if (P.hdT !== q.hdT && P.hdD > 0 && P.hdD === 0.15) { looks++; const g = P.hdT - q.look; if (g < gap) { gap = g; gAt = at; } q.look = P.hdT; }
        if (P.hdT !== q.hdT && !(P.hdD === 0.15 || P.hdD === P.yawD || P.hdD === 0)) bad.push(`${at}: its head turned over ${P.hdD} s`);
        if (Math.abs(th - q.th) > step) { step = Math.abs(th - q.th); sAt = at; }
        last.set(b, { th, hdT: P.hdT, look: q.look });
      }
    }
  }
  console.log(`# perched frames ${n}: looks round ${looks}, a bird's at least ${gap.toFixed(2)} s apart (${gAt}); its head's largest turn ${step.toFixed(1)} deg a frame (${sAt})`);
  assert.deepEqual(bad.slice(0, 5), []);
  assert.ok(n > 20000 && looks > 100, `too few perched frames or looks (${n}, ${looks})`);
  assert.ok(gap >= 2.5 + 0.15, `two looks ${gap.toFixed(2)} s apart (${gAt})`);
  assert.ok(step <= 26, `its head jumped ${step.toFixed(1)} deg in a frame (${sAt})`);
});

const FOLD_STEP = 0.2, LEAP_STEP = 0.3, LEAP_GONE = 0.24;
function tipRange(B, kind) {
  const G = new Float64Array(3 * NV), y = () => 0.5 * (Math.abs(G[49]) + Math.abs(G[88]));
  B.LB.geom(kind, B.PERCH.poses.flare, new Float64Array(3), G, 'this'); const a = y(); B.LB.geom(kind, B.foldOf(kind), new Float64Array(3), G, 'this'); return a - y();
}
test('the body is the wings\' fold: it grows as they close in the flare and goes in as they open on the leap, its size only, none in the air, all of it perched', () => {
  let n = 0, grow = 0, go = 0, stepL = 0, lAt = '', stepV = 0, vAt = '', tied = 0, tAt = ''; const bad = [], tipR = {}, kinds = {};
  const see = (sim, tag, last) => {
    const B = sim.B, DF = B.DF();
      for (const b of B.BIRDS) {
        const s = b.s; if (!s || s.seenF !== DF) { last.delete(b); continue; }
        const g = s.bodyOk ? s.bodyG : 0, leap = b.st !== 'perch' && b.st !== 'land' && B.TD() - b.lvT < 0.8, at = `${tag} t ${sim.t.toFixed(2)} ${b.kind} ${b.st}`; n++;
        if (leap) kinds[b.kind] = (kinds[b.kind] || 0) + 1;
        const tip = 0.5 * (Math.abs(s.F46[49]) + Math.abs(s.F46[88]));
        if (b.st === 'perch' && g !== 1) bad.push(`${at}: perched, its body ${g.toFixed(3)}`);
        if (b.st !== 'perch' && b.st !== 'land' && !leap && g !== 0) bad.push(`${at}: in the air, a body ${g.toFixed(3)}`);
        if (leap && B.TD() - b.lvT > LEAP_GONE && g !== 0) bad.push(`${at}: ${(B.TD() - b.lvT).toFixed(2)} s off its perch, its wings' fold gone from them, a body ${g.toFixed(3)}`);
        const q = last.get(b); last.set(b, { g, leap, tip, st: b.st });
        if (q === undefined) continue; const p = q.g;
        if (g > p) { grow++; if (b.st !== 'land' && b.st !== 'perch') bad.push(`${at}: grew out of a landing`); }
        if (g < p) { go++; if (!leap && !q.leap && !(b.st === 'land' && B.TD() - b.lvT < 0.8)) bad.push(`${at}: went in off the leap`); }
        if (b.st === 'land' && q.st === 'land') {
          if (Math.abs(g - p) > stepL) { stepL = Math.abs(g - p); lAt = at; }
          const TR = tipR[b.kind] || (tipR[b.kind] = tipRange(B, b.kind)), r = Math.abs(g - p) / Math.max(1e-9, 1.5 * Math.abs(tip - q.tip) / TR); if (Math.abs(g - p) > 1e-6 && r > tied) { tied = r; tAt = at; }
        }
        if (leap && q.leap && Math.abs(g - p) > stepV) { stepV = Math.abs(g - p); vAt = at; }
      }
  };
  for (const cs of ['drop', 'perch', 'click']) for (const size of ['960x600', '390x844']) for (let seed = 1; seed <= 6; seed++) {
    const sc = SCENES[cs](seed, size); sc.opt.dt = 1 / 60; sc.opt.draw = { data: null }; const sim = makeSim(sc.opt); const tags = sc.setup(sim) || []; const last = new Map();
    for (let k = 0; k < 26 * 60; k++) { if (sc.each) sc.each(sim, tags); sim.step(); see(sim, `${cs} ${size} ${seed}`, last); }
  }
  const sim0 = makeSim({}); sim0.step();
  for (const kind of perchKinds(sim0)) for (let seed = 1; seed <= 2; seed++) {
    const sc = SCENES.perch(seed, '960x600'); sc.opt.dt = 1 / 60; sc.opt.draw = { data: null }; const sim = makeSim(sc.opt); sim.run(0.5); const last = new Map();
    const b = sim.flock(sim.ahead(30 + 10 * seed, seed === 1 ? 0.6 : -0.6, 6), 'single', kind, 1, sim.heading()).lead;
    let Pn = null; for (let k = 0; k < 4000 && !(Pn && (Pn.kind === 'name' || Pn.kind === 'link')); k++) Pn = sim.B.pickLedge(b, b.r);
    if (!Pn || !(Pn.kind === 'name' || Pn.kind === 'link')) { bad.push(`${kind} ${seed}: no ledge`); continue; }
    sim.B.startApproach(b, Pn, 0);
    let tT = null, up = null;
    for (let k = 0; k < 60 * 60 && !(up !== null && sim.t > up + 1); k++) {
      sim.step(); see(sim, `${kind} ${seed}`, last);
      if (b.st === 'perch' && tT === null) tT = sim.t;
      if (tT !== null && up === null && sim.t > tT + 1) { if (b.st === 'perch') sim.B.leave(b, 'own'); up = sim.t; }
    }
    if (up === null) bad.push(`${kind} ${seed}: never down`);
  }
  console.log(`# drawn bird frames ${n}: the body growing on ${grow}, going in on ${go}; its largest step a frame landing ${stepL.toFixed(3)} (${lAt}), leaping ${stepV.toFixed(3)} (${vAt}); landing, its step over ease's steepest times its tips' at most ${tied.toFixed(3)} (${tAt}); leaping frames by kind ${JSON.stringify(kinds)}`);
  assert.deepEqual(bad.slice(0, 5), []);
  for (const k of perchKinds(sim0)) assert.ok(kinds[k] > 20, `no ${k}'s leap drawn (${JSON.stringify(kinds)})`);
  assert.ok(grow > 100 && go > 100, `too few frames of it growing or going in (${grow}, ${go})`);
  assert.ok(tied <= 1.001, `the body grew ${tied.toFixed(3)} times faster than its wings folded (${tAt}): a clock of its own`);
  assert.ok(stepL <= FOLD_STEP, `the body grew ${stepL.toFixed(3)} of itself in a frame landing (${lAt})`);
  assert.ok(stepV <= LEAP_STEP, `the body went in ${stepV.toFixed(3)} of itself in a frame leaping (${vAt})`);
});

const FLIGHT_BYTES = '46bd6b4922aa6060';
test('in the air nothing changes: every flying bird\'s instance and row the same bytes as before the body', () => {
  const h = createHash('sha256'); let rows = 0;
  for (const size of ['960x600', '390x844']) for (let seed = 1; seed <= 2; seed++) {
    const sc = SCENES.natural(seed, size); sc.opt.dt = 1 / 60; let up = []; sc.opt.draw = { data: (a, n) => up.push(a.subarray(0, n)) };
    const sim = makeSim(sc.opt); sc.setup(sim);
    for (let k = 0; k < 20 * 60; k++) {
      up = []; sim.step(); const B = sim.B, DF = B.DF(); if (up.length !== 2) { assert.equal(up.length, 0, `frame ${k}: ${up.length} uploads, not the instances and the points`); continue; }
      const I = up[0], X = up[1], nB = I.length / 28, PW = X.length / 4 / nB, by = new Map();
      for (const b of B.BIRDS) { const s = b.s; if (s && s.seenF === DF) by.set(Math.fround(s.D46[0]) + ',' + Math.fround(s.D46[1]), b); }
      for (let r = 0; r < nB; r++) {
        const o = r * PW * 4, b = by.get(X[o] + ',' + X[o + 1]); assert.ok(b, `frame ${k}: row ${r} matches no drawn bird`);
        if (b.st === 'perch' || b.st === 'land' || b.lvT > -1e8) continue;
        assert.equal(I[28 * r + 4], r, `frame ${k}: instance ${r} not its row's`); rows++;
        h.update(Buffer.from(I.buffer, I.byteOffset + r * 28 * 4, 28 * 4)); h.update(Buffer.from(X.buffer, X.byteOffset + o * 4, 76 * 16));
      }
    }
  }
  const got = h.digest('hex').slice(0, 16); console.log(`# flying birds' rows ${rows}: ${got}`);
  assert.ok(rows > 50000, `too few flying rows (${rows})`);
  assert.equal(got, FLIGHT_BYTES, 'a flying bird drawn other than before the body');
});

test('a perched bird faces any way round, at random: 1,000 landings by octant, each 9-16 %, never a sliver', () => {
  const oct = new Array(8).fill(0), occ = new Array(8).fill(0); let n = 0, m = 0, seed = 0, thin = 0, drawn = 0;
  const at = (y) => Math.floor((((y % 360) + 360 + 22.5) % 360) / 45);
  while (n < 1000 && seed < 900) {
    seed++; const sc = SCENES.perch(seed, seed % 2 ? '960x600' : '390x844'); sc.opt.draw = { data: null }; const sim = makeSim(sc.opt); sc.setup(sim); const seen = new Map();
    for (let k = 0; k < 30 * 60; k++) {
      sim.step(); const B = sim.B; if (!B) continue;
      for (const b of B.PERCHED) {
        if (b.st !== 'perch' || !b.P) continue; if (seen.get(b) !== b.P.tt) { seen.set(b, b.P.tt); n++; oct[at(b.P.yaw)]++; } occ[at(b.P.yaw)]++; m++;
        const s = b.s; if (k % 4 || !s || s.seenF !== B.DF() || !(s.spanPx > 0)) continue;
        let L = 0; for (let d = 0; d < 180; d += 3) { const c = Math.cos(d * Math.PI / 180), sn = Math.sin(d * Math.PI / 180); let lo = 1e9, hi = -1e9; for (let i = 0; i < NV; i++) { const v = s.D46[2 * i] * c + s.D46[2 * i + 1] * sn; lo = Math.min(lo, v); hi = Math.max(hi, v); } L = Math.max(L, hi - lo); }
        drawn++; if (L < 0.22 * s.spanPx) thin++;
      }
    }
  }
  const pc = (a, d) => a.map((v) => 100 * v / d), sh = 100 * thin / Math.max(drawn, 1);
  console.log(`# ${n} landings in ${seed} scenes: by octant at the touch ${pc(oct, n).map((v) => v.toFixed(1)).join(' ')}%, perched time ${pc(occ, m).map((v) => v.toFixed(1)).join(' ')}%; slivers (length under 0.22 span) ${sh.toFixed(1)}% of ${drawn} drawn perched steps`);
  assert.ok(n >= 1000, `only ${n} landings`);
  for (const [name, a] of [['at the touch', pc(oct, n)], ['in perched time', pc(occ, m)]]) for (let i = 0; i < 8; i++) assert.ok(a[i] >= 9 && a[i] <= 16, `the octant about ${i * 45} deg holds ${a[i].toFixed(1)}% ${name} (9-16%)`);
  assert.ok(drawn > 10000, `too few drawn perched steps (${drawn})`);
  assert.equal(thin, 0, `a perched bird a sliver on ${thin} drawn perched steps (${sh.toFixed(2)}%)`);
});

test('perched birds keep their distance: same-row pairs 0.7 of a span apart at the 5th percentile', () => {
  const d = [];
  for (let seed = 1; seed <= 4; seed++) {
    const sc = SCENES.natural(seed, '960x600'); sc.opt.dt = 1 / 60; sc.opt.draw = null; sc.opt.sky = 'firstlight'; const sim = makeSim(sc.opt); sc.setup(sim);
    for (let k = 0; k < 300 * 60; k++) {
      sim.step(); if (k % 30) continue; const B = sim.B, A = B.PERCHED.filter((b) => b.st === 'perch' && b.P && b.P.kind !== 'pointer');
      for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const p = A[i].P, q = A[j].P, sp = B.perchSpan(A[i], p.k); if (Math.abs(p.fy - q.fy) < 0.3 * sp) d.push(Math.abs(p.x - q.x) / sp); }
    }
  }
  d.sort((a, b) => a - b); const p5 = d[Math.floor(0.05 * (d.length - 1))];
  console.log(`# same-row pairs ${d.length}: the closest ${d[0].toFixed(2)} span, the 5th percentile ${p5.toFixed(2)}`);
  assert.ok(d.length > 200, `too few same-row pairs (${d.length})`);
  assert.ok(p5 >= 0.7, `same-row perched birds ${p5.toFixed(2)} of a span apart at the 5th percentile (0.7 at least)`);
  const e = [];
  for (let seed = 1; seed <= 4; seed++) {
    const sim = makeSim({ size: '960x600', seed, sky: 'clear', dt: 1 / 60 }); sim.step(); const B = sim.B; let k = 0;
    sim.run(300, () => {
      if (k++ % 30) return; const A = B.PERCHED.filter((b) => b.st === 'perch' && b.P && b.P.li >= 0);
      for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const p = A[i].P, q = A[j].P, sp = B.perchSpan(A[i], p.k); if (Math.abs(p.fy - q.fy) < 0.3 * sp) e.push(Math.abs(p.x - q.x) / sp); }
    });
  }
  e.sort((a, b) => a - b); const e5 = e[Math.floor(0.05 * (e.length - 1))];
  console.log(`# by day: same-row pairs ${e.length}: the closest ${e[0].toFixed(2)} span, the 5th percentile ${e5.toFixed(2)}`);
  assert.ok(e.length > 200, `by day too few same-row pairs (${e.length})`);
  assert.ok(e5 >= 0.7, `by day same-row perched birds ${e5.toFixed(2)} of a span apart at the 5th percentile (0.7 at least)`);
});

const TAKEOFF_SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 16];
test('a take-off turns out of its perched facing smoothly (at most 15 deg a 1/60 s frame)', () => {
  let n = 0, worst = 0, at = '';
  for (const cs of ['perch', 'drop']) for (const size of CI_SIZES) for (const seed of TAKEOFF_SEEDS) {
    const sc = SCENES[cs](seed, size); sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null }; const sim = makeSim(sc.opt); const tags = sc.setup(sim) || [], H = new Map();
    for (let k = 0; k < 40 * 60; k++) {
      sim.frame(1 / 60); if (!sim.B) continue; const C = sim.C, DF = sim.B.DF();
      for (const b of tags) {
        const s = b.s; if (!s || s.seenF !== DF) continue; let h = H.get(b); if (!h) H.set(b, h = { prev: null, t0: -1, y: null });
        if (h.prev === 'perch' && b.st === 'fly') { h.t0 = sim.t; h.y = null; n++; }
        if (h.t0 >= 0 && sim.t - h.t0 <= 1.5) {
          const B = s.B, lr = B[3] * C.r[0] + B[4] * C.r[1] + B[5] * C.r[2], lf = B[3] * C.f[0] + B[4] * C.f[1] + B[5] * C.f[2], y = Math.atan2(-lf, lr) * 180 / Math.PI;
          if (h.y !== null) { const d = Math.abs(((y - h.y) % 360 + 540) % 360 - 180); if (d > worst) { worst = d; at = `${cs} ${size} ${seed} ${(sim.t - h.t0).toFixed(2)} s after`; } }
          h.y = y;
        }
        h.prev = b.st;
      }
    }
  }
  console.log(`# take-offs ${n}: the drawn heading's largest turn in a frame ${worst.toFixed(1)} deg (${at})`);
  assert.ok(n >= 10, `too few take-offs (${n})`);
  assert.ok(worst <= 15, `a take-off turned ${worst.toFixed(1)} deg in a 1/60 s frame (${at})`);
});

test('a take-off starts level, at its take-off speed and not diving (never its approach\'s state)', () => {
  let n = 0, worst = { phi: 0, v: 9, gam: 9 }, at = { phi: '', v: '', gam: '' };
  for (const cs of ['perch', 'drop', 'click']) for (const size of CI_SIZES) for (let seed = 1; seed <= 6; seed++) {
    const sc = SCENES[cs](seed, size); sc.opt.dt = 1 / 60; const sim = makeSim(sc.opt); sc.setup(sim); const M = new Map();
    for (let k = 0; k < 24 * 60; k++) {
      sim.step(); const B = sim.B; if (!B) continue;
      for (const b of B.BIRDS) {
        let m = M.get(b); if (!m) M.set(b, m = { prev: b.st, t: -1 });
        if (b.st === 'perch' && b.P && m.t < 0) m.t = sim.t; else if (b.st === 'perch' && m.t >= 0 && sim.t - m.t > 3) { B.leave(b, 'own'); m.t = Infinity; }
        if (m.prev === 'perch' && b.st === 'fly') {
          n++; const w = `${cs} ${size} ${seed} t ${sim.t.toFixed(2)} ${b.kind}`, phi = Math.abs(b.phi) * 180 / Math.PI, v = b.V / b.K.v, gam = b.gam * 180 / Math.PI;
          if (phi > worst.phi) { worst.phi = phi; at.phi = w; } if (v < worst.v) { worst.v = v; at.v = w; } if (gam < worst.gam) { worst.gam = gam; at.gam = w; }
        }
        m.prev = b.st;
      }
    }
  }
  console.log(`# take-offs ${n}: at the first step up, the most bank ${worst.phi.toFixed(1)} deg (${at.phi}), the least speed ${worst.v.toFixed(2)} of its kind's (${at.v}), the least climb ${worst.gam.toFixed(1)} deg (${at.gam})`);
  assert.ok(n >= 30, `too few take-offs (${n})`);
  assert.ok(worst.phi <= 10, `a take-off started ${worst.phi.toFixed(1)} deg banked (${at.phi})`);
  assert.ok(worst.v >= 0.74, `a take-off started at ${worst.v.toFixed(2)} of its kind's speed (${at.v})`);
  assert.ok(worst.gam >= -1, `a take-off started diving, ${worst.gam.toFixed(1)} deg (${at.gam})`);
});

test('144 Hz: an approach begun inside a take-off keeps its attitude eased (every frame within the form bound)', () => {
  const k60 = (60 / 144) ** 2; let worst = { f: 0 }, frames = 0, sent = 0;
  for (const cs of ['perch', 'drop']) for (const size of CI_SIZES) for (let seed = 1; seed <= 4; seed++) {
    const sc = SCENES[cs](seed, size); sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null }; const sim = makeSim(sc.opt); sc.setup(sim); const M = new Map();
    for (let k = 0; k < 24 * 144; k++) {
      sim.frame(1 / 144); const B = sim.B; if (!B) continue; const DF = B.DF();
      for (const b of B.BIRDS) {
        let m = M.get(b); if (!m) M.set(b, m = { prev: b.st, t: -1, up: -1, F: [] });
        if (b.st === 'perch' && b.P && m.t < 0) m.t = sim.t; else if (b.st === 'perch' && m.t >= 0 && sim.t - m.t > 3) { B.leave(b, 'own'); m.t = Infinity; }
        if (m.prev === 'perch' && b.st === 'fly') { m.up = sim.t; m.F = []; }
        if (m.up >= 0 && b.st === 'fly' && sim.t - m.up >= 0.2 && !m.sent) { const P = B.pickLedge(b, b.r); if (P) { B.startApproach(b, P, 0); m.sent = true; sent++; } }
        m.prev = b.st;
        const s = b.s; if (m.up < 0 || sim.t - m.up > 1 || b.st === 'land' || b.st === 'perch' || !s || s.seenF !== DF || !(s.spanPx >= 6)) { if (b.st === 'land' || b.st === 'perch') m.up = -1; continue; }
        const F = m.F; F.push({ k, span: s.spanPx, hb: [s.HB[0], s.HB[1]], D: Float64Array.from(s.D46), kind: b.kind, st: b.st });
        const L = F.length; if (L < 3 || F[L - 1].k !== F[L - 2].k + 1 || F[L - 2].k !== F[L - 3].k + 1) continue;
        const a = F[L - 3], c = F[L - 2], d = F[L - 1], lim = 0.25 * k60 * Math.max(1, ((RATE[c.kind] || 2) / 1.95) ** 2) * 1.2, f = d2(a, c, d) / c.span / lim; frames++;
        if (f > worst.f) worst = { f, at: `${cs} ${size} ${seed} ${(sim.t - m.up).toFixed(3)} s up, ${c.st}` };
      }
    }
  }
  console.log(`# approaches sent inside a take-off: ${sent}, ${frames} frames; worst form ${worst.f.toFixed(2)} of its bound (${worst.at})`);
  assert.ok(sent >= 10, `too few approaches inside a take-off (${sent})`);
  assert.ok(worst.f <= 1, `form jump ${worst.f.toFixed(2)}x its bound at ${worst.at}`);
});

const FS2 = fs.readFileSync(new URL('../src/birds/inkbirds/glsl/fs-paper-2.glsl', import.meta.url), 'utf8');
const SEAL = +FS2.match(/const float SEAL = ([0-9.e+-]+);/)[1], OPPM = FS2.match(/dot\(n1\.xy, h\.xy\) < ([0-9.e+-]+)/);
const OPP = OPPM ? +OPPM[1] : Infinity, GAP = /n1\.z \+ h\.z <= seal\) sealed = true/.test(FS2);
function cover(D, T, seal = 0, BT = null) {
  const R = 2; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < NV; i++) { x0 = Math.min(x0, D[2 * i]); x1 = Math.max(x1, D[2 * i]); y0 = Math.min(y0, D[2 * i + 1]); y1 = Math.max(y1, D[2 * i + 1]); }
  if (BT) for (let i = 0; i < 14; i++) { const r = BT[4 * i + 2]; x0 = Math.min(x0, BT[4 * i] - r); x1 = Math.max(x1, BT[4 * i] + r); y0 = Math.min(y0, BT[4 * i + 1] - r); y1 = Math.max(y1, BT[4 * i + 1] + r); }
  const W = Math.ceil((x1 - x0) * R) + 4, H = Math.ceil((y1 - y0) * R) + 4, g = new Uint8Array(W * H), X = (i) => (D[2 * i] - x0) * R + 2, Y = (i) => (D[2 * i + 1] - y0) * R + 2;
  const E = new Map(), key = (a, b) => (a < b ? a * 64 + b : b * 64 + a), TR = [];
  for (let t = 0; t < T.length; t += 3) for (let j = 0; j < 3; j++) { const k = key(T[t + j], T[t + (j + 1) % 3]); E.set(k, (E.get(k) || 0) + 1); }
  for (let t = 0; t < T.length; t += 3) {
    const v = [T[t], T[t + 1], T[t + 2]], P = v.map((i) => [X(i), Y(i)]), d = (P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (P[1][1] - P[0][1]); if (Math.abs(d) < 1e-12) continue;
    const sg = d > 0 ? 1 : -1, xs = P.map((p) => p[0]), ys = P.map((p) => p[1]);
    TR.push({ bb: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], ed: [0, 1, 2].map((j) => { const a = P[j], b = P[(j + 1) % 3], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { a, b, nx: (b[1] - a[1]) / l * sg, ny: -(b[0] - a[0]) / l * sg, inner: E.get(key(v[j], v[(j + 1) % 3])) > 1 }; }) });
  }
  const box = (tr, m, f) => { for (let y = Math.max(0, Math.floor(tr.bb[1] - m)); y <= Math.min(H - 1, Math.ceil(tr.bb[3] + m)); y++) for (let x = Math.max(0, Math.floor(tr.bb[0] - m)); x <= Math.min(W - 1, Math.ceil(tr.bb[2] + m)); x++) f(x, y, x + 0.5, y + 0.5); };
  for (const tr of TR) box(tr, 0, (x, y, px, py) => { if (tr.ed.every((e) => (px - e.a[0]) * e.nx + (py - e.a[1]) * e.ny <= 0)) g[y * W + x] = 1; });
  if (seal > 0) {
    const N1 = new Float32Array(3 * W * H), has = new Uint8Array(W * H);
    for (const tr of TR) box(tr, seal, (x, y, px, py) => {
      const i = y * W + x; if (g[i]) return;
      let hit = null;
      for (const e of tr.ed) {
        const dk = (px - e.a[0]) * e.nx + (py - e.a[1]) * e.ny; if (dk <= 0) continue;
        const bx = e.b[0] - e.a[0], by = e.b[1] - e.a[1], h = Math.max(0, Math.min(1, ((px - e.a[0]) * bx + (py - e.a[1]) * by) / (bx * bx + by * by || 1e-9)));
        const mx = e.a[0] + bx * h - px, my = e.a[1] + by * h - py, d = Math.hypot(mx, my);
        if (!e.inner || dk > seal || hit || d > seal) return;
        hit = [mx / Math.max(d, 1e-6), my / Math.max(d, 1e-6), Math.max(d, 1e-6)];
      }
      if (!hit) return;
      if (!has[i]) { has[i] = 1; N1[3 * i] = hit[0]; N1[3 * i + 1] = hit[1]; N1[3 * i + 2] = hit[2]; } else if (N1[3 * i] * hit[0] + N1[3 * i + 1] * hit[1] < OPP && (!GAP || N1[3 * i + 2] + hit[2] <= seal)) g[i] = 3;
    });
  }
  return { g, W, H, TR, x0, y0, R };
}
function enclosed(D, T, seal = 0, s = null) {
  const bo = s && s.bodyOk && s.bodyG > 0, { g, W, H, x0, y0, R } = cover(D, T, seal, bo ? s.BT : null);
  if (bo) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!g[y * W + x] && bodyDist(s.BT, x0 + (x + 0.5 - 2) / R, y0 + (y + 0.5 - 2) / R) <= 0) g[y * W + x] = 1;
  const q = [0]; g[0] = 2; while (q.length) { const v = q.pop(), x = v % W, y = (v - x) / W; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + dx, w = y + dy; if (u >= 0 && u < W && w >= 0 && w < H && !g[w * W + u]) { g[w * W + u] = 2; q.push(w * W + u); } } }
  let holes = 0; for (let i = 0; i < W * H; i++) if (!g[i]) holes++;
  return holes;
}
test('no sky shows through a perched bird: no pixel of background enclosed by its facets', () => {
  let n = 0, worst = 0, at = '';
  for (const size of CI_SIZES) for (let seed = 1; seed <= 6; seed++) {
    const sc = SCENES.perch(seed, size); sc.opt.dt = 1 / 60; sc.opt.draw = { data: null }; const sim = makeSim(sc.opt); sc.setup(sim);
    for (let k = 0; k < 26 * 60; k++) {
      sim.step(); if (k % 6) continue; const B = sim.B;
      for (const b of B.PERCHED) {
        const s = b.s, P = b.P; if (!s || b.st !== 'perch' || !P || s.seenF !== B.DF() || sim.t - P.tt < 2 || P.leaving) continue;
        const holes = enclosed(s.D46, B.LB.flexKind(b.kind).tri, s.st === 'perch' ? SEAL : 0, s);
        n++; if (holes > worst) { worst = holes; at = `${size} ${seed} t ${sim.t.toFixed(2)} yaw ${P.yaw.toFixed(0)}`; }
      }
    }
  }
  console.log(`# settled perched frames ${n}: enclosed background pixels at most ${worst} (${at})`);
  assert.ok(n > 1000, 'too few settled perched frames');
  assert.equal(worst, 0, `sky through a perched bird: ${worst} enclosed pixels (${at})`);
});

function perchedAt(kind, size) {
  const sc = SCENES.perch(2, size); sc.opt.dt = 1 / 60; sc.opt.draw = { data: null }; const sim = makeSim(sc.opt); sim.run(0.5);
  for (let k = 0; k < 30 * 60; k++) { const fa = sim.B.BIRDS.filter((q) => q.fa); if (!fa.length) break; for (const q of fa) if (q.st === 'perch' && q.P && !q.P.leaving) sim.B.leave(q, 'startle'); sim.step(); }
  const F = sim.flock(sim.ahead(40, 0.6, 6), 'single', kind, 1, sim.heading()), b = F.lead;
  let P = null; for (let k = 0; k < 500 && !(P && P.kind === 'name'); k++) P = sim.B.pickLedge(b, b.r);
  assert.ok(P && P.kind === 'name', `${kind} ${size}: no name ledge`);
  sim.B.startApproach(b, P, 0); sim.step(); for (let i = 0; i < 3; i++) b.p[i] = P.at[i]; sim.B.touchDown(b, sim.C);
  for (let k = 0; k < 3 * 60; k++) sim.step();
  assert.equal(b.st, 'perch', `${kind} ${size}: not perched`); b.P.stay = Infinity;
  const tri = sim.B.LB.flexKind(kind).tri;
  return {
    tri, bird: b, B: sim.B,
    pose(yaw, ph) {
      const Q = b.P; Q.yaw = Q.yawTo = yaw; Q.walk = null; Q.nextAct = 1e9; Q.act = null;
      if (ph === null) { for (let k = 0; k < 8; k++) sim.step(); } else { Q.act = { k: 'wings', t0: sim.t - ph * 1.4, T: 1.4 }; sim.step(); }
      const s = b.s; return s && s.seenF === sim.B.DF() && s.st === 'perch' ? s.D46 : null;
    },
  };
}
test('the standing fold shows no sky down its middle: a perched gull and swallow at every 6 deg of yaw, with the seal or without', () => {
  for (const kind of ['gull', 'swallow']) for (const size of CI_SIZES) {
    const G = perchedAt(kind, size); let n = 0, off = 0, on = 0, at = '';
    for (let y = -180; y < 180; y += 6) for (let k = 0; k < 2; k++) {
      const D = G.pose(y, null); if (!D) continue; n++;
      const a = enclosed(D, G.tri, 0, G.bird.s), b = enclosed(D, G.tri, SEAL, G.bird.s); off += a; on += b;
      if ((a || b) && !at) at = `yaw ${y}, draw ${k}: ${a} px without the seal, ${b} with it`;
    }
    console.log(`# ${kind} ${size}: ${n} poses; sky enclosed without the seal ${off} px, with it ${on} px${at ? ' (first ' + at + ')' : ''}`);
    assert.ok(n > 100, `${kind} ${size}: too few poses drawn`);
    assert.equal(off + on, 0, `${kind} ${size}: sky down the standing fold (first ${at})`);
  }
});
function nearest(px, py, tr) {
  let best = null, bd = 1e9;
  for (const e of tr.ed) {
    const bx = e.b[0] - e.a[0], by = e.b[1] - e.a[1], h = Math.max(0, Math.min(1, ((px - e.a[0]) * bx + (py - e.a[1]) * by) / (bx * bx + by * by || 1e-9))), x = e.a[0] + bx * h, y = e.a[1] + by * h, d = Math.hypot(px - x, py - y);
    if (d < bd) { bd = d; best = [x - px, y - py, d]; }
  }
  return best;
}
test('over every yaw the seal turns only sky to bird, and only between two parts of the bird under a pixel apart', () => {
  let n = 0, changed = 0, bad = 0, at = '', closed = 0, made = 0;
  for (const kind of ['gull', 'crow']) for (const size of CI_SIZES) {
    const G = perchedAt(kind, size);
    for (let y = -180; y < 180; y += 2) for (const ph of [null, 0.2, 0.35, 0.5, 0.65, 0.8]) {
      const D = G.pose(y, ph); if (!D) continue; n++;
      const { g, W, TR } = cover(D, G.tri, SEAL);
      for (let i = 0; i < g.length; i++) {
        if (g[i] !== 3) continue; changed++;
        const px = i % W + 0.5, py = (i - (i % W)) / W + 0.5, near = TR.map((tr) => nearest(px, py, tr)).filter((v) => v[2] <= SEAL + 1e-9);
        let ok = false; for (let j = 0; j < near.length && !ok; j++) for (let k = j + 1; k < near.length && !ok; k++) ok = near[j][0] * near[k][0] + near[j][1] * near[k][1] <= 0 && near[j][2] + near[k][2] <= SEAL + 1e-9;
        if (!ok) { bad++; if (!at) at = `${kind} ${size} yaw ${y} ${ph === null ? 'folded' : 'stretch ' + ph}`; }
      }
      const e0 = enclosed(D, G.tri, 0), e1 = enclosed(D, G.tri, SEAL); if (e1 < e0) closed++; if (e1 > e0) made++;
    }
  }
  console.log(`# ${n} perched poses: the seal changes ${changed} px, ${bad} of them not between two parts of the bird${at ? ' (first ' + at + ')' : ''}; enclosed sky less in ${closed} poses, more in ${made}`);
  assert.ok(n > 4000, 'too few poses');
  assert.ok(changed > 0, 'the seal changed nothing');
  assert.equal(bad, 0, `${bad} px the seal adds outside the bird (first ${at})`);
});
test('only a perched bird is sealed: every other bird\'s instance carries seal 0, so a flying bird is drawn as before', () => {
  let fly = 0, per = 0, bad = 0, at = '';
  for (const size of CI_SIZES) for (let seed = 1; seed <= 3; seed++) {
    let sim = null; const sc = SCENES.perch(seed, size); sc.opt.dt = 1 / 60;
    sc.opt.draw = { data(a, n) {
      if (!sim || !sim.B || !ArrayBuffer.isView(a) || n % 28 || n > a.length || a.length % 28) return;
      const DF = sim.B.DF(), bx = new Map();
      for (const b of sim.B.BIRDS) { const s = b.s; if (!s || s.seenF !== DF || !s.D46) continue; bx.set(instCorner(s), s); }
      for (let o = 0; o < n; o += 28) {
        const s = bx.get(a[o] + ',' + a[o + 1]); if (!s) continue;
        const want = s.st === 'perch' ? 1 : 0; if (want) per++; else fly++;
        if (a[o + 25] !== want) { bad++; if (!at) at = `${size} ${seed} t ${sim.t.toFixed(2)} ${s.st} seal ${a[o + 25]}`; }
      }
    } };
    sim = makeSim(sc.opt); sc.setup(sim);
    for (let k = 0; k < 30 * 60; k++) sim.step();
  }
  console.log(`# instances matched: ${fly} not perched, ${per} perched; wrong seal ${bad}`);
  assert.ok(fly > 1000 && per > 1000, `too few instances matched (${fly} not perched, ${per} perched)`);
  assert.equal(bad, 0, `${bad} instances with the wrong seal (first ${at})`);
});

function ptrSwing(seed, gPeak) {
  const sc = SCENES.cursor(seed, '960x600'); sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null };
  const f = 0.6, w = 2 * Math.PI * f; let t0 = -1, A = 0, x0 = 0, y0 = 0, last = { x: 480, y: 200 };
  const base = sc.opt.pointer; sc.opt.pointer = (t) => { if (t0 < 0) return (last = base(t)); return { x: x0 + A * (1 - Math.cos(w * (t - t0))), y: y0 }; };
  const sim = makeSim(sc.opt); const [b] = sc.setup(sim) || [];
  let lean = 0, flap = false, left = false, on = 0;
  for (let k = 0; k < 40 * 60; k++) {
    sim.frame(1 / 60); if (!sim.B) continue; const P = b.P;
    if (t0 < 0 && b.st === 'perch' && P && P.kind === 'pointer' && sim.t - P.tt > 1.5) { const mpp = P.D * sim.B.VW.tanX / (sim.W / 2); A = gPeak * 9.81 / (w * w * mpp); x0 = last.x; y0 = last.y; t0 = sim.t; }
    if (t0 < 0) continue;
    if (sim.t - t0 > 4 / f) break;
    if (b.st !== 'perch' || !P || P.kind !== 'pointer' || P.leaving) { left = true; break; }
    if (sim.t - t0 > 1 / f) { on++; lean = Math.max(lean, Math.abs(P.swing) * 0.8); if (P.act && P.act.k === 'wings') flap = true; }
  }
  return { ok: t0 >= 0, lean, want: Math.atan(gPeak), flap, left, on };
}
test('a bird on the moving pointer leans to its pull (within 30% of atan(a/g)), beats its wings past 1 g, lets go past 2 g', () => {
  for (const [g, stays] of [[0.5, true], [1.5, true], [2.5, false]]) {
    let n = 0;
    for (let seed = 1; seed <= 6 && n < 3; seed++) {
      const r = ptrSwing(seed, g); if (!r.ok) continue; n++;
      console.log(`# ${g} g (seed ${seed}): lean ${(r.lean * 180 / Math.PI).toFixed(1)} deg against atan(a/g) ${(r.want * 180 / Math.PI).toFixed(1)}; ${r.left ? 'let go' : 'stayed'}${r.flap ? ', beat its wings' : ''}`);
      if (stays) {
        assert.ok(!r.left, `at ${g} g it let go`);
        assert.ok(Math.abs(r.lean - r.want) <= 0.3 * r.want, `at ${g} g it leaned ${(r.lean * 180 / Math.PI).toFixed(1)} deg, atan(a/g) ${(r.want * 180 / Math.PI).toFixed(1)}`);
        assert.equal(r.flap, g > 1, `at ${g} g ${r.flap ? 'it beat its wings' : 'no balancing beats'}`);
      } else assert.ok(r.left, `at ${g} g it held on`);
    }
    assert.ok(n >= 2, `too few birds on the pointer at ${g} g`);
  }
});

test('leaving, little sky shows through the crouch (at most 8 px at 2x)', () => {
  let n = 0, worst = 0, at = '';
  for (const cs of ['perch', 'drop']) for (const size of CI_SIZES) for (let seed = 1; seed <= 8; seed++) {
    const sc = SCENES[cs](seed, size); sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null }; const sim = makeSim(sc.opt); const tags = sc.setup(sim) || [];
    for (let k = 0; k < 40 * 60; k++) {
      sim.frame(1 / 60); if (!sim.B) continue; const DF = sim.B.DF();
      for (const b of tags) {
        const s = b.s, P = b.P; if (!s || s.seenF !== DF || b.st !== 'perch' || !P || !P.leaving) continue;
        const h = enclosed(s.D46, sim.B.LB.flexKind(b.kind).tri, s.st === 'perch' ? SEAL : 0, s); n++; if (h > worst) { worst = h; at = `${cs} ${size} ${seed}, ${(sim.t - P.leaving.t0).toFixed(3)} s into the leave`; }
      }
    }
  }
  console.log(`# leaving frames: ${n}; enclosed background at most ${worst} px at 2x (${at})`);
  assert.ok(n >= 40, 'too few leaving frames');
  assert.ok(worst <= 8, `sky through a leaving bird: ${worst} px at 2x (${at})`);
});


test('every walk planned along the name ends on its stroke (ink at its own height under its last step)', () => {
  let asked = 0, walks = 0, off = 0, at = '';
  for (const size of CI_SIZES) for (let seed = 1; seed <= 8; seed++) {
    const sc = SCENES.life(seed, size); sc.opt.dt = 1 / 20; sc.opt.draw = null;
    const sim = makeSim(sc.opt); const tags = sc.setup(sim) || []; toWalkable(sim, tags[0]);
    for (let k = 0; k < 60 * 20; k++) {
      if (sc.each) sc.each(sim, tags);
      sim.step(); const B = sim.B, L = B.ledges();
      if (k % 5) continue;
      for (const b of B.PERCHED) {
        const P = b.P; if (b.st !== 'perch' || !P || P.kind !== 'name' || P.leaving || P.walk) continue;
        asked++;
        for (const dir of [-1, 1]) for (const f of [0.08, 0.22]) {
          const w = B.newWalk(P, dir, 3, f * B.perchSpan(b, P.k), sim.t); if (!w) continue;
          walks++; const ex = P.x + dir * w.n * w.step; let best = Infinity;
          for (const q of L) { if (q.kind !== 'name') continue; const y = B.surfY(q.pts, ex); if (y === y) best = Math.min(best, Math.abs(y - P.fy)); }
          if (best > 2) { off++; if (!at) at = `${size} ${seed} t ${sim.t.toFixed(1)} ledge ${P.li} dir ${dir}: ${best === Infinity ? 'no ink' : best.toFixed(1) + ' px'}`; }
        }
      }
    }
  }
  console.log(`# birds on the name asked: ${asked}; walks planned ${walks}; ending off the stroke ${off} (first: ${at || 'none'})`);
  assert.ok(asked > 300 && walks > 200, `too few walks asked (${asked} birds, ${walks} walks)`);
  assert.equal(off, 0, `${off} of ${walks} planned walks ended off the name's stroke (${at})`);
});

test('a walk planned toward a stroke that falls from its height stops before the fall (a synthetic stroke)', () => {
  const sc = SCENES.life(1, '960x600'); sc.opt.dt = 1 / 20; sc.opt.draw = null;
  const sim = makeSim(sc.opt); sc.setup(sim); sim.step(); const B = sim.B, L = B.ledges(), keep = L.slice();
  try {
    const x0 = 200, y0 = 300, flat = (xa, y) => [0, 2, 4, 6, 8].map((d) => [xa + d, y]);
    L.length = 0;
    L.push({ kind: 'name', pts: flat(x0, y0), x: x0 + 4, y: y0, slope: 0, k: 1 }, { kind: 'name', pts: flat(x0 + 6, y0 + 3), x: x0 + 10, y: y0 + 3, slope: 0, k: 1 }, { kind: 'name', pts: flat(x0 - 6, y0 + 3), x: x0 - 2, y: y0 + 3, slope: 0, k: 1 });
    const P = { li: 0, x: x0 + 4, fy: y0 }; let walks = 0, off = 0, at = '';
    for (const dir of [-1, 1]) for (const step of [1, 2]) {
      const w = B.newWalk(P, dir, 3, step, sim.t); if (!w) continue; walks++;
      const ex = P.x + dir * w.n * w.step; let best = Infinity;
      for (const q of L) { const y = B.surfY(q.pts, ex); if (y === y) best = Math.min(best, Math.abs(y - P.fy)); }
      if (best > 2) { off++; at = `dir ${dir} step ${step}: ${w.n} steps to x ${ex}, ${best === Infinity ? 'no ink' : best.toFixed(1) + ' px'} off its height`; }
    }
    console.log(`# a synthetic stroke falling 3 px beside the ledge: walks planned ${walks}, ending off the stroke's height ${off} (${at || 'none'})`);
    assert.ok(walks >= 2, `too few walks planned on the synthetic stroke (${walks})`);
    assert.equal(off, 0, `a walk planned past where the stroke falls: ${at}`);
  } finally { L.length = 0; L.push(...keep); }
});

test('144 Hz: a bird riding a moving pointer moves smoothly with it (posed at the frame\'s time)', () => {
  const hz = 144, V = 90, k60 = (60 / hz) ** 2; let worst = 0, at = '', frames = 0, rides = 0;
  for (const size of CI_SIZES) for (let seed = 1; seed <= 12; seed++) {
    const sc = SCENES.cursor(seed, size), Z = size.split('x').map(Number);
    const slow = sc.opt.pointer; let t0 = -1, p0 = null;
    sc.opt.pointer = (t) => {
      if (t0 < 0) return slow(t);
      const R = 60, w = V / R, a0 = Math.atan2(p0.y - Z[1] / 2, p0.x - Z[0] / 2), a = a0 + (t - t0) * w, cx = p0.x - R * Math.cos(a0), cy = p0.y - R * Math.sin(a0);
      return { x: cx + R * Math.cos(a), y: cy + R * Math.sin(a) };
    };
    sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null };
    const sim = makeSim(sc.opt); const [b] = sc.setup(sim); let hist = [], rode = false;
    for (let k = 0; k < 30 * hz; k++) {
      sim.frame(1 / hz); const s = b.s, on = b.st === 'perch' && b.P && b.P.kind === 'pointer' && !b.P.leaving;
      if (on && t0 < 0 && sim.t - b.P.tt > 1.5) { t0 = sim.t; p0 = { x: sim.PT.x, y: sim.PT.y }; }
      if (!on || t0 < 0 || sim.t - t0 < 0.3 || !s || s.seenF !== sim.B.DF()) { hist = []; continue; }
      if (!rode) { rode = true; rides++; }
      hist.push({ x: s.HB[0], y: s.HB[1], span: s.spanPx, k });
      if (hist.length < 3) continue;
      const [a, c, d] = hist.slice(-3); if (c.k !== a.k + 1 || d.k !== c.k + 1 || c.span < 6) continue;
      const bb = Math.hypot(a.x - 2 * c.x + d.x, a.y - 2 * c.y + d.y) / c.span / (0.1 * Math.max(k60, 0.3)); frames++;
      if (bb > worst) { worst = bb; at = `cursor ${size} ${seed} frame ${c.k}`; }
    }
  }
  console.log(`# pointer rides at ${V} px/s, ${hz} Hz: ${rides} rides, ${frames} frames; the worst body step ${worst.toFixed(2)} of its bound (${at})`);
  assert.ok(rides >= 10 && frames > 1000, `too few rides (${rides}) or frames (${frames})`);
  assert.ok(worst <= 1, `a bird on the moving pointer jumped ${worst.toFixed(2)}x its bound (${at})`);
});

test('a rouse on the name is slow and small (at most 4 Hz, within a stroke of where it stood)', () => {
  const sh = (f, i) => [f.D[2 * i] - f.hb[0], f.D[2 * i + 1] - f.hb[1]], hz = 60;
  let n = 0, worstA = { r: 0 }, worstF = { f: 0 };
  for (const size of CI_SIZES) {
    const bx = SIZES[size].boxes, stroke = 24 / 314 * (bx[3] - bx[1]);
    for (let seed = 1; seed <= Math.max(SEEDS, 6); seed++) {
      const sc = SCENES.perch(seed, size); sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null };
      const sim = makeSim(sc.opt); const tr = new Map();
      sim.land = (b, delay) => { let P = null; for (let k = 0; k < 4000 && !(P && P.kind === 'link'); k++) P = sim.B.pickLedge(b, b.r); if (!P || P.kind !== 'link') return false; sim.B.startApproach(b, P, delay || 0); return true; };
      sc.setup(sim);
      for (let k = 0; k < 30 * hz; k++) {
        sim.frame(1 / hz); if (!sim.B) continue; const DF = sim.B.DF();
        for (const b of sim.B.BIRDS) { const s = b.s; if (!s || s.seenF !== DF || b.st !== 'perch') continue; let a = tr.get(b); if (!a) tr.set(b, a = []); a.push({ hb: [s.HB[0], s.HB[1]], D: Float64Array.from(s.D46), act: b.P.act }); }
      }
      for (const F of tr.values()) for (let j = 1; j < F.length; j++) {
        const A0 = F[j].act; if (!A0 || A0.k !== 'rouse' || F[j - 1].act === A0) continue;
        const base = F[j - 1], seq = []; for (let q = j; q < F.length && F[q].act === A0; q++) seq.push(F[q]); if (seq.length < 10) continue; n++;
        let best = 0, bi = 0; for (let i = 0; i < NV; i++) for (const f of seq) { const d = Math.hypot(sh(f, i)[0] - sh(base, i)[0], sh(f, i)[1] - sh(base, i)[1]); if (d > best) { best = d; bi = i; } }
        if (best / stroke > worstA.r) worstA = { r: best / stroke, at: `${size} seed ${seed}: ${best.toFixed(2)} px of a ${stroke.toFixed(2)} px stroke` };
        const y = seq.map((f) => sh(f, bi)[1] - sh(base, bi)[1]); let rev = 0; for (let q = 2; q < y.length; q++) if ((y[q] - y[q - 1]) * (y[q - 1] - y[q - 2]) < 0) rev++;
        const fq = rev / 2 / (seq.length / hz); if (fq > worstF.f) worstF = { f: fq, at: `${size} seed ${seed}` };
      }
    }
  }
  console.log(`# rouses: ${n}; the largest ${(100 * worstA.r).toFixed(0)} % of a stroke (${worstA.at}); the fastest drawn ${worstF.f.toFixed(2)} Hz (${worstF.at})`);
  assert.ok(n >= 8, `too few rouses (${n})`);
  assert.ok(worstA.r <= 1, `a rouse moved past a stroke: ${worstA.at}`);
  assert.ok(worstF.f <= 4, `a rouse shook at ${worstF.f.toFixed(2)} Hz drawn (${worstF.at}): a flicker`);
});

test('240 Hz: a landing whose perched yaw is opposite its heading turns one way round (no mirrored frame)', () => {
  const HZ = 240, k60 = (60 / HZ) ** 2; let worst = 0, at = '', n = 0;
  for (const size of CI_SIZES) for (let seed = 1; seed <= 8; seed++) for (const off of [0, 2, -2]) {
    const sc = SCENES.perch(seed, size); sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null };
    const sim = makeSim(sc.opt); const [b] = sc.setup(sim); let set = false; const F = [];
    for (let k = 0; k < 24 * HZ; k++) {
      sim.frame(1 / HZ); const B = sim.B; if (!B) continue;
      if (b.P && b.P.landYaw && (!set || b.st === 'land')) { const C = sim.C; b.P.yaw = Math.atan2(b.v[0] * C.r[0] + b.v[2] * C.r[2], b.v[0] * C.f[0] + b.v[2] * C.f[2]) * 180 / Math.PI + 180 + off + 4 * Math.sin(2 * Math.PI * 1.5 * sim.t); if (!set) n++; set = true; }
      const s = b.s; if (!s || s.seenF !== B.DF()) continue;
      F.push({ k, st: b.st, span: s.spanPx, hb: [s.HB[0], s.HB[1]], D: Float64Array.from(s.D46) });
    }
    for (let i = 1; i < F.length - 1; i++) {
      const a = F[i - 1], m = F[i], c = F[i + 1]; if (m.st !== 'land' || m.k !== a.k + 1 || c.k !== m.k + 1 || m.span < 6) continue;
      const f = d2(a, m, c) / m.span / (0.25 * k60 * 1.2); if (f > worst) { worst = f; at = `${size} seed ${seed} off ${off} frame ${m.k}`; }
    }
  }
  console.log(`# landings set opposite their heading: ${n}; worst form step ${worst.toFixed(2)} of the 240 Hz bound (${at})`);
  assert.ok(n >= 40, `only ${n} landings set opposite`);
  assert.ok(worst <= 1, `form jump ${worst.toFixed(2)}x its bound at ${at}`);
});

const DEGR = Math.PI / 180;

const FLARE_MIN = 0.40;
const FLARE_NAMED = { 'perch 360x640 3 side wind 6.5': 0.36, 'perch 360x640 3 side wind -6.5': 0.37 };
const triArea = (D, T) => { let a = 0; for (let t = 0; t < T.length; t += 3) { const i = T[t], j = T[t + 1], k = T[t + 2]; a += Math.abs((D[2 * j] - D[2 * i]) * (D[2 * k + 1] - D[2 * i + 1]) - (D[2 * k] - D[2 * i]) * (D[2 * j + 1] - D[2 * i + 1])) / 2; } return a; };
test('a landing opens its wings: in its first 0.3 s at least 40% of its gliding area', () => {
  let n = 0, worst = 1e9, at = ''; const least = [], named = [];
  const runs = [];
  for (const cs of ['perch', 'drop', 'click']) for (const size of CI_SIZES) for (let seed = 1; seed <= 6; seed++) runs.push([cs, size, seed, 0]);
  for (const size of SIDE_SIZES) for (const w of [6.5, -6.5]) for (let seed = 1; seed <= 8; seed++) runs.push(['perch', size, seed, w]);
  for (const [cs, size, seed, w] of runs) {
    const sc = SCENES[cs](seed, size); sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null }; const WV = [0, 0];
    if (w) { sc.opt.speed = 0; sc.opt.yaw = 0; sc.opt.wind = WV; }
    const sim = makeSim(sc.opt); if (w) { WV[0] = w * sim.C.r[0]; WV[1] = w * sim.C.r[2]; } sc.setup(sim);
    const glide = new Map(), land = new Map();
    for (let k = 0; k < 30 * 60; k++) {
      sim.frame(1 / 60); const B = sim.B; if (!B) continue; const DF = B.DF();
      for (const b of B.BIRDS) {
        const s = b.s; if (!s || s.seenF !== DF || !(s.spanPx > 4)) continue; const A = triArea(s.D46, B.LB.flexKind(b.kind).tri) * (s.HB[2] || 1) ** 2;
        if (b.st === 'fly' || b.st === 'appr') { land.delete(b); if (s.flapW) continue; let h = glide.get(b); if (!h) glide.set(b, h = []); h.push([sim.t, A]); while (h.length && sim.t - h[0][0] > 2) h.shift(); }
        else if (b.st === 'land') {
          let L = land.get(b);
          if (!L) { const h = glide.get(b); if (!h || h.length < 3) continue; const v = h.map((q) => q[1]).sort((p, q) => p - q); land.set(b, L = { t0: sim.t, ref: v[v.length >> 1], min: 1e9 }); n++; }
          if (sim.t - L.t0 <= 0.3) { const r = A / L.ref, key = `${cs} ${size} ${seed}${w ? ` side wind ${w}` : ''}`; L.min = Math.min(L.min, r); if (FLARE_NAMED[key] !== undefined) { if (r < FLARE_NAMED[key] - 0.005) named.push(`${key} ${(100 * r).toFixed(0)}% (its measure ${100 * FLARE_NAMED[key]}%)`); } else if (r < worst) { worst = r; at = `${cs} ${size} ${seed}${w ? ` side wind ${w}` : ''} t ${sim.t.toFixed(2)}, ${((sim.t - L.t0) * 1000).toFixed(0)} ms in, ${b.kind}`; } }
          else if (!L.done) { L.done = true; least.push(L.min); }
        }
      }
    }
  }
  least.sort((p, q) => p - q);
  console.log(`# landings ${n}: the first 0.3 s's drawn area against gliding at the same distance at least ${(100 * worst).toFixed(0)}% (${at}); the median landing's least ${(100 * least[least.length >> 1]).toFixed(0)}%`);
  assert.ok(n >= 20, `too few landings (${n})`);
  assert.ok(worst >= FLARE_MIN, `a landing drawn at ${(100 * worst).toFixed(0)}% of its gliding area (${at}; at least ${100 * FLARE_MIN}%)`);
  assert.equal(named.length, 0, `named landings under their measure: ${named.join('; ')}`);
});

const POSE_SAME = 0.02, YAW_SAME = 10;
test('perched neighbours never stand as one stamp: never the same pose and yaw in one frame', () => {
  let looks = 0, pairs = 0, same = 0, at = '', near = 1e9;
  const runs = [];
  for (const cs of ['perch', 'drop', 'click']) for (const size of CI_SIZES) for (let seed = 1; seed <= 4; seed++) runs.push([SCENES[cs](seed, size), 30, `${cs} ${size} ${seed}`]);
  for (const sky of ['fair', 'afterglow', 'bluehour', 'firstlight', 'moonlit', 'aurora']) for (const size of CI_SIZES) { const sc = SCENES.natural(1, size); sc.opt.sky = sky; sc.opt.yaw = 0; sc.opt.speed = 12; runs.push([sc, 300, `natural ${sky} ${size}`]); }
  for (const [sc, secs, name] of runs) {
    sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null }; const sim = makeSim(sc.opt); sc.setup(sim);
    for (let k = 0; sim.t < secs; k++) {
      sim.step(); if (k % 6) continue; const B = sim.B, P = [];
      for (const b of B.BIRDS) { const s = b.s; if (b.st === 'perch' && b.P && s && s.seenF === B.DF() && s.spanPx > 2) P.push(b); }
      if (P.length < 2) continue; looks++;
      for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
        const a = P[i].s, c = P[j].s, sp = Math.max(a.spanPx, c.spanPx); if (Math.hypot(a.HB[0] - c.HB[0], a.HB[1] - c.HB[1]) > 2 * sp) continue; pairs++;
        let d = 0; for (let v = 0; v < 22; v++) d = Math.max(d, Math.abs(a.P22[v] - c.P22[v]) / Math.max(1, Math.abs(a.P22[v]), Math.abs(c.P22[v])));
        const dy = Math.abs((((P[i].P.yaw - P[j].P.yaw) % 360) + 540) % 360 - 180); near = Math.min(near, d);
        if (d < POSE_SAME && dy < YAW_SAME) { same++; at = `${name} t ${sim.t.toFixed(1)}, ${P[i].kind} and ${P[j].kind}, pose rows ${(100 * d).toFixed(1)}% apart, yaws ${dy.toFixed(1)} deg`; }
      }
    }
  }
  console.log(`# looks with two or more perched: ${looks}; neighbours within 2 spans: ${pairs}; the nearest pose rows ${(100 * near).toFixed(1)}% apart; the same pose and yaw: ${same}${at ? ' (' + at + ')' : ''}`);
  assert.ok(pairs >= 500, `too few perched neighbours (${pairs})`);
  assert.equal(same, 0, `${same} looks with two neighbours as one stamp (${at})`);
});

test('a landing neighbour counts: a perched bird turning beside one that is landing stands turned off its fixed facing', () => {
  const G = perchedAt('gull', '960x600'), b = G.bird;
  const P = b.P, sp = G.B.perchSpan(b, P.k), q = { st: 'land', P: { x: P.x + 0.5 * sp, fy: P.fy, yaw: 0, yawTo: 0 } }, PER = G.B.PERCHED;
  let least = 360, flyOff = 0, n = 0;
  PER.push(q);
  try {
    for (let Y = -180; Y < 180; Y += 15) for (const st of ['land', 'perch', 'fly']) {
      q.st = st; q.P.yaw = q.P.yawTo = Y; const y = G.B.apartYaw(b, Y), off = Math.abs(((y - Y) % 360 + 540) % 360 - 180);
      if (st === 'fly') flyOff = Math.max(flyOff, off); else { least = Math.min(least, off); n++; }
    }
  } finally { PER.splice(PER.indexOf(q), 1); }
  console.log(`# ${n} facings beside a landing or perched neighbour: turned off it ${least.toFixed(1)} deg at least; beside a flying one ${flyOff.toFixed(1)} at most`);
  assert.ok(least >= 12, `a bird faced within ${least.toFixed(1)} deg of its landing or perched neighbour`);
  assert.equal(flyOff, 0, 'a flying neighbour turned it');
});

const SLASH_PX = 4, SLASH_BIG = 6, SLASH_W = 1.5, SLASH_L = 3, SLASH_HOLD = 0.15, HEAD_OFF = 50, HEAD_MAX = 20;
function heldSlashes(size, secs) {
  let held = 0, big = 0, head = 0, longest = 0, at = '', looks = 0;
  for (const sky of ['fair', 'afterglow', 'bluehour', 'firstlight', 'moonlit', 'aurora']) {
    const sc = SCENES.natural(1, size); sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null }; sc.opt.sky = sky; sc.opt.yaw = 0; sc.opt.speed = 12;
    const sim = makeSim(sc.opt); sc.setup(sim); const H = sim.H, bx = SIZES[size].boxes, run = new Map();
    for (let k = 0; sim.t < secs; k++) {
      sim.step(); const B = sim.B; looks++;
      for (const b of B.BIRDS) {
        const s = b.s; if (b.st !== 'fly' || !s || s.seenF !== B.DF() || !(s.spanPx >= SLASH_PX)) continue;
        const x = s.HB[0], y = H - s.HB[1]; let box = -1; for (let i = 0; i < 3; i++) if (x >= bx[4 * i] && x <= bx[4 * i + 2] && y >= bx[4 * i + 1] && y <= bx[4 * i + 3]) box = i; if (box < 0) continue;
        const D = s.D46, n = D.length / 2; let mx = 0, my = 0; for (let i = 0; i < n; i++) { mx += D[2 * i]; my += D[2 * i + 1]; } mx /= n; my /= n;
        let sxx = 0, syy = 0, sxy = 0; for (let i = 0; i < n; i++) { const dx = D[2 * i] - mx, dy = D[2 * i + 1] - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
        const a = 0.5 * Math.atan2(2 * sxy, sxx - syy), ca = Math.cos(a), sa = Math.sin(a); let l0 = 1e9, l1 = -1e9, w0 = 1e9, w1 = -1e9;
        for (let i = 0; i < n; i++) { const dx = D[2 * i] - mx, dy = D[2 * i + 1] - my, u = dx * ca + dy * sa, v = -dx * sa + dy * ca; l0 = Math.min(l0, u); l1 = Math.max(l1, u); w0 = Math.min(w0, v); w1 = Math.max(w1, v); }
        if (!(w1 - w0 + 1 < SLASH_W && l1 - l0 + 1 > SLASH_L)) continue;
        let r = run.get(b); if (!r || r.last < k - 1) run.set(b, r = { t0: sim.t, last: k, counted: false }); r.last = k;
        const dur = sim.t - r.t0 + 1 / 60;
        if (dur > longest) { longest = dur; at = `${sky} t ${sim.t.toFixed(2)}, a ${b.kind} ${s.spanPx.toFixed(1)} px across in the ${['name', 'line', 'credit'][box]}'s box`; }
        if (dur >= SLASH_HOLD && !r.counted) {
          r.counted = true; held++; if (s.spanPx >= SLASH_BIG) big++;
          const L = B.LVC, ex = b.p[0] - L.x, ey = b.p[1] - L.y, ez = b.p[2] - L.z, er = Math.hypot(ex, ey, ez) || 1, vr = Math.hypot(b.v[0], b.v[1], b.v[2]) || 1;
          if (Math.acos(Math.min(1, Math.abs(ex * b.v[0] + ey * b.v[1] + ez * b.v[2]) / er / vr)) < HEAD_OFF * DEGR) head++;
        }
      }
    }
  }
  console.log(`# ${size}: ${looks} frames over six skies; slashes held ${SLASH_HOLD} s or more in the words' boxes: ${held} of ${SLASH_PX} px or more (the longest ${longest.toFixed(3)} s${at ? ', ' + at : ''}), ${big} of ${SLASH_BIG} px or more, ${head} within ${HEAD_OFF} deg of the line from the eye`);
  assert.equal(big, 0, `${big} slashes of ${SLASH_BIG} px span or more held ${SLASH_HOLD} s in the words' boxes`);
  assert.ok(head <= HEAD_MAX, `${head} held slashes within ${HEAD_OFF} deg of the line from the eye (at most ${HEAD_MAX} a window)`);
}
test('no scratch across the words, laptop: no slash of 6 px or more held in their boxes, few head on, six skies', () => heldSlashes('960x600', 300));
test('no scratch across the words, phone: no slash of 6 px or more held in their boxes, few head on, six skies', () => heldSlashes('390x844', 300));


test('no bird is drawn inside a cloud, nor out of one but through its surface', () => {
  let n = 0, inside = 0, out = 0, at = '';
  for (const size of CI_SIZES) for (const [cs, seed] of [['sink', 1], ['sink', 2], ['sink', 3], ['sink', 4], ['life', 5]]) {
    const sc = SCENES[cs](seed, size); sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null };
    const sim = makeSim(sc.opt), tags = sc.setup(sim) || [], was = new Map();
    for (let k = 0; k < 60 * 60; k++) {
      if (sc.each) sc.each(sim, tags);
      sim.frame(1 / 60); const B = sim.B; if (!B) continue; const DF = B.DF();
      for (const b of B.BIRDS) {
        const h = B.hidden(b), top = B.hideTop(b.p[0], b.p[2]), w = was.get(b), drawn = b.s && b.s.seenF === DF;
        if (drawn) { n++; if (h) { inside++; at = `${cs} ${size} ${seed} t ${sim.t.toFixed(2)}`; } else if (w && w.h && Math.abs(top - w.top) > 2) { out++; at = `${cs} ${size} ${seed} t ${sim.t.toFixed(2)}: the top under it ${w.top.toFixed(1)} -> ${top.toFixed(1)} m`; } }
        was.set(b, { h, top });
      }
    }
  }
  console.log(`# drawn bird-frames ${n}: drawn hidden inside a cloud ${inside}; drawn out of one but through its surface ${out}${at ? ' (' + at + ')' : ''}`);
  assert.ok(n > 10000, `only ${n} drawn bird-frames`);
  assert.equal(inside, 0, `a bird drawn inside a cloud (${at})`);
  assert.equal(out, 0, `a bird drawn out of a cloud but through its surface (${at})`);
});

const smallWords = (B) => { const PI = B.PERCH_INK; let cw = 0, inw = false; for (const c of PI.credit) { if (c && !inw) cw++; inw = !!c; } return { line: PI.bio.w.length, credit: cw, links: PI.links.length }; };
test('every word of the small text holds a ledge at every window, each on a glyph\'s top in its own word, never on an underline', () => {
  for (const size of Object.keys(SIZES)) {
    const sim = makeSim({ size }); sim.step(); const B = sim.B, L = B.ledges(), GB = B.PW.glyphs, want = smallWords(B), got = {};
    for (const q of L) {
      if (q.blk === 'name') continue; (got[q.blk] = got[q.blk] || new Set()).add(q.wd);
      const g = GB.find((g) => g[4] === q.wd && q.x >= g[0] && q.x <= g[2] && q.y >= g[1] - 3 && q.y <= g[1]);
      assert.ok(g, `${size}: a ${q.blk} ledge (word ${q.wd}, at ${q.x.toFixed(1)}, ${q.y.toFixed(1)}) on no glyph's top in its word`);
    }
    console.log(`# ${size}: ${L.length} ledges; on ${Object.entries(want).map(([k, n]) => `the ${k} ${(got[k] || new Set()).size} of ${n} words`).join(', ')}`);
    for (const k of Object.keys(want)) assert.equal((got[k] || new Set()).size, want[k], `${size}: the ${k} has ledges on ${(got[k] || new Set()).size} of its ${want[k]} words`);
  }
});

test('a perch is picked by block (its share of the ledges), then word, then letter: no word or letter a favourite', () => {
  for (const size of ['960x600', '390x844']) {
    const sim = makeSim({ size }); sim.step(); const B = sim.B, L = B.ledges(), N = 40000; let s = 7;
    const nm = B.nameMap(), mis = [];
    for (const q of L) { if (q.kind !== 'name') continue; const u = (q.x - nm[0]) / nm[2], li = LETTERS.findIndex(([, a0, z]) => u >= a0 && u < z);
      if (q.lt !== li || q.wd !== (li >= 5 ? 1 : 0)) mis.push(`x ${u.toFixed(0)}: ${LETTERS[li] ? LETTERS[li][0] : '?'} labelled word ${q.wd} letter ${q.lt}`); }
    assert.deepEqual(mis, [], `${size}: the name's ledges labelled off their letters`);
    const r = () => { s = (s + 0x6d2b79f5) | 0; let z = Math.imul(s ^ (s >>> 15), 1 | s); z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z; return ((z ^ (z >>> 14)) >>> 0) / 4294967296; }, nb = {}, cb = {}, cw = {}, cl = {}, words = {}, lets = {};
    for (const q of L) { nb[q.blk] = (nb[q.blk] || 0) + 1; (words[q.blk] = words[q.blk] || new Set()).add(q.wd); (lets[q.blk + ':' + q.wd] = lets[q.blk + ':' + q.wd] || new Set()).add(q.lt); }
    for (let i = 0; i < N; i++) { const q = L[B.pickIn(r, L, null, L.length)], kw = q.blk + ':' + q.wd; cb[q.blk] = (cb[q.blk] || 0) + 1; cw[kw] = (cw[kw] || 0) + 1; cl[kw + ':' + q.lt] = (cl[kw + ':' + q.lt] || 0) + 1; }
    let bOff = 0, wLo = 9, wHi = 0, lLo = 9, lHi = 0, wAt = '', lAt = '';
    for (const k of Object.keys(nb)) {
      bOff = Math.max(bOff, Math.abs((cb[k] || 0) / N - nb[k] / L.length));
      for (const w of words[k]) {
        const kw = k + ':' + w, f = (cw[kw] || 0) / ((cb[k] || 0) / words[k].size); if (f < wLo) { wLo = f; wAt = kw; } if (f > wHi) { wHi = f; wAt = wAt || kw; }
        if (lets[kw].size < 2) continue;
        for (const l of lets[kw]) { const g = (cl[kw + ':' + l] || 0) / ((cw[kw] || 0) / lets[kw].size); if (g < lLo || g > lHi) lAt = kw + ':' + l; lLo = Math.min(lLo, g); lHi = Math.max(lHi, g); }
      }
    }
    console.log(`# ${size}: blocks ${Object.keys(nb).map((k) => `${k} ${(100 * (cb[k] || 0) / N).toFixed(1)} % (its ledges ${(100 * nb[k] / L.length).toFixed(1)} %)`).join(', ')}; a word ${wLo.toFixed(2)}-${wHi.toFixed(2)} of even, a letter ${lLo.toFixed(2)}-${lHi.toFixed(2)}`);
    assert.ok(bOff <= 0.015, `${size}: a block drawn ${(100 * bOff).toFixed(1)} points off its share of the ledges`);
    assert.ok(wLo >= 0.75 && wHi <= 1.25, `${size}: a word drawn ${wLo.toFixed(2)}-${wHi.toFixed(2)} of its even share (${wAt})`);
    assert.ok(lLo >= 0.6 && lHi <= 1.4, `${size}: a letter drawn ${lLo.toFixed(2)}-${lHi.toFixed(2)} of its even share (${lAt})`);
  }
});

const HALO_A = 0.14 * 0.936, HALO_WORD = { line: 0.034, credit: 0.014, links: 0.053 };
function drawnBox(sim, b) {
  const B = sim.B, C = sim.C, s = b.s; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let i = 0; i < NV; i++) {
    x0 = Math.min(x0, s.D46[2 * i]); x1 = Math.max(x1, s.D46[2 * i]);
    const X = s.X46[3 * i], Y = s.X46[3 * i + 1], Z = s.X46[3 * i + 2], zc = X * C.f[0] + Y * C.f[1] + Z * C.f[2], sy = sim.H / 2 - (X * C.u[0] + Y * C.u[1] + Z * C.u[2]) / zc / B.VW.tanY * (sim.H / 2); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
  }
  if (s.bodyOk && s.bodyG > 0) { const Q = s.BT; for (let i = 0; i < 12; i++) { const r = Q[4 * i + 2]; if (!(r >= 0)) continue; x0 = Math.min(x0, Q[4 * i] - r); x1 = Math.max(x1, Q[4 * i] + r); y0 = Math.min(y0, sim.H - Q[4 * i + 1] - r); y1 = Math.max(y1, sim.H - Q[4 * i + 1] + r); } }
  return [x0, y0, x1, y1];
}
test('a bird on the small text: under the line above, clear of every glyph, its night halo keeping every word 4.5:1', () => {
  const st = {}; let n = 0;
  for (const size of CI_SIZES) for (let seed = 1; seed <= 3; seed++) for (const cs of ['drop', 'perch']) {
    const sc = SCENES[cs](seed, size); sc.opt.dt = 1 / 60; sc.opt.draw = { data: null }; const sim = makeSim(sc.opt), tags = sc.setup(sim) || [];
    const LR = SIZES[size].lines, nl = LR.length / 4;
    for (let k = 0; k < 26 * 60; k++) {
      if (sc.each) sc.each(sim, tags);
      sim.step(); const B = sim.B; if (!B || !B.PW.glyphs) continue; const GB = B.PW.glyphs, BI = B.PERCH_INK.bio, base = (i) => LR[4 * i + 1] + BI.a * (LR[4 * i + 3] - LR[4 * i + 1]) / (BI.a + BI.d);
      for (const b of B.PERCHED) {
        const s = b.s, P = b.P; if (!s || b.st !== 'perch' || !P || !P.up || s.seenF !== B.DF()) continue;
        const q = drawnBox(sim, b), blk = P.kind === 'link' ? 'links' : P.kind, o = st[blk] || (st[blk] = { n: 0, into: -1e9, intoAt: '', hit: 0, hitAt: '', halo: 0, haloAt: '' }), at = `${cs} ${size} ${seed} t ${sim.t.toFixed(2)} ${b.kind}`; o.n++; n++;
        if (blk !== 'links') {
          let ln = 0; while (ln < nl - 1 && !(P.fy <= LR[4 * ln + 3])) ln++;
          const above = blk === 'credit' ? base(nl - 1) : ln ? base(ln - 1) : base(0) - (LR[5] - LR[1]), into = above - q[1];
          if (into > o.into) { o.into = into; o.intoAt = at; }
        }
        const e = Math.max(s.haloE || 0, 0.5), hm = {}, ha = {};
        for (const g of GB) {
          if (g[0] < q[2] && g[2] > q[0] && g[1] < q[3] && g[3] > q[1]) { o.hit++; o.hitAt = o.hitAt || `${at} word ${g[4]}`; }
          for (let y = g[1] + 0.25; y < g[3]; y += 0.5) for (let x = g[0] + 0.25; x < g[2]; x += 0.5) {
            const d = Math.hypot(Math.max(q[0] - x, x - q[2], 0), Math.max(q[1] - y, y - q[3], 0)); ha[g[4]] = (ha[g[4]] || 0) + 1; if (d < 4 * e) hm[g[4]] = (hm[g[4]] || 0) + HALO_A * Math.exp(-d / e);
          }
        }
        for (const w in hm) if (hm[w] / ha[w] > o.halo) { o.halo = hm[w] / ha[w]; o.haloAt = `${at} word ${w}`; }
      }
    }
  }
  for (const [k, o] of Object.entries(st)) console.log(`# ${k}: ${o.n} drawn perched frames; its top into the line above at most ${o.into.toFixed(2)} px (${o.intoAt}); its box on a glyph's ${o.hit} (${o.hitAt || 'none'}); the night halo's mean over a word at most ${o.halo.toFixed(4)} (${o.haloAt}; the bound ${HALO_WORD[k]})`);
  assert.ok(st.line && st.line.n > 2000 && st.credit && st.credit.n > 100 && st.links && st.links.n > 200, `too few frames on the small text (${n})`);
  for (const [k, o] of Object.entries(st)) {
    if (k !== 'links') assert.ok(o.into <= 0.5, `a bird on the ${k} ${o.into.toFixed(2)} px into the line above (${o.intoAt})`);
    assert.equal(o.hit, 0, `a bird on the ${k} drawn over a glyph's box on ${o.hit} frames (${o.hitAt})`);
    assert.ok(o.halo <= HALO_WORD[k], `a bird's night halo on the ${k} lit a word's glyphs ${o.halo.toFixed(4)} (${o.haloAt}), over ${HALO_WORD[k]}`);
  }
});

function groupRun(size, sky, seeds, secs) {
  const G = new Map(), o = { maxP: 0, leaves: [] };
  for (let seed = 1; seed <= seeds; seed++) {
    const sim = makeSim({ size, seed, sky }); sim.step(); const B = sim.B, seen = new WeakSet(), gone = new WeakSet();
    sim.run(secs, () => {
      let n = 0;
      for (const b of B.PERCHED) {
        const P = b.P; if (!P) continue; if (P.li >= 0) n++;
        if (b.st === 'perch' && !seen.has(P)) { seen.add(P); if (P.grp) { const k = seed + ':' + P.grp, g = G.get(k) || { touch: [], wds: [], k: [], left: [] }; g.touch.push(sim.t); g.wds.push(P.wd); g.k.push(P.k); G.set(k, g); P.gk = k; } }
        if (P.leaving && seen.has(P) && !gone.has(P)) { gone.add(P); o.leaves.push(P.leaving.why); if (P.gk) G.get(P.gk).left.push([sim.t, P.leaving.why]); }
      }
      o.maxP = Math.max(o.maxP, n);
    });
  }
  o.G = [...G.values()]; return o;
}
test('a flock in reach sends 3 to 8 down together over different words, their touches 0.2-1.5 s apart; they leave in ones and twos; never more than PMAX perched', () => {
  for (const [size, cap] of [['960x600', 14], ['390x844', 10]]) {
    const o = groupRun(size, 'clear', 8, 300), sizes = {}, gaps = []; let same = 0, pairs = 0, kOut = 0, three = 0;
    for (const g of o.G) {
      sizes[g.touch.length] = (sizes[g.touch.length] || 0) + 1; g.touch.sort((a, b) => a - b);
      for (let i = 1; i < g.touch.length; i++) gaps.push(g.touch[i] - g.touch[i - 1]);
      for (let i = 0; i < g.wds.length; i++) for (let j = i + 1; j < g.wds.length; j++) { pairs++; if (g.wds[i] === g.wds[j]) same++; }
      if (Math.max(...g.k) / Math.min(...g.k) > 1 / (1 - 0.4) + 1e-9) kOut++;
      const L = g.left.filter(([, w]) => w !== 'startle').map(([t]) => t).sort((a, b) => a - b);
      for (let i = 2; i < L.length; i++) if (L[i] - L[i - 2] < 1.5) three++;
    }
    gaps.sort((a, b) => a - b); const inb = gaps.filter((x) => x >= 0.2 && x <= 1.5).length, big = Object.keys(sizes).map(Number).filter((k) => k >= 3).reduce((a, k) => a + sizes[k], 0);
    const why = {}; for (const w of o.leaves) why[w] = (why[w] || 0) + 1;
    console.log(`# ${size}: ${o.G.length} groups by size ${JSON.stringify(sizes)}; touch gaps ${gaps.length}, ${inb} within 0.2-1.5 s, least ${gaps.length ? gaps[0].toFixed(2) : '-'} s, most ${gaps.length ? gaps[gaps.length - 1].toFixed(2) : '-'} s; pairs on one word ${same} of ${pairs}; groups past one depth class ${kOut}; three leaving within 1.5 s ${three}; leaves ${JSON.stringify(why)}; most perched at once ${o.maxP} (PMAX ${cap})`);
    assert.ok(big >= 1, `${size}: no group of 3 or more`);
    assert.ok(Object.keys(sizes).map(Number).some((k) => k >= 5), `${size}: no group of 5 or more`);
    assert.ok(Math.max(...Object.keys(sizes).map(Number)) <= 8, `${size}: a group over 8`);
    assert.ok(gaps.length >= 10 && gaps[0] >= 0.2, `${size}: touches ${gaps[0].toFixed(2)} s apart`);
    assert.ok(inb >= 0.6 * gaps.length, `${size}: only ${inb} of ${gaps.length} touch gaps within 0.2-1.5 s`);
    assert.ok(same <= 0.5 * pairs, `${size}: ${same} of ${pairs} group pairs on one word`);
    assert.equal(kOut, 0, `${size}: ${kOut} groups past one depth class`);
    assert.equal(three, 0, `${size}: three of a group left within 1.5 s ${three} times, unstartled`);
    assert.ok(o.maxP <= cap, `${size}: ${o.maxP} perched at once, over ${cap}`);
  }
  const n = groupRun('960x600', undefined, 3, 300);
  console.log(`# 960x600 by moonlight: most perched at once ${n.maxP} (8)`);
  assert.ok(n.maxP <= 8, `by moonlight ${n.maxP} perched at once, over 8`);
});
