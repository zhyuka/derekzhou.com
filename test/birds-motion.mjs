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
test('144 Hz: no landing in a gale flips its attitude (drawn form and body within their bounds)', () => galeJumps(144));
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
   worst 0.58x on a 4.8 px ledge; the hop's lift in at once, not along its arc, 5.38x) */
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
        P.yaw0 = y; P.yawTo = to; P.yawT = sim.t; P.yawD = 0.2 + 0.2 * ((turns * 7919) % 100) / 100; P.hopTurn = true; P.face = to >= 0 ? 1 : -1;
        P.nextAct = sim.t + P.yawD + 1; turns++;   // (as its own hop-turn puts off its next act: no other turn starts inside this one)
      }
      sim.frame(1 / hz); if (!sim.B) continue; const DF = sim.B.DF(), L = sim.B.ledges();
      for (const b of sim.B.PERCHED) {
        const s = b.s, P = b.P; if (!s || s.seenF !== DF || b.st !== 'perch' || !P || P.kind === 'pointer' || P.leaving) { H.delete(b); continue; }
        let h = H.get(b); if (!h) H.set(b, h = []); h.push({ k, x: s.HB[0], y: s.HB[1], sp: s.spanPx, turning: P.hopTurn && sim.t - P.yawT < P.yawD + 0.05 }); if (h.length > 3) h.shift();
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
  const LOST = { perch: [9, 15, 16], drop: [7, 14], click: [9] };   // (and the seeds the live sim found losing one beyond SEEDS: a bird taking off to join a flock off view, or one split off it to land, threw away the time the flock had not yet flown, the hub's live-sim run of 2026-12-03)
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

test('no perched bird stands in the air above the ink (over 1 px for no more than 0.15 s)', () => {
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
        for (let i = 0; i < NV; i++) {   // (each point's gap to the ink straight under it, in the window, less the pen's half width)
          const X = s.X46[3 * i], Y = s.X46[3 * i + 1], Z = s.X46[3 * i + 2], zc = X * C.f[0] + Y * C.f[1] + Z * C.f[2];
          const sx = W / 2 + (X * C.r[0] + Y * C.r[1] + Z * C.r[2]) / zc * k2, sy = H / 2 - (X * C.u[0] + Y * C.u[1] + Z * C.u[2]) / zc / B.VW.tanY * (H / 2);
          if (i !== 0 && i !== 2 && i !== 3) continue;   // (its feet: the body's own bottom at its origin, what it stands on; its wings and tail may pass behind the letters, whose ink is drawn over them)
          let top = NaN; for (const q of ink) { const n = q.length, xc = Math.max(q[0][0], Math.min(q[n - 1][0], sx)); if (Math.abs(sx - xc) > 2) continue; const y = B.surfY(q, xc); if (y === y && !(y >= top)) top = y; }   // (only ink under it, the pen's round end 2 px past a ledge's last point included: a point farther beside a ledge's end is not on it)
          if (!(top === top)) continue;
          air = Math.min(air, top - sy - 0.5); sink = Math.max(sink, sy - top);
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
  // (a change of what holds it up settles over a few frames, the rest following critically damped: no bird stays in the air)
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
   is read as sky. Letters by x in the name's units (LETTERS, below: the letter-first draw's own) */
const NO_LEDGE = { e: 'the first e: ink in reach 14.7 %', r: 'a sharp shoulder, flanks 42-45 deg', u: 'its tail 21-33 deg, 13.4 % of ink in reach under 22' };
test('the name\'s letters hold ledges: at least 6 of the 9 at both sizes, the first e, the r and the u without, each for its reason', () => {
  for (const size of CI_SIZES) {
    const sc = SCENES.perch(2, size); sc.opt.draw = null; const sim = makeSim(sc.opt); sim.run(0.2);
    const B = sim.B, nm = B.nameMap(), xs = B.ledges().filter((q) => q.kind === 'name').map((q) => (q.x - nm[0]) / nm[2]);
    const held = LETTERS.filter(([, a, z]) => xs.some((x) => x >= a && x < z)).map(([n]) => n), without = LETTERS.map(([n]) => n).filter((n) => !held.includes(n));
    console.log(`# ${size}: ${xs.length} name ledges on ${held.length} letters (${held.join(', ')}); without: ${without.map((n) => n + (NO_LEDGE[n] ? ' (' + NO_LEDGE[n] + ')' : ' (no reason named)')).join('; ')}`);
    assert.ok(held.length >= 6, `${size}: ledges on only ${held.length} of the 9 letters`);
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
  let n = 0, big = 0, max = 0, at = '', maxU = 0, atU = '';
  for (const cs of ['drop', 'perch', 'click']) for (const size of CI_SIZES) for (let seed = 1; seed <= 6; seed++) {
    const sc = SCENES[cs](seed, size); sc.opt.dt = 1 / 60; sc.opt.draw = { data: null };
    const sim = makeSim(sc.opt); const tags = sc.setup(sim) || [], was = new Map();
    for (let k = 0; k < 26 * 60; k++) {
      if (sc.each) sc.each(sim, tags);
      sim.step(); const B = sim.B;
      for (const b of B.PERCHED) {
        const s = b.s, P = b.P;
        if (!s || b.st !== 'perch' || !P || P.kind === 'pointer' || P.leaving || P.walk || P.hop || s.seenF !== B.DF() || (P.yawTo !== undefined && sim.t - P.yawT < P.yawD + 0.05) || sim.t < P.tt) { was.delete(b); continue; }   // (from the touch: the hub's review 3 found a snap up 0.22 s after it)
        const r = P.rest, u = s.rU, w = was.get(b); was.set(b, [r, u]); if (w === undefined) continue;
        const d = Math.abs(r - w[0]), du = Math.abs(u - w[1]); n++;
        if (!P.act && sim.t - P.tt >= 0.6) { if (d > 5) big++; if (d > max) { max = d; at = `${cs} ${size} ${seed} t ${sim.t.toFixed(2)}`; } }   // (the solved rest from 0.6 s, the wings folded from the touch pose (it follows that pose); the drawn rest from the touch)
        if (du > maxU) { maxU = du; atU = `${cs} ${size} ${seed} t ${sim.t.toFixed(2)}${P.act ? ' act ' + P.act.k : ''}`; }
      }
    }
  }
  console.log(`# standing steps: ${n}; the solved rest changed over 5 px in a step ${big} times; most ${max.toFixed(2)} px (${at}); the drawn rest at most ${maxU.toFixed(2)} px a step (${atU})`);
  assert.ok(n > 10000, 'too few standing steps');
  assert.ok(max <= 2, `a standing bird's solved rest changed ${max.toFixed(2)} px in one step (${at})`);
  assert.ok(maxU <= 4, `a standing bird's drawn rest moved ${maxU.toFixed(2)} px in one step (${atU})`);
});

/* (the hub's review 3) a seeded flock's first frame: its way over the ground already its way through the air and the
   wind (air alone drew it up to 33 deg off its next step's way) */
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

/* (the hub's re-review 3, option c) a perched bird stands on top of its ink: its folded, settling, touching and raised
   wings never hang below its feet, so no drawn point is ever far below the ink under it (the feet rule alone hung the
   folded wings a median 28.9 px through the letters). The ink under a point: its own ledge's, or a neighbouring glyph's
   on its row, or else its row's line. The feet themselves may sink into the ink by the sink bound (4 px, the air test's,
   kept separate); the wings and tail never more than 2 px below the feet on any perched frame (the hub's round 2) */
test('a perched bird stands on top of its ink: no drawn point far below the ink under it', () => {
  let n = 0, worst = -1e9, at = '', over = 0, worstW = -1e9, atW = '';
  for (const cs of ['drop', 'perch', 'click']) for (const size of CI_SIZES) for (let seed = 1; seed <= 6; seed++) {
    const sc = SCENES[cs](seed, size); sc.opt.dt = 1 / 60; sc.opt.draw = { data: null };
    const sim = makeSim(sc.opt); sc.setup(sim);
    for (let k = 0; k < 26 * 60; k++) {
      sim.step(); const B = sim.B, C = sim.C, W = sim.W, H = sim.H, k2 = (W / 2) / B.VW.tanX, L = B.ledges();
      for (const b of B.PERCHED) {
        const s = b.s, P = b.P; if (!s || b.st !== 'perch' || !P || P.kind === 'pointer' || s.seenF !== B.DF()) continue;
        const lg = L[P.li], sp = s.spanPx; let d = -1e9, feet = -1e9, wing = -1e9;
        for (let i = 0; i < 46; i++) {
          const X = s.X46[3 * i], Y = s.X46[3 * i + 1], Z = s.X46[3 * i + 2], zc = X * C.f[0] + Y * C.f[1] + Z * C.f[2];
          const sx = W / 2 + (X * C.r[0] + Y * C.r[1] + Z * C.r[2]) / zc * k2, sy = H / 2 - (X * C.u[0] + Y * C.u[1] + Z * C.u[2]) / zc / B.VW.tanY * (H / 2);
          let y = B.surfY(lg.pts, sx);
          if (!(y === y)) for (const q of L) { if (q.kind !== lg.kind || Math.abs(q.y - lg.y) > 0.6 * sp) continue; const v = B.surfY(q.pts, sx); if (v === v) { y = v; break; } }
          if (!(y === y)) y = lg.y;
          d = Math.max(d, sy - y);
          if (i === 0 || i === 2 || i === 3) feet = Math.max(feet, sy); else wing = Math.max(wing, sy);
        }
        n++; if (d > 2) over++;
        if (wing - feet > worstW) { worstW = wing - feet; atW = `${cs} ${size} ${seed} t ${sim.t.toFixed(2)}, ${(sim.t - P.tt).toFixed(2)} s after the touch${P.act ? ' (' + P.act.k + ')' : ''}`; }
        if (d > worst) { worst = d; at = `${cs} ${size} ${seed} t ${sim.t.toFixed(2)}, ${(sim.t - P.tt).toFixed(2)} s after the touch${P.act ? ' (' + P.act.k + ')' : ''}`; }
      }
    }
  }
  console.log(`# perched frames: ${n}; the lowest drawn point below the ink under it at most ${worst.toFixed(2)} px (${at}); over 2 px on ${over}; the wings and tail below the feet at most ${worstW.toFixed(2)} px (${atW})`);
  assert.ok(n > 10000, 'too few perched frames');
  assert.ok(worst <= 5, `a perched bird's drawn point hung ${worst.toFixed(2)} px below the ink under it (${at})`);
  assert.ok(over <= 0.01 * n, `${over} of ${n} perched frames had a drawn point over 2 px below the ink under it`);
  assert.ok(worstW <= 2, `a perched bird's wings or tail hung ${worstW.toFixed(2)} px below its feet (${atW})`);
});

/* (the owner, 2026-12-01: "nvm don't use the small body/head bump") a perched bird is drawn from the wing model's own form in
   its perched pose, nothing added: seated (the hub, 2026-12-10), its wings folded along its back */
const perchKinds = (sim) => Object.keys(sim.B.KINDS).filter((k) => sim.B.KINDS[k].perch);
/* no head or body: every settled perched frame of the perch scenes draws the wing model's own vertices for its pose
   (LB.geom of the pose it holds), none moved off the M (the body and head bump of #559-#564 moved 34 of them) */
test('a perched bird is the M itself: every drawn vertex the wing model\'s own for its pose (no body, no head)', () => {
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
/* (the hub, 2026-12-10 16:16Z and 16:33Z: the gull readable at the name; the owner, 2026-11-28: "Y do the birds look like that
   when perched lol wtf?", 12-01: no body, no head bump) a perched bird reads as a bird seated on its letter, never as an
   accent on it: its silhouette as drawn (its own triangles, on a grid of 3 cells a CSS px), on every perched frame of the
   perch, drop and click scenes, 16 seeds, both windows (sampled 20 times a second), has no part narrower than 2 CSS px
   running more than 4 CSS px within 45 deg of vertical (the mask less its opening by a 2 px disk, each piece measured
   along its own long axis), its long axis within 25 deg of its ledge, and side on (within 45 deg) its height at most 0.8
   of its length. Main's form, his M pitched up 70 deg, stood a thin upright spike beside a wedge on the letter, side on */
function silBars(P, T, sub = 3) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of P) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
  const pad = 3, W = Math.ceil((x1 - x0 + 2 * pad) * sub), H = Math.ceil((y1 - y0 + 2 * pad) * sub), m = new Uint8Array(W * H), X = (q) => (q[0] - x0 + pad) * sub, Y = (q) => (q[1] - y0 + pad) * sub;
  for (let t = 0; t < T.length; t += 3) {
    const a = P[T[t]], b = P[T[t + 1]], c = P[T[t + 2]], ax = X(a), ay = Y(a), bx = X(b), by = Y(b), cx = X(c), cy = Y(c), d = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(d) < 1e-9) continue;
    for (let y = Math.max(0, Math.floor(Math.min(ay, by, cy))); y <= Math.min(H - 1, Math.ceil(Math.max(ay, by, cy))); y++) for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx))); x <= Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx))); x++) {
      const px = x + 0.5, py = y + 0.5, w0 = ((bx - px) * (cy - py) - (cx - px) * (by - py)) / d, w1 = ((cx - px) * (ay - py) - (ax - px) * (cy - py)) / d; if (w0 >= 0 && w1 >= 0 && w0 + w1 <= 1) m[y * W + x] = 1; }
  }
  let n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, mx0 = 1e9, mx1 = -1e9, my0 = 1e9, my1 = -1e9;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y * W + x]) { n++; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; mx0 = Math.min(mx0, x); mx1 = Math.max(mx1, x); my0 = Math.min(my0, y); my1 = Math.max(my1, y); }
  if (!n) return null;
  const cxx = sxx / n - (sx / n) ** 2, cyy = syy / n - (sy / n) ** 2, cxy = sxy / n - (sx / n) * (sy / n);
  const axis = 0.5 * Math.atan2(2 * cxy, cxx - cyy) * 180 / Math.PI, hl = (my1 - my0 + 1) / (mx1 - mx0 + 1);
  const r = sub, D = []; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r) D.push([dx, dy]);
  const er = new Uint8Array(W * H), op = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!m[y * W + x]) continue; let ok = 1; for (const [dx, dy] of D) { const u = x + dx, v = y + dy; if (u < 0 || v < 0 || u >= W || v >= H || !m[v * W + u]) { ok = 0; break; } } er[y * W + x] = ok; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (er[y * W + x]) for (const [dx, dy] of D) { const u = x + dx, v = y + dy; if (u >= 0 && v >= 0 && u < W && v < H) op[v * W + u] = 1; }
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
  return { thin, axis, hl };
}
test('a perched bird reads as a bird seated on its letter: no thin upright part, its long axis along its ledge, low side on (every perched frame, 16 seeds)', () => {
  let n = 0, thin = 0, axis = 0, tall = 0; const W = { thin: [0, ''], axis: [0, ''], hl: [0, ''] };
  for (const cs of ['perch', 'drop', 'click']) for (const size of CI_SIZES) for (let seed = 1; seed <= 16; seed++) {
    const sc = SCENES[cs](seed, size); sc.opt.dt = 1 / 60; sc.opt.draw = { data: null }; const sim = makeSim(sc.opt); sc.setup(sim);
    for (let k = 0; k < 30 * 60; k++) {
      sim.step(); if (k % 3) continue; const B = sim.B;
      for (const b of B.PERCHED) {
        const s = b.s, P = b.P; if (!s || b.st !== 'perch' || !P || s.seenF !== B.DF() || !(s.spanPx > 4)) continue;
        const pts = []; for (let i = 0; i < NV; i++) pts.push([s.D46[2 * i], s.D46[2 * i + 1]]);
        const r = silBars(pts, B.LB.flexKind(b.kind).tri); if (!r) continue; n++;
        const L = P.kind === 'pointer' ? null : B.ledges()[P.li], slope = L ? Math.atan(L.slope || 0) * 180 / Math.PI : 0;
        const ax = Math.abs(((r.axis + slope) % 180 + 270) % 180 - 90), so = Math.abs((((P.yaw % 180) + 180) % 180) - 90) <= 45;   // (the window's y is up, a ledge's slope down the window: the two angles add)
        const at = `${cs} ${size} ${seed} t ${sim.t.toFixed(2)} ${b.kind} yaw ${P.yaw.toFixed(0)}, ${(sim.t - P.tt).toFixed(2)} s down${P.act ? ' (' + P.act.k + ')' : ''}${P.leaving ? ' (leaving)' : ''}`;
        if (r.thin > 4) thin++; if (ax > 25) axis++; if (so && r.hl > 0.8) tall++;
        if (r.thin > W.thin[0]) W.thin = [r.thin, at]; if (ax > W.axis[0]) W.axis = [ax, at]; if (so && r.hl > W.hl[0]) W.hl = [r.hl, at];
      }
    }
  }
  console.log(`# perched frames ${n}: a thin upright part over 4 px on ${thin} (the longest ${W.thin[0].toFixed(1)} px, ${W.thin[1]}); the long axis over 25 deg off its ledge on ${axis} (the most ${W.axis[0].toFixed(0)} deg, ${W.axis[1]}); side on taller than 0.8 of its length on ${tall} (the most ${W.hl[0].toFixed(2)}, ${W.hl[1]})`);
  assert.ok(n > 20000, `too few perched frames (${n})`);
  assert.equal(thin, 0, `${thin} perched frames with a thin upright part (the longest ${W.thin[0].toFixed(1)} CSS px, ${W.thin[1]})`);
  assert.equal(axis, 0, `${axis} perched frames with the long axis off the ledge (${W.axis[0].toFixed(0)} deg, ${W.axis[1]})`);
  assert.equal(tall, 0, `${tall} perched frames side on taller than 0.8 of their length (${W.hl[0].toFixed(2)}, ${W.hl[1]})`);
});

/* (the hub, 2026-12-10 23:13Z) the stretch never breaks the three bars: a gull seated on a name ledge and on a link, at every
   10 deg of yaw, both sizes, asked to stretch (20 s down, no stretch yet, its turns held): on the name never (the letters'
   own rule), on a link facing within 35 deg of end-on it waits (264 endOn: from behind or before, the stretched wings stood as an upright Y, the long axis up to 90 deg off
   its ledge and a thin part up to 9.3 px), elsewhere it stretches; every frame of it under the bars as any perched frame */
test('the stretch never breaks the seated bars: asked to stretch at every 10 deg of yaw, on the name and on a link, it waits while it faces end-on', () => {
  let asked = 0, stretched = 0, waited = 0, n = 0, bad = 0; const W = { thin: [0, ''], axis: [0, ''], hl: [0, ''] }, miss = [];
  for (const size of CI_SIZES) for (const where of ['name', 'link']) for (let yaw = 0; yaw < 360; yaw += 10) {
    const sc = SCENES.perch(2, size); sc.opt.dt = 1 / 60; sc.opt.draw = { data: null }; const sim = makeSim(sc.opt); sim.run(0.5);
    const F = sim.flock(sim.ahead(40, 0.6, 6), 'single', 'gull', 1, sim.heading()), b = F.lead;
    let P = null; for (let k = 0; k < 4000 && !(P && P.kind === where); k++) P = sim.B.pickLedge(b, b.r);
    assert.ok(P && P.kind === where, `${size}: no ${where} ledge`);
    sim.B.startApproach(b, P, 0); sim.step(); for (let i = 0; i < 3; i++) b.p[i] = P.at[i]; sim.B.touchDown(b, sim.C);
    for (let k = 0; k < 60; k++) { b.P.act = null; b.P.walk = null; b.P.nextAct = 1e9; b.P.rz = 0; sim.step(); }
    assert.equal(b.st, 'perch', `${size} ${where}: not seated`); const Q = b.P; Q.stay = Infinity;
    Q.yaw = Q.yaw0 = Q.yawTo = yaw; Q.yawT = sim.t - 1; Q.yawD = 0; Q.tt = sim.t - 21; Q.sw = 0; Q.act = null; Q.walk = null; Q.nextAct = 1e9; asked++;
    const e = ((yaw % 180) + 180) % 180, end = Math.min(e, 180 - e) < 35; let did = false;
    for (let k = 0; k < 2 * 60; k++) {
      Q.nextAct = 1e9; sim.step(); const B = sim.B, s = b.s; if (Q.act && Q.act.k === 'wings') did = true;
      if (!s || b.st !== 'perch' || s.seenF !== B.DF() || !(s.spanPx > 4)) continue;
      const pts = []; for (let i = 0; i < NV; i++) pts.push([s.D46[2 * i], s.D46[2 * i + 1]]);
      const r = silBars(pts, B.LB.flexKind(b.kind).tri); if (!r) continue; n++;
      const L = B.ledges()[Q.li], slope = L ? Math.atan(L.slope || 0) * 180 / Math.PI : 0, ax = Math.abs(((r.axis + slope) % 180 + 270) % 180 - 90), so = Math.abs((((yaw % 180) + 180) % 180) - 90) <= 45;
      const at = `${size} ${where} yaw ${yaw}${Q.act ? ' (' + Q.act.k + ' ' + ((sim.t - Q.act.t0) / Q.act.T).toFixed(2) + ')' : ''}`;
      if (r.thin > 4 || ax > 25 || (so && r.hl > 0.8)) bad++;
      if (r.thin > W.thin[0]) W.thin = [r.thin, at]; if (ax > W.axis[0]) W.axis = [ax, at]; if (so && r.hl > W.hl[0]) W.hl = [r.hl, at];
    }
    const want = where !== 'name' && !end;   // (never on the name: the hub, 2026-12-10 09:44Z)
    if (did) stretched++; if (did && !want) miss.push(`${size} ${where} yaw ${yaw}: stretched ${where === 'name' ? 'on the name' : 'facing end-on'}`); if (want && !did) miss.push(`${size} ${where} yaw ${yaw}: never stretched`); if (!did && end) waited++;
  }
  console.log(`# asked ${asked}: stretched ${stretched}, waited end-on ${waited}; frames ${n}: over a bar ${bad} (the longest thin part ${W.thin[0].toFixed(1)} px, ${W.thin[1]}; the long axis ${W.axis[0].toFixed(0)} deg off its ledge, ${W.axis[1]}; side on ${W.hl[0].toFixed(2)} of its length, ${W.hl[1]})`);
  assert.deepEqual(miss, [], miss.slice(0, 4).join('; '));
  assert.ok(stretched >= 2 * 22 && n > 4 * 36 * 60, `too few stretches or frames (${stretched}, ${n})`);
  assert.equal(bad, 0, `${bad} frames over a bar (thin ${W.thin[0].toFixed(1)} px ${W.thin[1]}; axis ${W.axis[0].toFixed(0)} deg ${W.axis[1]}; side on ${W.hl[0].toFixed(2)} ${W.hl[1]})`);
});

/* (the owner, 2026-11-30: "why r they always either facing left/right? Shouldn't they be 360°"; the hub, 2026-12-01: side
   on, the settled M is a small sliver, so it never rests within 20 deg of side on) the way a perched bird faces, over the
   whole circle: 1,000 landings or more in the perch scene's winds (2-6 m/s), each touch's yaw and every perched step's,
   by octant (45 deg about 0, 45, ... 315): the six octants off side on 10-22% each, the two about side on (90, 270) at
   most 25% (they keep only the band's edges, 67.5-70 and 110-112.5 deg); and, every perched step drawn, its silhouette's
   length (its widest extent on the window) under 0.22 of its span, a sliver (side on 0.16-0.17, front on 0.66-0.76, at
   the band's edge 0.25), at most 5% of perched time (about 1/9 before: every yaw rested in alike) */
test('a perched bird faces any way round but rests off side on: 1,000 landings by octant, slivers under 5% of perched time', () => {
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
  for (const [name, a] of [['at the touch', pc(oct, n)], ['in perched time', pc(occ, m)]]) for (let i = 0; i < 8; i++) {
    const side = i === 2 || i === 6, lo = side ? 0 : 10, hi = side ? 25 : 22;
    assert.ok(a[i] >= lo && a[i] <= hi, `the octant about ${i * 45} deg holds ${a[i].toFixed(1)}% ${name} (${lo}-${hi}%)`);
  }
  assert.ok(drawn > 10000, `too few drawn perched steps (${drawn})`);
  assert.ok(sh <= 5, `a perched bird a sliver (side on) ${sh.toFixed(1)}% of perched time (at most 5%)`);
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
});

/* (the hub's audit, 2026-11-30, 2) a take-off turns out of its perched facing smoothly: over its first 1.5 s the drawn
   heading (the yaw of its wings' line about the eye's up) turns no more than 15 deg in a 1/60 s frame (measured 6.2;
   before, the flying attitude took over at once and spun it 80 deg in a step) */
/* (2026-12-09) seeds 1-10: on seeds 1-8, six of main's eleven take-offs were perched birds leaving to join a flock going down
   into the cloud, which they no longer do (passingFlock); seeds 9 and 10 put the sample back over its ten. */
test('a take-off turns out of its perched facing smoothly (at most 15 deg a 1/60 s frame)', () => {
  let n = 0, worst = 0, at = '';
  for (const cs of ['perch', 'drop']) for (const size of CI_SIZES) for (let seed = 1; seed <= 10; seed++) {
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
function cover(D, T, seal = 0) {
  const R = 2; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < NV; i++) { x0 = Math.min(x0, D[2 * i]); x1 = Math.max(x1, D[2 * i]); y0 = Math.min(y0, D[2 * i + 1]); y1 = Math.max(y1, D[2 * i + 1]); }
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
  return { g, W, H, TR };
}
/* background pixels enclosed by a drawn bird's facets (cover: a perched bird's with the seal) */
function enclosed(D, T, seal = 0) {
  const { g, W, H } = cover(D, T, seal);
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
        const holes = enclosed(s.D46, B.LB.flexKind(b.kind).tri, s.st === 'perch' ? SEAL : 0);
        n++; if (holes > worst) { worst = holes; at = `${size} ${seed} t ${sim.t.toFixed(2)} yaw ${P.yaw.toFixed(0)}`; }
      }
    }
  }
  console.log(`# settled perched frames ${n}: enclosed background pixels at most ${worst} (${at})`);
  assert.ok(n > 1000, 'too few settled perched frames');
  assert.equal(worst, 0, `sky through a perched bird: ${worst} enclosed pixels (${at})`);
});

/* the seal (the hub, 2026-12-10 05:48Z; fs-paper-2): a perched gull or crow set down on a name ledge (perch scene seed 2),
   its pose then set by hand: yaw, folded or at a point of a stretch (the wings act, 1.4 s) */
function perchedAt(kind, size) {
  const sc = SCENES.perch(2, size); sc.opt.dt = 1 / 60; sc.opt.draw = { data: null }; const sim = makeSim(sc.opt); sim.run(0.5);
  /* (the visit's first arrival, 264, holds the name: sent off, and gone, before the gull is set down) */
  for (let k = 0; k < 30 * 60; k++) { const fa = sim.B.BIRDS.filter((q) => q.fa); if (!fa.length) break; for (const q of fa) if (q.st === 'perch' && q.P && !q.P.leaving) sim.B.leave(q, 'startle'); sim.step(); }
  const F = sim.flock(sim.ahead(40, 0.6, 6), 'single', kind, 1, sim.heading()), b = F.lead;
  let P = null; for (let k = 0; k < 500 && !(P && P.kind === 'name'); k++) P = sim.B.pickLedge(b, b.r);
  assert.ok(P && P.kind === 'name', `${kind} ${size}: no name ledge`);
  /* seated on it at once, never flown in: where a landing brings a gull down moves with every change to the way in
     (the hub, 2026-12-10 08:04Z), so the ledge is the visit's pick and the feet its point, and no more */
  sim.B.startApproach(b, P, 0); sim.step(); for (let i = 0; i < 3; i++) b.p[i] = P.at[i]; sim.B.touchDown(b, sim.C);
  for (let k = 0; k < 3 * 60; k++) sim.step();
  assert.equal(b.st, 'perch', `${kind} ${size}: not seated`); b.P.stay = Infinity;
  const tri = sim.B.LB.flexKind(kind).tri;
  return {
    tri,
    pose(yaw, ph) {   // (ph null: folded; else the stretch's point, 0-1)
      const Q = b.P; Q.yaw = Q.yawTo = yaw; Q.walk = null; Q.nextAct = 1e9; Q.act = null;
      if (ph === null) { for (let k = 0; k < 8; k++) sim.step(); } else { Q.act = { k: 'wings', t0: sim.t - ph * 1.4, T: 1.4 }; sim.step(); }
      const s = b.s; return s && s.seenF === sim.B.DF() && s.st === 'perch' ? s.D46 : null;
    },
  };
}
/* (a) the seat's seams (the hub, 2026-12-10 17:58Z: decide by what it does): over every perched frame of the perch, drop,
   click and life scenes, 16 seeds, both sizes (75,769 frames), the seal closes sky on 2,398, the most 3 px at 2x (perch
   390x844 seed 13 at t 25.87: the seated gull at yaw 178, 12.20 s down, 3 px without the seal, none with it). Forced: a
   gull seated on a name ledge (perchedAt: never flown in), folded, yaw 172-190 every 2 degrees, each drawn 8 times (its
   sway moves a seam across pixel centres by fractions of a pixel with the time it is drawn at), both sizes. Sky enclosed
   without the seal in some of them on the laptop (the phone's seated gull on this ledge seldom opens one: its guard is
   the laptop's), none with it on either (the seal off: as without). (Before: the first arrival's crack in a
   stretch at yaw 110-114, which the seated form no longer opens) */
test('the seal closes the seated gull\'s seams: seated at yaw 172-190, no sky shows', () => {
  for (const size of CI_SIZES) {
    const G = perchedAt('gull', size); let n = 0, cases = 0, off = 0, on = 0, at = '';
    for (let y = 172; y <= 190; y += 2) for (let k = 0; k < 8; k++) {
      const D = G.pose(y, null); if (!D) continue; n++;
      const a = enclosed(D, G.tri, 0), b = enclosed(D, G.tri, SEAL); off += a; on += b;
      if (a) cases++; if (b && !at) at = `yaw ${y}, draw ${k}`;
    }
    console.log(`# ${size}: ${n} poses; sky enclosed without the seal in ${cases} (${off} px), with it ${on} px${at ? ' (first ' + at + ')' : ''} (gaps of SEAL ${SEAL} device px or less sealed)`);
    assert.ok(n > 50, `${size}: too few poses drawn`);
    if (size === '960x600') assert.ok(cases >= 3, `${size}: only ${cases} poses show the seat's seams without the seal: find the case again`);
    assert.equal(on, 0, `${size}: ${on} px of sky through the seat's seams (first ${at})`);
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
      for (const b of sim.B.BIRDS) { const s = b.s; if (!s || s.seenF !== DF || !s.D46) continue; let x0 = 1e9, y0 = 1e9; for (let i = 0; i < NV; i++) { x0 = Math.min(x0, s.D46[2 * i]); y0 = Math.min(y0, s.D46[2 * i + 1]); } bx.set(Math.fround(x0) + ',' + Math.fround(y0), s); }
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
        const h = enclosed(s.D46, sim.B.LB.flexKind(b.kind).tri, s.st === 'perch' ? SEAL : 0); n++; if (h > worst) { worst = h; at = `${cs} ${size} ${seed}, ${(sim.t - P.leaving.t0).toFixed(3)} s into the leave`; }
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
   of where they stood as it began. Every rouse in the perch scenes, both windows, at 60 Hz */
test('a rouse on the name is slow and small (at most 4 Hz, within a stroke of where it stood)', () => {
  const sh = (f, i) => [f.D[2 * i] - f.hb[0], f.D[2 * i + 1] - f.hb[1]], hz = 60;
  let n = 0, worstA = { r: 0 }, worstF = { f: 0 };
  for (const size of CI_SIZES) {
    const bx = SIZES[size].boxes, stroke = 24 / 314 * (bx[3] - bx[1]);
    for (let seed = 1; seed <= Math.max(SEEDS, 6); seed++) {
      const sc = SCENES.perch(seed, size); sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null };
      const sim = makeSim(sc.opt); sc.setup(sim); const tr = new Map();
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

/* (the flood's call, spec 6.1: BIRDS.call(B, ox, oy, speed), 212 birdsCall) the front leaves the tap at the call's speed;
   each flock in flight with a bird in view whose image it passes takes heading B after its leader's latency (80-250 ms),
   flown by the integrator. The natural scene, the eye flying straight, called at 20 s from the window's lower middle */
const CALL_B = 1.0, DEGR = Math.PI / 180, offB = (p) => Math.abs(((p - CALL_B + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
function callScene(seed, size, hz, call) {
  const sc = SCENES.natural(seed, size); sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null }; sc.opt.sky = 'fair'; sc.opt.yaw = 0; sc.opt.speed = 12;
  const sim = makeSim(sc.opt); sc.setup(sim); for (let k = 0; k < 20 * hz; k++) sim.frame(1 / hz);
  const [w, h] = size.split('x').map(Number); if (call) sim.B.birdsCall(CALL_B, w / 2, h * 0.85, 2000);
  return sim;
}
/* a bird's own turn onto B, from 210 flyTo's law: its turn commanded at 1.1 times the error a second, at most its kind's
   K.w deg/s and what its bank limit allows at its speed, so at that rate down to the error K.w / 1.1 and from there an
   exponential approach (rate 1.1/s) to within 15 deg; the roll in and out at its roll rate; a follower a second behind
   its place (DRIFT and the place's lag) and the goal's own wander (g.eh, 9 deg) a second more */
function turnTime(b) {
  const K = b.K, w = Math.min(K.w, 9.81 * Math.tan(K.bank * DEGR) / Math.max(b.V, 3) / DEGR), e0 = offB(Math.atan2(b.v[0], b.v[2])) / DEGR, e1 = Math.max(w / 1.1, 15);
  const tt = e0 > e1 ? (e0 - e1) / w + Math.log(e1 / 15) / 1.1 : e0 > 15 ? Math.log(e0 / 15) / 1.1 : 0;
  return tt + 2 * K.bank / K.roll + 2;
}
/* (the hub's ruling, 2026-12-02 20:54Z) seeds 1-20 a size: the dust gone from the horizon, about one flock a scene is in
   reach at 20 s (on main 79 flocks were in the window over seeds 1-3, 66 of them specks under 2 px beyond 1.5 km); the
   floor of 40 reached flocks and the mechanism's bars kept */
test('the flood\'s call: a reached flock turns after its own latency and is on B within its turn time; the rest unchanged; the same call, the same bytes', () => {
  let flocks = 0, late = 0, worstR = 0, lat = [], sameFail = '', twinFail = '', at = '';
  for (const size of CI_SIZES) for (let seed = 1; seed <= 20; seed++) {
    const sim = callScene(seed, size, 60, true), twin = callScene(seed, size, 60, false), again = callScene(seed, size, 60, true), B = sim.B, n = B.CALL.n, t0 = sim.t, S = new Map();
    for (let k = 0; k < 40 * 60; k++) {
      sim.frame(1 / 60); twin.frame(1 / 60); again.frame(1 / 60);
      if (k < 300) {   // (the first 5 s: every bird of the call against its replay, byte for byte; an unreached flock against the twin with no call)
        const a = B.BIRDS.map((b) => b.p.join(',') + b.psi).join(';'), c = again.B.BIRDS.map((b) => b.p.join(',') + b.psi).join(';'); if (a !== c && !sameFail) sameFail = `${size} ${seed} step ${k}`;
        const tw = new Map(twin.B.FLOCKS.map((F) => [F.id, F]));   // (while the call acts: from its tap until its front has passed every image and every reached flock has turned; after that the sky's own choices (disperse, recruit) rank flocks the call has moved, as any change of a flock would)
        if (B.CALL.on) for (const F of B.FLOCKS) { if (F.callN === n) continue; const G = tw.get(F.id); if (G && G.lead && F.lead && G.lead.p.join() !== F.lead.p.join() && !twinFail) twinFail = `${size} ${seed} flock ${F.id} step ${k}`; }
      }
      for (const F of B.FLOCKS) {
        if (F.callN !== n) continue; let s = S.get(F); if (!s) S.set(F, s = { reach: sim.t, turn: -1, need: 0, on: -1 });
        if (s.turn < 0 && F.goal && F.goal.call) {
          s.turn = sim.t; let need = 0;
          for (const b of F.m) if (b.st === 'fly') need = Math.max(need, turnTime(b));
          s.need = need;
        }
        if (s.turn >= 0 && s.on < 0 && F.m.every((b) => b.st !== 'fly' || offB(Math.atan2(b.v[0], b.v[2])) < 15 * DEGR)) s.on = sim.t;   // (its way over the ground: B is the goal's ground track, the heading crabbed into the wind)
      }
    }
    for (const [F, s] of S) {
      if (s.turn < 0 || !F.lead || F.lead.st !== 'fly') continue; flocks++; lat.push(s.turn - s.reach);
      worstR = Math.max(worstR, s.on < 0 ? Infinity : (s.on - s.turn) / s.need);
      /* the modelled turn time with half again: measured, at most 1.37 of it (a lone heron's small turn, its wander a share of it; a skein's last follower settling) */
      if (s.on < 0 || s.on - s.turn > 1.5 * s.need) { late++; at = `${size} ${seed} flock ${F.id} ${F.kind}: on B ${s.on < 0 ? 'never' : (s.on - s.turn).toFixed(1) + ' s'} after its turn, its turn time ${s.need.toFixed(1)} s`; }
    }
  }
  lat.sort((a, b) => a - b);
  console.log(`# reached flocks ${flocks}; latency ${lat[0].toFixed(3)}-${lat[lat.length - 1].toFixed(3)} s (median ${lat[lat.length >> 1].toFixed(3)}); on B by ${worstR.toFixed(2)} of their turn time at most; past half again ${late}${late ? ' (' + at + ')' : ''}`);
  assert.ok(flocks >= 40, `only ${flocks} flocks reached`);
  assert.ok(lat[0] >= 0.08 - 1 / 60 && lat[lat.length - 1] <= 0.25 + 1 / 60, `a latency outside 80-250 ms: ${lat[0].toFixed(3)}-${lat[lat.length - 1].toFixed(3)} s`);
  assert.ok(lat[lat.length - 1] - lat[0] >= 0.08, `the latencies all but alike (${lat[0].toFixed(3)}-${lat[lat.length - 1].toFixed(3)} s): flocks turning in one frame`);
  assert.equal(late, 0, `a flock not on B within its turn time (${at})`);
  assert.equal(sameFail, '', `the same seed and call gave different birds (${sameFail})`);
  assert.equal(twinFail, '', `an unreached flock changed (${twinFail})`);
});
test('144 Hz: the flood\'s call turns every reached bird within the form bound', () => {
  const HZ = 144, k60 = (60 / HZ) ** 2; let worst = 0, at = '', frames = 0;
  for (const size of CI_SIZES) for (let seed = 1; seed <= 3; seed++) {
    const sim = callScene(seed, size, HZ, true), B = sim.B, n = B.CALL.n, tr = new Map();
    for (let k = 0; k < 6 * HZ; k++) {
      sim.frame(1 / HZ); const DF = B.DF();
      for (const F of B.FLOCKS) { if (F.callN !== n) continue; for (const b of F.m) { const s = b.s; if (!s || s.seenF !== DF || b.st !== 'fly') continue; let a = tr.get(b); if (!a) tr.set(b, a = []); a.push({ k, span: s.spanPx, hb: [s.HB[0], s.HB[1]], D: Float64Array.from(s.D46), kind: b.kind }); } }
    }
    for (const F of tr.values()) for (let i = 1; i < F.length - 1; i++) {
      const a = F[i - 1], m = F[i], c = F[i + 1]; if (m.k !== a.k + 1 || c.k !== m.k + 1 || m.span < 6) continue; frames++;
      const f = d2(a, m, c) / m.span / (0.25 * k60 * Math.max(1, ((RATE[m.kind] || 2) / 1.95) ** 2) * 1.2); if (f > worst) { worst = f; at = `${size} ${seed} frame ${m.k} ${m.kind}`; }
    }
  }
  console.log(`# called birds' frames at 144 Hz ${frames}; worst form step ${worst.toFixed(2)} of its bound (${at})`);
  assert.ok(frames > 200, `too few frames of called birds (${frames})`);
  assert.ok(worst <= 1, `form jump ${worst.toFixed(2)}x its bound at ${at}`);
});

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

/* (the hub, 2026-12-09: the flood made of the world's own birds; route B, agreed with the flood) the flood's birds are
   drawn by this pass (246, FLH.extra): a flock fed each frame, of the flood's five kinds, beating, gliding and two
   stooping (fold 0.5), crossing the view from beyond its sides: each drawn within the world's own form and body bounds
   at 60 and 144 Hz, none larger than the flood's cap (the perched gull on the name: 22 x 4.2 x 1.05 x 040's view, CSS
   px; the item's k at most 1), the world's own birds drawn byte for byte as they are with none fed, and the fed birds
   let go a second after they stop coming */
const FED_KINDS = ['gull', 'crow', 'goose', 'ibis', 'heron'];
function fedFlock(n) { const L = []; for (let i = 0; i < n; i++) L.push({ id: 100 + i, kind: FED_KINDS[i % 5], k: 0.92 + 0.08 * ((i * 7) % 10) / 10, p: [0, 0, 0], v: [0, 0, 0], beat: 0, flap: 1, fold: 0, bank: 0 }); return L; }
function feedAt(sim, L, T, path, m = L.length) {   // (path: each bird's way through the world, fixed at its first call from the camera then; T the frame's own clock)
  for (let i = 0; i < L.length; i++) {
    const x = L[i], w = path[i], u = (T - 1 - 0.3 * i) * w.sp - 120, dive = i >= L.length - 2;
    for (let j = 0; j < 3; j++) x.p[j] = w.o[j] + w.dir[j] * u;
    if (dive) x.p[1] -= 0.2 * Math.max(0, u + 40);
    for (let j = 0; j < 3; j++) x.v[j] = w.dir[j] * w.sp;
    x.v[1] = dive && u + 40 > 0 ? -0.2 * w.sp : 0;
    x.beat = (T * 3 + i * 0.37) % 1; x.flap = dive ? 0 : (T + i) % 3 < 2 ? 1 : 0; x.fold = dive ? 0.5 : 0; x.bank = 0.1 * Math.sin(T + i); x.pitch = dive ? -0.3 : 0;
  }
  sim.B.extra(L, m);
}
function pathsOf(sim, L, near) {
  const C = sim.C;
  return L.map((x, i) => { const d = (near ? 40 : 60) + 8 * i, side = i % 2 ? 1 : -1; return { sp: 12 + i, o: [C.pos[0] + C.f[0] * d, C.pos[1] + 6 + (i % 4) * 3, C.pos[2] + C.f[2] * d], dir: [C.r[0] * side, 0, C.r[2] * side] }; });
}
function fedRun(size, seed, hz, feed, near, rung) {
  const sc = SCENES.perch(seed, size); sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null }; sc.opt.speed = 0; sc.opt.yaw = 0; sc.opt.rung = rung;   // (a still eye: the fed paths are fixed in the world)
  const sim = makeSim(sc.opt); sc.setup(sim); const L = fedFlock(20), H = new Map(), world = createHash('sha1');
  let drawn = 0, big = 0, cap = 0, wf = { f: 0 }, wb = { b: 0 }, tm = sim.t, path = null, most = 0, far = 0; const k60 = (60 / hz) ** 2;
  for (let k = 0; k < Math.round(14 * hz); k++) {
    tm += 1 / hz;
    if (feed && sim.B && tm < 12) { if (!path) path = pathsOf(sim, L, near); feedAt(sim, L, tm, path); }
    sim.frame(1 / hz); const B = sim.B; if (!B) continue; const DF = B.DF(), kk = B.VW.outW / sim.W;
    for (const b of B.BIRDS) if (b.s && b.s.seenF === DF) world.update(Buffer.from(b.s.D46.buffer));
    cap = 22 * 4.2 * 1.05 * Math.min(1.12, Math.max(0.72, Math.pow(Math.min(sim.W, 1.6 * sim.H) / 1100, 0.4)));   // (040's view)
    if (B.EXT.df === DF) { most = Math.max(most, B.EXT.n); for (let i = 0; i < B.EXT.n; i++) far = Math.max(far, Math.hypot(B.EXT.q[i].p[0] - sim.C.pos[0], B.EXT.q[i].p[2] - sim.C.pos[2])); }
    for (let i = 0; i < B.EXT.n; i++) {
      const b = B.EXT.q[i], s = b.s; if (B.EXT.df !== DF || !s || s.seenF !== DF) continue; drawn++; big = Math.max(big, s.spanPx / kk);
      let h = H.get(b); if (!h) H.set(b, h = []); h.push({ k, D: Float64Array.from(s.D46), hb: [s.HB[0], s.HB[1]], span: s.spanPx }); if (h.length > 3) h.shift();
      if (h.length < 3 || h[1].k !== h[0].k + 1 || h[2].k !== h[1].k + 1 || h[1].span < 6) continue;
      const [a, c, d] = h, f = d2(a, c, d) / c.span / (0.25 * k60 * Math.max(1, ((RATE[b.kind] || 2) / 1.95) ** 2) * 1.2), bb = Math.hypot(a.hb[0] - 2 * c.hb[0] + d.hb[0], a.hb[1] - 2 * c.hb[1] + d.hb[1]) / c.span / (0.1 * Math.max(k60, 0.3));
      if (f > wf.f) wf = { f, at: `${size} ${seed} frame ${k} ${b.kind}` };
      if (bb > wb.b) wb = { b: bb, at: `${size} ${seed} frame ${k} ${b.kind}` };
    }
  }
  return { drawn, big, cap, wf, wb, world: world.digest('hex'), pool: Object.keys(sim.B.EXT.pool).length, most, far };
}
function fedTest(hz) {   // (each a test of its own below: tools/checks/35-birds.sh finds a test by its plain name)
  let n = 0, wf = { f: 0 }, wb = { b: 0 }, over = 0, at = '';
  for (const size of CI_SIZES) for (const seed of [1, 2, 3]) for (const near of [false, true]) {
    const R = fedRun(size, seed, hz, true, near); n += R.drawn;
    if (R.wf.f > wf.f) wf = R.wf; if (R.wb.b > wb.b) wb = R.wb;
    if (R.big > R.cap) { over++; at = `${size} ${seed} ${R.big.toFixed(1)} px over ${R.cap.toFixed(1)}`; }
  }
  console.log(`# ${hz} Hz fed: ${n} bird-frames drawn; worst form step ${wf.f.toFixed(2)} of its bound (${wf.at}), body ${wb.b.toFixed(2)} (${wb.at}); over the perched gull's span: ${over}${at ? ' (' + at + ')' : ''}`);
  assert.ok(n > 5000, `only ${n} fed bird-frames drawn`);
  assert.ok(wf.f <= 1, `a fed bird's form jumped ${wf.f.toFixed(2)}x its bound at ${wf.at}`);
  assert.ok(wb.b <= 1, `a fed bird's body jumped ${wb.b.toFixed(2)}x its bound at ${wb.at}`);
  assert.equal(over, 0, `a fed bird drawn larger than the perched gull (${at})`);
}
test('60 Hz: the flood\'s birds, drawn by this pass, move within the world\'s bounds and none is larger than the perched gull', () => fedTest(60));
test('144 Hz: the flood\'s birds, drawn by this pass, move within the world\'s bounds and none is larger than the perched gull', () => fedTest(144));
test('the world\'s own birds are drawn the same with the flood\'s birds fed, and the fed are let go once they stop', () => {
  for (const size of CI_SIZES) {
    const a = fedRun(size, 3, 60, false), b = fedRun(size, 3, 60, true);
    assert.ok(b.drawn > 1000, `${size}: only ${b.drawn} fed bird-frames drawn`);
    assert.equal(b.world, a.world, `${size}: the world's own birds drawn otherwise with the flood's fed`);
    assert.equal(b.pool, 0, `${size}: ${b.pool} fed birds kept 2 s after the last call`);
  }
});
/* (the hub, 2026-12-09 20:15Z) under the governor's top rung the pass draws the rung's share of the flood's birds (its
   scale squared), the nearest: at rung 0.6, 8 of 20 (ceil 20 x 0.36), every one of them nearer than any let go (the feed:
   20 birds 60-212 m out); at the top rung, all 20 */
test('under the governor\'s top rung the flood\'s birds drawn are the rung\'s share, the nearest', () => {
  const top = fedRun('390x844', 1, 60, true, false), low = fedRun('390x844', 1, 60, true, false, 0.6);
  console.log(`# fed at the top rung: at most ${top.most} drawn a frame; at rung 0.6: at most ${low.most}, the farthest ${low.far.toFixed(0)} m (all 20 reach ${top.far.toFixed(0)} m)`);
  assert.equal(top.most, 20, `the top rung drew at most ${top.most} of 20`);
  assert.ok(low.most <= 8, `rung 0.6 drew ${low.most} of 20 (8 wanted)`);
  assert.ok(low.far < top.far - 30, `rung 0.6 kept a far bird (${low.far.toFixed(0)} m against ${top.far.toFixed(0)})`);
});
/* (the hub, 2026-12-09 20:35Z) the share is read once, at the flood's first fed frame, and held through the flood: the
   governor stepping down a rung mid-flood (here at 2 s, to 0.6, the flood's 20 born one every 0.25 s, so 12 come after
   it) lets no drawn bird go while it is still fed, and every bird fed is drawn, the newcomers too */
test('a rung step mid-flood lets no drawn bird go', () => {
  for (const size of CI_SIZES) {
    const sc = SCENES.perch(2, size); sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null }; sc.opt.speed = 0; sc.opt.yaw = 0;
    const sim = makeSim(sc.opt); sc.setup(sim); const L = fedFlock(20); let tm = sim.t, t0 = -1, path = null, prev = new Set(), lost = 0, short = 0, at = '';
    for (let k = 0; k < 10 * 60; k++) {
      tm += 1 / 60; let m = 0;
      if (sim.B) { if (t0 < 0) t0 = tm; if (tm > t0 + 2 && !sc.opt.rung) sc.opt.rung = 0.6; if (!path) path = pathsOf(sim, L, false); m = Math.min(20, Math.floor((tm - t0) / 0.25) + 1); feedAt(sim, L, tm, path, m); }
      sim.frame(1 / 60); const B = sim.B; if (!B || B.EXT.df !== B.DF()) continue;
      const now = new Set(); for (let i = 0; i < B.EXT.n; i++) now.add(B.EXT.q[i]);
      for (const b of prev) if (!now.has(b)) { lost++; at = `${size} t ${sim.t.toFixed(2)} ${b.kind}`; }
      if (now.size < m) { short++; at = at || `${size} t ${sim.t.toFixed(2)}: ${now.size} of ${m} drawn`; }
      prev = now;
    }
    console.log(`# ${size}: the rung stepped to 0.6 at 2 s mid-flood, 20 born one every 0.25 s: frames drawing fewer than fed ${short}, drawn birds let go while fed ${lost}`);
    assert.equal(lost, 0, `${lost} drawn birds let go mid-flood (${at})`);
    assert.equal(short, 0, `${short} frames drew fewer than were fed after the rung step (${at})`);
  }
});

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
