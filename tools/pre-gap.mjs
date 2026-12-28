import { launch } from '../.github/ci/harness.mjs';

const URL0 = process.argv[2];
if (!URL0) { console.error('usage: pre-gap.mjs URL'); process.exit(2); }
const PHONE = 'ANGLE (Qualcomm, Adreno (TM) 740, OpenGL ES 3.2)';
const DUSK = (() => { const d = ((20 - new Date().getUTCHours()) % 24 + 24) % 24, o = d > 14 ? d - 24 : d; return o === 0 ? 'UTC' : 'Etc/GMT' + (o > 0 ? '-' : '+') + Math.abs(o); })();
const INIT = (renderer) => `(() => { const S = 12345 >>> 0; crypto.getRandomValues = function (a) { const u = new Uint32Array(a.buffer, a.byteOffset, a.byteLength >> 2); for (let i = 0; i < u.length; i++) u[i] = (S + i * 0x9e3779b9) >>> 0; return a; };
  const G = WebGL2RenderingContext.prototype, gp = G.getParameter, gpp = G.getProgramParameter, gsp = G.getShaderParameter;
  ${renderer ? `G.getParameter = function (p) { if (p === 0x9246) return ${JSON.stringify(renderer)}; if (p === 0x9245) return 'Google Inc.'; return gp.call(this, p); };
  G.getProgramParameter = function (pr, p) { return p === 0x91B1 ? true : gpp.call(this, pr, p); };
  G.getShaderParameter = function (sh, p) { return p === 0x91B1 ? true : gsp.call(this, sh, p); };
  const PAR = { COMPLETION_STATUS_KHR: 0x91B1, maxShaderCompilerThreadsKHR() {} }, ge = G.getExtension, gse = G.getSupportedExtensions;
  G.getExtension = function (n) { return n === 'KHR_parallel_shader_compile' ? PAR : ge.call(this, n); };
  G.getSupportedExtensions = function () { const l = gse.call(this); return l && l.concat(['KHR_parallel_shader_compile']); };` : ''}
  const T = window.__pg = { pre: 0, on: 0, w4: 0, q: -1, link0: 0, ctx: 0, gaps: [], fetched: 0 }; let last = 0, GL = null, QF = null, QT = 0;
  const wf = window.fetch; window.fetch = function (u) { if (/\.side\.json/.test(String(u))) T.fetched++; return wf.apply(this, arguments); };
  const gc = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k) { const c = gc.apply(this, arguments); if (k === 'webgl2' && c && this.classList.contains('sky')) { GL = c; if (!T.ctx) T.ctx = performance.now(); } return c; };   // (the world's own context)
  const lp = G.linkProgram; G.linkProgram = function () { if (!T.link0) T.link0 = performance.now(); return lp.apply(this, arguments); };   // (the world's first program link: stage C's start, ms from navigation)
  const vp = G.viewport; G.viewport = function (x, y, w, h) { if (w === 4 && h === 4 && !x && !y && !T.on) T.w4 = performance.now(); return vp.apply(this, arguments); };   // (the warm table's draws, its only 4x4 viewport (425 warmDraw): the last before the show, a point both boots share)
  const f = (t) => { if (last) T.gaps.push([last, t - last]); last = t; if (QF && GL.getSyncParameter(QF, GL.SYNC_STATUS) === GL.SIGNALED) { T.q = performance.now() - QT; GL.deleteSync(QF); QF = null; } requestAnimationFrame(f); }; requestAnimationFrame(f);
  new MutationObserver(() => { const c = document.querySelector('canvas.sky'); if (!c) return; const n = performance.now(); if (!T.pre && c.classList.contains('pre')) { T.pre = n; if (GL) { QF = GL.fenceSync(GL.SYNC_GPU_COMMANDS_COMPLETE, 0); GL.flush(); QT = n; } } if (!T.on && c.classList.contains('on')) T.on = n; }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true }); })();`;

const b = await launch();
async function load(renderer, refuseSide, secs) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: DUSK });
  await ctx.addInitScript(INIT(renderer));
  const asked = [];
  await ctx.route(/\.side\.json$/, (r) => { asked.push(r.request().url()); return refuseSide ? r.fulfill({ status: 404, body: '' }) : r.continue(); });
  const p = await ctx.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL0, { waitUntil: 'commit' });
  const t0 = Date.now();
  while (Date.now() - t0 < secs * 1000) { const on = await p.evaluate(() => window.__pg && window.__pg.on).catch(() => 0); if (on) break; await p.waitForTimeout(250); }
  await p.waitForTimeout(400);
  const r = await p.evaluate(() => window.__pg);
  await ctx.close();
  return Object.assign(r, { asked, errs });
}
const SLACK = 250;
const PRE_MAX = 5840, SHOW_MAX = 22260, LINK_MAX = 657;
const QMAX = 1000;
const WIN = 1500;
const longest = (r, from, to) => r.gaps.filter((g) => g[0] + g[1] > from && g[0] < Math.min(to, r.on || 1e9)).reduce((m, g) => Math.max(m, g[1]), 0);
const top = (r) => r.gaps.slice().sort((x, y) => y[1] - x[1]).slice(0, 4).map((g) => Math.round(g[1]) + '@' + Math.round(g[0])).join(' ');
let fail = 0, sum = '', head = '';
try {
  const a = await load(PHONE, false, 40), z = await load(PHONE, true, 40), z2 = await load(PHONE, true, 40), c = await load(null, false, 6);
  if (!a.pre) { console.log('pre-gap: FAIL no PRE with the sidecar (show at ' + Math.round(a.on) + ' ms)'); fail = 1; }
  if (!a.on || !z.on) { console.log('pre-gap: FAIL no show (with PRE ' + Math.round(a.on) + ', without ' + Math.round(z.on) + ')'); fail = 1; }
  if (!a.w4 || !z.w4) { console.log('pre-gap: FAIL the warm table\'s draws not seen (with PRE ' + Math.round(a.w4) + ', without ' + Math.round(z.w4) + '): the boots cannot be aligned'); fail = 1; }
  if (a.pre && a.on && z.on && a.w4 && z.w4) {
    const d = a.pre - a.w4, at = (r) => (r.w4 ? r.w4 + d : a.pre), to = a.pre + WIN, gA = longest(a, a.pre, to), gZ = Math.max(longest(z, at(z), at(z) + WIN), z2.on ? longest(z2, at(z2), at(z2) + WIN) : 0);
    console.log(`pre-gap: phone, real clock: PRE from ${Math.round(a.pre)} ms, ${Math.round(d)} ms after its warm table's last draw (without PRE, the same point at ${Math.round(at(z))} and ${Math.round(at(z2))} ms); the longest gap between frames over the ${WIN} ms from then ${Math.round(gA)} ms with PRE, ${Math.round(gZ)} ms without (bar: ${Math.round(gZ + SLACK)}); ` +
      `the show at ${Math.round(a.on)} ms with PRE, ${Math.round(z.on)} ms without (reported, not barred); longest gaps (ms@at): with PRE ${top(a)}; without ${top(z)}`);
    head = `ctx ${Math.round(a.ctx)}/${Math.round(z.ctx)}/${Math.round(z2.ctx)}, link ${Math.round(a.link0)}/${Math.round(z.link0)}/${Math.round(z2.link0)}, PRE ${Math.round(a.pre)} (+${Math.round(d)}), show ${Math.round(a.on)} ms; `;
    sum = `PRE from ${Math.round(a.pre)} ms, gap ${Math.round(gA)} ms with PRE, ${Math.round(gZ)} without (bar ${Math.round(gZ + SLACK)}), show ${Math.round(a.on)} / ${Math.round(z.on)} ms`;
    console.log(`pre-gap: the first motion: PRE's first bird at ${Math.round(a.pre)} ms (bar ${PRE_MAX}), ${Math.round(d)} ms after the warm table's last draw; the show with PRE at ${Math.round(a.on)} ms (bar ${SHOW_MAX}); the world's first program link at ${Math.round(a.link0)} ms (bar ${LINK_MAX})`);
    sum += `, first bird ${Math.round(a.pre)} ms (${Math.round(d)} after the warm table), first link ${Math.round(a.link0)} ms (without PRE ${Math.round(z.link0)}, ${Math.round(z2.link0)})`;
    if (!(a.pre <= PRE_MAX)) { console.log(`pre-gap: FAIL PRE's first bird at ${Math.round(a.pre)} ms after navigation (want ${PRE_MAX} or sooner)`); fail = 1; }
    if (!(a.on <= SHOW_MAX)) { console.log(`pre-gap: FAIL the show with PRE at ${Math.round(a.on)} ms (want ${SHOW_MAX} or sooner)`); fail = 1; }
    if (!(a.link0 > 0 && a.link0 <= LINK_MAX)) { console.log(`pre-gap: FAIL the world's first program link at ${a.link0 ? Math.round(a.link0) + ' ms' : 'never'} (want ${LINK_MAX} or sooner: the boot delayed before its work)`); fail = 1; }
    console.log(`pre-gap: the GPU's queue drained ${Math.round(a.q)} ms after PRE's first bird (bar ${QMAX})`);
    sum += `, queue ${Math.round(a.q)} ms (bar ${QMAX})`;
    if (!(a.q >= 0 && a.q <= QMAX)) { console.log(`pre-gap: FAIL PRE began over queued GPU work: the queue drained ${a.q >= 0 ? Math.round(a.q) + ' ms' : 'never (in the run)'} after its first bird (want ${QMAX} ms or less)`); fail = 1; }
    if (gA > gZ + SLACK) { console.log(`pre-gap: FAIL PRE holds the birds: a ${Math.round(gA)} ms gap, the boot's own longest ${Math.round(gZ)} ms`); fail = 1; }
  }
  console.log(`pre-gap: a CPU renderer's name: PRE ${c.pre ? 'started' : 'never started'}, the world's fetch of the sidecar ${c.fetched ? 'called' : 'never called'}, ${c.asked.length} request(s) for it`);
  if (c.pre || c.fetched || c.asked.length > 1) { console.log('pre-gap: FAIL on a CPU renderer the world keeps the still sky: no PRE, no fetch of the sidecar by the world, at most the preload\'s one request'); fail = 1; }
  for (const [k, r] of [['with PRE', a], ['without', z]]) if (r.asked.length > (k === 'without' ? 2 : 1)) { console.log(`pre-gap: FAIL ${r.asked.length} requests for the sidecar (${k}): once a visit`); fail = 1; }
  for (const [k, r] of [['with PRE', a], ['without', z], ['CPU', c]]) if (r.errs.length) { console.log(`pre-gap: FAIL page errors (${k}): ${r.errs.slice(0, 2).join(' | ')}`); fail = 1; }
} finally { await b.close(); }
if (!fail) console.log('pre-gap: ok: ' + head + sum + '; no PRE and no fetch by the world on a CPU renderer; the sidecar asked for once');
process.exit(fail);
