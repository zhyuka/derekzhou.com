export async function walk(live, runs, d) {
  let to = live, prev = live, mustReach = -1, safe = live, why = '';
  for (let i = 0; i < runs.length; i++) {
    const r = runs[i];
    const tip = r.head_sha.slice(0, 10);
    if (r.status !== 'completed') {
      if (d.prProved && (await d.prProved(r.head_sha, prev))) { d.say(`deploy gate: main ${tip}'s gate is ${r.status}, but its PR's gate passed this very tree on ${prev.slice(0, 10)} with no T2: live goes on`); to = prev = r.head_sha; continue; }
      why = `main ${tip}'s gate is ${r.status}: live waits there`; break;
    }
    if (r.conclusion === 'cancelled') {
      if (!(await d.ownerMerge(r.head_sha)) && !(await d.branchIdentical(r.head_sha))) {
        const re = d.rerun ? await d.rerun(r, runs) : null;
        why = re === 'rerun' ? `main ${tip}'s gate was cancelled and nothing else proves its frames: the bot re-ran its gate (once); live waits at ${to.slice(0, 10)} for it`
          : re === 'wait' ? `main ${tip}'s gate was cancelled and nothing else proves its frames: live waits at ${to.slice(0, 10)}; once main's gates are done the bot re-runs it (a re-run asked now would be cancelled, or cancel a landed tip's)`
          : `main ${tip}'s gate was cancelled${re === 'again' ? ' again on its re-run' : ''} and nothing else proves its frames: live waits at ${to.slice(0, 10)}; re-run that gate (${r.html_url})`;
        break;
      }
      d.say(`deploy gate: main ${tip}'s gate was cancelled (superseded): no result; judged by its branch's gate`);
      prev = r.head_sha;
      continue;
    }
    const v = r.conclusion === 'success' ? await d.verdict(r) : null;
    if (!v || !v.gate_ok) {
      let j = -1;
      if (d.revertOf && mustReach < 0 && i + 1 < runs.length && (await d.revertOf(runs[i + 1].head_sha)) === r.head_sha) j = i + 1;
      const rv = j >= 0 && runs[j].status === 'completed' && runs[j].conclusion === 'success' ? await d.verdict(runs[j]) : null;
      if (rv && rv.gate_ok) { d.say(`deploy gate: main ${tip} was red and the bot reverted it at ${runs[j].head_sha.slice(0, 10)} (green): stepped over`); to = prev = runs[j].head_sha; i = j; continue; }
      if (await d.ownerMerge(r.head_sha) || (await d.branchIdentical(r.head_sha))) {
        let later = false;
        for (let k = i + 1; k < runs.length && !later; k++) if (runs[k].status === 'completed' && runs[k].conclusion === 'success') { const w = await d.verdict(runs[k]); later = !!(w && w.gate_ok); }
        if (later) { d.say(`deploy gate: main ${tip} was red (${r.conclusion}), its frames are proved and a later tip's gate is green: no result; stepped over`); prev = r.head_sha; continue; }
        why = `main ${tip} is red (${r.conclusion}), its frames proved: live waits at ${to.slice(0, 10)} for a later green gate`; break;
      }
      why = `**main is red at ${tip}** (${r.conclusion}): ${r.html_url}. live stays at ${to.slice(0, 10)}.`; break; }
    if (!v.frames_identical && !(await d.ownerMerge(r.head_sha)) && !(v.base !== prev && (await d.branchIdentical(r.head_sha)))) { why = `main ${tip} changes what a visitor sees (${v.reason}) without the owner's own merge: live stays at ${to.slice(0, 10)}`; break; }
    if (v.t2 && v.t2.stall_ok === false) {
      const j = await d.laterStallOk(runs, r);
      if (j < 0) { why = `main ${tip}'s stall visits failed, and no later tip's pass: ${r.html_url}. live stays at ${to.slice(0, 10)}.`; break; }
      if (mustReach < 0) safe = to;
      mustReach = Math.max(mustReach, j);
    }
    to = prev = r.head_sha;
    if (i >= mustReach) mustReach = -1;
  }
  if (mustReach >= 0) { why = `a tip's failed stall visits are cleared only at ${runs[mustReach].head_sha.slice(0, 10)}, not reached: live goes no further than ${safe.slice(0, 10)}`; to = safe; }
  return { to, why };
}

export async function bakedTo(live, runs, d, to, ready, cap = 20) {
  if (to === live) return { to, why: '' };
  const top = await ready(to);
  if (top.ok) return { to, why: '' };
  const memo = new Map(), m = (k, f) => async (...a) => { const key = k + ':' + a.map((x) => Array.isArray(x) ? 'n' + x.length : (x && x.head_sha) || String(x)).join(','); if (!memo.has(key)) memo.set(key, f(...a)); return memo.get(key); };
  const q = { say: () => {}, rerun: null };
  for (const k of ['verdict', 'ownerMerge', 'branchIdentical', 'laterStallOk', 'revertOf', 'prProved']) if (d[k]) q[k] = m(k, d[k]);
  const at = runs.findIndex((r) => r.head_sha === to);
  for (let k = at - 1, n = 0; k >= 0 && n < cap; k--, n++) {
    const sha = runs[k].head_sha;
    if (!(await ready(sha)).ok) continue;
    if ((await walk(live, runs.slice(0, k + 1), q)).to !== sha) continue;
    return { to: sha, why: `live -> ${sha.slice(0, 10)} (newest baked; ${to.slice(0, 10)} green but ${top.why})` };
  }
  return { to: live, why: `${to.slice(0, 10)} is green but ${top.why}, and no tip since live that the walk stops on has its set` };
}
