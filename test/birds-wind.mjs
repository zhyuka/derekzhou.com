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
import { SCENES, SIDE_SIZES } from './birds-scenes.mjs';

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
/* the sweep on each of SIDE_SIZES (the hub, 2026-12-11 12:14Z); a run's key is its wind and seed on 960x600, as the tables
   below were measured, and its window, wind and seed on the others */
const sideKey = (size, w, seed) => size === '960x600' ? `${w} ${seed}` : `${size} ${w} ${seed}`;
/* (the hub, 2026-12-26 21:33Z: ledges on every word, the place picked by block, word and letter) the sweep's gull sent to a
   fixed ledge, so its run measures the planner on the same ledge as the base's run of that key (the tables below: PR 1's
   head b8b9ccb, the base of this branch, sent the same way). Left to the pick, the runs' ledges were the base's credit
   glyphs (its 'link' ledges then) and are now the sentence's, the credit's, the name's and the links', so no run's measure
   compared with the base's run of its key. The ledges: the middle ledge of each of the name's letters that held ledges on
   the base (the D, the second e, the k, the Z, the h and the o, by the drawing's extents: test/birds-motion.mjs LETTERS)
   and the links' row's first, middle and last; the run's own the (seed - 1, three on for a wind to the left)th of them,
   the next if the pick never offers it */
const SIDE_LT = [[0, 230], [420, 500], [500, 700], [700, 950], [950, 1050], [1050, 1180]];
function sideLedges(B) {
  const L = B.ledges(), nm = B.nameMap(), T = []; let yl = -1e9;
  for (const [a, z] of SIDE_LT) { const I = []; L.forEach((q, i) => { const u = (q.x - nm[0]) / nm[2]; if (q.kind === 'name' && u >= a && u < z) I.push(i); }); I.sort((i, j) => L[i].x - L[j].x); if (I.length) T.push(I[(I.length - 1) >> 1]); }
  for (const q of L) if (q.kind === 'link') yl = Math.max(yl, q.y);
  const row = []; L.forEach((q, i) => { if (q.kind === 'link' && q.y > yl - 3) row.push(i); }); row.sort((i, j) => L[i].x - L[j].x);
  if (row.length) T.push(row[0], row[(row.length - 1) >> 1], row[row.length - 1]);
  return T;
}
function sideLand(sim, b, delay, k) {
  const B = sim.B, T = sideLedges(B);
  for (let j = 0; j < T.length; j++) {
    const li = T[(k + j) % T.length], kind = B.ledges()[li].kind; let a = (li * 2654435761 + k) >>> 0; const r = () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let n = 0; n < 4000; n++) { const P = B.pickLedge(b, r, kind); if (P && P.li === li) { B.startApproach(b, P, delay || 0); return true; } }
  }
  return false;
}
function sideWind(each, winds = [6.5, -6.5, 3, -3], seeds = 8, sizes = SIDE_SIZES) {
  for (const size of sizes) for (const w of winds) for (let seed = 1; seed <= seeds; seed++) {
    const sc = SCENES.perch(seed, size); const WV = [0, 0]; sc.opt.speed = 0; sc.opt.yaw = 0; sc.opt.wind = WV; sc.opt.dt = 1 / 60; sc.opt.frames = true; sc.opt.draw = { data: null };
    const sim = makeSim(sc.opt); WV[0] = w * sim.C.r[0]; WV[1] = w * sim.C.r[2];
    sim.land = (b, delay) => sideLand(sim, b, delay, seed - 1 + (w < 0 ? 3 : 0));
    const [b] = sc.setup(sim);
    each(sim, b, WV, w, seed, size);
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
/* (the hub, 2026-12-11 12:14Z) at their measure on main d7f353eb: the tablet's name (w +6.5 seed 24), against the wind fewer than
   90 %: the near shortcut into its last leg 21.4 m out, 14 m/s across its line, out past the eye's side and back from its
   perch's upwind side (BACKLOG: the shortcut's cross-drift bound) */
/* (the hub, 2026-12-12 05:18Z) against the wind is the heading through the air, as the side-wind sweep below counts it (row 28):
   its headwind at least half its level air speed, at the landing curve's start. The way over the ground was counted before,
   and on a phone it read a gull facing into the wind as coming in with it: the window +-9-10 m at the perch, the last leg runs
   within about 17 deg of depth, and a gull gated on the perch's downwind side heading upwind is carried past the perch by its
   own banked turn and slides back over the ground into its curve, facing into the wind throughout (360x640 +6.5 seed 14: gated
   5.7 m downwind at 7 m/s upwind, 6 m past, back 2.5 m/s; its headwind share 0.58 at the curve's start). So counted, the
   narrow phone's 53 of 60 (its links named at 45) are 55 of 60 (links 48 of 53), and it comes out of the names. Holding its
   ground way upwind instead kept 8 of 192 phone landings from ever coming down (a gull upwind of its perch hung there) */
/* (the hub, 2026-12-26 21:33Z: ledges on every word) on the sweep's fixed ledges (sideLand), against the base (b8b9ccb) sent
   to the same: 168 of the 233 landings fly a ledge the base offers that bird, each coming in as the base's does (its
   heading's headwind share to 0.02). Under 90 %, at their measure: 2560x1440's links 26 of 31, its five with the wind the
   base's own on the same two links (-6.5 seeds 3, 20, 22, 23 and 31: the window's corner, the last leg's turn into the
   wind not done by the curve's start); 360x640's name 21 of 24, +6.5 seed 28 the base's own, -6.5 seed 26 on a ledge
   the base declined it and +6.5 seed 24 on the o's ledge 2.8 px from the base's (the reach measured again) */
const AGAINST_NAMED = { '360x640': { name: 21 }, '2560x1440': { link: 26 } };
test('in a side wind a landing comes in against it (at least 90 %, on links and on the name apart) and never turns round within 2 s of the touch', () => {
  const Z = {}, z0 = () => ({ n: 0, up: 0, turned: 0, bad: [], by: {} });
  sideWind((sim, b, WV, w, seed, size) => {
    const z = Z[size] = Z[size] || z0(); let { n, up, turned } = z; const bad = z.bad, by = z.by;
    let tT = -1, yaw0 = 0, rel = 0;
    for (let k = 0; k < 30 * 60; k++) {
      const st0 = b.st; sim.frame(1 / 60);
      if (b.st === 'land' && st0 !== 'land') { const ax = b.v[0] - WV[0], az = b.v[2] - WV[1]; rel = -(ax * sim.C.r[0] + az * sim.C.r[2]) * Math.sign(w) / (Math.hypot(ax, az) || 1); }   // (the landing curve's start: its headwind share, its heading through the air (row 28's))
      if (st0 === 'land' && b.st === 'perch' && tT < 0) { tT = sim.t; n++; yaw0 = b.P.yaw; const e = by[b.P.kind] = by[b.P.kind] || [0, 0]; e[0]++; if (rel >= 0.5) { up++; e[1]++; } else bad.push(`w ${w} seed ${seed} (${b.P.kind})`); }
      if (tT > 0 && b.st === 'perch' && sim.t - tT < 2 && b.P.hopTurn && b.P.yawTo !== yaw0) { turned++; bad.push(`turned: w ${w} seed ${seed}`); tT = -2; }
    }
    z.n = n; z.up = up; z.turned = turned;
  }, [6.5, -6.5], 32);   // (the round-7 review: on 8 seeds a wind the test passed with the fix reverted, 13 of 14; the 3 m/s winds never land, the camera still)
  for (const [size, z] of Object.entries(Z)) {
    const { n, up, turned, bad, by } = z, nm = AGAINST_NAMED[size] || {};
    console.log(`# ${size}: ${n} landings in a side wind: ${up} against it (${(100 * up / n).toFixed(0)} %; ` + Object.entries(by).map(([k, e]) => `${k} ${e[1]} of ${e[0]}`).join(', ') + `), ${turned} turned round within 2 s (${bad.join('; ')})`);
    assert.ok(n >= 10, `${size}: only ${n} landings`);
    assert.ok(up >= (nm.all !== undefined ? nm.all : 0.9 * n), `${size}: only ${up} of ${n} landings came in against the wind`);
    for (const [k, e] of Object.entries(by)) assert.ok(e[1] >= (nm[k] !== undefined ? nm[k] : 0.9 * e[0]), `${size}: on ${k} ledges only ${e[1]} of ${e[0]} came in against the wind`);
    assert.equal(turned, 0, `${size}: ${turned} birds turned round within 2 s of the touch`);
  }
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
/* (the hub, 2026-12-11 12:14Z) at their measure on main d7f353eb: the wide window's carry-off (-6.5 seed 7 at 10.3 s), the
   headwind under half the air speed in the last 2 s (the narrow phone's +6.5 seed 1, the wide window's -6.5 seeds 1, 3),
   and the narrow phone's least flare */
/* (the hub, 2026-12-12 05:34Z, row 53) the narrow phone's flare at 44 % on main edf340a2 (least of 16), over the 40 % bar: out of
   the names. Its +6.5 seed 1 headwind stays named: the narrow window's last leg in depth, 1.5 m upwind of the perch's line,
   10-11 m/s toward the eye over the ground, crabbed about 27 deg into the 6.5 m/s wind (0.47) */
/* (the hub, 2026-12-26 21:33Z: ledges on every word) every table below measured again on the sweep's fixed ledges (sideLand,
   above), on this branch. Main's tables (8bbc408d, d7f353eb, f2777232) were measured on the base's own draws, most of
   them the credit's glyphs (its 'link' ledges then), so no run compared with its key's any more. The base (b8b9ccb) sent
   to the same ledges: 45 of the 64 runs fly a ledge it also offers that bird, and measure as its runs do (to 0.1 px and
   0.1 s, its carry-off and its headwind to 0.02) but for the last 2 s upright line, each bird's own pitch now (264:
   -24.7 to +21 px a run; 1306 px over the 45, the base's 1357); 19 fly a ledge it never offered that bird (new with the
   upright bird's reach, or its own declined by edgeAway), measured alone. Then the links' stand line rose (260 UP_BELOW:
   0.4 px at 960x600 and 820x1180, 0.7 at 2560x1440) and 29 runs moved, by 0.1 px, 0.1 deg or 0.01 m but one: 2560x1440
   -6.5 seed 2, its last 2 s upright 22.9 -> 0 px and its headwind 0.47 -> 0.53. Each run at its measure, so any growth fails.
   Past the older bars, named: 960x600 +6.5 seed 5 lands with the wind behind it (headwind -0.25 over its last 2 s): sent
   to the h (its ledge 3.9 px from the base's), gated 21 m beyond it at 13 m/s across its line, it swings round in front of its perch, kept off
   the eye by 262 NEARER (15.7 m, out of view; without it 8.4 m in view, a 137 px stroke, back in view 159 px upright);
   360x640 -6.5 seed 7 (0.45), its ledges all declined, on the sentence's from 47 m out, out of view 29.9 s; 2560x1440 -6.5
   seed 3 (0.49) and seed 4's carry-off, the base's the same on the same link; the narrow phone's time out of
   view, 85.2 s over its 16 (its 50.2 bar main's): 29.9 s of it -6.5 seed 7's, 15.5 -6.5 seed 8's and 10.8 +6.5 seed 1's,
   on ledges the base declined those birds, 28.8 the base's own on the same ledges (+6.5 seeds 3 and 5) */
const CARRIED_NAMED = { '2560x1440 -6.5 4': 1 }, HEAD_NAMED = { '6.5 5': -0.25, '360x640 -6.5 7': 0.45, '2560x1440 -6.5 3': 0.49 }, FLARE_NAMED = {}, UNSEEN_NAMED = { '360x640': 85.2 };
/* (the hub, 2026-12-11 17:57Z) the upright line measured as a visitor sees it: only the drawing in the window, each line
   clipped to it (uprightPx's W, H). A gull is drawn a little past the edge, and two re-entries the sweep named never had
   a pixel in the window (960x600 -6.5 seed 8, 69.4 px: x -85..-23). So clipped, at their measure on main f2777232: -6.5
   seed 8's last 2 s 85.5 -> 56.3 px and re-entry 69.4 -> 0; +6.5 seed 5's re-entry 61.4 -> 5.7; 360x640 +6.5 seed 5's
   55.0 -> 32.1, +6.5 seed 3's 18.0 -> 16.9, -6.5 seed 7's 11.3 -> 10.3; and three from 0, a gull cut by the window's edge
   whose visible part stands as a short vertical piece: -6.5 seed 7's 5.8, 360x640 -6.5 seeds 2 and 6's 12.9 and 8.1 */
const AVOID_M = 14;   // (210 AVOID: no bird lets the eye pass nearer)
const MAIN = {   // [last 2 s upright px, re-entry upright px, out of view s], this branch's, on the fixed ledges
  '6.5 1': [41.6, 0, 10.3], '6.5 3': [44.1, 8, 16.7], '6.5 4': [37.1, 0, 0], '6.5 5': [0, 0, 12.2],
  '6.5 8': [39.1, 0, 0], '-6.5 1': [39.9, 0, 0], '-6.5 2': [37.9, 0, 0], '-6.5 3': [43.6, 0, 0],
  '-6.5 7': [37.7, 0, 0], '-6.5 8': [55.9, 0, 7.6], '820x1180 6.5 1': [36.4, 30.6, 13.7],
  '820x1180 6.5 3': [37.4, 21.6, 9.5], '820x1180 6.5 4': [29.2, 0, 0], '820x1180 6.5 5': [0, 28.4, 11.9],
  '820x1180 6.5 6': [40.5, 0, 0], '820x1180 6.5 7': [55.6, 0, 0], '820x1180 6.5 8': [51.2, 0, 0],
  '820x1180 -6.5 1': [34.1, 0, 0], '820x1180 -6.5 2': [36.4, 40.8, 0.5], '820x1180 -6.5 3': [62.7, 0, 0],
  '820x1180 -6.5 4': [53.8, 0, 0], '820x1180 -6.5 6': [45.8, 0, 0.7], '820x1180 -6.5 7': [33.2, 0, 0],
  '820x1180 -6.5 8': [48.7, 19.9, 10.5], '360x640 6.5 1': [41.7, 0, 10.8], '360x640 6.5 3': [37.4, 13.7, 10.2],
  '360x640 6.5 4': [35, 0, 0], '360x640 6.5 5': [31.9, 8.7, 18.6], '360x640 6.5 6': [33.4, 0, 0],
  '360x640 6.5 7': [42.6, 0, 0], '360x640 6.5 8': [36.9, 0, 0], '360x640 -6.5 1': [33, 0, 0],
  '360x640 -6.5 2': [41.2, 0, 0], '360x640 -6.5 3': [43.4, 0, 0], '360x640 -6.5 4': [41.7, 0, 0],
  '360x640 -6.5 6': [35.4, 0, 0], '360x640 -6.5 7': [0, 0, 29.9], '360x640 -6.5 8': [53.5, 10.1, 15.5],
  '2560x1440 6.5 1': [52.5, 0, 0], '2560x1440 6.5 2': [36.5, 0, 0], '2560x1440 6.5 3': [48.9, 0, 0],
  '2560x1440 6.5 4': [37.8, 0, 0], '2560x1440 6.5 5': [34.8, 0, 0], '2560x1440 6.5 6': [40.5, 0, 0],
  '2560x1440 -6.5 1': [35, 0, 0], '2560x1440 -6.5 2': [0, 54.7, 5], '2560x1440 -6.5 4': [20.8, 38.6, 19.6],
  '2560x1440 -6.5 6': [0, 7.5, 5.5], '2560x1440 -6.5 7': [40.4, 0, 0], '2560x1440 -6.5 8': [52.8, 0, 0] };
/* (the owner, 2026-12-25: "they should face in random directions") a landing now touches facing any way, the wind no part
   of it (262 touchYaw), so each run's draws fall otherwise and its flare turns into another facing: in a side wind, where
   it comes in square across the view with its wings near the eye's ray, the flare's pitch-up stands them up as a short
   slash on some runs and not on others. Not more of it: over the sweep's 64 runs 32 draw less than main's and 23 more, the
   most upright line of each summed 1527.7 px against main's 1524.1; on seeds 9-16, which no test names, the held-upright
   time (test/birds.mjs) is 10.70 s against main's 9.65, 13 runs over its 0.2 s on both. The 23 named at their measure */
/* (the hub's next review of #727, 2026-12-26: pitch 71, "re-aim the numbers: pitch") the landing's attitude eases over the
   flare into the perched one (230), now 6 deg more upright: over the same 64 runs 22 draw more than main's and 34 less, the
   most upright line of each summed 1410.1 px (1527.7 at 65, main's 1524.1); nine passed their names by 0.6-3.1 px (+6.5
   seed 8 52.6 -> 55.4, -6.5 seed 2 27.1 -> 30.2), three now draw none (-6.5 seed 7, 820x1180 -6.5 seed 8, 2560x1440 -6.5
   seed 7), and +6.5 seed 5 has drawn none since the owner's change. The 22 over main's named at their measure at 71 (the
   hub's 05:16Z review: the wings fold over the flare's last 0.3 s, so the bird stands up into its fold sooner: summed
   1408.8 px, 820x1180 -6.5 seed 7 54.3 -> 54.9, the rest within their names) */
const NAMED = {};   // (each run's measure is MAIN's now)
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
const BEFORE_FLARE = 30, BEFORE_NAMED = {
  '-6.5 2': 20.9, '820x1180 6.5 1': 14.1, '820x1180 6.5 6': 24.2, '820x1180 6.5 7': 22.6, '820x1180 6.5 8': 23.9,
  '820x1180 -6.5 2': 28.4, '360x640 -6.5 8': 24.1, '2560x1440 6.5 5': 5.6, '2560x1440 6.5 6': 13.7,
  '2560x1440 6.5 7': 16, '2560x1440 6.5 8': 14.4, '2560x1440 -6.5 4': 12.2 };
const MAIN_WING = {
  '6.5 1': 25.7, '6.5 2': 26.6, '6.5 3': 24.9, '6.5 4': 26.6, '6.5 5': 19.6, '6.5 6': 33.9, '6.5 7': 14.2,
  '6.5 8': 12.2, '-6.5 1': 21.7, '-6.5 2': 22, '-6.5 3': 56.5, '-6.5 4': 50.2, '-6.5 5': 54.9, '-6.5 6': 25.5,
  '-6.5 7': 32.2, '-6.5 8': 12.5, '820x1180 6.5 1': 15.3, '820x1180 6.5 2': 22.8, '820x1180 6.5 3': 27.9,
  '820x1180 6.5 4': 23.8, '820x1180 6.5 5': 38.7, '820x1180 6.5 6': 8.2, '820x1180 6.5 7': 7.4, '820x1180 6.5 8': 6.7,
  '820x1180 -6.5 1': 19.1, '820x1180 -6.5 2': 6.5, '820x1180 -6.5 3': 47.5, '820x1180 -6.5 4': 35.2,
  '820x1180 -6.5 5': 41.6, '820x1180 -6.5 6': 12.9, '820x1180 -6.5 7': 22.1, '820x1180 -6.5 8': 10.2,
  '360x640 6.5 1': 22.8, '360x640 6.5 2': 25.9, '360x640 6.5 3': 31.4, '360x640 6.5 4': 32.8, '360x640 6.5 5': 10.6,
  '360x640 6.5 6': 13.2, '360x640 6.5 7': 11.4, '360x640 6.5 8': 13.5, '360x640 -6.5 1': 21.8, '360x640 -6.5 2': 41.4,
  '360x640 -6.5 3': 33.6, '360x640 -6.5 4': 35, '360x640 -6.5 5': 31.9, '360x640 -6.5 6': 16.9, '360x640 -6.5 7': 42.1,
  '360x640 -6.5 8': 10.2, '2560x1440 6.5 1': 2.9, '2560x1440 6.5 2': 9.3, '2560x1440 6.5 3': 1.6,
  '2560x1440 6.5 4': 10.4, '2560x1440 6.5 5': 20.8, '2560x1440 6.5 6': 27.9, '2560x1440 6.5 7': 28.4,
  '2560x1440 6.5 8': 26.9, '2560x1440 -6.5 1': 17.1, '2560x1440 -6.5 2': 41.1, '2560x1440 -6.5 3': 67.6,
  '2560x1440 -6.5 4': 37.2, '2560x1440 -6.5 5': 62.5, '2560x1440 -6.5 6': 37.4, '2560x1440 -6.5 7': 30.7,
  '2560x1440 -6.5 8': 1.5 };
/* (the hub, 2026-12-11 14:45Z: 262's gate over the ground) 2560x1440 +6.5 seed 3's wings before its flare 10 -> 1.6 deg and
   -6.5 seed 3's 30+ -> 26.4, -6.5 seed 7's last 2 s 38.8 -> 41.8 px, at their new measure (BACKLOG row (3) takes them back) */
/* (the hub, 2026-12-11 12:14Z) the sweep on the tablet, the narrow phone and the wide window: each run at its measure on
   main d7f353eb, so any growth fails (BACKLOG: the side-wind edge-on and upright on tablets and wide windows; the
   carry-offs at 1920x1080 and 2560x1440) */
/* (the hub, 2026-12-11 18:53Z) the stroke: the fault as drawn, a gull drawn as a thin upright line. Of the drawing's points in
   the window (a part past its edge is never seen), the long axis (their principal axis) 16 px or more, within 45 deg of
   upright, and the drawing across it under 0.2 of that: the stroke's length, else 0. The bar on the side-wind sweep, run by
   run: before the flare (its last 2 s) and in the 1 s after a re-entry, no stroke but those named at their measure (STROKE).
   The 30 deg wings-off-the-ray bar was its proxy and stays as the report; it passed strokes of 60 px and more (2560x1440
   -6.5 seed 8, its wings 39 deg off the ray: 110 px, its flat pair banked 25-36 deg in its approach turn) */
function strokePx(D, W, H) {
  const X = [], Y = []; for (let j = 0; j < D.length / 2; j++) { const x = D[2 * j], y = D[2 * j + 1]; if (x >= 0 && x <= W && y >= 0 && y <= H) { X.push(x); Y.push(y); } }
  const n = X.length; if (n < 3) return 0; let mx = 0, my = 0; for (let j = 0; j < n; j++) { mx += X[j]; my += Y[j]; } mx /= n; my /= n;
  let sxx = 0, syy = 0, sxy = 0; for (let j = 0; j < n; j++) { const x = X[j] - mx, y = Y[j] - my; sxx += x * x; syy += y * y; sxy += x * y; }
  const a = 0.5 * Math.atan2(2 * sxy, sxx - syy), ca = Math.cos(a), sa = Math.sin(a); let l0 = Infinity, l1 = -Infinity, h0 = Infinity, h1 = -Infinity;
  for (let j = 0; j < n; j++) { const x = X[j] - mx, y = Y[j] - my, u = x * ca + y * sa, v = -x * sa + y * ca; l0 = Math.min(l0, u); l1 = Math.max(l1, u); h0 = Math.min(h0, v); h1 = Math.max(h1, v); }
  const L = l1 - l0; return L >= 16 && Math.abs(sa) >= Math.SQRT1_2 && (h1 - h0) < 0.2 * L ? L : 0;
}
/* at their measure with 230's bank drawn shallower near the ray (on main f2777232, before it: 960x600 +6.5 seed 5 26.6 px before
   its flare, seed 7 31.9; 820x1180 +6.5 seed 3 56.9, seed 5 38.2 and 32.5 back in view; 360x640 +6.5 seed 1 24.3 back in
   view; 2560x1440 +6.5 seed 3 42.2, -6.5 seeds 2, 4 and 6 86.2, 73.6 and 89.0). With the flat pair's line drawn leaning no more
   than 30 deg in the approach (230's leanBank, the hub's (p2a); on main 0dcd22ca, before it: 960x600 -6.5 seed 6 57.5 and
   seed 8 30.0; 820x1180 +6.5 seed 8 59.7, -6.5 seeds 2, 5, 6 and 8 58.5, 50.5, 56.5 and 73.5; 360x640 +6.5 seed
   1 31.8, seed 5 31.0 back in view; 2560x1440 -6.5 seed 8 110.2, +6.5 seeds 1, 2 and 5 54.4, 76.6 and 80.2, now 43.1, 41.6 and
   59.8; 960x600 +6.5 seed 7 31.0, now 28.1; 960x600 -6.5 seed 8 back in view 18.2, now 21.3: its re-entering steep stroke drawn flatter and a later frame's piece
   3 px longer). The rest at their measure: the line leaning past 30 deg drawn level too (the view's tilt, not the bank's), and
   the wings near the ray past RAY_BANK's reach. The flare itself (its land phase) is not barred, its strokes named at their
   measure (the hub, 2026-12-11 21:55Z, (p2b) (a)): its pair drawn level, the pitch-up and the turn into the perched attitude acting
   only in its last ~0.6 s (each drawn as 0, the strokes move a few px either way). 390x844 -6.5 seed 1, 54.5 px 1.2-0.3 s before
   the touch: the view's tilt of a level pair near the window's corner, as a real gull there would show. 820x1180 -6.5 seed 3,
   67.5; 960x600 -6.5 seed 8, 43.3; 1440x900 +6.5 seed 1, 50.1: the braking beat's start, 0.5-0.2 s before the touch */
const STROKE = {   // [before the flare, after a re-entry] px
  '6.5 1': [0, 19.5], '6.5 7': [27.3, 0], '-6.5 8': [0, 19.7], '820x1180 6.5 6': [38.1, 0],
  '820x1180 6.5 7': [34.1, 0], '820x1180 6.5 8': [37.2, 0], '820x1180 -6.5 2': [60.2, 0], '820x1180 -6.5 4': [22.6, 0],
  '820x1180 -6.5 6': [24.2, 0], '2560x1440 6.5 1': [82.2, 0], '2560x1440 6.5 3': [80.9, 0],
  '2560x1440 6.5 6': [34.8, 0], '2560x1440 6.5 8': [27.1, 0], '2560x1440 -6.5 4': [0, 21.7],
  '2560x1440 -6.5 8': [87.6, 0] };
/* (the owner, 2026-12-25: perched "upright-ish") the flare's last 0.15 s folds it into its upright stance and it touches down
   standing: a bird standing, not a slash, so its upright line is measured to the fold-in's start (and a frame), never
   through it (counted, the standing bird alone drew one on 21 of the 64 runs, 19.3-44.9 px; main's flat seat none) */
const FOLD_IN = 0.15 + 1 / 60;
function uprightPx(D, W = Infinity, H = Infinity) {   // (the hub, 2026-12-11 17:57Z: only what lies in the window, each line clipped to it: a part drawn past the edge is never seen)
  let best = 0, bx = 0; const n = D.length / 2;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const x0 = D[2 * i], y0 = D[2 * i + 1], dx = D[2 * j] - x0, dy = D[2 * j + 1] - y0; let t0 = 0, t1 = 1;
    for (const [p, q] of [[-dx, x0], [dx, W - x0], [-dy, y0], [dy, H - y0]]) { if (p === 0) { if (q < 0) { t0 = 1; t1 = 0; } continue; } const r = q / p; if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r); }
    if (t1 <= t0) continue; const l = (t1 - t0) * Math.hypot(dx, dy); if (l > best) { best = l; bx = (t1 - t0) * Math.abs(dx); }
  }
  return bx <= best * 0.5 ? best : 0;
}
const wingArea = (D, T) => { let a = 0; for (let t = 0; t < T.length; t += 3) { const i = T[t], j = T[t + 1], k = T[t + 2]; a += Math.abs((D[2 * j] - D[2 * i]) * (D[2 * k + 1] - D[2 * i + 1]) - (D[2 * k] - D[2 * i]) * (D[2 * j + 1] - D[2 * i + 1])) / 2; } return a; };
test('a side-wind landing at a still perch: never carried off and planned again, no give-up, in by 17.8 s at the median, kept 14 m off the eye, into the wind, its wings open in the flare, and run by run no more upright or out of view than main', () => {
  const A = {}, az = (size) => A[size] = A[size] || { D: [], bad: [], carried: 0, regated: 0, gaveUp: 0, unseen: 0, n: 0, nearest: 1e9, headMin: 1, flareMin: 1e9, beforeMin: 90, strokes: [] };
  sideWind((sim, b, WV, w, seed, size) => {
    const a = az(size), bad = a.bad, key = sideKey(size, w, seed); let flareT = null, strokes = [], hadP = !!b.P, seen = false, gone = false, reT = null, go = 0, after = false, out = 0, reUp = 0, L = null; const h = [], glide = [], hw = []; let pp = b.p.slice();
    while (sim.t < 90) {
      pp = b.p.slice(); sim.frame(1 / 60); const P = b.P, B = sim.B, s = b.s, on = s && s.seenF === B.DF(), act = ['appr', 'round', 'land'].includes(b.st);
      if (after) { after = false; if (b.st === 'appr') { a.regated++; bad.push(`planned again after a carry-off: ${key}`); } }   // (the once rule: round, never in again from where it was carried)
      if (P && P.go > go) { go = P.go; after = true; if (!CARRIED_NAMED[key]) { a.carried++; bad.push(`carried off: ${key} at ${sim.t.toFixed(1)} s`); } }
      if (hadP && !P && b.st !== 'perch' && sim.t > 1) { a.gaveUp++; bad.push(`gave up: ${key} at ${sim.t.toFixed(1)} s`); }
      hadP = !!P;
      const rng = Math.hypot(b.p[0] - sim.C.pos[0], b.p[1] - sim.C.pos[1], b.p[2] - sim.C.pos[2]);
      if (act && on) a.nearest = Math.min(a.nearest, rng);
      if (on) { if (gone) { reT = sim.t; gone = false; } seen = true; } else if (seen && act) { out += 1 / 60; gone = true; }
      if (reT !== null && on && sim.t - reT <= 1) reUp = Math.max(reUp, uprightPx(s.D46, sim.W, sim.H));
      const ax = b.v[0] - WV[0], az = b.v[2] - WV[1], head = -(ax * sim.C.r[0] + az * sim.C.r[2]) * Math.sign(w) / (Math.hypot(ax, az) || 1);
      if (on) h.push([sim.t, uprightPx(s.D46, sim.W, sim.H), head]);
      if (on) strokes.push([sim.t, strokePx(s.D46, sim.W, sim.H), reT !== null && sim.t - reT <= 1]);
      { const rx = b.p[0] - sim.C.pos[0], ry = b.p[1] - sim.C.pos[1], rz = b.p[2] - sim.C.pos[2]; hw.push([sim.t, 90 - Math.acos(Math.min(1, Math.abs(ax * rx + az * rz) / ((Math.hypot(ax, az) * Math.hypot(rx, ry, rz)) || 1))) * 180 / Math.PI]); }   // (its wings' line off the eye's ray: square to its heading through the air)
      if (on && (b.st === 'fly' || b.st === 'appr') && !s.flapW) { glide.push([sim.t, wingArea(s.D46, B.LB.flexKind(b.kind).tri) * (s.HB[2] || 1) ** 2]); while (glide.length && sim.t - glide[0][0] > 2) glide.shift(); }
      if (b.st === 'land' && flareT === null) flareT = sim.t;
      if (b.st === 'land' && on) { const A = wingArea(s.D46, B.LB.flexKind(b.kind).tri) * (s.HB[2] || 1) ** 2; if (!L && glide.length >= 3) { const v = glide.map((q) => q[1]).sort((p, q) => p - q); L = { t0: sim.t, ref: v[v.length >> 1], min: 1e9 }; } if (L && sim.t - L.t0 <= 0.3) L.min = Math.min(L.min, A / L.ref); }
      if (b.st === 'perch') {
        a.n++; a.D.push(sim.t); a.unseen += out; const last = h.filter((q) => q[0] > sim.t - 2), up = Math.max(0, ...last.filter((q) => q[0] <= sim.t - FOLD_IN).map((q) => q[1])), hd = Math.min(...last.map((q) => q[2])), g = Math.hypot(b.p[0] - pp[0], b.p[2] - pp[2]) * 60;
        a.headMin = Math.min(a.headMin, hd); if (L) a.flareMin = Math.min(a.flareMin, L.min);
        const wl = hw.filter((q) => q[0] > sim.t - 2).map((q) => q[1]).sort((p, q) => p - q), wing = wl[wl.length >> 1], mw = MAIN_WING[key];
        const bl = hw.filter((q) => flareT !== null && q[0] < flareT && q[0] > flareT - 2).map((q) => q[1]).sort((p, q) => p - q), before = bl[bl.length >> 1], bn = BEFORE_NAMED[key] !== undefined ? BEFORE_NAMED[key] - 0.5 : BEFORE_FLARE;
        a.beforeMin = Math.min(a.beforeMin, before);
        const stB = Math.max(0, ...strokes.filter((q) => flareT !== null && q[0] < flareT && q[0] > flareT - 2).map((q) => q[1])), stR = Math.max(0, ...strokes.filter((q) => q[2]).map((q) => q[1])), sk = STROKE[key] || [0, 0];
        if (stB || stR) a.strokes.push(`${key} ${stB.toFixed(1)}/${stR.toFixed(1)}`);
        if (stB > sk[0] + 0.5) bad.push(`${key}: a stroke ${stB.toFixed(1)} px in the 2 s before its flare (${sk[0] ? 'its measure ' + sk[0] : 'none'})`);
        if (stR > sk[1] + 0.5) bad.push(`${key}: a stroke ${stR.toFixed(1)} px back in view (${sk[1] ? 'its measure ' + sk[1] : 'none'})`);
        if (!(before >= bn)) bad.push(`${key}: its wings ${before.toFixed(1)} deg off the eye's ray over the 2 s before its flare (bar ${BEFORE_NAMED[key] !== undefined ? 'its measure, ' + BEFORE_NAMED[key] : BEFORE_FLARE})`);
        if (mw !== undefined && wing < Math.min(mw - 15, 30)) bad.push(`${key}: its wings ${wing.toFixed(1)} deg off the eye's ray in its last 2 s (main ${mw}): edge on`);
        if (hd < (HEAD_NAMED[key] !== undefined ? HEAD_NAMED[key] - 0.01 : 0.5)) bad.push(`its headwind under half its air speed in its last 2 s: ${key} (${hd.toFixed(2)})`);
        if (g >= 1.5) bad.push(`${g.toFixed(2)} m/s over the ground at the touch: ${key}`);
        const m = MAIN[key] || [0, 0, 0], nm = NAMED[key] || [], cap = (k, x) => (nm[k] !== undefined && nm[k] !== null ? nm[k] : m[k]) + x;
        if (up > cap(0, 0.5)) bad.push(`${key}: its last 2 s upright ${up.toFixed(1)} px (main ${m[0]})`);
        if (reUp > cap(1, 0.5)) bad.push(`${key}: back in view upright ${reUp.toFixed(1)} px (main ${m[1]})`);
        if (out > cap(2, 0.3)) bad.push(`${key}: out of view ${out.toFixed(1)} s (main ${m[2]})`);
        break;
      }
    }
  });
  for (const [size, a] of Object.entries(A)) {
    const { D, bad, carried, regated, gaveUp, unseen, n, nearest, headMin, flareMin, beforeMin } = a, fl = FLARE_NAMED[size] !== undefined ? FLARE_NAMED[size] - 0.005 : 0.40;
    D.sort((p, q) => p - q); const med = D[D.length >> 1];
  console.log(`# ${size}: strokes, before the flare / back in view, px: ${a.strokes.join(', ') || 'none'}`);
  console.log(`# ${size}: side-wind landings at still perches: ${n} down (median ${med.toFixed(1)} s), carried off ${carried}, planned again after it ${regated}, gave up ${gaveUp}, out of view after first seen ${unseen.toFixed(1)} s, nearest to the eye ${nearest.toFixed(1)} m, headwind share at least ${headMin.toFixed(2)}, the flare's open wings at least ${(100 * flareMin).toFixed(0)} %, the wings before the flare at least ${beforeMin.toFixed(1)} deg off the eye's ray${bad.length ? ': ' + bad.join('; ') : ''}`);
    assert.ok(n >= 16, `${size}: only ${n} landings`);
    assert.equal(regated, 0, `${size}: ${regated} planned again after a carry-off (the once rule)`);
    assert.equal(carried, 0, `${size}: ${carried} carried off their last leg`);
    assert.equal(gaveUp, 0, `${size}: ${gaveUp} gave up`);
    assert.ok(med <= 17.8, `${size}: the median landing at ${med.toFixed(1)} s (main 14.9 s; the hub's 17.8)`);
    assert.ok(unseen <= (UNSEEN_NAMED[size] || 50.2) + 0.3, `${size}: ${unseen.toFixed(1)} s out of view after first seen (${UNSEEN_NAMED[size] ? 'its measure ' + UNSEEN_NAMED[size] : 'main 50.2'} s)`);
    assert.ok(nearest >= AVOID_M, `${size}: a bird on its way in ${nearest.toFixed(1)} m from the eye (AVOID ${AVOID_M} m)`);
    assert.ok(flareMin >= fl, `${size}: a flare at ${(100 * flareMin).toFixed(0)} % of its gliding area`);
    assert.equal(bad.length, 0, `${size}: ` + bad.join('; '));
  }
});
