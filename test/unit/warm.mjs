// test/unit/warm.mjs: the warm table spread over frames (src/world/425-warm-step.js, the parallel compile's branch): the ink
// birds' entry first and alone, the world's keys behind it in slices, at most two slices queued on the GPU (fences read,
// never waited on), so the birds over the still (PRE, 497) begin once their own entry has run, not the whole table
// plant: {"file": "src/world/425-warm-step.js", "find": "        if (drew >= cap || (drew && x.bird !== L[0].bird)) { left++; continue; }\n", "with": "", "why": "every key of the warm table issued in one frame: about 5.9 s of GPU work queued at once, the birds over the still behind all of it"}
import { test, assert, vm, WORLD, cut } from '../unit-lib.mjs';

const STEP = cut(WORLD, '  function warmStep(sync, deadline) {', '  /* (WebKit boot)');
function world({ birds = 1, keys = 12, late = false } = {}) {
  return vm.runInThisContext('(function (NB, NK, LATE) {\n  \'use strict\';\n' +
    '  var FRAMEN = 0, BIRDS = LATE, LATEB = { P: LATE ? [1] : [] }, WARM_N = 5, EXT = { parAll: {}, parWK: null };\n' +
    '  var fences = [], drawn = [], P = { st: 3, ok: true }, L = [];\n' +
    '  for (var i = 0; i < NB; i++) L.push({ n: "bird" + i, p: P, bird: true });\n' +
    '  for (var j = 0; j < NK; j++) L.push({ n: "key" + j, p: P });\n' +
    '  var WARM = { done: false, list: L, i: 0, tg: {}, frames: 0 };\n' +
    '  var gl = { SYNC_STATUS: 1, SIGNALED: 2, SYNC_GPU_COMMANDS_COMPLETE: 3, TEXTURE0: 0, activeTexture: function () {}, flush: function () {},\n' +
    '    fenceSync: function () { var f = { s: false, at: drawn.length }; fences.push(f); return f; },\n' +
    '    getSyncParameter: function (f) { return f.s ? 2 : 0; }, deleteSync: function (f) { f.gone = true; } };\n' +
    '  function warmTable() { return L; } function warmReset() {} function warmStepWK() {} function clockNow() { return 0; }\n' +
    '  function warmDraw(e) { drawn.push([e.n, FRAMEN]); return true; }\n' + STEP +
    '\n  return { WARM: WARM, fences: fences, drawn: drawn, frame: function () { FRAMEN++; return warmStep(false, 0); }, signal: function (k) { fences[k].s = true; } };\n})')(birds, keys, late);
}
const frameOf = (W, n) => (W.drawn.find((d) => d[0] === n) || [0, -1])[1];

test('warm: the ink birds\' entry is drawn first and alone, with a fence behind it', () => {
  const W = world();
  W.frame();
  assert.deepEqual(W.drawn.map((d) => d[0]), ['bird0'], 'the first frame draws only the ink birds\' entry');
  assert.equal(W.WARM.bd, true, 'the birds are warm (PRE may begin)');
  assert.equal(W.fences.length, 1, 'a fence set behind it');
  assert.equal(W.WARM.done, false);
});
test('warm: at most two slices queued on the GPU; none drawn while both are', () => {
  const W = world();
  W.frame(); W.frame();
  assert.equal(W.fences.length, 2, 'two slices in flight');
  const n = W.drawn.length;
  for (let k = 0; k < 5; k++) W.frame();
  assert.equal(W.drawn.length, n, 'nothing more is issued until the GPU has run a slice');
  assert.equal(W.fences.length, 2);
  W.signal(0); W.frame();
  assert.ok(W.drawn.length > n, 'a slice through: the next is issued');
});
test('warm: no frame issues every key; the whole table is drawn in slices, then the fences are let go', () => {
  const W = world({ keys: 30 });
  for (let k = 0; k < 200 && !W.WARM.done; k++) { W.fences.forEach((f) => { f.s = true; }); W.frame(); }
  assert.equal(W.WARM.done, true);
  assert.equal(W.drawn.length, 31, 'every entry drawn once');
  const per = {}; for (const [, f] of W.drawn) per[f] = (per[f] || 0) + 1;
  assert.ok(Object.keys(per).length >= 4, 'drawn over several frames: ' + JSON.stringify(per));
  assert.ok(Math.max(...Object.values(per)) < 30, 'never all keys in one frame');
  assert.ok(frameOf(W, 'bird0') < frameOf(W, 'key0'), 'the birds\' entry before the world\'s');
  assert.ok(W.fences.every((f) => f.gone), 'every fence deleted');
});
test('warm: the slice doubles while the GPU keeps up, back to one when a slice is late', () => {
  const W = world({ keys: 40 });
  W.frame(); W.signal(0); W.frame();   // (signalled within 2 frames: the slice doubles)
  assert.equal(W.WARM.n, 2);
  W.frame(); W.frame(); W.frame(); W.frame();   // (the second slice late)
  W.signal(1); W.frame();
  assert.equal(W.WARM.n, 1, 'a slice late: back to one');
});
test('warm: PRE begins once the birds\' own entry is drawn, or their late module\'s warm (LATEB.P)', () => {
  assert.match(WORLD, /if \(!WARM\.done && !WARM\.bd && !LATEB\.P\.length\) return;/, 'PRE\'s gate (497)');
});
