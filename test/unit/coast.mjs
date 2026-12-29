import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SCN = fs.readFileSync(path.join(ROOT, 'src/world/350-shaders-scene.js'), 'utf8');
const F = Math.fround;

function fnSrc(name) {
  const a = SCN.indexOf('function ' + name + '('); assert.ok(a >= 0, name + ' found');
  let i = SCN.indexOf('{', a), n = 0;
  for (; i < SCN.length; i++) { if (SCN[i] === '{') n++; else if (SCN[i] === '}' && --n === 0) break; }
  return SCN.slice(a, i + 1).replace(/\$\{[^{}]*\b(S1_[A-Z]+)\b[^{}]*\}/g, (m, v) => { const r = new RegExp('var ' + v + ' = `([^`]*)`').exec(SCN); assert.ok(r, v + ' found'); return r[1]; });
}
function varyings(src, dir) {
  const out = [];
  for (const m of src.matchAll(new RegExp('(?<=^|[;\\n`])\\s*((?:(?:centroid|flat|smooth)\\s+)*)' + dir + '\\s+(float|vec[234])\\s+(\\w+)\\s*;', 'g'))) out.push([m[1].trim(), m[2], m[3]]);
  return out;
}

test('coast: every varying of the land\'s programs is centroid, in the VSs and the FS alike', () => {
  const vs = [fnSrc('VS_TERRAIN'), fnSrc('VS_TERRAIN_SPLIT')].map((s) => varyings(s, 'out'));
  const fsv = varyings(fnSrc('FS_TERRAIN'), 'in').filter(([, , n]) => /^v[A-Z]/.test(n));
  assert.ok(fsv.some(([, , n]) => n === 'vX'), 'FS_TERRAIN reads vX (the coast\'s gap)');
  for (const list of [...vs, fsv]) for (const [q, t, n] of list) assert.match(q, /\bcentroid\b/, `${n} (${t}) is not centroid: under MSAA it is read off its triangle`);
  for (const list of vs) assert.deepEqual(list.map((x) => x.join(' ')).sort(), fsv.map((x) => x.join(' ')).sort(), 'the FS reads each varying as the VS writes it');
});

test('coast: why: a gap across the 1e4 jump, read half a cell off its triangle, comes out under COAST_H', () => {
  const COAST_H = Number(/COAST_H = ([\d.]+);/.exec(fs.readFileSync(path.join(ROOT, 'src/world/glsl/world-glsl.glsl'), 'utf8'))[1]);
  const a = F(60), b = F(1e4), lerp = (s) => F(a + F(F(b - a) * F(s)));
  for (let s = 0; s <= 1; s += 1 / 64) assert.ok(lerp(s) >= COAST_H, 'inside the triangle the gap stays between its vertices');
  assert.ok(lerp(-0.01) < COAST_H, 'a hundredth of the edge outside it: ' + lerp(-0.01) + ' m, the sea\'s colour');
});
