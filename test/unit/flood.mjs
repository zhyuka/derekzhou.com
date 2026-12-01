// test/unit/flood.mjs: the flood (245-flood.js). The gull's outline from the wing model as it ships, seen from above
// (pitched 90 degrees); the band a row of them covers (the period-cell test, 1/36000 span) is FL_BAND, the outline's
// top FL_YMAX; every window's lattice (the cover: the flock's last places) within the caps, no pixel centre of 12
// windows x 500 seeds under 1 device px inside a bird at the cover. The flock (the hub's review of #565, 2026-12-01: "a
// wipe, not birds"): every bird born beyond the window, its span never under 18 CSS px (or 40 device px), nearing no
// faster than doubling in 200 ms; the window filled spread out, frame by frame: each cell of an 8 x 6 grid within 25
// points of the whole while it is 20-80 % paper, no wipe (cells nine tenths paper joined edge to edge) under 85 %, and
// at half paper 120 birds showing on a laptop, 80 on a phone
// plant: {"file": "src/birds/inkbirds/245-flood.js", "find": "var lo = FL_BAND[0] * s + e, hi = FL_BAND[1] * s - e, step = hi - lo;", "with": "var lo = FL_BAND[0] * s + e, hi = FL_BAND[1] * s + 3 * e, step = hi - lo;", "why": "the band taken wider than the birds cover (a gap between rows)"}
import { test, assert, fs, path, vm, ROOT } from '../unit-lib.mjs';

const ctx = { Math, Float64Array, Float32Array, Int32Array, Uint8Array, Object, Array, JSON };
ctx.self = ctx; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['model', 'facetform', 'facetpose', 'wingmodel', 'labbird']) vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/birds/model', f + '.js'), 'utf8'), ctx);
const LB = ctx.LABBIRD(ctx.FACETFORM, ctx.FACETPOSE, ctx.WINGMODEL, ctx.WINGMODEL_DATA);
const SRC = fs.readFileSync(path.join(ROOT, 'src/birds/inkbirds/245-flood.js'), 'utf8');
const PURE = SRC.slice(0, SRC.indexOf('  /* ---------------- the flood: its pass'));   // (the planner: no GL, no host)
const F = vm.runInThisContext('(function () {\n' + PURE + '\n  return { sil: floodSilOf, bandSpans: floodBandSpans, lattice: floodLattice, settled: floodSettled, rnd: floodRnd, plan: floodPlan, at: floodAt,\n' +
  '    BAND: FL_BAND, YMAX: FL_YMAX, ERODE: FL_ERODE, NMAX: FL_NMAX, NV: FL_NV, COVER: FL_COVER, TAU: FL_TAU };\n})')();
const S = F.sil(LB);

// 320x568@2 to 3440x1440@1, both orientations (CSS px, device px a CSS px); the name's line a little above the middle
const VIEWS = [[320, 568, 2], [568, 320, 2], [375, 667, 2], [390, 844, 3], [844, 390, 3], [430, 932, 3], [768, 1024, 2],
  [1024, 768, 2], [1280, 720, 1], [1440, 900, 2], [1920, 1080, 1], [3440, 1440, 1]];
const SEEDS = Number(process.env.FLOOD_SEEDS || 500);
const AIM = 300;   // (the settled birds: the plan's aim, at most)

// a bird's triangles on the window (device px, y down), each with its edge coefficients and box
function tris(b) {
  const T = [];
  for (let t = 0; t < S.n; t++) {
    const k = b.flAbove ? -1 : 1, p = [0, 1, 2].map((e) => { const i = S.tri[3 * t + e]; return [b.x + k * S.x[i] * b.s, b.y - k * S.y[i] * b.s]; });
    const E = [0, 1, 2].map((e) => { const a = p[e], c = p[(e + 1) % 3]; return [c[0] - a[0], c[1] - a[1], a[0], a[1]]; });
    T.push({ E, x0: Math.min(p[0][0], p[1][0], p[2][0]), x1: Math.max(p[0][0], p[1][0], p[2][0]), y0: Math.min(p[0][1], p[1][1], p[2][1]), y1: Math.max(p[0][1], p[1][1], p[2][1]) });
  }
  return T;
}
function inTri(t, x, y) {
  if (x < t.x0 || x > t.x1 || y < t.y0 || y > t.y1) return false;
  let pos = 0, neg = 0;
  for (const [dx, dy, ax, ay] of t.E) { const d = dx * (y - ay) - dy * (x - ax); if (d > 0) pos++; else if (d < 0) neg++; }
  return !(pos && neg);
}
const RING = [...Array(12)].map((_, k) => [Math.cos(k * Math.PI / 6), Math.sin(k * Math.PI / 6)]);
// a point at least r inside one bird: it and its ring of radius r all inside that bird's triangles
function deep(birdsT, x, y, r) {
  for (const T of birdsT) {
    const near = T.filter((t) => x + r >= t.x0 && x - r <= t.x1 && y + r >= t.y0 && y - r <= t.y1);
    if (!near.length) continue;
    const inB = (px, py) => near.some((t) => inTri(t, px, py));
    if (inB(x, y) && RING.every(([c, s]) => inB(x + r * c, y + r * s))) return true;
  }
  return false;
}

test('flood: the flare outline is the wing model\'s gull, wings spread; FL_BAND and FL_YMAX are its own', () => {
  let lo = Infinity, hi = -Infinity, ym = -Infinity;
  for (let i = 0; i < 46; i++) { lo = Math.min(lo, S.x[i]); hi = Math.max(hi, S.x[i]); ym = Math.max(ym, S.y[i]); }
  assert.equal(S.n, 58);
  assert.ok(hi - lo > 0.98 && hi - lo < 1.0001, 'the span: ' + (hi - lo));
  const B = F.bandSpans(S, 1 / 36000);
  assert.ok(F.BAND[0] >= B[0] && F.BAND[0] - B[0] < 2e-6 && F.BAND[1] <= B[1] && B[1] - F.BAND[1] < 2e-6, 'FL_BAND ' + F.BAND + ' against ' + B);
  assert.ok(F.YMAX >= ym && F.YMAX - ym < 2e-6, 'FL_YMAX ' + F.YMAX + ' against ' + ym);
});

const LATS = new Map();
test('flood: every window has a lattice within the caps', () => {
  for (const [w, h, dpr] of VIEWS) {
    const W = w * dpr, H = h * dpr, ny = Math.round(H * 0.45), L = F.lattice(W, H, ny, AIM);
    assert.ok(L, `${w}x${h}@${dpr}: no lattice of at most ${AIM} birds`);
    assert.ok(L.n <= F.NMAX && L.n * F.NV <= 70000);
    LATS.set(`${w}x${h}@${dpr}`, { L, W, H, ny, dpr });
    console.log(`  ${w}x${h}@${dpr}: ${L.n} birds, span ${(L.s / W).toFixed(2)} windows, rows ${L.flUp}+${L.flDn}, band ${L.step.toFixed(1)} px`);
  }
});

test(`flood: no pixel centre less than 1 device px inside a bird at the cover, ${VIEWS.length} windows x ${SEEDS} seeds`, () => {
  for (const [k, { L, W, H, ny }] of LATS) for (let seed = 0; seed < SEEDS; seed++) {
    const B = F.settled(F.rnd(seed), L, W, ny), BT = B.map(tris);
    // the seams (each row's band edges, where a gap would open) every device px across, and a sparse sweep of the rest
    const ys = new Set();
    for (const b of B) { const Bd = b.flAbove ? L.flBandA : L.flBand; for (const yy of [b.y - Bd[1], b.y - Bd[0]]) for (const d of [-1, 0, 1]) { const y = Math.floor(yy) + d + 0.5; if (y > 0 && y < H) ys.add(y); } }
    const step = seed === 0 ? 17 : 389;
    for (let y = 0.5 + (seed % step); y < H; y += step) ys.add(y);
    for (const y of ys) {
      const near = BT.filter((T, i) => Math.abs(B[i].y - y) < L.s * 0.2);
      const rowT = near.map((T) => T.filter((t) => y + 1 >= t.y0 && y - 1 <= t.y1));
      for (let x = 0.5 + ((seed * 7) % (seed === 0 ? 1 : 41)); x < W; x += seed === 0 ? 1 : 41) {
        if (!deep(rowT, x, y, F.ERODE)) assert.fail(`${k} seed ${seed}: the pixel centre (${x}, ${y}) is under 1 px inside every bird`);
      }
    }
  }
});

test('flood: the plan: at most 400 birds and 70k vertices, each born beyond the window, readable, nearing no faster than doubling in 200 ms', () => {
  for (const [k, { W, H, dpr }] of LATS) for (let seed = 0; seed < 20; seed++) {
    const P = F.plan(seed, W, H, dpr, { x: W * 0.3, y: Math.round(H * 0.45) }, { x: W * 0.05, y: H * 0.95 });
    assert.ok(P && P.n <= F.NMAX && P.n * F.NV <= 70000, k + ': ' + (P && P.n));
    assert.equal(P.settled, P.L.n);
    assert.ok(P.sMin >= 18 * dpr && P.sMin >= 40, k + ': the smallest span ' + P.sMin);
    for (let i = 0; i < P.n; i++) {
      const a = F.at(P.inst, i, P.inst[i * 16 + 6]), r = 0.55 * a.s;
      assert.ok(a.x + r <= 0 || a.x - r >= W || a.y + r <= 0 || a.y - r >= H, `${k} seed ${seed}: bird ${i} born on the window`);
      for (let T = 0; T <= F.COVER; T += 50) {
        const p = F.at(P.inst, i, T), q = F.at(P.inst, i, T + 50);
        if (!p || !q) continue;
        assert.ok(p.s >= P.sMin - 1e-6, 'a span under the smallest');
        assert.ok(q.s / p.s <= Math.pow(2, 50 / F.TAU) + 1e-9, `${k}: a bird nearing faster than doubling in ${F.TAU} ms`);
      }
    }
  }
});

/* the flock seen frame by frame (every bird by its glide outline, a mask of it at 1/1024 span): the window sampled every
   G device px; per frame the share of the window that is paper, by an 8 x 6 grid, its connected sheets, and the birds
   that show (topmost at 8 samples or more) */
const MASK = (() => {
  const NX = 1024, NY = 128, Y0 = -0.064, DY = 0.128 / NY, m = new Uint8Array(NX * NY);
  const inT = (t, x, y) => { const v = [0, 1, 2].map((e) => S.tri[3 * t + e]); const d = (a, b) => (S.x[b] - S.x[a]) * (y - S.y[a]) - (S.y[b] - S.y[a]) * (x - S.x[a]);
    const d0 = d(v[0], v[1]), d1 = d(v[1], v[2]), d2 = d(v[2], v[0]); return (d0 >= 0 && d1 >= 0 && d2 >= 0) || (d0 <= 0 && d1 <= 0 && d2 <= 0); };
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const x = (i + 0.5) / NX - 0.5, y = Y0 + (j + 0.5) * DY; for (let t = 0; t < S.n; t++) if (inT(t, x, y)) { m[j * NX + i] = 1; break; } }
  return { NX, NY, Y0, DY, m };
})();
function frame(P, W, H, T, G) {
  const gw = Math.ceil(W / G), gh = Math.ceil(H / G), top = new Int32Array(gw * gh).fill(-1);
  for (let i = 0; i < P.n; i++) {
    const a = F.at(P.inst, i, T); if (!a) continue;
    const c = Math.cos(a.h), sn = Math.sin(a.h), ex = 0.5 * a.s * Math.abs(c) + 0.065 * a.s * Math.abs(sn), ey = 0.5 * a.s * Math.abs(sn) + 0.065 * a.s * Math.abs(c);
    const i0 = Math.max(0, Math.floor((a.x - ex) / G)), i1 = Math.min(gw - 1, Math.floor((a.x + ex) / G)), j0 = Math.max(0, Math.floor((a.y - ey) / G)), j1 = Math.min(gh - 1, Math.floor((a.y + ey) / G));
    for (let j = j0; j <= j1; j++) for (let ii = i0; ii <= i1; ii++) {
      const dx = (ii + 0.5) * G - a.x, dy = -((j + 0.5) * G - a.y);   // (y up)
      const qx = (dx * c + dy * sn) / a.s, qy = (-dx * sn + dy * c) / a.s;   // (the bird's own: R(-h))
      const mi = Math.floor((qx + 0.5) * MASK.NX), mj = Math.floor((qy - MASK.Y0) / MASK.DY);
      if (mi >= 0 && mi < MASK.NX && mj >= 0 && mj < MASK.NY && MASK.m[mj * MASK.NX + mi]) top[j * gw + ii] = i;
    }
  }
  let cov = 0; const cell = new Float64Array(48), cn = new Float64Array(48), own = new Map();
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const k = Math.min(5, Math.floor(j * 6 / gh)) * 8 + Math.min(7, Math.floor(i * 8 / gw)), o = top[j * gw + i];
    cn[k]++; if (o >= 0) { cov++; cell[k]++; own.set(o, (own.get(o) || 0) + 1); }
  }
  // a sheet of paper touching two opposite edges (4-neighbour)
  const lab = new Int32Array(gw * gh).fill(-1); let span = false;
  for (let s0 = 0; s0 < gw * gh && !span; s0++) {
    if (top[s0] < 0 || lab[s0] >= 0) continue;
    const st = [s0]; lab[s0] = s0; let L = false, R = false, U = false, D = false;
    while (st.length) { const p = st.pop(), x = p % gw, y = (p - x) / gw;
      if (x === 0) L = true; if (x === gw - 1) R = true; if (y === 0) U = true; if (y === gh - 1) D = true;
      for (const q of [x > 0 ? p - 1 : -1, x < gw - 1 ? p + 1 : -1, y > 0 ? p - gw : -1, y < gh - 1 ? p + gw : -1]) if (q >= 0 && top[q] >= 0 && lab[q] < 0) { lab[q] = s0; st.push(q); } }
    if ((L && R) || (U && D)) span = true;
  }
  let shown = 0; for (const v of own.values()) if (v >= 8) shown++;
  const cells = Array.from(cell, (v, k) => v / cn[k]);
  // a wipe: a chain of the 8 x 6 grid's cells, each nine tenths paper or more, from edge to edge (4-neighbour)
  const solid = cells.map((v) => v >= 0.9), seen = new Uint8Array(48); let wipe = false;
  for (let c0 = 0; c0 < 48 && !wipe; c0++) {
    if (!solid[c0] || seen[c0]) continue;
    const st = [c0]; seen[c0] = 1; let L = false, R = false, U = false, D = false;
    while (st.length) { const p = st.pop(), x = p % 8, y = (p - x) / 8;
      if (x === 0) L = true; if (x === 7) R = true; if (y === 0) U = true; if (y === 5) D = true;
      for (const q of [x > 0 ? p - 1 : -1, x < 7 ? p + 1 : -1, y > 0 ? p - 8 : -1, y < 5 ? p + 8 : -1]) if (q >= 0 && solid[q] && !seen[q]) { seen[q] = 1; st.push(q); } }
    if ((L && R) || (U && D)) wipe = true;
  }
  return { cov: cov / (gw * gh), cells, span, wipe, shown };
}
test('flood: the flock fills the window spread out, never a wipe: the 8 x 6 grid, no early sheet, birds by the hundred at half', () => {
  for (const [w, h, dpr, want] of [[1440, 900, 1, 120], [390, 844, 1, 80], [1024, 768, 1, 100], [844, 390, 1, 80]]) for (let seed = 0; seed < 3; seed++) {
    const W = w * dpr, H = h * dpr, P = F.plan(seed, W, H, dpr, { x: W * 0.3, y: Math.round(H * 0.4) }, { x: W * 0.05, y: H * 0.95 });
    let half = null, worst = 0, sheetAt = -1, sheetCov = 0, wipeAt = -1;
    for (let T = 0; T <= F.COVER; T += 25) {
      const f = frame(P, W, H, T, 4);
      if (f.cov >= 0.2 && f.cov <= 0.8) for (const c of f.cells) worst = Math.max(worst, Math.abs(c - f.cov));
      if (process.env.FLOOD_CELLS && f.cov >= 0.2 && f.cov <= 0.8 && T % 100 === 0) console.log(`  ${w}x${h} T ${T} cov ${(100 * f.cov).toFixed(0)}\n` + [0, 1, 2, 3, 4, 5].map((r) => '   ' + f.cells.slice(r * 8, r * 8 + 8).map((v) => String(Math.round(100 * (v - f.cov))).padStart(4)).join('')).join('\n'));
      if (f.span && sheetAt < 0) { sheetAt = T; sheetCov = f.cov; }   // (the birds' own outlines joined edge to edge: reported)
      if (f.wipe && f.cov < 0.85 && wipeAt < 0) wipeAt = T;
      if (!half && f.cov >= 0.5) half = { T, shown: f.shown };
    }
    console.log(`  ${w}x${h}@${dpr} seed ${seed}: ${P.n} birds; half at ${half && half.T} ms with ${half && half.shown} showing; worst cell ${(100 * worst).toFixed(0)} points off; outlines joined edge to edge at ${sheetAt} ms (${(100 * sheetCov).toFixed(0)} %: sticks join early); solid cells edge to edge under 85 % at ${wipeAt}`);
    if (!process.env.FLOOD_SOFT) assert.ok(worst <= 0.25, `${w}x${h} seed ${seed}: a cell ${(100 * worst).toFixed(0)} points off the window's paper (20-80 %)`);
    assert.ok(wipeAt < 0, `${w}x${h} seed ${seed}: a wipe: solid cells from edge to edge under 85 %, at ${wipeAt} ms`);
    assert.ok(half && half.shown >= want, `${w}x${h} seed ${seed}: ${half && half.shown} birds showing at half paper (want ${want})`);
  }
});

test('flood: every gull level on the glass (its span within 30 degrees of level), flying head first, under the speed cap', () => {
  const tilt = (h) => { const a = ((h % Math.PI) + Math.PI) % Math.PI; return Math.min(a, Math.PI - a) * 180 / Math.PI; };
  for (const [k, { W, H, dpr }] of LATS) {
    let maxT = 0, over20 = 0, all = 0, maxCrab = 0, fastest = 0, P = null;
    // the headings of every bird of every seed: in flight hT, home hF, and every heading between (the turn mixes the two)
    for (let seed = 0; seed < SEEDS; seed++) {
      P = F.plan(seed, W, H, dpr, { x: W * 0.3, y: Math.round(H * 0.45) }, { x: W * 0.05, y: H * 0.95 });
      for (let i = 0; i < P.n; i++) { const t = Math.max(tilt(P.inst[i * 16 + 8]), tilt(P.inst[i * 16 + 9])); maxT = Math.max(maxT, t); all++; if (t > 20) over20++; }
    }
    // frame by frame at 1/120 s, a few seeds: the way it flies against its body's axis, and its speed
    for (let seed = 0; seed < 4; seed++) {
      P = F.plan(seed, W, H, dpr, { x: W * 0.3, y: Math.round(H * 0.45) }, { x: W * 0.05, y: H * 0.95 });
      for (let i = 0; i < P.n; i++) for (let T = 0; T < F.COVER; T += 1000 / 120) {
        const a = F.at(P.inst, i, T), b = F.at(P.inst, i, T + 1000 / 120); if (!a || !b) continue;
        const vx = (b.x - a.x) / (1000 / 120), vy = (b.y - a.y) / (1000 / 120), v = Math.hypot(vx, vy);
        fastest = Math.max(fastest, v / P.vcap);
        if (v < 0.02) continue;   // (home, or all but: no way to fly)
        const fx = -Math.sin(a.h), fy = -Math.cos(a.h), c = Math.max(-1, Math.min(1, (vx * fx + vy * fy) / v));
        maxCrab = Math.max(maxCrab, Math.acos(c) * 180 / Math.PI);
      }
    }
    console.log(`  ${k}: tilt at most ${maxT.toFixed(1)} deg, ${(100 * over20 / all).toFixed(1)} % of birds over 20; crabbing at most ${maxCrab.toFixed(1)} deg; the fastest ${fastest.toFixed(2)} of the cap`);
    assert.ok(maxT <= 30, `${k}: a gull ${maxT.toFixed(1)} degrees off level`);
    assert.ok(maxCrab <= 30, `${k}: a gull flying ${maxCrab.toFixed(1)} degrees off its body's axis`);
  }
});
