import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawn, spawnSync } from 'node:child_process'; import { fileURLToPath, pathToFileURL } from 'node:url'; import crypto from 'node:crypto';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'tools/checks'), TMP = path.join(ROOT, 'build/.check');
const argv = process.argv.slice(2), has = (f) => argv.includes(f), val = (f) => { const i = argv.indexOf(f); return i >= 0 ? argv[i + 1] : null; };
const FLAGS = { '--only': 1, '--shard': 1, '--shards': 1, '--changed': 1, '--base': 1, '--strays': 2, '--list': 0, '--cache-key': 0, '--cache-keys': 0, '--prove': 0, '--dry': 0, '--fast': 0, '--scheduled': 0, '--no-build': 0 };
for (let i = 0; i < argv.length; i++) {
  const n = FLAGS[argv[i]], after = argv.slice(i + 1, i + 1 + (n || 0));
  if (n === undefined || after.length < n || after.some((x) => !x || x.startsWith('--'))) { console.error(`check.mjs: ${n === undefined ? 'no option' : 'no value for'} ${argv[i]} (it takes ${Object.keys(FLAGS).join(' ')})`); process.exit(2); }
  i += n;
}
const header = (j) => { try { return JSON.parse(fs.readFileSync(j, 'utf8')); } catch (e) { console.error(`check.mjs: ${path.relative(ROOT, j)} does not parse: ${e.message}`); process.exit(2); } };
const all = fs.readdirSync(DIR).filter((f) => /^\d\d-[\w-]+\.sh$/.test(f)).sort().map((f) => {
  const j = path.join(DIR, f.replace(/\.sh$/, '.json')), m = fs.existsSync(j) ? header(j) : {};
  return { file: f, slug: f.replace(/\.sh$/, ''), name: m.check || f, kind: m.kind || '', alone: !!m.alone, apart: m.apart || [], parts: +(m.parts || 1), inputs: m.inputs || [], also: m['plants-also'] };
});
const expand = (list) => list.flatMap((c) => (c.parts > 1 ? Array.from({ length: c.parts }, (_, i) => Object.assign({}, c, { slug: c.slug + '#' + i, base: c.slug, part: i })) : [c]));
const build = all.filter((c) => c.kind === 'build'), rest = expand(all.filter((c) => c.kind !== 'build' && c.kind !== 'schedule')), sched = all.filter((c) => c.kind === 'schedule');

let BASH = 'bash'; const env = Object.assign({}, process.env);
if (process.platform === 'win32') {
  for (const b of ['C:/Program Files/Git/bin/bash.exe', 'C:/Program Files (x86)/Git/bin/bash.exe']) if (fs.existsSync(b)) { BASH = b; break; }
  if (!env.LC_ALL) env.LC_ALL = 'C.UTF-8';
  if (spawnSync('python3 -c 1', { shell: true }).status !== 0) {
    const shim = path.join(TMP, '_bin'); fs.mkdirSync(shim, { recursive: true });
    fs.writeFileSync(path.join(shim, 'python3'), '#!/bin/sh\nexec python "$@"\n', { mode: 0o755 });
    env.PATH = shim + path.delimiter + env.PATH;
  }
}
function run(c, extraEnv) {
  const tmp = path.join(TMP, c.slug); fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  const t0 = Date.now();
  return new Promise((res) => {
    const p = spawn(BASH, ['-eo', 'pipefail', path.join(DIR, c.file)], { cwd: ROOT, env: Object.assign({}, env, { RUNNER_TEMP: tmp }, c.part !== undefined ? { CHECK_PART: `${c.part}/${c.parts}` } : {}, extraEnv || {}) });
    let out = ''; p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
    p.on('close', (code) => res({ c, ok: code === 0, code, out, s: (Date.now() - t0) / 1000 }));
  });
}
const READS = path.join(DIR, 'lib/reads.mjs'), CACHE = env.CHECK_CACHE ? path.resolve(ROOT, env.CHECK_CACHE) : null, CACHE_SAVE = env.CHECK_CACHE_SAVE ? path.resolve(ROOT, env.CHECK_CACHE_SAVE) : null;
const globRe = (g) => new RegExp('^' + g.split('**').map((x) => x.split('*').map((y) => y.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')).join('.*') + '$');
let TRACKED = null; const stop = (m) => { console.error('check.mjs: ' + m); process.exit(2); };
function tracked() {
  if (TRACKED) return TRACKED;
  const r = spawnSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.status !== 0 || !r.stdout) stop('git ls-files failed, so no check\'s inputs can be read: ' + (r.stderr || String(r.error || 'no file')).trim());
  return (TRACKED = r.stdout.split('\0').filter(Boolean));
}
function inputsOf(c) {
  const res = c.inputs.map(globRe), none = c.inputs.filter((g, i) => !tracked().some((f) => res[i].test(f)));
  if (none.length) stop(`${c.slug}'s inputs name ${none.join(', ')}, which no tracked file matches`);
  return tracked().filter((f) => res.some((r) => r.test(f))).sort();
}
function inputsKey(c) {
  const h = crypto.createHash('sha256');
  for (const f of [path.join(DIR, c.file), path.join(DIR, c.file.replace(/\.sh$/, '.json')), fileURLToPath(import.meta.url), READS]) h.update(fs.existsSync(f) ? fs.readFileSync(f) : '').update('\0');
  h.update(String(c.part ?? '') + '/' + String(c.parts) + '\0');
  for (const f of inputsOf(c)) h.update(f + '\0').update(fs.existsSync(path.join(ROOT, f)) ? fs.readFileSync(path.join(ROOT, f)) : '(gone)').update('\0');
  return h.digest('hex');
}
function strayReads(c, dir) {
  const ins = inputsOf(c), res = c.inputs.map(globRe), out = new Set();
  for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) for (const a of fs.readFileSync(path.join(dir, f), 'utf8').split('\n')) {
    const rel = path.relative(ROOT, a).split(path.sep).join('/');
    if (!a || rel.startsWith('..') || path.isAbsolute(rel) || rel === '' || /^(build|node_modules|\.git)(\/|$)/.test(rel)) continue;
    if (rel === 'tools/checks/' + c.file || rel === 'tools/checks/lib/reads.mjs' || rel === 'tools/checks' || rel === 'tools' || rel === 'tools/checks/lib') continue;
    if (res.some((r) => r.test(rel)) || ins.some((f) => f.startsWith(rel + '/'))) continue;
    out.add(rel);
  }
  return [...out].sort();
}
async function runChecked(c) {
  if (!c.inputs.length) return run(c);
  const key = inputsKey(c), kf = (d) => path.join(d, c.slug.replace('#', '.') + '.key');
  if (CACHE && fs.existsSync(kf(CACHE)) && fs.readFileSync(kf(CACHE), 'utf8').trim() === key) return { c, ok: true, code: 0, out: `cached: main's gate passed it on these very inputs (${inputsOf(c).length} files, key ${key.slice(0, 12)})`, s: 0 };
  const reads = path.join(TMP, '_reads', c.slug); fs.rmSync(reads, { recursive: true, force: true }); fs.mkdirSync(reads, { recursive: true });
  const r = await run(c, { NODE_OPTIONS: ((env.NODE_OPTIONS || '') + ' --import ' + pathToFileURL(READS).href).trim(), CHECK_READS: reads });
  const stray = strayReads(c, reads);
  if (stray.length) { r.ok = false; r.out += `\n::error::${c.slug} read ${stray.length} file(s) its # inputs do not name (its result could be reused when they change): ${stray.slice(0, 20).join(', ')}`; }
  if (r.ok && CACHE_SAVE) { fs.mkdirSync(CACHE_SAVE, { recursive: true }); fs.writeFileSync(kf(CACHE_SAVE), key + '\n'); }
  return r;
}
function report(r, quiet) {
  const last = r.out.trim().split('\n').filter(Boolean).pop() || '';
  console.log((r.ok ? 'ok  ' : 'FAIL') + ' ' + r.c.slug.padEnd(20) + (r.s.toFixed(1) + ' s').padStart(8) + '  ' + (r.ok ? last.slice(0, 100) : ''));
  if (!r.ok && !quiet) console.log(r.out.trim().split('\n').map((l) => '     | ' + l).join('\n'));
}
async function pool(list, n, extraEnv, quiet) {
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => { while (i < list.length) { const c = list[i++]; const r = extraEnv ? await run(c, extraEnv) : await runChecked(c); report(r, quiet); out.push(r); } }));
  return out;
}
const pick = (names) => names.split(',').map((n) => { const c = all.find((x) => x.slug === n || x.slug.replace(/^\d\d-/, '') === n) || rest.find((x) => x.slug === n); if (!c) { console.error('no check ' + n); process.exit(2); } return c; });
const done = async (code) => { await new Promise((r) => process.stdout.write('', r)); await new Promise((r) => process.stderr.write('', r)); process.exit(code); };
const N = Math.max(2, Math.min(os.cpus().length, 8));
function split(list, n) {
  let cost = {}; try { cost = JSON.parse(fs.readFileSync(path.join(DIR, 'costs.json'), 'utf8')); } catch (e) { }
  const of = (c) => (typeof cost[c.slug] === 'number' ? cost[c.slug] : 10);
  const load = Array(n).fill(0), at = new Map(), on = Array.from({ length: n }, () => []), base = (c) => c.base || c.slug;
  const clash = (c, d) => (c.part !== undefined && base(c) === base(d)) || c.apart.includes(base(d)) || d.apart.includes(base(c));
  const ties = (c) => c.apart.length + (c.part !== undefined ? 1 : 0);
  const last = (c) => c.alone;
  for (const c of [...list].sort((a, b) => ties(b) - ties(a) || of(b) - of(a) || (a.slug < b.slug ? -1 : 1))) {
    if (last(c)) continue;
    let k = -1; for (let j = 0; j < n; j++) if (!on[j].some((d) => clash(c, d)) && (k < 0 || load[j] < load[k])) k = j;
    if (k < 0) { k = 0; for (let j = 1; j < n; j++) if (load[j] < load[k]) k = j; }
    load[k] += of(c); at.set(c.slug, k); on[k].push(c);
  }
  const all = Array.from({ length: n }, (_, j) => j), room = all.filter((j) => on[j].some((d) => d.inputs.length > 0));
  const onMain = process.env.GITHUB_REF === 'refs/heads/main', free = all.filter((j) => !room.includes(j));
  for (const c of [...list].filter(last).sort((a, b) => of(b) - of(a) || (a.slug < b.slug ? -1 : 1))) {
    const pick = onMain ? free : room, js = pick.length ? pick : all;
    let k = -1; for (const j of js) if (on[j].every((d) => !clash(c, d)) && (k < 0 || load[j] < load[k])) k = j;
    if (k < 0) for (const j of js) if (k < 0 || load[j] < load[k]) k = j;
    load[k] += of(c); at.set(c.slug, k); on[k].push(c);
  }
  return { at, load };
}
const SH = val('--shard') ? val('--shard').split('/').map(Number) : null;
if (SH && !(SH.length === 2 && Number.isInteger(SH[0]) && Number.isInteger(SH[1]) && SH[1] >= 1 && SH[0] >= 0 && SH[0] < SH[1])) { console.error('--shard i/n: 0 <= i < n'); process.exit(2); }
const inShard = (slug) => !SH || split(rest, SH[1]).at.get(slug) === SH[0];
if (has('--cache-key')) { const cs = (SH ? rest.filter((c) => inShard(c.slug)) : rest).filter((c) => c.inputs.length); console.log(cs.length ? crypto.createHash('sha256').update(cs.map((c) => c.slug + ':' + inputsKey(c)).join('\n')).digest('hex').slice(0, 32) : 'none'); await done(0); }
if (has('--cache-keys')) { for (const c of rest.filter((c) => c.inputs.length)) console.log(c.slug + ' ' + inputsKey(c)); await done(0); }
if (has('--strays')) { const c = rest.find((x) => x.slug === val('--strays')) || all.find((x) => x.slug === val('--strays')); for (const f of strayReads(c, argv[argv.indexOf('--strays') + 2])) console.log(f); await done(0); }
if (has('--list')) { for (const c of (SH ? rest.filter((c) => inShard(c.slug)) : [...build, ...rest, ...sched])) console.log(c.slug.padEnd(20) + (c.kind || '').padEnd(9) + c.name); await done(0); }
if (val('--shards')) {
  const n = Number(val('--shards')), { at, load } = split(rest, n);
  for (let k = 0; k < n; k++) console.log(`shard ${k}/${n}  ${load[k].toFixed(0).padStart(4)} s  ` + rest.filter((c) => at.get(c.slug) === k).map((c) => c.slug).join(' '));
  await done(0);
}
const t0 = Date.now();
let results = [];

const BUILD_TOOL = ['tools/build.mjs', 'tools/minify.mjs', 'tools/parts.mjs', 'tools/glslmin.mjs'];
function builtTargets(f) {
  const out = [f], both = (n) => out.push('build/src/' + n, 'build/site/' + n);
  if (BUILD_TOOL.includes(f)) out.push('build/*');
  else if (f.startsWith('site/')) out.push('build/' + f);
  else if (f.startsWith('src/world/')) both('world.js');
  else if (f.startsWith('src/birds/inkbirds/')) both('inkbirds.js');
  else { const m = /^src\/(?:birds\/model\/)?([\w.-]+\.js)$/.exec(f); if (m) both(m[1]); }
  return out;
}
let COSTS = null;
function plantCost(p) {
  if (!COSTS) {
    const read = (f, k) => { try { return JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'))[k] || {}; } catch (e) { return {}; } };
    let cost = {}; try { cost = JSON.parse(fs.readFileSync(path.join(DIR, 'costs.json'), 'utf8')); } catch (e) { }
    COSTS = { cost, alone: read('prove-seconds.json', 'tests'), part: read('birds-seconds.json', 'seconds') };
  }
  const { cost, alone, part } = COSTS, of = (slug) => Object.keys(cost).filter((k) => k === slug || k.startsWith(slug + '#')).reduce((t, k) => t + cost[k], 0);
  let s;
  if (p.self) s = 0;
  else if (p.check === '24-unit') s = 10;
  else if (p.check === '35-birds' && p.test) s = typeof alone[p.test] === 'number' ? alone[p.test] : (typeof part[p.test] === 'number' ? part[p.test] : 30) * 0.12;
  else s = of(p.check) || 10;
  if (p.rebuild && !p.self) s += 2 * (of('00-assemble') + of('01-build'));
  return Math.round(s * 10) / 10;
}
function dealPlants(list, n) {
  const order = list.map((p, i) => i).sort((a, b) => plantCost(list[b]) - plantCost(list[a]) || a - b);
  const load = Array(n).fill(0), at = Array(list.length);
  for (const i of order) { let k = 0; for (let j = 1; j < n; j++) if (load[j] < load[k]) k = j; at[i] = k; load[k] += plantCost(list[i]); }
  return at;
}
const runs = (c) => (fs.readFileSync(path.join(DIR, c.file), 'utf8').match(/\b(?:tools\/(?!gpu\/|checks\/lib\/)|test\/(?:sims\/|shaders))[\w./-]*\.(?:mjs|cjs|js|py)\b/g) || []).filter((f) => !BUILD_TOOL.includes(f) && fs.existsSync(path.join(ROOT, f)));
if (has('--prove')) {
  const P = []; let bad = 0;
  for (const c of all) {
    const f = path.join(DIR, c.file), also = c.also;
    const from = [f];
    if (also) { const d = path.join(ROOT, path.dirname(also)), ext = path.extname(also); for (const g of fs.readdirSync(d).filter((x) => x.endsWith(ext)).sort()) from.push(path.join(d, g)); }
    for (const g of from) {
      const at = path.relative(ROOT, g).split(path.sep).join('/'), j = at.replace(/\.[^./]+$/, '') + '.plants.json';
      if (!fs.existsSync(path.join(ROOT, j))) continue;
      let d; try { d = JSON.parse(fs.readFileSync(path.join(ROOT, j), 'utf8')); } catch (e) { console.log('FAIL   ' + j + ': not JSON (' + e.message + ')'); bad = 1; continue; }
      if (!d || typeof d !== 'object' || Object.keys(d).join('\n') !== at || !Array.isArray(d[at]) || !d[at].every((p) => p && typeof p === 'object' && !Array.isArray(p))) { console.log('FAIL   ' + j + ': one key, the test beside it (' + at + '), its plants a list of objects'); bad = 1; continue; }
      for (const p of d[at]) P.push(Object.assign({}, p, { check: c.slug, at, from: j, line: JSON.stringify(p) }));
    }
  }
  let todo = P;
  if (val('--only')) { const only = new Set(pick(val('--only')).map((c) => c.base || c.slug)); todo = P.filter((p) => only.has(p.check)); }
  if (val('--changed')) {
    const ch = new Set(fs.readFileSync(val('--changed'), 'utf8').split(/\r?\n/).map((l) => l.trim()).filter(Boolean));
    const libs = [...ch].filter((f) => f.startsWith('tools/checks/lib/')).map((f) => path.basename(f));
    const base = val('--base');
    const fresh = new Map();
    if (base && /^[0-9a-f]{7,40}$/.test(base)) for (const rel of ch) {
      if (!rel.endsWith('.plants.json') || !fs.existsSync(path.join(ROOT, rel))) continue;
      let old; try { old = spawnSync('git', ['show', `${base}:${rel}`], { cwd: ROOT, encoding: 'utf8' }); } catch (e) { continue; }
      if (old.status !== 0) continue;
      let had; try { had = new Set(Object.values(JSON.parse(old.stdout)).flat().map((p) => JSON.stringify(p))); } catch (e) { continue; }
      fresh.set(rel, new Set(P.filter((p) => p.from === rel && !had.has(p.line)).map((p) => p.line)));
    }
    const whole = new Set(all.filter((c) => ch.has('tools/checks/' + c.file) || libs.some((b) => fs.readFileSync(path.join(DIR, c.file), 'utf8').includes(b)) || runs(c).some((f) => ch.has(f))).map((c) => c.slug));
    const targets = new Set([...ch].flatMap(builtTargets));
    todo = todo.filter((p) => whole.has(p.check) || ch.has(p.at) || (ch.has(p.from) && (!fresh.has(p.from) || fresh.get(p.from).has(p.line))) || targets.has(p.file) || (targets.has('build/*') && String(p.file).startsWith('build/')));
    if (fresh.size) console.log(`--base: ${fresh.size} plants file(s) changed: their ${[...fresh.values()].reduce((n, x) => n + x.size, 0)} new or changed plant(s) run, not the rest`);
    console.log(`--changed: ${ch.size} path(s); ${todo.length} of ${P.length} plants a change there can break` + (whole.size ? ` (every plant of ${[...whole].join(', ')})` : ''));
  }
  const at = dealPlants(todo, SH ? SH[1] : 1);
  if (SH) todo = todo.filter((p, i) => at[i] === SH[0]);
  if (has('--dry')) { for (const p of todo) console.log('would  ' + p.check.padEnd(20) + ' ' + p.why + '  [' + plantCost(p).toFixed(1) + ' s]'); await done(bad); }
  if (todo.length && !has('--no-build')) for (const c of build) { const r = await run(c); report(r); if (!r.ok) process.exit(1); }
  let undo = null;
  for (const [sig, code] of [['SIGINT', 130], ['SIGTERM', 143], ['SIGHUP', 129]]) process.on(sig, () => process.exit(code));
  process.on('exit', () => { if (undo) undo(); });
  for (const p of todo) {
    const c = pick(p.check)[0];
    if (p.self) { console.log('self   ' + c.slug.padEnd(20) + ' ' + p.why); continue; }
    const f = path.join(ROOT, p.file || p.create), keep = p.create ? null : fs.readFileSync(f);
    if (p.create && fs.existsSync(f)) { console.log('FAIL   ' + c.slug.padEnd(20) + ' ' + p.create + ' exists: a plant creates a new file, and removes it after'); bad = 1; continue; }
    if (keep && p.find === p.with) { console.log('FAIL   ' + c.slug.padEnd(20) + ' the plant changes nothing: ' + p.why); bad = 1; continue; }
    if (keep && !keep.toString('utf8').includes(p.find)) { console.log('FAIL   ' + c.slug.padEnd(20) + ' the plant\'s text is not in ' + p.file); bad = 1; continue; }
    undo = () => { if (keep) fs.writeFileSync(f, keep); else fs.rmSync(f, { force: true }); undo = null; };
    fs.writeFileSync(f, keep ? keep.toString('utf8').replace(p.find, () => p.with) : 'planted\n');
    const t0 = Date.now();
    let r; try { if (p.rebuild) for (const b of build) await run(b); r = await run(c, { CHECK_PLANT_AT: p.at, CHECK_PLANT: p.line }); } finally { if (undo) undo(); }
    if (p.rebuild) for (const b of build) await run(b);
    const took = '  [' + ((Date.now() - t0) / 1000).toFixed(1) + ' s]';
    if (r.ok && /skipped here/.test(r.out)) { console.log('skip   ' + c.slug.padEnd(20) + ' ' + p.why + ' (the check does not run on this machine)'); continue; }
    const want = p.expect === 'pass', ok = r.ok === want;
    console.log((ok ? (want ? 'passes ' : 'caught ') : (want ? 'FAILED ' : 'MISSED ')) + c.slug.padEnd(20) + ' ' + p.why + took);
    const by = /^plant caught by: (.+)$/m.exec(r.out || '');
    if (ok && !want && by) console.log('       by ' + by[1] + (p.test === by[1] ? '' : p.test ? ' (not its named test, "' + p.test + '")' : ' (name it: "test")'));
    if (!ok) { bad = 1; console.log(r.out.trim().split('\n').slice(-6).map((l) => '     | ' + l).join('\n')); }
  }
  const unproved = SH && SH[0] !== 0 ? [] : rest.concat(sched).filter((c) => !P.some((p) => p.check === (c.base || c.slug) && p.expect !== 'pass')).map((c) => c.base || c.slug).filter((x, i, a) => a.indexOf(x) === i);
  if (unproved.length) { console.log('no plant: ' + unproved.join(', ')); bad = 1; }
  await done(bad);
}
if (has('--fast')) {
  results.push(...await pool([build.find((c) => /assemble/.test(c.slug))], 1));
  const quick = new Promise((res) => {
    const t0 = Date.now(), p = spawn(process.execPath, [path.join(ROOT, 'tools/check-quick.mjs')], { cwd: ROOT }); let out = '';
    p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
    p.on('close', (code) => { const r = { c: { slug: 'check-quick' }, ok: code === 0, out, s: (Date.now() - t0) / 1000 }; report(r); res(r); });
  });
  const [fq, fr] = await Promise.all([quick, pool(rest.filter((c) => c.kind === 'fast'), N)]);
  results.push(fq, ...fr);
} else {
  if (!has('--no-build')) for (const c of build) { const r = await run(c); report(r); results.push(r); if (!r.ok) break; }
  if (results.every((r) => r.ok)) {
    const list = val('--only') ? pick(val('--only')) : has('--scheduled') ? sched : rest.filter((c) => inShard(c.slug));
    results.push(...await pool(list.filter((c) => !c.alone), N));
    results.push(...await pool(list.filter((c) => c.alone), 1));
  }
}
const failed = results.filter((r) => !r.ok);
console.log((failed.length ? failed.length + ' of ' + results.length + ' checks failed: ' + failed.map((r) => r.c.slug).join(', ') : 'all ' + results.length + ' checks pass') + ' (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)');
await done(failed.length ? 1 : 0);
