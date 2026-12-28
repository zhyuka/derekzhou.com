'use strict';
// causes.js (tools/perf): node tools/perf/causes.js OVER_MS RUN.json...: every frame over OVER_MS of CPU (at the run's own throttle), its cause from the CPU
// profile: the descent from the frame's root into the child holding most of the time, while one child holds >= 55%
// of its parent's; the node it stops at is the cause (and GC's share apart). Summed over the runs: count, total excess
// over the run's median, the worst frame and where it was.
const fs = require('fs');
const OVER = +process.argv[2], files = process.argv.slice(3);
const agg = new Map();
const lab = (n) => (n.callFrame.functionName || '(anon)') + ':' + (n.callFrame.lineNumber + 1) + (n.callFrame.url ? ' ' + n.callFrame.url.replace(/^.*\//, '').replace(/\?.*$/, '') : '');
let nfr = 0, nlong = 0;
for (const f of files) {
  const o = JSON.parse(fs.readFileSync(f)), rows = o.rows; nfr += rows.length;
  const cpus = rows.map((r) => r.cpu).sort((a, b) => a - b), med = cpus[cpus.length >> 1];
  const P = JSON.parse(fs.readFileSync(f.replace(/\.json$/, '.cpuprofile'))), pr = P.profile;
  const nodes = new Map(); for (const n of pr.nodes) nodes.set(n.id, n); for (const n of pr.nodes) for (const c of (n.children || [])) nodes.get(c).parent = n.id;
  const ts = []; let t = pr.startTime; for (let i = 0; i < pr.samples.length; i++) { t += pr.timeDeltas[i]; ts.push(t / 1000); }
  const an = P.anchors[0]; const s = []; for (let i = 0; i < pr.samples.length; i++) if (nodes.get(pr.samples[i]).callFrame.functionName === '__anchor') s.push(ts[i]);
  const pick = s.filter((v) => v < s[0] + 20), OFF = (pick[0] + pick[pick.length - 1]) / 2 - (an[0] + an[1]) / 2;
  const long = rows.filter((r) => r.cpu > OVER); nlong += long.length;
  let si = 0;
  for (const x of long) {
    while (si > 0 && ts[si] - OFF > x.t0) si--;
    while (si < ts.length && ts[si] - OFF < x.t0) si++;
    const root = { kids: new Map(), ms: 0 }; let gc = 0;
    for (let i = si; i < ts.length && ts[i] - OFF <= x.t1; i++) {
      const dt = (pr.timeDeltas[i + 1] || 0) / 1000; const st = []; let n = nodes.get(pr.samples[i]);
      if (n.callFrame.functionName === '(garbage collector)') gc += dt;
      while (n) { st.push(lab(n)); n = n.parent ? nodes.get(n.parent) : null; }
      st.reverse(); let cur = root; root.ms += dt; let on = false;
      for (const L of st) { if (!on) { if (/^frameBody:/.test(L) || /^(frame|cb|\(anon\)):\d+ (world|inkbirds)\.js/.test(L) && false) on = true; else continue; } let c = cur.kids.get(L); if (!c) { c = { kids: new Map(), ms: 0, name: L }; cur.kids.set(L, c); } c.ms += dt; cur = c; }
    }
    let cur = root.kids.size ? [...root.kids.values()][0] : null, path = [];
    // the frame's own: frameBody's subtree; descend while one child dominates
    while (cur) { path.push(cur.name); const ks = [...cur.kids.values()].sort((a, b) => b.ms - a.ms); if (!ks.length || ks[0].ms < 0.55 * cur.ms) break; cur = ks[0]; }
    let cause = gc > 0.5 * x.cpu ? '(garbage collector)' : path.length ? path[Math.min(path.length - 1, Math.max(0, path.length - 1))] : '(outside the world: ' + (x.st ? Object.keys(x.st).join(',') : '?') + ')';
    // a frame whose top-level split is wide: name its biggest two subtrees under frameBody
    if (path.length <= 1 && root.kids.size) { const fb = [...root.kids.values()][0]; const ks = [...fb.kids.values()].sort((a, b) => b.ms - a.ms).slice(0, 2); cause = 'split: ' + ks.map((k) => k.name.replace(/ world\.js/, '') + ' ' + k.ms.toFixed(1)).join(' + '); }
    const key = cause.replace(/ \d+\.\d$/, '').replace(/ \d+\.\d \+ /, ' + ');
    let a = agg.get(key); if (!a) { a = { n: 0, excess: 0, worst: 0, where: '', path: path.slice(1, 7).join(' > '), runs: new Set() }; agg.set(key, a); }
    a.n++; a.excess += x.cpu - med; a.runs.add(f.replace(/^.*\//, '').replace(/\.json$/, ''));
    if (x.cpu > a.worst) { a.worst = x.cpu; a.where = f.replace(/^.*\//, '').replace(/\.json$/, '') + ' k' + x.k + ' gc ' + gc.toFixed(1); }
  }
}
console.log(`${files.length} runs, ${nfr} frames, ${nlong} over ${OVER} ms`);
for (const [k, a] of [...agg.entries()].sort((p, q) => q[1].worst - p[1].worst)) {
  if (a.n < 1) continue;
  console.log(`${a.worst.toFixed(1).padStart(6)} worst  ${String(a.n).padStart(5)} frames  ${a.excess.toFixed(0).padStart(6)} ms excess  ${a.runs.size} runs  ${k}\n        worst at ${a.where}; path ${a.path}`);
}
