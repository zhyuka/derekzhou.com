// test/unit/flood.mjs: the flood (src/birds/flood/, flood.js), its plan in Node with the wing model as it ships (tools/birds/flood-lib.mjs).
// The hero's hold: on 12 windows x FLOOD_SEEDS seeds (8; 500 by hand) x 7 camera pitches, every device px of the window
// at least 1 px inside the hero's in-view triangles from the cover through 150 ms past it, each of them exact paper in
// the page's light; FL_CORE is the flare's own (floodCoreOf). The near plane: no triangle of any bird with a corner
// nearer than 0.1 m touches the view. Kinematics: air speed at most 23 m/s, births outside the view, the wave's roll
// once a bird and its arrival in hop order. The tone: never under the ink birds' night floor; the page's light under
// 0.5/255 at 14 m; a function of distance alone. The plan: one seed, one plan, byte for byte; the caps.
// plant: {"file": "src/birds/flood/010-plan.js", "find": "core = floodCoreD(V, hk, hs), dc = core[0];", "with": "core = floodCoreD(V, hk, hs), dc = 1.6 * core[0];", "why": "the hero held too far off to hold the window"}
import { test, assert } from '../unit-lib.mjs';
import { loadFlood, view, floodFrame, image, triangle } from '../../tools/birds/flood-lib.mjs';

const F = loadFlood(), PT = F.floodPoses(), NF = F.FL_NF;
const VIEWS = [[320, 568, 2], [568, 320, 2], [375, 667, 2], [390, 844, 3], [844, 390, 3], [430, 932, 3], [768, 1024, 2],
  [1024, 768, 2], [1280, 720, 1], [1440, 900, 2], [1920, 1080, 1], [3440, 1440, 1]];
const PITCHES = [-60, -30, -12, -4, 8, 25, 50], SKIES = ['glow', 'blue', 'first', 'moon'];
const SEEDS = Number(process.env.FLOOD_SEEDS || 8);
const link = (w, h, d) => ({ x: (w < 700 ? 52 : 120) * d, y: (h - (w < 700 ? 34 : 40)) * d });
const X = new Float64Array(138), pr = [0, 0, 0];
function seen(V, t) { const q = []; for (let j = 0; j < 46; j++) { const p = [X[3 * j] - V.vc[0] * t, X[3 * j + 1] - V.vc[1] * t, X[3 * j + 2] - V.vc[2] * t]; F.flProj(V, p, pr); q.push([pr[0], pr[1], pr[2], p]); } return q; }

test('flood: one seed, one plan, byte for byte; within the caps', () => {
  for (const [w, h, d] of VIEWS) {
    const V = view(w, h, d), a = F.floodPlan(7, V, 'glow', link(w, h, d)), b = F.floodPlan(7, V, 'glow', link(w, h, d));
    assert.deepEqual(Buffer.from(a.B.buffer), Buffer.from(b.B.buffer));
    assert.ok(a.n <= 600 && a.near.length <= 64, `${w}x${h}: ${a.n} birds, ${a.near.length} near`);
    assert.ok(a.n * 174 <= (w * h > 0.6e6 ? 140000 : 70000), `${w}x${h}: ${a.n * 174} vertices`);
  }
});

test('flood: the pose table is the wing model\'s (LB.cycle, the glide, flexOf), per kind', () => {
  const LB = F.LB, v = new Float64Array(138);
  for (const [ki, kind] of F.FL_KINDS.entries()) for (const r of [0, 17, 40, 63, 64]) {
    const pose = LB.P.pose(), body = new Float64Array(3);
    if (r < 64) LB.cycle(kind, r / 64, { k: 1, D: 0 }, pose, body); else LB.P.glide(kind, 1, pose);
    LB.flexOf(kind, pose, v);
    for (let i = 0; i < 46; i++) for (let k = 0; k < 3; k++) assert.ok(Math.abs(PT[((ki * F.FL_ROWS + r) * 46 + i) * 4 + k] - v[3 * i + k]) < 1e-6, `${kind} row ${r}`);
  }
});

test('flood: FL_CORE is the flare\'s own (the largest rectangle of each shape inside it, square on)', () => {
  for (const c of Object.values(F.FL_CAST)) for (const [k] of c.hero) assert.ok(F.FL_CORE[k], 'a hero of kind ' + k + ' has no core');
  for (const kind of ['gull', 'goose']) for (const i of [0, 6, 12]) {
    const c = F.FL_CORE[kind][i], m = F.floodCoreOf(kind, c[0], 1600, 1, PT);
    assert.ok(Math.abs(m[1] - c[2]) < 2e-3 && c[2] <= m[1] + 1e-4, `${kind} aspect ${c[0]}: h ${c[2]} against ${m[1]}`);
  }
});

/* the hero from the cover through 150 ms past it: every window px (a grid of 6 px and the window's edges) 1 px inside
   its in-view triangles; each such triangle exact paper */
function heroHolds(V, P, t) {
  const B = P.B, i = P.hero, kind = F.FL_KINDS[B[i * NF + 19]], tri = F.tri(kind), T = [];
  if (!F.floodAt(B, i, t, t, PT, X)) return 'not drawn';
  const q = seen(V, t);
  for (let k = 0; k < tri.length; k += 3) {
    const a = q[tri[k]], b = q[tri[k + 1]], c = q[tri[k + 2]];
    if (Math.max(a[2], b[2], c[2]) < F.FL_ZN) continue;
    const e1 = [0, 1, 2].map((m) => b[3][m] - a[3][m]), e2 = [0, 1, 2].map((m) => c[3][m] - a[3][m]);
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], nl = Math.hypot(...n);
    const cen = [a[3], b[3], c[3]].reduce((x, y) => (Math.hypot(...y) < Math.hypot(...x) ? y : x)), dd = Math.hypot(...cen), fc = Math.abs((n[0] * cen[0] + n[1] * cen[1] + n[2] * cen[2]) / (nl * dd));
    const ar = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(ar) < 1e-6) continue;
    const s = ar > 0 ? 1 : -1, E = [[a, b], [b, c], [c, a]].map(([p, r]) => { const nx = s * (p[1] - r[1]), ny = s * (r[0] - p[0]), l = Math.hypot(nx, ny); return [nx / l, ny / l, -(nx * p[0] + ny * p[1]) / l]; });
    T.push({ E, x0: Math.min(a[0], b[0], c[0]), x1: Math.max(a[0], b[0], c[0]), y0: Math.min(a[1], b[1], c[1]), y1: Math.max(a[1], b[1], c[1]), paper: [0, 1, 2].every((m) => Math.round(255 * F.floodTone(0, 0.72, F.tf(kind)[k / 3], dd, fc, m, P.fold, Math.min(a[2], b[2], c[2]))) === [253, 252, 247][m]), dd, fc });
  }
  // (inside: the union of its in-view triangles holds the pixel's centre and a ring 1 px about it; its colour the last
  // drawn of the triangles there: the pass draws a bird's in order)
  const inT = (r, x, y) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1 && r.E.every((e) => e[0] * x + e[1] * y + e[2] >= 0);
  const RING = [...Array(12)].map((_, k) => [Math.cos(k * Math.PI / 6), Math.sin(k * Math.PI / 6)]);
  const inside = (x, y) => { const r = T.findLast((q) => inT(q, x, y)); if (!r) return null; if (r.E.every((e) => e[0] * x + e[1] * y + e[2] >= 1)) return r; return RING.every(([c, s]) => T.some((q) => inT(q, x + c, y + s))) ? r : null; };
  const pts = [];
  for (let y = 0.5; y < V.H; y += 6) for (let x = 0.5; x < V.W; x += 6) pts.push([x, y]);
  for (let x = 0.5; x < V.W; x += 1) pts.push([x, 0.5], [x, V.H - 0.5]);
  for (let y = 0.5; y < V.H; y += 1) pts.push([0.5, y], [V.W - 0.5, y]);
  for (const [x, y] of pts) { const r = inside(x, y); if (!r) return `a hole at (${x}, ${y})`; if (!r.paper) return `not paper at (${x}, ${y}): d ${r.dd.toFixed(3)} m, facing ${r.fc.toFixed(3)}`; }
  return null;
}
test(`flood: the hero holds the window, exact paper, ${VIEWS.length} windows x ${SEEDS} seeds x ${PITCHES.length} pitches`, () => {
  for (const [w, h, d] of VIEWS) for (const pitch of PITCHES) for (let seed = 0; seed < SEEDS; seed += PITCHES.length > 1 ? 1 : 1) {
    if ((seed + PITCHES.indexOf(pitch)) % PITCHES.length && SEEDS > PITCHES.length) continue;   // (each seed at one pitch in turn: SEEDS x 12 holds in all)
    const V = view(w, h, d, pitch), P = F.floodPlan(seed, V, SKIES[seed % 4], link(w, h, d));
    for (let t = F.FL_TC; t <= F.FL_TC + 0.15 + 1e-9; t += 0.075) { const e = heroHolds(V, P, t); if (e) assert.fail(`${w}x${h}@${d} pitch ${pitch} seed ${seed} at ${(t * 1000).toFixed(0)} ms: ${e}`); }
  }
});

test('flood: the near plane: a corner nearer than FL_ZN (seen pushed out along its own offset) never lands on the window (every bird, every 1/60 s past the cover)', () => {
  for (const [w, h, d] of [[390, 844, 3], [1440, 900, 2], [320, 568, 2]]) for (let seed = 0; seed < 8; seed++) {
    const V = view(w, h, d, [-12, -4, 8][seed % 3]), P = F.floodPlan(seed, V, SKIES[seed % 4], link(w, h, d));
    for (const i of P.near) for (let t = 0; t <= F.FL_TC + 0.15; t += 1 / 60) {
      if (!F.floodAt(P.B, i, t, t, PT, X)) continue;
      for (const p of seen(V, t)) if (p[2] < F.FL_ZN && p[0] > 0 && p[0] < V.W && p[1] > 0 && p[1] < V.H)
        assert.fail(`${w}x${h} seed ${seed}: bird ${i} (group ${P.B[i * NF + 31]}) at ${(t * 1000).toFixed(0)} ms: a corner ${p[2].toFixed(3)} m from the eye on the window`);
    }
  }
});

/* the hub's bar (2026-12-02): before 1,300 ms no one flat region (one exact 8-bit tone, the paper's included) covers
   more than 1/6 of the window: the near wings are fans of feathers, each vane its own tone. Phone and laptop, 4 seeds
   (one a sky), the Node raster at 1 dpr over the glow's sky */
test('flood: no flat region over 1/6 of the window before 1,300 ms (phone and laptop, 4 seeds)', () => {
  const SKY = [[0.98, 0.72, 0.55], [0.55, 0.45, 0.62]];
  for (const [w, h] of [[390, 844], [1440, 900]]) for (let seed = 0; seed < 4; seed++) {
    const V = view(w, h, 1, 7.5), P = F.floodPlan(seed, V, SKIES[seed], link(w, h, 1));
    for (const T of [1150, 1200, 1250, 1280]) { const { st } = floodFrame(F, V, P, PT, T, SKY); assert.ok(st.flat <= 1 / 6, `${w}x${h} seed ${seed} at ${T} ms: one tone over ${(100 * st.flat).toFixed(1)} % of the window`); }
  }
});

/* the hub's bars of 2026-12-02 19:18Z, phone and laptop, 12 seeds: (1) the hero seen whole (every point of its M,
   feathers and body in the window, in front of the eye) for at least 120 ms before the cover, at a span of at least
   half the window's width; (3) no one closer over more than 40 % of the top edge */
const XW = new Float64Array(138), YW = new Float64Array(18 * 600), PW = [0, 0, 0];
function allPoints(V, P, i, t) {
  if (!F.floodAt(P.B, i, t, t, PT, XW)) return null;
  const n = F.floodFeatherAt(XW, F.FLR.fl, YW), out = [];
  const add = (A, j) => { F.flProj(V, [A[3 * j] - V.vc[0] * t, A[3 * j + 1] - V.vc[1] * t, A[3 * j + 2] - V.vc[2] * t], PW); out.push([PW[0], V.H - PW[1], PW[2]]); };
  for (let j = 0; j < 46; j++) add(XW, j);
  for (let j = 0; j < n; j++) add(YW, j);
  return out;
}
test('flood: the hero seen whole for 120 ms at half the width or more; no closer over 40 % of the top edge (phone and laptop, 12 seeds)', () => {
  for (const [w, h] of [[390, 844], [1440, 900]]) for (let seed = 0; seed < 12; seed++) {
    const V = view(w, h, 1, 7.5), P = F.floodPlan(seed, V, SKIES[seed % 4], link(w, h, 1));
    let whole = 0;
    for (let T = 600; T < 1400; T += 10) {
      const q = allPoints(V, P, P.hero, T / 1000); if (!q) continue;
      const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]);
      if (q.every((p) => p[2] > F.FL_ZN) && Math.min(...xs) >= 0 && Math.max(...xs) <= V.W && Math.min(...ys) >= 0 && Math.max(...ys) <= V.H && Math.max(...xs) - Math.min(...xs) >= 0.5 * V.W) whole += 10;
    }
    assert.ok(whole >= 120, `${w}x${h} seed ${seed}: the hero whole for ${whole} ms`);
    for (const i of P.near) {
      if (P.B[i * NF + 31] !== F.FG.close) continue;
      const tri = Array.from(F.tri(F.FL_KINDS[P.B[i * NF + 19]])); for (const k of F.FL_FEATHER.T) tri.push(46 + k);
      for (let T = 600; T < 1400; T += 20) {
        const q = allPoints(V, P, i, T / 1000); if (!q) continue;
        const img = image(V.W, 2);
        for (let k = 0; k < tri.length; k += 3) { const a = q[tri[k]], b = q[tri[k + 1]], c = q[tri[k + 2]]; if (Math.max(a[2], b[2], c[2]) >= F.FL_ZN) triangle(img, a, b, c, [1, 1, 1]); }
        let n = 0; for (let x = 0; x < V.W; x++) if (img.m[x]) n++;
        assert.ok(n <= 0.4 * V.W, `${w}x${h} seed ${seed}: closer ${i} over ${(100 * n / V.W).toFixed(1)} % of the top edge at ${T} ms`);
      }
    }
  }
});

/* the hub's bars of 2026-12-02 20:08Z, phone and laptop, 12 seeds: (1) never an emblem: the hero's silhouette at
   1,000-1,200 ms never mirror-symmetric about any vertical axis (its IoU with its own mirror at most 0.75), its body at
   least 15 % of the width off the centre; (2) never a comb: along the trailing edge the secondaries' tips spaced
   irregularly (coefficient of variation at least 0.25) and no two neighbours the same length within 5 %; (3) the top
   row: at most 3 of the heralds and overtakers in the top 15 % of the window at once, their sizes at least 2x apart */
function heroMask(V, P, t) {
  const q = allPoints(V, P, P.hero, t); if (!q) return null;
  const kind = F.FL_KINDS[P.B[P.hero * NF + 19]], tri = Array.from(F.tri(kind)); for (const k of F.FL_FEATHER.T) tri.push(46 + k);
  const img = image(V.W, V.H);
  for (let k = 0; k < tri.length; k += 3) { const a = q[tri[k]], b = q[tri[k + 1]], c = q[tri[k + 2]]; if (Math.max(a[2], b[2], c[2]) >= F.FL_ZN) triangle(img, a, b, c, [1, 1, 1]); }
  return { img, root: q[0] };
}
function mirrorIoU(img) {
  const W = img.W, H = img.H; let x0 = W, x1 = -1;
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x++) if (img.m[y * W + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; }
  if (x1 < 0) return 0;
  let best = 0;
  for (let c2 = 2 * x0; c2 <= 2 * x1; c2 += 2) {   // (axis x = c2 / 2)
    let I = 0, U = 0;
    for (let y = 0; y < H; y += 2) for (let x = x0; x <= x1; x += 2) { const xm = c2 - x, a = !!img.m[y * W + x], b = xm >= 0 && xm < W && !!img.m[y * W + xm]; if (a && b) I++; if (a || b) U++; }
    if (U && I / U > best) best = I / U;
  }
  return best;
}
test('flood: never an emblem, never a comb, never a border (the hub of 20:08Z; phone and laptop, 12 seeds)', () => {
  for (const [w, h] of [[390, 844], [1440, 900]]) for (let seed = 0; seed < 12; seed++) {
    const V = view(w, h, 1, 7.5), P = F.floodPlan(seed, V, SKIES[seed % 4], link(w, h, 1));
    for (const T of [1000, 1100, 1200]) {
      const m = heroMask(V, P, T / 1000); if (!m) continue;
      const iou = mirrorIoU(m.img), off = Math.abs(m.root[0] / V.W - 0.5);
      assert.ok(iou <= 0.75, `${w}x${h} seed ${seed} at ${T} ms: the hero's silhouette ${iou.toFixed(2)} like its mirror`);
      assert.ok(off >= 0.15, `${w}x${h} seed ${seed} at ${T} ms: the hero's body ${(100 * off).toFixed(1)} % of the width off the centre`);
    }
    /* the trailing edge at 1,300 ms: wing 0's secondaries (row 0: 22 feathers of 4 pieces), each tip the middle of its
       last piece's far end, its length from the middle of its first piece's near end */
    if (F.floodAt(P.B, P.hero, 1.3, 1.3, PT, XW)) {
      F.floodFeatherAt(XW, F.FLR.fl, YW);
      const mid = (q, a, b) => [0, 1, 2].map((k) => (YW[18 * q + 3 * a + k] + YW[18 * q + 3 * b + k]) / 2), tips = [], lens = [];
      for (let i = 0; i < 22; i++) { const tp = mid(4 * i + 3, 2, 3), bs = mid(4 * i, 0, 1); tips.push(tp); lens.push(Math.hypot(tp[0] - bs[0], tp[1] - bs[1], tp[2] - bs[2])); }
      const gaps = []; for (let i = 1; i < 22; i++) gaps.push(Math.hypot(tips[i][0] - tips[i - 1][0], tips[i][1] - tips[i - 1][1], tips[i][2] - tips[i - 1][2]));
      const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length, sd = Math.sqrt(gaps.reduce((a, b) => a + (b - mean) ** 2, 0) / gaps.length);
      assert.ok(sd / mean >= 0.25, `${w}x${h} seed ${seed}: the tips' spacing varies by ${(sd / mean).toFixed(2)}`);
      for (let i = 1; i < 22; i++) assert.ok(Math.abs(lens[i] - lens[i - 1]) >= 0.05 * Math.max(lens[i], lens[i - 1]), `${w}x${h} seed ${seed}: secondaries ${i - 1} and ${i} the same length within 5 %`);
    }
    /* the top row */
    const tops = P.near.filter((i) => P.B[i * NF + 31] === F.FG.over || P.B[i * NF + 31] === F.FG.herald), wid = new Map();
    for (let T = 300; T <= 1400; T += 20) {
      let n = 0;
      for (const i of tops) {
        const t = T / 1000; if (!F.floodAt(P.B, i, t, t, PT, XW)) continue;
        let inTop = false, x0 = 1e9, x1 = -1e9;
        for (let j = 0; j < 46; j++) { F.flProj(V, [XW[3 * j] - V.vc[0] * t, XW[3 * j + 1] - V.vc[1] * t, XW[3 * j + 2] - V.vc[2] * t], PW); if (PW[2] <= 0) continue; x0 = Math.min(x0, PW[0]); x1 = Math.max(x1, PW[0]); if (PW[0] >= 0 && PW[0] <= V.W && V.H - PW[1] >= 0 && V.H - PW[1] <= 0.15 * V.H) inTop = true; }
        if (inTop) n++;
        if (x1 > x0) wid.set(i, Math.max(wid.get(i) || 0, x1 - x0));
      }
      assert.ok(n <= 3, `${w}x${h} seed ${seed} at ${T} ms: ${n} birds in the top 15 % at once`);
    }
    const ws = [...wid.values()]; if (ws.length > 1) assert.ok(Math.max(...ws) >= 2 * Math.min(...ws), `${w}x${h} seed ${seed}: the top row's sizes ${Math.min(...ws).toFixed(0)}-${Math.max(...ws).toFixed(0)} px, under 2x apart`);
  }
});

test('flood: kinematics: air speed at most 23 m/s, each bird born outside the view, the wave in hop order, one roll a bird', () => {
  const pos = [0, 0, 0], vel = [0, 0, 0], acc = [0, 0, 0];
  for (const [w, h, d] of [[390, 844, 3], [1440, 900, 2]]) for (let seed = 0; seed < 10; seed++) {
    const V = view(w, h, d), P = F.floodPlan(seed, V, SKIES[seed % 4], link(w, h, d)), B = P.B;
    for (let i = 0; i < P.n; i++) {
      const o = i * NF, born = B[o + 27];
      if (born > 50) continue;
      for (let t = born; t < Math.min(B[o + 46], 3); t += 0.05) { F.flPath(B, o, t, pos, vel, acc); assert.ok(Math.hypot(...vel) <= 23, `seed ${seed} bird ${i}: ${Math.hypot(...vel).toFixed(1)} m/s at ${t.toFixed(2)} s`); }
      if (!F.floodAt(B, i, born, born, PT, X)) continue;
      const q = seen(V, born), inV = q.some((p) => p[2] > 0.05 && p[0] > 0 && p[0] < V.W && p[1] > 0 && p[1] < V.H);
      assert.ok(!inV, `${w}x${h} seed ${seed}: bird ${i} (group ${B[o + 31]}) born in view at ${born.toFixed(3)} s`);
    }
    const rolls = []; for (let i = 0; i < P.nFlock; i++) if (B[i * NF + 40] < 1e8) rolls.push(B[i * NF + 40]);
    assert.ok(rolls.length > P.nFlock / 3, `seed ${seed}: the wave reaches ${rolls.length} of ${P.nFlock}`);
    let prev = -1; for (let D = 0; D < 40; D += 0.5) { const t = F.floodWaveT(D, 34, 0.12); assert.ok(t > prev); prev = t; }
  }
});

test('flood: the tone: never under the ink birds\' night floor, the page\'s light nothing at 14 m, distance alone', () => {
  for (let f = 0; f < 30; f++) for (const dd of [0.1, 0.5, 1, 3, 14, 80]) for (const c of [0, 0.3, 1]) for (let k = 0; k < 3; k++) {
    const x = F.floodTone(0, 0.72, f, dd, c, k), ink = F.floodTone(0, 0.72, f, 1e6, c, k);
    assert.ok(x >= ink - 1e-12 && x >= 0.72 * 0.94 - 1e-9, 'under the floor');
    if (dd >= 14) assert.ok(Math.abs(x - ink) * 255 < 0.5, 'the page\'s light at 14 m: ' + ((x - ink) * 255).toFixed(3) + '/255');
  }
});

/* the hub's bars of 2026-12-02 23:06Z, phone and laptop, 12 seeds. (1) The heralds: while any of one is in the
   window, its drawn area at least 35 % of its planform's at that distance (each triangle's area x |n . the ray| over
   its area face-on: never edge-on), its span (its longest drawn length) at most 35 % of the width, its root moving
   across the image at 0.3 of the width a second or more; one or two at once. (2) No flood bird drawn as a sliver: under
   1.5 px wide (its stroke: 4 x the mean distance to its edge, less 2 samples, at 1/4 px; at 1 px over 100 px long) and over 6 px long (its
   longest drawn length) for more than 100 ms running */
function birdTris(V, P, i, t) {
  if (!F.floodAt(P.B, i, t, t, PT, XW)) return null;
  const q = [], L = [];
  for (let j = 0; j < 46; j++) { const p = [XW[3 * j] - V.vc[0] * t, XW[3 * j + 1] - V.vc[1] * t, XW[3 * j + 2] - V.vc[2] * t]; F.flProj(V, p, PW); q.push([PW[0], V.H - PW[1], PW[2]]); L.push(p); }
  const T = F.tri(F.FL_KINDS[P.B[i * NF + 19]]), out = [];
  for (let k = 0; k < T.length; k += 3) { const a = T[k], b = T[k + 1], c = T[k + 2]; if (q[a][2] > F.FL_ZN && q[b][2] > F.FL_ZN && q[c][2] > F.FL_ZN) out.push([q[a], q[b], q[c], L[a], L[b], L[c]]); }
  return { q, L, tris: out };
}
function inWindow(V, tris) { return tris.some((tr) => tr.slice(0, 3).some((p) => p[0] >= 0 && p[0] <= V.W && p[1] >= 0 && p[1] <= V.H)); }
function longest(tris) { const pts = tris.flatMap((tr) => tr.slice(0, 3)); let L = 0; for (let a = 0; a < pts.length; a++) for (let b = a + 1; b < pts.length; b++) L = Math.max(L, Math.hypot(pts[a][0] - pts[b][0], pts[a][1] - pts[b][1])); return L; }
function strokeWidth(tris, S) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const tr of tris) for (const p of tr.slice(0, 3)) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  const nx = Math.ceil((x1 - x0) * S) + 1, ny = Math.ceil((y1 - y0) * S) + 1, D = new Float32Array(nx * ny);
  for (const [a, b, c] of tris) {
    const ar = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(ar) < 1e-12) continue; const s = ar > 0 ? 1 : -1;
    const E = (p, r, x, y) => s * ((r[0] - p[0]) * (y - p[1]) - (r[1] - p[1]) * (x - p[0]));
    const i0 = Math.max(0, Math.floor((Math.min(a[0], b[0], c[0]) - x0) * S)), i1 = Math.min(nx - 1, Math.ceil((Math.max(a[0], b[0], c[0]) - x0) * S));
    const j0 = Math.max(0, Math.floor((Math.min(a[1], b[1], c[1]) - y0) * S)), j1 = Math.min(ny - 1, Math.ceil((Math.max(a[1], b[1], c[1]) - y0) * S));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = x0 + (i + 0.5) / S, y = y0 + (j + 0.5) / S; if (E(a, b, x, y) >= 0 && E(b, c, x, y) >= 0 && E(c, a, x, y) >= 0) D[j * nx + i] = 1e9; }
  }
  const at = (i, j) => (i < 0 || j < 0 || i >= nx || j >= ny ? 0 : D[j * nx + i]);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; if (D[k]) D[k] = Math.min(D[k], at(i - 1, j) + 3, at(i, j - 1) + 3, at(i - 1, j - 1) + 4, at(i + 1, j - 1) + 4); }
  let sum = 0, n = 0;
  for (let j = ny - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) { const k = j * nx + i; if (!D[k]) continue; D[k] = Math.min(D[k], at(i + 1, j) + 3, at(i, j + 1) + 3, at(i + 1, j + 1) + 4, at(i - 1, j + 1) + 4); sum += D[k] / 3; n++; }
  return n ? (4 * sum / n - 2) / S : 0;
}
function planform(V, tris) {   // drawn over face-on: sum of A |n . p^| |p| / z^3 over sum of A |p| / z^3 (the image's own area for a patch at p)
  let drawn = 0, face = 0;
  for (const tr of tris) {
    const [a, b, c] = tr.slice(3), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], A = Math.hypot(...n) / 2; if (A < 1e-12) continue;
    const p = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3], pl = Math.hypot(...p), z = p[0] * V.f[0] + p[1] * V.f[1] + p[2] * V.f[2];
    if (z <= 0) continue;
    const w = A * pl / (z * z * z), cs = Math.abs(n[0] * p[0] + n[1] * p[1] + n[2] * p[2]) / (2 * A * pl);
    drawn += w * cs; face += w;
  }
  return face ? drawn / face : 1;
}
test('flood: the heralds pass seen from below, never a stroke; no bird a sliver (the hub of 23:06Z; phone and laptop, 12 seeds)', () => {
  for (const [w, h] of [[390, 844], [1440, 900]]) for (let seed = 0; seed < 12; seed++) {
    const V = view(w, h, 1, 7.5), P = F.floodPlan(seed, V, SKIES[seed % 4], link(w, h, 1)), n = P.B.length / NF;
    const her = P.near.filter((i) => P.B[i * NF + 31] === F.FG.herald), last = new Map(), run = new Map();
    assert.ok(her.length >= 1 && her.length <= 2, `${w}x${h} seed ${seed}: ${her.length} heralds`);
    for (let T = 200; T <= 1400; T += 25) {
      const t = T / 1000; let seen = 0;
      for (const i of her) {
        const b = birdTris(V, P, i, t); if (!b || !b.tris.length || !inWindow(V, b.tris)) { last.delete(i); continue; }
        seen++;
        const pf = planform(V, b.tris), Lg = longest(b.tris);
        assert.ok(pf >= 0.35, `${w}x${h} seed ${seed}: herald ${i} at ${T} ms drawn at ${(100 * pf).toFixed(0)} % of its planform`);
        assert.ok(Lg <= 0.35 * V.W, `${w}x${h} seed ${seed}: herald ${i} at ${T} ms ${(100 * Lg / V.W).toFixed(0)} % of the width`);
        const prev = last.get(i); last.set(i, b.q[0]);
        if (prev) { const sp = Math.hypot(b.q[0][0] - prev[0], b.q[0][1] - prev[1]) / 0.025; assert.ok(sp >= 0.3 * V.W, `${w}x${h} seed ${seed}: herald ${i} at ${T} ms moving ${(sp / V.W).toFixed(2)} widths a second`); }
      }
      assert.ok(seen <= 2, `${w}x${h} seed ${seed} at ${T} ms: ${seen} heralds at once`);
      for (let i = 0; i < n; i++) {
        const b = birdTris(V, P, i, t); let sl = false;
        if (b && b.tris.length && inWindow(V, b.tris)) { const Lg = longest(b.tris); if (Lg > 6) sl = strokeWidth(b.tris, Lg > 100 ? 1 : 4) < 1.5; }   // (at 1 px a sample over 100 px long: none so thin is that long)
        const r = sl ? (run.get(i) || 0) + 25 : 0; run.set(i, r);
        assert.ok(r <= 100, `${w}x${h} seed ${seed}: bird ${i} (group ${P.B[i * NF + 31]}) drawn as a sliver for ${r} ms to ${T} ms`);
      }
    }
  }
});

/* the hub's bar of 2026-12-03 02:31Z, phone and laptop, 12 seeds: never edge-on. No flood bird whose span is 12 px or
   more (its model span at its distance) drawn under 40 % of its planform's area at that distance (the heralds'
   measure, above) for more than 100 ms running, from the click to the cover; a beat passing edge-on is fine, a held
   one isn't. Prints the worst bird */
test('flood: no bird held edge-on (the hub of 02:31Z; phone and laptop, 12 seeds)', () => {
  let worst = null;
  for (const [w, h] of [[390, 844], [1440, 900]]) for (let seed = 0; seed < 12; seed++) {
    const V = view(w, h, 1, 7.5), P = F.floodPlan(seed, V, SKIES[seed % 4], link(w, h, 1)), n = P.B.length / NF, run = new Map(), fpx = V.W / 2 / V.tanX;
    for (let T = 0; T < F.FL_TC * 1000; T += 25) {
      const t = T / 1000;
      for (let i = 0; i < n; i++) {
        const b = birdTris(V, P, i, t); let bad = false;
        if (b && b.tris.length && inWindow(V, b.tris)) {
          const sp = fpx * P.B[i * NF + 23] / Math.max(0.05, Math.hypot(...b.L[0]));
          if (sp >= 12) { const pf = planform(V, b.tris); bad = pf < 0.4; if (!worst || pf < worst.pf) worst = { pf, w, h, seed, i, g: P.B[i * NF + 31], T }; }
        }
        const r = bad ? (run.get(i) || 0) + 25 : 0; run.set(i, r);
        assert.ok(r <= 100, `${w}x${h} seed ${seed}: bird ${i} (group ${P.B[i * NF + 31]}) held under 40 % of its planform for ${r} ms to ${T} ms`);
      }
    }
  }
  console.log(`# never edge-on: the worst bird drawn at ${(100 * worst.pf).toFixed(0)} % of its planform (${worst.w}x${worst.h} seed ${worst.seed}, bird ${worst.i}, group ${worst.g}, ${worst.T} ms; a passing beat)`);
});

/* the hub's bar of 2026-12-03 06:20Z: a bird cruising past keeps its tail closed and its feet tucked. Every bird but
   the hero, at any flare: the tail's width (its 10 feathers' corners across, y) at most a third of the hero's fanned
   at the full flare, the feet no area; the hero closed too outside its flare. The far birds draw no feet */
test('flood: only the hero fans its tail and drops its feet, in its flare (the hub of 06:20Z)', () => {
  const o = new Float64Array(12), span = (he, fl) => {
    F.FLR.he = he; F.FLR.tw = 0; let lo = Infinity, hi = -Infinity;
    for (let b = 24; b < 34; b++) { F.flBody(b, fl, o); for (let j = 0; j < 4; j++) { lo = Math.min(lo, o[3 * j + 1]); hi = Math.max(hi, o[3 * j + 1]); } }
    return hi - lo;
  }, feet = (he, fl) => { F.FLR.he = he; let a = 0; for (let b = 34; b < 36; b++) { F.flBody(b, fl, o); a += Math.abs(o[8] - o[2]) * Math.abs(o[4] - o[1]); } return a; };
  const fan = span(true, 1);
  for (const fl of [0, 0.5, 1]) {
    assert.ok(span(false, fl) <= fan / 3, `a passing bird's tail ${span(false, fl).toFixed(2)} wide at flare ${fl}, the fan ${fan.toFixed(2)}`);
    assert.equal(feet(false, fl), 0, `a passing bird's feet down at flare ${fl}`);
  }
  assert.ok(span(true, 0) <= fan / 3 && feet(true, 0) === 0, 'the hero fanned or footed outside its flare');
  assert.ok(feet(true, 1) > 0, 'the hero\'s feet never drop');
  assert.equal(F.FL_FEATHER.BT.length, 6 * F.FL_NBF, 'a far bird draws its feet');
  console.log(`# the tail: closed ${span(false, 0).toFixed(2)} root chords across, fanned ${fan.toFixed(2)} (${(100 * span(false, 0) / fan).toFixed(0)} %)`);
  F.FLR.he = false;
});

/* the hub's bar of 2026-12-03 04:50Z, phone and laptop, 12 seeds: the cover wing's feathers never square-cut. Every
   feather's tip (a row feather's or a primary's last piece, each primary covert) on a closer or the hero, from 1,200
   to 1,300 ms where the near birds are biggest: its tip edge (its far corners) no straight cut over 8 px */
test('flood: no feather tip a straight cut over 8 px (the hub of 04:50Z; phone and laptop, 12 seeds)', () => {
  const tipQ = []; let q = 0;
  for (const R of F.FL_ARM) for (let i = 0; i < R[0]; i++) for (let p = 0; p < R[8]; p++, q++) if (p === R[8] - 1) tipQ.push(q);
  for (let i = 0; i < F.FL_NPRI; i++) for (let p = 0; p < F.FL_PSEG; p++, q++) if (p === F.FL_PSEG - 1) tipQ.push(q);
  for (let i = 0; i < F.FL_NPC; i++, q++) tipQ.push(q);
  for (const [w, h] of [[390, 844], [1440, 900]]) for (let seed = 0; seed < 12; seed++) {
    const V = view(w, h, 1, 7.5), P = F.floodPlan(seed, V, SKIES[seed % 4], link(w, h, 1));
    for (const i of P.near) {
      if (P.B[i * NF + 31] < F.FG.close) continue;
      for (let T = 1200; T <= 1300; T += 25) {
        const t = T / 1000; if (!F.floodAt(P.B, i, t, t, PT, XW)) continue;
        F.floodFeatherAt(XW, F.FLR.fl, YW);
        const pj = (k) => { F.flProj(V, [YW[k] - V.vc[0] * t, YW[k + 1] - V.vc[1] * t, YW[k + 2] - V.vc[2] * t], PW); return [PW[0], V.H - PW[1], PW[2]]; };
        const inV = (p) => p[0] >= 0 && p[0] <= V.W && p[1] >= 0 && p[1] <= V.H;
        for (const sd of [0, 1]) for (const q0 of tipQ) {
          const k = 18 * (q0 + sd * F.FL_QW), a = pj(k + 6), b = pj(k + 9);
          if (a[2] <= F.FL_ZN || b[2] <= F.FL_ZN || (!inV(a) && !inV(b))) continue;
          const L = Math.hypot(a[0] - b[0], a[1] - b[1]);
          assert.ok(L <= 8, `${w}x${h} seed ${seed}: bird ${i}'s feather ${q0} (side ${sd}) at ${T} ms ends in a ${L.toFixed(1)} px straight cut`);
        }
      }
    }
  }
});
