// birds-wind.mjs: the ink birds in wind (physics: birds/wind, the hub's flock physics spec, .work/hub/physics/birds.md 3.7),
// measured in the headless sim (tools/birds/sim.mjs). The dunes realm's wind only; still air everywhere else.
//   air speed  a bird flies a little faster through the air into a headwind (gulls 0.16 m/s a m/s: doi:10.3354/meps14431),
//              slower over the ground: its goal is an air speed along its track, crabbed against the side wind
//   crab       the body drawn along its way through the air: yaw - track = asin(W_side / V), to 1 deg
//   landing    in a side wind the last leg runs into it (ledge landings fail with the wind behind: doi:10.7554/eLife.43842),
//              the bird touches facing into it and does not turn round within 2 s of the touch
//   node --test test/birds-wind.mjs        CI (tools/checks/35-birds.sh: a process a test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSim } from '../tools/birds/sim.mjs';
import { SCENES } from './birds-scenes.mjs';

test('into a headwind a bird flies faster through the air, about 0.2 m/s a m/s (never held to its ground speed)', () => {
  const X = [], Y = [];
  for (let seed = 1; seed <= 8; seed++) {   // (the hub's ruling, 2026-12-02 21:24Z: seeds 1-8; a fit over every flock's leader leans on which flocks the scenes hold: on seeds 1-3 main gave 0.107 and the by-eye review's far flocks, placed anew, 0.093; on 1-8, 0.149 and 0.144)
    const sc = SCENES.natural(seed, '960x600'); sc.opt.dt = 1 / 60; sc.opt.draw = null; sc.opt.speed = 0; sc.opt.yaw = 0; sc.opt.wind = [6.5, 0]; sc.opt.sky = 'afterglow';   // (afterglow: the sky's full count of flocks)
    const sim = makeSim(sc.opt); if (sc.setup) sc.setup(sim);
    for (let k = 0; k < 120 * 20; k++) {
      sim.step(); if (k % 20) continue;
      for (const F of sim.B.FLOCKS) {
        const b = F.lead; if (!b || b.st !== 'fly' || (b.K.perch && F.m.length < 2) || b.P) continue;   // (flocks and the commuting kinds: a lone bird that perches works the view at its pace over the ground)
        const ax = b.v[0] - b.wx, az = b.v[2] - b.wz, va = Math.sqrt(ax * ax + az * az);   // (its air speed in the wind it is in: one wind, at its height and in the gust field, physics #29)
        X.push(-(b.wx * ax + b.wz * az) / (va || 1)); Y.push(va - b.K.v);
      }
    }
  }
  const n = X.length, mx = X.reduce((a, c) => a + c) / n, my = Y.reduce((a, c) => a + c) / n;
  let sxy = 0, sxx = 0; for (let i = 0; i < n; i++) { sxy += (X[i] - mx) * (Y[i] - my); sxx += (X[i] - mx) ** 2; }
  const slope = sxy / sxx;
  console.log(`# ${n} leader samples in a 6.5 m/s wind: air speed ${slope.toFixed(3)} m/s more a m/s of headwind`);
  assert.ok(n > 500, 'too few samples');
  assert.ok(slope >= 0.1 && slope <= 0.3, `air speed rose ${slope.toFixed(3)} m/s a m/s of headwind (0.1-0.3 wanted)`);
});

/* a perched gull's landing in a side wind on the window (w m/s along the camera's right) */
function sideWind(each, winds = [6.5, -6.5, 3, -3], seeds = 8) {
  for (const w of winds) for (let seed = 1; seed <= seeds; seed++) {
    const sc = SCENES.perch(seed, '960x600'); const WV = [0, 0]; sc.opt.speed = 0; sc.opt.yaw = 0; sc.opt.wind = WV; sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null };
    const sim = makeSim(sc.opt); WV[0] = w * sim.C.r[0]; WV[1] = w * sim.C.r[2];
    const [b] = sc.setup(sim);
    each(sim, b, WV, w, seed);
  }
}

test('in a side wind the body is drawn crabbed along its way through the air (to 1 deg)', () => {
  let n = 0, worst = 0, at = '';
  sideWind((sim, b, WV, w, seed) => {
    let sc = 0;
    for (let k = 0; k < 20 * 60; k++) {
      const st0 = b.st; sim.frame(1 / 60); if (b.st !== st0) sc = sim.t;
      const s = b.s; if (b.st !== 'fly' || sim.t - sc < 1 || !s || s.seenF !== sim.B.DF()) continue;   // (a second after any change of state: no basis blend)
      const y = Math.atan2(s.B[0], s.B[2]), e = [b.v0, b.v].map((v) => { const d = y - Math.atan2(v[0] - WV[0], v[2] - WV[1]); return Math.atan2(Math.sin(d), Math.cos(d)); });
      const d = e[0] * e[1] <= 0 ? 0 : Math.min(Math.abs(e[0]), Math.abs(e[1])) * 180 / Math.PI;   // (drawn between the last two steps' ways)
      n++; if (d > worst) { worst = d; at = `w ${w} seed ${seed} t ${sim.t.toFixed(2)}`; }
    }
  });
  console.log(`# ${n} drawn frames in a side wind: the body off its way through the air at most ${worst.toFixed(2)} deg (${at})`);
  assert.ok(n > 1000, 'too few frames');
  assert.ok(worst <= 1, `drawn ${worst.toFixed(2)} deg off its way through the air at ${at}`);
});

/* (2026-12-10) and so on every kind of ledge apart: the links' landings 46 of 52 against it on main (the name's 8 of 8), a
   gull let into its last leg flying away from its still perch turning about across the perch's upwind side */
test('in a side wind a landing comes in against it (at least 90 %, on links and on the name apart) and never turns round within 2 s of the touch', () => {
  let n = 0, up = 0, turned = 0; const bad = [], by = {};
  sideWind((sim, b, WV, w, seed) => {
    let tT = -1, yaw0 = 0, rel = 0;
    for (let k = 0; k < 30 * 60; k++) {
      const st0 = b.st; sim.frame(1 / 60);
      if (b.st === 'land' && st0 !== 'land') rel = b.v[0] * WV[0] + b.v[2] * WV[1];   // (the last leg's start: its way over the ground against the wind's)
      if (st0 === 'land' && b.st === 'perch' && tT < 0) { tT = sim.t; n++; yaw0 = b.P.yaw; const e = by[b.P.kind] = by[b.P.kind] || [0, 0]; e[0]++; if (rel < 0) { up++; e[1]++; } else bad.push(`w ${w} seed ${seed} (${b.P.kind})`); }
      if (tT > 0 && b.st === 'perch' && sim.t - tT < 2 && b.P.hopTurn && b.P.yawTo !== yaw0) { turned++; bad.push(`turned: w ${w} seed ${seed}`); tT = -2; }
    }
  }, [6.5, -6.5], 32);   // (the round-7 review: on 8 seeds a wind the test passed with the fix reverted, 13 of 14; the 3 m/s winds never land, the camera still)
  console.log(`# ${n} landings in a side wind: ${up} against it (${(100 * up / n).toFixed(0)} %; ` + Object.entries(by).map(([k, e]) => `${k} ${e[1]} of ${e[0]}`).join(', ') + `), ${turned} turned round within 2 s (${bad.join('; ')})`);
  assert.ok(n >= 10, `only ${n} landings`);
  assert.ok(up >= 0.9 * n, `only ${up} of ${n} landings came in against the wind`);
  for (const [k, e] of Object.entries(by)) assert.ok(e[1] >= 0.9 * e[0], `on ${k} ledges only ${e[1]} of ${e[0]} came in against the wind`);
  assert.equal(turned, 0, `${turned} birds turned round within 2 s of the touch`);
});

/* (BACKLOG row 28, the hub, 2026-12-11 02:33Z, 02:44Z, 02:56Z, 03:03Z and 03:11Z) a side-wind landing at a still perch is
   never carried off its last leg and planned again. The gate read its place as into the wind (4 m to the perch's downwind
   side) but not its heading: perch 960x600 seed 5, wind +6.5, the eye still, gated at 31.1 s flying with the wind (within
   7 deg of downwind, 5.9 m/s through the air, 12.4 m/s over the ground), carried 15 m off as it turned about, a loop behind
   the eye and a third way in, down at 55.4 s. Now (262 withWind) it turns into the wind where it is and away from the eye,
   that time not counted against its time to the gate, and after the turn it is gated only at its gate point; carried off
   a still perch, it goes round once. The sweep (winds +-6.5 and +-3, seeds 1-8, 90 s; the 3 m/s runs give no ledge from
   the start, as on main), against main 8bbc408d (#654's letters in): carried off 0 (main 2), give-ups 0 (0), median down
   14.9 s (14.9), out of view after first seen 17.2 s (50.2), nearest to the eye on any way in 23.2 m (23.2), re-entries 3
   (5), the flare's open wings 84 % at worst (35 %: +6.5 seed 3 on main), the headwind share over the last 2 s 0.62 at worst
   (0.66), at the touch 0.03 m/s over the ground; on main 009302ba, before #654, its seed 1 came back into view 7.4 m from
   the eye at 617 px. Into the wind is the heading through the air: its headwind share at least half its air speed. Run by
   run, no worse than main (MAIN below: the longest upright line in its last 2 s, in the 1 s after it comes back into view,
   and its time out of view), but for one, named at its measure so any growth past it fails: +6.5 seed 5's last 2 s, 32.4 px
   against 0 (one frame, the flare's braking beat 0.5 s before the touch, its wings 14 deg off the eye's ray; its last leg
   44-19 deg off it; down at 23.8 s, main 55.4) */
const AVOID_M = 14;   // (210 AVOID: no bird lets the eye pass nearer)
const MAIN = {   // [last 2 s upright px, re-entry upright px, out of view s], main 8bbc408d
  '6.5 1': [42.7, 0, 7.9], '6.5 2': [28.2, 0, 0], '6.5 3': [0, 58.7, 7.9], '6.5 4': [28.1, 0, 0], '6.5 5': [0, 88.5, 16.2], '6.5 6': [0, 0, 0], '6.5 7': [0, 0, 0], '6.5 8': [42.4, 0, 0],
  '-6.5 1': [0, 0, 0], '-6.5 2': [0, 0, 0], '-6.5 3': [33.5, 0, 0], '-6.5 4': [25.1, 0, 0], '-6.5 5': [23.7, 0, 0], '-6.5 6': [0, 0, 0], '-6.5 7': [31.1, 32.0, 11.0], '-6.5 8': [139.6, 69.4, 7.2] };   // (the three, at their measure)
const NAMED = { '6.5 5': [32.4, null, null] };   // (the one, at its measure)
/* (the hub, 2026-12-11 03:50Z) and its wings' line off the eye's ray, the median over its last 2 s to the touch (the land
   state in it): square across the ray a gull's wings lie along it, drawn edge on, small (a mitten or a Y); toward or away
   from the eye at a slant its M spreads. No more than 15 deg below main's, or 30 deg or more. Main 8bbc408d below, deg */
/* (the hub, 2026-12-11 04:18Z-05:49Z) and before its flare: the landing's stop itself faces the wind, as a gull's does (its way
   over the ground braked evenly to 0 over 2.0-2.6 s, its way through the air turns to the wind, square across the view: its
   wings 36 -> 0 deg off the eye's ray, whatever its gate), so the readable bar is on the 2 s before the flare: the wings'
   line 30 deg or more off the eye's ray, the median, on every run; main 4acfc55a 15 of 16 (+6.5 seed 7 the least, 30.7),
   +6.5 seed 5 named at its measure, 24.1 (after #657's turn into the wind it arrives at its gate flying away from the eye
   and turns about through square to the ray; every slant tried cost another bar as much as it bought: the branch
   claude/birds-side-wind-slant) */
const BEFORE_FLARE = 30, BEFORE_NAMED = { '6.5 5': 24.1 };
const MAIN_WING = { '6.5 1': 14.7, '6.5 2': 14.2, '6.5 3': 13.8, '6.5 4': 11.4, '6.5 5': 10.4, '6.5 6': 23.4, '6.5 7': 13.7, '6.5 8': 14.8,
  '-6.5 1': 49.5, '-6.5 2': 24.1, '-6.5 3': 51.6, '-6.5 4': 27.5, '-6.5 5': 22.0, '-6.5 6': 7.3, '-6.5 7': 53.5, '-6.5 8': 9.1 };
function uprightPx(D) { let best = 0, bx = 0; const n = D.length / 2; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const dx = D[2 * j] - D[2 * i], dy = D[2 * j + 1] - D[2 * i + 1], l = Math.hypot(dx, dy); if (l > best) { best = l; bx = Math.abs(dx); } } return bx <= best * 0.5 ? best : 0; }
const wingArea = (D, T) => { let a = 0; for (let t = 0; t < T.length; t += 3) { const i = T[t], j = T[t + 1], k = T[t + 2]; a += Math.abs((D[2 * j] - D[2 * i]) * (D[2 * k + 1] - D[2 * i + 1]) - (D[2 * k] - D[2 * i]) * (D[2 * j + 1] - D[2 * i + 1])) / 2; } return a; };
test('a side-wind landing at a still perch: never carried off and planned again, no give-up, in by 17.8 s at the median, kept 14 m off the eye, into the wind, its wings open in the flare, and run by run no more upright or out of view than main', () => {
  const D = [], bad = []; let carried = 0, regated = 0, gaveUp = 0, unseen = 0, n = 0, nearest = 1e9, headMin = 1, flareMin = 1e9, beforeMin = 90;
  sideWind((sim, b, WV, w, seed) => {
    const key = `${w} ${seed}`; let flareT = null, hadP = !!b.P, seen = false, gone = false, reT = null, go = 0, after = false, out = 0, reUp = 0, L = null; const h = [], glide = [], hw = []; let pp = b.p.slice();
    while (sim.t < 90) {
      pp = b.p.slice(); sim.frame(1 / 60); const P = b.P, B = sim.B, s = b.s, on = s && s.seenF === B.DF(), act = ['appr', 'round', 'land'].includes(b.st);
      if (after) { after = false; if (b.st === 'appr') { regated++; bad.push(`planned again after a carry-off: ${key}`); } }   // (the once rule: round, never in again from where it was carried)
      if (P && P.go > go) { go = P.go; carried++; after = true; bad.push(`carried off: ${key} at ${sim.t.toFixed(1)} s`); }
      if (hadP && !P && b.st !== 'perch' && sim.t > 1) { gaveUp++; bad.push(`gave up: ${key} at ${sim.t.toFixed(1)} s`); }
      hadP = !!P;
      const rng = Math.hypot(b.p[0] - sim.C.pos[0], b.p[1] - sim.C.pos[1], b.p[2] - sim.C.pos[2]);
      if (act && on) nearest = Math.min(nearest, rng);
      if (on) { if (gone) { reT = sim.t; gone = false; } seen = true; } else if (seen && act) { out += 1 / 60; gone = true; }
      if (reT !== null && on && sim.t - reT <= 1) reUp = Math.max(reUp, uprightPx(s.D46));
      const ax = b.v[0] - WV[0], az = b.v[2] - WV[1], head = -(ax * sim.C.r[0] + az * sim.C.r[2]) * Math.sign(w) / (Math.hypot(ax, az) || 1);
      if (on) h.push([sim.t, uprightPx(s.D46), head]);
      { const rx = b.p[0] - sim.C.pos[0], ry = b.p[1] - sim.C.pos[1], rz = b.p[2] - sim.C.pos[2]; hw.push([sim.t, 90 - Math.acos(Math.min(1, Math.abs(ax * rx + az * rz) / ((Math.hypot(ax, az) * Math.hypot(rx, ry, rz)) || 1))) * 180 / Math.PI]); }   // (its wings' line off the eye's ray: square to its heading through the air)
      if (on && (b.st === 'fly' || b.st === 'appr') && !s.flapW) { glide.push([sim.t, wingArea(s.D46, B.LB.flexKind(b.kind).tri) * (s.HB[2] || 1) ** 2]); while (glide.length && sim.t - glide[0][0] > 2) glide.shift(); }
      if (b.st === 'land' && flareT === null) flareT = sim.t;
      if (b.st === 'land' && on) { const A = wingArea(s.D46, B.LB.flexKind(b.kind).tri) * (s.HB[2] || 1) ** 2; if (!L && glide.length >= 3) { const v = glide.map((q) => q[1]).sort((p, q) => p - q); L = { t0: sim.t, ref: v[v.length >> 1], min: 1e9 }; } if (L && sim.t - L.t0 <= 0.3) L.min = Math.min(L.min, A / L.ref); }
      if (b.st === 'perch') {
        n++; D.push(sim.t); unseen += out; const last = h.filter((q) => q[0] > sim.t - 2), up = Math.max(0, ...last.map((q) => q[1])), hd = Math.min(...last.map((q) => q[2])), g = Math.hypot(b.p[0] - pp[0], b.p[2] - pp[2]) * 60;
        headMin = Math.min(headMin, hd); if (L) flareMin = Math.min(flareMin, L.min);
        const wl = hw.filter((q) => q[0] > sim.t - 2).map((q) => q[1]).sort((p, q) => p - q), wing = wl[wl.length >> 1], mw = MAIN_WING[key];
        const bl = hw.filter((q) => flareT !== null && q[0] < flareT && q[0] > flareT - 2).map((q) => q[1]).sort((p, q) => p - q), before = bl[bl.length >> 1], bn = BEFORE_NAMED[key] !== undefined ? BEFORE_NAMED[key] - 0.5 : BEFORE_FLARE;
        beforeMin = Math.min(beforeMin, before);
        if (!(before >= bn)) bad.push(`${key}: its wings ${before.toFixed(1)} deg off the eye's ray over the 2 s before its flare (bar ${BEFORE_NAMED[key] !== undefined ? 'its measure, ' + BEFORE_NAMED[key] : BEFORE_FLARE})`);
        if (mw !== undefined && wing < Math.min(mw - 15, 30)) bad.push(`${key}: its wings ${wing.toFixed(1)} deg off the eye's ray in its last 2 s (main ${mw}): edge on`);
        if (hd < 0.5) bad.push(`its headwind under half its air speed in its last 2 s: ${key} (${hd.toFixed(2)})`);
        if (g >= 1.5) bad.push(`${g.toFixed(2)} m/s over the ground at the touch: ${key}`);
        const m = MAIN[key] || [0, 0, 0], nm = NAMED[key] || [], cap = (k, x) => (nm[k] !== undefined && nm[k] !== null ? nm[k] : m[k]) + x;
        if (up > cap(0, 0.5)) bad.push(`${key}: its last 2 s upright ${up.toFixed(1)} px (main ${m[0]})`);
        if (reUp > cap(1, 0.5)) bad.push(`${key}: back in view upright ${reUp.toFixed(1)} px (main ${m[1]})`);
        if (out > cap(2, 0.3)) bad.push(`${key}: out of view ${out.toFixed(1)} s (main ${m[2]})`);
        break;
      }
    }
  });
  D.sort((a, c) => a - c); const med = D[D.length >> 1];
  console.log(`# side-wind landings at still perches: ${n} down (median ${med.toFixed(1)} s), carried off ${carried}, planned again after it ${regated}, gave up ${gaveUp}, out of view after first seen ${unseen.toFixed(1)} s, nearest to the eye ${nearest.toFixed(1)} m, headwind share at least ${headMin.toFixed(2)}, the flare's open wings at least ${(100 * flareMin).toFixed(0)} %, the wings before the flare at least ${beforeMin.toFixed(1)} deg off the eye's ray${bad.length ? ': ' + bad.join('; ') : ''}`);
  assert.ok(n >= 16, `only ${n} landings`);
  assert.equal(regated, 0, `${regated} planned again after a carry-off (the once rule)`);
  assert.equal(carried, 0, `${carried} carried off their last leg`);
  assert.equal(gaveUp, 0, `${gaveUp} gave up`);
  assert.ok(med <= 17.8, `the median landing at ${med.toFixed(1)} s (main 14.9 s; the hub's 17.8)`);
  assert.ok(unseen <= 50.2, `${unseen.toFixed(1)} s out of view after first seen (main 50.2 s)`);
  assert.ok(nearest >= AVOID_M, `a bird on its way in ${nearest.toFixed(1)} m from the eye (AVOID ${AVOID_M} m)`);
  assert.ok(flareMin >= 0.40, `a flare at ${(100 * flareMin).toFixed(0)} % of its gliding area`);
  assert.equal(bad.length, 0, bad.join('; '));
});
