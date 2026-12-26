// test/unit/flight.mjs: the flight's heading after a drag, and the view level through it
// plant: {"file": "src/world/270-flight.js", "find": "var HEAD_T = 0.035, HEAD_MAX = 2.5;", "with": "var HEAD_T = 0.25, HEAD_MAX = 2.5;", "why": "the heading slow to catch the view"}
// plant: {"file": "src/world/320-camera-drawn-between-last-two.js", "find": "out.r[0] = r0; out.r[1] = 0; out.r[2] = r2;", "with": "out.r[0] = r0; out.r[1] = 0.03 * angDiff(Bs.yawV, A.yawV) * 60; out.r[2] = r2;", "why": "the view leans into a turn"}
import { test, assert, vm, WORLD, cut } from '../unit-lib.mjs';

// ------------------------------------------------------------------ the heading follows the view; the view stays level
// applyInput and the heading's follow cut from the world as it ships, run in its fixed 1/60 s steps under a test drag on
// a 1000 px window: 0.3-0.9 s a turn right of 400 px (36 deg), the finger then still until 1.3 s and let go; 2.2-2.6 s a
// flick left of 300 px let go while moving (its coast). The flight's heading catches the view about 0.1 s after a drag
// stops. The camera drawn from those steps (camPose, cut too) never leans: its right stays level to the bit, turning or
// not, looking up or down (the owner, 2026-12-26: "make the world stop tilting when I turn"; before, a flyer's bank
// rolled the picture up to 2 deg into each turn).
const INPUT = cut(WORLD, '  var IDLE_K = 0;', '  /* the page\'s touch: one finger steers');
const CONSTS = cut(WORLD, '  var HEAD_T = ', '\n', true) + '\n' + cut(WORLD, '  function damped2(', '\n  }\n', true);
const FOLLOW = cut(WORLD, '    var want = CS.yawV, ', '    // (world6 step B) one framing');
const POSE = cut(WORLD, '  function camPose(', '\n  }\n', true);
const DEG = Math.PI / 180, STEPS = 300;
function ease(a, b, x) { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); }
function testDrag(t) {
  if (t < 2.2) return { x: 400 * ease(0.3, 0.9, t), down: t >= 0.3 && t < 1.3 };
  const u = Math.min(1, (t - 2.2) / 0.4); return { x: 400 - 300 * u * u, down: t < 2.6 };
}
function fly(drag = testDrag) {
  return vm.runInThisContext('(function (drag) {\n  \'use strict\';\n' +
    '  var PI = Math.PI, DEG = PI / 180, TH_MAX = 35 * DEG, DEVMODE = false, shown = true, SEEDR = 1, J = { seed: 1 };\n' + CONSTS +
    '  var OUT = { cssW: 1000 };\n' +
    '  var INP = { dx: 0, dy: 0, down: false, rel: false, fx: 0, fy: 0, ft: 0, relAny: false, held: false, qx: 0, qy: 0 };\n' +
    '  var SIM = { V: {} }, SIM_DT = 1 / 60, DTMAX = 0.1, CSP = { yawV: 0, thU: 0 }, CLK = new Float64Array([0, -1]);\n' +
    '  var CS = { psi: 0, yawV: 0, thU: 0, yawRate: 0, ring: new Float32Array(12), ringP: new Float32Array(12), ringT: new Float32Array(12), ri: 0, om: 0, omP: 0, since: 9, lastIn: 0, auto: 0, idleAfter: 0 };\n' +
    '  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }\n  function angDiff(a, b) { return a - b; }\n  function hfl() { return 0.5; }\n  function ihash(x) { return x; }\n' +
    INPUT + '\n  var out = [], px = 0, was = false, V = { speed: 12 }, v = V.speed;\n' +
    '  for (var k = 0; k <= ' + STEPS + '; k++) {\n    var t = k / 60, dt = 1 / 60, s = drag(t);\n' +
    '    if (s.down) { if (!was && typeof REL !== "undefined") REL.n = 0; INP.down = true; INP.dx += s.x - px; if (typeof relAdd === "function") relAdd(s.x, 0, t * 1000); } else if (was) { INP.down = false; INP.rel = true; if (typeof relAdd === "function") { REL.tl = t * 1000; relAdd(px, 0, REL.t[(REL.i + REL_N - 1) % REL_N]); } }\n' +   // (the drag's samples and its lift, as onMove and onUp take them)
    '    px = s.x; was = s.down;\n' +
    '    CLK[1] = t * 1000 + 0.4; if (typeof inputFrame === "function") inputFrame(dt);\n' +   // (the frame just after the step\'s move)
   // (the drag and its coast drawn in frame time, before the step, a frame a step here: #222)
    '    applyInput(dt, t, V);\n' +
    FOLLOW +
    '    out.push({ t: t, view: CS.yawV, psi: CS.psi, rate: CS.yawRate, down: s.down });\n  }\n  return out;\n})')(drag);
}
const at = (r, t) => r[Math.round(t * 60)];
test('flight: the heading catches the view about 0.1 s after a drag stops, and never turns faster than 143 deg/s', () => {
  const r = fly();
  const caught = r.findIndex((s, i) => s.t >= 0.9 && r.slice(i, 78).every((q) => Math.abs(q.view - q.psi) < 0.5 * DEG));
  assert.ok(caught >= 0 && r[caught].t <= 1.0 + 1e-9, `the heading within 0.5 deg of the view ${caught >= 0 ? (r[caught].t - 0.9).toFixed(3) + ' s' : 'never'} after the turn's drag stops (want 0.1 s)`);
  assert.ok(Math.abs(at(r, 0.6).view - at(r, 0.6).psi) < 6 * DEG, `mid-turn the heading trails the view ${((at(r, 0.6).view - at(r, 0.6).psi) / DEG).toFixed(1)} deg`);
  const fast = fly((t) => ({ x: t >= 0.3 ? 2000 * ease(0.3, 0.4, t) : 0, down: t >= 0.3 && t < 1 }));   // (180 deg in 0.1 s)
  for (const s of fast) assert.ok(Math.abs(s.rate) <= 2.5 + 1e-9, `the heading turned ${(s.rate / DEG).toFixed(0)} deg/s at ${s.t.toFixed(2)} s`);
});
test('flight: the view stays level through every turn: the camera never leans', () => {
  const cam = vm.runInThisContext('(function (A, B, a) {\n  \'use strict\';\n' +
    '  var DEG = Math.PI / 180, CSP = A, CS = B, SV = { u: 0 }, CAMLIFT = 0, V = { clear: [7, 14, 60], def: {} };\n' +
    '  var out = { pos: [0, 0, 0], f: [0, 0, 1], r: [1, 0, 0], u: [0, 1, 0] };\n' +
    '  function lerp(x, y, t) { return x + (y - x) * t; }\n  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }\n  function angDiff(a, b) { return a - b; }\n' +
    '  function groundAt() { return 0; }\n  function pfK() { return 0; }\n  function basePitch() { return 0.1; }\n' + POSE + '\n  return camPose(V, 0, a, out);\n})');
  const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  const st = (yawV, thU) => ({ x: 0, y: 20, z: 0, yawV, thU, pf: 0, pfT: 0 });
  const r = fly(); let turned = 0;
  for (let i = 1; i < r.length; i++) for (const thU of [-0.5, 0, 0.3]) for (const a of [0, 0.5, 1]) {
    const c = cam(st(r[i - 1].view, thU), st(r[i].view, thU), a), at = `at ${r[i].t.toFixed(2)} s, tilt ${thU}`;
    turned = Math.max(turned, Math.abs(r[i].view - r[i - 1].view) * 60);
    assert.ok(c.r[1] === 0, `the view leans ${(Math.asin(c.r[1]) / DEG).toFixed(2)} deg ${at}`);
    assert.ok(c.u[1] > 0, `the view is upside down ${at}`);
    for (const [p, q, w] of [[c.r, c.r, 1], [c.u, c.u, 1], [c.f, c.f, 1], [c.r, c.u, 0], [c.r, c.f, 0], [c.u, c.f, 0]]) assert.ok(Math.abs(dot(p, q) - w) < 1e-12, `the camera's axes are not square ${at}`);
  }
  assert.ok(turned > 60 * DEG, `the drags turn the view (${(turned / DEG).toFixed(0)} deg/s at most)`);
});
