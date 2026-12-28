// latency.js (tools/perf): node tools/perf/latency.js RUN.json --drag K0:N:DX:DY[,..] [--age MS]: a steady drag's latency,
// frame by frame, from a frames.js run made with the same --drag, --drag-exact, --drag-age and --probe on a readable build
// (tools/perf/readable.sh): the drawn view's yaw read back as the finger's place (the drag turns the view (PI/2) / the
// window's CSS width a px, 345-input-each-step.js), against where the finger was at the frame's own time (its newest
// move AGE ms old). Prints, for each drag, the first frames' lag, the steady lag (ms), the resampler's latency
// (REL.lat) along it, and the drawn place against the finger's after the lift (the release's coast).
const fs = require('fs');
const A = {}; for (let i = 2; i < process.argv.length; i++) { const k = process.argv[i].replace(/^--/, ''), v = process.argv[i + 1]; if (process.argv[i].startsWith('--')) { A[k] = v; i++; } else A.run = process.argv[i]; }
const o = JSON.parse(fs.readFileSync(A.run)), R = o.rows, DT = o.dt, Wcss = +String(o.vp).split(/[x@]/)[0], AGE = +(A.age || 0);
const G = (Math.PI / 2) / Math.max(Wcss, 240), byK = new Map(R.map((r) => [r.k, r]));
if (!R.length || !R[0].w) { console.error('no probe rows: run frames.js with --probe on a readable build'); process.exit(1); }
for (const s of String(A.drag).split(',')) {
  const [k0, n, fx, fy] = s.split(':').map(Number), dxT = fx * Wcss, v = dxT / n / DT;   // (px/ms; along x: fy is not read back)
  if (fy) console.log('(DY ignored: the yaw only)');
  const y0 = byK.get(k0 - 1).w.yaw, out = [];
  for (let k = k0; k <= k0 + n + 20; k++) {
    const r = byK.get(k); if (!r || !r.w) continue;
    let dy = r.w.yaw - y0; dy -= Math.round(dy / (2 * Math.PI)) * 2 * Math.PI;
    const drawn = dy / G, fingerNow = k - k0 <= n ? dxT * (k - k0) / n + v * AGE : dxT;
    out.push({ k: k - k0, drawn, lagMs: k > k0 && k - k0 <= n ? +((fingerNow - drawn) / v).toFixed(1) : null, lat: +(r.w.lat || 0).toFixed(1) });
  }
  const on = (out.find((x) => Math.abs(x.drawn) > 0.5) || { k: 0 }).k;   // (the first frame the view turns half a px: past the 8 px that start a drag, not an earlier coast's tail)
  const steady = out.filter((x) => x.k >= on + 5 && x.k <= n && x.lagMs !== null).map((x) => x.lagMs);
  const mean = steady.reduce((a, b) => a + b, 0) / steady.length;
  console.log(`drag at frame ${k0}: ${n} moves, ${(fx * 100).toFixed(0)}% of ${Wcss} px, ${(v * 1000).toFixed(0)} px/s, a move ${AGE} ms before its frame`);
  console.log(`  the view first turns ${on} frames after the press; lag, the first frames (ms): ${out.slice(1, 8).map((x) => x.lagMs).join(' ')}`);
  console.log(`  steady lag (ms): mean ${mean.toFixed(1)}, min ${Math.min(...steady)}, max ${Math.max(...steady)}; REL.lat at the 1st, ${Math.min(30, n)}th and last move: ${out[1].lat} ${out[Math.min(30, n)].lat} ${out[n].lat}`);
  console.log(`  after the lift, drawn less finger (px): ${out.slice(n, n + 6).map((x) => (x.drawn - dxT).toFixed(1)).join(' ')}`);
}
