// birds-motion.mjs: the ink birds' drawn motion, frame by frame, in the headless sim run as the page's loop runs it
// (fixed 1/60 s steps; the camera and the birds drawn between the last two: tools/birds/sim.mjs, o.frames). A drawn
// bird's form (its 46 points about its body) and its body on the window are bounded in their second difference: no
// snap, no flicker, no jump (the owner, 2026-11-14: "the birds sometimes feel choppy at times (esp when they
// land/takeoff, but not only then) and not 100% smooth as intended"). The bounds are per kind, by its wingbeat rate.
//   node --test test/birds-motion.mjs        CI (tools/checks/35-birds.sh: a process a test); BIRDS_N=8 for more seeds
import { test } from 'node:test';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { makeSim, SIZES } from '../tools/birds/sim.mjs';
import { SCENES, CI_SIZES, SIDE_SIZES } from './birds-scenes.mjs';

const NV = 46, SEEDS = +(process.env.BIRDS_N || 4), RATE = { gull: 1.95, crow: 2.45, swallow: 4.8, finch: 3 };
/* a scene at hz frames a second for secs: the tagged birds' drawn records, frame by frame */
function run(cs, seed, hz, secs, each, size, all, sched) {
  const sc = SCENES[cs](seed, size || '960x600'); sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null };
  const sim = makeSim(sc.opt); const tags = sc.setup(sim) || [];
  const tr = new Map(), lp = new Map(), nl = new Map(), nn = new Map();
  let tm = 0;
  for (let k = 0; k < Math.round(secs * hz); k++) {
    const fd = sched ? sched(k) : 1 / hz; tm += fd;
    const n = sim.frame(fd); if (!sim.B) continue; const DF = sim.B.DF();   // (no step yet in the first frames at a high rate)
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
/* the seeds a scene is flown on here: 1 to 6 (or BIRDS_N), and any the live sim found a fault on beyond them (cursor 12:
   a landing onto a pointer stopped dead at the window's edge, 1.84x the form bound at 240 Hz, the hub's live-sim run of
   2026-12-03) */
const EXTRA = { cursor: [12] };
function seedsOf(cs) { const n = Math.max(SEEDS, 6), out = []; for (let s = 1; s <= n; s++) out.push(s); for (const s of EXTRA[cs] || []) if (s > n) out.push(s); return out; }
/* the worst form and body second differences over the landing scenes, each over its bound (1: at the bound) */
function jumps(hz, scenes, states) {
  const k60 = (60 / hz) ** 2; let worst = { f: 0 }, worstB = { b: 0 };
  for (const cs of scenes) for (const size of CI_SIZES) for (const seed of seedsOf(cs)) for (const F of run(cs, seed, hz, 24, null, size).values())   // (a phone too, the hub's review 3: a snap up after a landing there read 3.9x the bound; with the frame's own pose a landing onto the pointer there holds too)
    for (let n = 1; n < F.length - 1; n++) {
      const a = F[n - 1], b = F[n], c = F[n + 1]; if (a.k < 10 || b.k !== a.k + 1 || c.k !== b.k + 1 || b.span < 6 || (states && !states.includes(b.st) && !(b.st === 'fly' && states.includes('takeoff') && b.lv <= 2 * hz))) continue;   // ('takeoff': flying, within 2 s of its perch)   // (the first frames: the scene was set up on the step clock)
      const lim = 0.25 * k60 * Math.max(1, ((RATE[b.kind] || 2) / 1.95) ** 2) * 1.2, f = d2(a, b, c) / b.span / lim;
      const bb = Math.hypot(a.hb[0] - 2 * b.hb[0] + c.hb[0], a.hb[1] - 2 * b.hb[1] + c.hb[1]) / b.span / (0.1 * Math.max(k60, 0.3));   // (at 144 Hz 0.03 span a frame: the hub review's 0.02-0.03)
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

/* (the audit's bird-frame-time-pose) everything posed reads the frame's own time, not the step's: at 144 Hz a bird's
   drawn form changes as much on the frames that took no step as on those that did (main: the wings moved on 42 % of
   frames, a fine judder at 120-165 Hz) */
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

/* (the audit's bird-leap-up) a bird leaves its perch upward: the perch's motion is its foot's, not its body's rest
   point (main: the crouch and the rest re-solved under it counted as the perch moving down; 48 of 53 leaps went down) */
test('a leap off a perch goes up', () => {
  let n = 0, down = 0, worst = 1e9;
  for (let seed = 1; seed <= SEEDS; seed++) {
    const sc = SCENES.perch(seed, '960x600'); sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null };
    const sim = makeSim(sc.opt); sc.setup(sim); const was = new Map();
    for (let k = 0; k < 95 * 60; k++) {
      const pc = sim.C.pos.slice(); sim.frame(1 / 60);   // (drawn: the draw once wrote the perch's rest)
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
      if (prev && prev.st === 'fly' && b.st === 'fly' && prev.v) {   // (moving: a frame's step against the last frame's, where it moved at all)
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

/* (the audit's bird-offview-members) a flock is stepped as unseen (coarsely, held in its places) only while no bird of it
   could be seen: no bird drawn inside the window belongs to such a flock (main: one far from its leader, a joiner or a
   straggler, was drawn in view, 96 px wide, while its flock stepped by its leader's place out of view: held, then snapped
   11 px into its place) */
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

/* (with bird-lost-steps: the landing's switch to its last leg loses no step) the 144 Hz bound on landing and perched birds */
function highHz(hz) {   // (the displays a visitor has: 144, 165 and 240 Hz; each a test of its own below)
  // (every perched frame, those where a walk hands on from one ledge to the next too: the test below meets those on
  // purpose)
  const { worst, worstB } = jumps(hz, ['perch', 'drop', 'click', 'cursor'], ['appr', 'land', 'perch', 'takeoff']);
  console.log(`# ${hz} Hz: worst form step ${worst.f.toFixed(2)} of its bound (${worst.at}), body ${worstB.b.toFixed(2)} (${worstB.at})`);
  assert.ok(worst.f <= 1, `form jump ${worst.f.toFixed(2)}x its bound at ${worst.at}`);
  assert.ok(worstB.b <= 1, `body jump ${worstB.b.toFixed(2)}x its bound at ${worstB.at}`);
}
test('144 Hz: no landing or perched bird\'s drawn form or body jumps', () => highHz(144));
test('165 Hz: no landing or perched bird\'s drawn form or body jumps', () => highHz(165));
test('240 Hz: no landing or perched bird\'s drawn form or body jumps', () => highHz(240));
/* (wave 2's re-measure, 2026-11-25) a landing in the page's wind along the camera's way: with a 6.5 m/s tail wind the
   approach slows below the wind, so through the air the bird drifts backwards; drawn along its air velocity, it swung
   through straight down and its attitude flipped in a frame (gale seed 1: 1.93x the 60 Hz bound, 5.43x at 144 Hz)
   (and its approach: a low bird given a perch had its wind switched at once from the log law at its height to the
   step's 40 m one, which the approach is planned in; its velocity stepped 4 m/s in a gale, 1.35x the 144 Hz bound) */
function galeJumps(hz) {   // (each a test of its own below: tools/checks/35-birds.sh finds a test by its plain name)
  const { worst, worstB } = jumps(hz, ['gale', 'galeCursor'], ['appr', 'land', 'perch', 'takeoff']);
  console.log(`# ${hz} Hz gale: worst form step ${worst.f.toFixed(2)} of its bound (${worst.at}), body ${worstB.b.toFixed(2)} (${worstB.at})`);
  assert.ok(worst.f <= 1, `form jump ${worst.f.toFixed(2)}x its bound at ${worst.at}`);
  assert.ok(worstB.b <= 1, `body jump ${worstB.b.toFixed(2)}x its bound at ${worstB.at}`);
}
test('60 Hz: no landing in a gale flips its attitude (drawn form and body within their bounds)', () => galeJumps(60));
/* (the life on the words, 2026-12-27) the wind's switch itself: these seeds' landings no longer give a perch to a bird low in
   the gale (the drawn form at 0.40 of its bound, 0.49 with the switch made at once), so the velocity is read too. A bird with
   a perch, in the gale scenes, steps its velocity at most 1.5 m/s in a 1/60 s step: measured 0.75 (galeCursor 820x1180
   seed 5, a landing); the wind switched at once 2.68 (galeCursor 960x600 seed 1 at 1.03 s, 53 m up: its wind 2.66 m/s
   off the step's one) */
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
/* (the hub, 2026-12-09: the gale-flips plant went uncaught) a landing slowed below a tail wind drifts back through the air
   (up to 11 m/s in these scenes); drawn along that air velocity it faces back down its way. Since the wind eases in at a
   landing (210) the swing is smooth, inside the jump bounds above, so it is measured as what is seen: before the flare
   turns it toward its perched yaw (its first quarter, the blend under 0.16), the drawn body's way within 90 deg of its
   heading on every frame (main, CI's seeds: 0 of 9,760 frames, the worst 77 deg; drawn along the drift, 365, to 180 deg) */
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

/* (BACKLOG: bird-walk-across-strokes) a perched bird walking from one ledge of a stroke onto the next stands on the ink
   under its foot all the way: its support hands on with no snap. Once its body dropped 2.5 px in one frame there (drop 3,
   144 Hz), and the 144 Hz bound set those frames aside; the ledges along a stroke now meet at one height and the bound
   holds there too. The scenes' own walks cross a ledge on a few frames, so here every bird on the name is sent walking,
   each way in turn, over the life scenes' minute, drawn at 144 Hz: its body's second difference on every frame its
   ledge changes, within the 144 Hz body bound (measured: 993 frames, worst 0.26x; the support 2.5 px off between
   neighbouring ledges, 2.39x) */
/* the life scene's gull sent to a ledge of the name that has a neighbour along its stroke (a letter's run: 260 PW.nameG):
   the name's ledges found fresh, its e, k, h and o hold one each and no walk; the walks are along the Z's run */
function toWalkable(sim, b) {
  const B = sim.B, G = B.PW.nameG || []; if (!b || !G.some((g) => g.length > 1)) return;
  const P0 = b.P, i = B.PERCHED.indexOf(b); if (i >= 0) B.PERCHED.splice(i, 1); if (B.PW.appr === b) B.PW.appr = null; b.P = null;   // (its first approach let go, as 264's perchFree: sent twice, it stood in the perched list twice)
  for (let k = 0; k < 4000; k++) { const P = sim.B.pickLedge(b, b.r, 'name'); if (P && G.some((g) => g.length > 1 && g.includes(P.li))) { sim.B.startApproach(b, P, 0); return; } }
  if (P0) sim.B.startApproach(b, P0, 0);   // (none free, the visit's first arrival on the name first: back on its own approach, never left approaching nothing)
}
test('144 Hz: a bird walking from one ledge onto the next along the name does not snap', () => {
  const hz = 144, k60 = (60 / hz) ** 2; let walks = 0, cross = 0, worst = 0, at = '';
  for (const size of CI_SIZES) for (let seed = 1; seed <= 12; seed++) {   // (12 seeds: the name's ledges found fresh, fewer birds on any one letter than on the Z's top alone)
    const sc = SCENES.life(seed, size); sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null };
    const sim = makeSim(sc.opt); const tags = sc.setup(sim) || [], H = new Map(); let dir = 1; toWalkable(sim, tags[0]);
    for (let k = 0; k < 60 * hz; k++) {
      if (sc.each) sc.each(sim, tags);
      if (sim.B) for (const b of sim.B.PERCHED) {   // (on the name, not walking: sent off along the stroke, the longest walk it plans)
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

/* (BACKLOG: narrow-glyph hop-turns at 144 Hz) a hop-turn is a hop from one rest to the next: its rest eased from the one
   it stood at to the one it will stand at, its lift along the hop's arc. Once, on a 6 px glyph, its rest kinked 1.12x the
   144 Hz body bound (drop 2 frame 2384). The scenes' own turns are few and land where the draws put them, so here every
   perched bird is turned round (each way in turn, as its own hop-turn does, its next act put off past it) every 1.5 s
   from 2.2 s after its touch, over the life scenes' minute, drawn at 144 Hz; most stand on ledges of 10 px or less. Its
   body's second difference on every frame of a turn, within the 144 Hz body bound (measured: 493 turns, 45,147 frames,
   worst 0.58x on a 4.8 px ledge; the hop's lift in at once, not along its arc, 5.38x). (The hub, 2026-12-26 21:33Z: the
   small text's birds) on the line, the credit and the links a bird turns round on its feet, no hop (264: a hop lifts it a
   sixth of its height, into the line above): those turns too, as its own are */
test('144 Hz: a hop-turn on a narrow glyph does not kink (every perched bird turned round)', () => {
  const hz = 144, k60 = (60 / hz) ** 2; let turns = 0, frames = 0, narrow = 0, worst = 0, at = '';
  for (const size of CI_SIZES) for (let seed = 1; seed <= 8; seed++) {
    const sc = SCENES.life(seed, size); sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null };
    const sim = makeSim(sc.opt); const tags = sc.setup(sim) || [], H = new Map(), next = new Map();
    for (let k = 0; k < 60 * hz; k++) {
      if (sc.each) sc.each(sim, tags);
      if (sim.B) for (const b of sim.B.PERCHED) {   // (standing, settled, not mid-turn: turned round, a hop-turn's own fields)
        const P = b.P; if (b.st !== 'perch' || !P || P.kind === 'pointer' || P.leaving || P.walk || P.act || sim.t - P.tt < 2.2) continue;
        if (P.yawTo !== undefined && sim.t - P.yawT < P.yawD + 0.3) continue;
        if ((next.get(b) || 0) > sim.t) continue; next.set(b, sim.t + 1.5);
        const y = P.yaw || 0, to = (y >= 0 ? -1 : 1) * Math.max(60, Math.abs(y));
        P.yaw0 = y; P.yawTo = to; P.yawT = sim.t; P.yawD = 0.2 + 0.2 * ((turns * 7919) % 100) / 100; P.hopTurn = !P.up; P.face = to >= 0 ? 1 : -1;
        P.nextAct = sim.t + P.yawD + 1; turns++;   // (as its own hop-turn puts off its next act: no other turn starts inside this one)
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

/* (the audit's bird-lost-steps) a state switch flies the step it switches in: no bird in the air stands still for a
   step while it moves (main: every landing's switch to its last leg, and each replan, go-round and give-up, lost one
   step: a reversal of 1-4 px on the window) */
test('no bird in the air loses a step (a state switch flies the step it switches in)', () => {
  let lost = 0, at = '';
  /* (the life on the words, 2026-12-27) with ledges on every word none of those seeds joins a flock off view now: perch and
     click seed 20 do (a bird taking off to join one throws away its unflown time: 2 lost steps each with the plant) */
  const LOST = { perch: [9, 15, 16, 20], drop: [7, 14], click: [9, 20] };   // (and the seeds the live sim found losing one beyond SEEDS: a bird taking off to join a flock off view, or one split off it to land, threw away the time the flock had not yet flown, the hub's live-sim run of 2026-12-03)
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
    if (sim.B) for (const b of sim.B.BIRDS) was.set(b, b.st);   // (each bird's state as the watch begins: a landing already under way when it begins (the visit's first arrival, 264, down by 3-4 s, inside a scene's setup) was not begun in it)
    for (let k = 0; k < 80 * 60; k++) {   // (80 s: long enough for birds to land, leave and land again)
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

/* its feet as drawn on the window (CSS px): its perch's share of the way (P.fk: FOOT_K on the name, 260 FOOT_TOP on the small text) from its shoulder to its tail's end in its perched pose (230
   footOf, the same point whatever its wings do), placed with its body and its basis and flattened as 230 placeAt draws it */
function footAt(sim, b) {
  const B = sim.B, C = sim.C, W = sim.W, H = sim.H, s = b.s, F = B.footOf(s.kind, b.P ? b.P.fk : undefined), M = s.B, q = s.flat || 0, sp = b.sz;
  const d = [0, 3, 6].map((j) => M[j] * C.f[0] + M[j + 1] * C.f[1] + M[j + 2] * C.f[2]), e = q * (F[0] * d[0] + F[1] * d[1] + F[2] * d[2]);
  const x = (F[0] - e * d[0]) * sp, y = (F[1] - e * d[1]) * sp, z = (F[2] - e * d[2]) * sp, R = [0, 1, 2].map((i) => s.body[i] + x * M[i] + y * M[3 + i] + z * M[6 + i]);
  const zc = R[0] * C.f[0] + R[1] * C.f[1] + R[2] * C.f[2];
  return [W / 2 + (R[0] * C.r[0] + R[1] * C.r[1] + R[2] * C.r[2]) / zc * (W / 2) / B.VW.tanX, H / 2 - (R[0] * C.u[0] + R[1] * C.u[1] + R[2] * C.u[2]) / zc / B.VW.tanY * (H / 2)];
}
/* the window's y (CSS px, down) of every drawn point of a bird, its body's outline too (its spheres' discs, its breast's
   root, its beak's tip: s.BT, device px up, the sim's one a CSS px): its top and its bottom */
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
/* (the owner, 2026-12-25) a perched bird stands on its ink: its feet (footAt) on the ink straight under them, the rest of it
   over and below them (before, seated, its feet were its body's bottom, vertices 0, 2 and 3) */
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
        if (P.hop || (P.yawTo !== undefined && sim.t - P.yawT < P.yawD)) continue;   // (a hop or a turn lifts it on purpose)
        B.perchFoot(P, FT); const sp = B.perchSpan(b, P.k), L = B.ledges(), own = L[P.li]; let air = 1e9, sink = -1e9;
        /* the ink it may stand on: its own ledge and the neighbouring glyphs' on its row (the hub's review 3: a bird on a
           narrow link top rests on the next letter's ink, never sinks into it); found here, not read from the bird */
        const ink = L.filter((q) => q === own || (q.kind === own.kind && Math.abs(q.y - own.y) <= 0.6 * sp && Math.abs(q.x - own.x) <= 2.5 * sp)).map((q) => q.pts);
        {   // (its feet's gap to the ink straight under them, in the window, less the pen's half width)
          const [sx, sy] = footAt(sim, b);
          let top = NaN; for (const q of ink) { const n = q.length, xc = Math.max(q[0][0], Math.min(q[n - 1][0], sx)); if (Math.abs(sx - xc) > 2) continue; const y = B.surfY(q, xc); if (y === y && !(y >= top)) top = y; }   // (only ink under it, the pen's round end 2 px past a ledge's last point included: a point farther beside a ledge's end is not on it)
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
  // (its rest solved on every frame from its pose as drawn: its feet where the perch's foot is, on its own ledge's ink)
  assert.ok(sinkMax <= 4, `a perched bird's ink sank ${sinkMax.toFixed(2)} px into the letters (${sinkAt})`);
  assert.ok(runMax <= 9, `a perched bird stood over 1 px above its ink for ${runMax} frames (${runAt})`);
  assert.ok(over <= 0.01 * n, `${over} of ${n} perched frames over 1 px above the ink (most ${max.toFixed(2)} px, ${at})`);
});

/* (what it guards: no bird perched on the name stands under a stroke, its body inside a closed counter or under a
   crossbar, where the letters drawn over it read as a bird inside the letter: the PC's #314 frames, a crow inside the
   Z. Before the head-room cut, 5.9% of the name's perched frames had points of the bird inside the ink above its
   ledge. 35-birds.sh's plant lets every ledge through. Since the hub's 11:20Z the bar reads as drawn: a wingtip or tail tip
   behind a stroke shows as behind it; its body never, and at most 15 % of it: behindInk, below) */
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

/* (the hub, 2026-12-10 09:44Z; a report since 12:00Z: the owner wants birds on the letters themselves, chosen fresh, so no
   one letter wears a fixed mark) a perched bird over a letter's top: its feet
   above the name's middle band (MEAN its lowercase tops, BASE its letters' foot: name units, 260's PERCH_INK) and on the
   highest ink under the middle third of its drawn box (4 units' room): there it reads as an accent (the Z's top: "Zhou"
   with a caron; an e's top, an o's). Beside the letters (the u's tail, a k's foot) the ink under it
   rises above its feet, or its feet sit low on a stroke between the letters */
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
/* (the hub, 2026-12-10 11:20Z) a perched gull behind the name's strokes: the letters are drawn over the birds, so a wingtip
   or tail tip passing behind a stroke shows as behind it. Bounded: the gull's body (the 4 vertices on its body bone and its
   body point) never behind the ink, and at most 15 % of its drawn pixels (its triangles sampled every half CSS px), above
   its own ledge's surface less 2 px (below that it stands on its stroke) */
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
/* (the hub, 2026-12-11 00:10Z, on the owner's "why doesn it perch on other letters too ... it shouldnt be any set value")
   the name's letters that hold a ledge, both sizes: at least 6 of the 9, the ones without named with the finder's reason
   (260 nameLedges' own tests, 2026-12-11): the first e, 14.7 % of ink in a seated gull's reach (the D's loop and its
   own); the r, its shoulder sharp (the chain 17-23 units a column) and its flanks 42-45 deg; the u, its tail 21-33 deg
   and, where under 22 deg, 13.4 % of ink in reach (its own arm). The D holds its swash's top since the name box's top
   is read as sky. Letters by x in the name's units (LETTERS, below: the letter-first draw's own). (The hub, 2026-12-26
   21:33Z: "every letter of the name that can hold the new, narrower upright bird (REACH was set for the flat seated gull:
   measure it again)") measured again on the standing gull (260 REACH, SLOPE): at least 7, the first e now among them; the r
   (its shoulder sharp) and the u (its tail steep, its own arm in reach) still without */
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

/* (the hub, 2026-12-10) every name ledge, not only those the scenes' draws happen to use: a gull sent to each in turn, at
   both sizes, the eye flying and held (held: a scene whose wind is 5 m/s or more, so a perch standing still can be held),
   perched 15 s: its body never behind the ink and at most 15 % of it (behindInk), and every walk planned from it (each way,
   at both step sizes, every half second) ends on its stroke within 2 px of its own height. Ledges 11 and 12 (and 0 once a
   gull turned) stood a gull in the strokes, and ledge 6's walk ran on 2.2 px down a stroke's curl, while the scenes passed by
   never using them. Over a letter's top: reported */
test('every name ledge holds a perched gull before its strokes (its body never behind the ink, at most 15 % of it), and every walk from it ends on its stroke (each ledge, both sizes, the eye flying and held)', () => {
  let ledges = 0, down = 0, frames = 0, bad = 0, walks = 0, off = 0, over = 0, body = 0, worst = 0; const miss = [], at = [];
  for (const size of CI_SIZES) for (const held of [false, true]) {
    let seed = 1; if (held) { while (seed < 64) { const o = SCENES.perch(seed, size).opt; if (Math.hypot(o.wind[0], o.wind[1]) >= 5) break; seed++; } }
    const probe = SCENES.perch(seed, size); probe.opt.draw = { data: null }; if (held) { probe.opt.speed = 0; probe.opt.yaw = 0; }
    const ps = makeSim(probe.opt); ps.run(0.5); const N = ps.B.ledges().filter((l) => l.kind === 'name').length;
    for (let li = 0; li < N; li++) {
      const sc = SCENES.perch(seed, size); sc.opt.dt = 1 / 60; sc.opt.draw = { data: null }; if (held) { sc.opt.speed = 0; sc.opt.yaw = 0; }
      const sim = makeSim(sc.opt); sim.run(0.5); ledges++;
      /* (the visit's first arrival, 264, holds the name: its ledges lie within a gull's individual distance of one another,
         so while it comes in or sits there no other gull is given one) sent off once down, and gone, before the ledge is tried */
      for (let k = 0; k < 30 * 60; k++) { const fa = sim.B.PERCHED.filter((q) => q.fa); if (!fa.length) break; for (const q of fa) if (q.st === 'perch' && q.P && !q.P.leaving) sim.B.leave(q, 'startle'); sim.step(); }
      /* (2026-12-11, the tablet) from one side and, should that side's gull be leaving the window by the ledge's half (260
         edgeAway declines it there: 820x1180's ledges 0, 2, 4 and 17 from +-0.7), from the other */
      let P = null, b = null;
      for (const sd of li % 2 ? [0.7, -0.7] : [-0.7, 0.7]) {
        b = sim.flock(sim.ahead(45, sd, 6), 'single', 'gull', 1, sim.heading()).lead;
        for (let k = 0; k < 4000 && !(P && P.li === li); k++) P = sim.B.pickLedge(b, b.r);   // (a letter drawn first, then a ledge on it (260): a ledge of the Z's run is one draw in 45 of the name's, fewer of all)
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
        if ((k - k0) % 30 === 0 && !Q.walk) for (const dir of [-1, 1]) for (const f of [0.08, 0.22]) {   // (every half second, by the step: the clock's remainder missed beats as t0 grew)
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

/* and every perched frame on the name, through the perch, drop and click scenes and the world left to itself (seeds 1-3,
   both sizes, 30 s each; the first arrival's own landing in every one): none with its body behind the ink, none over 15 %
   behind it (behindInk); how many stand over a letter's top, reported */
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

/* (the hub, 2026-12-10 12:00Z; the owner, 2026-11-06: "why is it only some spots. it shouldnt be any set value") the
   name offers perches on many of its letters, each found fresh from its ink (260): at both sizes, ledges on at least 5
   of its letters (measured: the second e, the k, the Z, the h and the o; the D, the first e, the r and the u hold none
   that keeps a perched gull before their strokes and standing on them). The letters by their extent in the name's own units */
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

/* (the hub, 2026-12-10 13:08Z) the name's landings spread over its letters: a letter first, each that holds a ledge alike,
   then a ledge on it (260 pickLedge), so the Z's top (9 of 13 ledges) does not take most of them. By day, where the name
   holds birds (the natural scene in the day sky, 6 minutes, seeds 1-12, both sizes; the scenes' own 30 s land a gull on it a
   few times), every letter with a ledge gets at least 5 % of the name's landings: a floor for a letter the flight starves.
   The draw itself is bounded where it is made (test/unit/letters.mjs: each letter 10 % of 1,000 draws or more, an even share
   of six 16.7 %). The bar was 10 % here with five letters; with six, these ~120 landings put an even letter under it by
   chance (the hub, 2026-12-11 01:11Z): the h 9.9 % (seeds 1-12), 8.0 % (13-24) and 14.1 % (25-36), the k 8.7 % (25-36).
   That is the noise 5 % allows for */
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

/* (what it guards: a second landing drawn as smoothly as a first, at 144 Hz, where a snap of a few px is over its bound.
   35-birds.sh's plant takes away the wings' crossfade at a change of what they do: 2.40x the form bound. A perched bird
   now stands on its feet, so the first perch's rest kept at the second touch no longer shows, and the flare's reset is
   made twice: neither can be planted here, the hub's review 3) */
test('a bird\'s second landing is as smooth as its first (land, leave, land: every frame bounded)', () => {
  const k60 = (60 / 144) ** 2; let worst = { f: 0 }, worstB = { b: 0 }, frames = 0;   // (at 144 Hz: a snap of a few px reads at 60 Hz within a frame's bound)
  /* (each landed bird made to land again: off its perch after 3 s, back to a ledge 4 s after its take-off, so a second
     landing is always scored whatever the scene's own timing: since the glides the natural scene's birds seldom land twice) */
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

/* (35-birds.sh's plant on 235's foldL) a landing begun inside a leap: the body the leap was folding away eased out from
   where the leap left it, never dropped in a frame. On b8b9ccb the perch scene's own timing made one (820x1180 seed 4: a
   gull off the name and straight back onto it from a passing flock, 0.03 s after its perch, its fold at 0.997) and the
   second-landing test above caught the plant there, 2.49x its form bound; the life on the words moved the scenes' flocks
   and none begins so now. So it is asked for: each perch scene's bird, 3 s down, leaves and is sent at once to another
   ledge of the word it left (4 px or more off), its last leg at once (as the visit's first arrival's: 264), and its drawn
   fold read frame by frame from its leave to 0.4 s into its landing. Its form is not scored here: a landing curve begun
   so jumps 0.24-0.34 of its span 0.15 s in, on b8b9ccb as here (made only by this forcing: the world's gate sends a bird
   so near in only from its cone, and the base's one came in at 0.48 of the form bound) */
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

/* (the hub's re-review) a real display's frames are not even: each a little early or late, now and then one dropped. The
   drawn motion is scored over the frames' own times (a second difference over uneven steps, at 60 Hz's scale) */
function jitter(hz, seed) { let r = seed * 2654435761 % 4294967296; const rnd = () => (r = (r * 1664525 + 1013904223) % 4294967296) / 4294967296;
  return (k) => (rnd() < 0.01 ? 2 : 1) / hz + (rnd() - 0.5) * 0.001; }
function uneven(hz) {   // (each a test of its own below: tools/checks/35-birds.sh finds a test by its plain name)
  let worst = { f: 0 }, worstB = { b: 0 }, frames = 0;
  for (const cs of ['perch', 'drop', 'cursor']) for (let seed = 1; seed <= SEEDS; seed++) for (const F of run(cs, seed, hz, 24, null, '960x600', false, jitter(hz, seed)).values())
    for (let n = 1; n < F.length - 1; n++) {
      const a = F[n - 1], b = F[n], c = F[n + 1]; if (a.k < 10 || b.k !== a.k + 1 || c.k !== b.k + 1 || b.span < 6 || (b.st !== 'land' && b.st !== 'perch' && b.st !== 'appr')) continue;
      const h1 = b.tm - a.tm, h2 = c.tm - b.tm, g = 2 / (h1 * h2 * (h1 + h2)) / 3600;   // (to 60 Hz's frame: the second difference a 1/60 s step would show)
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
        if (!s || b.st !== 'perch' || !P || P.kind === 'pointer' || P.leaving || P.walk || P.hop || s.seenF !== B.DF() || (P.yawTo !== undefined && sim.t - P.yawT < P.yawD + 0.05) || sim.t < P.tt) { was.delete(b); continue; }   // (from the touch: the hub's review 3 found a snap up 0.22 s after it)
        const r = P.rest, w = was.get(b); was.set(b, r); if (w === undefined) continue;
        const d = Math.abs(r - w); n++;
        if (d > 5) big++; if (d > max) { max = d; at = `${cs} ${size} ${seed} t ${sim.t.toFixed(2)}${P.act ? ' act ' + P.act.k : ''}`; }   // (from the touch, its acts too: its feet a fixed point of its form, so neither the settling pleats nor a rouse or a stretch moves its rest)
      }
    }
  }
  console.log(`# standing steps: ${n}; the rest changed over 5 px in a step ${big} times; most ${max.toFixed(2)} px (${at})`);
  assert.ok(n > 10000, 'too few standing steps');
  assert.ok(max <= 2, `a standing bird's rest changed ${max.toFixed(2)} px in one step (${at})`);
});

/* (the hub's review 3) a seeded flock's first frame: its way over the ground already its way through the air and the
   wind (air alone drew it up to 33 deg off its next step's way) */
test('a seeded bird\'s first way over the ground is its next step\'s (the wind in it)', () => {
  let n = 0, worst = 0, at = '';
  for (let seed = 1; seed <= 6; seed++) {
    const sc = SCENES.natural(seed, '960x600'); sc.opt.dt = 1 / 60; sc.opt.wind = [5 * Math.sin(seed), 5 * Math.cos(seed)];
    const sim = makeSim(sc.opt); if (sc.setup) sc.setup(sim);
    const had = new Set(), first = new Map();
    for (let k = 0; k < 40; k++) {
      const sow = k === 0 || sim.B.seeding(); sim.step(); const B = sim.B;
      for (const [b, a0] of first) { if (b.st !== 'fly') continue; const d = Math.abs(Math.atan2(Math.sin(Math.atan2(b.v[0], b.v[2]) - a0), Math.cos(Math.atan2(b.v[0], b.v[2]) - a0))) * 180 / Math.PI; n++; if (d > worst) { worst = d; at = `natural ${seed} bird ${b.id}`; } }
      first.clear(); for (const b of B.BIRDS) if (!had.has(b)) { had.add(b); if (sow && b.st === 'fly') first.set(b, Math.atan2(b.v0[0], b.v0[2])); }
    }
  }
  console.log(`# seeded birds: ${n}; their first way off the next step's by at most ${worst.toFixed(2)} deg (${at})`);
  assert.ok(n > 20, 'too few seeded birds');
  assert.ok(worst <= 5, `a seeded bird's first way was ${worst.toFixed(2)} deg off its next step's (${at})`);
});

/* (the hub's review 3, B) a bird that leaves mid-hop on a walk: the hop's lift eased out with the crouch, never dropped
   (it fell 4.5 px in one 144 Hz frame: a body second difference 1.9 times the bound). 10 seeds a size, not 6: at 10 a
   leave in the middle of a turn showed (the turn's pose ignored the crouch, and at the turn's end the crouch and lift came
   in at once: 1.89x, perch 390x844 seed 8, frame 13), on main too; 35-birds.sh's plant takes the turn's handover away */
test('144 Hz: a bird leaving in the middle of a hop eases its hop down (no drop)', () => {
  let n = 0, worst = 0, at = '';
  for (const size of CI_SIZES) for (let seed = 1; seed <= 10; seed++) {
    const sc = SCENES.perch(seed, size); sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null };
    const sim = makeSim(sc.opt); const [b] = sc.setup(sim); let st = 0, left = -1; const hb = [];
    for (let k = 0; k < 40 * 144; k++) {
      sim.frame(1 / 144); const P = b.P, s = b.s, B = sim.B;
      if (st === 0 && b.st === 'perch' && P && sim.t - P.tt > 2 && !P.act) { P.walk = { dir: 1, n: 2, step: 0.08 * B.perchSpan(b, P.k), t0: sim.t, x0: P.x }; st = 1; }   // (a walk made)
      else if (st === 1 && P && P.walk && sim.t - P.walk.t0 > 0.11 && sim.t - P.walk.t0 < 0.13) { B.leave(b, 'own'); st = 2; left = k; }   // (left at the top of its first hop)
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
/* (the hub's round 8, made on purpose) a bird that leaves in the middle of a hop-turn: the turn held where it was drawn and
   its lift handed to the leave, never drawn on to its end with the crouch and the lift coming in at once (1.89x the 144 Hz
   bound). The mid-hop test above met such a turn only by chance (390x844 seed 8), and PR C's crossings moved the scenes'
   turns off its leaves: so here each scene starts a hop-turn of 150 deg over 0.3 s and leaves at its middle */
test('144 Hz: a bird leaving in the middle of a hop-turn holds its turn (no snap)', () => {
  let n = 0, worst = 0, at = '';
  for (const size of CI_SIZES) for (let seed = 1; seed <= 6; seed++) {
    const sc = SCENES.perch(seed, size); sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null };
    const sim = makeSim(sc.opt); const [b] = sc.setup(sim); let st = 0, left = -1; const hb = [];
    for (let k = 0; k < 40 * 144; k++) {
      sim.frame(1 / 144); const P = b.P, s = b.s, B = sim.B;
      if (st === 0 && b.st === 'perch' && P && sim.t - P.tt > 2.5 && !P.act && !P.walk && !(sim.t - P.yawT < P.yawD)) { P.nextAct = 1e9; P.yaw0 = P.yaw; P.yawTo = P.yaw + 150; P.yawD = 0.3; P.hopTurn = true; P.yawT = sim.t; st = 1; }   // (a hop-turn begun)
      else if (st === 1 && P && sim.t - P.yawT > 0.14 && sim.t - P.yawT < 0.16) { B.leave(b, 'own'); st = 2; left = k; }   // (left at its middle)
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

/* (the owner, 2026-12-25: "the birds should be more like this with part of body below where they land and in an upright-ish
   position") a perched bird stands on its ledge as a bird on a wire, part of it below: on every perched frame of the drop,
   perch and click scenes (6 seeds, both windows: its turns, hops, walks, rouses, stretches and take-offs, on the letters and
   on the pointer), 30-50 % of its drawn height under its feet (footAt: two fifths folded, and to half with its wings let
   down in a stretch). (Before, seated, it stood on top of its ink: none of it more than 2 px under its feet.) (The hub,
   2026-12-26 21:33Z: "Birds on the sentence and credit are smaller ... The words are drawn over them, always; measure
   that every word a bird stands behind stays readable (4.5:1 for the small text)") on the small text (the line, the
   credit and the links: 260 FOOT_TOP) it stands on its letter's top, at most TOP_BELOW of it under its feet (its tail's
   tip), so none of it is behind the letters' ink; on the name and the pointer, as the owner asked */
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

/* (the owner, 2026-12-01: "nvm don't use the small body/head bump") no bump on the M: a perched bird's wings are the wing
   model's own form in its perched pose, folded down its back; after the pose its folded wings are laid round its breast
   (the hub, 2026-12-26: 235 wingWrap, in placeAt), the pose itself the M's own */
const perchKinds = (sim) => Object.keys(sim.B.KINDS).filter((k) => sim.B.KINDS[k].perch);
/* no bump: every settled perched frame of the perch scenes poses the wing model's own vertices (LB.geom of the pose it
   holds), none moved off the M by its pose (the body and head bump of #559-#564 moved 34 of them) */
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
/* (the owner, 2026-12-25: "in an upright-ish position (not horizontally flat...)"; before it, 2026-11-28: "Y do the birds look
   like that when perched lol wtf?", 12-01: no body, no head bump) a perched bird stands up on its letter as a bird on a wire:
   its silhouette as drawn (its own triangles and its body, on a grid of 3 cells a CSS px), on every perched frame of the perch, drop and
   click scenes, 16 seeds, both windows (sampled 20 times a second), has its long axis 55-90 deg from level (the window's: it
   stands up as the air's up, never along its ledge) and is solid, never a scrawl of strokes: at least 45 % of it 2 CSS px
   across or more (the mask opened by a 2 px disk; the gull, crow and finch at least 60 %; the swallow's forked tail and
   pointed wings, end on, its thinnest). Seated (2026-12-10 to 12-25) it lay along its ledge, its long axis within 25 deg
   of it: the owner's "horizontally flat". silBars: thin, the longest thin part within 45 deg of vertical (the seat's bar);
   axis, the long axis (deg, the window's y up); hl, height over length; solid, the share the opening keeps. s: a perched
   bird's state, its body drawn with its triangles (its head and breast between its folded wings, 235: the hub's
   review, 2026-12-26 05:16Z; its wings alone, laid round its breast, read 0 % solid side on as a stretch begins) */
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
const upOf = (r) => Math.abs(((r.axis % 180) + 270) % 180 - 90);   // (its long axis from level, deg)
/* (2026-12-26 21:33Z: each perched bird its own pitch, 45-85 deg, 264 ptInit) its long axis on the window no flatter than
   UP_MIN, nor than its own pitch less UP_OWN (side on, its axis is its pitch and the eye's tilt; turned toward or away from
   the eye it stands steeper; its breath 2 deg either way); 55 deg for every bird before, the pitch 71 for all */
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

/* (the hub, 2026-12-26 21:33Z, on the owner's photos of pigeons and blackbirds on wires: "no two stand alike: most upright (70
   to 88 deg), some leaning (45 to 55, tail out behind), a few hunched ... picked at the landing and now and then changed
   with a shift of weight (0.3 to 0.6 s, eased): about two in three 68 to 85, one in four 45 to 60, the rest between. Its
   feet stay its feet") the bands over the whole noise table (264 ptInit, by a bird's key: every key a bird can have), each
   within PT_SHARE of the hub's share; and in the perch scenes (12 seeds, both windows, 90 s) every bird's pitch in its
   band, its shifts 0.3-0.6 s and at least PT_GAP[0] s apart, its drawn pitch moving at most PT_STEP deg a 1/60 s frame
   (eased: no snap), its feet on its ledge through them (the perched-feet test's own measure, here on the frames of a shift) */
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
        if ((pn < P.ptB[0] - 1e-9 || pn > P.ptB[1] + 1e-9) && !(P.roOn && P.ptD === B.RO_IN && sim.t - P.ptT < P.ptD)) { out++; oAt = `${at} ${pn.toFixed(1)} in [${P.ptB}]`; }   // (but its standing up to roost, from its lean into the upright band: the roost's own ease, its test's)
        if (P.ptT !== L.T) { if (!(P.roOn && P.ptD === B.RO_IN)) { shifts++; dLo = Math.min(dLo, P.ptD); dHi = Math.max(dHi, P.ptD); if (L.T > P.tt + 1e-9 && P.ptT - L.T < gap) { gap = P.ptT - L.T; gAt = at; } } L.T = P.ptT; }   // (its standing up to roost is the roost's, RO_IN long: the roost test's)
        if (s && s.seenF === B.DF()) {
          if (L.pv === L.pv && Math.abs(s.ptY - L.pv) > step) { step = Math.abs(s.ptY - L.pv); sAt = at; } L.pv = s.ptY;
          if (sim.t - P.ptT < P.ptD && P.li >= 0 && !P.hop && !(P.yawTo !== undefined && sim.t - P.yawT < P.yawD)) { const f = footAt(sim, b), y = B.surfY(B.ledges()[P.li].pts, f[0]); if (y === y && Math.abs(f[1] - y) > air) { air = Math.abs(f[1] - y); aAt = at; } }
        } else L.pv = NaN;   // (its feet in a shift: a hop or a turn lifts it on purpose, skipped as the feet test skips them)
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

/* (the hub, 2026-12-26 21:33Z: "ROOSTING. A bird down for a while draws its neck in, fluffs up and sits still, its beak
   tucked ... over about 1.5 s; about .3 s to wake; awake before any turn, walk or leave, and on a startle at once. By day
   about one perched bird in four roosts after 15 to 40 s down; at afterglow, blue hour and moon most do ... No looks round
   while roosting") the shares over every key a perch can have (264 roPlan), by day and at dusk and night; then in the
   perch scenes (12 seeds, both windows, 90 s, a day sky and the moon's; each odd seed's roosting bird startled 3 s after
   it has drawn in): its blend in RO_IN s, its wake in RO_OUT s (startled, by its leap), awake at every turn's and walk's
   start and at its leap, no look and no shift of weight while it roosts but its standing up, its drawn share moving at
   most RO_STEP a 1/60 s frame but startled (startled, at its leap RO_LEAP_ST of its share left at most: the last frame of
   an ease over its crouch). Its roosting body (the hub's review of #736, 2026-12-27 05:19Z: "with the head gone, the page
   shows a pale bullet, not a bird ... a hunched bird with a small tucked head and beak"): its head at most RO_HEAD of its
   length across (the outline test's HEAD_W: measured .16, the awake .148; the first drawn, .236), its beak showing past
   its head (by RO_SHOWS of its radius: .66) at the awake beak's slope, within RO_SLOPE deg of it (the hub, 2026-12-27
   07:43Z: its tip first drawn down into the breast, 7.6 deg more than awake, lay on it and closed a device pixel of sky
   between them; at the awake slope none. Measured 1.0: 11.1 deg under its way against 12.1) */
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
        if (L && (b.st !== 'perch' || P !== L.P)) {   // (its leap: the last perched frame's share; startled, by its crouch's end)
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

/* (the hub, 2026-12-10 23:13Z; standing up, the owner, 2026-12-25) the stretch stands up as the bird does: a gull on a name
   ledge and on a link, at every 10 deg of yaw, both sizes, asked to stretch (20 s down, no stretch yet, its turns held):
   on the name never (the letters' own rule), on a link at every yaw (seated, it waited while it faced within 35 deg of
   end-on, where its stretched wings stood as an upright Y); every frame of it upright and solid as any perched frame */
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
    const want = where !== 'name';   // (never on the name: the hub, 2026-12-10 09:44Z)
    if (did) stretched++; if (did && !want) miss.push(`${size} ${where} yaw ${yaw}: stretched on the name`); if (want && !did) miss.push(`${size} ${where} yaw ${yaw}: never stretched`);
  }
  console.log(`# asked ${asked}: stretched ${stretched}; frames ${n}: under a bar ${bad} (the long axis at least ${W.up[0].toFixed(0)} deg from level, ${W.up[1]}; solid at least ${(100 * W.solid[0]).toFixed(0)} %, ${W.solid[1]})`);
  assert.deepEqual(miss, [], miss.slice(0, 4).join('; '));
  assert.ok(stretched >= CI_SIZES.length * 36 && n > 4 * 36 * 60, `too few stretches or frames (${stretched}, ${n})`);
  assert.equal(bad, 0, `${bad} frames under a bar (axis ${W.up[0].toFixed(0)} deg from level, ${W.up[1]}; solid ${(100 * W.solid[0]).toFixed(0)} %, ${W.solid[1]})`);
});

/* (the hub's reviews of #727, 2026-12-26, on the owner's photo of blackbirds on wires, 2026-12-25: folded wings alone read
   at true size as a closed umbrella; five spheres as a spearhead) a perched bird has a body, its whole outline the
   photo's birds, the hub's drawn shape. bodyDist: its signed distance (device px, y up) at a point, from its fourteen
   points (s.BT, 235 bodyDraw), the twin of the pass's (fs-paper-2: the hull of its nine spheres' discs, its breast's
   root of three stations narrowing down under its hands, its beak a wedge to a point; noBeak: its
   head and body alone). silBody: a bird as drawn on a grid of R cells a device px: 1 a cell of its wings' triangles, 2
   its body's alone; with each cell's body distance; pen (its form's chain, K.chain): with the pass's pen along its
   leading edge's M (s.floorPx wide), its wings' */
/* a drawn bird's instance's corner, as 240 packBird writes it (its points' box, its body's too when it has one): the key
   that finds its instance among the draw's */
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
function silBody(s, T, R, noBeak, tf, pen) {   // (tf: its triangles' facets, to draw its body over the facets past it, as the pass)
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
/* the hub's measure of the photos: the silhouette's long axis (its cells' principal axis), its length along it, and in N
   equal parts from the crown (the end up the window) the width across it at the part's middle, over the length (the
   widest across each part reads wider where the width changes fast within it: the crown, the neck, the tail's root).
   extra: a kind's tail longer than the shape's (the swallow's, 235 BODY), its length the shape's: the crown to where the
   shape's tail ends */
function widthProfile({ m, W, H }, extra = 0, N = 20) {
  let n = 0, mx = 0, my = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y * W + x]) { n++; mx += x; my += y; }
  mx /= n; my /= n; let sxx = 0, syy = 0, sxy = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y * W + x]) { const dx = x - mx, dy = y - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
  const th = 0.5 * Math.atan2(2 * sxy, sxx - syy); let ux = Math.cos(th), uy = Math.sin(th); if (uy < 0) { ux = -ux; uy = -uy; }
  let t0 = Infinity, t1 = -Infinity; const pts = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y * W + x]) { const t = (x + 0.5 - mx) * ux + (y + 0.5 - my) * uy; pts.push([t, -(x + 0.5 - mx) * uy + (y + 0.5 - my) * ux]); t0 = Math.min(t0, t - 0.5); t1 = Math.max(t1, t + 0.5); }
  const L = (t1 - t0) / (1 + extra), lo = Array(N).fill(Infinity), hi = Array(N).fill(-Infinity);
  for (const [t, s] of pts) { const u = t1 - t, k = Math.min(N - 1, Math.floor(u / L * N)); if (Math.abs(u - (k + 0.5) * L / N) > 0.75) continue; lo[k] = Math.min(lo[k], s - 0.5); hi[k] = Math.max(hi[k], s + 0.5); }
  return lo.map((v, k) => (hi[k] > v ? (hi[k] - v) / L : 0));   // (a part with no cell at its middle: none wide there)
}
/* (the hub's review of #727 on 3fd80e4c, 2026-12-26 11:33Z) its cells along its long axis (as widthProfile): how far
   from the crown (u) and across (c); tailNotch: the deepest dip in how far down it reaches, across it, between two
   reaches farther down ("the two hand tips end apart, so the tail reads as two legs with a gap ... one squared tail, with
   a notch of .02 of its length at the most"); napeBump: seen side on, how far its line on its back's side (the side its
   wings' trailing edge, 10, lies of their leading edge, 8) falls after a hump before it climbs past it again, from the
   crown to the back's widest, in fiftieths of its length ("the wrist stands up behind the head as a second bump on the
   nape. Lay it flush, so the line runs smoothly from crown to back"); both over its length */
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
function skyHoles({ m, W, H }) {   // background cells no way out to the edge
  const g = Uint8Array.from(m, (v) => (v ? 1 : 0)), q = [0]; g[0] = 2;
  while (q.length) { const v = q.pop(), x = v % W, y = (v - x) / W; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + dx, w = y + dy; if (u >= 0 && u < W && w >= 0 && w < H && !g[w * W + u]) { g[w * W + u] = 2; q.push(w * W + u); } } }
  let h = 0; for (let i = 0; i < W * H; i++) if (!g[i]) h++; return h;
}
/* a kind settled on a ledge (where: name or link) and turned to each yaw in turn (no act, no walk, no turn of its own),
   its head turned as it would be for that facing (264 headPick), still */
const REF_PITCH = 71;   // (230 PERCH.pitch: the pose the shape tests read, the hub's photos laid at it, #735)
function settledAt(kind, size, where, yaws, f) {
  const sc = SCENES.perch(2, size); sc.opt.dt = 1 / 60; sc.opt.draw = { data: null }; const sim = makeSim(sc.opt); sim.run(0.5);
  const b = sim.flock(sim.ahead(40, 0.6, 6), 'single', kind, 1, sim.heading()).lead;
  /* (the hub, 2026-12-26 21:33Z: ledges on every word) a link's ledge now the links' own row (the credit's glyphs, the base's
     'link' draw here at 395,365 on 960x600, are their own kind, their birds smaller): the one nearest the window's middle,
     as the base's was. At the row's corner (45,554 on 960x600) the finch at yaw 240 shows one 2 px cell of its body apart
     from its wings, the base's the same there (sent to it), seen at a slant from the window's corner */
  let P = null, li = -1;
  if (where === 'link') { const L = sim.B.ledges(); let bd = Infinity; L.forEach((q, i) => { if (q.kind === 'link' && Math.abs(q.x - sim.W / 2) < bd) { bd = Math.abs(q.x - sim.W / 2); li = i; } }); }
  for (let k = 0; k < 6000 && !(P && P.kind === where && (li < 0 || P.li === li)); k++) P = sim.B.pickLedge(b, b.r, li < 0 ? undefined : 'link');
  assert.ok(P && P.kind === where, `${size}: no ${where} ledge`);
  sim.B.startApproach(b, P, 0); sim.step(); for (let i = 0; i < 3; i++) b.p[i] = P.at[i]; sim.B.touchDown(b, sim.C);
  for (let k = 0; k < 60; k++) { b.P.act = null; b.P.walk = null; b.P.nextAct = 1e9; b.P.rz = 0; sim.step(); }
  const Q = b.P; Q.stay = Infinity;
  Q.ptB = [REF_PITCH, REF_PITCH]; Q.pt0 = Q.pt1 = REF_PITCH; Q.ptD = 0; Q.ptNext = 1e9; Q.roAt = 0;   // (at the pitch the photos' shape was laid at: each bird's own pitch has its own test)
  for (const yaw of yaws) {
    Q.yaw = Q.yaw0 = Q.yawTo = yaw; Q.yawT = sim.t - 1; Q.yawD = 0; Q.sw = 0; Q.hd0 = Q.hd1 = sim.B.headPick(b, yaw); Q.hdD = 0; Q.hdNext = 1e9;
    for (let k = 0; k < 3; k++) { Q.act = null; Q.walk = null; Q.nextAct = 1e9; Q.rz = 0; sim.step(); }
    f(b, sim);
  }
}
/* the owner's photos, 2026-12-26 (pigeons on wires: "Ur birds on wire looks off. Idk the proportions and shapes or
   something. And ur heads look huge"), the hub's measure of 8 birds: width over length in twenty equal parts from the
   crown, the median (its 12th and 13th parts read without the wire in them, .34 and .37 with it): a small head, a neck
   sloping into the shoulders, widest from 30 to 55 %, a waist at 75 %, then a long square tail of even width. A perched
   bird as drawn (its pen too: it is seen), its head and body, its beak apart (its head turns, so its beak shows from any
   side; the beak's own test below), its length the shape's (the swallow's longer tail past it: widthProfile); each
   kind's median over its birds (every yaw, two windows, a name's ledge and a link's) at each twentieth, and its head
   (the widest of its first three twentieths) at most HEAD_W of its length on every bird, at every yaw: the head the
   hub's .244 of the length across (#727) can't come back. Its beak's tip past its head's disc by 0.15 of the head's
   radius at least (BEAK_SHOWS 0.1; the crow side on, its head turned 48 deg toward the eye) */
const PHOTO_20 = [0.13, 0.16, 0.17, 0.22, 0.31, 0.35, 0.37, 0.36, 0.36, 0.35, 0.33, 0.33, 0.32, 0.30, 0.25, 0.21, 0.21, 0.22, 0.22, 0.22], HEAD_W = 0.19, BEAK_SHOWS = 0.1;
/* (the hub's review of #727, 2026-12-26 05:16Z: "one bird. The perched bird is OUR flying bird with its wings folded ...
   Seen from behind it is nearly all wings, with the head above them; from before, the breast between the two wings'
   edges") the share of its outline its wings draw, seen from behind (the eye within 45 deg of its back, about its long
   axis: its pen, their leading edge, theirs) and from before (within 45 deg of its breast: its facets alone, for its
   pen, the wings' edge, is drawn over its breast there, a phone's small bird near all pen), and cells of its body (its
   head and breast) not touching its wings or their pen (the owner's photos, 2026-12-26: its breast as broad as deep,
   just outside its wings, so seen from before it covers their facets but for their pen) */
const BEHIND_WINGS = 0.53, BEFORE_BODY = 0.7;   // (measured 0.56 and 0.79 at the least on b8b9ccb, its bar .55; since the words' life (the hub, 2026-12-26 21:33Z) 0.54, a gull on the links' middle ledge at yaw 300, its head turned 22: each bird's head its own pick, and the birds born before it are others now. 235 WRAP.te's plant (te 90: its wings' trailing edges apart down its spine) 0.52 here, 0.53 on b8b9ccb)
/* (the hub's review of #727, 05:16Z: "If a fuller outline and 'the same bird' pull against each other, the same bird wins,
   and tell me how far from the target it ended") each kind's median as far from the photos' as PROFILE_OFF at the most,
   at any twentieth, pinned 0.005 past what the 384 birds below measure; its widest twentieth (the median's)
   within WIDEST of its length from the crown, and its last five (its tail) within TAIL_EVEN of each other: one tail of
   even width */
const PROFILE_OFF = { gull: 0.035, crow: 0.034, swallow: 0.052, finch: 0.030 }, WIDEST = [0.3, 0.55], TAIL_EVEN = 0.044;   // (MEASURED: 0.030, 0.029, 0.047, 0.025, each fullest a little low, at 55-60 %, the swallow slimmer at its shoulders; widest 0.375-0.425; its tail's five 0.039 apart at the most, narrowing a little to its end)
/* (11:33Z) its tail's notch at most TAIL_NOTCH, the hub's (measured 0.0116 at the most, a swallow from behind: its hands' tips drawn together and
   its breast's root past them, square, 235 WRAP.tq, tz and BODY.tk; on 3fd80e4c 0.13, a gull or a finch from before or behind; the owner's
   photos' shape (2026-12-26) with its pen laid on the outline, 0.027, a swallow from before: 235 PEN_IN); side on, its
   nape's line falling after a hump NAPE_HUMP at most (measured 0.0055, a swallow's round head turned off its body; on
   3fd80e4c 0.026, a swallow's wrist: its wings' root, 0, and the pen's turn there behind its head) */
const TAIL_NOTCH = 0.02, NAPE_HUMP = 0.01;
function apartCells({ m, W, H }) {
  const seen = new Uint8Array(W * H), q = []; for (let i = 0; i < W * H; i++) if (m[i] === 1) { seen[i] = 1; q.push(i); }
  while (q.length) { const v = q.pop(), x = v % W, y = (v - x) / W; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + dx, w = y + dy; if (u >= 0 && u < W && w >= 0 && w < H && !seen[w * W + u] && m[w * W + u] === 2) { seen[w * W + u] = 1; q.push(w * W + u); } } }
  let n = 0; for (let i = 0; i < W * H; i++) if (m[i] === 2 && !seen[i]) n++; return n;
}
function eyeSide(s) {   // (the eye about its long axis: +1 on its back, -1 on its breast)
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
    /* its beak shows: its tip past its head's disc, as a share of the head's radius */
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

/* (the hub's next review of #727, 2026-12-26: "In the photo nearly every bird looks to one side, so the beak shows from
   behind and from before too ... It looks round now and then (a quick turn of about 0.15 s, then still for some
   seconds, each bird its own time)") its head turns off its body. Every drawn perched frame of the perch, drop and click
   scenes, 6 seeds, both windows, 30 s: its head's turn within 75 deg of its body's way; still, its beak's way at least
   40 deg off the eye's line (its facing less its head's turn, off 0 and 180: 264 headPick); each look round a turn of
   0.15 s, a bird's looks at least 2.5 s apart; never a jump (its turn eased: at most 26 deg a frame at 60 Hz, a look of
   150 deg at its steepest) */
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

/* (the hub's review of #727, 2026-12-26 05:16Z: "The change has no moment. Tie the head and breast to how far the wings
   are folded (one number, the fold), not to a clock of their own: wings open, no body; wings closing, the breast and
   head come out from between them as they close round it; at the leap the same in reverse ... Size only, never
   opacity") its body's size is its wings' fold: every drawn frame of every bird in the drop, perch and click scenes, 6
   seeds, both windows. In the air none (its share 0 and no body in its instance), perched all of it (1), growing only in
   a landing and going in only on a leap (its first LVT 0.8 s); in a landing its share is its wing tips' (16, 29) drawn
   in from its flare's to its fold's, eased (235 bodyGrow), so it moves only as they do: never more in a frame than
   ease's steepest (1.5) times their step; and its step a frame at 60 Hz within FOLD_STEP landing (the middle of the fold, its tips drawing in fastest; the fold over the
   flare's last 0.3 s: 260 PFOLD) and LEAP_STEP leaping (the wings' own opening, as on main); on the leap gone by
   LEAP_GONE, once its wings' fold has left its drawn wings (230 wingXF's XF_T, 0.22 s, and a frame) */
const FOLD_STEP = 0.2, LEAP_STEP = 0.3, LEAP_GONE = 0.24;   // (measured 0.194, a swallow's quicker fold (a gull's 0.184), and 0.248)
function tipRange(B, kind) {   // (its tips' spread at its flare less at its fold: 235 TIPY)
  const G = new Float64Array(3 * NV), y = () => 0.5 * (Math.abs(G[49]) + Math.abs(G[88]));
  B.LB.geom(kind, B.PERCH.poses.flare, new Float64Array(3), G, 'this'); const a = y(); B.LB.geom(kind, B.foldOf(kind), new Float64Array(3), G, 'this'); return a - y();
}
test('the body is the wings\' fold: it grows as they close in the flare and goes in as they open on the leap, its size only, none in the air, all of it perched', () => {
  let n = 0, grow = 0, go = 0, stepL = 0, lAt = '', stepV = 0, vAt = '', tied = 0, tAt = ''; const bad = [], tipR = {}, kinds = {};
  const see = (sim, tag, last) => {   // (every drawn bird's frame)
    const B = sim.B, DF = B.DF();
      for (const b of B.BIRDS) {
        const s = b.s; if (!s || s.seenF !== DF) { last.delete(b); continue; }
        const g = s.bodyOk ? s.bodyG : 0, leap = b.st !== 'perch' && b.st !== 'land' && B.TD() - b.lvT < 0.8, at = `${tag} t ${sim.t.toFixed(2)} ${b.kind} ${b.st}`; n++;
        if (leap) kinds[b.kind] = (kinds[b.kind] || 0) + 1;
        const tip = 0.5 * (Math.abs(s.F46[49]) + Math.abs(s.F46[88]));
        if (b.st === 'perch' && g !== 1) bad.push(`${at}: perched, its body ${g.toFixed(3)}`);
        if (b.st !== 'perch' && b.st !== 'land' && !leap && g !== 0) bad.push(`${at}: in the air, a body ${g.toFixed(3)}`);
        if (leap && B.TD() - b.lvT > LEAP_GONE && g !== 0) bad.push(`${at}: ${(B.TD() - b.lvT).toFixed(2)} s off its perch, its wings' fold gone from them, a body ${g.toFixed(3)}`);   // (230 wingXF: the fold's share of its drawn wings gone over XF_T, 0.22 s)
        const q = last.get(b); last.set(b, { g, leap, tip, st: b.st });
        if (q === undefined) continue; const p = q.g;
        if (g > p) { grow++; if (b.st !== 'land' && b.st !== 'perch') bad.push(`${at}: grew out of a landing`); }
        if (g < p) { go++; if (!leap && !q.leap && !(b.st === 'land' && B.TD() - b.lvT < 0.8)) bad.push(`${at}: went in off the leap`); }   // (its last step to none the frame after the leap's; a landing begun inside a leap lets the leap's fold go on)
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
  /* every kind that perches (the scenes' leaps all gulls'), flown down to a ledge near the eye and sent off 1 s after its
     touch, as tools/birds/strip.mjs does: a finch's beats never spread its tips as wide as its flare, so its leap leaves
     its body to the fold's share left in its drawn wings (235 bodyGrow, 230 wingXF) */
  const sim0 = makeSim({}); sim0.step();
  for (const kind of perchKinds(sim0)) for (let seed = 1; seed <= 2; seed++) {
    const sc = SCENES.perch(seed, '960x600'); sc.opt.dt = 1 / 60; sc.opt.draw = { data: null }; const sim = makeSim(sc.opt); sim.run(0.5); const last = new Map();
    const b = sim.flock(sim.ahead(30 + 10 * seed, seed === 1 ? 0.6 : -0.6, 6), 'single', kind, 1, sim.heading()).lead;
    /* (the hub, 2026-12-26 21:33Z: ledges on every word) to the name or a link, near the eye as the strip's: left to the pick
       most draws are now the sentence's and the credit's, 40-53 m out, and the finch of seed 1 was not down in 60 s */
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

/* (the hub, 2026-12-26: "the flight frames byte for byte as before") in the air nothing changes: every flying bird's
   instance and points' row as the draw uploads them (its 46 points, its 30 facets' light), every frame of the world left
   to itself (2 seeds, both windows, 20 s at 60 Hz), the same bytes as before the body (pinned: c577d81's, measured on it
   before the body came). In the air: neither perched nor landing, nor off a perch in the run (its tone eases out of the
   perched one over its first seconds of flight, and a perched bird's tone is its folded wings' inside its body); its
   row found by its first point, its texture's width from the two uploads (the body's texels after the 76 a bird had,
   so only those 76 are read) */
/* (the hub, 2026-12-26 21:33Z: ledges on every word, flocks down together) the world's events moved: more of its birds
   come down, drawn by word and letter, and the first arrival's letter so too, so which birds fly where in these 20 s
   moved, and the bytes with them (c577d81's 1b8b150e83e4ff76 until this branch). The drawing in the air did not: each
   flying row keyed by its frame and its bird's state (p, v, psi), the base (b8b9ccb) against this branch, 86,506 of
   this branch's 88,592 rows have a state the base also drew, and all 86,506 are the same bytes (the rest, birds whose
   way moved, the first arrival's among them from frame 0). Pinned again at this branch's measure (4b4baf84d4823b65); and
   again for the hub's review (2026-12-27 05:19Z: a bigger flock sent first, more of it down), which moved which flocks
   pass in these 20 s; none of its changes (the roosting body, recruit, notice, the joins' gate, landGap) is read in the air: 88,593 rows */
const FLIGHT_BYTES = '7cdc5097b4ac6821';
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

/* (the owner, 2026-11-30: "why r they always either facing left/right? Shouldn't they be 360°"; 2026-12-25: "they should face
   in random directions") the way a perched bird faces, over the whole circle and at random: 1,000 landings or more in the
   perch scene's winds (2-6 m/s), each touch's yaw and every perched step's, by octant (45 deg about 0, 45, ... 315), each
   octant 9-16 % (an even draw is 12.5 %; the wind no longer turns it, nor is side on kept short: standing up, side on
   is its profile, no sliver); and, every perched step drawn, its silhouette's length (its widest extent on the window)
   at least 0.22 of its span, never a sliver (seated, side on it was one, 0.16-0.17, so it rested off side on) */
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

/* (the hub's audit, 2026-11-30, 6) perched birds keep an individual distance: on a row, feet 0.7 of a perched span apart
   at least (the settled M's own width, 0.68: no two side by side drawn into each other), the 5th percentile of same-row
   pairs (first light, the world left to itself, 4 seeds of 300 s; measured 0.86, the closest 0.72; at 0.6, with the
   body, 0.64; main before #564 0.43) */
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
  /* (the life on the words, 2026-12-27) and by day, where a passing flock's share comes down together, some of it beside a
     bird already on a word (260 SIDE_P): with ledges on every word the first-light scenes above hardly ever set two birds on
     one row near enough for the distance to bind at the 5th percentile (measured 1.20 there, the closest 0.90; the 0.28 plant
     1.22, the closest 0.51). The page by day, its sky clear, 4 seeds of 300 s: measured 1.05 at the 5th percentile, the
     closest 0.85; the plant 0.63, the closest 0.42 */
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

/* (the hub's audit, 2026-11-30, 2) a take-off turns out of its perched facing smoothly: over its first 1.5 s the drawn
   heading (the yaw of its wings' line about the eye's up) turns no more than 15 deg in a 1/60 s frame (measured 6.2;
   before, the flying attitude took over at once and spun it 80 deg in a step) */
/* (2026-12-09) seeds 1-10: on seeds 1-8, six of main's eleven take-offs were perched birds leaving to join a flock going down
   into the cloud, which they no longer do (passingFlock); seeds 9 and 10 put the sample back over its ten. (The hub's review
   of #736, 2026-12-27 05:19Z: a bigger flock sent first, more of it down; a join waits on any calm leave) the tagged birds
   leave less within their 40 s: 8 on seeds 1-10; seeds 15 and 16 put it back over ten (18, the worst turn 10.6 deg, perch
   390x844 seed 5). */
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

/* (the hub's audit, 2026-12-03) a take-off starts on the take-off's own state, never its approach's: at its first step up a
   bird is level (its bank reset, then rolled at most a step's worth), at the motion model's take-off speed (at least 0.75
   of its kind's) and not diving. The reset sat inside a // comment from 2026-11-30: a take-off kept the approach's speed
   (0.76 of the expected, median), its descent (-10 deg, median; 84 of 103 take-offs diving) and its bank (16 of 103 over
   20 deg, up to 34). Each settled bird sent off 3 s after it settles, so every scene takes off within its 24 s */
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

/* (the hub's audit, 2026-12-03) a bird off on a wish or to a flock can pick its next ledge within its take-off's ease
   (0.2 s up): its attitude stays eased out of the perched one through the approach, every frame within the form bound at
   144 Hz. With the ease cut at the approach, the form snapped 11-30x the 240 Hz bound on a phone (past the 24 s the scenes
   above fly). Here each bird is sent on an approach 0.2 s after every take-off, and scored until it lands */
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
        const s = b.s; if (m.up < 0 || sim.t - m.up > 1 || b.st === 'land' || b.st === 'perch' || !s || s.seenF !== DF || !(s.spanPx >= 6)) { if (b.st === 'land' || b.st === 'perch') m.up = -1; continue; }   // (an approach sent here can land within the ease, onto the ledge it left: the landing's own blend then, a case no natural take-off showed in 211; scored up to it)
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

/* a drawn bird's facets filled as the pass fills them (240, fs-paper-2; pixel centres, at 2 device px a CSS px): a
   triangle covers to its edges; with the seal (a perched bird's, seal > 0) a pixel no triangle covers is the bird's where
   it lies past exactly one edge of each of two triangles, edges the mesh goes on across, each within seal device px
   (its segment's distance), the ways to their nearest points opposed (dot under OPP) and the two distances together
   seal or less, the first such edge kept, in the mesh's order, as the shader keeps it. SEAL and OPP are read from the shader itself, so a seal changed or taken out there is changed
   or taken out here. Returns the grid (1 the bird, 3 sealed), its size, and its triangles' edges (device px) */
const FS2 = fs.readFileSync(new URL('../src/birds/inkbirds/glsl/fs-paper-2.glsl', import.meta.url), 'utf8');
const SEAL = +FS2.match(/const float SEAL = ([0-9.e+-]+);/)[1], OPPM = FS2.match(/dot\(n1\.xy, h\.xy\) < ([0-9.e+-]+)/);
const OPP = OPPM ? +OPPM[1] : Infinity, GAP = /n1\.z \+ h\.z <= seal\) sealed = true/.test(FS2);   // (the rule as the shader has it: no opposition asked, any second edge seals; no gap asked, none bounds it)
function cover(D, T, seal = 0, BT = null) {   // (BT: its body's points, the grid over them too)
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
/* background pixels enclosed by a drawn bird's facets (cover: a perched bird's with the seal), and its body (s: its state,
   its head and breast between its folded wings: 235), the grid over both (its head above its wings reached the edge of
   one over its wings alone and cut a corner of it off: 24 px read as enclosed) */
function enclosed(D, T, seal = 0, s = null) {
  const bo = s && s.bodyOk && s.bodyG > 0, { g, W, H, x0, y0, R } = cover(D, T, seal, bo ? s.BT : null);
  if (bo) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!g[y * W + x] && bodyDist(s.BT, x0 + (x + 0.5 - 2) / R, y0 + (y + 0.5 - 2) / R) <= 0) g[y * W + x] = 1;
  const q = [0]; g[0] = 2; while (q.length) { const v = q.pop(), x = v % W, y = (v - x) / W; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + dx, w = y + dy; if (u >= 0 && u < W && w >= 0 && w < H && !g[w * W + u]) { g[w * W + u] = 2; q.push(w * W + u); } } }
  let holes = 0; for (let i = 0; i < W * H; i++) if (!g[i]) holes++;
  return holes;
}
/* (the hub's audit, 2026-11-30, 8) no sky through the perched body's seams: every settled perched frame of the perch
   scenes, its facets filled as drawn (pixel centres, at 2 device px a CSS px), no background pixel enclosed by bird */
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

/* the seal (the hub, 2026-12-10 05:48Z; fs-paper-2): a perched bird of a perching kind set down on a name ledge (perch
   scene seed 2), its pose then set by hand: yaw, folded or at a point of a stretch (the wings act, 1.4 s) */
function perchedAt(kind, size) {
  const sc = SCENES.perch(2, size); sc.opt.dt = 1 / 60; sc.opt.draw = { data: null }; const sim = makeSim(sc.opt); sim.run(0.5);
  /* (the visit's first arrival, 264, holds the name: sent off, and gone, before the gull is set down) */
  for (let k = 0; k < 30 * 60; k++) { const fa = sim.B.BIRDS.filter((q) => q.fa); if (!fa.length) break; for (const q of fa) if (q.st === 'perch' && q.P && !q.P.leaving) sim.B.leave(q, 'startle'); sim.step(); }
  const F = sim.flock(sim.ahead(40, 0.6, 6), 'single', kind, 1, sim.heading()), b = F.lead;
  let P = null; for (let k = 0; k < 500 && !(P && P.kind === 'name'); k++) P = sim.B.pickLedge(b, b.r);
  assert.ok(P && P.kind === 'name', `${kind} ${size}: no name ledge`);
  /* set on it at once, never flown in: where a landing brings a gull down moves with every change to the way in
     (the hub, 2026-12-10 08:04Z), so the ledge is the visit's pick and the feet its point, and no more */
  sim.B.startApproach(b, P, 0); sim.step(); for (let i = 0; i < 3; i++) b.p[i] = P.at[i]; sim.B.touchDown(b, sim.C);
  for (let k = 0; k < 3 * 60; k++) sim.step();
  assert.equal(b.st, 'perch', `${kind} ${size}: not perched`); b.P.stay = Infinity;
  const tri = sim.B.LB.flexKind(kind).tri;
  return {
    tri, bird: b, B: sim.B,
    pose(yaw, ph) {   // (ph null: folded; else the stretch's point, 0-1)
      const Q = b.P; Q.yaw = Q.yawTo = yaw; Q.walk = null; Q.nextAct = 1e9; Q.act = null;
      if (ph === null) { for (let k = 0; k < 8; k++) sim.step(); } else { Q.act = { k: 'wings', t0: sim.t - ph * 1.4, T: 1.4 }; sim.step(); }
      const s = b.s; return s && s.seenF === sim.B.DF() && s.st === 'perch' ? s.D46 : null;
    },
  };
}
/* (a) the standing fold's seams (the owner, 2026-12-25: upright-ish): its two wings meet edge over edge down its middle
   (laid round its outline past its spine, 235 WRAP.te; before the wrap, the arms swept 2 deg past straight back, 260
   PERCH), so seen from before or behind no seam of sky runs down it. The
   seat's seams the seal was made for (a gull seated at yaw 172-190: 29 of 80 poses on the laptop showed sky without it,
   39 px) are gone: forced, a gull and a swallow set down on a name ledge (perchedAt: never flown in), folded, every
   6 deg of yaw, each drawn twice (its sway and breath move an edge across pixel centres by fractions of a pixel), every
   size: no sky enclosed with the seal or without it. (Measured with it: the gull none of 4,320 poses folded and stretched;
   the crow, its fingers' own fold, 15-21 of 1,080 a size at 2-4 px, the seal closing a gap's mouth into a pocket as often
   as it closes one) */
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
/* (b) over the yaw sweep (every 2 deg; folded and at five points of a stretch; gull and crow; both sizes), every pixel
   the seal changes goes from sky to bird (the seal only ever adds a pixel no triangle covers), and lies between two
   parts of the bird: two of its own triangles on opposite sides of the pixel's centre (their nearest points at least 90
   degrees apart as seen from it) with SEAL device px or less between them through it, so no outline grows (a fold's contour, a corner: both nearest points on one side)
   and nothing reaches out (the seal past one edge's line drew spikes of 12 CSS px at acute corners). The enclosed sky
   it closes and the pockets it makes (a real gap's mouth under a pixel closed) are counted */
function nearest(px, py, tr) {   // (the nearest point of a triangle to a point outside it)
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
/* (c) a flying bird is drawn as before: the seal is a perched bird's alone (its instance's aL.y, INST[o+25], 1; every
   other bird's 0, and with 0 the shader takes main's own path), checked on every instance the draw uploads through the
   perch scenes, matched to its bird by its box */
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

/* (the hub's audit, 2026-11-30, 5) a bird on the moving pointer leans to its pull: the pointer swung side to side at 0.6 Hz
   once the bird stands on it, from rest (at its depth, a peak pull of 0.5, 1.5 or 2.5 g): its lean (the swing's roll) peaks within
   30% of atan(a / g); past 1 g it beats its wings to keep its balance; past 2 g it lets go. Below 2 g it stays */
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

/* (the hub's review of #564, 2026-12-01: a pinhole of sky inside the crouch, 0.17 s before the take-off) leaving, its
   wings open from the settled M from a quarter into the crouch: through every leaving frame of the perch and drop
   scenes, enclosed background at most 8 px at 2 device px a CSS px (measured 6; #564's body blended with the spread
   wings closed a loop of 148, the pre-#559 fold 53) */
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


/* (#351) a walk along the name is planned to its stroke: it ends where there is ink at its own height. The walks the
   scenes draw are few and fall where the draws put them (an unplanned one stopped past a stroke's end, 5.2 px into
   the letters, on one seed, then on none after a merge), so here every bird on the name is asked, every quarter second
   (2026-12-10: every half second until ledges 0, 11 and 12 left the name, asking 229 birds, under the 300 the floor wants),
   for the longest walk each way at both step sizes (its own side-step's and the make-room hop's): each must end over
   ink of the name within 2 px of where it stands (measured: 0 of 412; unplanned, 2,029 of 2,216 end past the ink) */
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

/* (the hub, 2026-12-11 15:19Z: BACKLOG, the WALK_DY plant) newWalk stops where the stroke falls or rises from its own
   height (WALK_DY 2 px), but no walk on today's letters reaches such a fall (nearLedge hands on within 12 px, and since
   #638 the next ledge along each stroke lies within 2 px), so the real name cannot show the break. Here a synthetic stroke
   does: the name's ledges swapped, for this ask only, for two side by side, the second 3 px lower (within nearLedge's
   hand-on), a bird standing on the first's middle; each way, at both step sizes, its longest walk must end over ink within
   2 px of where it stands (the break: one step to the first's end, the fall untouched; without it, three, onto the second) */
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

/* (the hub's re-review 3, #227) a bird riding the pointer, the pointer round a 60 px circle at 90 px/s (the cursor
   scene's own 28 px/s is too slow to show it), drawn at 144 Hz: posed at the frame's time, its body moves every frame
   within the bound (posed from the step's pointer it stood still on 56 % of frames and jumped on the rest: 2.69x).
   (200 px/s until the pointer's physics, 2026-12-01: round that circle the tip pulls about 4 g at the bird's depth, and
   it lets go past 2 g, as the hub's audit asked; at 90 px/s about 1 g, and it rides) */
test('144 Hz: a bird riding a moving pointer moves smoothly with it (posed at the frame\'s time)', () => {
  const hz = 144, V = 90, k60 = (60 / hz) ** 2; let worst = 0, at = '', frames = 0, rides = 0;
  for (const size of CI_SIZES) for (let seed = 1; seed <= 12; seed++) {
    const sc = SCENES.cursor(seed, size), Z = size.split('x').map(Number);
    const slow = sc.opt.pointer; let t0 = -1, p0 = null;
    sc.opt.pointer = (t) => {   // (slow until the bird is on it, then round a circle at V px/s, through where it is: no jump)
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

/* (comfort moves, the hub's pick) a rouse on the name is slow and small: drawn at 4 Hz or under (a real one shakes at
   10+ Hz, which at a few px reads as glitter) and its points within a stroke of the name's ink (24 of its 314 units)
   of where they stood as it began. Every rouse in the perch scenes, both windows, at 60 Hz. (The hub, 2026-12-26 21:33Z:
   ledges on every word) a rouse is drawn only on the links (never on the name, 264, nor now on the sentence or the
   credit: a raised wing stands into the line above), and the base's 27 were all on its 'link' ledges, the credit's glyphs
   among them; the scenes' sent birds now draw every word, and the 30 s held 4. So they are sent to the links */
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

/* (B2) a landing whose perched yaw lies opposite its drawn heading, made on purpose: at its last leg's start the perch's
   yaw is set 180 deg (and 2 deg either side) from the way it flies as the camera sees it, and (#604's prove, 2026-12-10)
   held there through the flare, swinging 4 deg either side 1.5 times a second, so its heading crosses the turn's far side
   back and forth. The blend into the perched yaw keeps the way round it began (230 lyW): by the shorter way alone it
   turned the other way round in a frame, the bird drawn mirrored (4.05x the 240 Hz bound). Set once only, since #614's
   drift bound straightened the last legs the heading no longer wobbled across it (0.23 with the guard taken out); held
   and swung, 85x on main with it taken out, 0.24 with it */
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

/* (the hub's by-eye review, 2026-12-02, 3a) a landing opens its wings to the air: the stalk seen at true size (wings edge
   on, a V on a stick) never reads. In the first 0.3 s of every landing ('land': the flare and the feet out) the drawn
   wing area is at least FLARE_MIN (40 % asked) of the same bird's gliding area at the same distance (the median of its gliding frames
   over the last 2 s before it, each scaled by its depth squared) */
/* (the hub's ruling, 2026-12-02 22:25Z) 38 % for now: one landing in 55, a gull beating up into its perch from more than
   1 m under it, seen nearly edge on as it comes toward the eye (the drop scene, laptop, seed 4), which main drew at 37 %;
   taken on at the approach's beat phase it is 39 %, the median landing's least 61 %. The follow-up (BACKLOG, birds): a
   landing from below aimed off the line from the eye, as the passes are, and the bar back to 40 % */
/* (the hub, 2026-12-10 16:16Z and 16:48Z) back to 40 %: the flare opens its wings (arms 20 deg, spread full, braking with
   the hands) and beats no more once it begins (the approach's stroke finished over 0.2 s): measured 43 % at worst (drop
   960x600 seed 4), the median landing's least 92 %; a beat carried through the flare drew a landing on the name at 32 % */
/* (the hub, 2026-12-11 05:49Z) and in a side wind at a still perch (the side-wind sweep: +-6.5 m/s along the camera's right,
   the eye still, perch 960x600 seeds 1-8): those scenes' perches move with the eye, so none landed at a still perch in a side
   wind, and main 8bbc408d's +6.5 seed 3 flared at 35 % unseen (on main 4acfc55a, after #657, 84 % at worst) */
const FLARE_MIN = 0.40;
/* (the hub, 2026-12-11 12:14Z) the narrow phone's side-wind landing at its measure on main d7f353eb (test/birds-wind.mjs FLARE_NAMED) */
const FLARE_NAMED = { 'perch 360x640 3 side wind 6.5': 0.36, 'perch 360x640 3 side wind -6.5': 0.37 };
const triArea = (D, T) => { let a = 0; for (let t = 0; t < T.length; t += 3) { const i = T[t], j = T[t + 1], k = T[t + 2]; a += Math.abs((D[2 * j] - D[2 * i]) * (D[2 * k + 1] - D[2 * i + 1]) - (D[2 * k] - D[2 * i]) * (D[2 * j + 1] - D[2 * i + 1])) / 2; } return a; };
test('a landing opens its wings: in its first 0.3 s at least 40% of its gliding area', () => {
  let n = 0, worst = 1e9, at = ''; const least = [], named = [];
  const runs = [];
  for (const cs of ['perch', 'drop', 'click']) for (const size of CI_SIZES) for (let seed = 1; seed <= 6; seed++) runs.push([cs, size, seed, 0]);
  for (const size of SIDE_SIZES) for (const w of [6.5, -6.5]) for (let seed = 1; seed <= 8; seed++) runs.push(['perch', size, seed, w]);   // (the side-wind sweep's, on its windows)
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

/* (the hub's by-eye review, 2026-12-02, 3b) no two perched neighbours as one stamp: two birds within 2 spans of each other
   never hold the same pose and yaw in one frame, their pose rows within POSE_SAME (each of the 22 against the larger of
   the two, or 1 degree) and their yaws within YAW_SAME degrees. Each has its own rest and breath (230 perchPose), and a
   bird landing or turning beside one that faces its way stands turned off it (260 apartYaw). Main held such a pair on 183
   looks of a 5 minute fair-weather stay at 960x600. Over the perch scenes and a stay on each of six skies, both windows */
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

/* (the hub, 2026-12-26 21:33Z: a flock's share down together, side by side on one word) a landing neighbour counts (260
   apartYaw): a crow on the sentence turned to -168.8 deg while the one landing beside it, fixed at -166.6 since its flare
   began, was not yet perched, and the two stood as one stamp (natural fair 390x844, 99.4 s). Since the hub's review of
   #736 (bigger flocks first, more of one down) the stamp test's runs no longer meet that moment, so the rule is asked
   directly: a gull set on a name ledge (perchedAt), a neighbour half a span off on its row, landing (or perched) and
   facing Y; asked to face Y, at every 15 deg, it stands YAW_APART or more off it; a neighbour flying is not counted */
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

/* (the hub's by-eye review, 2026-12-02, 2; ruled 19:53Z and 21:24Z) no head-on scratch across the words. A slash: a flying
   bird drawn under SLASH_W CSS px wide across its long axis and over SLASH_L long (its 46 points' principal axes, the pen's
   1 px added) inside the name's, the line's or the credit's box, held SLASH_HOLD s or more running (one frame of a beat with
   level wings does not read; a pose held that long does). None of SLASH_BIG px span or more; and of SLASH_PX or more, at most
   HEAD_MAX a window flying within HEAD_OFF deg of the line from the eye (the head-on scratches: main 84 on the phone and 16
   on the laptop, this branch 16 and 12; the hub's 40 over the run, split evenly so the two windows run side by side). The
   small ticks left (4-5.6 px, 1.3-1.5 px wide: far skeins and passing crows near the eye's height) read as a far flock,
   the hub's ruling; the crossings fly square across the eye's way, a pass by the eye is aimed at its flank (50 deg or
   more off the line from it), and a done flock leaves square or behind the eye's way */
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


/* (the hub, 2026-12-09) no bird is drawn while it is hidden inside a cloud body, nor in the frame after one it was hidden
   in, unless it left through the cloud's own surface: the cloud's top under it moving smoothly (a side or the top it rises
   through), never vanishing from about it in a frame (click 12: the top under two hidden gulls fell from -14.7 to -84.6 m
   at a patch's edge, and they were drawn at once at 34-39 px) */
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

/* ---------------- the life on the words (the hub, 2026-12-26 21:33Z, on the owner's photos of birds on wires: "shouldn't
   more land on any words randomly like when there flocks etc.") ---------------- */

/* "MORE LAND, ON ANY WORDS ... ledges on every word: the sentence's lines, the credit, the links and every letter of the
   name that can hold the new, narrower upright bird ... Never on an underline. The sentence wraps by window, so its
   ledges come from the page's own laid-out boxes and the font's glyph tops, as the links' do": at every window the sim
   knows (the sentence wrapped as the built page wraps it: SIZES' lines), every word of the line (its 12), of the credit and
   of the links holds a ledge, and every ledge on the small text stands on a glyph's top in its own word (its feet at most
   3 px over the glyph's ink: never on the links' underline, under their baselines) */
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

/* "Pick the place at random: a text block first by its share of the ledges, then a word, then a letter, so no spot is a
   favourite": 260 pickIn over every ledge, 40,000 draws at two windows: each block drawn within 1.5 points of its share of
   the ledges; in a block each word within 0.75-1.25 of an even share of its block's draws; in a word of two letters or more
   each letter within 0.6-1.4 of an even share of its word's */
test('a perch is picked by block (its share of the ledges), then word, then letter: no word or letter a favourite', () => {
  for (const size of ['960x600', '390x844']) {
    const sim = makeSim({ size }); sim.step(); const B = sim.B, L = B.ledges(), N = 40000; let s = 7;
    /* the labels the shares are counted on are the page's own: the name's letters by the drawing's extents (LETTERS, the
       name's units) and its words split at the space after the k, so a letter's two runs of ledges (the k's stem and arm)
       are one letter, and a word is never the letters either side of one that holds none (the widest gap between runs fell
       at the r: the D and the first e were a word, each a quarter of the name's draws) */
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

/* "Birds on the sentence and credit are smaller (their line's gap sets it: the bird's top at most a little into the line
   above). The words are drawn over them, always; measure that every word a bird stands behind stays readable (4.5:1 for
   the small text) on your worst sky, and lower the size or the bird's reach before anything else. No box, veil or mask":
   every drawn frame of a bird perched on the small text (the drop and perch scenes, three seeds, the four windows): on the
   line and the credit its top under the line above's baseline (the page's own wrap, SIZES' lines; the credit's the line's
   last), at most 0.5 px into it; its drawn box (every vertex and its body's discs: more than its outline) clear of every
   glyph's box on the page, so no word's ground under its glyphs is the bird's (by day a word's contrast is the world's
   alone, docs/verify.md's); and its night halo's mean light over any word's glyph boxes (HALO_A of its grey, e-folding as
   drawn, out to 4 e, from its box) at most HALO_WORD of its block: the light that keeps the word 4.5:1 over the brightest
   night ground under its role (tools/visit/word-contrast.mjs with night and dusk hours, 01:30, 17:10, 17:40 and 23:30 UTC,
   openings 0-5, both views: its brightest ground pixel's Y the line's 0.143 (5.29:1, k1 phone at night), the credit's
   0.139 (4.84:1, the same), the links' 0.124 (5.87:1, k0 laptop at dusk); the text #fdfcf7 Y 0.972, the credit's
   #ebeffa 0.863). Measured on this branch: the line's 0.0064, the credit's 0.0033, the links' 0.0102 */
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

/* "When a flock passes in reach, a real share comes down together: 3 to 8 of it (up to half), spread over different words,
   their touches 0.2 to 1.5 s apart, some side by side on one word as on a wire. They leave in ones and twos, or together
   when startled. Raise PMAX for it: 14 on a laptop and 10 on a phone by day, 8 at dusk and night"; "Calm still wins: no
   flurry, no metronome". The page by day (its own sky, clear) at a laptop and a phone, three visits of 240 s each, every
   landing sent together (260 notice: one PW.grp): none over 8 (GROUP), and groups of 3 or more among them; their touches
   never under 0.2 s apart and most (60 %) within 0.2-1.5 s (a straggler of a long approach the rest: reported); at most
   half of a group's pairs on one word; each group of one depth class (its birds' k within K_BAND: no near bird with a far
   one); no three of a group leaving within 1.5 s but on a startle; never more perched at once than PMAX; and by moonlight
   (the sim's own sky) never more than 8. (The hub's review of #736, 2026-12-27 05:19Z: "more of a flock comes down") a
   group of 5 or more on each window: measured 3 at 960x600 and 2 at 390x844 (5 and 6 each), none at the brief's half */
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
