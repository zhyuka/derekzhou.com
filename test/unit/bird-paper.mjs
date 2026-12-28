import { test, assert, fs, path, ROOT } from '../unit-lib.mjs';

const GLSL = fs.readFileSync(path.join(ROOT, 'src/birds/inkbirds/glsl/fs-paper-2.glsl'), 'utf8'), GRADE = fs.readFileSync(path.join(ROOT, 'src/birds/inkbirds/glsl/grade-glsl.glsl'), 'utf8');
const PASS = fs.readFileSync(path.join(ROOT, 'src/birds/inkbirds/240-pass-one-instanced-draw-every.js'), 'utf8'), STRIP = fs.readFileSync(path.join(ROOT, 'tools/birds/strip.mjs'), 'utf8'), MOTION = fs.readFileSync(path.join(ROOT, 'test/birds-motion.mjs'), 'utf8');
const ENC = +fs.readFileSync(path.join(ROOT, 'src/birds/inkbirds/230-paper-every-bird-3d-cut.js'), 'utf8').match(/var GLOW_ENC = ([\d.]+)/)[1];

test('bird-paper: a flying bird\'s facets at the night floor take at least 3 tones, each within 6% of it, fixed per facet; a folded bird\'s one tone', () => {
  assert.ok(GLSL.includes('col = birdTone(col, uMode.y * vC.w, facet, 1.0 - qf);'), 'the ink birds\' paper takes birdTone at the night\'s floor, its step by what its fold leaves');
  const at = GRADE.indexOf('  c = max(c, vec3(floorEnc));'), line = GRADE.slice(at).split('\n')[1];
  assert.ok(at >= 0, 'birdTone holds the floor first');
  const m = line.match(/if \(facet >= 0\) c \*= 1\.0 \+ ([\d.]+) \* k \* \(2\.0 \* fract\(float\(facet\) \* ([\d.]+)\) - 1\.0\);/);
  assert.ok(m, 'the facet\'s step follows the floor: ' + line.trim());
  const A = +m[1], K = +m[2], tones = new Set();
  for (let f = 0; f < 27; f++) {
    const x = f * K, mul = 1 + A * (2 * (x - Math.floor(x)) - 1);
    assert.ok(Math.abs(mul - 1) <= 0.06 + 1e-9, `facet ${f}: ${mul.toFixed(3)} of the floor`);
    tones.add(Math.round(255 * ENC * mul));
  }
  console.log(`# ${tones.size} tones over 27 facets about the floor's ${Math.round(255 * ENC)}: ${[...tones].sort((a, b) => a - b).join(' ')}`);
  assert.ok(tones.size >= 3, `only ${tones.size} tones`);
  const folded = new Set(); for (let f = 0; f < 27; f++) { const x = f * K; folded.add(Math.round(255 * ENC * (1 + A * 0 * (2 * (x - Math.floor(x)) - 1)))); }
  assert.equal(folded.size, 1, 'folded, every facet the one tone');
});

test('bird-paper: a folded bird\'s facets take its body\'s own light by its fold, read from its row', () => {
  assert.ok(PASS.includes('      BTX[r + 4 * (NV + NFAC) + 3] = s.wq;'), 'its row carries its wings\' wrap (230 placeAt) in its first side light\'s alpha');
  assert.ok(GLSL.includes('qf = texelFetch(uPts, ivec2(76, row), 0).a;'), 'the pass reads it there');
  assert.ok(GLSL.includes('if ((cb > 0.0 || qf > 0.0) && vL.x > 0.0) {'), 'its body\'s light made under its wings too');
  assert.ok(GLSL.includes(' if (facet >= 0 && qf > 0.0) fe = mix(fe, bfe, qf);'), 'each facet\'s light toward its body\'s by its fold');
});

test('bird-paper: its tail leaves its body as the twins draw it, its taper only easing', () => {
  assert.ok(GLSL.includes('hh = tc < u1 ? herm(T0.z, T1.z, s0 * u1, mh * u1, tc / u1) : herm(T1.z, T2.z, mh * l2, s1 * l2, (tc - u1) / l2);'), 'the pass');
  assert.ok(GLSL.includes('bd = min(bd, dtl) - 0.25 * kf * hm * hm;'), 'the pass\'s join');
  for (const [nm, src] of [['strip', STRIP], ['motion', MOTION]]) {
    assert.ok(src.includes('hh = tc < u1 ? herm(T0[2], T1[2], s0 * u1, mh * u1, tc / u1) : herm(T1[2], T2[2], mh * l2, s1 * l2, (tc - u1) / l2);'), nm);
    assert.ok(src.includes('const kf = 0.25 * T0[2], hm = Math.max(kf - Math.abs(dt - d), 0) / Math.max(kf, 1e-3);'), nm + '\'s join');
  }
});
