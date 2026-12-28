import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSim } from '../tools/birds/sim.mjs';
import { SCENES, SIDE_SIZES } from './birds-scenes.mjs';

test('into a headwind a bird flies faster through the air, about 0.2 m/s a m/s (never held to its ground speed)', () => {
  const X = [], Y = [];
  for (let seed = 1; seed <= 8; seed++) {
    const sc = SCENES.natural(seed, '960x600'); sc.opt.dt = 1 / 60; sc.opt.draw = null; sc.opt.speed = 0; sc.opt.yaw = 0; sc.opt.wind = [6.5, 0]; sc.opt.sky = 'afterglow';
    const sim = makeSim(sc.opt); if (sc.setup) sc.setup(sim);
    for (let k = 0; k < 120 * 20; k++) {
      sim.step(); if (k % 20) continue;
      for (const F of sim.B.FLOCKS) {
        const b = F.lead; if (!b || b.st !== 'fly' || (b.K.perch && F.m.length < 2) || b.P) continue;
        const ax = b.v[0] - b.wx, az = b.v[2] - b.wz, va = Math.sqrt(ax * ax + az * az);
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

const sideKey = (size, w, seed) => size === '960x600' ? `${w} ${seed}` : `${size} ${w} ${seed}`;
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
      const s = b.s; if (b.st !== 'fly' || sim.t - sc < 1 || !s || s.seenF !== sim.B.DF()) continue;
      const y = Math.atan2(s.B[0], s.B[2]), e = [b.v0, b.v].map((v) => { const d = y - Math.atan2(v[0] - WV[0], v[2] - WV[1]); return Math.atan2(Math.sin(d), Math.cos(d)); });
      const d = e[0] * e[1] <= 0 ? 0 : Math.min(Math.abs(e[0]), Math.abs(e[1])) * 180 / Math.PI;
      n++; if (d > worst) { worst = d; at = `w ${w} seed ${seed} t ${sim.t.toFixed(2)}`; }
    }
  });
  console.log(`# ${n} drawn frames in a side wind: the body off its way through the air at most ${worst.toFixed(2)} deg (${at})`);
  assert.ok(n > 1000, 'too few frames');
  assert.ok(worst <= 1, `drawn ${worst.toFixed(2)} deg off its way through the air at ${at}`);
});

const AGAINST_NAMED = { '360x640': { name: 21 }, '2560x1440': { link: 26 } };
test('in a side wind a landing comes in against it (at least 90 %, on links and on the name apart) and never turns round within 2 s of the touch', () => {
  const Z = {}, z0 = () => ({ n: 0, up: 0, turned: 0, bad: [], by: {} });
  sideWind((sim, b, WV, w, seed, size) => {
    const z = Z[size] = Z[size] || z0(); let { n, up, turned } = z; const bad = z.bad, by = z.by;
    let tT = -1, yaw0 = 0, rel = 0;
    for (let k = 0; k < 30 * 60; k++) {
      const st0 = b.st; sim.frame(1 / 60);
      if (b.st === 'land' && st0 !== 'land') { const ax = b.v[0] - WV[0], az = b.v[2] - WV[1]; rel = -(ax * sim.C.r[0] + az * sim.C.r[2]) * Math.sign(w) / (Math.hypot(ax, az) || 1); }
      if (st0 === 'land' && b.st === 'perch' && tT < 0) { tT = sim.t; n++; yaw0 = b.P.yaw; const e = by[b.P.kind] = by[b.P.kind] || [0, 0]; e[0]++; if (rel >= 0.5) { up++; e[1]++; } else bad.push(`w ${w} seed ${seed} (${b.P.kind})`); }
      if (tT > 0 && b.st === 'perch' && sim.t - tT < 2 && b.P.hopTurn && b.P.yawTo !== yaw0) { turned++; bad.push(`turned: w ${w} seed ${seed}`); tT = -2; }
    }
    z.n = n; z.up = up; z.turned = turned;
  }, [6.5, -6.5], 32);
  for (const [size, z] of Object.entries(Z)) {
    const { n, up, turned, bad, by } = z, nm = AGAINST_NAMED[size] || {};
    console.log(`# ${size}: ${n} landings in a side wind: ${up} against it (${(100 * up / n).toFixed(0)} %; ` + Object.entries(by).map(([k, e]) => `${k} ${e[1]} of ${e[0]}`).join(', ') + `), ${turned} turned round within 2 s (${bad.join('; ')})`);
    assert.ok(n >= 10, `${size}: only ${n} landings`);
    assert.ok(up >= (nm.all !== undefined ? nm.all : 0.9 * n), `${size}: only ${up} of ${n} landings came in against the wind`);
    for (const [k, e] of Object.entries(by)) assert.ok(e[1] >= (nm[k] !== undefined ? nm[k] : 0.9 * e[0]), `${size}: on ${k} ledges only ${e[1]} of ${e[0]} came in against the wind`);
    assert.equal(turned, 0, `${size}: ${turned} birds turned round within 2 s of the touch`);
  }
});

const CARRIED_NAMED = { '2560x1440 -6.5 4': 1 }, HEAD_NAMED = { '6.5 5': -0.25, '360x640 -6.5 7': 0.45, '2560x1440 -6.5 3': 0.49 }, FLARE_NAMED = {}, UNSEEN_NAMED = { '360x640': 85.2 };
const AVOID_M = 14;
const MAIN = {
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
const NAMED = {};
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
function strokePx(D, W, H) {
  const X = [], Y = []; for (let j = 0; j < D.length / 2; j++) { const x = D[2 * j], y = D[2 * j + 1]; if (x >= 0 && x <= W && y >= 0 && y <= H) { X.push(x); Y.push(y); } }
  const n = X.length; if (n < 3) return 0; let mx = 0, my = 0; for (let j = 0; j < n; j++) { mx += X[j]; my += Y[j]; } mx /= n; my /= n;
  let sxx = 0, syy = 0, sxy = 0; for (let j = 0; j < n; j++) { const x = X[j] - mx, y = Y[j] - my; sxx += x * x; syy += y * y; sxy += x * y; }
  const a = 0.5 * Math.atan2(2 * sxy, sxx - syy), ca = Math.cos(a), sa = Math.sin(a); let l0 = Infinity, l1 = -Infinity, h0 = Infinity, h1 = -Infinity;
  for (let j = 0; j < n; j++) { const x = X[j] - mx, y = Y[j] - my, u = x * ca + y * sa, v = -x * sa + y * ca; l0 = Math.min(l0, u); l1 = Math.max(l1, u); h0 = Math.min(h0, v); h1 = Math.max(h1, v); }
  const L = l1 - l0; return L >= 16 && Math.abs(sa) >= Math.SQRT1_2 && (h1 - h0) < 0.2 * L ? L : 0;
}
const STROKE = {
  '6.5 1': [0, 19.5], '6.5 7': [27.3, 0], '-6.5 8': [0, 19.7], '820x1180 6.5 6': [38.1, 0],
  '820x1180 6.5 7': [34.1, 0], '820x1180 6.5 8': [37.2, 0], '820x1180 -6.5 2': [60.2, 0], '820x1180 -6.5 4': [22.6, 0],
  '820x1180 -6.5 6': [24.2, 0], '2560x1440 6.5 1': [82.2, 0], '2560x1440 6.5 3': [80.9, 0],
  '2560x1440 6.5 6': [34.8, 0], '2560x1440 6.5 8': [27.1, 0], '2560x1440 -6.5 4': [0, 21.7],
  '2560x1440 -6.5 8': [87.6, 0] };
const FOLD_IN = 0.15 + 1 / 60;
function uprightPx(D, W = Infinity, H = Infinity) {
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
      if (after) { after = false; if (b.st === 'appr') { a.regated++; bad.push(`planned again after a carry-off: ${key}`); } }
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
      { const rx = b.p[0] - sim.C.pos[0], ry = b.p[1] - sim.C.pos[1], rz = b.p[2] - sim.C.pos[2]; hw.push([sim.t, 90 - Math.acos(Math.min(1, Math.abs(ax * rx + az * rz) / ((Math.hypot(ax, az) * Math.hypot(rx, ry, rz)) || 1))) * 180 / Math.PI]); }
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
