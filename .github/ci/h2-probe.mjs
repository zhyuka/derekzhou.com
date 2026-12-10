// h2-probe.mjs (one-off, never merged; the hub, 2026-12-10, for SPEED's lane): cold loads of the live site over
// Cloudflare's own HTTP/2, on a link the workflow shapes (tc netem), in headless Chromium on SwiftShader (the harness's
// launch(), its generic GPU name stubbed as the gates stub it). Each load a fresh browser: no cache, no alt-svc learned.
// Not the gates' openPage: its paused clock would stop the world, and its stylesheet route fetches outside the page's
// connection; here the clock is real and no request is touched. Read GETs of our own site only.
// Records, from the page's own Resource Timing, each script's and the sidecar's response end and protocol, and the
// moments the canvas takes class "pre" (PRE's first bird) and canvas.sky takes "on" (the show).
// (run 48512132876: from a hosted runner derekzhou.com answers a headless browser with Cloudflare's challenge page, so
// the workflow reads the same deployment at its pages.dev name, served by the same edge; a run that meets a challenge
// is marked so and left out of the medians.) --quic off: Chromium without QUIC (HTTP/2 alone); by default Chromium
// moves to HTTP/3 within the load once the first response's alt-svc is read, as a visitor's does.
// --doc kept|nohigh (SPEED's #639 on a build with stills, 2026-12-10: branch previews are built without stills, so neither
// the still nor PRE's first bird exists there): the document is fetched through the page's route (route.fetch(), over
// the same shaped link, its own connection) and served to the page as it came ("kept") or with #639's one change, the
// world's and the three realms' fetchpriority="high" removed ("nohigh"); every other request goes to the edge
// untouched. Both arms pay the same route, so only the four attributes differ between them.
//   node .github/ci/h2-probe.mjs --label TEXT [--n 5] [--url URL] [--quic off] [--doc kept|nohigh] --out FILE.json
import fs from 'node:fs';
import { launch, PERSONAS, SWIFTSHADER, loadPlaywright } from './harness.mjs';

const A = {}; for (let i = 2; i < process.argv.length; i += 2) A[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
const SITE = A.url || 'https://derekzhou.com/', N = +(A.n || 5), LABEL = A.label || 'unshaped';
const INIT = `(() => {
  const RENDERER = ${JSON.stringify(PERSONAS.generic.renderer)};
  const G = WebGL2RenderingContext.prototype, gp = G.getParameter, gpp = G.getProgramParameter, gsp = G.getShaderParameter, gsy = G.getSyncParameter;
  G.getParameter = function (p) { if (p === 0x9246) return RENDERER; if (p === 0x9245) return 'Google Inc.'; return gp.call(this, p); };
  // (SPEED, 2026-12-10: the fences real, as a visitor's GPU gives them: stubbed signalled, PRE's first frame went
  // bimodal, 2.75 s when the birds' scripts beat world.js and 5.85 s when not; #636's fence waits for the warm table)
  G.getProgramParameter = function (pr, p) { return p === 0x91B1 ? true : gpp.call(this, pr, p); };
  G.getShaderParameter = function (sh, p) { return p === 0x91B1 ? true : gsp.call(this, sh, p); };
  const PAR = { COMPLETION_STATUS_KHR: 0x91B1, maxShaderCompilerThreadsKHR() {} }, ge = G.getExtension, gse = G.getSupportedExtensions;
  G.getExtension = function (n) { return n === 'KHR_parallel_shader_compile' ? PAR : ge.call(this, n); };
  G.getSupportedExtensions = function () { const l = gse.call(this); return l && l.concat(['KHR_parallel_shader_compile']); };
  const P = window.__probe = { pre: null, show: null, errors: [] };
  window.addEventListener('error', (e) => P.errors.push(String(e.message)));
  new MutationObserver(() => {
    const c = document.querySelector('canvas.sky'); if (!c) return;
    if (P.pre === null && c.classList.contains('pre')) P.pre = performance.now();
    if (P.show === null && c.classList.contains('on')) P.show = performance.now();
  }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true });
})();`;

const KEYS = [['document', null], ['style', /\/style\.[0-9a-f]+\.css$|\/style\.css$/], ['hour', /\/hour(\.[0-9a-f]+)?\.js$/],
  ['still', /\/assets\/still\/.*\.avif$/], ['sidecar', /\/assets\/still\/.*\.side\.json$/], ['world', /\/world(\.[0-9a-f]+)?\.js$/],
  ['inkbirds', /\/inkbirds(\.[0-9a-f]+)?\.js$/], ['flood', /\/flood(\.[0-9a-f]+)?\.js$/], ['facetform', /\/facetform(\.[0-9a-f]+)?\.js$/],
  ['facetpose', /\/facetpose(\.[0-9a-f]+)?\.js$/], ['wingmodel', /\/wingmodel(\.[0-9a-f]+)?\.js$/], ['model', /\/model(\.[0-9a-f]+)?\.js$/],
  ['labbird', /\/labbird(\.[0-9a-f]+)?\.js$/], ['birdwing', /\/birdwing(\.[0-9a-f]+)?\.js$/], ['plan', /\/plan(\.[0-9a-f]+)?\.js$/]];
const runs = [];
for (let i = 0; i < N; i++) {
  const b = A.quic === 'off' ? await loadPlaywright().chromium.launch({ args: SWIFTSHADER.concat(['--disable-quic']), headless: true }) : await launch();
  try {
    const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, timezoneId: 'UTC', locale: 'en-US' });
    const page = await ctx.newPage();
    await page.addInitScript(INIT);
    let edits = null;
    if (A.doc) await page.route(SITE, async (route) => {
      const res = await route.fetch(); let body = await res.text();
      const re = /(<script data-cfasync="false" src="\/(?:world|realm-kit|realm-dunes|realm-above)\.[0-9a-f]+\.js") fetchpriority="high"/g;
      edits = (body.match(re) || []).length;
      if (A.doc === 'nohigh' && edits === 4) body = body.replace(re, '$1');   // (not four: served as it came, and the row says so)
      await route.fulfill({ response: res, body });
    });
    const t0 = Date.now();
    await page.goto(SITE, { waitUntil: 'load', timeout: 180000 });
    await page.waitForFunction(() => window.__probe && window.__probe.show !== null, null, { timeout: 120000, polling: 100 }).catch(() => {});
    await page.waitForTimeout(1500);   // (late resources: the birds' scripts after the show)
    const r = await page.evaluate(() => ({
      nav: (() => { const n = performance.getEntriesByType('navigation')[0]; return n ? { responseEnd: n.responseEnd, dcl: n.domContentLoadedEventEnd, load: n.loadEventEnd, proto: n.nextHopProtocol } : null; })(),
      res: performance.getEntriesByType('resource').map((e) => ({ name: e.name, start: e.startTime, end: e.responseEnd, proto: e.nextHopProtocol, bytes: e.transferSize })),
      probe: window.__probe,
      fcp: (() => { const e = performance.getEntriesByType('paint').find((x) => x.name === 'first-contentful-paint'); return e ? e.startTime : null; })(),
    }));
    const challenged = r.res.some((x) => /\/cdn-cgi\/challenge-platform\//.test(x.name));
    const row = { i, challenged, doc: A.doc || null, edits, wall: Date.now() - t0, fcp: r.fcp, pre: r.probe.pre, show: r.probe.show, errors: r.probe.errors, proto: r.nav && r.nav.proto, document: r.nav && r.nav.responseEnd, dcl: r.nav && r.nav.dcl, load: r.nav && r.nav.load, res: r.res };
    for (const [k, re] of KEYS) if (re) { const e = r.res.filter((x) => re.test(new URL(x.name).pathname)); row[k] = e.length ? Math.max(...e.map((x) => x.end)) : null; if (e.length) row[k + 'Proto'] = e[0].proto; }
    runs.push(row);
    console.log(`${LABEL} #${i}${challenged ? ' (CHALLENGED: left out)' : ''}${A.doc ? ` [doc ${A.doc}, ${edits} of 4 high]` : ''}: document ${row.document && row.document.toFixed(0)} ms (${row.proto}), world ${fmt(row.world)}, inkbirds ${fmt(row.inkbirds)}, sidecar ${fmt(row.sidecar)}, still ${fmt(row.still)}, FCP ${fmt(row.fcp)}, PRE ${fmt(row.pre)}, show ${fmt(row.show)}`);
  } finally { await b.close(); }
}
function fmt(v) { return v === null || v === undefined ? '-' : Math.round(v) + ' ms'; }
const med = (k) => { const v = runs.filter((r) => !r.challenged).map((r) => r[k]).filter((x) => typeof x === 'number').sort((a, b) => a - b); return v.length ? v[v.length >> 1] : null; };
const cols = ['document', 'fcp', 'style', 'hour', 'still', 'sidecar', 'world', 'plan', 'inkbirds', 'flood', 'facetform', 'facetpose', 'wingmodel', 'model', 'labbird', 'birdwing', 'pre', 'show', 'load'];
const summary = { label: LABEL, url: SITE, n: N, challenged: runs.filter((r) => r.challenged).length, median: Object.fromEntries(cols.map((k) => [k, med(k)])), protocols: [...new Set(runs.flatMap((r) => r.res.map((x) => x.proto)))], runs };
const out = A.out || 'h2-probe.json', all = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : [];
all.push(summary); fs.writeFileSync(out, JSON.stringify(all, null, 1));
const line = `| ${LABEL}${summary.challenged ? ' (' + summary.challenged + ' challenged)' : ''} | ` + cols.map((k) => (summary.median[k] === null ? '-' : Math.round(summary.median[k]))).join(' | ') + ' |';
console.log('medians (ms from navigation start): ' + cols.join(', ') + '\n' + line + '\nprotocols: ' + summary.protocols.join(', '));
if (process.env.GITHUB_STEP_SUMMARY) {
  if (!fs.readFileSync(process.env.GITHUB_STEP_SUMMARY, 'utf8').includes('| profile |')) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `| profile | ${cols.join(' | ')} |\n|${' --- |'.repeat(cols.length + 1)}\n`);
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, line + '\n');
}
