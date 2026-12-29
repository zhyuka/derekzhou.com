import { test, assert, fs, os, path, vm, crypto, execFileSync, ROOT, TMP, WORLD, cut, golden, md5, upd, digest, STREAMS, VEC, fileURLToPath } from '../unit-lib.mjs';

const GOV = cut(WORLD, '  var GOVD = new Float32Array(120)', '  function markStill');
function governed(rungs = [1, 0.85, 0.72, 0.6, 0.5]) {
  return vm.runInThisContext('(function (RUNGS) {\n  \'use strict\';\n  var RUNG = 0, gave = 0;\n' +
    '  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }\n  function giveUp() { gave++; }\n' + GOV +
    '\n  return { step: governor, rung: function () { return RUNG; }, pace: function () { return GOVN[13]; }, gave: function () { return gave; } };\n})')(rungs);
}
function play(G, seconds, frameMs, log) {
  let t = 0, next = 1000;
  while (t < seconds * 1000) { const d = frameMs(G.rung(), t); G.step(d); t += d; if (log && t >= next) { log.push(G.rung()); next += 1000; } }
}
test('governor: a steady 60 Hz frame keeps the top rung and never gives up', () => {
  const G = governed(); play(G, 120, () => 1000 / 60);
  assert.equal(G.rung(), 0); assert.equal(G.gave(), 0); assert.ok(Math.abs(G.pace() - 1000 / 60) < 1e-9);
});
test('governor: a cost the scale fixes steps down within about four seconds and stays down', () => {
  const G = governed(), log = [];
  play(G, 120, (r) => (r === 0 ? 30 : 12), log);
  const first = log.findIndex((r) => r > 0);
  assert.ok(first >= 0 && first <= 5, `first step down at ${first} s`);
  const top = log.slice(30).filter((r) => r === 0).length;
  assert.ok(top <= 10, `back at the slow top rung ${top} of the last 90 s (each try up costs a slow second or few)`);
  assert.equal(G.gave(), 0);
});
test('governor: a cost the scale cannot touch (a 30 fps cap) is undone and learnt as the pace', () => {
  const G = governed(); play(G, 60, () => 1000 / 30);
  assert.equal(G.rung(), 0, 'both steps undone');
  assert.ok(Math.abs(G.pace() - 1000 / 30) < 0.5, `pace ${G.pace()}`);
  const before = G.rung(); play(G, 60, () => 1000 / 30);
  assert.equal(G.rung(), before, 'no more steps at the learnt pace'); assert.equal(G.gave(), 0);
});
test('governor: under 15 fps that no rung helps gives up; a steady 22 fps is kept as the pace', () => {
  const G = governed(); play(G, 120, () => 80);
  assert.ok(G.gave() >= 1, 'the still sky stays');
  const H = governed(); play(H, 120, () => 45);
  assert.equal(H.gave(), 0); assert.ok(Math.abs(H.pace() - 45) < 0.5, `pace ${H.pace()}`);
});
test('governor: a hidden tab\'s gap (over a second) is not a frame', () => {
  const G = governed(); play(G, 30, () => 1000 / 60); G.step(5000); G.step(30000); play(G, 30, () => 1000 / 60);
  assert.equal(G.rung(), 0); assert.equal(G.gave(), 0);
});
test('governor: a 144 Hz display is never asked to beat 60 Hz', () => {
  const G = governed(); play(G, 60, () => 1000 / 144);
  assert.equal(G.rung(), 0); assert.ok(Math.abs(G.pace() - 1000 / 60) < 1e-9);
});
function synced(hz, costMs, fixed = false) {
  const V = 1000 / hz, sc = [1, 0.85, 0.72, 0.6, 0.5]; let seed = 1;
  return (r) => { seed = (seed * 16807) % 2147483647; const c = costMs * (fixed ? 1 : sc[r] * sc[r]) * (0.9 + 0.2 * seed / 2147483647); return Math.max(1, Math.ceil(c / V - 1e-9)) * V; };
}
function fpsAfter(G, seconds, f, settle) {
  let t = 0, n = 0, tm = 0; while (t < seconds * 1000) { const d = f(G.rung(), t); G.step(d); t += d; if (t > settle * 1000) { n++; tm += d; } }
  return 1000 * n / tm;
}
for (const [hz, cost, lo] of [[90, 20, 60], [100, 15, 60], [144, 20, 60], [165, 15, 60], [75, 26, 60]]) {
  test(`governor: a ${hz} Hz display at ${cost} ms a frame steps down to 60 fps or more`, () => {
    const G = governed(), fps = fpsAfter(G, 180, synced(hz, cost), 90);
    assert.ok(fps >= lo, `${fps.toFixed(1)} fps at rung ${G.rung()}`); assert.ok(G.rung() > 0); assert.equal(G.gave(), 0);
  });
}
test('governor: 60 and 120 Hz displays keep their rungs (cheap: the top; 20 ms: one down)', () => {
  for (const hz of [60, 120]) {
    const A = governed(); fpsAfter(A, 120, synced(hz, 12), 60); assert.equal(A.rung(), 0, `${hz} Hz, 12 ms`);
    const B = governed(), fps = fpsAfter(B, 180, synced(hz, 20), 90); assert.equal(B.rung(), 1, `${hz} Hz, 20 ms`); assert.ok(fps >= 58, `${hz} Hz ${fps}`);
  }
});
function detour(f, seconds = 60) {
  const G = governed(); let t = 0, prev = 0, changes = 0, deepest = 0;
  while (t < seconds * 1000) { const d = f(G.rung(), t); G.step(d); t += d; const r = G.rung(); if (r !== prev) { changes++; prev = r; } deepest = Math.max(deepest, r); }
  return { G, changes, deepest };
}
for (const [name, f] of [
  ['a 30 fps cap', () => 1000 / 30],
  ['a CPU-bound phone on 60 Hz (20 ms at every rung)', synced(60, 20, true)],
  ['a CPU-bound phone on 120 Hz (20 ms at every rung)', synced(120, 20, true)],
  ['a 50 Hz display', () => 20],
  ['a 48 Hz display', () => 1000 / 48],
]) {
  test(`governor: ${name} keeps main's two trials (no third rung)`, () => {
    const { G, changes, deepest } = detour(f);
    assert.ok(deepest <= 2, `deepest rung ${deepest}`); assert.ok(changes <= 3, `${changes} rung changes`);
    assert.equal(G.rung(), 0); assert.equal(G.gave(), 0);
  });
}

const SRC = cut(WORLD, '  function tex2d(w, h, ifmt,', '  function freeTarget(T) {') + cut(WORLD, '  function freeTarget(T) {', '\n', true) + cut(WORLD, '  var FULL_DPR = 2,', '  var TG = (null),') + cut(WORLD, '  var TG = (null),', '  var MSINV = null;');
const BPP = { RGBA16F: 8, RGBA8: 4, R16F: 2, DEPTH_COMPONENT24: 4 };
function glBytes() {
  const live = new Set(), K = new Proxy({}, { get: (t, k) => k }); let tex = null, rb = null;
  const made = (kind) => () => { const o = { kind, bytes: 0 }; live.add(o); return o; }, gone = (o) => { assert.ok(!o || live.delete(o), 'freed twice, or never made'); };
  const gl = { createTexture: made('texture'), createFramebuffer: made('framebuffer'), createRenderbuffer: made('renderbuffer'), deleteTexture: gone, deleteFramebuffer: gone, deleteRenderbuffer: gone,
    bindTexture: (t, o) => { tex = o; }, bindRenderbuffer: (t, o) => { rb = o; }, checkFramebufferStatus: () => 'FRAMEBUFFER_COMPLETE', isContextLost: () => false,
    texImage2D: (t, l, f, w, h) => { assert.ok(f in BPP && w >= 1 && h >= 1, `a texture of ${w} x ${h}, ${f}`); tex.bytes = w * h * BPP[f]; }, renderbufferStorageMultisample: (t, n, f, w, h) => { assert.ok(f in BPP); rb.bytes = n * w * h * BPP[f]; } };
  return { live, bytes: () => [...live].reduce((s, o) => s + o.bytes, 0), gl: new Proxy(gl, { get: (t, k) => (k in t ? t[k] : /^[A-Z0-9_]+$/.test(k) ? K[k] : () => {}) }) };
}
function page(d) {
  const G = glBytes();
  const P = vm.runInThisContext('(function (gl, d) {\n  \'use strict\';\n  var window = { devicePixelRatio: d.dpr, matchMedia: function () { return { matches: !!d.touch }; } }, screen = { width: d.w, height: d.h }, navigator = { userAgent: d.ua || \'\', maxTouchPoints: d.touch || 0, deviceMemory: d.mem };\n' +
    '  var canvas = { getBoundingClientRect: function () { return { width: d.w, height: d.h }; } }, EXT = { renderer: d.gpu || \'\' }, FLOAT_RT = d.float !== false, HALF = 1, AAS = 0, AASUP = d.offered || [4, 2], SHIST = {}, CACC = {}, GS = {}; function fail(m) { throw new Error(m); }\n' + SRC +
    '\n  return { plan: function () { AAS = memPlanAA(); return MEMP; }, alloc: function (w, h) { OUT.w = w; OUT.h = h; allocTargets(); return TG; }, est: memTargets, dpr: worldDpr, base: baseDpr, ladder: qLadder, scales: function (k) { gsScales(k); return GS.sc; }, tiers: MEMTIERS, give: MEMGIVE };\n})')(G.gl, d);
  return Object.assign(P, { G });
}

const WINDOWS = [[786, 1704], [1440, 900], [1021, 777], [2, 3]];
test('targets: the memory planned for the scene\'s targets is what they take, on both formats, within the quarter-size target it still counts', () => {
  for (const float of [true, false]) for (const [w, h] of WINDOWS) {
    const P = page({ w, h, dpr: 1, float }); P.alloc(w, h);
    const over = P.est(w, h) - P.G.bytes(), quarter = Math.ceil(w / 4) * Math.ceil(h / 4) * ((float ? 8 : 4) * 2 + 4);
    assert.ok(P.G.bytes() > w * h * (float ? 16 : 12), `${w}x${h}: ${P.G.bytes()} bytes of targets`);
    assert.ok(over >= 0 && over <= quarter, `${w}x${h}, ${float ? 'half floats' : '8 bits'}: planned ${P.est(w, h)} bytes, made ${P.G.bytes()} (${over} over; at most the ${quarter} of a quarter-size target, never under)`);
  }
});

test('targets: a resize frees every target of the size before, with 4 samples, with the twin alone and with neither', () => {
  for (const d of [{ w: 1440, h: 900, dpr: 1 }, { w: 414, h: 896, dpr: 2, touch: 5, ua: 'iPhone' }, { w: 1024, h: 1366, dpr: 2, touch: 5, ua: 'Macintosh' }]) {
    const P = page(d), M = P.plan(); P.alloc(800, 600);
    const n = P.G.live.size, b = P.G.bytes();
    for (const [w, h] of WINDOWS) P.alloc(w, h);
    P.alloc(800, 600);
    assert.deepEqual([P.G.live.size, P.G.bytes()], [n, b], `${d.w}x${d.h}, ${M.aa} samples, twin ${M.twin0}: ${P.G.live.size} objects after five resizes, ${n} before`);
  }
});

test('targets: the samples a device gets: the most offered on a desktop and a large phone, else only what leaves the pools their room', () => {
  const PHONES = [{ w: 414, h: 896, dpr: 2, ua: 'iPhone' }, { w: 375, h: 812, dpr: 3, ua: 'iPhone' }, { w: 1024, h: 1366, dpr: 2, ua: 'Macintosh', gpu: 'Apple GPU' }, { w: 360, h: 800, dpr: 2, mem: 4 }, { w: 320, h: 568, dpr: 2, ua: 'iPhone' }];
  for (const offered of [[4, 2], [2], []]) {
    const most = offered[0] || 0;
    for (const d of [{ w: 1440, h: 900, dpr: 1 }, { w: 2560, h: 1440, dpr: 1.5 }, { w: 393, h: 852, dpr: 3, touch: 5, ua: 'iPhone' }, { w: 412, h: 915, dpr: 2.625, touch: 5, mem: 8 }]) assert.equal(page({ ...d, offered }).plan().aa, most, `${d.w}x${d.h}: the most offered (${most})`);
    let given = 0, twins = 0;
    for (const d of PHONES) {
      const P = page({ ...d, touch: 5, offered }), M = P.plan(), room = M.capMB - M.aaMB + M.otherMB;
      assert.ok(M.tier === 'low' || M.tier === 'lowA', `${d.w}x${d.h}: ${M.tier}`);
      if (M.aa || M.twin0) assert.ok(room >= M.otherMB * (1 - P.give) - 0.1, `${d.w}x${d.h}: ${M.aa} samples, twin ${M.twin0}, leave the pools ${room.toFixed(1)} MB of their ${M.otherMB}`);
      assert.ok(!(M.aa && M.twin0), 'the samples or the twin, never both');
      P.alloc(M.planned[0], M.planned[1]);
      assert.ok(P.G.bytes() / 1048576 <= M.aaMB - M.otherMB - M.canvasMB + 0.1, `${d.w}x${d.h}: ${(P.G.bytes() / 1048576).toFixed(1)} MB made, ${(M.aaMB - M.otherMB - M.canvasMB).toFixed(1)} planned`);
      given += !!M.aa; twins += M.twin0;
    }
    assert.ok(twins + given >= 3 && twins + given < PHONES.length, `offered ${offered}: ${given} phones with samples and ${twins} with the twin, of ${PHONES.length} (each way tried)`);
  }
});

test('targets: the scale a window starts at is under its pixel cap, and its ladder only steps down', () => {
  for (const d of [{ w: 1440, h: 900, dpr: 1 }, { w: 3840, h: 2160, dpr: 2 }, { w: 393, h: 852, dpr: 3, touch: 5, ua: 'iPhone' }, { w: 360, h: 800, dpr: 4, touch: 5, mem: 4 }, { w: 1, h: 1, dpr: 1 }]) {
    const P = page(d), k = P.dpr(d.w, d.h), b = P.base(d.w, d.h), cap = { desktop: 6e6, full: 1.4e6, low: 1.6e6, lowA: 1.3e6 }[P.plan().tier];
    assert.ok(k > 0 && k <= d.dpr && d.w * d.h * k * k <= cap * 1.000001, `${d.w}x${d.h} at ${d.dpr}: ${k.toFixed(3)}, ${(d.w * d.h * k * k / 1e6).toFixed(2)} MP of ${cap / 1e6}`);
    assert.ok(b > 0 && b <= k + 1e-12, `${d.w}x${d.h}: the first scale ${b} over the window's ${k}`);
    const q = Math.min(1, b / k), L = P.ladder(q);
    assert.ok(L.length >= 5 && L.every((v, i) => v > 0 && v <= 1 && (!i || v < L[i - 1])), `the ladder from ${q.toFixed(3)}: ${L}`);
    assert.ok(L.some((v) => Math.abs(v - q) < 1e-4) && L[L.length - 1] >= q * 0.5 - 1e-4, 'it holds the scale it starts at, and goes no lower than half of it');
    const S = P.scales(q); assert.ok(S.every((v, i) => v > 0 && v <= 1 && (!i || v > S[i - 1])) && S[S.length - 1] === 1, `the trial's scales rise to the whole: ${S}`);
  }
});
