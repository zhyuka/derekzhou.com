import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const WRITE = process.argv.includes('--write');

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'unit-'));
process.on('exit', () => fs.rmSync(TMP, { recursive: true, force: true }));
execFileSync(process.execPath, [path.join(ROOT, 'tools', 'parts.mjs'), 'assemble', path.join(ROOT, 'src'), path.join(TMP, 'src')], { stdio: 'ignore' });
const WORLD = fs.readFileSync(path.join(TMP, 'src', 'world.js'), 'utf8');
function cut(s, a, b, withEnd = false) {
  const i = s.indexOf(a);
  assert.ok(i >= 0 && s.indexOf(a, i + 1) < 0, 'anchor not found once in world.js: ' + JSON.stringify(a));
  const j = s.indexOf(b, i + a.length);
  assert.ok(j >= 0, 'end anchor not found after ' + JSON.stringify(a) + ': ' + JSON.stringify(b));
  return s.slice(i, withEnd ? j + b.length : j);
}
const STREAMS = cut(WORLD, '  function mix32(a) { a = (a + 0x9e3779b9) | 0; var t = a ^ (a >>> 16); t = Math.imul(t, 0x21f0aaad); t ^= t >>> 15; t = Math.imul(t, 0x735a2d97); return (t ^ (t >>> 15)) >>> 0; }', '  function s2l(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }');
const VEC = cut(WORLD, '  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }', '  var BUILD = ');

const GOLDS = {};
const goldFile = (key) => path.join(ROOT, 'test', 'golden', 'unit', key.split('.')[0] + '.json');
function golden(key, value) {
  const f = goldFile(key);
  if (!(f in GOLDS)) GOLDS[f] = WRITE ? {} : (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {});
  if (WRITE) { GOLDS[f][key] = value; return; }
  assert.ok(key in GOLDS[f], 'no golden value for ' + key + ' (node test/unit/<area>.mjs --write)');
  assert.deepEqual(value, GOLDS[f][key], key + ' changed (a deliberate change: node test/unit/<area>.mjs --write, and commit ' + path.relative(ROOT, f) + ')');
}
if (WRITE) process.on('beforeExit', () => {
  for (const [f, g] of Object.entries(GOLDS)) {
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, JSON.stringify(Object.fromEntries(Object.keys(g).sort().map((k) => [k, g[k]])), null, 1) + '\n');
    console.log('unit: wrote ' + path.relative(ROOT, f) + ' (' + Object.keys(g).length + ' values)');
  }
});
const md5 = () => crypto.createHash('md5');
function upd(h, v) {
  if (v === null || v === undefined) { h.update('~' + v); return; }
  if (ArrayBuffer.isView(v)) { h.update(v.constructor.name); h.update(Buffer.from(v.buffer, v.byteOffset, v.byteLength)); return; }
  if (typeof v === 'number') { const b = Buffer.alloc(8); b.writeDoubleLE(v); h.update(b); return; }
  if (Array.isArray(v)) { h.update('[' + v.length); v.forEach((x) => upd(h, x)); return; }
  if (typeof v === 'object') { const ks = Object.keys(v); h.update('{' + ks.join(',')); ks.forEach((k) => upd(h, v[k])); return; }
  h.update(String(v));
}
const digest = (...v) => { const h = md5(); v.forEach((x) => upd(h, x)); return h.digest('hex').slice(0, 12); };

export { test, assert, fs, os, path, vm, crypto, execFileSync, fileURLToPath, ROOT, TMP, WORLD, cut, golden, md5, upd, digest, STREAMS, VEC, WRITE };
