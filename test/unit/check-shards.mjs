// test/unit/check-shards.mjs: CI's validate job runs tools/check.mjs --shard i/n on n runners side by side (2026-11-24).
// Every check runs on exactly one shard, and the matrix in validate.yml is the n its command names, so no check is
// skipped and none runs twice.
// plant: {"file": "tools/check.mjs", "find": "const inShard = (slug) => !SH || split(rest, SH[1]).at.get(slug) === SH[0];", "with": "const inShard = (slug) => !SH || split(rest, SH[1]).at.get(slug) !== 1;", "why": "a shard that runs another shard's checks too"}
// plant: {"file": ".github/workflows/validate.yml", "find": "shard: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]", "with": "shard: [0, 1, 2, 3, 4, 5, 6, 7, 8]", "why": "a matrix one shard short of its command's n: that shard's checks never run"}
// plant: {"file": "tools/checks/lib/birds-parts.mjs", "find": "const k = load.indexOf(Math.min(...load));", "with": "const k = 0;", "why": "every birds test dealt to part 0: five parts run nothing, one runs the whole suite (the gate's pole back at the whole suite's time)"}
import { test, assert, fs, path, ROOT } from '../unit-lib.mjs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

const CHECK = path.join(ROOT, 'tools/check.mjs');
const list = (...a) => listAt(process.env.GITHUB_REF, ...a);
// (the hub's ruling (a), 2026-12-11) the split reads GITHUB_REF: main's gate places the checks run alone apart from a
// branch's, so the tests that pin the split pin both
const REFS = ['refs/heads/main', 'refs/heads/claude/check-shards'];
function listAt(ref, ...a) {
  const env = Object.assign({}, process.env); if (ref) env.GITHUB_REF = ref; else delete env.GITHUB_REF;
  const r = spawnSync(process.execPath, [CHECK, '--list', ...a], { cwd: ROOT, encoding: 'utf8', env });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.split('\n').filter(Boolean).map((l) => ({ slug: l.slice(0, 20).trim(), kind: l.slice(20, 29).trim() }));
}

test('check-shards: validate.yml\'s matrix is the n its command names, each shard once', () => {
  const y = fs.readFileSync(path.join(ROOT, '.github/workflows/validate.yml'), 'utf8').replace(/\r\n/g, '\n');
  const m = y.match(/^\s+shard: \[([\d, ]+)\]$/m);
  assert.ok(m, 'a matrix of shards');
  const shards = m[1].split(',').map((s) => Number(s.trim()));
  const ns = [...y.matchAll(/--shard \$\{\{ matrix\.shard \}\}\/(\d+)/g)].map((x) => Number(x[1]));
  assert.ok(ns.length >= 1, 'the checks sharded');
  assert.match(y, /--shard \$\{\{ matrix\.shard \}\}\/\$\{\{ needs\.plants\.outputs\.n \}\}/, 'the plants sharded over their own runners (the prove job)');
  for (const n of ns) assert.deepEqual(shards, Array.from({ length: n }, (_, i) => i), `the matrix is 0..${n - 1}`);
});

test('check-shards: every check that runs on a push is on exactly one shard, on main\'s gate and on a branch\'s', () => {
  const y = fs.readFileSync(path.join(ROOT, '.github/workflows/validate.yml'), 'utf8');
  const n = Number(y.match(/--shard \$\{\{ matrix\.shard \}\}\/(\d+)/)[1]);
  for (const ref of REFS) {
    const want = listAt(ref).filter((c) => c.kind !== 'build' && c.kind !== 'schedule').map((c) => c.slug).sort();
    const got = [];
    for (let i = 0; i < n; i++) got.push(...listAt(ref, '--shard', `${i}/${n}`).map((c) => c.slug));
    assert.deepEqual(got.sort(), want, `each check once over the shards (${ref})`);
    assert.ok(want.length > 20);
  }
  assert.deepEqual(listAt(REFS[0]).map((c) => c.slug).sort(), listAt(REFS[1]).map((c) => c.slug).sort(), 'the same checks on main\'s gate as on a branch\'s');
});

test('check-shards: a bad --shard is refused', () => {
  for (const a of ['5/5', '-1/5', 'x/5', '0/0']) {
    const r = spawnSync(process.execPath, [CHECK, '--list', '--shard', a], { cwd: ROOT, encoding: 'utf8' });
    assert.equal(r.status, 2, a);
  }
});

test('check-shards: every plant a change selects runs on exactly one shard, dealt out evenly (a parted or weekly check\'s too)', () => {
  const y = fs.readFileSync(path.join(ROOT, '.github/workflows/validate.yml'), 'utf8');
  const n = Number(y.match(/--shard \$\{\{ matrix\.shard \}\}\/(\d+)/)[1]);
  const os = require('node:os'), f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'plants-')), 'changed.txt');
  fs.writeFileSync(f, fs.readdirSync(path.join(ROOT, 'tools/checks')).filter((x) => /^\d\d-.*\.sh$/.test(x)).map((x) => 'tools/checks/' + x).join('\n') + '\n');
  const dry = (...a) => {
    const r = spawnSync(process.execPath, [CHECK, '--prove', '--changed', f, '--dry', ...a], { cwd: ROOT, encoding: 'utf8', maxBuffer: 16 << 20 });
    // (main's gate 45405600566 once got this list without its end, the birds plants missing, and passed every run since:
    // whatever it was, a list that is not whole says how it ended instead of failing on a missing line)
    const out = (r.stdout || '').split('\n'), tail = `status ${r.status}, signal ${r.signal}, ${(r.stdout || '').length} bytes out${r.error ? ', ' + r.error.code : ''}; stderr: ${(r.stderr || '').slice(-400)}`;
    assert.ok(r.status === 0 && !r.error, 'check.mjs --prove --dry ' + a.join(' ') + ' ran: ' + tail);
    const head = out.find((l) => l.startsWith('--changed: ')), w = out.filter((l) => l.startsWith('would  '));
    assert.ok(head, 'its --changed line: ' + tail);
    if (!a.length) assert.equal(w.length, +head.match(/; (\d+) of \d+ plants/)[1], 'every plant it selected listed (none lost): ' + tail);
    return w;
  };
  const all = dry(), shard = Array.from({ length: n }, (_, i) => dry('--shard', `${i}/${n}`));
  assert.ok(all.some((l) => /^would  35-birds /.test(l)), 'the birds check has plants (a parted check)');
  assert.ok(all.some((l) => /^would  15-security-txt /.test(l)), 'a weekly check has plants (in no shard\'s split)');
  assert.deepEqual(shard.flat().sort(), [...all].sort(), 'each plant once over the shards');
  // (CI lane, 2026-12-11, the hub's 15:09Z ask) dealt by cost, not in turn: the whole list's plants and costs dealt again
  // here, longest first, each to the shard with the least so far (ties: the earlier plant, the lower shard), are each
  // shard's list, and no shard ends more than one plant's cost over another
  const cost = (l) => { const m = /  \[(\d+(?:\.\d)?) s\]$/.exec(l); assert.ok(m, 'a plant listed with its cost: ' + l.slice(0, 120)); return +m[1]; };
  const order = all.map((l, i) => i).sort((a, b) => cost(all[b]) - cost(all[a]) || a - b), load = Array(n).fill(0), want = Array.from({ length: n }, () => []);
  for (const i of order) { const k = load.indexOf(Math.min(...load)); load[k] += cost(all[i]); want[k].push(i); }
  for (let k = 0; k < n; k++) assert.deepEqual(shard[k], want[k].sort((a, b) => a - b).map((i) => all[i]), `shard ${k}/${n}: the plants a longest-first deal by cost gives it`);
  const sum = shard.map((w) => w.reduce((t, l) => t + cost(l), 0)), big = Math.max(...all.map(cost));
  assert.ok(Math.max(...sum) - Math.min(...sum) <= big + 1e-6, `the plants dealt out by cost: ${sum.map((x) => x.toFixed(0)).join(', ')} s (at most ${big} s apart)`);
});
// plant: {"file": "tools/check.mjs", "find": "const order = list.map((p, i) => i).sort((a, b) => plantCost(list[b]) - plantCost(list[a]) || a - b);", "with": "const order = list.map((p, i) => i);", "why": "the plants dealt in their listed order to the least-loaded shard, not longest first: the last long birds plants land on shards already full"}
// plant: {"file": "tools/check.mjs", "find": "  else if (p.check === '35-birds' && p.test) s = typeof alone[p.test] === 'number' ? alone[p.test] : (typeof part[p.test] === 'number' ? part[p.test] : 30) * 0.12;\n", "with": "", "why": "a birds plant costed as its check whole: every one the same 2,231 s, so the deal is by count again"}
test('check-shards: a birds plant costs its named test\'s measured seconds as a plant\'s run, and the table holds most of the tests the plants name (the hub\'s 15:09Z ask, 2026-12-11)', () => {
  const t = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/checks/prove-seconds.json'), 'utf8')).tests;
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'plants-')), 'changed.txt');
  fs.writeFileSync(f, 'tools/checks/35-birds.sh\n');
  const r = spawnSync(process.execPath, [CHECK, '--prove', '--changed', f, '--dry'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 16 << 20 });
  assert.equal(r.status, 0, r.stderr);
  const P = fs.readFileSync(path.join(ROOT, 'tools/checks/35-birds.sh'), 'utf8').split('\n').filter((l) => l.startsWith('# plant: ')).map((l) => JSON.parse(l.slice(9)));
  const w = r.stdout.split('\n').filter((l) => l.startsWith('would  35-birds '));
  assert.equal(w.length, P.length, 'every birds plant listed');
  let seen = 0;
  for (const p of P) {
    const l = w.find((x) => x.startsWith('would  ' + '35-birds'.padEnd(20) + ' ' + p.why + '  [')); assert.ok(l, 'listed: ' + p.why);
    const c = +/\[(\d+(?:\.\d)?) s\]$/.exec(l)[1];
    if (typeof t[p.test] === 'number') { seen++; assert.equal(c, Math.round(t[p.test] * 10) / 10, `${p.why}: its named test's ${t[p.test]} s`); }
    else assert.ok(c < 200, `${p.why}: a test not measured costs its part's seconds x 0.12 (${c} s)`);
  }
  assert.ok(seen >= P.length * 3 / 4, `${P.length - seen} of ${P.length} birds plants name a test not in prove-seconds.json: refresh it from a prove's result lines`);
});
// plant: {"file": "tools/check.mjs", "find": " || targets.has(p.file) || (targets.has('build/*') && String(p.file).startsWith('build/')));", "with": ");", "why": "the gap back: a change to a plant's own target runs it no more (#614, #626 left plants on main that no longer failed)"}
// plant: {"file": "tools/check.mjs", "find": "  else if (f.startsWith('site/')) out.push('build/' + f);\n", "with": "", "why": "a change to a page or script served as written runs none of the plants on its built copy (build/site/hour.js)"}
test('check-shards: a change to the file a plant edits, or to the source of the built file it edits, runs that plant (the hub\'s ruling (c), 2026-12-11)', () => {
  const os = require('node:os'), d = fs.mkdtempSync(path.join(os.tmpdir(), 'targets-'));
  const dry = (paths) => {
    const f = path.join(d, 'changed.txt'); fs.writeFileSync(f, paths.join('\n') + '\n');
    const r = spawnSync(process.execPath, [CHECK, '--prove', '--changed', f, '--dry'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 16 << 20 });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.split('\n').filter((l) => l.startsWith('would  '));
  };
  const has = (w, check, why) => w.some((l) => l.startsWith('would  ' + check.padEnd(20) + ' ' + why));
  // a world section a unit plant edits (its line in test/unit/virga.mjs, not in the change)
  assert.ok(has(dry(['src/world/213-virga.js']), '24-unit', 'the strand blown by the wind itself'), 'a source a unit plant edits');
  // a bird's script a 35-birds plant edits
  assert.ok(has(dry(['src/birds/inkbirds/262-approach.js']), '35-birds', 'a bird never gives up its way in'), "a bird's script a birds plant edits");
  // served as written: site/hour.js, whose plants edit build/site/hour.js
  const hour = dry(['site/hour.js']);
  assert.ok(has(hour, '21-absences', 'a call to localStorage'), "site/hour.js: the plants on its built copy (build/site/hour.js)");
  assert.ok(hour.every((l) => !/^would  35-birds /.test(l)), 'and not every check\'s: ' + hour.length);
  // an assembled script: a world section, whose built world.js some plants edit; the build's tools, every built file's
  const worldPlants = dry(['src/world/286-hard-rule.js']).length, tool = dry(['tools/minify.mjs']).length;
  assert.ok(worldPlants >= 1 && tool >= hour.length, `a section's plants (${worldPlants}), the minifier's every built file's (${tool})`);
  assert.equal(dry(['docs/world.md']).length, 0, 'a doc no plant edits runs none');
  fs.rmSync(d, { recursive: true, force: true });
});
// plant: {"file": "test/unit/virga.mjs", "find": "\"find\": \"var LATE_HELD = [", "with": "\"find\": \"var LATE_HELD_GONE = [", "why": "a plant whose find string its target no longer holds: prove fails on it the day a change selects it (handoff, virga and a birds plant sat so on main, 2026-12-11)"}
test('check-shards: every plant on a source names a file that holds its find string (the hub\'s ruling (c), 2026-12-11)', () => {
  // (a plant on a build output is read after the build, by prove; one that makes its file has no find)
  const holders = [...fs.readdirSync(path.join(ROOT, 'tools/checks')).filter((f) => f.endsWith('.sh')).map((f) => ['tools/checks/' + f, '# plant: ']),
    ...fs.readdirSync(path.join(ROOT, 'test/unit')).filter((f) => f.endsWith('.mjs')).map((f) => ['test/unit/' + f, '// plant: ']),
    ...fs.readdirSync(path.join(ROOT, 'test')).filter((f) => f.endsWith('.mjs')).map((f) => ['test/' + f, '// plant: '])];
  const stale = []; let n = 0;
  for (const [h, mark] of holders) for (const l of fs.readFileSync(path.join(ROOT, h), 'utf8').split(/\r?\n/).filter((x) => x.startsWith(mark))) {
    let p; try { p = JSON.parse(l.slice(mark.length)); } catch (e) { stale.push(`${h}: a plant line that is not JSON`); continue; }
    if (!p.file || p.file.startsWith('build/') || p.find === undefined) continue;
    n++;
    const t = path.join(ROOT, p.file);
    if (!fs.existsSync(t)) stale.push(`${h}: ${p.file} is gone (${(p.why || '').slice(0, 60)})`);
    else if (!fs.readFileSync(t, 'utf8').includes(p.find)) stale.push(`${h}: ${p.file} no longer holds its find (${(p.why || '').slice(0, 60)})`);
  }
  assert.ok(n > 300, n + ' plants on a source');
  assert.deepEqual(stale, [], 'stale plants:\n' + stale.join('\n'));
});
// plant: {"file": "tools/checks/35-birds.sh", "find": "name the test that catches it\"; exit 0", "with": "the whole suite\"; skip=$np", "why": "a plant whose named test passes searches the whole suite again: 52 min a plant on #671's gate, prove the gate's long pole"}
test('check-shards: a 35-birds plant whose named test passes with it in is MISSED there, at once, never the whole suite (the hub\'s 15:09Z ask, 2026-12-11)', () => {
  // a plant line naming a quick test and planting nothing that test sees: the named test passes, so the run ends,
  // the check passing (prove: MISSED), in seconds; before, the whole suite (about an hour) looked for another catcher
  // (a stand-in node on PATH runs the first `node --test`, the named test, and only counts any after it: the suite's
  // hundred-odd tests are never run here, so a run that goes on into them is seen at once, and leaves nothing running)
  const os = require('node:os'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'named-only-')), bin = path.join(tmp, 'bin'), mark = path.join(tmp, 'tests');
  fs.mkdirSync(bin);
  fs.writeFileSync(path.join(bin, 'node'), `#!/bin/sh\nif [ "$1" = "--test" ]; then n=$(cat "${mark}" 2>/dev/null || echo 0); echo $((n + 1)) > "${mark}"; if [ "$n" -ge 1 ]; then echo "ok 1 - stand-in"; exit 0; fi; fi\nexec "${process.execPath}" "$@"\n`, { mode: 0o755 });
  const plant = JSON.stringify({ file: 'docs/world.md', find: 'x', with: 'y', why: 'a plant its named test does not see', test: 'the world left to itself: turns by bank, adds and takes out unseen, stays bounded' });
  const r = spawnSync('bash', ['-eo', 'pipefail', path.join(ROOT, 'tools/checks/35-birds.sh')], { cwd: ROOT, encoding: 'utf8', timeout: 180000, env: { ...process.env, PATH: bin + ':' + process.env.PATH, CHECK_PLANT_AT: 'tools/checks/35-birds.sh', CHECK_PLANT: plant, RUNNER_TEMP: tmp } });
  const tests = +(fs.existsSync(mark) ? fs.readFileSync(mark, 'utf8') : 0);
  fs.rmSync(tmp, { recursive: true, force: true });
  assert.ok(!r.error, 'ended: ' + (r.error && r.error.code));
  assert.equal(tests, 1, `one test run, its named test: ${tests} (the rest of the suite would have run)`);
  assert.equal(r.status, 0, 'the check passes: the plant is MISSED (' + (r.stdout || '').slice(-300) + ')');
  assert.match(r.stdout, /the plant's own test passed with the plant in \(the world left to itself[^)]*\), so that test does not catch it; a plant's run is its named test alone: name the test that catches it/);
  assert.doesNotMatch(r.stdout, /^birds: \d+ tests in/m, 'and no other test ran');
});
// plant: {"file": "tools/check.mjs", "find": "if (SH) todo = todo.filter((p, i) => at[i] === SH[0]);", "with": "if (SH) todo = todo.filter((p, i) => at[i] === 0);", "why": "every shard runs the same share of the plants: some twice, the rest never"}
// plant: {"file": "tools/check.mjs", "find": "if (SH) todo = todo.filter((p, i) => at[i] === SH[0]);", "with": "if (SH) todo = todo.filter((p) => inShard(p.check) || (SH[0] === 0 && !rest.some((c) => c.slug === p.check)));", "why": "the plants back on their check's shard: one shard runs a test file's 31 plants alone"}
// plant: {"file": "tools/check.mjs", "find": "if (SH) todo = todo.filter((p, i) => at[i] === SH[0]);", "with": "if (SH) todo = todo.filter((p, i) => i % SH[1] === SH[0]);", "why": "the plants dealt in turn again, by count: #671's five prove shards 407-966 s of birds plants, not 618 s each"}

// plant: {"file": "tools/check.mjs", "find": "sort((a, b) => ties(b) - ties(a) || of(b) - of(a)", "with": "sort((a, b) => of(b) - of(a)", "why": "placed by cost alone: the ground sweeps take the shards free of birds before 24-unit's parts, and a part falls back beside 35-birds"}
// plant: {"file": "tools/check.mjs", "find": "if (!on[j].some((d) => clash(c, d)) && (k < 0 || load[j] < load[k])) k = j;", "with": "if (k < 0 || load[j] < load[k]) k = j;", "why": "the apart header ignored: 24-unit's parts beside 35-birds' 20 processes again (119 s, not 22)"}
test('check-shards: a check marked `# apart:` shares no shard with the checks it names, either way round, and a parted check\'s parts none with each other (24-unit, 35-birds, 13-rules-data)', () => {
  const dir = path.join(ROOT, 'tools/checks'), apart = {};
  for (const f of fs.readdirSync(dir).filter((x) => /^\d\d-[\w-]+\.sh$/.test(x))) {
    const m = fs.readFileSync(path.join(dir, f), 'utf8').match(/^# apart: ([\w -]+?)\s*(?:\(|$)/m);
    if (m) apart[f.replace(/\.sh$/, '')] = m[1].split(/\s+/).filter(Boolean);
  }
  assert.ok(apart['24-unit'] && apart['24-unit'].includes('35-birds'), '24-unit keeps apart from 35-birds');
  assert.ok(apart['13-rules-data'] && apart['13-rules-data'].includes('35-birds'), '13-rules-data (it times a hook) keeps apart from 35-birds');
  // (the gate's own n, and the birds' parts + 2: the fewest that leave 24-unit's two parts the shards the birds parts do
  // not take, where the order of placing decides; five while 35-birds was three parts, eight at six)
  const gate = fs.readFileSync(path.join(ROOT, '.github/workflows/validate.yml'), 'utf8').match(/--shard \$\{\{ matrix\.shard \}\}\/(\d+)/)[1];
  const tight = String(Number(fs.readFileSync(path.join(dir, '35-birds.sh'), 'utf8').match(/^# parts: (\d+)$/m)[1]) + 2);
  const base = (s) => s.replace(/#\d+$/, '');
  for (const n of [...new Set([tight, gate])]) {
  const r = spawnSync(process.execPath, [CHECK, '--shards', n], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  for (const line of r.stdout.split('\n').filter(Boolean)) {
    const raw = line.replace(/^shard \d+\/\d+\s+\d+ s\s+/, '').split(/\s+/), on = raw.map(base);
    for (const p of raw.filter((x) => /#\d+$/.test(x))) assert.equal(on.filter((x) => x === base(p)).length, 1, `two parts of ${base(p)} share a shard: ${line}`);   // (a parted check's parts: one a shard)
    for (const [c, names] of Object.entries(apart)) if (on.includes(c)) for (const d of names) {
      if (d === c) assert.ok(on.filter((x) => x === c).length < 2, `two parts of ${c} share a shard: ${line}`);   // (a check naming itself: its parts apart)
      else assert.ok(!on.includes(d), `${c} shares a shard with ${d}: ${line}`);
    }
  }
  }
});

// plant: {"file": ".github/workflows/validate.yml", "find": "  prove:\n    needs: plants\n", "with": "  prove:\n    needs: [plants, validate]\n", "why": "the plants wait for the checks again: static's time their sum, not the slower of the two"}
// plant: {"file": ".github/workflows/validate.yml", "find": "--shard ${{ matrix.shard }}/${{ needs.plants.outputs.n }}\n", "with": "--shard ${{ matrix.shard }}/5\n", "why": "the prove runners deal the plants five ways whatever their number: a share never run"}
// plant: {"file": ".github/workflows/validate.yml", "find": "n=$(( (c + PLANTS_PER - 1) / PLANTS_PER ));", "with": "n=$(( c / PLANTS_PER ));", "why": "three plants, no runner: they never run"}
test('check-shards: the plants run on their own runners beside the checks, one runner per few plants, none when there are none (the hub\'s gate p90, 2026-11-25)', () => {
  const y = fs.readFileSync(path.join(ROOT, '.github/workflows/validate.yml'), 'utf8');
  const job = (name) => { const i = y.indexOf('\n  ' + name + ':\n'); assert.ok(i >= 0, name + ' job'); const j = y.slice(i + 1).search(/\n  [a-z]+:\n/); return y.slice(i, j < 0 ? undefined : i + 1 + j); };
  const v = job('validate'), pl = job('plants'), pr = job('prove');
  assert.ok(!v.split('\n').some((l) => !/^\s*#/.test(l) && /--prove/.test(l)), 'the checks\' job runs no plants');
  assert.match(pr, /\n    needs: plants\n/, 'prove waits for the plants\' list alone, not for the checks');
  assert.match(pr, /if: needs\.plants\.outputs\.n != '0'/, 'no runner when the change can break no plant');
  assert.match(pr, /shard: \$\{\{ fromJSON\(needs\.plants\.outputs\.shards\) \}\}/);
  assert.match(pr, /node tools\/check\.mjs --prove --changed "\$RUNNER_TEMP\/changed\.txt" --base "\$base" --shard \$\{\{ matrix\.shard \}\}\/\$\{\{ needs\.plants\.outputs\.n \}\}\n/, 'each runner its share of the n');
  assert.match(pl, /if: github\.ref != 'refs\/heads\/main'/, 'not on main (the whole set weekly)');
  // the count's arithmetic, as the step runs it: c plants, PLANTS_PER a runner, PROVE_MAX at most
  const per = +/PLANTS_PER: '(\d+)'/.exec(pl)[1], max = +/PROVE_MAX: '(\d+)'/.exec(pl)[1];
  const sh = /c=\$\(node[^\n]*\n\s*(n=[^\n]*)\n/.exec(pl)[1];
  for (const [c, want] of [[0, 0], [1, 1], [per, 1], [per + 1, 2], [1000, max]]) {
    const r = spawnSync('bash', ['-c', `PLANTS_PER=${per}; PROVE_MAX=${max}; c=${c}; ${sh}; echo $n`], { encoding: 'utf8' });
    assert.equal(+r.stdout.trim(), want, `${c} plant(s): ${want} runner(s), got ${r.stdout.trim()}`);
  }
});

// (CI lane, 2026-12-10) 35-birds' tests dealt to its parts by their seconds (tools/checks/lib/birds-parts.mjs): every test
// (but the clock test, part 0's alone) in exactly one part, the longest apart, and no part over the even share by more
// than its longest test, so the gate's birds pole is about a part's share, not two long tests side by side
test('35-birds: its tests dealt to its parts longest first, each in exactly one, the longest apart', async () => {
  const { deal, testsOf } = await import(new URL('../../tools/checks/lib/birds-parts.mjs', import.meta.url));
  const files = ['test/birds.mjs', 'test/birds-motion.mjs', 'test/birds-flock.mjs', 'test/birds-wind.mjs', 'test/birds-population.mjs'];
  const sh = fs.readFileSync(path.join(ROOT, 'tools/checks/35-birds.sh'), 'utf8'), parts = +(/^# parts: (\d+)$/m.exec(sh) || [])[1];
  assert.ok(parts > 1, '35-birds is parted');
  for (const f of files) assert.ok(sh.includes(f), '35-birds runs ' + f);
  const seconds = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/checks/birds-seconds.json'), 'utf8')).seconds;
  const tests = files.flatMap((file) => testsOf(path.join(ROOT, file)).filter((n) => !/slow phone/.test(n)).map((name) => ({ file, name })));
  const at = deal(tests, seconds, parts), s = (t) => seconds[t.name] ?? 30;
  assert.equal(at.length, tests.length); assert.ok(at.every((k) => Number.isInteger(k) && k >= 0 && k < parts), 'each test in one part');
  const sum = Array(parts).fill(0), longest = Array(parts).fill(0);
  tests.forEach((t, i) => { sum[at[i]] += s(t); longest[at[i]] = Math.max(longest[at[i]], s(t)); });
  const byS = tests.map((t, i) => i).sort((a, b) => s(tests[b]) - s(tests[a]));
  assert.notEqual(at[byS[0]], at[byS[1]], 'the two longest tests in different parts');
  const even = sum.reduce((a, b) => a + b, 0) / parts, top = s(tests[byS[0]]);
  for (let k = 0; k < parts; k++) assert.ok(sum[k] <= even + top, `part ${k}: ${sum[k]} s against the even share ${even.toFixed(0)} s`);
  const missing = tests.filter((t) => typeof seconds[t.name] !== 'number').length;
  assert.ok(missing <= tests.length / 4, `${missing} tests not in birds-seconds.json (each counts 30 s): refresh it`);
});

// plant: {"file": "tools/birds/twin.mjs", "find": "% PART[1] === PART[0];", "with": "% PART[1] === 0;", "why": "every part runs part 0's cases: half the twin's cases never run on a push (50-props' parts)"}
// plant: {"file": "tools/checks/50-props.sh", "find": "node tools/birds/twin.mjs --part \"$part/$parts\"", "with": "node tools/birds/twin.mjs --part \"0/$parts\"", "why": "each part runs part 0's half of the twin: the other half never runs on a push"}
// plant: {"file": "tools/checks/50-props.sh", "find": "if [ \"$part\" -eq 0 ]; then node tools/props.mjs; fi", "with": "if [ \"$part\" -eq 1 ]; then node tools/props.mjs; fi", "why": "the properties listed in part 1 alone: a plant's whole run (no part) never lists them"}
test('check-shards: 50-props\' parts run the property list once and every twin case once between them, and its whole run all of it (the hub\'s gate p90, 2026-12-10)', () => {
  const sh = path.join(ROOT, 'tools/checks/50-props.sh'), n = +(/^# parts: (\d+)$/m.exec(fs.readFileSync(sh, 'utf8')) || [])[1];
  assert.ok(n >= 2, '50-props is parted');
  // the script's node calls, each echoed by a stand-in node, for a part (CHECK_PART=i/n) or the whole run (none)
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'props-parts-'));
  fs.writeFileSync(path.join(bin, 'node'), '#!/bin/sh\necho "$*"\n', { mode: 0o755 });
  const calls = (part) => { const r = spawnSync('bash', ['-eo', 'pipefail', sh], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, PATH: bin + ':' + process.env.PATH, CHECK_PART: part } }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim().split('\n'); };
  const cases = (args) => { const r = spawnSync(process.execPath, args.concat(['--list']), { cwd: ROOT, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim().split('\n').filter(Boolean); };
  const all = cases(['tools/birds/twin.mjs']);
  assert.equal(all.length, 36, 'six seeds x six skies');
  const tally = (runs) => { const t = { props: 0, seen: new Map() }; for (const c of runs.flat()) { if (c === 'tools/props.mjs') t.props++; else { assert.match(c, /^tools\/birds\/twin\.mjs\b/, c); for (const k of cases(c.split(' '))) t.seen.set(k, (t.seen.get(k) || 0) + 1); } } return t; };
  for (const [what, runs] of [['its parts', Array.from({ length: n }, (_, i) => calls(`${i}/${n}`))], ['its whole run', [calls('')]]]) {
    const t = tally(runs);
    assert.equal(t.props, 1, `${what}: the property list once`);
    for (const k of all) assert.equal(t.seen.get(k), 1, `${what}: twin case ${k} once`);
    assert.equal(t.seen.size, all.length, `${what}: no case outside the 36`);
  }
  fs.rmSync(bin, { recursive: true, force: true });
});

// plant: {"file": "tools/check.mjs", "find": "const pick = onMain ? free : room,", "with": "const pick = room,", "why": "the old placement back on main: the checks run alone after a birds part again, 38-sound after 35-birds#0, main's static pole 678-730 s"}
// plant: {"file": "tools/check.mjs", "find": "js = pick.length ? pick : all;", "with": "js = all;", "why": "the checks run alone placed last on the least-loaded shard of all: on a branch they land on the two shards free of 35-birds, and a PR touching no bird waits behind them (399 and 415 s against 195 and 181)"}
// plant: {"file": "tools/check.mjs", "find": "const last = (c) => c.alone;", "with": "const last = () => false;", "why": "the old placement back: the checks run alone placed with the rest by cost, 38-sound after 35-birds#4 again, or onto a shard free of 35-birds"}
test('check-shards: the checks run alone are placed last, longest first, each on the shard with the least summed seconds: on a branch a birds shard, on main a shard free of 35-birds (the hub, 2026-12-10 and 12-11)', () => {
  const y = fs.readFileSync(path.join(ROOT, '.github/workflows/validate.yml'), 'utf8');
  const n = Number(y.match(/--shard \$\{\{ matrix\.shard \}\}\/(\d+)/)[1]), dir = path.join(ROOT, 'tools/checks');
  const cost = JSON.parse(fs.readFileSync(path.join(dir, 'costs.json'), 'utf8')), of = (s) => (typeof cost[s] === 'number' ? cost[s] : 10);
  const head = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
  const sh = fs.readdirSync(dir).filter((f) => f.endsWith('.sh') && head(f).startsWith('#!'));
  const alone = sh.filter((f) => /^# alone: /m.test(head(f))).map((f) => f.replace(/\.sh$/, ''));
  const cached = sh.filter((f) => /^# inputs: /m.test(head(f))).map((f) => f.replace(/\.sh$/, ''));
  assert.ok(alone.length >= 4 && cached.includes('35-birds'), 'the checks run alone, and 35-birds the cached one');
  const base = (s) => s.replace(/#\d+$/, ''), split = {};
  for (const ref of REFS) {
    const main = ref === 'refs/heads/main', shards = Array.from({ length: n }, (_, i) => listAt(ref, '--shard', `${i}/${n}`).map((c) => c.slug));
    split[ref] = shards;
    const room = shards.map((on, i) => (on.some((s) => cached.includes(base(s))) ? i : -1)).filter((i) => i >= 0);
    const free = shards.map((_, i) => i).filter((i) => !room.includes(i)), want = main ? free : room;
    assert.ok(room.length >= 1 && free.length >= 1, `the birds shards ${room.join(', ')} of ${n}`);
    // each shard's seconds before the checks run alone, then those checks replayed as the split places them
    const load = shards.map((on) => on.filter((s) => !alone.includes(s)).reduce((t, s) => t + of(s), 0));
    for (const a of [...alone].sort((p, q) => of(q) - of(p) || (p < q ? -1 : 1))) {
      let k = -1; for (const j of want) if (k < 0 || load[j] < load[k]) k = j;
      const at = shards.findIndex((on) => on.includes(a));
      assert.ok(want.includes(at), main ? `main: ${a}, run alone, on shard ${at}, a birds shard: it waits behind a birds part there, and main's pole is that pair` : `branch: ${a}, run alone, on shard ${at}, free of 35-birds: a PR touching no bird waits behind it`);
      assert.equal(at, k, `${ref}: ${a} on shard ${at}, not the shard with the least summed seconds (${k}: ${load[k].toFixed(0)} s)`);
      load[k] += of(a);
    }
  }
  // only the checks run alone move between main's split and a branch's
  const where = (shards) => new Map(shards.flatMap((on, i) => on.map((s) => [s, i])));
  const m = where(split[REFS[0]]), b = where(split[REFS[1]]);
  for (const [s, i] of m) if (!alone.includes(s)) assert.equal(b.get(s), i, `${s} on shard ${i} on main, ${b.get(s)} on a branch: only the checks run alone may move`);
});
