// tools/android/summary.mjs DIR [LABEL]: the boot by stage per phone, as Markdown, from a Test Lab run's pulled files.
// DIR holds one folder a phone (the model id), each with the WebView app's wv-cold.txt and wv-return.txt. Each file's
// last "dz" line is assets/observe.js's readout (window.__dz). Prints a table: words, the still, PRE's first bird, the
// world shown, the world moving (ms from navigation), and for each stage the GPU-side share (the thread's waits in
// synchronous GL calls) and the jank (frame gaps over 50 ms), against the stage's length; then the counts before the show.
import fs from 'node:fs';
import path from 'node:path';

const DIR = process.argv[2], LABEL = process.argv[3] || '';
if (!DIR) { console.error('usage: summary.mjs DIR [LABEL]'); process.exit(2); }
const last = (file) => {
  if (!fs.existsSync(file)) return null;
  const lines = fs.readFileSync(file, 'utf8').split('\n').filter((l) => / dz "/.test(l));
  for (let i = lines.length - 1; i >= 0; i--) {
    try { const v = JSON.parse(JSON.parse(lines[i].slice(lines[i].indexOf(' dz ') + 4))); if (v) return v; } catch (e) { /* a partial line */ }
  }
  return null;
};
const ms = (x) => (x ? x.toLocaleString('en-US') : '-');
const share = (a, len) => (len > 0 ? Math.round((100 * a) / len) + '%' : '-');
const out = [`### The boot on real phones${LABEL ? ': ' + LABEL : ''}`, ''];
const phones = fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((d) => fs.statSync(path.join(DIR, d)).isDirectory()) : [];
if (!phones.length) out.push('No phone returned results.');
const ORDER = (v) => (v === 'cold' ? '0' : v === 'return' ? '1' : '2' + v.replace(/^([a-z]+)(\d+)$/, (m, k, n) => n.padStart(3, '0') + k));
const ab = {};
for (const ph of phones) {
  const visits = fs.readdirSync(path.join(DIR, ph)).map((f) => /^wv-(.+)\.txt$/.exec(f)).filter(Boolean).map((m) => m[1]).sort((x, y) => (ORDER(x) < ORDER(y) ? -1 : 1));
  for (const visit of visits.length ? visits : ['cold', 'return']) {
    const d = last(path.join(DIR, ph, `wv-${visit}.txt`));
    if (!d) { out.push(`**${ph}, ${visit} visit:** no readout.`, ''); continue; }
    const t = d.t, end = t.pre || t.shown;
    { const k = /^([ab])\d+$/.exec(visit); if (k) ((ab[ph] = ab[ph] || { a: [], b: [] })[k[1]]).push({ ...t, gpre: d.gmax ? d.gmax.pre : 0, jpre: d.jank.pre }); }
    const len = { boot: end || 0, pre: t.pre && t.shown ? t.shown - t.pre : 0, move: t.shown && t.moving ? t.moving - t.shown : 0 };
    out.push(`**${ph}, ${visit} visit** (${d.gl || 'GPU not read'})`, '',
      '| words | the still | PRE\'s first bird | the world shown | the world moving | moving after the still |',
      '|---|---|---|---|---|---|',
      `| ${ms(t.words)} | ${ms(t.still)} | ${ms(t.pre)} | ${ms(t.shown)} | ${ms(t.moving)} | ${t.moving && t.still ? ms(t.moving - t.still) : '-'} |`, '',
      '| stage | length (ms) | GPU-side waits (blocking calls) | GPU busy (fences pending) | jank |', '|---|---|---|---|---|',
      `| boot (to ${t.pre ? 'PRE' : 'the show'}) | ${ms(Math.round(len.boot))} | ${Math.round(d.gpu.boot)} ms (${share(d.gpu.boot, len.boot)}) | ${Math.round(d.fence.boot)} ms (${share(d.fence.boot, len.boot)}) | ${d.jank.boot} ms (${share(d.jank.boot, len.boot)}) |`,
      `| PRE to the show | ${ms(Math.round(len.pre))} | ${Math.round(d.gpu.pre)} ms (${share(d.gpu.pre, len.pre)}) | ${Math.round(d.fence.pre)} ms (${share(d.fence.pre, len.pre)}) | ${d.jank.pre} ms (${share(d.jank.pre, len.pre)}) |`,
      `| the show to moving | ${ms(Math.round(len.move))} | ${Math.round(d.gpu.move)} ms (${share(d.gpu.move, len.move)}) | ${Math.round(d.fence.move)} ms (${share(d.fence.move, len.move)}) | ${d.jank.move} ms (${share(d.jank.move, len.move)}) |`, '',
      `Before the show: ${d.n.links} programs linked, ${d.n.pipes} pipelines first drawn, ${d.n.rb} synchronous read-backs.`, '');
    const c = d.clip;   // (observe.js's clip pacing, SPEED 2026-12-25)
    if (c && (c.on || c.first)) {
      const big = (g) => g.length ? g.map(([at, ms, mv]) => ms + ' at ' + at + (mv >= 0 ? ' (video +' + mv + ')' : '')).join(', ') : 'none';
      out.push(`${d.fly ? 'At most ' + d.fly + ' programs compiling at once (the lab\'s queue). ' : ''}The clip: on ${ms(c.on)}, first presented frame ${ms(c.first)}${t.words && c.first ? ' (' + (c.first - t.words) + ' ms after the words)' : ''}, the cut ${ms(c.cut)}; ${c.n} frames presented, ${c.drop} skipped. ` +
        `Gaps over 50 ms between presented frames: ${big(c.gaps)}. Frame gaps over 50 ms in the 10 s after the cut: ${big(c.after)}.`, '');
    }
    if (d.p && d.p.length) {
      out.push('<details><summary>Each program, in link order (ms from navigation)</summary>', '',
        '| # | linked | complete | took | first draw | vertex / fragment chars | fragment hash |', '|---|---|---|---|---|---|---|');
      let prev = 0;
      d.p.forEach((e, i) => {
        const took = e.c ? e.c - Math.max(e.l, prev) : 0; if (e.c) prev = Math.max(prev, e.c);
        out.push(`| ${i + 1} | ${ms(e.l)} | ${ms(e.c)} | ${e.c ? ms(took) : '-'} | ${ms(e.d)} | ${e.v} / ${e.f} | ${e.h} |`);
      });
      out.push('', '</details>', '');
    }
  }
}
const med = (l, k) => { const v = l.map((t) => t[k]).filter((x) => x > 0).sort((x, y) => x - y); return v.length ? v[(v.length - 1) >> 1] : 0; };
for (const ph of Object.keys(ab)) {
  const A = ab[ph].a, B = ab[ph].b, row = (n, L) => `| ${n} (${L.length}) | ${['still', 'pre', 'shown', 'moving'].map((k) => ms(med(L, k))).join(' | ')} | ${med(L, 'pre') && med(L, 'still') ? ms(med(L, 'pre') - med(L, 'still')) : '-'} | ${ms(med(L, 'gpre'))} | ${ms(med(L, 'jpre'))} |`;
  out.splice(2, 0, `**${ph}, A/B** (a: live's world.js, b: the head's; medians, ms from navigation, each visit cold)`, '',
    '| arm | the still | PRE\'s first bird | the world shown | the world moving | first bird after the still | longest frame in PRE | jank in PRE |', '|---|---|---|---|---|---|---|---|', row('a', A), row('b', B), '');
}
console.log(out.join('\n'));
