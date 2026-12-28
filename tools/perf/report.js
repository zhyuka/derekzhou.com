'use strict';
// report.js (tools/perf): a frames.js run read: the frames' CPU percentiles, the longest frames with their stages and
// counts, each long frame's own functions (OUT.cpuprofile), and where the garbage is made (OUT.heapprofile)
//   node tools/perf/report.js RUN.json [RUN.json ..] [--top 15]
const fs = require('fs');
const A = { top: 15 }; const files = [];
for (let i = 2; i < process.argv.length; i++) { const a = process.argv[i]; if (a.startsWith('--')) { A[a.slice(2)] = process.argv[i + 1]; i++; } else files.push(a); }
const TOP = +A.top;
for (const f of files) {
  const o = JSON.parse(fs.readFileSync(f, 'utf8')), r = o.rows;
  const cpus = r.map((x) => x.cpu).sort((a, b) => a - b), q = (x) => cpus[Math.min(cpus.length - 1, Math.floor(x * cpus.length))];
  const over = (ms) => r.filter((x) => x.cpu > ms).length;
  console.log(`== ${f}: ${o.vp}${o.iphone ? ' iphone' : ''} seed ${o.seed} ${o.hour} thr ${o.throttle}x, ${r.length} frames`);
  console.log(`cpu p50 ${q(0.5).toFixed(1)} p90 ${q(0.9).toFixed(1)} p99 ${q(0.99).toFixed(1)} p99.9 ${q(0.999).toFixed(1)} max ${cpus[cpus.length - 1].toFixed(1)} ms; over 8: ${over(8)}, 12: ${over(12)}, 16.7: ${over(16.7)}, 33: ${over(33)}`);
  const heap = r.map((x) => x.heap), pos = heap.filter((h) => h > 0), gcs = heap.filter((h) => h < -100000).length;
  console.log(`heap growth a frame: median ${(pos.sort((a, b) => a - b)[pos.length >> 1] / 1024).toFixed(0)} KB; frames with a GC (heap shrank >100 KB): ${gcs}`);
  const sum = {}; for (const x of r) for (const k in (x.st || {})) sum[k] = (sum[k] || 0) + x.st[k];
  console.log('stages, ms a frame (mean): ' + Object.entries(sum).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => k + ' ' + (v / r.length).toFixed(2)).join(', '));
  let prof = null, map = null;
  const cpf = f.replace(/\.json$/, '.cpuprofile');
  if (fs.existsSync(cpf)) {
    const P = JSON.parse(fs.readFileSync(cpf, 'utf8')), pr = P.profile, nodes = new Map();
    for (const n of pr.nodes) nodes.set(n.id, n);
    for (const n of pr.nodes) for (const c of (n.children || [])) nodes.get(c).parent = n.id;
    const ts = []; let t = pr.startTime; for (let i = 0; i < pr.samples.length; i++) { t += pr.timeDeltas[i]; ts.push(t); }
    // the anchors: samples in __anchor give the profile's clock against the page's
    const off = [];
    for (const an of P.anchors) {
      const s = []; for (let i = 0; i < pr.samples.length; i++) { const n = nodes.get(pr.samples[i]); if (n.callFrame.functionName === '__anchor') s.push(ts[i] / 1000); }
      const inside = s.filter((x) => true); if (!inside.length) continue;
      // the anchor's samples: the run within the anchor's 8 ms nearest its order (first anchor: the earliest; last: the latest)
      const pick = off.length === 0 ? inside.filter((x) => x < inside[0] + 20) : inside.filter((x) => x > inside[inside.length - 1] - 20);
      off.push((pick[0] + pick[pick.length - 1]) / 2 - (an[0] + an[1]) / 2);
    }
    console.log('profile clock offsets (ms): ' + off.map((x) => x.toFixed(2)).join(', '));
    const OFF = off[0];
    const label = (n) => { const c = n.callFrame; return (c.functionName || '(anon)') + ':' + (c.lineNumber + 1) + (c.url ? ' ' + c.url.replace(/^.*\//, '') : ''); };
    prof = { ts, pr, nodes, OFF, label };
    // self time over the whole run
    const self = {}; let tot = 0;
    for (let i = 0; i < pr.samples.length; i++) { const n = nodes.get(pr.samples[i]); const L = label(n); const dt = (pr.timeDeltas[i + 1] || 0) / 1000; self[L] = (self[L] || 0) + dt; tot += dt; }
    console.log('self time, the whole run (top 20):');
    for (const [k, v] of Object.entries(self).sort((a, b) => b[1] - a[1]).slice(0, 20)) console.log('   ' + v.toFixed(0).padStart(7) + ' ms  ' + k);
  }
  console.log(`longest ${TOP} frames:`);
  const top = r.slice().sort((a, b) => b.cpu - a.cpu).slice(0, TOP);
  for (const x of top) {
    const st = Object.entries(x.st || {}).filter(([, v]) => v >= 0.5).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + v.toFixed(1)).join(', ');
    const cnt = ['draws', 'prog', 'uni', 'bufB', 'texB', 'mk', 'del', 'link', 'comp'].filter((k) => x[k]).map((k) => k + ' ' + x[k]).join(' ');
    console.log(`  k ${x.k} (${(x.k / 60).toFixed(1)} s): cpu ${x.cpu.toFixed(1)} sync ${x.sync.toFixed(1)} heap ${(x.heap / 1024).toFixed(0)} KB | ${st} | ${cnt}`);
    if (prof) {
      const { ts, pr, nodes, OFF, label } = prof, self = {}, incl = {};
      for (let i = 0; i < pr.samples.length; i++) {
        const tm = ts[i] / 1000 - OFF; if (tm < x.t0 || tm > x.t1) continue;
        const dt = (pr.timeDeltas[i + 1] || 0) / 1000; let n = nodes.get(pr.samples[i]); self[label(n)] = (self[label(n)] || 0) + dt;
        const seen = new Set(); while (n) { const L = label(n); if (!seen.has(L)) { incl[L] = (incl[L] || 0) + dt; seen.add(L); } n = n.parent ? nodes.get(n.parent) : null; }
      }
      console.log('      self: ' + Object.entries(self).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => v.toFixed(1) + ' ' + k).join(' | '));
      console.log('      incl: ' + Object.entries(incl).filter(([k]) => !/^(\(root\)|\(program\)|step|frame|frameBody|cb|\(anon\)):/.test(k) && !/prof\.js|__H/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => v.toFixed(1) + ' ' + k).join(' | '));
    }
  }
  const hpf = f.replace(/\.json$/, '.heapprofile');
  if (fs.existsSync(hpf)) {
    const H = JSON.parse(fs.readFileSync(hpf, 'utf8')), by = {}; let tot = 0;
    const walk = (n) => { const c = n.callFrame, L = (c.functionName || '(anon)') + ':' + (c.lineNumber + 1) + (c.url ? ' ' + c.url.replace(/^.*\//, '') : ''); by[L] = (by[L] || 0) + n.selfSize; tot += n.selfSize; for (const k of (n.children || [])) walk(k); };
    walk(H.head);
    console.log(`allocations sampled: ${(tot / 1048576).toFixed(1)} MB over ${r.length} frames = ${(tot / r.length / 1024).toFixed(1)} KB a frame; top sites:`);
    for (const [k, v] of Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log('   ' + (v / r.length / 1024).toFixed(2).padStart(8) + ' KB/frame  ' + k);
  }
}
