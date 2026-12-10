// test/unit/flood.mjs: the flood (src/birds/flood/, flood.js), its plan in Node with the wing model as it ships (tools/birds/flood-lib.mjs).
// The world's scale (the owner, 2026-12-09, through the hub: the flood is made of the world's own birds; none nearer, or
// larger in the window, than the world's own birds get): on 12 windows x FLOOD_SEEDS seeds (8) x 7 camera pitches, no
// flood bird in the view is ever wider on the window than the world's largest bird (a gull perched on the name), from
// its birth to its retirement with the eye flying on; that cap is the ink birds' own numbers; every bird is a flock or
// skein bird or a flow bird (no hero, no closer, no flare). The near plane: no corner of any bird nearer than FL_ZN on the window.
// Kinematics: air speed at most 23 m/s (a steep glide 32), births outside the view, the wave's roll once a bird and
// its arrival in hop order. The tone: the ink birds' (never under their night floor; the facet's step alone). No bird a
// sliver, none held edge-on. The flow: no wall at an edge, the ways converging on the link, its quarter the densest by
// the cut, no tangle; the M level (few spans upright); readable gulls (spacing, none head-on or tail-on, no upright span
// over 16 px: the hub, 2026-12-10 03:25Z). The plan: one seed, one plan, byte for byte; the caps.
// plant: {"file": "src/birds/flood/010-plan.js", "find": "< FL_SPACE * Math.max(sw, KP[fr][kk2 + 2])) { ok2 = false; break; }", "with": "< 0) { ok2 = false; break; }", "why": "the flood's birds drawn on each other again: the edges a wall of crossed strokes (the hub, 2026-12-10 03:25Z)"}
// plant: {"file": "src/birds/flood/010-plan.js", "find": "runA = cax > FL_AXIS ? runA + 0.025 : 0;", "with": "runA = 0;", "why": "flow birds head-on or tail-on again: X shapes and zigzags (the hub, 2026-12-10 03:25Z)"}
// plant: {"file": "src/birds/flood/010-plan.js", "find": "if (flUpright(V, q, FLA, bd2.span, bd2.kind) > FL_UPPX * V.dpr) ok2 = false;", "with": "", "why": "tall upright arcs, the largest shapes on screen (the hub, 2026-12-10 03:25Z)"}
// plant: {"file": "src/birds/flood/010-plan.js", "find": "if (qz <= 0.05 || fpx * bd2.span * (qd + 0.6 * bd2.span) / (qz * qz) > wpx) ok2 = false;", "with": "", "why": "a bird wider than the world's largest flown"}
import { test as test0, assert } from '../unit-lib.mjs';
const test = (n, f) => { if (!process.env.ONLY || n.includes(process.env.ONLY)) test0(n, f); };
import { loadFlood, view } from '../../tools/birds/flood-lib.mjs';
import fs from 'node:fs';

const F = loadFlood(), PT = F.floodPoses(), NF = F.FL_NF;
const VIEWS = [[320, 568, 2], [568, 320, 2], [375, 667, 2], [390, 844, 3], [844, 390, 3], [430, 932, 3], [768, 1024, 2],
  [1024, 768, 2], [1280, 720, 1], [1440, 900, 2], [1920, 1080, 1], [3440, 1440, 1]];
const PITCHES = [-60, -30, -12, -4, 8, 25, 50], SKIES = ['glow', 'blue', 'first', 'moon'];
const SEEDS = Number(process.env.FLOOD_SEEDS || 8);
const link = (w, h, d) => ({ x: (w < 700 ? 52 : 120) * d, y: (h - (w < 700 ? 34 : 40)) * d });
const X = new Float64Array(138), pr = [0, 0, 0];
function seen(V, t) { const q = []; for (let j = 0; j < 46; j++) { const p = [X[3 * j] - V.vc[0] * t, X[3 * j + 1] - V.vc[1] * t, X[3 * j + 2] - V.vc[2] * t]; F.flProj(V, p, pr); q.push([pr[0], pr[1], pr[2], p]); } return q; }
const XW = new Float64Array(138), PW = [0, 0, 0];

test('flood: one seed, one plan, byte for byte; within the caps', () => {
  for (const [w, h, d] of VIEWS) {
    const V = view(w, h, d), a = F.floodPlan(7, V, 'glow', link(w, h, d)), b = F.floodPlan(7, V, 'glow', link(w, h, d));
    assert.deepEqual(Buffer.from(a.B.buffer), Buffer.from(b.B.buffer));
    assert.ok(a.n <= 600, `${w}x${h}: ${a.n} birds`);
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

/* the cap is the ink birds' own: SPAN (010) x PERCH.scale (260) x SORTS.gull.size (010), and 040's view */
test('flood: the world\'s largest bird is the ink birds\' own numbers (a gull perched on the name)', () => {
  const rd = (f) => fs.readFileSync(new URL('../../src/birds/inkbirds/' + f, import.meta.url), 'utf8');
  const c010 = rd('010-constants.js'), c260 = rd('260-perches.js'), c040 = rd('040-page-window-words.js');
  const SPAN = +/var SPAN = ([0-9.]+);/.exec(c010)[1], scale = +/scale: ([0-9.]+)/.exec(c260)[1], gull = +/gull: \{ size: ([0-9.]+) \}/.exec(c010)[1];
  assert.ok(Math.abs(F.FL_WORLD_SPAN - SPAN * scale * gull) < 1e-9, `FL_WORLD_SPAN ${F.FL_WORLD_SPAN} against ${SPAN} x ${scale} x ${gull}`);
  assert.ok(c040.includes('view = clamp(Math.pow(Math.min(W, 1.6 * H) / 1100, 0.4), 0.72, 1.12);'), '040\'s view changed: flWorldPx follows it');
  assert.ok(/function perchSpan\(b, k\) \{ return SPAN \* view \* b\.S\.size \* PERCH\.scale \* \(k \|\| 1\); \}/.test(c260), '260\'s perchSpan changed');
  for (const [w, h, px] of [[390, 844, 70], [1440, 900, 108]]) { const V = view(w, h, 1); assert.ok(Math.abs(F.flWorldPx(V) - px) < 1, `${w}x${h}: the world's largest ${F.flWorldPx(V).toFixed(1)} px`); }
});

/* the world's scale: every bird in the view, from its birth to its retirement (the eye flying on at its own speed, as
   Back's ebb flies it), never wider on the window than the world's largest bird: its model span at its distance, and
   its drawn length (its longest, over its 46 posed points), each at most flWorldPx. Every bird a flock's or the skein's,
   no flare (no hero, no closer). Prints the largest */
test(`flood: no bird wider than the world's largest, ${VIEWS.length} windows x ${SEEDS} seeds x ${PITCHES.length} pitches`, () => {
  let top = null;
  for (const [w, h, d] of VIEWS) for (let seed = 0; seed < SEEDS; seed++) {
    const V = view(w, h, d, PITCHES[seed % PITCHES.length]), P = F.floodPlan(seed, V, SKIES[seed % 4], link(w, h, d)), cap = P.wpx, fpx = V.W / 2 / V.tanX;
    assert.ok(Math.abs(cap - F.flWorldPx(V)) < 1e-9);
    for (let i = 0; i < P.n; i++) {
      const o = i * NF;
      assert.ok(P.B[o + 31] <= F.FG.stoop && P.B[o + 47] === 0, `${w}x${h} seed ${seed}: bird ${i} group ${P.B[o + 31]}, flare ${P.B[o + 47]}`);
      for (let t = P.B[o + 27]; t <= Math.min(P.B[o + 46], 9); t += 0.025) {
        if (!F.floodAt(P.B, i, t, t, PT, X)) continue;
        const q = seen(V, t); if (!q.some((p) => p[2] > 0 && p[0] >= 0 && p[0] <= V.W && p[1] >= 0 && p[1] <= V.H)) continue;
        const c = q[0][3], sp = fpx * P.B[o + 23] / Math.max(0.05, Math.hypot(...c));
        let L = 0; for (let a = 0; a < 46; a++) for (let b = a + 1; b < 46; b++) if (q[a][2] > 0 && q[b][2] > 0) L = Math.max(L, Math.hypot(q[a][0] - q[b][0], q[a][1] - q[b][1]));
        const m = Math.max(sp, L);
        if (!top || m / cap > top.r) top = { r: m / cap, w, h, seed, i, t, m: m / d, cap: cap / d };
        assert.ok(m <= cap, `${w}x${h} seed ${seed}: bird ${i} at ${(1000 * t).toFixed(0)} ms ${(m / d).toFixed(1)} CSS px wide, the world's largest ${(cap / d).toFixed(1)}`);
      }
    }
  }
  console.log(`# the world's scale: the widest flood bird ${top.m.toFixed(1)} CSS px against the world's largest ${top.cap.toFixed(1)} (${(100 * top.r).toFixed(0)} %; ${top.w}x${top.h} seed ${top.seed}, bird ${top.i}, ${(1000 * top.t).toFixed(0)} ms)`);
});

test('flood: the near plane: a corner nearer than FL_ZN (seen pushed out along its own offset) never lands on the window (every bird, every 1/60 s past the cover)', () => {
  for (const [w, h, d] of [[390, 844, 3], [1440, 900, 2], [320, 568, 2]]) for (let seed = 0; seed < 8; seed++) {
    const V = view(w, h, d, [-12, -4, 8][seed % 3]), P = F.floodPlan(seed, V, SKIES[seed % 4], link(w, h, d));
    for (let i = 0; i < P.n; i++) for (let t = 0; t <= F.FL_TC + 0.15; t += 1 / 60) {
      if (!F.floodAt(P.B, i, t, t, PT, X)) continue;
      for (const p of seen(V, t)) if (p[2] < F.FL_ZN && p[0] > 0 && p[0] < V.W && p[1] > 0 && p[1] < V.H)
        assert.fail(`${w}x${h} seed ${seed}: bird ${i} at ${(t * 1000).toFixed(0)} ms: a corner ${p[2].toFixed(3)} m from the eye on the window`);
    }
  }
});

test('flood: kinematics: air speed at most 23 m/s (a steep glide FL_STOOP, 32), each bird born outside the view, the wave in hop order, one roll a bird', () => {
  const pos = [0, 0, 0], vel = [0, 0, 0], acc = [0, 0, 0];
  for (const [w, h, d] of [[390, 844, 3], [1440, 900, 2]]) for (let seed = 0; seed < 10; seed++) {
    const V = view(w, h, d), P = F.floodPlan(seed, V, SKIES[seed % 4], link(w, h, d)), B = P.B;
    for (let i = 0; i < P.n; i++) {
      const o = i * NF, born = B[o + 27];
      if (born > 50) continue;
      const bar = B[o + 31] === F.FG.stoop ? F.FL_STOOP + 0.5 : 23;   // (the steep glide: gravity's, its wings spread, the flood's divers alone)
      for (let t = born; t < Math.min(B[o + 46], 3); t += 0.05) { F.flPath(B, o, t, pos, vel, acc); assert.ok(Math.hypot(...vel) <= bar, `seed ${seed} bird ${i} (group ${B[o + 31]}): ${Math.hypot(...vel).toFixed(1)} m/s at ${t.toFixed(2)} s`); }
      if (!F.floodAt(B, i, born, born, PT, X)) continue;
      const q = seen(V, born), inV = q.some((p) => p[2] > 0.05 && p[0] > 0 && p[0] < V.W && p[1] > 0 && p[1] < V.H);
      assert.ok(!inV, `${w}x${h} seed ${seed}: bird ${i} (group ${B[o + 31]}) born in view at ${born.toFixed(3)} s`);
    }
    const rolls = []; for (let i = 0; i < P.nFlock; i++) if (B[i * NF + 40] < 1e8) rolls.push(B[i * NF + 40]);
    assert.ok(rolls.length > P.nFlock / 3, `seed ${seed}: the wave reaches ${rolls.length} of ${P.nFlock}`);
    let prev = -1; for (let D = 0; D < 40; D += 0.5) { const t = F.floodWaveT(D, 34, 0.12); assert.ok(t > prev); prev = t; }
  }
});

test('flood: the tone: the ink birds\' (never under their night floor; the facet\'s step alone)', () => {
  for (let f = 0; f < 30; f++) for (const t0 of [0, 0.5, 0.8, 1]) {
    const x = F.floodTone(t0, 0.72, f), st = 1 + 0.06 * (2 * ((f * 0.618034) % 1) - 1);
    assert.ok(x >= 0.72 * 0.94 - 1e-9, 'under the floor');
    assert.ok(Math.abs(x - Math.max(t0, 0.72) * st) < 1e-12, 'not the ink birds\' tone');
  }
});

/* (the hub, 2026-12-10 00:21Z: the flood at the world's own pace, banked only as the world's own turns bank it, no
   steady bank of its own: the flow's birds then face this raster's stand-in pose as the world's own birds face the eye,
   and are judged on the ink birds' drawing instead: the flat share, height under a quarter of length, no higher than
   the world's own birds' plus 10 points, measured by the ink birds' pass on the flood's hand-off, BIRDS' tool. The
   sliver and edge-on bars below judge the flock and the skein) */
/* no flood bird drawn as a sliver (the hub, 2026-12-02 23:06Z): under 1.5 px wide (its stroke: 4 x the mean distance to
   its edge, less 2 samples, at 1/4 px; at 1 px over 100 px long) and over 6 px long (its longest drawn length) for
   more than 100 ms running; phone and laptop, 12 seeds. Judged on birds over 30 px long: a wing's chord is 7.3 % of its
   span, so a smaller bird face on is about 2 px or less through its wings, as the world's own are (never edge-on,
   below, judges every bird from 12 px) */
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
test('flood: no bird a sliver (phone and laptop, 12 seeds)', () => {
  for (const [w, h] of [[390, 844], [1440, 900]]) for (let seed = 0; seed < 12; seed++) {
    const V = view(w, h, 1, 7.5), P = F.floodPlan(seed, V, SKIES[seed % 4], link(w, h, 1)), run = new Map();
    for (let T = 200; T <= 1400; T += 25) {
      const t = T / 1000;
      for (let i = 0; i < P.n; i++) {
        const b = birdTris(V, P, i, t); let sl = false;
        if (P.B[i * NF + 31] < F.FG.stream && b && b.tris.length && inWindow(V, b.tris)) { const Lg = longest(b.tris); if (Lg > 30) sl = strokeWidth(b.tris, Lg > 100 ? 1 : 4) < 1.5; }   // (the flock and skein; the flow's birds judged on the ink birds' drawing, below)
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
        if (P.B[i * NF + 31] < F.FG.stream && b && b.tris.length && inWindow(V, b.tris)) {   // (the flock and skein; the flow's birds judged on the ink birds' drawing, below)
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

/* the flow (the hub, 2026-12-09 19:51Z): every bird's way converges on the link, the densest part of the flood by the
   cut is the link's quarter of the window, and no edge a wall. Phone and laptop, 12 seeds (the four skies), every
   100 ms to the cut, each bird's centre on the window:
   - no wall: no stretch of 100 CSS px along any window edge, 48 CSS px deep, holds more than FLOW_WALL of the birds in
     view at any frame with 30 or more in view (the curtain the hub rejected at 04390a7 held 34 % of them on the laptop
     and 47 % on the phone in one such stretch; this flow holds 11 % and 19 %);
   - converging: from 500 ms, of the birds moving 15 px a second or more, at least 60 % move within 60 deg of the line
     to the link (the rest come in to its side: on a phone the link is 52 px from the edge, and the flow aims 100 px
     in from it, off the edge);
   - the link's side: by the cut (1,300 ms on), of the window's six parts (its halves by its thirds) the densest is on
     the link's half (the hub, 2026-12-10 00:21Z: readability over arrival, the flood at the world's own pace need not
     reach Work, its densest part at the cut on the link's side of the window);
   - no tangle (the hub, 22:18Z: the divers piled into a tangle on "Work"): no 100 x 100 CSS px square of the window
     holds over FLOW_CLUMP (24) birds at any frame (the plan's own cap: FL_PER birds a FL_CELL px cell; the tangle at
     9f71629: 41; now 22) */
const FLOW_WALL = 0.25, FLOW_WALL_N = Number(process.env.FLOW_WALL_N || 20), FLOW_CLUMP = Number(process.env.FLOW_CLUMP || 24);
test('flood: the flow: no wall at an edge, the ways converging on the link, the densest part on its side by the cut', () => {
  const pos = [0, 0, 0], vel = [0, 0, 0], acc = [0, 0, 0], pp = [0, 0, 0], p2 = [0, 0, 0];
  let worst = 0, worstAt = '', clump = 0, clumpAt = '';
  for (const [w, h] of [[390, 844], [1440, 900]]) for (let seed = 0; seed < 12; seed++) {
    const V = view(w, h, 1, 7.5), lk = link(w, h, 1), LX = lk.x, LY = V.H - lk.y, P = F.floodPlan(seed, V, SKIES[seed % 4], lk), B = P.B;
    for (let T = 0; T <= F.FL_TC * 1000; T += 100) {
      const t = T / 1000, pts = [];
      for (let i = 0; i < P.n; i++) {
        const o = i * NF; if (t < B[o + 27] || t > B[o + 46]) continue;
        F.flPath(B, o, t, pos, vel, acc); F.flProj(V, [pos[0] - V.vc[0] * t, pos[1] - V.vc[1] * t, pos[2] - V.vc[2] * t], pp);
        if (pp[2] < 1 || pp[0] < 0 || pp[0] > V.W || pp[1] < 0 || pp[1] > V.H) continue;
        F.flPath(B, o, t + 0.02, pos, vel, acc); F.flProj(V, [pos[0] - V.vc[0] * (t + 0.02), pos[1] - V.vc[1] * (t + 0.02), pos[2] - V.vc[2] * (t + 0.02)], p2);
        pts.push([pp[0], pp[1], (p2[0] - pp[0]) / 0.02, (p2[1] - pp[1]) / 0.02]);
      }
      const n = pts.length;
      if (n >= FLOW_WALL_N) {
        const cell = new Map(), add = (k) => cell.set(k, (cell.get(k) || 0) + 1);
        for (const [x, y] of pts) for (let s = 0; s < 4; s++) {   // (100 px windows in 25 px steps)
          if (x < 48) add(`L${Math.floor(y / 25) - s}`); if (x > V.W - 48) add(`R${Math.floor(y / 25) - s}`);
          if (y < 48) add(`B${Math.floor(x / 25) - s}`); if (y > V.H - 48) add(`T${Math.floor(x / 25) - s}`);
        }
        const wall = Math.max(0, ...cell.values()) / n;
        if (wall > worst) { worst = wall; worstAt = `${w}x${h} seed ${seed} ${T} ms`; }
        assert.ok(wall <= FLOW_WALL, `${w}x${h} seed ${seed}: ${(100 * wall).toFixed(0)} % of the ${n} birds in one 100 px of an edge at ${T} ms`);
      }
      {   // no tangle (the hub, 22:18Z): no 100 x 100 CSS px of the window (in 25 px steps) holds over FLOW_CLUMP birds
        const g = new Map(), add = (k) => g.set(k, (g.get(k) || 0) + 1);
        for (const [x, y] of pts) { const cx = Math.floor(x / 25), cy = Math.floor(y / 25); for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) add(`${cx - a},${cy - b}`); }
        const most = Math.max(0, ...g.values());
        if (most > clump) { clump = most; clumpAt = `${w}x${h} seed ${seed} ${T} ms`; }
        assert.ok(most <= FLOW_CLUMP, `${w}x${h} seed ${seed}: ${most} birds in one 100 px square at ${T} ms (a tangle)`);
      }
      if (T >= 500 && n >= 10) {
        let mv = 0, tw = 0;
        for (const [x, y, vx, vy] of pts) { const s = Math.hypot(vx, vy); if (s < 15) continue; mv++; const dx = LX - x, dy = LY - y; if ((vx * dx + vy * dy) / (s * (Math.hypot(dx, dy) || 1)) > 0.5) tw++; }
        assert.ok(!mv || tw / mv >= 0.6, `${w}x${h} seed ${seed}: ${tw} of ${mv} moving birds toward the link at ${T} ms`);
      }
      if (T >= 1300) {   // (the link's side of the window: its half, the birds above the eye line over it)
        const R = [0, 0, 0, 0, 0, 0]; for (const [x, y] of pts) R[((x < V.W / 2) === (LX < V.W / 2) ? 0 : 3) + (y > V.H * 2 / 3 ? 0 : y > V.H / 3 ? 1 : 2)]++;
        assert.ok(Math.max(R[0], R[1], R[2]) >= Math.max(R[3], R[4], R[5]), `${w}x${h} seed ${seed}: the densest part not on the link's side at ${T} ms (link side top, middle, foot ${R.slice(0, 3).join(' ')}; other ${R.slice(3).join(' ')}) (the hub, 2026-12-10 00:21Z)`);
      }
    }
  }
  console.log(`# the flow: the most of the flood in one 100 px of an edge ${(100 * worst).toFixed(0)} % (${worstAt}; the bar ${100 * FLOW_WALL} %)`);
  console.log(`# no tangle: the most birds in one 100 px square ${clump} (${clumpAt}; the bar ${FLOW_CLUMP})`);
});

/* the M horizontal (the hub, 2026-12-09 20:27Z: a bird banked 80 deg, underside to the eye, draws as a thin upright
   crescent, and a stream of them read as hatching; the world's birds are seen from below or behind, their M level): in
   any frame to the cut, of the flood's birds drawn on the window (12 px long or more), at most FLOW_UPRIGHT (15 %) have
   their span (the posed bird's two farthest points on the window) within 30 deg of upright (the curtain at 04390a7: 57 %;
   the 80 deg banks at 3e25174: 36 %). Phone and laptop, 12 seeds */
const FLOW_UPRIGHT = Number(process.env.FLOW_UPRIGHT || 0.15);
test('flood: the M level: few birds drawn with their span upright', () => {
  let worst = 0, worstAt = '';
  for (const [w, h] of [[390, 844], [1440, 900]]) for (let seed = 0; seed < 12; seed++) {
    const V = view(w, h, 1, 7.5), P = F.floodPlan(seed, V, SKIES[seed % 4], link(w, h, 1));
    for (let T = 100; T <= F.FL_TC * 1000; T += 50) {
      const t = T / 1000; let n = 0, up = 0;
      for (let i = 0; i < P.n; i++) {
        const b = birdTris(V, P, i, t); if (!b || !b.tris.length || !inWindow(V, b.tris)) continue;
        const pts = b.tris.flatMap((tr) => tr.slice(0, 3)); let L = 0, A = null, B2 = null;
        for (let a = 0; a < pts.length; a++) for (let c = a + 1; c < pts.length; c++) { const d = Math.hypot(pts[a][0] - pts[c][0], pts[a][1] - pts[c][1]); if (d > L) { L = d; A = pts[a]; B2 = pts[c]; } }
        if (L < 12) continue;
        n++; if (Math.abs(A[1] - B2[1]) > Math.sqrt(3) * Math.abs(A[0] - B2[0])) up++;
      }
      if (n < 10) continue;
      if (up / n > worst) { worst = up / n; worstAt = `${w}x${h} seed ${seed} ${T} ms, ${up} of ${n}`; }
      assert.ok(up / n <= FLOW_UPRIGHT, `${w}x${h} seed ${seed}: ${up} of ${n} drawn birds with their span upright at ${T} ms`);
    }
  }
  console.log(`# the M level: at most ${(100 * worst).toFixed(0)} % of the drawn birds upright (${worstAt}; the bar ${100 * FLOW_UPRIGHT} %)`);
});

/* readable gulls, not scratches (the hub, 2026-12-10 03:25Z, at 1:1 on 95c4fa4: at the edges birds piled on each other
   into hatching, and head-on or tail-on birds drew as X shapes, zigzags and tall upright arcs; a flock of separate,
   readable gulls, fewer if need be). Phone and laptop, 12 seeds, the four skies, every 100 ms frame to the cut, of the
   birds drawn on the window (each its posed points: its drawn length the two farthest, its centre their mean):
   (a) spacing: a bird whose centre is nearer another's than 0.75 x the larger drawn length, at most FL_SPACE_BAR (2 %)
       of the bird-frames;
   (b) no head-on or tail-on: a flow bird flying under 45 deg to the eye's ray (its velocity against the line of sight),
       at most FL_AXIS_BAR (3 %) of the flow's bird-frames, and none so in two frames running;
   (c) upright spans: no bird drawn over 16 px with its span within 30 deg of upright, and at most FL_UP_BAR (5 %) of
       those 12 px or more upright in all */
const FL_SPACE_BAR = 0.02, FL_AXIS_BAR = 0.03, FL_UP_BAR = 0.05;
function readable() {
  const R = { pairs: 0, n: 0, axis: 0, nf: 0, up: 0, n12: 0, upBig: [], held: [] };
  const vel = [0, 0, 0], pos = [0, 0, 0], acc = [0, 0, 0];
  for (const [w, h] of [[390, 844], [1440, 900]]) for (let seed = 0; seed < 12; seed++) {
    const V = view(w, h, 1, 7.5), P = F.floodPlan(seed, V, SKIES[seed % 4], link(w, h, 1)), last = new Uint8Array(P.n);
    for (let T = 100; T <= F.FL_TC * 1000 + 1; T += 100) {
      const t = T / 1000, D = [], now = new Uint8Array(P.n);
      for (let i = 0; i < P.n; i++) {
        const b = birdTris(V, P, i, t); if (!b || !b.tris.length || !inWindow(V, b.tris)) continue;
        const pts = b.tris.flatMap((tr) => tr.slice(0, 3)); let L = 0, A = null, B2 = null, cx = 0, cy = 0;
        for (const p of pts) { cx += p[0]; cy += p[1]; } cx /= pts.length; cy /= pts.length;
        for (let a = 0; a < pts.length; a++) for (let c = a + 1; c < pts.length; c++) { const d = Math.hypot(pts[a][0] - pts[c][0], pts[a][1] - pts[c][1]); if (d > L) { L = d; A = pts[a]; B2 = pts[c]; } }
        D.push([cx, cy, L]);
        if (L >= 12) { R.n12++; const up = Math.abs(A[1] - B2[1]) > Math.sqrt(3) * Math.abs(A[0] - B2[0]); if (up) { R.up++; if (L > 16) R.upBig.push(`${w}x${h} seed ${seed} ${T} ms bird ${i} ${L.toFixed(0)} px`); } }
        if (P.B[i * NF + 31] >= 2) {   // (a flow bird: its velocity against the ray to it)
          F.flPath(P.B, i * NF, t, pos, vel, acc); const q = [pos[0] - V.vc[0] * t, pos[1] - V.vc[1] * t, pos[2] - V.vc[2] * t];
          const c = Math.abs(vel[0] * q[0] + vel[1] * q[1] + vel[2] * q[2]) / ((Math.hypot(...vel) * Math.hypot(...q)) || 1);
          R.nf++; if (c > Math.SQRT1_2) { R.axis++; now[i] = 1; if (last[i]) R.held.push(`${w}x${h} seed ${seed} bird ${i} ${T - 100}-${T} ms`); }
        }
      }
      last.set(now);
      for (let a = 0; a < D.length; a++) { R.n++; for (let c = 0; c < D.length; c++) if (c !== a && Math.hypot(D[a][0] - D[c][0], D[a][1] - D[c][1]) < 0.75 * Math.max(D[a][2], D[c][2])) { R.pairs++; break; } }
    }
  }
  return R;
}
let RD = null; const rd = () => RD || (RD = readable());
test('flood: readable gulls (a): spacing, no two birds drawn on each other', () => {
  const R = rd(); console.log(`# spacing: ${R.pairs} of ${R.n} bird-frames nearer another than 0.75 x the larger drawn length (${(100 * R.pairs / R.n).toFixed(2)} %; the bar ${100 * FL_SPACE_BAR} %)`);
  assert.ok(R.pairs <= FL_SPACE_BAR * R.n, `${R.pairs} of ${R.n} bird-frames crowded`);
});
test('flood: readable gulls (b): no flow bird head-on or tail-on', () => {
  const R = rd(); console.log(`# head-on or tail-on: ${R.axis} of ${R.nf} flow bird-frames under 45 deg to the eye's ray (${(100 * R.axis / R.nf).toFixed(2)} %; the bar ${100 * FL_AXIS_BAR} %)`);
  assert.ok(R.axis <= FL_AXIS_BAR * R.nf, `${R.axis} of ${R.nf} flow bird-frames head-on or tail-on`);
  assert.equal(R.held.length, 0, `held head-on or tail-on over two frames running (the plan turns away any held over 50 ms): ${R.held.slice(0, 5).join('; ')}`);
});
test('flood: readable gulls (c): no upright span over 16 px; few upright in all', () => {
  const R = rd(); console.log(`# upright: ${R.up} of ${R.n12} bird-frames 12 px or more (${(100 * R.up / R.n12).toFixed(2)} %; the bar ${100 * FL_UP_BAR} %); over 16 px: ${R.upBig.length}`);
  assert.equal(R.upBig.length, 0, `upright over 16 px: ${R.upBig.slice(0, 5).join('; ')}`);
  assert.ok(R.up <= FL_UP_BAR * R.n12, `${R.up} of ${R.n12} upright`);
});

/* the M drawn (the hub, 2026-12-09 22:47Z: at 4380342 almost every bird was a flat dash, its wings flat in a glide and
   seen side on from near the eye's height): its causes, on the plan (the drawn shape is the ink birds' pass's, whose
   glide is flatter than this raster's stand-in pose: its own measure belongs to its drawing, the sim or the gate):
   - beating: every flock and flow bird beats 65 % of its bout or more (its glides short), none glides on for good
     before the cut;
   - seen from below: every flow bird in view to 1 s is 4 deg or more above the eye line, and from 500 ms to 1 s half
     the flood's birds in view are 8 deg or more above it; in the last 400 ms the front comes down below the name toward
     the link (the hub, 00:16Z), never under 3 deg below the eye line. Phone and laptop, 12 seeds */
test('flood: the M drawn: beating, and seen from below', () => {
  const pos = [0, 0, 0], vel = [0, 0, 0], acc = [0, 0, 0];
  let lowest = 90, lowAt = '', medLow = 90, medAt = '';
  for (const [w, h] of [[390, 844], [1440, 900]]) for (let seed = 0; seed < 12; seed++) {
    const V = view(w, h, 1, 7.5), P = F.floodPlan(seed, V, SKIES[seed % 4], link(w, h, 1)), B = P.B;
    for (let i = 0; i < P.n; i++) {
      const o = i * NF, g = B[o + 31];
      if (g === F.FG.other) continue;   // (the skein's own beat: continuous)
      const bout = B[o + 34], flap = B[o + 35];
      assert.ok(bout === 0 ? flap >= 0.99 : flap >= 0.649, `${w}x${h} seed ${seed}: bird ${i} (group ${g}) beats ${(100 * flap).toFixed(0)} % of its bout`);
      assert.ok(B[o + 36] > F.FL_TC, `${w}x${h} seed ${seed}: bird ${i} (group ${g}) glides on for good from ${B[o + 36].toFixed(2)} s`);
    }
    for (let T = 0; T <= F.FL_TC * 1000; T += 100) {
      const t = T / 1000, el = [];
      for (let i = 0; i < P.n; i++) {
        const o = i * NF; if (t < B[o + 27] || t > B[o + 46]) continue;
        F.flPath(B, o, t, pos, vel, acc); const q = [pos[0] - V.vc[0] * t, pos[1] - V.vc[1] * t, pos[2] - V.vc[2] * t], pp = [0, 0, 0]; F.flProj(V, q, pp);
        if (pp[2] < 1 || pp[0] < 0 || pp[0] > V.W || pp[1] < 0 || pp[1] > V.H) continue;
        const e = Math.asin(q[1] / Math.hypot(...q)) * 180 / Math.PI; el.push(e);
        if (B[o + 31] >= F.FG.stream) { if (e < lowest) { lowest = e; lowAt = `${w}x${h} seed ${seed} bird ${i} ${T} ms`; } assert.ok(e >= (T < 1000 ? 3.9 : -3.1), `${w}x${h} seed ${seed}: flow bird ${i} ${e.toFixed(1)} deg above the eye line at ${T} ms`); }
      }
      if (T < 500 || T >= 1000 || el.length < 10) continue;
      el.sort((a, b2) => a - b2); const med = el[Math.floor(el.length / 2)];
      if (med < medLow) { medLow = med; medAt = `${w}x${h} seed ${seed} ${T} ms`; }
      assert.ok(med >= 8, `${w}x${h} seed ${seed}: half the birds under ${med.toFixed(1)} deg above the eye line at ${T} ms`);
    }
  }
  console.log(`# the M drawn: the lowest flow bird ${lowest.toFixed(1)} deg above the eye line (${lowAt}); the lowest median ${medLow.toFixed(1)} deg (${medAt})`);
});
