// test/unit/merge-bot.mjs: the merge bot's small rules (.github/ci/bot-rules.mjs)
import { test, assert, fs, path, ROOT } from '../unit-lib.mjs';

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
  assert.equal(B.botLanded('Merge pull request #9 from o/b', [{ number: 9, head: { sha: S('b') }, state: 'closed', merged_at: 'now' }], S('a')), null, "the owner's merge: never auto-reverted");
  const msg = B.revertMessage(12, S('b'), S('a'), 'u');
  assert.equal(B.revertedTip(msg), S('b')); assert.equal(B.revertedTip('Revert something'), null);
  const run = (c, conclusion) => ({ head_sha: S(c), status: 'completed', conclusion, html_url: 'u' + c });
  const V = { [S('a')]: { gate_ok: true, frames_identical: true, base: S('0') }, [S('c')]: { gate_ok: true, frames_identical: false, base: S('b') }, [S('d')]: { gate_ok: true, frames_identical: true, base: S('c') } };
  const d = (revGreen) => ({ verdict: async (r) => (r.head_sha === S('c') && !revGreen ? null : V[r.head_sha]), ownerMerge: async () => false, branchIdentical: async () => false, laterStallOk: async () => -1, say: () => {},
    revertOf: async (sha) => (sha === S('c') ? S('b') : null) });
  const runs = [run('a', 'success'), run('b', 'failure'), run('c', 'success'), run('d', 'success')];
  assert.equal((await walk(S('0'), runs, d(true))).to, S('d'), 'red b, reverted by green c: live goes on to d');
  assert.equal((await walk(S('0'), [run('a', 'success'), run('b', 'failure'), run('c', 'failure')], d(true))).to, S('a'), 'the revert not green: live stays');
  assert.equal((await walk(S('0'), [run('a', 'success'), run('b', 'failure'), run('d', 'success')], d(true))).to, S('a'), 'red, no revert: live stays');
});

test('deploy gate: a tip whose PR\'s gate passed the same tree on the same base, with no T2, need not wait for main\'s gate', async () => {
  const { walk } = await import(new URL('../../.github/ci/deploy-walk.mjs', import.meta.url));
  const S = (c) => c.repeat(40);
  const d = (proved) => ({ verdict: async () => ({ gate_ok: true, frames_identical: true, base: S('0') }), ownerMerge: async () => false, branchIdentical: async () => false, laterStallOk: async () => -1, say: () => {},
    prProved: async (sha, base) => proved && sha === S('b') && base === S('a') });
  const runs = [{ head_sha: S('a'), status: 'completed', conclusion: 'success' }, { head_sha: S('b'), status: 'queued', conclusion: null }];
  assert.equal((await walk(S('0'), runs, d(true))).to, S('b'), "proved by its PR's gate: live goes on");
  assert.equal((await walk(S('0'), runs, d(false))).to, S('a'), 'not proved: live waits for main\'s gate');
});

test('merge bot: a re-run gate is read by its newest verdict artifact, not its first attempt\'s (#189)', async () => {
  const { newestArtifact } = await import(new URL('../../.github/ci/bot-rules.mjs', import.meta.url));
  // run 43169055363: the list gives attempt 1 (plan failed, gate_ok false) before attempt 2 (green)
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

/* (the hub, 2026-12-03 07:22Z) a floor under the events: GitHub started no pull_request_target run of merge.yml from
   2026-12-02 22:47Z, and a mark then waited for the next Gate or Stills to complete (#593: 50 min). merge.yml ticks every
   10 minutes on a schedule, main's copy with MERGE_TOKEN in the one merge-train group, and keeps pull_request_target */
test('merge bot: a scheduled tick every 10 minutes, admitted by the job\'s if, in the one merge train', async () => {
  const yml = fs.readFileSync(path.join(ROOT, '.github/workflows/merge.yml'), 'utf8');
  const on = yml.slice(yml.indexOf('\non:\n'), yml.indexOf('\npermissions:')), cond = (/\n  merge:\n[\s\S]*?\n    if: >-\n((?:      .*\n)+)/.exec(yml) || [])[1] || '';
  assert.match(on, /\n  schedule:\n    - cron: '\*\/10 \* \* \* \*'\n/, 'merge.yml runs every 10 minutes');
  assert.ok(/\n  pull_request_target:\n/.test(on) && /\n  workflow_run:\n/.test(on), 'the event paths stay');
  assert.match(cond, /^      github\.event_name == 'schedule' \|\|$/m, 'the job\'s if admits a scheduled tick on its own');
  assert.match(yml, /MERGE_TOKEN: \$\{\{ github\.event_name != 'workflow_dispatch' && secrets\.MERGE_TOKEN \|\| '' \}\}/, 'a scheduled tick is a real one (only a dispatch is dry)');
  assert.match(yml, /group: merge-train\$\{\{ github\.event_name == 'workflow_dispatch' && '-dry' \|\| '' \}\}/, 'in the one merge train');
  assert.match(yml, /ref: \$\{\{ github\.event_name == 'workflow_dispatch' && github\.sha \|\| 'main' \}\}/, 'main\'s copy of the bot');
});
// plant: {"file": ".github/workflows/merge.yml", "find": "      github.event_name == 'schedule' ||", "with": "      github.event_name == 'schedule' && false ||", "why": "the schedule runs but the job's if skips it: a mark waits for a Gate again"}
// plant: {"file": ".github/workflows/merge.yml", "find": "    - cron: '*/10 * * * *'", "with": "    - cron: '0 0 1 1 *'", "why": "the floor once a year: a mark waits for a Gate again"}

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
  // newest first (GitHub's order): a re-run's success after a failure wins, and a later failure after a success too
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
  // the bot runs it before both ways of landing, on the title and body as they are this tick, and can read guard.py
  const fs = await import('node:fs'), bot = fs.readFileSync(new URL('../../.github/ci/merge-bot.mjs', import.meta.url), 'utf8');
  const at = bot.indexOf("spawnSync('python3', [GUARD, '--text']"), ff = bot.lastIndexOf("gh('PATCH', '/git/refs/heads/main'"), mg = bot.lastIndexOf("gh('PUT', `/pulls/${n}/merge`");
  assert.ok(at > 0 && at < ff && at < mg, 'the check comes before the fast-forward and the merge');
  assert.match(bot, /input: \(pr\.title \|\| ''\) \+ '\\n' \+ \(pr\.body \|\| ''\)/);
  assert.match(fs.readFileSync(new URL('../../.github/workflows/merge.yml', import.meta.url), 'utf8'), /sparse-checkout: \|\n\s+\.github\/ci\n\s+\.claude\/hooks/, 'the bot\'s checkout has guard.py and names.json');
});
// plant: {"file": ".github/ci/bot-rules.mjs", "find": "if (r.status === 0) return { land: true };", "with": "if (r.status === 0 || r.status === 1) return { land: true };", "why": "a banned name in the PR's text lands anyway"}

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
// plant: {"file": ".github/ci/bot-rules.mjs", "find": "if (v.site_changed !== false) return", "with": "if (false) return", "why": "a served build that differs, every T1 frame the base's, lands with no review (#373's planet)"}
// plant: {"file": ".github/ci/merge-bot.mjs", "find": "if (!lone.ok && !approved) { note(lone.why); continue; }", "with": "if (!v.frames_identical && !approved) { note(lone.why); continue; }", "why": "the bot back on frames identical alone"}

test('merge bot: a PR that shares a file with main\'s changes since its gate is re-gated, reviewed or not (#405, 2026-11-25)', async () => {
  const { regateAnswer } = await import(new URL('../../.github/ci/bot-rules.mjs', import.meta.url));
  // #405: gated at 23:06Z on base cf0a92d; main then took #410-#416, which changed three of its files; reviewed, it
  // landed with no new gate (49e1116), looks.json merged line by line with #411's new entry format, main went red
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

// plant: {"file": ".github/ci/bot-rules.mjs", "find": "export const mergeSafe = (f) => /^docs\\/[^/]+\\.md$/.test(f) && f !== 'docs/structure.md';", "with": "export const mergeSafe = (f) => (/^docs\\/[^/]+\\.md$/.test(f) && f !== 'docs/structure.md') || f === 'tools/visit/looks.json';", "why": "the exemption widened to looks.json: #405's merge lands with no new gate"}
// plant: {"file": ".github/ci/bot-rules.mjs", "find": "/^docs\\/[^/]+\\.md$/.test(f) && f !== 'docs/structure.md'", "with": "/^docs\\/[^/]+\\.md$/.test(f)", "why": "docs/structure.md exempt too: docs-drift reads a merge of it nothing tested"}
// plant: {"file": ".github/ci/bot-rules.mjs", "find": "/^docs\\/[^/]+\\.md$/.test(f)", "with": "/\\.md$/.test(f)", "why": "any .md exempt, a folder's README or a skill's too"}
// plant: {"file": ".github/ci/bot-rules.mjs", "find": "  const same = all.filter((f) => !mergeSafe(f));", "with": "  const same = all;", "why": "the exemption gone: every reviewed PR re-gated for a doc (#427)"}
test('merge bot: a doc only people read, changed on both sides, re-gates nothing; docs/structure.md (docs-drift reads it) still does (2026-11-25)', async () => {
  const { regateAnswer, mergeSafe } = await import(new URL('../../.github/ci/bot-rules.mjs', import.meta.url));
  // #427, reviewed, re-gated at 02:54Z only because main's #414 had also edited docs/world.md
  assert.equal(regateAnswer({ shared: ['docs'], same: ['docs/world.md'], approved: true }).regate, false, '#427: docs/world.md alone is no reason to re-gate a reviewed PR');
  assert.equal(regateAnswer({ shared: [], same: ['docs/world.md', 'docs/deploy.md'], approved: true }).regate, false, 'two docs alone');
  assert.equal(regateAnswer({ shared: [], same: ['docs/structure.md'], approved: true }).regate, true, 'docs/structure.md: docs-drift reads its lines');
  const mixed = regateAnswer({ shared: [], same: ['docs/world.md', 'tools/visit/looks.json'], approved: true });
  assert.ok(mixed.regate && /1 of its file\(s\).*looks\.json/.test(mixed.why) && !/world\.md/.test(mixed.why), 'a doc beside a code file: the code file re-gates, and the reason names it alone: ' + mixed.why);
  for (const f of ['tools/visit/looks.json', 'docs/sub/x.md', 'docs/world.json', 'site/index.html', 'src/world/215-air.js', 'README.md', '.github/ci/areas.json']) assert.equal(mergeSafe(f), false, f + ' is not merge-safe');
  for (const f of ['docs/world.md', 'docs/deploy.md', 'docs/verify.md']) assert.equal(mergeSafe(f), true, f + ' is merge-safe');
  // every doc a check reads by its path stays out (the checks' and tests' sources, searched for docs/ paths in code)
  const fs = await import('node:fs'), path = await import('node:path'), root = new URL('../../', import.meta.url).pathname;
  const srcs = ['tools/checks', 'tools/checks/lib'].flatMap((d) => fs.readdirSync(path.join(root, d)).filter((f) => /\.(mjs|sh)$/.test(f)).map((f) => path.join(d, f)));
  const read = new Set(); for (const f of srcs) for (const l of fs.readFileSync(path.join(root, f), 'utf8').split('\n')) { if (/^\s*(\/\/|#)/.test(l)) continue; for (const m of l.matchAll(/docs\/[a-z0-9-]+\.md/g)) read.add(m[0]); }
  assert.ok(read.has('docs/structure.md'), 'docs-drift reads docs/structure.md');
  for (const d of read) assert.equal(mergeSafe(d), false, `${d}: a check reads it, so a merge of it re-gates`);
});
// plant: {"file": ".github/ci/bot-rules.mjs", "find": "  if (same.length) return { regate: true,", "with": "  if (same.length && !approved) return { regate: true,", "why": "the old rule: a reviewed PR that shares files with main lands with no new gate (#405)"}
// plant: {"file": ".github/ci/merge-bot.mjs", "find": "    if (rg.regate) {", "with": "    if (rg.regate && !approved) {", "why": "the bot skipping the re-gate for a reviewed PR whatever the rule says"}

// plant: {"file": ".github/ci/bot-rules.mjs", "find": "'.github/ci/merge-bot.mjs', '.github/ci/bot-rules.mjs', ", "with": "'.github/ci/merge-bot.mjs', ", "why": "#435's gap: a PR changing bot-rules.mjs lands with no review"}
// plant: {"file": ".github/ci/merge-bot.mjs", "find": "const SELF = BOT_FILES;", "with": "const SELF = ['.github/workflows/merge.yml', '.github/ci/merge-bot.mjs'];", "why": "the bot back on its own two files"}
// plant: {"file": ".github/ci/bot-rules.mjs", "find": " '.github/ci/areas.json',", "with": "", "why": "the areas map, which decides the re-gates, changed with no review"}
// plant: {"file": ".github/ci/bot-rules.mjs", "find": " '.github/ci/verdict.mjs',", "with": "", "why": "#510's gap: a change to the verdict the bot lands on lands with no review"}
// plant: {"file": ".github/ci/bot-rules.mjs", "find": " '.github/workflows/validate.yml',", "with": "", "why": "the static checks' workflow, which the verdict needs green, changed with no review"}
// plant: {"file": ".github/ci/bot-rules.mjs", "find": " 'tools/check.mjs',", "with": "", "why": "the check runner (which checks run, which a branch skips on main's pass) changed with no review"}
test('merge bot: every file the bot runs or decides by is its own, and waits for the review (#435, 2026-11-25)', async () => {
  const fs = await import('node:fs'), path = await import('node:path');
  const { BOT_FILES } = await import(new URL('../../.github/ci/bot-rules.mjs', import.meta.url));
  const R = new URL('../../', import.meta.url).pathname, rd = (f) => fs.readFileSync(path.join(R, f), 'utf8');
  assert.match(rd('.github/ci/merge-bot.mjs'), /\nconst SELF = BOT_FILES;\n/, 'the bot\'s SELF is BOT_FILES');
  // the bot's module graph: merge-bot.mjs and what it imports, relative, recursively; the data files they read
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
  // the files that make its input: the verdict it lands on (#510 changed verdict.mjs and landed unreviewed) and the budget measure
  for (const f of ['.github/ci/verdict.mjs', '.github/ci/budget-room.mjs']) assert.ok(BOT_FILES.includes(f), f + ' makes the verdict the bot lands on: its own file');
  // what makes the verdict green: gate.yml, every workflow it calls (uses: ./.github/workflows/...), and every script
  // those run with node from tools/ or .github/ci/ that decides a job's result (the check runner)
  const gate = rd('.github/workflows/gate.yml'), made = new Set(['.github/workflows/gate.yml']);
  for (const m of gate.matchAll(/uses: \.\/(\.github\/workflows\/[\w.-]+\.yml)/g)) made.add(m[1]);
  for (const w of [...made]) for (const m of rd(w).matchAll(/node (tools\/check\.mjs|\.github\/ci\/verdict\.mjs)\b/g)) made.add(m[1]);
  assert.ok(made.has('.github/workflows/validate.yml') && made.has('tools/check.mjs') && made.has('.github/ci/verdict.mjs'), '(found: ' + [...made].join(', ') + ')');
  for (const f of made) assert.ok(BOT_FILES.includes(f), f + ' decides whether the verdict is green: the bot\'s own file');
  for (const f of BOT_FILES) assert.ok(fs.existsSync(path.join(R, f)), f + ' exists');
});


// plant: {"file": ".github/ci/bot-rules.mjs", "find": "export const NEAR = 0.02;", "with": "export const NEAR = 0;", "why": "near no line ever: #437's world.js 3 B under its line lands on a main that grew it"}
// plant: {"file": ".github/ci/bot-rules.mjs", "find": "export const NEAR = 0.02;", "with": "export const NEAR = 1;", "why": "every shared script re-gates however far from its line: the queue serialises"}
// plant: {"file": ".github/ci/bot-rules.mjs", "find": "  if (f.startsWith('src/world/')) return ['/world.js', '/plan.js'];", "with": "", "why": "the world's sections go into no built script"}
// plant: {"file": ".github/ci/merge-bot.mjs", "find": ".concat(budgetShared({ prFiles, mainFiles, budget: v.budget || null }))", "with": "", "why": "the bot never asks budgetShared"}
// plant: {"file": ".github/workflows/gate.yml", "find": "      budget: ${{ steps.budget.outputs.budget }}\n", "with": "", "why": "the plan never hands the verdict its budget measure"}
test('merge bot: a built script both a PR and main grew, the PR near its load budget\'s line, re-gates the merged tree (#427, #432, #437, 2026-11-25)', async () => {
  const { budgetShared, builtOf, regateAnswer, NEAR } = await import(new URL('../../.github/ci/bot-rules.mjs', import.meta.url)), fs0 = await import('node:fs');
  // tonight, measured (Brotli 11): #437 (286-hard-rule) built world.js at 124,925 B against the 122 K line (124,928),
  // 183 B over its base's 124,742; main since its base had grown world.js (#433's 340-input-drag) and #432 had changed
  // a comment in 215; merged, main d5314482 built 125,005 B, 77 B over
  const pr437 = ['src/world/286-hard-rule.js', 'test/unit/flight-sim.mjs'];
  const main = ['.github/ci/merge-bot.mjs', 'src/world/215-air.js', 'src/world/340-input-drag-anywhere.js', 'tools/visit/looks.mjs', 'docs/world.md'];
  const b437 = { '/world.js': { size: 124925, base: 124742, line: 124928 }, '/inkbirds.js': { size: 30362, base: 30362, line: 31744 } };
  assert.deepEqual(budgetShared({ prFiles: pr437, mainFiles: main, budget: b437 }), ['build:/world.js'], '#437: world.js, 3 B under its line, on a main that grew it');
  const rg = regateAnswer({ shared: [], same: budgetShared({ prFiles: pr437, mainFiles: main, budget: b437 }), approved: true });
  assert.ok(rg.regate && /build:\/world\.js/.test(rg.why), '#437 is gated again on the merged tree, reviewed or not: ' + rg.why);
  // far from its line: ordinary work never serialises
  const far = { '/world.js': { size: 118000, base: 117700, line: 124928 } };
  assert.deepEqual(budgetShared({ prFiles: pr437, mainFiles: main, budget: far }), [], 'world.js 5.5% under its line: lands at once');
  assert.ok(NEAR > 0 && NEAR <= 0.05, `NEAR ${NEAR}: a few per cent`);
  // #432: a comment in 215, world.js byte for byte its base's size: not its growth
  assert.deepEqual(budgetShared({ prFiles: ['src/world/215-air.js', 'tools/visit/looks.mjs'], mainFiles: ['src/world/286-hard-rule.js'], budget: { '/world.js': { size: 124742, base: 124742, line: 124928 } } }), [], '#432: its build of world.js is its base\'s size');
  // main grew another script: nothing to sum
  assert.deepEqual(budgetShared({ prFiles: pr437, mainFiles: ['src/birds/inkbirds/212-flocks.js'], budget: b437 }), [], 'main grew inkbirds.js, the PR world.js');
  // a gate from before the measure: any shared script re-gates
  assert.deepEqual(budgetShared({ prFiles: pr437, mainFiles: main, budget: null }), ['build:/world.js', 'build:/plan.js'], 'no measure: re-gated');
  // the build's own tools go into every script
  assert.deepEqual(budgetShared({ prFiles: ['tools/minify.mjs'], mainFiles: ['src/birds/inkbirds/212-flocks.js'], budget: { '/inkbirds.js': { size: 31500, base: 31400, line: 31744 }, '/world.js': { size: 100, base: 90, line: 124928 } } }), ['build:/inkbirds.js'], 'the minifier moved: every script near its line');
  for (const [f, o] of [['src/world/286-hard-rule.js', '/world.js'], ['src/world/glsl/sky-body.glsl', '/world.js'], ['src/birds/inkbirds/212-flocks.js', '/inkbirds.js'], ['src/birds/model/facetform.js', '/facetform.js'], ['src/realm-dunes.js', '/realm-dunes.js'], ['site/hour.js', '/hour.js']]) assert.ok(builtOf(f).includes(o), `${f} goes into ${o}`);
  for (const f of ['src/dev/world/500-x.js', 'docs/world.md', 'test/unit/air.mjs', 'site/style.css']) assert.deepEqual(builtOf(f), [], f + ' goes into no built script');
  assert.match(fs0.readFileSync(new URL('../../.github/ci/merge-bot.mjs', import.meta.url), 'utf8'), /const same = prFiles\.filter\(\(f\) => mainFiles\.includes\(f\)\)\.concat\(budgetShared\(\{ prFiles, mainFiles, budget: v\.budget \|\| null \}\)\);/, 'the landing path adds the near-line scripts to the files both changed');
  // every parts.json folder's out is what builtOf maps its parts to
  const fs = await import('node:fs'), path = await import('node:path'), R = new URL('../../', import.meta.url).pathname;
  for (const d of ['src/world', 'src/birds/inkbirds']) { const out = JSON.parse(fs.readFileSync(path.join(R, d, 'parts.json'), 'utf8')).out; assert.ok(builtOf(d + '/000-x.js').includes('/' + out), `${d}: parts.json's out ${out}`); }
});

test('merge bot: the gate measures each built script against its load budget (budget-room.mjs), as 36-load-budget weighs it', async () => {
  const fs = await import('node:fs'), path = await import('node:path'), os = await import('node:os'), R = new URL('../../', import.meta.url).pathname;
  const { budgetsOf, room, brotli } = await import(new URL('../../.github/ci/budget-room.mjs', import.meta.url));
  const sh = fs.readFileSync(path.join(R, 'tools/checks/36-load-budget.sh'), 'utf8'), B = budgetsOf(sh);
  const body = /const BUDGET = \{([\s\S]*?)\n\};/.exec(sh)[1], lines = body.split('\n').filter((l) => /^\s*'\//.test(l));
  assert.equal(Object.keys(B).length, lines.length, 'every budget line read');
  assert.ok(B['/world.js'] >= 120 * 1024 && B['/inkbirds.js'] > 0, 'world.js and inkbirds.js have lines');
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

// plant: {"file": ".github/ci/deploy-walk.mjs", "find": "    if ((await walk(live, runs.slice(0, k + 1), q)).to !== sha) continue;\n", "with": "", "why": "live falls back onto a baked commit the walk would never stop on (a red tip the bot reverted)"}
test('deploy gate: to unbaked, live goes to the newest tip the walk stops on that has its set (bakedTo)', async () => {
  const { bakedTo } = await import(new URL('../../.github/ci/deploy-walk.mjs', import.meta.url));
  const S = (c) => c.repeat(40), run = (c, conclusion) => ({ head_sha: S(c), status: 'completed', conclusion, html_url: 'u' + c });
  const V = (sha) => ({ gate_ok: true, frames_identical: true, base: S('0') });
  const d = { verdict: async (r) => (r.conclusion === 'success' ? V(r.head_sha) : null), ownerMerge: async () => false, branchIdentical: async () => false, laterStallOk: async () => -1,
    revertOf: async (sha) => (sha === S('c') ? S('b') : null) };
  const ready = (baked) => async (sha) => (baked.includes(sha) ? { ok: true, why: 'up' } : { ok: false, why: 'no stills status yet' });
  const runs = [run('a', 'success'), run('b', 'failure'), run('c', 'success'), run('d', 'success')];   // (b red, c its revert, d green: the walk goes to d)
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

// plant: {"file": ".github/ci/bot-rules.mjs", "find": "  if (cs[0]) {", "with": "  if (false) {", "why": "the gate read from the runs index alone again: a Gate that has finished, its index lagging, reads as no gate run (#585)"}
// plant: {"file": ".github/ci/bot-rules.mjs", "find": "if (run && run.head_sha === sha && /(^|\\/)\\.github\\/workflows\\/gate\\.yml$/.test(run.path || ''))", "with": "if (run && run.head_sha === sha)", "why": "any workflow's job named verdict taken for the Gate's"}
// plant: {"file": ".github/ci/bot-rules.mjs", "find": "if (Date.parse(c.started_at) >= Date.parse(run.run_started_at)) {", "with": "if (true) {", "why": "a verdict check of an earlier attempt taken for a re-run's answer: main reverted as red twice while attempt 2 runs (the hub's review of #590)"}
// plant: {"file": ".github/ci/bot-rules.mjs", "find": "if (run.conclusion === 'success' && listed === false) return", "with": "if (false) return", "why": "a green gate whose verdict is not listed yet skipped as not green, silently"}
// plant: {"file": ".github/ci/bot-rules.mjs", "find": "if (c.status !== 'completed' && late > STUCK_MIN) return", "with": "if (false) return", "why": "a verdict check stuck at in_progress waited on for ever: #641's 1 h 43 min, the bot answering 'waits for it' every tick"}
// plant: {"file": ".github/ci/bot-rules.mjs", "find": "conclusion: 'stuck', verdictJob: c.id,", "with": "conclusion: 'success', verdictJob: c.id,", "why": "a stuck verdict read as green: a PR lands on a check that never answered"}
// plant: {"file": ".github/ci/merge-bot.mjs", "find": "else if (mrun.conclusion === 'stuck') await rerunStuck(mrun, `main ${main.slice(0, 10)}`);", "with": "", "why": "main's stuck gate down the red path: a PR labelled broke-main and a main-red issue for a stuck record"}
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
  // #585: the Gate finished (its verdict job green), the runs index still empty when the bot woke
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
  // (the hub's review of #590) a re-run of failed jobs: until attempt 2's verdict job starts, the newest check is attempt
  // 1's failure; the run by id is attempt 2, in progress, started after it. The check is not the current attempt's: the
  // run's own state (else the bot reverts main as red twice while attempt 2 runs, or lands on attempt 1's green)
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
  // (the hub's ruling (e), 2026-12-11) #641: its verdict check read in_progress from 17:16 to 18:59Z while its run, by id,
  // read completed/success. Within STUCK_MIN minutes it is waited on; past them the gate is red with its reason, never green
  const done = gate(60, sha, undefined, { status: 'completed', conclusion: 'success', updated_at: '2026-12-03T00:20:00Z' }), at = (m) => Date.parse('2026-12-03T00:20:00Z') + m * 60000;
  const soon = await gateRunOf(sha, world([check(60, 'in_progress', 'success', '2026-12-03T00:10:00Z')], { 60: done }, []), at(STUCK_MIN - 1));
  assert.deepEqual([soon.status, soon.conclusion], ['in_progress', null], 'a check a few minutes behind its run: waited on, as before');
  const stuck = await gateRunOf(sha, world([check(60, 'in_progress', 'success', '2026-12-03T00:10:00Z')], { 60: done }, []), at(STUCK_MIN + 1));
  assert.deepEqual([stuck.status, stuck.conclusion, stuck.verdictJob], ['completed', 'stuck', 60], 'past STUCK_MIN: the gate has ended, stuck, with the job to re-run');
  assert.match(stuck.stuck, /verdict check 60 still reads in_progress 11 min after its run completed \(success\): GitHub's record is stuck/);
  const sa = gateAnswer({ run: stuck, sha, listed: true, v: { gate_ok: true, sha } });
  assert.ok(!sa.go, 'never green, whatever its run or its verdict artifact says'); assert.match(sa.why, /GitHub's record is stuck/);
  assert.equal((await gateRunOf(sha, world([check(61, 'in_progress', null, '2026-12-03T00:10:00Z')], { 61: gate(61) }, []), at(600))).status, 'in_progress', 'a run still going: its verdict job waited on however long');
  // main's gate stuck: red with its reason, the verdict job run once more; no PR blamed, nothing reverted (that path is a failure's)
  const bot = fs.readFileSync(path.join(ROOT, '.github/ci/merge-bot.mjs'), 'utf8');
  assert.match(bot, /else if \(mrun\.conclusion === 'stuck'\) await rerunStuck\(mrun, [^\n]*\n\s*else if \(mrun\.conclusion === 'success'\)/, "main's stuck gate taken before the red path");
  assert.match(bot, /if \(mrun && mrun\.status === 'completed' && mrun\.conclusion === 'failure'\) \{/, 'the revert path a failure\'s alone');
  assert.match(bot, /gh\('POST', `\/actions\/jobs\/\$\{run\.verdictJob\}\/rerun`/, 'the verdict job re-run');
  assert.match(bot, /if \(\(run\.run_attempt \|\| 1\) >= 2\) \{ say\(/, 'once: a later attempt stays red, for the owner');
  // its verdict artifact can lag the run as well: a green gate with none listed waits, said so; no run at all waits too
  assert.match(gateAnswer({ run: g, sha, listed: false, v: null }).why, /verdict is not listed yet: waits for the next pass/);
  assert.match(gateAnswer({ run: null, sha }).why, /no gate run for aaaaaaaaaa yet: waits for the next pass/);
  assert.match(gateAnswer({ run: { status: 'completed', conclusion: 'failure' }, sha }).why, /not green .*failure, no verdict.*skipped/);
  assert.match(gateAnswer({ run: g, sha, listed: true, v: { gate_ok: false, sha } }).why, /gate_ok false/);
  assert.match(gateAnswer({ run: g, sha, listed: true, v: { gate_ok: true, sha: S('c') } }).why, /not green/, "a verdict of another commit's");
});
