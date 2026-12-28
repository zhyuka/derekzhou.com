// check.mjs: every static check, from one command (CI's validate job runs exactly this).
//   node tools/check.mjs              build once (tools/checks/00-*, 01-*, in order), then every other check in parallel
//   node tools/check.mjs --fast       no site build: src/ assembled, check-quick.mjs, then the checks marked "kind: fast"
//   node tools/check.mjs --only a,b   just these checks (by slug: 21-absences or absences), after the build
//   node tools/check.mjs --no-build   skip the build (build/site and build/src are already made)
//   node tools/check.mjs --scheduled  build once, then only the checks marked "kind: schedule" (weekly: scheduled.yml)
//   node tools/check.mjs --list       the checks and their kinds
//   node tools/check.mjs --shard i/n  the build, then only shard i's share of the checks (0 <= i < n; CI's validate job
//                                     runs n of these side by side, one a runner). The share: tools/checks/costs.json's
//                                     seconds a check (a hosted run's; a check it lacks counts 10 s), longest first, each
//                                     to the shard with the least so far, so every shard computes the same split.
//                                     With --prove, only the plants of the shard's checks. --shards n: the split, printed.
//   node tools/check.mjs --prove [--changed FILE [--base SHA]] [--dry]   (--dry: the plants it would run, listed, none run)
//                                     each check with a failure planted must fail: a check's plants are data beside it,
//                                     tools/checks/NN-slug.plants.json, and beside each file its `# plants-also: dir/*.ext` names
//                                     (the unit check: test/unit/<area>.plants.json), each file one JSON object keyed by the test
//                                     it proves, its plants one a line, so two PRs that add a check or a test never share a file.
//                                     --changed FILE (the gate: a PR's changed paths, one a line): only the plants a change
//                                     can break: those written in a changed file, and every plant of a check whose script, or a
//                                     tools/checks/lib/ file it names, changed. The whole set: weekly (scheduled.yml), ~8 min.
// Each check is tools/checks/NN-slug.sh, run from the repository's root in bash -eo pipefail, with RUNNER_TEMP its own
// folder (build/.check/<slug>), so checks that run side by side never share a scratch file. A check's output is shown
// whole when it fails, its last line when it passes. A check marked `# alone: <why>` (it measures time: a sound's start,
// a first paint) runs after the others, one at a time, so the checks beside it never slow what it measures (2026-11-23:
// on a 4-core hosted runner 38-sound started 0 notes by 4 s with 34 checks beside it, and 6 on the PC).
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawn, spawnSync } from 'node:child_process'; import { fileURLToPath, pathToFileURL } from 'node:url'; import crypto from 'node:crypto';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'tools/checks'), TMP = path.join(ROOT, 'build/.check');
const argv = process.argv.slice(2), has = (f) => argv.includes(f), val = (f) => { const i = argv.indexOf(f); return i >= 0 ? argv[i + 1] : null; };
const all = fs.readdirSync(DIR).filter((f) => /^\d\d-[\w-]+\.sh$/.test(f)).sort().map((f) => {
  const src = fs.readFileSync(path.join(DIR, f), 'utf8');
  return { file: f, slug: f.replace(/\.sh$/, ''), name: (src.match(/^# check: (.*)$/m) || [])[1] || f, kind: (src.match(/^# kind: (\w+)$/m) || [])[1] || '', alone: /^# alone: /m.test(src), apart: ((src.match(/^# apart: ([\w -]+?)\s*(?:\(|$)/m) || [])[1] || '').split(/\s+/).filter(Boolean), parts: +((src.match(/^# parts: (\d+)$/m) || [])[1] || 1), inputs: ((src.match(/^# inputs: (.+)$/m) || [])[1] || '').split(/\s+/).filter(Boolean) };
});
// (2026-11-24) a check marked `# parts: N` runs on a push as N checks, slug#0 .. slug#N-1, each with CHECK_PART=i/N, so
// the shards can take its parts side by side (35-birds: 177 s, the gate's long pole on a shard of its own). Its plants
// (--prove) and --only run it whole.
const expand = (list) => list.flatMap((c) => (c.parts > 1 ? Array.from({ length: c.parts }, (_, i) => Object.assign({}, c, { slug: c.slug + '#' + i, base: c.slug, part: i })) : [c]));
const build = all.filter((c) => c.kind === 'build'), rest = expand(all.filter((c) => c.kind !== 'build' && c.kind !== 'schedule')), sched = all.filter((c) => c.kind === 'schedule');

// bash and python3 as CI has them: on Windows, Git's bash (System32's is WSL's) and python3 as `python`
let BASH = 'bash'; const env = Object.assign({}, process.env);
if (process.platform === 'win32') {
  for (const b of ['C:/Program Files/Git/bin/bash.exe', 'C:/Program Files (x86)/Git/bin/bash.exe']) if (fs.existsSync(b)) { BASH = b; break; }
  if (!env.LC_ALL) env.LC_ALL = 'C.UTF-8';   // (Git Bash's grep -P wants a UTF-8 locale: security.txt's check)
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
// (CI lane, 2026-11-25, the hub's gate p90) a check marked `# inputs: GLOB ...` reads nothing but those files: its node
// processes run with tools/checks/lib/reads.mjs preloaded, and a run that read a file in the repository no glob matches
// fails, wherever it runs. Its key is the sha256 of its own script, this file, the preload, its part and every tracked
// file the globs match (path and bytes). With CHECK_CACHE (a branch's gate: main's results restored there) a check whose
// key is the one main passed on is not run again; with CHECK_CACHE_SAVE (main's gate) a pass writes its key there.
const READS = path.join(DIR, 'lib/reads.mjs'), CACHE = env.CHECK_CACHE ? path.resolve(ROOT, env.CHECK_CACHE) : null, CACHE_SAVE = env.CHECK_CACHE_SAVE ? path.resolve(ROOT, env.CHECK_CACHE_SAVE) : null;
const globRe = (g) => new RegExp('^' + g.split('**').map((x) => x.split('*').map((y) => y.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')).join('.*') + '$');
let TRACKED = null; const tracked = () => TRACKED || (TRACKED = spawnSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' }).stdout.split('\0').filter(Boolean));
function inputsOf(c) { const res = c.inputs.map(globRe); return tracked().filter((f) => res.some((r) => r.test(f))).sort(); }
function inputsKey(c) {
  const h = crypto.createHash('sha256');
  for (const f of [path.join(DIR, c.file), fileURLToPath(import.meta.url), READS]) h.update(fs.readFileSync(f)).update('\0');
  h.update(String(c.part ?? '') + '/' + String(c.parts) + '\0');
  for (const f of inputsOf(c)) h.update(f + '\0').update(fs.existsSync(path.join(ROOT, f)) ? fs.readFileSync(path.join(ROOT, f)) : '(gone)').update('\0');
  return h.digest('hex');
}
// the paths a run read that its inputs do not cover (the check's own scratch under build/, node_modules (package-lock
// is an input where it matters), .git, and the check's own machinery aside)
function strayReads(c, dir) {
  const ins = inputsOf(c), res = c.inputs.map(globRe), out = new Set();
  for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) for (const a of fs.readFileSync(path.join(dir, f), 'utf8').split('\n')) {
    const rel = path.relative(ROOT, a).split(path.sep).join('/');
    if (!a || rel.startsWith('..') || path.isAbsolute(rel) || rel === '' || /^(build|node_modules|\.git)(\/|$)/.test(rel)) continue;
    if (rel === 'tools/checks/' + c.file || rel === 'tools/checks/lib/reads.mjs' || rel === 'tools/checks' || rel === 'tools' || rel === 'tools/checks/lib') continue;
    if (res.some((r) => r.test(rel)) || ins.some((f) => f.startsWith(rel + '/'))) continue;   // (a file it declares, or a folder holding one)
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
// (2026-11-24) a write to a pipe that does not fit at once is queued, and process.exit() drops the queue: on a busy runner
// Linux gives a new pipe one 4 KB page (pipe-user-pages-soft), so main's gate 45405600566, twice, got check-shards.mjs's
// --prove --dry list without its end (24 KB; the birds plants, about line 220, never arrived). Every exit after output
// waits for stdout and stderr to drain first.
const done = async (code) => { await new Promise((r) => process.stdout.write('', r)); await new Promise((r) => process.stderr.write('', r)); process.exit(code); };
const N = Math.max(2, Math.min(os.cpus().length, 8));
// the shards (CI's validate matrix): a fixed split by recorded cost, so each runner takes its share and no other
function split(list, n) {
  let cost = {}; try { cost = JSON.parse(fs.readFileSync(path.join(DIR, 'costs.json'), 'utf8')); } catch (e) { /* every check 10 s */ }
  const of = (c) => (typeof cost[c.slug] === 'number' ? cost[c.slug] : 10);
  // (2026-11-25) a check marked `# apart: <check> ...` never shares a shard with those checks (any of their parts), either
  // way round, wherever there is a shard free of them: 24-unit beside 35-birds' 20 processes took 119 s, not 22, and
  // 13-rules-data's hook timing failed there. The least-loaded shard that keeps them apart, else the least-loaded.
  const load = Array(n).fill(0), at = new Map(), on = Array.from({ length: n }, () => []), base = (c) => c.base || c.slug;
  const clash = (c, d) => (c.part !== undefined && base(c) === base(d)) || c.apart.includes(base(d)) || d.apart.includes(base(c));   // (a parted check's parts always apart: one a shard)
  // (2026-11-25) the most kept apart placed first (the longest `# apart:` list), then by cost, longest first: placed by
  // cost alone, 43-dune-census took the second shard free of 35-birds before 24-unit's parts came, and a part shared it
  const ties = (c) => c.apart.length + (c.part !== undefined ? 1 : 0);   // (how kept apart: its list, and its own other parts)
  const last = (c) => c.alone;   // (the checks run alone: placed last, below)
  for (const c of [...list].sort((a, b) => ties(b) - ties(a) || of(b) - of(a) || (a.slug < b.slug ? -1 : 1))) {
    if (last(c)) continue;
    let k = -1; for (let j = 0; j < n; j++) if (!on[j].some((d) => clash(c, d)) && (k < 0 || load[j] < load[k])) k = j;
    if (k < 0) { k = 0; for (let j = 1; j < n; j++) if (load[j] < load[k]) k = j; }
    load[k] += of(c); at.set(c.slug, k); on[k].push(c);
  }
  // (CI lane, 2026-12-10, the hub's gate p90) the checks run alone are placed last, longest first, each on the shard with
  // the least summed seconds among those holding a part of a check main's cache can skip (`# inputs:`, 35-birds), never on
  // a shard free of one while there is such a shard. A check run alone adds its seconds to its shard's wall after the rest
  // (the pool runs them one at a time once the others are done). On a PR touching none of those inputs the part is
  // main's cached pass, so the timed checks wait behind nothing; the two shards free of 35-birds carry such a PR (24-unit,
  // 50-props), and with 38-sound and three others there they took 399 and 415 s against 195 and 181 without (48635522022,
  // 48631227033). On main, the shard with the most room. On a birds shard the part fills the runner, so what runs beside
  // it adds about its own seconds: the summed seconds are the right measure there. Their `# apart:` lists still hold.
  // (CI lane, 2026-12-11, the hub's ruling (a): they follow the slack) On main's gate (GITHUB_REF refs/heads/main) every
  // part of 35-birds runs, never a cached pass, and the two shards free of it finish first: 163-214 s against the birds
  // pole's 678-730, where 38-sound or 49-sound-cpu ran after a birds part (48644308628, 48661430648, 48676918417). So on
  // main they go to the shards free of a cached check's part, the one with the least summed seconds; on a branch, to the
  // birds shards as above. Every shard of a run reads the same ref, so a run keeps one split, and every check still runs
  // on every gate exactly once: only where moves. Placed after the rest, they move no other check (nor a cache key).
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
// --cache-key (with --shard): one key for the shard's checks that declare inputs, for the gate's cache of main's passes
// (validate.yml): "none" when the shard has none
if (has('--cache-key')) { const cs = (SH ? rest.filter((c) => inShard(c.slug)) : rest).filter((c) => c.inputs.length); console.log(cs.length ? crypto.createHash('sha256').update(cs.map((c) => c.slug + ':' + inputsKey(c)).join('\n')).digest('hex').slice(0, 32) : 'none'); await done(0); }
// --cache-keys: each check's key that declares inputs; --strays SLUG DIR: the paths in DIR's read lists its inputs miss (tests)
if (has('--cache-keys')) { for (const c of rest.filter((c) => c.inputs.length)) console.log(c.slug + ' ' + inputsKey(c)); await done(0); }
if (has('--strays')) { const c = rest.find((x) => x.slug === val('--strays')) || all.find((x) => x.slug === val('--strays')); for (const f of strayReads(c, argv[argv.indexOf('--strays') + 2])) console.log(f); await done(0); }
if (has('--list')) { for (const c of (SH ? rest.filter((c) => inShard(c.slug)) : [...build, ...rest, ...sched])) console.log(c.slug.padEnd(20) + (c.kind || '').padEnd(9) + c.name); await done(0); }   // (with --shard: that shard's checks)
if (val('--shards')) {
  const n = Number(val('--shards')), { at, load } = split(rest, n);
  for (let k = 0; k < n; k++) console.log(`shard ${k}/${n}  ${load[k].toFixed(0).padStart(4)} s  ` + rest.filter((c) => at.get(c.slug) === k).map((c) => c.slug).join(' '));
  await done(0);
}
const t0 = Date.now();
let results = [];

// the paths a plant may name for a changed path: the path itself and, for a source the build copies or assembles, its
// build/ outputs (site/ is served as written; src/<section dir> assembles into its script; the build's tools make all)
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
// a plant's cost in seconds, for dealing the plants to the prove shards (below), to 0.1 s (--dry prints it so, and a
// test replays the deal from those): a 35-birds plant its named test's seconds as a plant's run (prove-seconds.json,
// measured; a test not there its seconds in its part, birds-seconds.json, x 0.12: what a test takes alone at a plant's
// 60 visits over what it takes beside its part's others at the gate's, the median over #671's 88 plants, from 0.01 for a
// population test to 3.6 for a 4 s one), a unit plant its one area file, about 10 s, any other its check whole (its
// parts' seconds, costs.json), a self plant none (it runs in its check's own run), and the build twice more for one
// that rebuilds
let COSTS = null;
function plantCost(p) {
  if (!COSTS) {
    const read = (f, k) => { try { return JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'))[k] || {}; } catch (e) { return {}; } };
    let cost = {}; try { cost = JSON.parse(fs.readFileSync(path.join(DIR, 'costs.json'), 'utf8')); } catch (e) { /* none */ }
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
if (has('--prove')) {
  // each plant: one file changed (or made) for one check's run, then put back; the check must fail (or, expect "pass",
  // must pass). A check marked self has its own planted failures in its own run
  const P = []; let bad = 0;
  for (const c of all) {
    const f = path.join(DIR, c.file), also = (fs.readFileSync(f, 'utf8').match(/^# plants-also: (\S+)$/m) || [])[1];
    const from = [f];
    if (also) { const d = path.join(ROOT, path.dirname(also)), ext = path.extname(also); for (const g of fs.readdirSync(d).filter((x) => x.endsWith(ext)).sort()) from.push(path.join(d, g)); }
    // (each test's plants in the JSON beside it, keyed by the test: at, the test the plant proves; from, the file it is in;
    // line, the plant as one JSON line, its identity across a change and what CHECK_PLANT hands the check)
    for (const g of from) {
      const at = path.relative(ROOT, g).split(path.sep).join('/'), j = at.replace(/\.[^./]+$/, '') + '.plants.json';
      if (!fs.existsSync(path.join(ROOT, j))) continue;
      let d; try { d = JSON.parse(fs.readFileSync(path.join(ROOT, j), 'utf8')); } catch (e) { console.log('FAIL   ' + j + ': not JSON (' + e.message + ')'); bad = 1; continue; }
      if (!d || typeof d !== 'object' || Object.keys(d).join('\n') !== at || !Array.isArray(d[at]) || !d[at].every((p) => p && typeof p === 'object' && !Array.isArray(p))) { console.log('FAIL   ' + j + ': one key, the test beside it (' + at + '), its plants a list of objects'); bad = 1; continue; }
      for (const p of d[at]) P.push(Object.assign({}, p, { check: c.slug, at, from: j, line: JSON.stringify(p) }));
    }
  }
  let todo = P;
  if (val('--changed')) {
    const ch = new Set(fs.readFileSync(val('--changed'), 'utf8').split(/\r?\n/).map((l) => l.trim()).filter(Boolean));
    const libs = [...ch].filter((f) => f.startsWith('tools/checks/lib/')).map((f) => path.basename(f));
    // --base SHA (the gate: the merge base): a changed plants file (a PR adding a plant) runs only its new or changed
    // plants; a change to the test a plant proves, every plant of that test; to a check's script (or a lib it names),
    // every plant of the check. (2026-11-24: a PR adding one plant to 35-birds.sh re-ran all 13, each the 55 bird tests:
    // 49 minutes.) (2026-12-28: the plants moved from comment lines in the tests to the JSON beside each, the same rule.)
    const base = val('--base');
    const fresh = new Map();   // a plants file -> the plants new or changed in it at this head (a file new at this head: all)
    if (base && /^[0-9a-f]{7,40}$/.test(base)) for (const rel of ch) {
      if (!rel.endsWith('.plants.json') || !fs.existsSync(path.join(ROOT, rel))) continue;
      let old; try { old = spawnSync('git', ['show', `${base}:${rel}`], { cwd: ROOT, encoding: 'utf8' }); } catch (e) { continue; }
      if (old.status !== 0) continue;   // (a new file: every plant in it)
      let had; try { had = new Set(Object.values(JSON.parse(old.stdout)).flat().map((p) => JSON.stringify(p))); } catch (e) { continue; }
      fresh.set(rel, new Set(P.filter((p) => p.from === rel && !had.has(p.line)).map((p) => p.line)));
    }
    const whole = new Set(all.filter((c) => ch.has('tools/checks/' + c.file) || libs.some((b) => fs.readFileSync(path.join(DIR, c.file), 'utf8').includes(b))).map((c) => c.slug));
    // (CI lane, 2026-12-11, the hub's ruling (c)) and every plant whose target the change touches: the file a plant edits
    // (its "file"), or the build's copy of a changed source. A plant names the code it breaks; a change to that code can
    // leave the plant's find string gone or its check passing it, and before this only a change to the check or to the
    // plant's own line ran it again (#614 and #626 left plants on main that no longer failed their checks). Measured on
    // the 20 PRs merged before this: 0 to 7 plants more a PR, most of them unit plants of a few seconds.
    const targets = new Set([...ch].flatMap(builtTargets));
    todo = P.filter((p) => whole.has(p.check) || ch.has(p.at) || (ch.has(p.from) && (!fresh.has(p.from) || fresh.get(p.from).has(p.line))) || targets.has(p.file) || (targets.has('build/*') && String(p.file).startsWith('build/')));
    if (fresh.size) console.log(`--base: ${fresh.size} plants file(s) changed: their ${[...fresh.values()].reduce((n, x) => n + x.size, 0)} new or changed plant(s) run, not the rest`);
    console.log(`--changed: ${ch.size} path(s); ${todo.length} of ${P.length} plants a change there can break` + (whole.size ? ` (every plant of ${[...whole].join(', ')})` : ''));
  }
  // (sharded: every shard holds the whole checkout and builds the site before its plants, so the plants a change selects
  // are dealt out in turn, each to one shard, whatever its check: 2026-11-24, a branch changing test/unit/sky.mjs ran its
  // 31 plants, 25 s each, on the one shard of 24-unit for 13 minutes while the other four sat idle)
  // (CI lane, 2026-12-11, the hub's 15:09Z ask: prove was a bird-test PR's long pole) dealt by what each plant costs
  // (plantCost, above), not in turn: longest first, each to the shard with the least so far, ties to the earlier plant
  // and the lower shard (every shard computes the same deal). On #671's gate (48799090574) its 95 birds plants, by their
  // named tests alone, dealt in turn would have held the five shards 407-966 s; dealt so, 618 s each.
  const at = dealPlants(todo, SH ? SH[1] : 1);
  if (SH) todo = todo.filter((p, i) => at[i] === SH[0]);
  if (has('--dry')) { for (const p of todo) console.log('would  ' + p.check.padEnd(20) + ' ' + p.why + '  [' + plantCost(p).toFixed(1) + ' s]'); await done(bad); }   // (the plants it would run, none run)
  if (todo.length) for (const c of build) { const r = await run(c); report(r); if (!r.ok) process.exit(1); }
  for (const p of todo) {
    const c = pick(p.check)[0];
    if (p.self) { console.log('self   ' + c.slug.padEnd(20) + ' ' + p.why); continue; }
    const f = path.join(ROOT, p.file || p.create), keep = p.create ? null : fs.readFileSync(f);
    if (keep && !keep.toString('utf8').includes(p.find)) { console.log('FAIL   ' + c.slug.padEnd(20) + ' the plant\'s text is not in ' + p.file); bad = 1; continue; }
    fs.writeFileSync(f, keep ? keep.toString('utf8').replace(p.find, p.with) : 'planted\n');
    // (CHECK_PLANT_AT: the test the plant proves, its plants file's key; 24-unit.sh then runs only that area file. CHECK_PLANT:
    // the plant as one JSON line, so a check can run first the test it names: 35-birds.sh, 2026-12-10)
    const t0 = Date.now();
    let r; try { if (p.rebuild) for (const b of build) await run(b); r = await run(c, { CHECK_PLANT_AT: p.at, CHECK_PLANT: p.line }); } finally { if (keep) fs.writeFileSync(f, keep); else fs.rmSync(f); }
    if (p.rebuild) for (const b of build) await run(b);   // (a source plant: the build made from it, then made again from the source put back)
    const took = '  [' + ((Date.now() - t0) / 1000).toFixed(1) + ' s]';   // (its seconds, as --dry prints its cost: prove-seconds.json is refreshed from these)
    if (r.ok && /skipped here/.test(r.out)) { console.log('skip   ' + c.slug.padEnd(20) + ' ' + p.why + ' (the check does not run on this machine)'); continue; }
    const want = p.expect === 'pass', ok = r.ok === want;
    console.log((ok ? (want ? 'passes ' : 'caught ') : (want ? 'FAILED ' : 'MISSED ')) + c.slug.padEnd(20) + ' ' + p.why + took);
    const by = /^plant caught by: (.+)$/m.exec(r.out || '');   // (the test that failed, where the check says: a plant's "test")
    if (ok && !want && by) console.log('       by ' + by[1] + (p.test === by[1] ? '' : p.test ? ' (not its named test, "' + p.test + '")' : ' (name it: "test")'));
    if (!ok) { bad = 1; console.log(r.out.trim().split('\n').slice(-6).map((l) => '     | ' + l).join('\n')); }
  }
  const unproved = SH && SH[0] !== 0 ? [] : rest.concat(sched).filter((c) => !P.some((p) => p.check === (c.base || c.slug))).map((c) => c.base || c.slug).filter((x, i, a) => a.indexOf(x) === i);   // (sharded: shard 0 says it, once)   // (every check, --changed or not: a new check without a plant fails its own PR)
  if (unproved.length) { console.log('no plant: ' + unproved.join(', ')); bad = 1; }
  await done(bad);
}
if (has('--fast')) {
  results.push(...await pool([build.find((c) => /assemble/.test(c.slug))], 1));
  const quick = new Promise((res) => {   // (check-speed: check-quick side by side with the fast checks)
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
    results.push(...await pool(list.filter((c) => c.alone), 1));   // (after the others, one at a time: they measure time)
  }
}
const failed = results.filter((r) => !r.ok);
console.log((failed.length ? failed.length + ' of ' + results.length + ' checks failed: ' + failed.map((r) => r.c.slug).join(', ') : 'all ' + results.length + ' checks pass') + ' (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)');
await done(failed.length ? 1 : 0);
