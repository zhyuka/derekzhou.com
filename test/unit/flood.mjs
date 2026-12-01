// test/unit/flood.mjs: the flood's lattice (245-flood.js): the settled gulls' flare outline from the wing model as it
// ships, each window's lattice proved by the period-cell test (1/4 device px, eroded 1 px + the jitter), and the seeded
// frames rasterised: no pixel centre of 12 windows x 500 seeds is less than 1 device px inside a bird
// plant: {"file": "src/birds/inkbirds/245-flood.js", "find": "return best[1] - best[0] > 2 * e ? [best[0] + e, best[1] - e] : null;", "with": "return best[1] - best[0] > 2 * e ? [best[0], best[1] + 3 * e] : null;", "why": "the band taken wider than the birds cover (a gap between rows)"}
import { test, assert, fs, path, vm, ROOT } from '../unit-lib.mjs';

const ctx = { Math, Float64Array, Float32Array, Int32Array, Uint8Array, Object, Array, JSON };
ctx.self = ctx; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['model', 'facetform', 'facetpose', 'wingmodel', 'labbird']) vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/birds/model', f + '.js'), 'utf8'), ctx);
const LB = ctx.LABBIRD(ctx.FACETFORM, ctx.FACETPOSE, ctx.WINGMODEL, ctx.WINGMODEL_DATA);
const SRC = fs.readFileSync(path.join(ROOT, 'src/birds/inkbirds/245-flood.js'), 'utf8');
const F = vm.runInThisContext('(function () {\n' + SRC + '\n  return { sil: floodSilOf, flBand: floodBand, lattice: floodLattice, settled: floodSettled, ERODE: FL_ERODE, NMAX: FL_NMAX, NV: FL_NV };\n})')();
const S = F.sil(LB);

// 320x568@2 to 3440x1440@1, both orientations (CSS px, device px a CSS px); the name's line a little above the middle
const VIEWS = [[320, 568, 2], [568, 320, 2], [375, 667, 2], [390, 844, 3], [844, 390, 3], [430, 932, 3], [768, 1024, 2],
  [1024, 768, 2], [1280, 720, 1], [1440, 900, 2], [1920, 1080, 1], [3440, 1440, 1]];
const SEEDS = Number(process.env.FLOOD_SEEDS || 500);
const AIM = 40;   // (the settled N + C birds: 37 on a laptop, 33 on a phone, give or take the window)

// a bird's triangles on the window (device px, y down), each with its edge coefficients and box
function tris(b) {
  const T = [];
  for (let t = 0; t < S.n; t++) {
    const p = [0, 1, 2].map((e) => { const i = S.tri[3 * t + e]; return [b.x + S.x[i] * b.s, b.y - S.y[i] * b.s]; });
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

test('flood: the flare outline is the wing model\'s gull, wings spread', () => {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < 46; i++) { lo = Math.min(lo, S.x[i]); hi = Math.max(hi, S.x[i]); }
  assert.equal(S.n, 58);
  assert.ok(hi - lo > 0.98 && hi - lo < 1.0001, 'the span: ' + (hi - lo));
});

const LATS = new Map();
test('flood: every window has a lattice within the caps, proved by the period-cell test', () => {
  for (const [w, h, dpr] of VIEWS) {
    const W = w * dpr, H = h * dpr, ny = Math.round(H * 0.45), L = F.lattice(S, W, H, ny, AIM);
    assert.ok(L, `${w}x${h}@${dpr}: no lattice of at most ${AIM} birds`);
    assert.ok(L.n <= F.NMAX && L.n * F.NV <= 70000);
    LATS.set(`${w}x${h}@${dpr}`, { L, W, H, ny });
    console.log(`  ${w}x${h}@${dpr}: ${L.n} birds, span ${(L.s / W).toFixed(2)} windows, rows ${L.flUp}+${L.flDn}, band ${L.step.toFixed(1)} px`);
  }
});

test(`flood: no pixel centre less than 1 device px inside a bird, ${VIEWS.length} windows x ${SEEDS} seeds`, () => {
  for (const [k, { L, W, H, ny }] of LATS) for (let seed = 0; seed < SEEDS; seed++) {
    const B = F.settled(seed, L, W, ny), BT = B.map(tris);
    // the seams (each row's band edges, where a gap would open) every device px across, and a sparse sweep of the rest
    const ys = new Set();
    for (const b of B) for (const yy of [b.y - L.flBand[1], b.y - L.flBand[0]]) for (const d of [-1, 0, 1]) { const y = Math.floor(yy) + d + 0.5; if (y > 0 && y < H) ys.add(y); }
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
