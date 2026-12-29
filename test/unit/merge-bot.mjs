import { test, assert, fs, path, ROOT, TMP } from '../unit-lib.mjs';
import { spawnSync } from 'node:child_process';

test('merge bot: a conflict is its session\'s, never the owner\'s (no label that holds the PR)', async () => {
  const { updateRefused, HOLD } = await import(new URL('../../.github/ci/bot-rules.mjs', import.meta.url));
  for (const s of [422, 409, 405]) { const r = updateRefused(s); assert.equal(r.owner, false, String(s)); assert.ok(!HOLD.includes(r.label), s + ': no holding label'); }
  assert.deepEqual(updateRefused(403), { owner: true, label: 'needs-owner' }, "the token's permissions are the owner's");
});

test('auto-revert: only the bot\'s own landing, and the deploy gate steps over the red tip and its revert', async () => {
  const B = await import(new URL('../../.github/ci/bot-rules.mjs', import.meta.url));
  const { walk } = await import(new URL('../../.github/ci/deploy-walk.mjs', import.meta.url));
  const S = (c) => c.repeat(40);
  assert.equal(B.botLanded('Merge #12: a thing', [], S('a')), 12, "the bot's merge commit");
  assert.equal(B.botLanded('x', [{ number: 7, head: { sha: S('a') }, state: 'closed', merged_at: null }], S('a')), 7, 'a fast-forward to a PR the bot closed');
  assert.equal(B.botLanded('x', [{ number: 8, head: { sha: S('a') }, state: 'closed', merged_at: 'now', merge_commit_sha: S('a') }], S('a')), 8, 'a fast-forward GitHub marks merged itself');
  assert.equal(B.botLanded('x', [{ number: 9, head: { sha: S('a') }, state: 'open', merged_at: null }], S('a')), null, 'an open PR at the tip landed nothing');
  assert.equal(B.botLanded('Merge pull request #9 from o/b', [{ number: 9, head: { sha: S('b') }, state: 'closed', merged_at: 'now' }], S('a')), null, "the owner's merge: never auto-reverted");
  const msg = B.revertMessage(12, S('b'), S('a'), 'u');
  assert.equal(B.revertedTip(msg), S('b')); assert.equal(B.revertedTip('Revert something'), null);
  const run = (c, conclusion) => ({ head_sha: S(c), status: 'completed', conclusion, html_url: 'u' + c });
  const V = { [S('a')]: { gate_ok: true, frames_identical: true, base: S('0') }, [S('c')]: { gate_ok: true, frames_identical: false, base: S('b') }, [S('d')]: { gate_ok: true, frames_identical: true, base: S('c') } };
  const d = (revGreen) => ({ verdict: async (r) => (r.head_sha === S('c') && !revGreen ? null : V[r.head_sha]), ownerMerge: async () => false, branchIdentical: async () => false, say: () => {},
    revertOf: async (sha) => (sha === S('c') ? S('b') : null) });
  const runs = [run('a', 'success'), run('b', 'failure'), run('c', 'success'), run('d', 'success')];
  assert.equal((await walk(S('0'), runs, d(true))).to, S('d'), 'red b, reverted by green c: live goes on to d');
  assert.equal((await walk(S('0'), [run('a', 'success'), run('b', 'failure'), run('c', 'failure')], d(true))).to, S('a'), 'the revert not green: live stays');
  assert.equal((await walk(S('0'), [run('a', 'success'), run('b', 'failure'), run('d', 'success')], d(true))).to, S('a'), 'red, no revert: live stays');
});

test('deploy gate: a tip whose PR\'s gate passed the same tree on the same base need not wait for main\'s gate', async () => {
  const { walk } = await import(new URL('../../.github/ci/deploy-walk.mjs', import.meta.url));
  const S = (c) => c.repeat(40);
  const d = (proved) => ({ verdict: async () => ({ gate_ok: true, frames_identical: true, base: S('0') }), ownerMerge: async () => false, branchIdentical: async () => false, say: () => {},
    prProved: async (sha, base) => proved && sha === S('b') && base === S('a') });
  const runs = [{ head_sha: S('a'), status: 'completed', conclusion: 'success' }, { head_sha: S('b'), status: 'queued', conclusion: null }];
  assert.equal((await walk(S('0'), runs, d(true))).to, S('b'), "proved by its PR's gate: live goes on");
  assert.equal((await walk(S('0'), runs, d(false))).to, S('a'), 'not proved: live waits for main\'s gate');
});

test('merge bot: a re-run gate is read by its newest verdict artifact, not its first attempt\'s (#189)', async () => {
  const { newestArtifact } = await import(new URL('../../.github/ci/bot-rules.mjs', import.meta.url));
  const a1 = { id: 13921053188, created_at: '2026-11-12T06:36:48Z', expired: false };
  const a2 = { id: 13920454821, created_at: '2026-11-12T06:37:28Z', expired: false };
  assert.equal(newestArtifact([a1, a2]), a2, 'the newer attempt, whatever the order or the ids');
  assert.equal(newestArtifact([a2, a1]), a2);
  assert.equal(newestArtifact([a1, { ...a2, expired: true }]), a1, 'an expired one cannot be read: the newest readable');
  assert.equal(newestArtifact([a1]), a1, 'one attempt: as before');
  assert.equal(newestArtifact([]), null);
  assert.equal(newestArtifact(undefined), null);
  const same = { id: 5, created_at: a1.created_at };
  assert.equal(newestArtifact([a1, same]).id, 13921053188, 'the same second: the higher id');
});

test('merge bot: the hub\'s review of a PR\'s head lands it (the owner, 2026-11-23: "just auto push stuff")', async () => {
  const { reviewedIn } = await import(new URL('../../.github/ci/bot-rules.mjs', import.meta.url));
  const A = 'a'.repeat(40), B = 'b'.repeat(40);
  assert.equal(reviewedIn(`text\n<!-- hub-review ${A} -->\n`, A), true, 'reviewed at this head');
  assert.equal(reviewedIn(`<!-- hub-review ${A} -->`, B), false, 'a push after the review: the head moved, it waits');
  assert.equal(reviewedIn(`<!-- hub-review ${A.slice(0, 12)} -->`, A), false, 'a short sha is no review');
  assert.equal(reviewedIn('hub-review ' + A, A), false, 'only the exact hidden line');
  assert.equal(reviewedIn(null, A), false);
  assert.equal(reviewedIn(`<!-- hub-review ${A} -->`, 'not-a-sha'), false);
  const bot = fs.readFileSync(path.join(ROOT, '.github/ci/merge-bot.mjs'), 'utf8');
  assert.match(bot, /const approved = await hubReviewed\(pr, sha\);/, 'the bot reads the review of the head it would land');
  assert.match(bot, /if \(held\.length && !approved\)/, 'a needs-owner or visible label holds only an unreviewed PR');
  assert.match(bot, /if \(!approved && files\.some\(\(f\) => SELF\.includes\(f\)\)\)/, 'the bot\'s own files wait only for the review');
  assert.match(bot, /if \(!lone\.ok && !approved\)/, 'a visible change waits only for the review');
  assert.match(bot, /const rg = regateAnswer\(\{ shared, same, approved \}\);\n\s+if \(rg\.regate\) \{/, 'the landing path asks regateAnswer whether main\'s changes since its gate mean it is gated again');
  assert.match(bot, /for \(const p of pulls\) if \(await hubReviewed\(p, p\.head\.sha\)\) return true;/, 'live follows a reviewed landing');
  const yml = fs.readFileSync(path.join(ROOT, '.github/workflows/merge.yml'), 'utf8');
  assert.match(yml, /types: \[opened, reopened, ready_for_review, labeled, unlabeled, edited\]/, 'the review line starts a tick at once');
});

test('merge bot: a scheduled tick every 10 minutes, admitted by the job\'s if, in the one merge train', async () => {
  const yml = fs.readFileSync(path.join(ROOT, '.github/workflows/merge.yml'), 'utf8');
  const on = yml.slice(yml.indexOf('\non:\n'), yml.indexOf('\npermissions:')), cond = (/\n  merge:\n(?:[\s\S]*?\n)?    if: >-\n((?:      .*\n)+)/.exec(yml) || [])[1] || '';
  assert.match(on, /\n  schedule:\n    - cron: '\*\/10 \* \* \* \*'\n/, 'merge.yml runs every 10 minutes');
  assert.ok(/\n  pull_request_target:\n/.test(on) && /\n  workflow_run:\n/.test(on), 'the event paths stay');
  assert.match(cond, /^      github\.event_name == 'schedule' \|\|$/m, 'the job\'s if admits a scheduled tick on its own');
  assert.match(yml, /MERGE_TOKEN: \$\{\{ github\.event_name != 'workflow_dispatch' && secrets\.MERGE_TOKEN \|\| '' \}\}/, 'a scheduled tick is a real one (only a dispatch is dry)');
  assert.match(yml, /group: merge-train\$\{\{ github\.event_name == 'workflow_dispatch' && '-dry' \|\| '' \}\}/, 'in the one merge train');
  assert.match(yml, /ref: \$\{\{ github\.event_name == 'workflow_dispatch' && github\.sha \|\| 'main' \}\}/, 'main\'s copy of the bot');
});

test('merge bot: a review holds through merges of main, not through a new commit of its own', async () => {
  const { reviewedShas, reviewHolds } = await import(new URL('../../.github/ci/bot-rules.mjs', import.meta.url));
  const A = 'a'.repeat(40), B = 'b'.repeat(40);
  assert.deepEqual(reviewedShas(`x\n<!-- hub-review ${A} -->\ny <!-- hub-review ${B} -->`), [A, B], 'every reviewed head the body names');
  assert.deepEqual(reviewedShas(`<!-- hub-review ${A.slice(0, 12)} -->`), [], 'a short sha names none');
  assert.deepEqual(reviewedShas(null), []);
  assert.equal(reviewHolds(['c1', 'c2'], ['c1', 'c2']), true, 'main merged in: its own commits are the reviewed ones');
  assert.equal(reviewHolds(['c1'], ['c1', 'c2']), true, 'one of them reached main meanwhile: still nothing new');
  assert.equal(reviewHolds(['c1', 'c2', 'c3'], ['c1', 'c2']), false, 'a commit of its own after the review: a new review');
  assert.equal(reviewHolds(null, ['c1']), false, 'a compare that failed holds nothing');
  assert.equal(reviewHolds(['c1'], null), false);
});

test('merge bot: a tip with the bake goes live only with its stills status success (stills.yml\'s status)', async () => {
  const { stillsReady } = await import(new URL('../../.github/ci/bot-rules.mjs', import.meta.url));
  assert.equal(stillsReady(false, []).ok, true, 'before the bake (#197) nothing waits');
  assert.equal(stillsReady(false, undefined).ok, true);
  assert.equal(stillsReady(true, []).ok, false, 'the bake, no stills status: no set yet, live waits (the hub, 2026-11-26: since #543 CI bakes every tip)');
  assert.equal(stillsReady(true, undefined).ok, false);
  assert.equal(stillsReady(true, [{ context: 'verdict', state: 'success' }]).ok, false, 'a green tip that was not main\'s tip (stills.yml posted nothing): live waits for the tip');
  assert.match(stillsReady(true, [{ context: 'verdict', state: 'success' }]).why, /no stills status yet/);
  assert.equal(stillsReady(true, [{ context: 'stills', state: 'success', description: 'up' }]).ok, true);
  assert.equal(stillsReady(true, [{ context: 'stills', state: 'failure' }]).ok, false, 'a failed stills job: live waits');
  assert.equal(stillsReady(true, [{ context: 'stills', state: 'success' }, { context: 'stills', state: 'failure' }]).ok, true);
  assert.equal(stillsReady(true, [{ context: 'stills', state: 'failure' }, { context: 'stills', state: 'success' }]).ok, false);
  assert.match(stillsReady(true, [{ context: 'stills', state: 'pending' }]).why, /pending/);
});

test('merge bot: the PR\'s title and body are checked for a banned name right before it lands (guard.py --text)', async () => {
  const { textAnswer } = await import(new URL('../../.github/ci/bot-rules.mjs', import.meta.url));
  assert.equal(textAnswer({ status: 0, stdout: '' }).land, true);
  const hit = textAnswer({ status: 1, stdout: '::error::text: a banned name (names.json 1a2b3c...)' });
  assert.equal(hit.land, false); assert.equal(hit.comment, true, 'a name found: the PR\'s to fix, so a comment');
  assert.match(hit.why, /RULES\.json naming/);
  for (const r of [{ status: 1, stdout: '::error::.claude/hooks/names.json cannot be read (FileNotFoundError)' }, { status: 2, stdout: '' }, { error: { code: 'ENOENT' } }]) {
    const a = textAnswer(r); assert.equal(a.land, false, JSON.stringify(r) + ' holds (fails closed)'); assert.ok(!a.comment, 'not the PR\'s fault: no comment');
  }
  const none = textAnswer(null); assert.equal(none.land, true); assert.match(none.note, /no --text yet/, 'before #325: said, not silent');
  const fs = await import('node:fs'), bot = fs.readFileSync(new URL('../../.github/ci/merge-bot.mjs', import.meta.url), 'utf8');
  const at = bot.indexOf("spawnSync('python3', [GUARD, '--text']"), ff = bot.lastIndexOf("gh('PATCH', '/git/refs/heads/main'"), mg = bot.lastIndexOf("gh('PUT', `/pulls/${n}/merge`");
  assert.ok(at > 0 && at < ff && at < mg, 'the check comes before the fast-forward and the merge');
  assert.match(bot, /input: \(pr\.title \|\| ''\) \+ '\\n' \+ \(pr\.body \|\| ''\)/);
  assert.match(fs.readFileSync(new URL('../../.github/workflows/merge.yml', import.meta.url), 'utf8'), /sparse-checkout: \|\n\s+\.github\/ci\n\s+\.claude\/hooks/, 'the bot\'s checkout has guard.py and names.json');
});

test('merge bot: a served build that differs waits for the hub\'s review, even with every T1 frame the base\'s (the hub, 2026-11-24)', async () => {
  const { unreviewedLands } = await import(new URL('../../.github/ci/bot-rules.mjs', import.meta.url));
  assert.equal(unreviewedLands({ site_changed: false, frames_identical: true, reason: 'byte for byte' }).ok, true, 'docs, tests, CI: the build the base\'s, lands');
  const blind = unreviewedLands({ site_changed: true, frames_identical: true, reason: 'T1: every frame, DOM and still the base\'s' });
  assert.equal(blind.ok, false, '#373: a planet no T1 case looks at, every frame the base\'s, still waits');
  assert.match(blind.why, /served build differs/);
  assert.equal(unreviewedLands({ site_changed: true, frames_identical: false, reason: 'T1: frames changed' }).ok, false);
  assert.equal(unreviewedLands({ frames_identical: true, reason: 'an old verdict' }).ok, false, 'a verdict that does not say: counts as changed');
  assert.equal(unreviewedLands(null).ok, false);
  const bot = fs.readFileSync(path.join(ROOT, '.github/ci/merge-bot.mjs'), 'utf8');
  assert.match(bot, /const lone = unreviewedLands\(v\);[^\n]*\n\s+if \(!lone\.ok && !approved\) \{ note\(lone\.why\); continue; \}/, 'the PR loop asks the rule, and only a review passes it');
});

test('merge bot: a PR that shares a file with main\'s changes since its gate is re-gated, reviewed or not (#405, 2026-11-25)', async () => {
  const { regateAnswer } = await import(new URL('../../.github/ci/bot-rules.mjs', import.meta.url));
  const pr405 = ['tools/visit/looks.json', 'src/world/180-world-definition-two-kits-by.js', 'src/world/370-frame-uniforms.js', 'tools/visit/headings.mjs'];
  const main = ['tools/visit/looks.json', 'src/world/180-world-definition-two-kits-by.js', 'src/world/370-frame-uniforms.js', 'test/unit/ruler.mjs'];
  const same = pr405.filter((f) => main.includes(f));
  const a = regateAnswer({ shared: ['frames', 'gpu'], same, approved: true });
  assert.equal(a.regate, true, '#405: reviewed, three files main also changed: gated again before it lands');
  assert.match(a.why, /3 of its file\(s\).*looks\.json/);
  assert.equal(regateAnswer({ shared: [], same: ['tools/visit/looks.json'], approved: true }).regate, true, 'one shared file is enough');
  assert.equal(regateAnswer({ shared: ['frames'], same: [], approved: true }).regate, false, '#362 kept: a reviewed PR sharing only an area merges, main\'s gate tests it');
  assert.equal(regateAnswer({ shared: ['frames'], same: [], approved: false }).regate, true, 'an unreviewed PR sharing an area is re-gated, as before');
  assert.equal(regateAnswer({ shared: [], same: [], approved: false }).regate, false, 'nothing shared: it merges');
});

test('merge bot: a doc only people read, changed on both sides, re-gates nothing; docs/structure.md (docs-drift reads it) still does (2026-11-25)', async () => {
  const { regateAnswer, mergeSafe } = await import(new URL('../../.github/ci/bot-rules.mjs', import.meta.url));
  assert.equal(regateAnswer({ shared: ['docs'], same: ['docs/world.md'], approved: true }).regate, false, '#427: docs/world.md alone is no reason to re-gate a reviewed PR');
  assert.equal(regateAnswer({ shared: [], same: ['docs/world.md', 'docs/deploy.md'], approved: true }).regate, false, 'two docs alone');
  assert.equal(regateAnswer({ shared: [], same: ['docs/structure.md'], approved: true }).regate, true, 'docs/structure.md: docs-drift reads its lines');
  const mixed = regateAnswer({ shared: [], same: ['docs/world.md', 'tools/visit/looks.json'], approved: true });
  assert.ok(mixed.regate && /1 of its file\(s\).*looks\.json/.test(mixed.why) && !/world\.md/.test(mixed.why), 'a doc beside a code file: the code file re-gates, and the reason names it alone: ' + mixed.why);
  for (const f of ['tools/visit/looks.json', 'docs/sub/x.md', 'docs/world.json', 'site/index.html', 'src/world/215-air.js', 'README.md', '.github/ci/areas.json']) assert.equal(mergeSafe(f), false, f + ' is not merge-safe');
  for (const f of ['docs/world.md', 'docs/deploy.md', 'docs/verify.md']) assert.equal(mergeSafe(f), true, f + ' is merge-safe');
  const fs = await import('node:fs'), path = await import('node:path'), root = new URL('../../', import.meta.url).pathname;
  const srcs = ['tools/checks', 'tools/checks/lib'].flatMap((d) => fs.readdirSync(path.join(root, d)).filter((f) => /\.(mjs|sh)$/.test(f)).map((f) => path.join(d, f)));
  const read = new Set(); for (const f of srcs) for (const l of fs.readFileSync(path.join(root, f), 'utf8').split('\n')) { if (/^\s*(\/\/|#)/.test(l)) continue; for (const m of l.matchAll(/docs\/[a-z0-9-]+\.md/g)) read.add(m[0]); }
  assert.ok(read.has('docs/structure.md'), 'docs-drift reads docs/structure.md');
  for (const d of read) assert.equal(mergeSafe(d), false, `${d}: a check reads it, so a merge of it re-gates`);
});

test('merge bot: every file the bot runs or decides by is its own, and waits for the review (#435, 2026-11-25)', async () => {
  const fs = await import('node:fs'), path = await import('node:path');
  const { BOT_FILES } = await import(new URL('../../.github/ci/bot-rules.mjs', import.meta.url));
  const R = new URL('../../', import.meta.url).pathname, rd = (f) => fs.readFileSync(path.join(R, f), 'utf8');
  assert.match(rd('.github/ci/merge-bot.mjs'), /\nconst SELF = BOT_FILES;\n/, 'the bot\'s SELF is BOT_FILES');
  const want = new Set(['.github/workflows/merge.yml']), todo = ['.github/ci/merge-bot.mjs'];
  while (todo.length) {
    const f = todo.pop(); if (want.has(f)) continue; want.add(f);
    const src = rd(f);
    for (const m of src.matchAll(/from '(\.\.?\/[^']+)'|import\('(\.\.?\/[^']+)'\)/g)) todo.push(path.posix.normalize(path.posix.join(path.posix.dirname(f), m[1] || m[2])));
    for (const m of src.matchAll(/'([\w-]+\.json)'/g)) { const j = path.posix.join(path.posix.dirname(f), m[1]); if (fs.existsSync(path.join(R, j))) want.add(j); }
    for (const m of src.matchAll(/'(\.claude\/hooks\/[\w.-]+)'/g)) { want.add(m[1]); if (m[1].endsWith('guard.py')) want.add('.claude/hooks/names.json'); }
  }
  for (const f of want) assert.ok(BOT_FILES.includes(f), `${f}: the bot runs on it, so a change to it waits for the hub's review (BOT_FILES)`);
  for (const f of ['.github/ci/bot-rules.mjs', '.github/ci/areas.json', '.claude/hooks/guard.py']) assert.ok(want.has(f), `(the graph found ${f})`);
  for (const f of ['.github/ci/verdict.mjs', '.github/ci/budget-room.mjs']) assert.ok(BOT_FILES.includes(f), f + ' makes the verdict the bot lands on: its own file');
  const gate = rd('.github/workflows/gate.yml'), made = new Set(['.github/workflows/gate.yml']);
  for (const m of gate.matchAll(/uses: \.\/(\.github\/workflows\/[\w.-]+\.yml)/g)) made.add(m[1]);
  for (const w of [...made]) for (const m of rd(w).matchAll(/node (tools\/check\.mjs|\.github\/ci\/verdict\.mjs)\b/g)) made.add(m[1]);
  assert.ok(made.has('.github/workflows/validate.yml') && made.has('tools/check.mjs') && made.has('.github/ci/verdict.mjs'), '(found: ' + [...made].join(', ') + ')');
  for (const f of made) assert.ok(BOT_FILES.includes(f), f + ' decides whether the verdict is green: the bot\'s own file');
  for (const f of BOT_FILES) assert.ok(fs.existsSync(path.join(R, f)), f + ' exists');
});


test('merge bot: a built script both a PR and main grew, the PR near its load budget\'s line, re-gates the merged tree (#427, #432, #437, 2026-11-25)', async () => {
  const { budgetShared, builtOf, regateAnswer, NEAR } = await import(new URL('../../.github/ci/bot-rules.mjs', import.meta.url)), fs0 = await import('node:fs');
  const pr437 = ['src/world/286-hard-rule.js', 'test/unit/flight-sim.mjs'];
  const main = ['.github/ci/merge-bot.mjs', 'src/world/215-air.js', 'src/world/340-input-drag-anywhere.js', 'tools/visit/looks.mjs', 'docs/world.md'];
  const b437 = { '/world.js': { size: 124925, base: 124742, line: 124928 }, '/inkbirds.js': { size: 30362, base: 30362, line: 31744 } };
  assert.deepEqual(budgetShared({ prFiles: pr437, mainFiles: main, budget: b437 }), ['build:/world.js'], '#437: world.js, 3 B under its line, on a main that grew it');
  const rg = regateAnswer({ shared: [], same: budgetShared({ prFiles: pr437, mainFiles: main, budget: b437 }), approved: true });
  assert.ok(rg.regate && /build:\/world\.js/.test(rg.why), '#437 is gated again on the merged tree, reviewed or not: ' + rg.why);
  const far = { '/world.js': { size: 118000, base: 117700, line: 124928 } };
  assert.deepEqual(budgetShared({ prFiles: pr437, mainFiles: main, budget: far }), [], 'world.js 5.5% under its line: lands at once');
  assert.ok(NEAR > 0 && NEAR <= 0.05, `NEAR ${NEAR}: a few per cent`);
  assert.deepEqual(budgetShared({ prFiles: ['src/world/215-air.js', 'tools/visit/looks.mjs'], mainFiles: ['src/world/286-hard-rule.js'], budget: { '/world.js': { size: 124742, base: 124742, line: 124928 } } }), [], '#432: its build of world.js is its base\'s size');
  assert.deepEqual(budgetShared({ prFiles: pr437, mainFiles: ['src/birds/inkbirds/212-flocks.js'], budget: b437 }), [], 'main grew inkbirds.js, the PR world.js');
  assert.deepEqual(budgetShared({ prFiles: pr437, mainFiles: main, budget: null }), ['build:/world.js', 'build:/plan.js'], 'no measure: re-gated');
  assert.deepEqual(budgetShared({ prFiles: ['tools/minify.mjs'], mainFiles: ['src/birds/inkbirds/212-flocks.js'], budget: { '/inkbirds.js': { size: 31500, base: 31400, line: 31744 }, '/world.js': { size: 100, base: 90, line: 124928 } } }), ['build:/inkbirds.js'], 'the minifier moved: every script near its line');
  for (const [f, o] of [['src/world/286-hard-rule.js', '/world.js'], ['src/world/glsl/sky-body.glsl', '/world.js'], ['src/birds/inkbirds/212-flocks.js', '/inkbirds.js'], ['src/birds/model/facetform.js', '/facetform.js'], ['src/realm-dunes.js', '/realm-dunes.js'], ['site/hour.js', '/hour.js']]) assert.ok(builtOf(f).includes(o), `${f} goes into ${o}`);
  for (const f of ['src/dev/world/500-x.js', 'docs/world.md', 'test/unit/air.mjs', 'site/style.css']) assert.deepEqual(builtOf(f), [], f + ' goes into no built script');
  assert.match(fs0.readFileSync(new URL('../../.github/ci/merge-bot.mjs', import.meta.url), 'utf8'), /const same = prFiles\.filter\(\(f\) => mainFiles\.includes\(f\)\)\.concat\(budgetShared\(\{ prFiles, mainFiles, budget: v\.budget \|\| null \}\)\);/, 'the landing path adds the near-line scripts to the files both changed');
  const fs = await import('node:fs'), path = await import('node:path'), R = new URL('../../', import.meta.url).pathname;
  for (const d of ['src/world', 'src/birds/inkbirds']) { const out = JSON.parse(fs.readFileSync(path.join(R, d, 'parts.json'), 'utf8')).out; assert.ok(builtOf(d + '/000-x.js').includes('/' + out), `${d}: parts.json's out ${out}`); }
});

test('merge bot: the gate measures each built script against its load budget (budget-room.mjs), as 36-load-budget weighs it', async () => {
  const fs = await import('node:fs'), path = await import('node:path'), os = await import('node:os'), R = new URL('../../', import.meta.url).pathname;
  const { budgetsOf, room, brotli } = await import(new URL('../../.github/ci/budget-room.mjs', import.meta.url));
  const sh = fs.readFileSync(path.join(R, 'tools/checks/36-load-budget.sh'), 'utf8'), B = budgetsOf(sh);
  const body = /const BUDGET = \{([\s\S]*?)\n\};/.exec(sh)[1], lines = body.split('\n').filter((l) => /^\s*'\//.test(l));
  assert.equal(Object.keys(B).length, lines.length, 'every budget line read');
  assert.ok(B['/world.js'] >= 100 * 1024 && B['/inkbirds.js'] > 0, 'world.js and inkbirds.js have lines');
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'room-')), b = fs.mkdtempSync(path.join(os.tmpdir(), 'room-b-'));
  fs.writeFileSync(path.join(d, 'world.js'), 'var a = 1;'.repeat(500)); fs.writeFileSync(path.join(b, 'world.js'), 'var a = 1;');
  const r = room(d, sh, b);
  assert.deepEqual(r['/world.js'], { size: brotli(fs.readFileSync(path.join(d, 'world.js'))), line: B['/world.js'], base: brotli(Buffer.from('var a = 1;')) });
  assert.ok(!r['/assets/fonts/Geist-'] && !r['/'], 'only built scripts');
  fs.rmSync(d, { recursive: true }); fs.rmSync(b, { recursive: true });
  const g = fs.readFileSync(path.join(R, '.github/workflows/gate.yml'), 'utf8');
  assert.match(g, /node \.github\/ci\/budget-room\.mjs "\$RUNNER_TEMP\/served\/head" "\$RUNNER_TEMP\/served\/base"/, 'the plan measures the head\'s build against its base\'s');
  assert.match(g, /      budget: \$\{\{ steps\.budget\.outputs\.budget \}\}\n/, 'the plan hands it to the verdict');
  assert.match(fs.readFileSync(path.join(R, '.github/ci/verdict.mjs'), 'utf8'), /budget: \(\(\) => \{ try \{ return c\.budget \? JSON\.parse\(c\.budget\)/, 'the verdict keeps it');
});

test('deploy gate: to unbaked, live goes to the newest tip the walk stops on that has its set (bakedTo)', async () => {
  const { bakedTo } = await import(new URL('../../.github/ci/deploy-walk.mjs', import.meta.url));
  const S = (c) => c.repeat(40), run = (c, conclusion) => ({ head_sha: S(c), status: 'completed', conclusion, html_url: 'u' + c });
  const V = (sha) => ({ gate_ok: true, frames_identical: true, base: S('0') });
  const d = { verdict: async (r) => (r.conclusion === 'success' ? V(r.head_sha) : null), ownerMerge: async () => false, branchIdentical: async () => false,
    revertOf: async (sha) => (sha === S('c') ? S('b') : null) };
  const ready = (baked) => async (sha) => (baked.includes(sha) ? { ok: true, why: 'up' } : { ok: false, why: 'no stills status yet' });
  const runs = [run('a', 'success'), run('b', 'failure'), run('c', 'success'), run('d', 'success')];
  assert.equal((await bakedTo(S('0'), runs, d, S('d'), ready([S('d')]))).to, S('d'), 'to baked: to');
  const r = await bakedTo(S('0'), runs, d, S('d'), ready([S('a'), S('c')]));
  assert.equal(r.to, S('c'), 'to unbaked: the newest baked tip the walk stops on (the revert c, green)');
  assert.match(r.why, /^live -> cccccccccc \(newest baked; dddddddddd green but no stills status yet\)$/);
  assert.equal((await bakedTo(S('0'), runs, d, S('d'), ready([S('a'), S('b')]))).to, S('a'), 'the baked b is the red tip the bot reverted: the walk never stops on it, so skipped for a');
  const none = await bakedTo(S('0'), runs, d, S('d'), ready([]));
  assert.equal(none.to, S('0'), 'none baked: live stays'); assert.match(none.why, /no tip since live/);
  assert.equal((await bakedTo(S('0'), runs, d, S('0'), ready([]))).to, S('0'), 'to is live: nothing to do');
  let calls = 0; const counted = { ...d, verdict: async (x) => { calls++; return d.verdict(x); } };
  await bakedTo(S('0'), runs, counted, S('d'), ready([S('a')]));
  assert.ok(calls <= runs.length, `the walks repeat no lookup (${calls} verdict reads for ${runs.length} runs)`);
});

test('merge bot: a PR\'s gate is read from its verdict check, current at once, not the runs index, which can lag (#585, 2026-12-03)', async () => {
  const { gateRunOf, gateAnswer, GATE_JOB, STUCK_MIN } = await import(new URL('../../.github/ci/bot-rules.mjs', import.meta.url));
  const S = (c) => c.repeat(40), sha = S('a'), R = (id) => `https://github.com/o/r/actions/runs/${id}/job/9`;
  const check = (id, status, conclusion, started) => ({ id, name: GATE_JOB, status, conclusion, started_at: started, details_url: R(id) });
  const world = (checks, runs, index) => async (p) => {
    if (p.startsWith(`/commits/${sha}/check-runs`)) return { check_runs: checks };
    const m = p.match(/^\/actions\/runs\/(\d+)$/); if (m) return runs[m[1]] || null;
    if (p.startsWith('/actions/workflows/gate.yml/runs')) return { workflow_runs: index };
    throw new Error('unexpected ' + p);
  };
  const gate = (id, s = sha, path = '.github/workflows/gate.yml', more = {}) => ({ id: +id, head_sha: s, path, status: 'in_progress', conclusion: null, html_url: 'u' + id, run_attempt: 1, run_started_at: '2026-12-02T23:00:00Z', ...more });
  const g = await gateRunOf(sha, world([check(4242, 'completed', 'success', '2026-12-03T00:10:00Z')], { 4242: gate(4242) }, []));
  assert.equal(g && g.id, 4242, 'the run, found from its verdict check with the index empty');
  assert.equal(g.status, 'completed', "the verdict job's state, not the run's (the run object lags too)"); assert.equal(g.conclusion, 'success');
  assert.equal(gateAnswer({ run: g, sha, listed: true, v: { gate_ok: true, sha } }).go, true, 'and it reads on');
  const w = await gateRunOf(sha, world([check(7, 'in_progress', null, '2026-12-03T00:10:00Z')], { 7: gate(7) }, []));
  assert.deepEqual([w.status, w.conclusion], ['in_progress', null], 'a verdict job still running: its gate waits');
  assert.match(gateAnswer({ run: w, sha }).why, /waits for it/);
  const re = await gateRunOf(sha, world([check(1, 'completed', 'failure', '2026-12-03T00:00:00Z'), check(2, 'completed', 'success', '2026-12-03T00:20:00Z')], { 1: gate(1), 2: gate(2) }, []));
  assert.equal(re.id, 2, "a re-run's verdict, the newest, whatever the order");
  assert.equal((await gateRunOf(sha, world([check(3, 'completed', 'skipped', '2026-12-03T00:00:00Z')], { 3: gate(3) }, []))).conclusion, 'cancelled', 'a skipped verdict is a run a newer push cancelled');
  const idx = { id: 99, head_sha: sha, status: 'completed', conclusion: 'success' };
  assert.equal((await gateRunOf(sha, world([check(5, 'completed', 'success', '2026-12-03T00:00:00Z')], { 5: gate(5, sha, '.github/workflows/mine.yml') }, []))), null, "a PR's own workflow's job named verdict is not the Gate's");
  assert.equal((await gateRunOf(sha, world([check(6, 'completed', 'success', '2026-12-03T00:00:00Z')], { 6: gate(6, S('b')) }, [idx]))).id, 99, "nor a Gate on another commit: the index, as before");
  assert.equal((await gateRunOf(sha, world([], {}, [idx]))).id, 99, 'no verdict check yet: the runs index, as before');
  assert.equal(await gateRunOf(sha, world([], {}, [])), null);
  const a2 = gate(50, sha, undefined, { run_attempt: 2, run_started_at: '2026-12-03T01:00:00Z' });
  const stale = await gateRunOf(sha, world([check(10, 'completed', 'failure', '2026-12-03T00:30:00Z')], { 10: { ...a2, id: 10 } }, []));
  assert.deepEqual([stale.status, stale.conclusion, stale.run_attempt], ['in_progress', null, 2], "attempt 1's red verdict is not attempt 2's answer");
  assert.match(gateAnswer({ run: stale, sha }).why, /waits for it/);
  const staleGreen = await gateRunOf(sha, world([check(10, 'completed', 'success', '2026-12-03T00:30:00Z')], { 10: { ...a2, id: 10 } }, []));
  assert.equal(staleGreen.status, 'in_progress', "nor attempt 1's green: no PR lands on it while a re-run goes");
  const fresh = await gateRunOf(sha, world([check(10, 'completed', 'failure', '2026-12-03T00:30:00Z'), check(11, 'completed', 'success', '2026-12-03T01:10:00Z')], { 10: { ...a2, id: 10 }, 11: { ...a2, id: 11 } }, []));
  assert.deepEqual([fresh.status, fresh.conclusion], ['completed', 'success'], "attempt 2's own verdict, once it has one: its answer");
  const queued = await gateRunOf(sha, world([check(10, 'completed', 'failure', '2026-12-03T00:30:00Z'), check(12, 'queued', null, null)], { 10: { ...a2, id: 10 }, 12: { ...a2, id: 12 } }, []));
  assert.equal(queued.id, 12, "a newer check not started yet ranks first (by id), not behind the older attempt's");
  assert.equal(queued.status, 'in_progress', 'and, not started, the run answers');
  const done = gate(60, sha, undefined, { status: 'completed', conclusion: 'success', updated_at: '2026-12-03T00:20:00Z' }), at = (m) => Date.parse('2026-12-03T00:20:00Z') + m * 60000;
  const soon = await gateRunOf(sha, world([check(60, 'in_progress', 'success', '2026-12-03T00:10:00Z')], { 60: done }, []), at(STUCK_MIN - 1));
  assert.deepEqual([soon.status, soon.conclusion], ['in_progress', null], 'a check a few minutes behind its run: waited on, as before');
  const stuck = await gateRunOf(sha, world([check(60, 'in_progress', 'success', '2026-12-03T00:10:00Z')], { 60: done }, []), at(STUCK_MIN + 1));
  assert.deepEqual([stuck.status, stuck.conclusion, stuck.verdictJob], ['completed', 'stuck', 60], 'past STUCK_MIN: the gate has ended, stuck, with the job to re-run');
  assert.match(stuck.stuck, /verdict check 60 still reads in_progress 11 min after its run completed \(success\): GitHub's record is stuck/);
  const sa = gateAnswer({ run: stuck, sha, listed: true, v: { gate_ok: true, sha } });
  assert.ok(!sa.go, 'never green, whatever its run or its verdict artifact says'); assert.match(sa.why, /GitHub's record is stuck/);
  assert.equal((await gateRunOf(sha, world([check(61, 'in_progress', null, '2026-12-03T00:10:00Z')], { 61: gate(61) }, []), at(600))).status, 'in_progress', 'a run still going: its verdict job waited on however long');
  const bot = fs.readFileSync(path.join(ROOT, '.github/ci/merge-bot.mjs'), 'utf8');
  assert.match(bot, /else if \(mrun\.conclusion === 'stuck'\) await rerunStuck\(mrun, [^\n]*\n\s*else if \(mrun\.conclusion === 'success'\)/, "main's stuck gate taken before the red path");
  assert.match(bot, /if \(mrun && mrun\.status === 'completed' && mrun\.conclusion === 'failure'\) \{/, 'the revert path a failure\'s alone');
  assert.match(bot, /gh\('POST', `\/actions\/jobs\/\$\{run\.verdictJob\}\/rerun`/, 'the verdict job re-run');
  assert.match(bot, /if \(\(run\.run_attempt \|\| 1\) >= 2\) \{ say\(/, 'once: a later attempt stays red, for the owner');
  assert.match(gateAnswer({ run: g, sha, listed: false, v: null }).why, /verdict is not listed yet: waits for the next pass/);
  assert.match(gateAnswer({ run: null, sha }).why, /no gate run for aaaaaaaaaa yet: waits for the next pass/);
  assert.match(gateAnswer({ run: { status: 'completed', conclusion: 'failure' }, sha }).why, /not green .*failure, no verdict.*skipped/);
  assert.match(gateAnswer({ run: g, sha, listed: true, v: { gate_ok: false, sha } }).why, /gate_ok false/);
  assert.match(gateAnswer({ run: g, sha, listed: true, v: { gate_ok: true, sha: S('c') } }).why, /not green/, "a verdict of another commit's");
});

const FAKE = `import fs from 'node:fs';
const W = JSON.parse(fs.readFileSync(process.env.FAKE_WORLD, 'utf8')), seen = {};
globalThis.setTimeout = ((real) => (f, ms, ...a) => real(f, Math.min(ms, 1), ...a))(globalThis.setTimeout);
globalThis.fetch = async (url, o = {}) => {
  const k = (o.method || 'GET') + ' ' + String(url).replace('https://api.github.com/repos/o/r', '');
  fs.appendFileSync(process.env.FAKE_WORLD + '.log', JSON.stringify([k, o.body ? JSON.parse(o.body) : null]) + '\\n');
  const hit = Object.keys(W).filter((x) => k === x || (x.endsWith('*') && k.startsWith(x.slice(0, -1)))).sort((a, b) => b.length - a.length)[0];
  let a = hit ? W[hit] : { status: 404, json: { message: 'Not Found' } };
  if (a && a.seq) { const n = seen[hit] = (seen[hit] || 0) + 1; a = a.seq[Math.min(n, a.seq.length) - 1]; }
  if (a && a.drop) throw new TypeError('fetch failed');
  const st = a && a.status !== undefined && a.json !== undefined ? a.status : 200, j = a && a.status !== undefined && a.json !== undefined ? a.json : a;
  return new Response(st === 204 ? null : JSON.stringify(j), { status: st });
};`;
const M0 = '1'.repeat(40), H0 = '2'.repeat(40), run0 = (id, sha) => ({ id, head_sha: sha, path: '.github/workflows/gate.yml', status: 'completed', conclusion: 'success', run_attempt: 1, run_started_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:09:00Z', html_url: 'u' + id, head_branch: 'x' });
const check0 = (id) => ({ check_runs: [{ id, name: 'verdict', status: 'completed', conclusion: 'success', started_at: '2026-01-01T00:08:00Z', details_url: `https://github.com/o/r/actions/runs/${id}/job/1` }] });
const world0 = (more = {}, pr = {}) => ({
  'GET /branches/main': { commit: { sha: M0 } }, 'GET /branches/live': { commit: { sha: M0 } },
  [`GET /commits/${M0}/check-runs*`]: check0(1), 'GET /actions/runs/1': run0(1, M0), 'GET /issues?*': [],
  'GET /pulls?*': [{ number: 5, title: 'a change', body: '', labels: [], draft: false, head: { ref: 'claude/x', sha: H0, repo: { full_name: 'o/r' } }, ...pr }],
  'GET /pulls/5/files*': [{ filename: 'docs/world.md' }],
  [`GET /commits/${H0}/check-runs*`]: check0(2), 'GET /actions/runs/2': run0(2, H0),
  'GET /actions/runs/2/artifacts*': { artifacts: [{ id: 9, created_at: '2026-01-01T00:09:00Z', archive_download_url: 'https://zip/9' }] },
  'GET https://zip/9': { gate_ok: true, sha: H0, base: M0, site_changed: false, frames_identical: true, reason: 'the build the base\'s' },
  [`GET /compare/${M0}...${H0}`]: { status: 'ahead', behind_by: 0, commits: [], files: [] },
  'PATCH /git/refs/heads/main': { object: { sha: H0 } }, 'GET /pulls/5': { merged: true }, ...more });
function tick(world, env = {}) {
  const d = fs.mkdtempSync(path.join(TMP, 'tick-')), w = path.join(d, 'world.json');
  fs.writeFileSync(path.join(d, 'fake.mjs'), FAKE); fs.writeFileSync(w, JSON.stringify(world)); fs.writeFileSync(w + '.log', '');
  fs.writeFileSync(path.join(d, 'unzip'), '#!/bin/bash\ncat "$2"\n', { mode: 0o755 });
  const r = spawnSync(process.execPath, ['--import', path.join(d, 'fake.mjs'), path.join(ROOT, '.github/ci/merge-bot.mjs')], { cwd: ROOT, encoding: 'utf8',
    env: { ...process.env, REPO: 'o/r', GITHUB_TOKEN: 'a', MERGE_TOKEN: 'b', DRY: '', GITHUB_STEP_SUMMARY: '', FAKE_WORLD: w, PATH: d + path.delimiter + process.env.PATH, ...env } });
  const calls = fs.readFileSync(w + '.log', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  return { code: r.status, out: r.stdout + r.stderr, calls, landed: calls.some(([k]) => k === 'PATCH /git/refs/heads/main' || /^PUT \/pulls\/\d+\/merge$/.test(k)) };
}

test('merge bot, a whole tick against a stand-in GitHub: a green docs PR lands, one changing the bot waits', () => {
  const ok = tick(world0()); assert.equal(ok.code, 0, ok.out); assert.ok(ok.landed, ok.out);
  const own = tick(world0({ 'GET /pulls/5/files*': [{ filename: '.github/ci/merge-bot.mjs' }] }));
  assert.ok(!own.landed, own.out); assert.match(own.out, /changes the merge bot itself/);
});

test('merge bot: a renamed file counts by its old name too, so moving one of the bot\'s files waits, and an edit to a file main moved is re-gated', () => {
  const moved = tick(world0({ 'GET /pulls/5/files*': [{ filename: 'docs/old-bot.mjs', previous_filename: '.github/ci/merge-bot.mjs', status: 'renamed' }] }));
  assert.ok(!moved.landed, moved.out); assert.match(moved.out, /changes the merge bot itself/);
  const B = '3'.repeat(40), behind = (mainFiles) => world0({
    'GET https://zip/9': { gate_ok: true, sha: H0, base: B, site_changed: false, frames_identical: true, reason: 'r' },
    [`GET /compare/${M0}...${H0}`]: { status: 'diverged', behind_by: 1 }, [`GET /compare/${B}...${M0}`]: { status: 'ahead', behind_by: 0 },
    [`GET /compare/${B}...${M0}?per_page=100`]: { files: mainFiles }, [`GET /compare/${B}...${H0}?per_page=100`]: { files: [{ filename: 'RULES.json' }] },
    'PUT /pulls/5/merge': { sha: H0 }, 'PUT /pulls/5/update-branch': { status: 202, json: {} }, 'POST /issues/5/comments': {} });
  assert.ok(tick(behind([{ filename: 'test/unit/air.mjs' }])).landed, 'main touched another file: merged');
  const r = tick(behind([{ filename: 'docs/rules-old.json', previous_filename: 'RULES.json', status: 'renamed' }]));
  assert.ok(!r.landed, r.out); assert.ok(r.calls.some(([k]) => k === 'PUT /pulls/5/update-branch'), r.out);
});

test('merge bot: a PR whose files GitHub did not list whole is skipped, never taken for one that changes none of the bot\'s', () => {
  const page = Array.from({ length: 100 }, (_, i) => ({ filename: `docs/${i}.md` }));
  for (const [what, a] of [['a 502', { status: 502, json: null }], ['a 500 with a message', { status: 500, json: { message: 'Server Error' } }], ['the second page failing', { seq: [page, { status: 502, json: null }] }], ['more than GitHub lists', page]]) {
    const r = tick(world0({ 'GET /pulls/5/files*': a }));
    assert.equal(r.code, 0, what + ': ' + r.out); assert.ok(!r.landed, what); assert.match(r.out, /#5: its files could not be listed whole: skipped/, what);
  }
});

test('merge bot: a read GitHub answers with a 5xx is asked again; a write is sent once', () => {
  const up = world0(), files = up['GET /pulls/5/files*'];
  const r = tick({ ...up, 'GET /pulls/5/files*': { seq: [{ status: 502, json: null }, { status: 503, json: { message: 'x' } }, files] }, 'GET /branches/main': { seq: [{ status: 502, json: null }, up['GET /branches/main']] } });
  assert.equal(r.code, 0, r.out); assert.ok(r.landed, r.out); assert.match(r.out, /GitHub answered 502; again in 2 s/);
  const w = tick({ ...up, 'PATCH /git/refs/heads/main': { status: 502, json: null } });
  assert.equal(w.calls.filter(([k]) => k === 'PATCH /git/refs/heads/main').length, 1); assert.match(w.out, /main could not be fast-forwarded \(502/);
});

test('merge bot: a review holds only over every commit of the branch, past GitHub\'s first hundred', () => {
  const R = '4'.repeat(40), c = (n) => ({ sha: String(n).padStart(40, '0'), parents: [{}] }), old = Array.from({ length: 120 }, (_, i) => c(i));
  const pages = (sha, all) => Object.fromEntries([1, 2, 3].map((p) => [`GET /compare/${M0}...${sha}?per_page=100&page=${p}`, { total_commits: all.length, commits: all.slice(100 * (p - 1), 100 * p) }]));
  const w = (all, more = {}) => world0({ 'GET https://zip/9': { gate_ok: true, sha: H0, base: M0, site_changed: true, frames_identical: false, reason: 'r' }, [`GET /compare/${R}...${H0}`]: { status: 'ahead' },
    ...pages(R, old), ...pages(H0, all), [`GET /compare/${M0}...${H0}?per_page=250`]: { total_commits: all.length, commits: all.slice(0, 100) }, [`GET /compare/${M0}...${R}?per_page=250`]: { total_commits: 120, commits: old.slice(0, 100) }, ...more }, { body: `<!-- hub-review ${R} -->` });
  assert.ok(tick(w([...old, { sha: 'f'.repeat(40), parents: [{}, {}] }])).landed, 'main merged in since the review: it holds');
  const r = tick(w([...old, c(999)])); assert.ok(!r.landed, 'a commit after the review, the branch\'s 121st: ' + r.out);
  assert.ok(!tick(w(old, { [`GET /compare/${M0}...${H0}?per_page=100&page=2`]: { status: 502, json: null } })).landed, 'the second page unread: no review');
});

test('merge bot: what it has said on a PR is found past the first hundred comments, so it is said once', () => {
  const talk = Array.from({ length: 100 }, () => ({ body: 'talk' })), mark = { body: `<!-- merge-bot conflict ${H0} -->` };
  const w = (second) => world0({ 'GET https://zip/9': { gate_ok: true, sha: H0, base: M0, site_changed: false, frames_identical: true, reason: 'r' }, [`GET /compare/${M0}...${H0}`]: { status: 'diverged', behind_by: 1 }, [`GET /compare/${M0}...${M0}`]: { status: 'identical' },
    [`GET /compare/${M0}...${M0}?per_page=100`]: { files: [{ filename: 'RULES.json' }] }, [`GET /compare/${M0}...${H0}?per_page=100`]: { files: [{ filename: 'RULES.json' }] }, 'PUT /pulls/5/update-branch': { status: 422, json: { message: 'conflict' } },
    'GET /issues/5/comments?per_page=100': talk, 'GET /issues/5/comments?per_page=100&page=1': talk, 'GET /issues/5/comments?per_page=100&page=2': second, 'POST /issues/5/comments': {} });
  const said = (r) => r.calls.filter(([k]) => k === 'POST /issues/5/comments').length;
  assert.equal(said(tick(w([]))), 1, 'not said yet: said'); assert.equal(said(tick(w([mark]))), 0, 'the 101st comment is the bot\'s own');
  assert.equal(said(tick(w({ status: 502, json: null }))), 0, 'unread: the next tick');
});

test('merge bot: a PR the tick breaks on is left for the next; the other PRs and the deploy gate go on', () => {
  const H6 = '6'.repeat(40), up = world0(), pr = up['GET /pulls?*'][0];
  const r = tick({ ...up, 'GET /pulls?*': [pr, { ...pr, number: 6, head: { ...pr.head, ref: 'claude/y', sha: H6 } }], 'GET /pulls/5/files*': { drop: true }, 'GET /pulls/6/files*': [{ filename: 'docs/sky.md' }], 'GET /pulls/6': { merged: true },
    [`GET /commits/${H6}/check-runs*`]: check0(3), 'GET /actions/runs/3': run0(3, H6), 'GET /actions/runs/3/artifacts*': { artifacts: [{ id: 8, created_at: '2026-01-01T00:09:00Z', archive_download_url: 'https://zip/8' }] },
    'GET https://zip/8': { ...up['GET https://zip/9'], sha: H6 }, [`GET /compare/${M0}...${H6}`]: up[`GET /compare/${M0}...${H0}`] });
  assert.match(r.out, /::warning::#5: this tick broke on it \(fetch failed\)/); assert.match(r.out, /landed #6/); assert.match(r.out, /deploy gate: /);
  assert.equal(r.code, 1, 'and the run is red, so it is seen');
});

test('merge bot: the main-red issue says what is live as the deploy gate has it: never the red tip', () => {
  const red = check0(1); red.check_runs[0].conclusion = 'failure';
  const r = tick(world0({ 'GET /pulls?*': [], [`GET /commits/${M0}/check-runs*`]: red, 'GET /actions/runs/1': { ...run0(1, M0), conclusion: 'failure' }, [`GET /commits/${M0}/pulls`]: [], [`GET /commits/${M0}`]: { commit: { message: 'x' }, parents: [] }, 'POST /issues': {}, 'POST /labels': {} }));
  const body = r.calls.find(([k]) => k === 'POST /issues')?.[1]?.body || '';
  assert.match(body, /The gate failed on main at `1111111111`/, r.out); assert.match(body, /That commit is not live/); assert.doesNotMatch(body, /already live|deploys main/);
});

test('deploy gate: a live branch GitHub could not read is left alone, never taken for one to make', () => {
  const r = tick(world0({ 'GET /pulls?*': [], 'GET /branches/live': { status: 502, json: null }, 'GET https://derekzhou.com/build.txt': M0, 'POST /git/refs': {} }));
  assert.match(r.out, /`live` could not be read \(502\): nothing done/); assert.ok(!r.calls.some(([k]) => /git\/refs|build\.txt/.test(k)), JSON.stringify(r.calls.map(([k]) => k)));
});

test('areas: a path takes its first pattern\'s areas, an unmapped one every gate; an input handler\'s line is seen, a drawing\'s is not', async () => {
  const { areasOf, INPUT_LINE, inputChanges } = await import(new URL('../../.github/ci/areas.mjs', import.meta.url)), of = (...f) => areasOf(f).areas.join(' ');
  assert.equal(of('docs/world.md'), 'static'); assert.equal(of('src/world/215-air.js'), 'frames static'); assert.equal(of('site/style.css'), 'frames static');
  assert.equal(of('tools/gpu/twin.js'), 'harness static'); assert.equal(of('tools/checks/41-docs-drift.sh'), 'static', 'before tools/**'); assert.equal(of('tools/build.mjs'), 'frames static');
  assert.equal(of('.github/workflows/gate.yml'), 'harness static'); assert.equal(of('.github/workflows/clips.yml'), 'static'); assert.equal(of('.github/workflows/sub/x.yml'), 'frames harness static', '* is one segment');
  assert.deepEqual(areasOf(['new-thing.txt', 'docs/a.md']), { areas: ['frames', 'harness', 'static'], unknown: ['new-thing.txt'] });
  assert.equal(of('siteXstyle.css'), 'frames harness static'); assert.equal(of('RULESXjson'), 'frames harness static', 'a dot in a pattern is a dot');
  for (const l of ["  addEventListener('pointerdown', f)", 'el.onclick = f', 'var x = e.clientX;', 'if (ev.key === "a")', 'c.setPointerCapture(1)']) assert.match(l, INPUT_LINE);
  for (const l of ["  addEventListener('resize', f)", 'var keys = 1;', 'x.on = 2', 'tone = land.key;']) assert.doesNotMatch(l, INPUT_LINE);
  const git = (...a) => (a.includes('--name-only') ? 'src/a.js\nsrc/world/340-input-drag.js\nsrc/b.js\ndocs/x.md\n' : '--- a/src/a.js\n+++ b/src/a.js\n-  e.clientX\n+  0\n--- a/src/b.js\n+++ b/src/b.js\n+var b;\n');
  assert.deepEqual(inputChanges('x', 'y', git), ['src/a.js', 'src/world/340-input-drag.js'], 'a handler\'s line taken out, and an input file by its name');
});
