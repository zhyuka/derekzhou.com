import { test, assert, fs, os, path, vm, crypto, execFileSync, ROOT, TMP, WORLD, cut, golden, md5, upd, digest, STREAMS, VEC, fileURLToPath } from '../unit-lib.mjs';

test('deploy gate: a cancelled main gate is no result; only a failure stops live', async () => {
  const { walk } = await import(new URL('../../.github/ci/deploy-walk.mjs', import.meta.url));
  const S = (c) => c.repeat(40);
  const run = (c, conclusion, status = 'completed') => ({ head_sha: S(c), status, conclusion, html_url: 'u' + c });
  const V = { [S('a')]: { gate_ok: true, frames_identical: true, base: S('0') }, [S('b')]: { gate_ok: true, frames_identical: true, base: S('a') },
    [S('c')]: { gate_ok: true, frames_identical: true, base: S('b') } };
  const d = (proved) => ({ verdict: async (r) => V[r.head_sha], ownerMerge: async () => false, branchIdentical: async () => proved, say: () => {} });
  assert.equal((await walk(S('0'), [run('a', 'success'), run('b', 'success'), run('c', 'success')], d(true))).to, S('c'), 'all green: the newest tip');
  assert.equal((await walk(S('0'), [run('a', 'success'), run('b', 'cancelled'), run('c', 'success')], d(true))).to, S('c'), 'cancelled in between: past it, to the newest green');
  const f = await walk(S('0'), [run('a', 'success'), run('b', 'failure'), run('c', 'success')], d(false));
  assert.equal(f.to, S('a'), 'failed in between: live stops before it'); assert.match(f.why, /red at b/);
  assert.equal((await walk(S('0'), [run('a', 'success'), run('b', 'cancelled'), run('c', 'success')], d(false))).to, S('a'), 'cancelled, frames unproved: live waits before it');
  assert.equal((await walk(S('0'), [run('a', 'success'), run('b', 'cancelled')], d(true))).to, S('a'), 'cancelled last: nothing newer to stand on');
  assert.equal((await walk(S('0'), [run('a', 'success'), run('b', null, 'in_progress')], d(true))).to, S('a'), 'running: waits');
});

test('deploy gate: a red tip whose frames are proved, covered by a later green gate, is stepped over', async () => {
  const { walk } = await import(new URL('../../.github/ci/deploy-walk.mjs', import.meta.url));
  const S = (c) => c.repeat(40);
  const run = (c, conclusion, status = 'completed') => ({ head_sha: S(c), status, conclusion, html_url: 'u' + c });
  const V = { [S('a')]: { gate_ok: true, frames_identical: true, base: S('0') }, [S('c')]: { gate_ok: true, frames_identical: true, base: S('b') } };
  const d = (owner) => ({ verdict: async (r) => V[r.head_sha], ownerMerge: async (sha) => owner && sha === S('b'), branchIdentical: async () => false, say: () => {} });
  assert.equal((await walk(S('0'), [run('a', 'success'), run('b', 'failure'), run('c', 'success')], d(true))).to, S('c'), "a red owner's merge, then a green tip: live steps over");
  assert.equal((await walk(S('0'), [run('a', 'success'), run('b', 'failure'), run('c', 'success')], d(false))).to, S('a'), 'a red tip with unproved frames: live stops');
  assert.equal((await walk(S('0'), [run('a', 'success'), run('b', 'failure'), run('c', null, 'in_progress')], d(true))).to, S('a'), 'a red proved tip, no later green yet: live waits');
});

test('deploy gate: the 2026-11-15 stall: a cancelled tip nothing proves gets its gate re-run once, only when main\'s gates are done; a bot merge is proved by its PR\'s head', async () => {
  const { walk } = await import(new URL('../../.github/ci/deploy-walk.mjs', import.meta.url));
  const { botMergeHead, rerunAnswer, proofHeads } = await import(new URL('../../.github/ci/bot-rules.mjs', import.meta.url));
  const S = (c) => c.repeat(40);
  const run = (c, conclusion, attempt = 1, status = 'completed') => ({ head_sha: S(c), status, conclusion, html_url: 'u' + c, run_attempt: attempt, id: c });
  const V = { [S('a')]: { gate_ok: true, frames_identical: true, base: S('0') }, [S('d')]: { gate_ok: true, frames_identical: true, base: S('m') },
    [S('t')]: { gate_ok: true, frames_identical: true, base: S('d') } };
  const seq = (m, t = run('t', 'success')) => [run('a', 'success'), m, run('d', 'success'), t];
  const asked = [];
  const d = (proved) => ({ verdict: async (r) => V[r.head_sha], ownerMerge: async () => false, branchIdentical: async () => proved, say: () => {},
    rerun: async (r, runs) => { const x = rerunAnswer(r, runs); if (x === 'rerun') asked.push(r.id); return x; } });
  const w = await walk(S('0'), seq(run('m', 'cancelled')), d(false));
  assert.equal(w.to, S('a')); assert.deepEqual(asked, ['m']); assert.match(w.why, /re-ran its gate \(once\)/);
  for (const t of [run('t', null, 1, 'in_progress'), run('t', null, 1, 'queued')]) {
    const ww = await walk(S('0'), seq(run('m', 'cancelled'), t), d(false));
    assert.equal(ww.to, S('a')); assert.match(ww.why, /once main's gates are done the bot re-runs it/);
  }
  assert.deepEqual(asked, ['m'], 'never asked while a gate of main\'s runs');
  const w2 = await walk(S('0'), seq(run('m', 'cancelled', 2)), d(false));
  assert.equal(w2.to, S('a')); assert.match(w2.why, /cancelled again on its re-run/); assert.deepEqual(asked, ['m']);
  V[S('m')] = { gate_ok: true, frames_identical: true, base: S('a') };
  assert.equal((await walk(S('0'), seq(run('m', 'success', 2)), d(false))).to, S('t'));
  delete V[S('m')];
  assert.equal((await walk(S('0'), seq(run('m', 'cancelled')), d(true))).to, S('t')); assert.deepEqual(asked, ['m']);
  assert.equal(rerunAnswer({ run_attempt: 1 }, [{ status: 'completed' }]), 'rerun');
  assert.equal(rerunAnswer({ run_attempt: 2 }, [{ status: 'completed' }]), 'again');
  assert.equal(rerunAnswer({}, [{ status: 'completed' }, { status: 'queued' }]), 'wait');
  assert.deepEqual(proofHeads(S('m'), 'Merge #258: still-pick: the bake\'s device ...', [S('a'), S('h')]), [S('m'), S('h')], 'the bot\'s merge: its PR\'s head, the second parent');
  assert.deepEqual(proofHeads(S('m'), 'Merge pull request #256 from zhyuka/claude/flight-height', [S('a'), S('h')]), [S('m')], 'the owner\'s merge: itself only');
  assert.deepEqual(proofHeads(S('m'), 'Merge #258: x', [S('a')]), [S('m')], 'one parent');
  assert.deepEqual(proofHeads(S('m'), 'CI: a plain commit', [S('a'), S('h')]), [S('m')]);
  assert.equal(botMergeHead('Merge #258: x', [S('a'), S('h')]), S('h'));
  const BOT = fs.readFileSync(path.join(ROOT, '.github/ci/merge-bot.mjs'), 'utf8');
  assert.match(BOT, /async function rerunTip\(r, runs\) \{\n  const a = rerunAnswer\(r, runs\);\n  if \(a !== 'rerun'\) return a;/);
  assert.match(BOT, /for \(const h of proofHeads\(sha, c\?\.commit\?\.message, \(c\?\.parents \|\| \[\]\)\.map\(\(p\) => p\.sha\)\)\.slice\(1\)\) if \(await proved\(h\)\) return true;/);
  assert.match(BOT, /rerun: rerunTip/);
});

test('verdict: a push with no open PR (a preview) is not compared unless its build is the base\'s, so a changed one never lands on that run', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'verdict-nopr-'));
  const run = (outputs) => {
    const needs = { static: { result: 'success' }, plan: { result: 'success', outputs: Object.assign({ base: 'abc', site_changed: 'false' }, outputs) }, t1: { result: 'skipped' } };
    const out = path.join(dir, 'v.json');
    try { execFileSync(process.execPath, [fileURLToPath(new URL('../../.github/ci/verdict.mjs', import.meta.url)), dir, out], { env: Object.assign({}, process.env, { NEEDS: JSON.stringify(needs), GITHUB_OUTPUT: '', GITHUB_STEP_SUMMARY: '' }), stdio: 'pipe' }); } catch {}
    return JSON.parse(fs.readFileSync(out, 'utf8'));
  };
  const no = run({ has_pr: 'false' });
  assert.equal(no.frames_identical, true, 'no PR, the build byte for byte the base\'s: identical by construction');
  assert.equal(no.has_pr, false);
  assert.match(no.reason, /byte for byte the base's \(a push with no PR/);
  const looks = run({ has_pr: 'false', looks_changed: 'true' });
  assert.equal(looks.frames_identical, false, 'no PR, the looks due (their measuring code moved): the preview skipped them, not identical');
  assert.match(looks.reason, /no open PR/);
  assert.equal(run({ has_pr: 'false', site_changed: 'true' }).frames_identical, false, 'no PR, the build changed: not compared');
  assert.equal(run({ has_pr: 'true', looks_changed: 'true' }).frames_identical, true, 'a PR\'s push, the looks due: they ran in the gate (its verdict\'s gate_ok)');
  assert.equal(run({ has_pr: 'true' }).frames_identical, true, 'a PR\'s push with the same build: identical');
  assert.equal(run({}).frames_identical, true, 'an older plan with no has_pr output: as before');
  const input = run({ has_pr: 'true', input_changed: 'true', input_files: 'src/world/340-input-drag-anywhere.js' });
  assert.equal(input.frames_identical, true, '#504: input files touched, the build byte for byte the base\'s: identical');
  assert.match(input.reason, /input files touched, the build the same/);
  const inputSite = run({ has_pr: 'true', input_changed: 'true', site_changed: 'true', input_files: 'src/world/340-input-drag-anywhere.js' });
  assert.equal(inputSite.frames_identical, false, 'input files touched and the build changed: for the owner to see');
  assert.match(inputSite.reason, /input handling changed/);
  fs.rmSync(dir, { recursive: true, force: true });
});
