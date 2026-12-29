import { test, assert, fs, path, ROOT, TMP } from '../unit-lib.mjs';
import { spawnSync } from 'node:child_process';

const DIR = path.join(ROOT, '.github/workflows');
const GUARD = {
  pull_request: /github\.event\.pull_request\.head\.repo\.full_name == github\.repository/,
  pull_request_target: /github\.event\.pull_request\.head\.repo\.full_name == github\.repository/,
  workflow_run: /github\.event\.workflow_run\.head_repository\.full_name == github\.repository/,
};
export function parse(src) {
  const L = src.replace(/\r\n/g, '\n').split('\n'), on = [], jobs = [];
  let sec = '', job = null, inIf = false;
  for (const l of L) {
    if (/^\S/.test(l)) { sec = l.replace(/:.*$/, ''); job = null; inIf = false; if (/^on:\s*\[/.test(l)) on.push(...l.replace(/^on:\s*\[|\].*$/g, '').split(',').map((s) => s.trim())); continue; }
    if (sec === 'on' && /^  [a-z_]+:/.test(l)) on.push(l.trim().replace(/:.*$/, ''));
    if (sec !== 'jobs') continue;
    const m = /^  ([\w-]+):\s*$/.exec(l);
    if (m) { job = { name: m[1], runsOn: '', uses: '', if: '', timeout: '' }; jobs.push(job); inIf = false; continue; }
    if (!job) continue;
    const k = /^    ([\w-]+):\s*(.*)$/.exec(l);
    if (k) { inIf = k[1] === 'if' && /^>-?\s*$/.test(k[2]); if (k[1] === 'runs-on') job.runsOn = k[2]; if (k[1] === 'uses') job.uses = k[2]; if (k[1] === 'timeout-minutes') job.timeout = k[2]; if (k[1] === 'if') job.if = inIf ? '' : k[2]; continue; }
    if (inIf && /^      \S/.test(l)) job.if += ' ' + l.trim(); else inIf = false;
  }
  return { on, jobs };
}

test('no CI job runs on the owner\'s PC (2026-11-23, the owner: "None on my PC")', () => {
  for (const f of fs.readdirSync(DIR).filter((x) => /\.ya?ml$/.test(x))) {
    for (const j of parse(fs.readFileSync(path.join(DIR, f), 'utf8')).jobs) assert.ok(!/self-hosted|pc-wsl|gpu-4090|gpu-exclusive/.test(j.runsOn), `${f}: job ${j.name} runs on a self-hosted runner (${j.runsOn})`);
  }
});

test('fork guard: every PC job a fork could start runs only for this repository', () => {
  let checked = 0;
  for (const f of fs.readdirSync(DIR).filter((x) => /\.ya?ml$/.test(x))) {
    const { on, jobs } = parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
    const risky = on.filter((e) => GUARD[e]);
    for (const j of jobs) {
      const pc = /self-hosted/.test(j.runsOn) || !!j.uses;
      for (const e of risky.filter((x) => pc || x !== 'pull_request')) { assert.match(j.if, GUARD[e], `${f}: job ${j.name} can start on ${e}: no fork guard`); checked++; }
    }
  }
  assert.ok(checked >= 3, 'merge.yml (2 events) and stills.yml (its look-up at least) are read: ' + checked);
});

test('fork guard: the parser reads a workflow\'s triggers, jobs and folded ifs', () => {
  const w = parse('name: x\non:\n  pull_request:\n    types: [labeled]\n  push:\njobs:\n  a:\n    if: >-\n      one &&\n      two\n    runs-on: [self-hosted, linux]\n  b:\n    uses: ./y.yml\n');
  assert.deepEqual(w.on, ['pull_request', 'push']);
  assert.deepEqual(w.jobs.map((j) => [j.name, j.if.trim(), !!j.uses]), [['a', 'one && two', false], ['b', '', true]]);
});

export function stepScript(file, name) {
  const L = fs.readFileSync(path.join(DIR, file), 'utf8').replace(/\r\n/g, '\n').split('\n');
  let i = L.findIndex((l) => l.trim() === '- name: ' + name);
  assert.ok(i >= 0, `${file} has the step "${name}"`);
  while (!/^\s+run: \|$/.test(L[i])) i++;
  const ind = /^\s*/.exec(L[i + 1])[0].length, out = [];
  for (i++; i < L.length && (!L[i].trim() || /^\s*/.exec(L[i])[0].length >= ind); i++) out.push(L[i].slice(ind));
  return out.join('\n');
}
export function runStep(script, { bin = {}, env = {}, cwd = TMP } = {}) {
  const d = fs.mkdtempSync(path.join(TMP, 'step-')), out = path.join(d, 'output');
  for (const [n, body] of Object.entries(bin)) fs.writeFileSync(path.join(d, n), '#!/bin/bash\n' + body + '\n', { mode: 0o755 });
  fs.writeFileSync(out, '');
  const r = spawnSync('bash', ['-e', '-c', script], { cwd, encoding: 'utf8', env: { ...process.env, RUNNER_TEMP: d, GITHUB_OUTPUT: out, ...env, PATH: d + path.delimiter + process.env.PATH } });
  return { code: r.status, log: r.stdout + r.stderr, set: Object.fromEntries(fs.readFileSync(out, 'utf8').split('\n').filter(Boolean).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)])) };
}

test('gate: a PR query that fails is compared as a PR\'s, never skipped as a preview', () => {
  const s = stepScript('gate.yml', 'Is this branch a PR\'s?'), env = { GITHUB_REF: 'refs/heads/claude/x', GITHUB_EVENT_NAME: 'push', GITHUB_REPOSITORY: 'o/r', GITHUB_REPOSITORY_OWNER: 'o', BRANCH: 'claude/x', GH_TOKEN: 'x' };
  const ask = (curl) => runStep(s, { bin: { curl, sleep: '' }, env }).set.has_pr;
  assert.equal(ask('exit 22'), 'true', 'GitHub answers an error: T1, the looks and the paint still run');
  assert.equal(ask(''), 'true', 'an empty answer');
  assert.equal(ask("echo '[{}]'"), 'true', 'an open PR');
  assert.equal(ask("echo '[]'"), 'false', 'no PR: a preview');
});

test('validate: a plants list check.mjs could not make fails the job, never "no plants"', () => {
  const s = stepScript('validate.yml', 'The plants a change can break, and the runners for them');
  const run = (list) => runStep(s, { bin: { git: 'echo abc', node: `[ "$1" = -e ] && exec "${process.execPath}" "$@"\n${list}` }, env: { PLANTS_PER: '4', PROVE_MAX: '5' } });
  assert.notEqual(run('echo "Error: boom" >&2; exit 1').code, 0, 'a crash: the gate goes red, not on with no prove runner');
  assert.deepEqual(run('echo "--changed: 1 path(s)"').set, { n: '0', shards: '[]' }, 'none: no runner');
  assert.deepEqual(run('for i in 1 2 3 4 5; do echo "would  $i"; done').set, { n: '2', shards: '[0,1]' }, 'five plants: two runners');
  assert.equal(run('for i in $(seq 99); do echo "would  $i"; done').set.n, '5', 'five runners at most');
});

test('gate: a job of a superseded run stops with it (always() alone keeps a cancelled run\'s job running, the new gate queued behind it)', () => {
  const jobs = parse(fs.readFileSync(path.join(DIR, 'gate.yml'), 'utf8')).jobs.filter((j) => /always\(\)/.test(j.if));
  assert.ok(jobs.length >= 4, 't1, looks, paint-loads and paint');
  for (const j of jobs) assert.match(j.if, /!cancelled\(\)/, j.name);
});

test('workflows: every job says how long it may take (GitHub\'s own cap is six hours)', () => {
  for (const f of fs.readdirSync(DIR).filter((x) => /\.ya?ml$/.test(x)))
    for (const j of parse(fs.readFileSync(path.join(DIR, f), 'utf8')).jobs) if (!j.uses) assert.match(j.timeout, /^\d+$/, `${f}: job ${j.name} has no timeout-minutes`);
});

test('workflows: a git transfer that stalls is dropped after a minute, so actions/checkout tries it again', () => {
  for (const f of fs.readdirSync(DIR).filter((x) => /\.ya?ml$/.test(x)))
    assert.match(fs.readFileSync(path.join(DIR, f), 'utf8'), /\nenv:\n  GIT_HTTP_LOW_SPEED_LIMIT: '1'\n  GIT_HTTP_LOW_SPEED_TIME: '60'\n/, f);
});

test('validate: the checks\' browser is the cached one, of the version the checks install without it', () => {
  const want = new Set(fs.readdirSync(path.join(ROOT, 'tools/checks')).filter((f) => f.endsWith('.sh')).flatMap((f) => [...fs.readFileSync(path.join(ROOT, 'tools/checks', f), 'utf8').matchAll(/playwright-core@([\d.]+)/g)].map((m) => m[1])));
  assert.equal(want.size, 1, 'one version in the checks: ' + [...want]);
  for (const [f, n] of [['validate.yml', 2], ['scheduled.yml', 1]]) {
    const y = fs.readFileSync(path.join(DIR, f), 'utf8'), got = [...y.matchAll(/uses: \.\/\.github\/actions\/playwright\n\s+with: \{ version: '([\d.]+)' \}/g)].map((m) => m[1]);
    assert.deepEqual(got, Array(n).fill([...want][0]), f);
  }
});

test('gate: a cache key or a build hash that could not be made fails its step, never an empty key', () => {
  const key = stepScript('validate.yml', 'The key of this shard\'s checks that declare inputs').replace('${{ matrix.shard }}', '0');
  assert.equal(runStep(key, { bin: { node: 'echo abc' } }).set.key, 'abc');
  assert.notEqual(runStep(key, { bin: { node: 'exit 1' } }).code, 0, 'check.mjs crashed');
  const hash = stepScript('gate.yml', 'Each build\'s content hash (T1\'s records are kept by it)'), d = fs.mkdtempSync(path.join(TMP, 'served-'));
  const at = (...sides) => { for (const s of sides) { fs.mkdirSync(path.join(d, 'served', s), { recursive: true }); fs.writeFileSync(path.join(d, 'served', s, 'a'), s); } return runStep(hash, { env: { RUNNER_TEMP: d } }); };
  assert.notEqual(at().code, 0, 'no builds: not two equal hashes');
  assert.notEqual(at('base').code, 0, 'no head');
  const r = at('base', 'head'); assert.equal(r.code, 0, r.log); assert.match(r.set.base, /^[0-9a-f]{24}$/); assert.notEqual(r.set.base, r.set.head);
});

test('post-deploy: the issue says what failed, the smoke\'s own checks or the stills\'', () => {
  const s = stepScript('post-deploy.yml', 'Open an issue'), d = fs.mkdtempSync(path.join(TMP, 'issue-'));
  const body = (files) => {
    for (const f of ['smoke.json', 'stills.txt', 'issue.md']) fs.rmSync(path.join(d, f), { force: true });
    for (const [f, t] of Object.entries(files)) fs.writeFileSync(path.join(d, f), t);
    const r = runStep(s, { bin: { gh: '' }, env: { RUNNER_TEMP: d, GITHUB_SHA: 'a'.repeat(40), GITHUB_REPOSITORY: 'o/r' } });
    assert.equal(r.code, 0, r.log); return fs.readFileSync(path.join(d, 'issue.md'), 'utf8');
  };
  assert.match(body({ 'smoke.json': '{"fail":["/ answers 500"]}' }), /\n- \*\*\/ answers 500\*\*\n/);
  assert.match(body({ 'smoke.json': '{"fail":[]}', 'stills.txt': 'stills-live: FAIL: x answered 404: live does not serve its stills\n' }), /\n- stills-live: FAIL: x answered 404/, 'the smoke passed, the stills failed');
  assert.match(body({}), /the smoke did not finish/);
});

test('gate: a file moved away is a change to its old path too (git names a rename by its new path alone)', () => {
  const d = fs.mkdtempSync(path.join(TMP, 'moved-')), git = (...a) => { const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', '-C', d, ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
  git('init', '-q'); fs.mkdirSync(path.join(d, '.github/ci'), { recursive: true }); fs.mkdirSync(path.join(d, 'docs'));
  fs.writeFileSync(path.join(d, '.github/ci/t1.mjs'), 'a\nb\nc\n'.repeat(20)); for (const s of ['base', 'head']) { fs.mkdirSync(path.join(d, 'served', s), { recursive: true }); fs.writeFileSync(path.join(d, 'served', s, 'index.html'), 'x'); }
  git('add', '.github'); git('commit', '-qm', 'a'); const base = git('rev-parse', 'HEAD');
  git('mv', '.github/ci/t1.mjs', 'docs/t1.mjs'); git('commit', '-qm', 'b');
  const r = spawnSync(process.execPath, [path.join(ROOT, '.github/ci/areas.mjs'), base, 'HEAD', '--served', 'served'], { cwd: d, encoding: 'utf8', env: { ...process.env, GITHUB_OUTPUT: '' } });
  assert.match(r.stdout, /^run_t1=true$/m, 'the harness moved: T1 runs: ' + r.stdout + r.stderr); assert.match(r.stdout, /^areas=harness,static$/m);
  const y = fs.readFileSync(path.join(DIR, 'validate.yml'), 'utf8');
  assert.equal((y.match(/git diff [^\n]*--name-only/g) || []).length, 2); assert.ok(!/git diff --name-only/.test(y), 'the plants of a moved file too');
});

test('workflows: a checkout leaves no token on the runner, but for validate.yml\'s two jobs that fetch main', () => {
  for (const f of fs.readdirSync(DIR).filter((x) => /\.ya?ml$/.test(x))) {
    const steps = fs.readFileSync(path.join(DIR, f), 'utf8').split(/\n      - /).filter((t) => t.startsWith('uses: actions/checkout@')), kept = steps.filter((t) => !/persist-credentials: false/.test(t)).length;
    assert.equal(kept, f === 'validate.yml' ? 2 : 0, f);
  }
});

test('workflows: each says what its token may do; the stills\' sixteen bake runners only read', () => {
  for (const f of fs.readdirSync(DIR).filter((x) => /\.ya?ml$/.test(x))) assert.match(fs.readFileSync(path.join(DIR, f), 'utf8'), /\npermissions:\n  \w/, f + ': the repository\'s default token, whatever it is set to');
  const y = fs.readFileSync(path.join(DIR, 'stills.yml'), 'utf8'), bake = y.slice(y.indexOf('\n  bake:\n'), y.indexOf('\n  up:\n'));
  assert.match(bake, /\n    permissions:\n      contents: read\n      actions: read\n    \w/); assert.ok(!/GITHUB_TOKEN:|GH_TOKEN:/.test(bake), 'and is handed to none of its scripts');
});

test('stills: a call to GitHub is asked again after a 5xx (a lost "pending" status ended the look-up, and nothing baked)', () => {
  const calls = fs.readFileSync(path.join(DIR, 'stills.yml'), 'utf8').match(/curl [^|]*?https:\/\/api\.github\.com/g);
  assert.ok(calls.length >= 5); for (const c of calls) assert.match(c, /--retry 3 --max-time 30 /, c);
});

test('stills: the look-up outlives its own wait for main\'s validate, so "the bake starts anyway" is reached', () => {
  const y = fs.readFileSync(path.join(DIR, 'stills.yml'), 'utf8'), need = parse(y).jobs.find((j) => j.name === 'need'), wait = +/end=\$\(\( \$\(date \+%s\) \+ (\d+) \)\)/.exec(y)[1] / 60;
  assert.ok(+need.timeout >= wait + 15, `the job's ${need.timeout} min against a wait of ${wait} min and the 15 the rest had`);
});

test('stills: a server that never comes up is said, with its log, not left to the bake to trip on', () => {
  const bin = { curl: 'exit 7', sleep: '', node: 'case "$1" in *cfserve.js) echo "EADDRINUSE 9690";; esac', npm: '', 'xvfb-run': 'echo BAKED', grep: '' }, d = fs.mkdtempSync(path.join(TMP, 'bake-'));
  fs.mkdirSync(path.join(d, 'served/head-twin'), { recursive: true });
  const main = runStep(stepScript('stills.yml', 'Bake this job\'s openings'), { bin, cwd: d }), side = runStep(stepScript('stills.yml', 'This job\'s openings\' sidecars'), { bin, cwd: d });
  assert.equal(main.code, 1); assert.equal(side.code, 0, 'the sidecars never fail the job'); assert.match(side.log, /the set goes up without sidecars/);
  for (const r of [main, side]) { assert.match(r.log, /EADDRINUSE[^]*cfserve\.js did not answer/); assert.ok(!/BAKED/.test(r.log)); }
});
