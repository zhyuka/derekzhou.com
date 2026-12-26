// tools/ios/device/bench/read.mjs wv-bench.txt...: the compile bench's table. Each variant: its link to completion, its
// first draw, and the clip's longest real stand while it compiled (a presented-frame gap minus the video's own advance)
import fs from 'node:fs';
for (const f of process.argv.slice(2)) {
  let B = null;
  for (const l of fs.readFileSync(f, 'utf8').split('\n')) { const m = /^\d+(?: ms)?\s+dz (.*)$/.exec(l); if (m) { try { const j = JSON.parse(JSON.parse(m[1])); if (j) B = j; } catch (e) { /* a partial line */ } } }
  if (!B) { console.log(`${f}: no bench readout`); continue; }
  console.log(`**${f}**: ${B.done} of ${B.n} variants, the clip on at ${B.on} ms${B.err ? ', ' + B.err : ''}\n`);
  console.log('| variant | chars | compile (ms) | first draw (ms) | longest stand (ms) | ok |\n|---|---|---|---|---|---|');
  for (let i = 0; i < B.rows.length; i++) {
    const [n, ch, t0, c, d, ok, log] = B.rows[i], t1 = t0 + c + d + 300;
    const st = B.gaps.filter(([t]) => t >= t0 && t <= t1).map(([, w, m]) => Math.max(0, w - Math.max(m, 0)));
    console.log(`| ${n} | ${ch} | ${c} | ${d} | ${st.length ? Math.max(...st) : 0} | ${ok ? 'yes' : 'NO ' + log} |`);
  }
}
