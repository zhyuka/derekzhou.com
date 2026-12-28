// verdict.mjs: the gate's one answer, for merge.yml and the run's summary. Reads the jobs' results (NEEDS, the
// workflow's toJSON(needs)) and the T1 shards' result.json files, writes verdict.json:
//   gate_ok           every gate job green (a skipped T1 counts as green: it was not needed)
//   frames_identical  nothing a visitor sees changed (and no input handling did: the gates render with no pointer): the
//                     head's build byte for byte the base's (identical by construction; areas.mjs compares the builds),
//                     or every T1 shard's frames, DOM and stills the base's
// Exit 1 when gate_ok is false, so the run itself is red.
//   NEEDS='{...}' node .github/ci/verdict.mjs T1_RESULTS_DIR verdict.json
import fs from 'node:fs';
import path from 'node:path';

const needs = JSON.parse(process.env.NEEDS || '{}');
const [dir, outFile] = process.argv.slice(2);
const c = Object.assign({}, (needs.plan && needs.plan.outputs) || {});
const result = (j) => (needs[j] ? needs[j].result : 'skipped');
const green = (j) => ['success', 'skipped'].includes(result(j));

const shards = [];
if (dir && fs.existsSync(dir)) for (const f of fs.readdirSync(dir, { recursive: true })) if (path.basename(String(f)) === 'result.json') shards.push(JSON.parse(fs.readFileSync(path.join(dir, String(f)), 'utf8')));
shards.sort((a, b) => a.shard - b.shard);

const v = {
  sha: process.env.GITHUB_SHA, ref: process.env.GITHUB_REF, base: c.base || null, run_id: process.env.GITHUB_RUN_ID,
  budget: (() => { try { return c.budget ? JSON.parse(c.budget) : null; } catch { return null; } })(),   // (each built script's Brotli size and load budget line: the bot's budgetShared)
  served_sha: c.served_sha || null,   // (the plan's gate-served manifest, sha256: the Stills job pins the builds to it)
  areas: c.areas || '', site_changed: c.site_changed === 'true', glsl_changed: c.glsl_changed === 'true',
  jobs: Object.fromEntries(Object.keys(needs).map((k) => [k, needs[k].result])),
  t1: { ran: result('t1') !== 'skipped', shards: shards.length, frames_identical: shards.length > 0 && shards.every((s) => s.frames_identical), null_ok: shards.every((s) => s.null_ok) },
};
v.gate_ok = Object.keys(needs).filter((k) => k !== 'verdict').every(green) && !!c.base;
const expectShards = +(process.env.T1_SHARDS || 4);
v.input_changed = c.input_changed === 'true';
v.has_pr = c.has_pr !== 'false';
// (the hub, 17:00Z Nov 25) the served build byte for byte the base's decides first: what a visitor gets is the base's,
// so its input handling cannot have changed (#504, a pure split of 340, waited for a review on the input flag alone), and
// a push with no PR (a preview, which skips T1) is identical by construction too, unless the ruler's looks were due
// (looks_changed: its measuring code moved), which a preview also skips
const same = !v.site_changed, sameNoLooks = same && c.looks_changed !== 'true';
if (!v.has_pr && !sameNoLooks) { v.frames_identical = false; v.reason = 'the branch had no open PR when it was pushed (a preview): T1 did not compare it; push again once its PR is open'; }
else if (v.input_changed && !same) { v.frames_identical = false; v.reason = `input handling changed (${c.input_files || 'see the plan job'}): T1 renders with no pointer, touch or key, so how the page now answers one is for the owner to see`; }
else if (same) { v.frames_identical = true; v.reason = 'the build (what is served) is byte for byte the base\'s' + (!v.has_pr ? ' (a push with no PR: nothing T1 could compare)' : '') + (v.input_changed ? ' (input files touched, the build the same)' : ''); }
else if (!v.t1.ran || v.t1.shards !== expectShards) { v.frames_identical = false; v.reason = `T1 did not report (${v.t1.shards} of ${expectShards} shards)`; }
else if (!v.t1.frames_identical) { v.frames_identical = false; v.reason = 'T1: frames, DOM or a still changed'; }
else { v.frames_identical = true; v.reason = 'T1: every frame, DOM and still the base\'s'; }

fs.writeFileSync(outFile || 'verdict.json', JSON.stringify(v, null, 1));
const md = [`## Gate: ${v.gate_ok ? 'green' : '**red**'}, frames ${v.frames_identical ? 'identical' : '**changed**'}`, '',
  `- ${v.reason}`, `- areas: ${v.areas || '(none)'}; glsl_changed: ${v.glsl_changed}; served changed: ${v.site_changed}`,
  `- jobs: ${Object.entries(v.jobs).map(([k, r]) => `${k} ${r}`).join(', ')}`];
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md.join('\n') + '\n');
console.log(md.join('\n'));
process.exit(v.gate_ok ? 0 : 1);
