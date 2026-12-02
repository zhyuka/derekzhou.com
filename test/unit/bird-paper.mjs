// test/unit/bird-paper.mjs: the ink birds' paper as drawn (fs-paper-2.glsl, its last tone birdTone in grade-glsl.glsl, the
// flood's too): at night every bird is held at the floor
// (GLOW_ENC), and each facet takes a fixed step of its own about it, so a settled perched bird shows its folded planes as
// planes and not one flat grey (the hub's audit, 2026-11-30: all 638 px of a perched bird exactly 184)
// plant: {"file": "src/birds/inkbirds/glsl/grade-glsl.glsl", "find": "  if (facet >= 0) c *= 1.0 + 0.06 * (2.0 * fract(float(facet) * 0.618034) - 1.0);", "with": "  if (facet >= 0) c *= 1.0;", "why": "every facet the floor's one grey again"}
import { test, assert, fs, path, ROOT } from '../unit-lib.mjs';

const GLSL = fs.readFileSync(path.join(ROOT, 'src/birds/inkbirds/glsl/fs-paper-2.glsl'), 'utf8'), GRADE = fs.readFileSync(path.join(ROOT, 'src/birds/inkbirds/glsl/grade-glsl.glsl'), 'utf8');
const ENC = +fs.readFileSync(path.join(ROOT, 'src/birds/inkbirds/230-paper-every-bird-3d-cut.js'), 'utf8').match(/var GLOW_ENC = ([\d.]+)/)[1];

test('bird-paper: a perched bird\'s facets at the night floor take at least 3 tones, each within 6% of it, fixed per facet', () => {
  assert.ok(GLSL.includes('col = birdTone(col, uMode.y * vC.w, facet);'), 'the ink birds\' paper takes birdTone at the night\'s floor');
  const at = GRADE.indexOf('  c = max(c, vec3(floorEnc));'), line = GRADE.slice(at).split('\n')[1];
  assert.ok(at >= 0, 'birdTone holds the floor first');
  const m = line.match(/if \(facet >= 0\) c \*= 1\.0 \+ ([\d.]+) \* \(2\.0 \* fract\(float\(facet\) \* ([\d.]+)\) - 1\.0\);/);
  assert.ok(m, 'the facet\'s step follows the floor: ' + line.trim());
  const A = +m[1], K = +m[2], tones = new Set();
  for (let f = 0; f < 27; f++) {   // (a perched bird's facets: the flexing form's 27, labbird makeFlexKind)
    const x = f * K, mul = 1 + A * (2 * (x - Math.floor(x)) - 1);
    assert.ok(Math.abs(mul - 1) <= 0.06 + 1e-9, `facet ${f}: ${mul.toFixed(3)} of the floor`);
    tones.add(Math.round(255 * ENC * mul));
  }
  console.log(`# ${tones.size} tones over 27 facets about the floor's ${Math.round(255 * ENC)}: ${[...tones].sort((a, b) => a - b).join(' ')}`);
  assert.ok(tones.size >= 3, `only ${tones.size} tones`);
});
