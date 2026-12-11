// test/unit/roost.mjs: the morning's pairs draw (264 morningPairs, roostWake's own): a row of more than 3 crows leaves in
// pairs a quarter of the time, a row of 3 or fewer never. Measured where it is made, over 1,000 eligible rows: the roost
// test's dozen nights hold too few eligible rows to bound it (the hub, 2026-12-11 00:15Z: 2 of 5 there were one draw,
// seed 6's at both sizes)
// plant: {"file": "src/birds/inkbirds/264-perch-life.js", "find": "var RO_PAIRS = 0.25;", "with": "var RO_PAIRS = 0.5;", "why": "pairs mornings half the time: the roost seldom leaves as one (the share over 30 %)"}
import { test, assert, fs, path, vm, ROOT } from '../unit-lib.mjs';

const S = fs.readFileSync(path.join(ROOT, 'src/birds/inkbirds/264-perch-life.js'), 'utf8');
const one = (re, what) => { const m = S.match(re); assert.ok(m, what + ' not found'); return m[0]; };

test('roost: a row of more than 3 leaves in pairs on 30 % of mornings at most (25 % drawn), a row of 3 or fewer never', () => {
  const draw = vm.runInThisContext('(function () {\n' + one(/  var RO_PAIRS = [^\n]*\n/, 'RO_PAIRS') + one(/  function morningPairs\(r, n\) \{[^\n]*\n/, 'morningPairs') + '  return morningPairs;\n})')();
  let x = 0x9e3779b9; const r = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };   // (xorshift32: a stream of its own)
  let paired = 0, small = 0; const N = 1000;
  for (let i = 0; i < N; i++) if (draw(r, 4 + (i % 5))) paired++;
  for (let i = 0; i < N; i++) if (draw(r, 1 + (i % 3))) small++;
  console.log(`# pairs mornings: ${paired} of ${N} eligible rows (${(100 * paired / N).toFixed(1)} %), ${small} of ${N} rows of 3 or fewer`);
  assert.equal(small, 0, 'a row of 3 or fewer drew a pairs morning');
  assert.ok(paired <= 0.3 * N, `${paired} pairs mornings of ${N} eligible (30 % at most)`);
  assert.ok(paired >= 0.15 * N, `${paired} pairs mornings of ${N} eligible: the draw all but gone`);
});
