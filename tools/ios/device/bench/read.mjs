// tools/ios/device/bench/read.mjs wv-bench.txt...: the bench's tables. The delivery bench (delivery.mjs): per mode, the
// clip's real stands while its nine programs compiled (a presented-frame gap minus the video's own advance) and each
// compile's ms. The compile bench (make.mjs): per variant, compile, first draw, longest stand.
import fs from 'node:fs';
const stand = ([, , w, m]) => Math.max(0, w - Math.max(m, 0));
for (const f of process.argv.slice(2)) {
  let B = null;
  for (const l of fs.readFileSync(f, 'utf8').split('\n')) { const m = /^\d+(?: ms)?\s+dz (.*)$/.exec(l); if (m) { try { const j = JSON.parse(JSON.parse(m[1])); if (j) B = j; } catch (e) { /* a partial line */ } } }
  if (!B) { console.log(`${f}: no bench readout`); continue; }
  if (B.ping) {   // (ping.mjs, the BOOT lane's throwaway bench)
    console.log(`**${f}**: the ping bench, ${B.n} programs; ${JSON.stringify(B.ext)}; worker at ${B.t.worker} ms, first pings ${JSON.stringify(B.t.ping0)}${B.err.length ? '; ' + B.err.join('; ') : ''}\n`);
    console.log('| mode | program | KB | compile | LINK_STATUS | uniforms | longest poll | wait (q) or worker latency (w) | worker read | read after | longest frame gap | error |\n|---|---|---|---|---|---|---|---|---|---|---|---|');
    for (const r of B.rows) console.log('| ' + r.slice(0, 12).join(' | ') + (r[12] ? ' ' + r[12] : '') + ' |');
    console.log('\n| batch | programs | KB | compile | draws | wait | worker latency | read after | longest frame gap | error |\n|---|---|---|---|---|---|---|---|---|---|');
    for (const r of B.batch) console.log(`| ${r.mode} | ${r.n} | ${r.kb} | ${r.compile} | ${r.draws} | ${r.wait} | ${r.lat} | ${r.after} | ${r.gap} | ${r.err} |`);
    console.log(`\nwc (pings while six compile, nothing drawn; [ms from link, latency, worker read]): ${JSON.stringify(B.wc)}; all complete at ${B.t.wcDone}, longest poll ${B.t.wcPollMax}`);
    console.log(`\nd (a first draw beside a clear of the shown canvas): ${JSON.stringify(B.d)}; end ${B.end}; gaps over 34 ms: ${JSON.stringify(B.gaps)}\n`);
    continue;
  }
  if (B.modes) {
    console.log(`**${f}**: the delivery bench, ${B.modes.length} modes; clip ${B.url}${B.err.length ? '; ' + B.err.join('; ') : ''}\n`);
    console.log('| mode | clip ready (ms after start) | whole in hand | stands over 100 ms while compiling | longest | compiles (ms) |\n|---|---|---|---|---|---|');
    for (const r of B.modes) {
      const g = B.gaps.filter((x) => x[0] === r.mode && x[1] >= r.compile && x[1] <= (r.compiled || r.end || 1e12) + 300).map(stand);
      const c = B.rows.filter((x) => x[0] === r.mode).map((x) => x[3]);
      console.log(`| ${r.mode} | ${r.ready - r.start} | ${r.whole ? 'yes' : 'no'} | ${g.filter((x) => x > 100).length} | ${g.length ? Math.max(...g) : 0} | ${c.join(', ')} |`);
      if (r.mode === 'h') {   // (h's second clip, through ManagedMediaSource, beside the first)
        const g2 = B.gaps.filter((x) => x[0] === 'h2' && x[1] >= r.compile && x[1] <= (r.compiled || r.end || 1e12) + 300).map(stand);
        console.log(`| h2 (the second clip) | ${(r.second || 0) - r.start} | yes | ${g2.filter((x) => x > 100).length} | ${g2.length ? Math.max(...g2) : 0} | (the same compiles) |`);
      }
    }
    continue;
  }
  console.log(`**${f}**: ${B.done} of ${B.n} variants, the clip on at ${B.on} ms${B.err ? ', ' + B.err : ''}\n`);
  console.log('| variant | chars | compile (ms) | first draw (ms) | longest stand (ms) | ok |\n|---|---|---|---|---|---|');
  for (let i = 0; i < B.rows.length; i++) {
    const [n, ch, t0, c, d, ok, log] = B.rows[i], t1 = t0 + c + d + 300;
    const st = B.gaps.filter(([t]) => t >= t0 && t <= t1).map(([, w, m]) => Math.max(0, w - Math.max(m, 0)));
    console.log(`| ${n} | ${ch} | ${c} | ${d} | ${st.length ? Math.max(...st) : 0} | ${ok ? 'yes' : 'NO ' + log} |`);
  }
}
