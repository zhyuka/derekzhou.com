const fs = require('fs');
const A = {}; for (let i = 2; i < process.argv.length; i++) { const k = process.argv[i].replace(/^--/, ''), v = process.argv[i + 1]; if (process.argv[i].startsWith('--')) { A[k] = v; i++; } else A.run = process.argv[i]; }
const o = JSON.parse(fs.readFileSync(A.run)), R = o.rows, DT = o.dt, Wcss = +String(o.vp).split(/[x@]/)[0], AGE = +(A.age || 0);
const G = (Math.PI / 2) / Math.max(Wcss, 240), byK = new Map(R.map((r) => [r.k, r]));
if (!R.length || !R[0].w) { console.error('no probe rows: run frames.js with --probe on a readable build'); process.exit(1); }
for (const s of String(A.drag).split(',')) {
  const [k0, n, fx, fy] = s.split(':').map(Number), dxT = fx * Wcss, v = dxT / n / DT;
  if (fy) console.log('(DY ignored: the yaw only)');
  const y0 = byK.get(k0 - 1).w.yaw, out = [];
  for (let k = k0; k <= k0 + n + 20; k++) {
    const r = byK.get(k); if (!r || !r.w) continue;
    let dy = r.w.yaw - y0; dy -= Math.round(dy / (2 * Math.PI)) * 2 * Math.PI;
    const drawn = dy / G, fingerNow = k - k0 <= n ? dxT * (k - k0) / n + v * AGE : dxT;
    out.push({ k: k - k0, drawn, lagMs: k > k0 && k - k0 <= n ? +((fingerNow - drawn) / v).toFixed(1) : null, lat: +(r.w.lat || 0).toFixed(1) });
  }
  const on = (out.find((x) => Math.abs(x.drawn) > 0.5) || { k: 0 }).k;
  const steady = out.filter((x) => x.k >= on + 5 && x.k <= n && x.lagMs !== null).map((x) => x.lagMs);
  const mean = steady.reduce((a, b) => a + b, 0) / steady.length;
  console.log(`drag at frame ${k0}: ${n} moves, ${(fx * 100).toFixed(0)}% of ${Wcss} px, ${(v * 1000).toFixed(0)} px/s, a move ${AGE} ms before its frame`);
  console.log(`  the view first turns ${on} frames after the press; lag, the first frames (ms): ${out.slice(1, 8).map((x) => x.lagMs).join(' ')}`);
  console.log(`  steady lag (ms): mean ${mean.toFixed(1)}, min ${Math.min(...steady)}, max ${Math.max(...steady)}; REL.lat at the 1st, ${Math.min(30, n)}th and last move: ${out[1].lat} ${out[Math.min(30, n)].lat} ${out[n].lat}`);
  console.log(`  after the lift, drawn less finger (px): ${out.slice(n, n + 6).map((x) => (x.drawn - dxT).toFixed(1)).join(' ')}`);
}
