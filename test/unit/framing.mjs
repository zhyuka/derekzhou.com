import { test, assert, vm, WORLD, cut } from '../unit-lib.mjs';

const FRUSTUM = cut(WORLD, '  function frustumFor(aspect, out) {', '  function easeFrustum(');
const PITCH = cut(WORLD, '  function basePitchT(V) {', '\n', true);
const num = (re) => { const m = re.exec(WORLD); assert.ok(m, 'not found in world.js: ' + re); return m.slice(1).map(Number); };
const [FOV] = num(/var FOV_LONG = (\d+(?:\.\d+)?);/), [UP] = num(/var CAMUP = (\d+(?:\.\d+)?);/), FRAME = num(/frame: \[([\d.]+), ([\d.]+)\]/);
function framing(w, h) {
  const F = vm.runInThisContext('(function (W, H, FOV_LONG, CAMUP, FRAME) {\n  \'use strict\';\n  var DEG = Math.PI / 180, OUT = { w: W, h: H }, FRT = {}, FR = {}, TALLK = 0, WIDEK = 1, WIDEKT = 1;\n' +
    '  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }\n  function smooth(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }\n' +
    '  function lerp(a, b, t) { return a + (b - a) * t; }\n  function wideWin() { return W * 5 >= H * 6; }\n' + FRUSTUM + PITCH +
    '\n  setFrustum(true); var p = basePitchT({ def: { frame: FRAME } });\n  return { tanX: FRT.tanX, tanY: FRT.tanY, pitch: p, wide: WIDEKT, tall: TALLK };\n})')(w, h, FOV, UP, FRAME);
  const deg = (t) => (2 * Math.atan(t) * 180) / Math.PI;
  return { across: deg(F.tanX), tall: deg(F.tanY), pitch: (F.pitch * 180) / Math.PI, wide: F.wide, horizon: 0.5 + Math.tan(F.pitch) / (2 * F.tanY) };
}
test('framing: 72 degrees across a wide window, the horizon at the frame raised 9 degrees (1440x900: about 72% down)', () => {
  assert.equal(FOV, 72); assert.equal(UP, 9); assert.deepEqual(FRAME, [0.55, 0.58]);
  for (const [w, h] of [[1440, 900], [1920, 1080], [2560, 1080], [1280, 1024]]) {
    const f = framing(w, h);
    assert.ok(Math.abs(f.across - 72) < 1e-9, `${w}x${h}: ${f.across} across`); assert.equal(f.wide, 1, `${w}x${h} is wide`);
    const flat = 0.5 + (2 * FRAME[0] - 1) / 2, raised = 0.5 + Math.tan(Math.atan((2 * FRAME[0] - 1) * Math.tan(f.tall * Math.PI / 360)) + 9 * Math.PI / 180) / (2 * Math.tan(f.tall * Math.PI / 360));
    assert.ok(Math.abs(f.horizon - raised) < 1e-9 && f.horizon > flat, `${w}x${h}: horizon ${f.horizon}`);
  }
  const h = framing(1440, 900).horizon; assert.ok(h > 0.70 && h < 0.74, `1440x900: horizon ${h} (about 72% down)`);
});
test('framing: a tall window at most 80 degrees tall and at least 42 across until that cap, the horizon 58% down, no tilt', () => {
  for (const [w, h] of [[393, 852], [360, 800], [412, 915], [320, 1000], [768, 1024]]) {
    const f = framing(w, h);
    assert.ok(f.tall <= 80 + 1e-9, `${w}x${h}: ${f.tall} tall`);
    assert.ok(f.across >= 42 - 1e-9 || Math.abs(f.tall - 80) < 1e-9, `${w}x${h}: ${f.across} across with ${f.tall} tall (the 80-degree cap is the only thing that narrows it)`);
    assert.equal(f.wide, 0, `${w}x${h} is not wide`);
    if (h / w >= 1.75) assert.ok(Math.abs(f.horizon - FRAME[1]) < 1e-9, `${w}x${h}: horizon ${f.horizon} (the tall frame ${FRAME[1]})`);
  }
});
test('framing: the 9-degree tilt is a step at 6:5, never a share of it', () => {
  const a = framing(1200, 1000), b = framing(1199, 1000);
  assert.equal(a.wide, 1); assert.equal(b.wide, 0);
  assert.ok(Math.abs(a.pitch - b.pitch - 9) < 0.01, `the tilt across the step: ${a.pitch - b.pitch}`);
});

function eye(seed) {
  let s = seed; const r = (a, b) => { s = (Math.imul(s, 1664525) + 1013904223) | 0; return a + (b - a) * ((s >>> 0) / 4294967296); };
  const V = vm.runInThisContext('(function (gl) {\n  \'use strict\';\n  var CAM = { pos: [0, 0, 0] }, FR = {}, ST = { ringIdx: 0, draws: 0, tris: 0 }, C4 = new Float32Array(12);\n' + cut(WORLD, '  var GN = 96;', '  var VSTRIDE = 24;') + cut(WORLD, '  var VP = new Float32Array(16)', '\n', true) +
    '  var CPOS = C4.subarray(0, 3), CR = C4.subarray(3, 6), CU = C4.subarray(6, 9), CF = C4.subarray(9, 12), CAML = new Float32Array(3);\n' + cut(WORLD, '  function viewProj(c) {', '  function fadeOf(born)') +
    '\n  return { CAM: CAM, FR: FR, VP: VP, GN: GN, NEAR: NEAR, FAR: FAR, grid: makeGrid, cell: ringCell, set: function () { viewProj(CAM); ringPlanes(); }, ring: ringDraw, inView: inView };\n})');
  const G = { idx: [], runs: [] }, gl = new Proxy({ bufferData: (t, d) => { if (d instanceof Uint16Array) G.idx.push(d); }, drawElements: (m, n, t, at) => G.runs.push([at / 2, n]), createVertexArray: () => ({}), createBuffer: () => ({}) }, { get: (t, k) => (k in t ? t[k] : /^[A-Z0-9_]+$/.test(k) ? k : () => {}) });
  const P = V(gl); P.G = G; P.r = r;
  P.look = () => {
    const a = r(-Math.PI, Math.PI), b = r(-0.7, 0.5), t = r(-0.3, 0.3), wide = r(0, 1) < 0.5, cb = Math.cos(b);
    const f = [Math.sin(a) * cb, Math.sin(b), Math.cos(a) * cb], r0 = [-Math.cos(a), 0, Math.sin(a)], u0 = [r0[1] * f[2] - r0[2] * f[1], r0[2] * f[0] - r0[0] * f[2], r0[0] * f[1] - r0[1] * f[0]], ct = Math.cos(t), st = Math.sin(t);
    P.CAM.f = f; P.CAM.r = r0.map((x, i) => x * ct + u0[i] * st); P.CAM.u = u0.map((x, i) => x * ct - r0[i] * st); P.CAM.pos = [r(-5e4, 5e4), r(5, 90), r(-5e4, 5e4)];
    P.FR.tanX = wide ? Math.tan(36 * Math.PI / 180) : Math.tan(21 * Math.PI / 180); P.FR.tanY = wide ? P.FR.tanX / 1.6 : Math.tan(39 * Math.PI / 180); P.set();
  };
  P.clip = (x, y, z) => { const m = P.VP, p = P.CAM.pos, a = x - p[0], b = y - p[1], c = z - p[2]; return [0, 1, 2, 3].map((i) => m[i] * a + m[4 + i] * b + m[8 + i] * c + m[12 + i]); };
  P.seen = (x, y, z) => { const c = P.clip(x, y, z), w = c[3] * (1 - 1e-6); return w > 0 && Math.abs(c[0]) < w && Math.abs(c[1]) < w && Math.abs(c[2]) < w; };
  return P;
}
test('framing: the projection puts a point where its bearing and height say, the near plane at -1 and the far at 1', () => {
  const P = eye(7);
  for (let k = 0; k < 400; k++) {
    P.look(); const { f, r, u, pos } = P.CAM, d = k % 3 === 0 ? P.NEAR : k % 3 === 1 ? P.FAR : P.r(2, 9000), a = P.r(-1.4, 1.4), b = P.r(-1.4, 1.4);
    const w = [0, 1, 2].map((i) => pos[i] + d * (f[i] + a * P.FR.tanX * r[i] + b * P.FR.tanY * u[i])), c = P.clip(...w);
    assert.ok(Math.abs(c[3] / d - 1) < 1e-4 && Math.abs(c[0] / c[3] - a) < 1e-4 && Math.abs(c[1] / c[3] - b) < 1e-4, `a point ${d.toFixed(1)} m out at (${a.toFixed(3)}, ${b.toFixed(3)}) lands at (${(c[0] / c[3]).toFixed(3)}, ${(c[1] / c[3]).toFixed(3)})`);
    if (k % 3 < 2) assert.ok(Math.abs(c[2] / c[3] - (k % 3 ? 1 : -1)) < 1e-3, `the ${k % 3 ? 'far' : 'near'} plane at depth ${(c[2] / c[3]).toFixed(4)}`);
  }
});
test('framing: nothing in the window is culled: every triangle of the land\'s rings in view is drawn, once, and every ball in view kept', () => {
  const P = eye(11), I = P.grid().ib, n = P.GN + 1; let drawn = 0, all = 0, kept = 0, balls = 0, need = 0;
  for (let k = 0; k < 60; k++) {
    P.look(); const set = k % 5, g = [0.5, 2, 8, 32, 128][(k * 7 + set) % 5], ox = P.cell(g, 0) * g, oz = P.cell(g, 2) * g, lo = P.r(-110, 0), yb = [lo, lo + P.r(5, 120)], idx = P.G.idx[set], hit = new Uint8Array(idx.length / 3);
    P.G.runs.length = 0; P.ring(I[set], ox, oz, g, yb);
    for (const [at, m] of P.G.runs) { assert.ok(at % 3 === 0 && m % 3 === 0 && at + m <= idx.length, `a run of ${m} from ${at}`); for (let t = at / 3; t < (at + m) / 3; t++) { assert.equal(hit[t], 0, 'a triangle drawn twice'); hit[t] = 1; } drawn += m / 3; }
    all += hit.length;
    const col = new Int8Array(n * n).fill(-1), at = (v) => { if (col[v] < 0) { const x = ox + (v % n) * g, z = oz + ((v / n) | 0) * g; col[v] = P.seen(x, yb[0], z) || P.seen(x, yb[1], z) || P.seen(x, 0.5 * (yb[0] + yb[1]), z) ? 1 : 0; } return col[v]; };
    for (let t = 0; t < hit.length; t++) if (at(idx[3 * t]) || at(idx[3 * t + 1]) || at(idx[3 * t + 2])) { need++; assert.ok(hit[t], `ring set ${set}, ${g} m cells: a triangle in the window at (${idx[3 * t] % n}, ${(idx[3 * t] / n) | 0}) is not drawn (a hole in the land)`); }
    for (let q = 0; q < 200; q++) {
      const c = [0, 1, 2].map((i) => P.CAM.pos[i] + P.r(-3000, 3000)), R = P.r(1, 900), keep = P.inView(...c, R); balls++; kept += keep;
      if (!keep) for (let a = 0; a < 24; a++) { const h = P.r(-1, 1), th = P.r(0, 2 * Math.PI), s = Math.sqrt(1 - h * h); assert.ok(!P.seen(c[0] + R * s * Math.cos(th), c[1] + R * h, c[2] + R * s * Math.sin(th)), `a ball of ${R.toFixed(0)} m culled with a side of it in the window`); }
    }
  }
  assert.ok(need > 5e4, `only ${need} triangles in view`);
  assert.ok(drawn < 0.6 * all && kept < 0.5 * balls && kept > 0.02 * balls, `the culling holds: ${(100 * drawn / all).toFixed(0)}% of the triangles drawn, ${(100 * kept / balls).toFixed(0)}% of the balls kept`);
  console.log(`# framing: ${need} triangles in view of ${all}, ${drawn} drawn; ${kept} of ${balls} balls kept`);
});
