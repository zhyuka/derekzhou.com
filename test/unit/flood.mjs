// test/unit/flood.mjs: the flood (245-flood.js): the settled gulls' flare outline from the wing model as it ships; the
// band a row of them covers (the period-cell test, 1/36000 span) is FL_BAND, the outline's top FL_YMAX; every window's
// lattice within the caps; the plans' seeded frames rasterised at the cover: no pixel centre of 12 windows x 500 seeds
// is less than 1 device px inside a bird; the plan within its caps, every bird born beyond the window's edge
// plant: {"file": "src/birds/inkbirds/245-flood.js", "find": "var lo = FL_BAND[0] * s + e, hi = FL_BAND[1] * s - e, step = hi - lo;", "with": "var lo = FL_BAND[0] * s + e, hi = FL_BAND[1] * s + 3 * e, step = hi - lo;", "why": "the band taken wider than the birds cover (a gap between rows)"}
import { test, assert, fs, path, vm, ROOT } from '../unit-lib.mjs';

const ctx = { Math, Float64Array, Float32Array, Int32Array, Uint8Array, Object, Array, JSON };
ctx.self = ctx; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['model', 'facetform', 'facetpose', 'wingmodel', 'labbird']) vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/birds/model', f + '.js'), 'utf8'), ctx);
const LB = ctx.LABBIRD(ctx.FACETFORM, ctx.FACETPOSE, ctx.WINGMODEL, ctx.WINGMODEL_DATA);
const SRC = fs.readFileSync(path.join(ROOT, 'src/birds/inkbirds/245-flood.js'), 'utf8');
const PURE = SRC.slice(0, SRC.indexOf('  /* ---------------- the flood: its pass'));   // (the planner: no GL, no host)
const F = vm.runInThisContext('(function () {\n' + PURE + '\n  return { sil: floodSilOf, bandSpans: floodBandSpans, lattice: floodLattice, settled: floodSettled, rnd: floodRnd, plan: floodPlan, bez: floodBez,\n' +
  '    BAND: FL_BAND, YMAX: FL_YMAX, ERODE: FL_ERODE, NMAX: FL_NMAX, NV: FL_NV, COVER: FL_COVER };\n})')();
const S = F.sil(LB);

// 320x568@2 to 3440x1440@1, both orientations (CSS px, device px a CSS px); the name's line a little above the middle
const VIEWS = [[320, 568, 2], [568, 320, 2], [375, 667, 2], [390, 844, 3], [844, 390, 3], [430, 932, 3], [768, 1024, 2],
  [1024, 768, 2], [1280, 720, 1], [1440, 900, 2], [1920, 1080, 1], [3440, 1440, 1]];
const SEEDS = Number(process.env.FLOOD_SEEDS || 500);
const AIM = 40;   // (the settled birds: the plan's aim)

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

test('flood: the plan: at most 400 birds and 70k vertices, each born beyond the window, the settled home at the cover', () => {
  for (const [k, { W, H, dpr }] of LATS) for (let seed = 0; seed < 20; seed++) {
    const P = F.plan(seed, W, H, dpr, { x: W * 0.3, y: Math.round(H * 0.45) }, { x: W * 0.05, y: H * 0.95 });
    assert.ok(P && P.n <= F.NMAX && P.n * F.NV <= 70000, k + ': ' + (P && P.n));
    for (let i = 0; i < P.n; i++) {
      const q = P.inst.subarray(i * 16, i * 16 + 16), x0 = q[0], y0 = q[1], s0 = q[4], r = 0.55 * s0;
      const out = x0 + r <= 0 || x0 - r >= W || y0 + F.YMAX * s0 <= 0 || y0 - F.YMAX * s0 >= H;
      assert.ok(out, `${k} seed ${seed}: bird ${i} born on the window (${x0.toFixed(0)}, ${y0.toFixed(0)}, span ${s0.toFixed(0)})`);
    }
    assert.equal(P.settled, P.L.n);
  }
});
