import fs from 'node:fs';
import path from 'node:path';
import { test, assert } from '../unit-lib.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

const IN_USE = ['RNG', 'box', 'cellHash', 'cross', 'cumulus', 'hfl', 'hk', 'ihash', 'lathe', 'lch', 'lens', 'mul', 'norm',
  'prism', 'range', 'rock', 'smooth', 'sub', 'wall'];

function kitKeys() {
  const s = read('src/world/510-realms-kit.js'), m = /var KITAPI = \{([\s\S]*?)\n {2}\};/.exec(s);
  assert.ok(m, 'KITAPI found in 510-realms-kit.js');
  return [...m[1].replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(\w+)\s*:/g)].map((x) => x[1]).sort();
}
function realmUses() {
  const files = fs.readdirSync(path.join(ROOT, 'src')).filter((f) => /^realm-.*\.js$/.test(f));
  assert.ok(files.length >= 3, 'the realm files found');
  const used = new Set();
  for (const f of files) {
    const s = read('src/' + f);
    for (const m of s.matchAll(/\b(K\d*)\.([A-Za-z_$][\w$]*)/g)) used.add(m[2]);
    assert.ok(!/\bW\.kit\.|\bWORLD\.kit\.|\bK\d*\[/.test(s), f + ': the kit read only as K.name');
  }
  return [...used].sort();
}

test('kit: KITAPI is the pinned set, no more, no less', () => {
  assert.deepEqual(kitKeys(), [...IN_USE].sort());
});

test('kit: every export is called by a realm, and every helper a realm calls is exported', () => {
  assert.deepEqual(realmUses(), kitKeys());
});
