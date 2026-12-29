import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makePlan } from './plan.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TS = 'typescript@5.6.3';
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'tsc-world-'));
process.on('exit', () => fs.rmSync(out, { recursive: true, force: true }));
execFileSync(process.execPath, [path.join(ROOT, 'tools/parts.mjs'), 'assemble', path.join(ROOT, 'src'), out], { stdio: 'ignore' });
const CASTS = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/types/casts.json'), 'utf8'));
function cast(name, t) {
  for (const [find, put] of CASTS[name] || []) {
    if (t.split(find).length !== 2) { process.stderr.write(`tools/tsc.mjs: ${name} no longer holds, once, its cast's anchor ${JSON.stringify(find)}: update tools/types/casts.json\n`); process.exit(2); }
    t = t.replace(find, () => put);
  }
  return t;
}
const wf = path.join(out, 'world.js'), worldPlain = fs.readFileSync(wf, 'utf8'), worldRaw = cast('world.js', worldPlain);
fs.writeFileSync(wf, worldRaw.replace(/\bmodule\b/g, 'CJS_MODULE').replace(/\brequire\(/g, 'CJS_REQUIRE(')
  .replace('var CJS_MODULE = undefined', 'var CJS_MODULE = /** @type {any} */ (undefined)'));
function startsOf(dir, asm, keep) {
  const starts = []; let pos = 0;
  for (const f of fs.readdirSync(path.join(ROOT, dir)).filter((x) => /^\d{3}-.*\.js$/.test(x) && keep(x)).sort()) {
    const t = fs.readFileSync(path.join(ROOT, dir, f), 'utf8'), probe = t.split('\n').find((l) => l.trim().length > 20 && !l.includes('@glsl'));
    const i = probe ? asm.indexOf(probe, pos) : -1; if (i < 0) continue;
    starts.push([asm.slice(0, i).split('\n').length - (t.slice(0, t.indexOf(probe)).split('\n').length - 1), dir + '/' + f]); pos = i;
  }
  return starts;
}
const inPart = (starts, line) => { let s = starts[0]; for (const x of starts) if (x[0] <= line) s = x; return s ? `${s[1]}:${line - s[0] + 1}` : null; };
const starts = startsOf('src/world', worldPlain, () => true);
const realms = fs.readdirSync(path.join(ROOT, 'src')).filter((f) => /^realm-.*\.js$/.test(f)).map((f) => path.join(ROOT, 'src', f));
const soundCopies = ['sound.js', 'score.js'].map((f) => { const c = path.join(out, f); fs.writeFileSync(c, cast(f, fs.readFileSync(path.join(ROOT, 'src', f), 'utf8'))); return c; });
const SITE_CASTS = {
  'site/hour.js': [
    ['var DAY = [', 'var DAY = /** @type {[string, number, number, string][]} */ (['],
    ["['night', 21, 29, '#17234f']];", "['night', 21, 29, '#17234f']]);"],
    ["ab = SHAPES[j][0].split('/');", "ab = /** @type {any} */ (SHAPES[j][0].split('/'));"],
    ["pre = document.querySelector('link.still');", "pre = /** @type {HTMLLinkElement | null} */ (document.querySelector('link.still'));"]],
  'site/site.js': [["var link = document.getElementById('email-link');", "var link = /** @type {HTMLAnchorElement | null} */ (document.getElementById('email-link'));"],
    ["var rest = document.querySelector('.paper .rest'),", "var rest = /** @type {HTMLElement | null} */ (document.querySelector('.paper .rest')),"]],
};
const siteCopies = [];
for (const [f, casts] of Object.entries(SITE_CASTS)) {
  let t = fs.readFileSync(path.join(ROOT, f), 'utf8');
  for (const [find, put] of casts) {
    if (t.split(find).length !== 2) { process.stderr.write(`tools/tsc.mjs: ${f} no longer holds, once, its cast's anchor ${JSON.stringify(find)}: update SITE_CASTS\n`); process.exit(2); }
    t = t.replace(find, put);
  }
  const c = path.join(out, path.basename(f)); fs.writeFileSync(c, cast(path.basename(f), t)); siteCopies.push(c);
}
const modelDir = path.join(ROOT, 'src/birds/model'), modelCopies = [];
for (const f of fs.readdirSync(modelDir).filter((x) => x.endsWith('.js')).sort()) {
  const c = path.join(out, 'model-' + f); fs.writeFileSync(c, fs.readFileSync(path.join(modelDir, f), 'utf8').replace(/\bmodule\b/g, 'CJS_MODULE')); modelCopies.push(c);
}
const ib = path.join(out, 'inkbirds.js'), ibAsm = fs.readFileSync(ib, 'utf8'), ibStarts = startsOf('src/birds/inkbirds', ibAsm, (x) => !x.endsWith('.ship.js'));
fs.writeFileSync(ib, cast('inkbirds.js', ibAsm));
const pw = path.join(out, 'plan.js'), pwText = makePlan(worldRaw).text, pwLines = pwText.split('\n'), wLines = worldRaw.split('\n');
fs.writeFileSync(pw, pwText.replace(/\bmodule\b/g, 'CJS_MODULE').replace(/\brequire\(/g, 'CJS_REQUIRE(')
  .replace('var CJS_MODULE = undefined', 'var CJS_MODULE = /** @type {any} */ (undefined)'));
function planAt(n) {
  const line = pwLines[n - 1] || '', at = line.trim().length > 20 ? wLines.indexOf(line) : -1;
  return at >= 0 ? inPart(starts, at + 1) : `tools/plan.mjs (the worker's line ${n})`;
}

const PASSES = [
  ['the assembled world', [wf], (f, n) => f === 'world.js' && inPart(starts, n)],
  ['the realm scripts', realms, (f, n) => /^realm-/.test(f) && `src/${f}:${n}`],
  ['the sound scripts', soundCopies, (f, n) => /^(sound|score)\.js$/.test(f) && `src/${f}:${n}`],
  ["the page's scripts", siteCopies, (f, n) => /^(hour|site)\.js$/.test(f) && `site/${f}:${n}`],
  ['the wing model', modelCopies, (f, n) => /^model-/.test(f) && `src/birds/model/${f.slice(6)}:${n}`],
  ['the ink birds', [ib], (f, n) => f === 'inkbirds.js' && inPart(ibStarts, n)],
  ["the plan's worker", [pw], (f, n) => f === 'plan.js' && planAt(n), 'es2020,webworker', 'plan.d.ts'],
];
const which = process.platform === 'win32' ? 'where tsc.cmd' : 'command -v tsc';
let bin; try { bin = execFileSync('npx', ['-y', '-p', TS, '-c', which], { encoding: 'utf8', shell: process.platform === 'win32' }).trim().split(/\r?\n/)[0]; }
catch (e) { process.stderr.write(`tools/tsc.mjs: npx could not fetch ${TS}: ${e.message}\n`); process.exit(2); }
const TSC = path.join(fs.realpathSync(path.dirname(bin)), '..', 'typescript', 'bin', 'tsc');
const run = ([, files, , lib = 'es2020,dom', types = 'world.d.ts']) => new Promise((res) => execFile(process.execPath, [TSC, '--allowJs', '--checkJs', '--noEmit', '--target', 'es2020', '--lib', lib,
  ...files, path.join(ROOT, 'tools/types', types)], { encoding: 'utf8', maxBuffer: 1 << 26 }, (err, stdout, stderr) => res({ failed: !!err, stdout, stderr })));
const results = []; let next = 0;
await Promise.all(Array.from({ length: Math.min(PASSES.length, Math.max(2, Math.min(os.cpus().length, 4))) }, async () => { while (next < PASSES.length) { const i = next++; results[i] = await run(PASSES[i]); } }));
let bad = 0;
PASSES.forEach(([name, , where], i) => {
  const r = results[i]; let n = 0;
  for (const l of r.stdout.split('\n')) {
    const m = /([^/\\]*)\((\d+),\d+\): (error TS\d+: .*)/.exec(l) || /()()(error TS\d+: .*)/.exec(l); if (!m) continue;
    console.log(`${(m[1] && where(m[1], +m[2])) || (m[1] ? `${m[1]}:${m[2]}` : 'tsc')}  ${m[3]}`); n++;
  }
  if (r.failed && !n) { process.stderr.write(r.stderr || r.stdout || 'tsc did not run\n'); bad = 2; }
  console.log(`tsc --checkJs: ${n} error(s) in ${name}`);
  if (n) bad = bad || 1;
});
process.exit(bad);
