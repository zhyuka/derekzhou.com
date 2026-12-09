// test/unit/flood-ci.mjs: the flood check's paper (.github/ci/flood-paper.mjs, read by .github/ci/flood.mjs), the hub's
// ruling of 2026-12-09 19:38Z: a canvas pixel is the paper within one step per channel of #fdfcf7, on every renderer;
// two steps off, or a hole, is not. Back's two counts (and the cover frame's reported count) use that bound, written out
// in the page as near() with the module's own numbers handed in; the no-darkening comparison against the twin stays exact.
// plant: {"file": ".github/ci/flood-paper.mjs", "find": "PAPER_STEP = 1;", "with": "PAPER_STEP = 2;", "why": "the paper's bound widened to two steps: a pixel two steps off the paper counted as paper"}
// plant: {"file": ".github/ci/flood.mjs", "find": "all++; if (near(i)) n++;", "with": "all++;", "why": "Back counts no paper: a flood bird still on the name or in view passes the ebb"}
import { test, assert } from '../unit-lib.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { PAPER, PAPER_STEP, isPaper } from '../../.github/ci/flood-paper.mjs';

const ROOT = new URL('../../', import.meta.url).pathname;

test('flood-ci: a pixel is the paper within one step per channel of #fdfcf7, not two steps off, not a hole', () => {
  assert.deepEqual(PAPER, [253, 252, 247], 'the paper is #fdfcf7');
  assert.equal(PAPER_STEP, 1, 'one step per channel');
  assert.ok(isPaper(253, 252, 247), 'the paper itself');
  for (const d of [-1, 1]) for (let c = 0; c < 3; c++) {
    const p = PAPER.slice(); p[c] += d;
    assert.ok(isPaper(...p), `one step off in channel ${c} (${p}) is the paper`);
  }
  assert.ok(isPaper(254, 253, 248) && isPaper(252, 251, 246), 'one step off in every channel at once');
  for (const d of [-2, 2]) for (let c = 0; c < 3; c++) {
    const p = PAPER.slice(); p[c] += d;
    assert.ok(!isPaper(...p), `two steps off in channel ${c} (${p}) is not the paper`);
  }
  for (const hole of [[0, 0, 0], [120, 160, 210], [255, 255, 255], [240, 238, 230]]) assert.ok(!isPaper(...hole), `a hole (${hole}) is not the paper`);
});

test('flood-ci: Back and the cover frame count the paper by flood-paper.mjs\'s bound, the twin\'s comparison exact', () => {
  const src = fs.readFileSync(path.join(ROOT, '.github/ci/flood.mjs'), 'utf8');
  assert.match(src, /^import \{ PAPER, PAPER_STEP \} from '\.\/flood-paper\.mjs';$/m, 'flood.mjs takes the paper and its bound from flood-paper.mjs');
  const NEAR = 'const near = (i) => Math.abs(px[i] - P[0]) <= S && Math.abs(px[i + 1] - P[1]) <= S && Math.abs(px[i + 2] - P[2]) <= S;';
  assert.equal(src.split(NEAR).length - 1, 2, 'near(), the bound written out in the page, twice: the cover frame and Back');
  assert.ok(src.includes('all++; if (near(i)) n++;'), 'Back counts the paper by near()');
  assert.ok(/if \(nm\.n > 0\.02 \* nm\.all\) fail\(/.test(src) && /if \(all\.n > 0\.005 \* all\.all\) fail\(/.test(src), 'Back fails on paper left on the name or in view');
  assert.ok(src.includes('let bad = 0; for (let i = 0; i < px.length; i += 4) if (!near(i)) bad++;'), 'the cover frame counts what is not the paper by the same bound');
  assert.equal((src.match(/\}, \[PAPER, PAPER_STEP\]\);/g) || []).length, 1, 'the cover\'s page function handed the module\'s paper and bound');
  assert.equal((src.match(/\}, \[box, PAPER, PAPER_STEP\]\);/g) || []).length, 1, 'Back\'s page function handed the module\'s paper and bound');
  assert.ok(!/px\[i(?: \+ [12])?\] [!=]== 2(53|52|47)\b/.test(src), 'no pixel compared to the paper\'s bytes by hand');
  assert.ok(src.includes('if (!(lx < lb - 1e-9)) continue;'), 'the no-darkening comparison against the twin stays exact');
});
