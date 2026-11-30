// test/unit/flood.mjs: the flood's planner (245-flood.js), a pure function of seed, window and camera: no hole in the
// paper at the cover frame on 12 windows x 500 seeds, the coverage on its curve, every bird within the speed and count caps
// plant: {"file": "src/birds/inkbirds/245-flood.js", "find": "var FL_D = 0.8, FL_J = 0.1,", "with": "var FL_D = 0.95, FL_J = 0.1,", "why": "the lattice opened past the sheets' reach (holes in the paper)"}
import { test, assert, fs, path, vm, ROOT } from '../unit-lib.mjs';

const SRC = fs.readFileSync(path.join(ROOT, 'src/birds/inkbirds/245-flood.js'), 'utf8');
const F = vm.runInThisContext('(function () {\n' + SRC + '\n  return { plan: floodPlan, at: floodAt, curve: floodCurve, COVER: FL_COVER, WHITE: FL_WHITE, NMAX: FL_NMAX, VMAX: FL_VMAX };\n})')();

const VIEWS = [[320, 568], [375, 667], [390, 844], [430, 932], [768, 1024], [820, 1180], [1024, 768], [1280, 720],
  [1366, 768], [1440, 900], [1920, 1080], [2560, 1440]];
const SEEDS = Number(process.env.FLOOD_SEEDS || 500);
const camOf = (seed) => ({ wind: ((seed * 2654435761) >>> 0) / 4294967296 * 2 * Math.PI });

// the window sampled on a grid of step hs: a sample within (r - hs/sqrt2) of a disc's centre proves the whole cell about it
// covered by that disc, so no hole of any size slips between the samples
function holes(P, t, w, h) {
  const live = P.birds.map((b) => F.at(b, P.R, t)).filter((a) => a && a.r > 0);
  const cell = 2 * P.R, gw = Math.ceil((w + 2 * cell) / cell), grid = new Map();
  for (const a of live) {
    const k = Math.floor((a.x + cell) / cell) + gw * Math.floor((a.y + cell) / cell);
    (grid.get(k) || grid.set(k, []).get(k)).push(a);
  }
  const hs = Math.max(2, Math.floor(0.1 * P.R * Math.SQRT2)), m = hs / Math.SQRT2;
  let n = 0, all = 0;
  for (let y = hs / 2; y < h; y += hs) for (let x = hs / 2; x < w; x += hs) {
    all++;
    const ci = Math.floor((x + cell) / cell), cj = Math.floor((y + cell) / cell);
    let ok = false;
    for (let dj = -1; dj <= 1 && !ok; dj++) for (let di = -1; di <= 1 && !ok; di++) {
      const L = grid.get(ci + di + gw * (cj + dj));
      if (L) for (const a of L) { const r = a.r - m; if (r > 0 && (x - a.x) ** 2 + (y - a.y) ** 2 <= r * r) { ok = true; break; } }
    }
    if (!ok) n++;
  }
  return { n, all };
}
// the share covered (any disc over the sample, no margin)
function coverage(P, t, w, h, hs = 12) {
  const live = P.birds.map((b) => F.at(b, P.R, t)).filter((a) => a && a.r > 0);
  let c = 0, all = 0;
  for (let y = hs / 2; y < h; y += hs) for (let x = hs / 2; x < w; x += hs) {
    all++;
    for (const a of live) if ((x - a.x) ** 2 + (y - a.y) ** 2 <= a.r * a.r) { c++; break; }
  }
  return c / all;
}

test('flood: the same seed, window and camera give the same birds, number for number', () => {
  const a = F.plan(7, 390, 844, { wind: 1 }), b = F.plan(7, 390, 844, { wind: 1 });
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.birds[0], F.plan(8, 390, 844, { wind: 1 }).birds[0]);
});

test(`flood: no hole in the paper at the cover frame, ${VIEWS.length} windows x ${SEEDS} seeds`, () => {
  for (const [w, h] of VIEWS) for (let s = 0; s < SEEDS; s++) {
    const P = F.plan(s, w, h, camOf(s));
    assert.ok(P.birds.every((b) => b.open <= F.COVER + 1e-9), 'every sheet open by the cover frame');
    const H = holes(P, F.COVER, w, h);
    assert.equal(H.n, 0, `${w}x${h} seed ${s}: ${H.n} of ${H.all} samples bare at the cover frame`);
  }
});

test('flood: the caps: at most FL_NMAX birds, none faster than FL_VMAX diagonals a second, none made on the window', () => {
  for (const [w, h] of VIEWS) for (let s = 0; s < 40; s++) {
    const P = F.plan(s, w, h, camOf(s));
    assert.ok(P.n <= F.NMAX, `${w}x${h}: ${P.n} birds`);
    let vm = 0;
    for (const b of P.birds) {
      assert.ok(b.rel >= 0 && b.rel <= b.land && b.land <= b.open, 'released, landed, opened in order');
      // its first frame: wholly off the window (2 R past the edge; in flight it is smaller than its opened sheet)
      assert.ok(b.sx <= -P.R || b.sx >= w + P.R || b.sy <= -P.R || b.sy >= h + P.R, `${w}x${h} seed ${s}: a bird made on the window`);
      for (let k = 0; k < 40; k++) {
        const t0 = b.rel + (b.land - b.rel) * k / 40, t1 = b.rel + (b.land - b.rel) * (k + 1) / 40;
        const p = F.at(b, P.R, t0 + 1e-6), q = F.at(b, P.R, t1 - 1e-6);
        if (p && q && t1 - t0 > 1e-3) vm = Math.max(vm, Math.hypot(q.x - p.x, q.y - p.y) / (t1 - t0));
      }
    }
    const diag = Math.hypot(w, h);
    assert.ok(vm <= F.VMAX * diag / 1000 * 1.001, `${w}x${h} seed ${s}: ${(vm * 1000 / diag).toFixed(2)} diagonals a second`);
  }
});

test('flood: the coverage follows its curve, never falls, and holds the world from 35 %', () => {
  for (const [w, h] of [[390, 844], [1440, 900], [1024, 768]]) for (let s = 0; s < 12; s++) {
    const P = F.plan(s, w, h, camOf(s));
    let last = 0;
    for (let t = 0; t <= F.COVER; t += 100) {
      const c = coverage(P, t, w, h);
      assert.ok(c >= last - 1e-9, `${w}x${h} seed ${s}: the coverage fell at ${t} ms`);
      assert.ok(Math.abs(c - F.curve(t)) <= 0.08, `${w}x${h} seed ${s} at ${t} ms: ${c.toFixed(3)} against the curve's ${F.curve(t).toFixed(3)}`);
      last = c;
    }
    assert.equal(coverage(P, F.COVER, w, h), 1);
    assert.ok(Math.abs(F.curve(P.hold) - 0.35) < 1e-6 && P.hold < P.cover && P.cover < P.white);
  }
});
