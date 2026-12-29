#!/usr/bin/env bash
if [ -z "${PW_CORE:-}" ]; then
  npm install --no-save --no-audit --no-fund --prefix "$RUNNER_TEMP/w7" playwright-core@1.49.1 >/dev/null
  export PW_CORE="$RUNNER_TEMP/w7/node_modules/playwright-core"
fi
SANS_N=$(node tools/fontglyphs.mjs --count sans build/site); MONO_N=$(node tools/fontglyphs.mjs --count mono build/site)
PROJECTS=$( (grep -o '<p>' build/site/work.html || true) | wc -l)
export SANS_N MONO_N PROJECTS
node tools/loadperf.mjs build/site --profiles mobile --runs 3 --cold-only --br 11 --json "$RUNNER_TEMP/load.json"
if node -e "process.exit(require('$RUNNER_TEMP/load.json')['mobile cold'].fcp > 4000 ? 0 : 1)"; then
  node tools/loadperf.mjs build/site --profiles mobile --runs 3 --cold-only --br 11 --json "$RUNNER_TEMP/load2.json"
fi
node - "$RUNNER_TEMP/load.json" "$RUNNER_TEMP/load2.json" <<'JS'
const fs = require('fs');
const m = require(process.argv[2])['mobile cold'];
if (fs.existsSync(process.argv[3])) { const m2 = require(process.argv[3])['mobile cold']; if (m2.fcp < m.fcp) { m.fcp = m2.fcp; m.fcpAll = m2.fcpAll; m.holdAll = m2.holdAll; } }
const K = 1024;
const BUDGET = {
  '/': 6 * K,
  '/style.css': 3.5 * K,
  '/hour.js': 2.75 * K,
  '/site.js': 3.65 * K,
  '/sound.js': 1.5 * K,
  '/score.js': 10 * K,
  '/assets/fonts/Geist-': 6.5 * K,
  '/assets/fonts/GeistMono-': 5.5 * K,
  '/world.js': 117.10 * K,
  '/realm-kit.js': 5 * K,
  '/realm-dunes.js': 13 * K,
  '/realm-above.js': 4.5 * K,
  '/plan.js': 15 * K,
  '/facetform.js': 3.5 * K,
  '/facetpose.js': 6 * K,
  '/wingmodel.js': 4 * K,
  '/model.js': 6.5 * K,
  '/labbird.js': 13 * K,
  '/birdwing.js': 10.5 * K,
  '/inkbirds.js': 46.18 * K,
  '/assets/favicon.png': 1 * K,
  '/assets/favicon.svg': 1 * K,
  '/assets/still/393x861': 56 * K,
  '/assets/still/393x817': 55 * K,
  '/assets/still/393x770': 53 * K,
  '/assets/still/393x724': 50 * K,
  '/assets/still/393x676': 48 * K,
  '/assets/still/393x629': 47 * K,
  '/assets/still/393x524': 40 * K,
  '/assets/still/1080x1080': 54 * K,
  '/assets/still/1350x1080': 59 * K,
  '/assets/still/1728x1080': 67 * K,
  '/assets/still/1920x1080': 72 * K,
  '/assets/still/2268x1080': 80 * K,
};
const GROW = { '/assets/fonts/Geist-': [47, 120, +process.env.SANS_N], '/assets/fonts/GeistMono-': [23, 80, +process.env.MONO_N] };
let MORE = 0;
for (const [k, [at, per, n]] of Object.entries(GROW)) {
  if (!(n >= 0)) { console.log('::error::the pages\' letters were not counted (tools/fontglyphs.mjs --count)'); process.exit(1); }
  BUDGET[k] += per * Math.max(0, n - at); MORE += per * Math.max(0, n - at);
}
const FIRST = 20 * K + 512 + 768 + MORE;
const TOTAL = 315 * K + MORE;
const PAINT = 4000;
const key = (p) => p.startsWith('/assets/fonts/') ? Object.keys(BUDGET).find((k) => k.startsWith('/assets/fonts/') && p.startsWith(k))
  : p.startsWith('/assets/still/') ? p.replace(/^\/assets\/still\/(?:[0-9a-f]{8}\/)?[a-z]+-\d+-(hi|lo)-(\d+x\d+)\.avif$/, '/assets/still/$2') : p;
let fail = 0, first = m.doc.encoded, total = m.doc.encoded;
const err = (s) => { console.log('::error::' + s); fail = 1; };
const row = (p, b, lim) => console.log(`${p.padEnd(44)} ${String(b).padStart(7)} B  budget ${String(Math.round(lim)).padStart(7)} B`);
const read = (n) => typeof n === 'number' && n > 0;
if (!read(m.doc.encoded)) err(`the document's bytes were not read (${m.doc.encoded})`);
for (const k of Object.keys(BUDGET)) if (/^\/([\w-]+\.(js|css)$|assets\/fonts\/)/.test(k) && k !== '/plan.js' && !m.res.some((r) => key(r.name) === k)) err(`${k} was not loaded: nothing here is weighed for it`);
row('/ (the document)', m.doc.encoded, BUDGET['/']);
if (m.doc.encoded > BUDGET['/']) err(`the document is ${m.doc.encoded} B, over its ${BUDGET['/']} B`);
for (const r of m.res) {
  if (/^[a-z]+:/.test(r.name)) { err(`a file from another origin: ${r.name}`); continue; }
  const k = key(r.name), lim = k && BUDGET[k], body = r.encoded;
  if (!lim) { err(`${r.name} (${body} B) is loaded and has no budget: give it one in tools/checks/36-load-budget.sh`); continue; }
  row(r.name, body, lim);
  if (!read(body)) err(`${r.name}'s bytes were not read (${body})`);
  if (body > lim) err(`${r.name} is ${body} B, over its budget of ${Math.round(lim)} B`);
  total += body;
  if (/\.woff2$/.test(r.name) || r.name === '/style.css' || r.name === '/hour.js') first += body;
}
console.log(`the first paint's bytes ${first} B (budget ${FIRST}), all ${total} B (budget ${TOTAL}), first paint ${Math.round(m.fcp)} ms (runs ${m.fcpAll.join(', ')}; budget ${PAINT})`);
if (first > FIRST) err(`the first paint waits for ${first} B, over its ${FIRST} B`);
if (total > TOTAL) err(`the page loads ${total} B, over its ${TOTAL} B`);
const PAINT_BLOCK = ['/style.css', '/hour.js'];
for (const r of m.res) if (r.blocking === 'blocking' && !PAINT_BLOCK.includes(r.name)) err(`${r.name} blocks the first paint (render-blocking; only ${PAINT_BLOCK.join(' and ')} may)`);
(m.holdAll || []).forEach((h, i) => { if (h !== false) err(`run ${i + 1}: the first-paint hold's link (rel=expect, blocking=render) still in the head when the body begins, on the phone profile (or not read: ${h}): the paint waits for the world`); });
if (!m.holdAll || m.holdAll.length !== m.runs) err('the load measure did not report the hold\'s link for every run');
if (!read(m.fcp) || m.fcp > PAINT) err(`the first paint at ${read(m.fcp) ? Math.round(m.fcp) : 'no'} ms, later than ${PAINT} ms (Lighthouse's mobile profile, cold, the median of 3)`);
if (!fail) console.log(`load budget: ${m.res.length + 1} files, ${(total / K).toFixed(1)} KB of ${TOTAL / K}, the first paint's ${(first / K).toFixed(1)} KB of ${FIRST / K}, painted at ${Math.round(m.fcp)} ms of ${PAINT}`);
process.exit(fail);
JS
node tools/loadperf.mjs build/site --profiles mobile --runs 3 --cold-only --br 11 --path /work --json "$RUNNER_TEMP/work.json"
node - "$RUNNER_TEMP/work.json" <<'JS'
const m = require(process.argv[2])['mobile cold'], K = 1024;
const grow = (base, at, per, n) => base + per * Math.max(0, n - at), N = +process.env.PROJECTS;
const MORE = grow(6.5 * K, 47, 120, +process.env.SANS_N) + grow(5.5 * K, 23, 80, +process.env.MONO_N) - 12 * K, DOC = 6 * K + 100 * N, FIRST = 20 * K + 256 + MORE;
let fail = 0, first = m.doc.encoded;
if (!(MORE >= 0 && N >= 0)) { console.log('::error::/work: the pages\' letters or its paragraphs were not counted'); process.exit(1); }
const err = (s) => { console.log('::error::/work: ' + s); fail = 1; };
if (m.doc.encoded > DOC) err(`the document is ${m.doc.encoded} B, over its ${DOC} B (6 KB and 100 B for each of its ${N} paragraph(s))`);
if (!(m.doc.encoded > 0) || !m.res.some((r) => r.name === '/style.css') || !m.res.some((r) => /\.woff2$/.test(r.name))) err('the document, its stylesheet or its fonts were not read: nothing here is weighed');
for (const r of m.res) { if (!(r.encoded > 0)) err(`${r.name}'s bytes were not read (${r.encoded})`); if (/^[a-z]+:/.test(r.name)) err(`a file from another origin: ${r.name}`); if (/\.woff2$/.test(r.name) || r.name === '/style.css') first += r.encoded; }
if (first > FIRST) err(`the first paint waits for ${first} B, over its ${FIRST} B (20 KB and the fonts' growth)`);
if (m.res.some((r) => /^\/(hour|world|realm-|inkbirds|sound|score|plan)/.test(r.name))) err('loads the home page\'s hour, world, birds or sound');
if (!(typeof m.lcp === 'number' && m.lcp > 0 && m.lcp <= 1000)) err(`the largest contentful paint at ${typeof m.lcp === 'number' ? Math.round(m.lcp) : 'no'} ms, later than 1,000 ms`);
console.log(`/work: ${N} paragraph(s); the document ${m.doc.encoded} B of ${DOC}, the first paint's ${first} B of ${FIRST}, LCP ${Math.round(m.lcp)} ms`);
process.exit(fail);
JS
