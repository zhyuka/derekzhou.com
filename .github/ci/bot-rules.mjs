export const conflictStatus = (status) => status === 422 || status === 409 || status === 405;
export const HOLD = ['needs-owner', 'visible'];

export function reviewedIn(body, sha) {
  return typeof body === 'string' && typeof sha === 'string' && /^[0-9a-f]{40}$/.test(sha) && body.includes(`<!-- hub-review ${sha} -->`);
}
export function reviewedShas(body) {
  return typeof body === 'string' ? [...body.matchAll(/<!-- hub-review ([0-9a-f]{40}) -->/g)].map((m) => m[1]) : [];
}
export function reviewHolds(ownNow, ownThen) {
  if (!Array.isArray(ownNow) || !Array.isArray(ownThen)) return false;
  const seen = new Set(ownThen);
  return ownNow.every((c) => seen.has(c));
}
export function updateRefused(status) {
  return conflictStatus(status) ? { owner: false, label: null } : { owner: true, label: 'needs-owner' };
}

export const revertTrailer = (sha) => `Reverts-main-tip: ${sha}`;
export const revertedTip = (message) => (/^Reverts-main-tip: ([0-9a-f]{40})$/m.exec(message || '') || [])[1] || null;
export function botLanded(message, prs, sha) {
  const m = /^Merge #(\d+): /.exec(message || '');
  if (m) return +m[1];
  const p = (prs || []).find((x) => x.head && x.head.sha === sha && !x.merged_at && x.state === 'closed');
  return p ? p.number : null;
}
export function revertMessage(n, tip, base, url) {
  return `Revert #${n}: main went red after it landed\n\nMain's gate failed twice at ${tip.slice(0, 10)} (${url}). The merge bot restores the tree of ${base.slice(0, 10)}, ` +
    `the green main tip before it, so live and every PR's base are again what passed. #${n}'s session fixes it in a new PR.\n\n${revertTrailer(tip)}`;
}

export function newestArtifact(list) {
  const live = (list || []).filter((a) => a && !a.expired);
  live.sort((a, b) => (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0) || (b.id || 0) - (a.id || 0));
  return live[0] || null;
}

export const GATE_JOB = 'verdict';
export const STUCK_MIN = 10;
export async function gateRunOf(sha, get, now = Date.now()) {
  const cs = ((await get(`/commits/${sha}/check-runs?check_name=${GATE_JOB}&per_page=100`))?.check_runs || [])
    .filter((c) => c && c.name === GATE_JOB && /\/actions\/runs\/\d+/.test(c.details_url || ''))
    .sort((a, b) => (b.id || 0) - (a.id || 0));
  if (cs[0]) {
    const c = cs[0], run = await get(`/actions/runs/${c.details_url.match(/\/actions\/runs\/(\d+)/)[1]}`);
    if (run && run.head_sha === sha && /(^|\/)\.github\/workflows\/gate\.yml$/.test(run.path || '')) {
      if (Date.parse(c.started_at) >= Date.parse(run.run_started_at)) {
        const ended = run.status === 'completed' ? Date.parse(run.updated_at || '') : NaN, late = (now - ended) / 60000;
        if (c.status !== 'completed' && late > STUCK_MIN) return { ...run, status: 'completed', conclusion: 'stuck', verdictJob: c.id, from: 'checks', stuck: `its verdict check ${c.id} still reads ${c.status} ${Math.round(late)} min after its run completed (${run.conclusion}): GitHub's record is stuck, red until its verdict job answers again` };
        return { ...run, status: c.status === 'completed' ? 'completed' : c.status, conclusion: c.status !== 'completed' ? null : c.conclusion === 'skipped' ? 'cancelled' : c.conclusion, from: 'checks' };
      }
      return { ...run, from: 'run' };
    }
  }
  return (await get(`/actions/workflows/gate.yml/runs?head_sha=${sha}&per_page=1`))?.workflow_runs?.[0] || null;
}
export function gateAnswer({ run, sha, listed, v }) {
  const at = sha.slice(0, 10);
  if (!run) return { why: `no gate run for ${at} yet: waits for the next pass` };
  if (run.status !== 'completed') return { why: `its gate is ${run.status} on ${at}: waits for it` };
  if (run.conclusion === 'stuck') return { why: `${run.stuck} on ${at}: skipped` };
  if (run.conclusion === 'cancelled') return { why: 'its gate was cancelled (a newer push): skipped' };
  if (run.conclusion === 'success' && listed === false) return { why: `its gate is green on ${at} but its verdict is not listed yet: waits for the next pass` };
  if (!v || !v.gate_ok || v.sha !== sha) return { why: `the gate is not green on ${at} (${run.conclusion}${v ? ', gate_ok ' + v.gate_ok : ', no verdict'}): skipped` };
  return { go: true };
}

export function stillsReady(hasBake, statuses) {
  if (!hasBake) return { ok: true, why: 'no bake at this tip' };
  const s = (statuses || []).find((x) => x && x.context === 'stills');
  if (!s) return { ok: false, why: 'no stills status yet (stills.yml posts one for main\'s tip: pending while it bakes, then success)' };
  return s.state === 'success' ? { ok: true, why: s.description || 'stills up' } : { ok: false, why: `its stills status is ${s.state}${s.description ? ' (' + s.description + ')' : ''}` };
}

export function botMergeHead(message, parents) {
  return /^Merge #\d+: /.test(message || '') && (parents || []).length === 2 ? parents[1] : null;
}

export function rerunAnswer(r, runs) {
  if ((runs || []).some((x) => x.status !== 'completed')) return 'wait';
  return (r.run_attempt || 1) > 1 ? 'again' : 'rerun';
}

export function proofHeads(sha, message, parents) {
  const h = botMergeHead(message, parents);
  return h ? [sha, h] : [sha];
}
export function textAnswer(r) {
  if (r === null) return { land: true, note: "guard.py has no --text yet (#325): the PR's title and body are not checked" };
  if (r.error) return { land: false, why: `python3 could not run guard.py --text (${r.error.code || r.error.message}): held, the tick after decides` };
  if (r.status === 0) return { land: true };
  if (r.status === 1 && !/cannot be read/.test(r.stdout || '')) return { land: false, comment: true, why: "the PR's title or body holds a banned name (RULES.json naming)" };
  return { land: false, why: `guard.py --text could not check it (exit ${r.status}${/cannot be read/.test(r.stdout || '') ? ', names.json unreadable' : ''}): held` };
}

export function unreviewedLands(v) {
  if (!v) return { ok: false, why: 'no verdict' };
  if (v.site_changed !== false) return { ok: false, why: 'the served build differs from the base\'s (T1 sees only its own cases): waits for the hub\'s review' };
  if (!v.frames_identical) return { ok: false, why: `frames may change (${v.reason}): waits for the hub's review` };
  return { ok: true };
}

export const namesOf = (files) => files.flatMap((f) => (f.previous_filename ? [f.filename, f.previous_filename] : [f.filename]));

export const mergeSafe = (f) => /^docs\/[^/]+\.md$/.test(f) && f !== 'docs/structure.md';
export function regateAnswer({ shared = [], same: all = [], approved = false }) {
  const same = all.filter((f) => !mergeSafe(f));
  if (same.length) return { regate: true, why: `main changed ${same.length} of its file(s) since its gate (${same.slice(0, 5).join(', ')}): re-gated${approved ? ', the review holds' : ''}` };
  if (shared.length && !approved) return { regate: true, why: `main touched the ${shared.join(', ')} area since its gate: re-gated` };
  return { regate: false };
}

export const BOT_FILES = ['.github/workflows/merge.yml', '.github/ci/merge-bot.mjs', '.github/ci/bot-rules.mjs', '.github/ci/areas.mjs', '.github/ci/areas.json', '.github/ci/deploy-walk.mjs', '.github/ci/budget-room.mjs', '.github/ci/verdict.mjs', '.github/workflows/gate.yml', '.github/workflows/validate.yml', 'tools/check.mjs', '.claude/hooks/guard.py', '.claude/hooks/names.json'];

export const NEAR = 0.02;
export const BUILD_TOOLS = ['tools/build.mjs', 'tools/minify.mjs', 'tools/parts.mjs', 'tools/plan.mjs', 'package.json', 'package-lock.json'];
export function builtOf(f) {
  if (BUILD_TOOLS.includes(f)) return ['*'];
  if (f.startsWith('src/dev/')) return [];
  if (f.startsWith('src/world/')) return ['/world.js', '/plan.js'];
  if (f.startsWith('src/birds/inkbirds/')) return ['/inkbirds.js'];
  let m = /^src\/birds\/model\/([\w.-]+\.js)$/.exec(f) || /^src\/([\w.-]+\.js)$/.exec(f) || /^site\/([\w.-]+\.js)$/.exec(f);
  return m ? ['/' + m[1]] : [];
}
export function budgetShared({ prFiles = [], mainFiles = [], budget = null }) {
  const outs = (fs) => { const s = new Set(); for (const f of fs) for (const o of builtOf(f)) s.add(o); return s; };
  const pr = outs(prFiles), main = outs(mainFiles);
  if (budget) for (const o of [...pr]) if (budget[o] && typeof budget[o].base === 'number' && budget[o].base === budget[o].size) pr.delete(o);
  if (!pr.size) return [];
  const all = pr.has('*') || main.has('*');
  const both = all ? [...new Set([...pr, ...main])].filter((o) => o !== '*') : [...pr].filter((o) => main.has(o));
  if (all && budget) both.push(...Object.keys(budget).filter((o) => !both.includes(o)));
  return both.filter((o) => !budget || (budget[o] && budget[o].size > budget[o].line * (1 - NEAR))).map((o) => 'build:' + o);
}

