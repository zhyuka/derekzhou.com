'use strict';
// frames.js (tools/perf, the FLIGHT lane, 2026-12-28): one visit of a build after the world's cut-in, every frame counted
// in seconds without a GPU's say. The page is stepped as tools/gpu/gstep.js steps it (the hour's clock faked, the visit's
// one entropy read answered by --seed, requestAnimationFrame driven at a fixed interval, performance.now frozen within a
// frame, fences and parallel compiles reported done, the GPU's name faked so a software renderer is not declined), so the
// frames are the same visit on any machine; each frame after the show records:
//   cpu   real ms of the frame's callbacks (the main thread, CDP's --throttle applied from the show), less sync
//   sync  ms inside synchronous GL calls (getBufferSubData, readPixels, getError ...): the GPU's say, kept apart
//   gl    draws, program changes, binds, uniform calls, state calls, buffer and texture bytes uploaded, objects made/freed
//   heap  the JS heap's change over the frame (--enable-precise-memory-info): garbage made, and the GCs (it shrinks)
//   st    the world's own prof() stages (only on a readable build: tools/perf/readable.sh), ms each
// --cheap: from the show on, every draw, clear and blit into more than 200,000 px is not issued (the scene, the half-size
// passes, the canvas: no CPU reads any of them after the show), while the small passes the CPU reads back (the ground's
// grid, the probes) run: the visit's CPU path is unchanged (proved by --digest: every byte uploaded and every uniform
// set, hashed a frame, the same as a full run's, 2026-12-28: 300 of 300 frames, desktop sunset and phone day) and
// SwiftShader's pixels stop setting the pace (3 minutes of frames in about 4 minutes instead of 3 hours).
// --cpuprof US: a sampling CPU profile (OUT.cpuprofile) aligned to the frames (two anchors); --heapprof: allocation sites;
// --lean: none of the counting wrappers (the rows' counts left out), so a heap profile holds the page's garbage alone.
// --drag K0:N:DX:DY[,..]: a press at frame K0, N moves (DX, DY of the window), the lift; each event's timeStamp on the
// page's clock, --drag-age MS before its frame (the browser's own is the real clock's); --drag-exact: the moves' places
// unrounded. --probe: each row takes the world's state after its frame (w: a readable build's window.__W: the drag,
// the drawn yaw, the resampler's latency), for the drag's latency.
//   node tools/perf/frames.js --site DIR|--url URL --vp 1440x900@1 [--mobile] [--iphone] --hour ISO --seed N
//        --frames N [--throttle 4] [--cheap] [--yield mc] [--drag K0:N:DX:DY[,..] [--drag-age MS] [--drag-exact]]
//        [--probe] [--hash E] [--digest]
//        [--cpuprof 500] [--heapprof] [--lean] [--out FILE]
// tools/perf/report.js and tools/perf/causes.js read what it writes. The browser: playwright-core (PW_CORE names its
// folder, else node's resolution of playwright; CHROME_PATH a Chrome).
const fs = require('fs');
const PW = process.env.PW_CORE ? require(process.env.PW_CORE) : require('playwright'), chromium = PW.chromium;
const path = require('path'), net = require('net'), { spawn } = require('child_process');
const A = {}; for (let i = 2; i < process.argv.length; i++) { const k = process.argv[i].replace(/^--/, ''), v = process.argv[i + 1]; if (v === undefined || v.startsWith('--')) A[k] = true; else { A[k] = v; i++; } }
const [W, H, DPR] = A.vp.split(/[x@]/).map(Number);
const EPOCH = Date.parse(A.hour), SEED = Number(A.seed) >>> 0, NF = +(A.frames || 600), DT = +(A.dt || 68267 / 4096), HASH = +(A.hash || 0);
const THR = +(A.throttle || 1), MOBILE = !!A.mobile, IPHONE = !!A.iphone;
const DRAGEV = {};
if (A.drag && A.drag !== true) for (const s of String(A.drag).split(',')) {
  const d = s.split(':').map(Number), x0 = Math.round(0.5 * W), y0 = Math.round(0.55 * H), k0 = d[0], n = d[1];
  (DRAGEV[k0] = DRAGEV[k0] || []).push(['pointerdown', x0, y0]);
  const rd = A['drag-exact'] ? (v) => v : Math.round;   // (--drag-exact: the moves' places unrounded, a steady drag's own)
  for (let i = 1; i <= n; i++) (DRAGEV[k0 + i] = DRAGEV[k0 + i] || []).push(['pointermove', rd(x0 + d[2] * W * i / n), rd(y0 + d[3] * H * i / n)]);
  (DRAGEV[k0 + n + 1] = DRAGEV[k0 + n + 1] || []).push(['pointerup', rd(x0 + d[2] * W), rd(y0 + d[3] * H)]);
}
const INIT = `(() => {
  const EPOCH = ${EPOCH}, SEED = ${SEED}, DRAGEV = ${JSON.stringify(DRAGEV)}, PTYPE = ${JSON.stringify(MOBILE ? 'touch' : 'mouse')}, DRAGAGE = ${+(A['drag-age'] || 0)}, PROBE = ${A.probe ? 'true' : 'false'};
  const RNOW = performance.now.bind(performance), MEM = () => performance.memory ? performance.memory.usedJSHeapSize : 0;
  let NOW = 0, FR = 0, CALLS = 0; const Q = []; let QID = 0;
  crypto.getRandomValues = function (a) { const s = SEED; CALLS++; for (let i = 0; i < a.length; i++) a[i] = (s + i * 0x9e3779b9) >>> 0; return a; };
  const RD = Date;
  function FD(...a) { if (!new.target) return new RD(EPOCH + NOW).toString(); return a.length ? new RD(...a) : new RD(EPOCH + NOW); }
  FD.prototype = RD.prototype; FD.now = () => EPOCH + NOW; FD.parse = RD.parse; FD.UTC = RD.UTC; window.Date = FD;
  const pnow = () => NOW; Performance.prototype.now = pnow; try { performance.now = pnow; } catch (e) {}
  const realRAF = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => { Q.push([++QID, cb]); return QID; };
  window.cancelAnimationFrame = (id) => { for (let i = 0; i < Q.length; i++) if (Q[i][0] === id) { Q.splice(i, 1); return; } };
  const G = WebGL2RenderingContext.prototype, gp = G.getParameter, gpp = G.getProgramParameter, gsp = G.getShaderParameter;
  G.getParameter = function (p) { if (p === 0x9246 || p === 0x1F01) return 'Harness GPU'; return gp.call(this, p); };
  G.clientWaitSync = function () { return 0x911A; };
  const gsy = G.getSyncParameter; G.getSyncParameter = function (s, p) { return p === 0x9114 ? 0x9119 : gsy.call(this, s, p); };
  G.getProgramParameter = function (pr, p) { return p === 0x91B1 ? true : gpp.call(this, pr, p); };
  G.getShaderParameter = function (sh, p) { return p === 0x91B1 ? true : gsp.call(this, sh, p); };
  const gc = HTMLCanvasElement.prototype.getContext; let CTX = null;
  HTMLCanvasElement.prototype.getContext = function (t, o) { if (t === 'webgl2') o = Object.assign({}, o || {}, { preserveDrawingBuffer: true }); const r = gc.call(this, t, o); if (t === 'webgl2' && r && this.classList && this.classList.contains('sky')) CTX = r; return r; };
  // the counters, a frame
  const C = { sync: 0, syncN: 0, draws: 0, prog: 0, fb: 0, tex: 0, vao: 0, uni: 0, bufB: 0, bufN: 0, texB: 0, texN: 0, rp: 0, gbsd: 0, mk: 0, del: 0, link: 0, comp: 0, blit: 0, clear: 0, state: 0 };
  const C0 = Object.assign({}, C);
  let CURP = null;
  const SYNC = ['readPixels', 'getBufferSubData', 'getError', 'finish', 'checkFramebufferStatus', 'getUniformLocation', 'getActiveUniform', 'getAttribLocation', 'getProgramInfoLog', 'getShaderInfoLog', 'getUniformBlockIndex', 'getFramebufferAttachmentParameter', 'isContextLost'];
  for (const n of SYNC) { const f = G[n]; if (!f) continue; G[n] = function () { const a = RNOW(); const r = f.apply(this, arguments); C.sync += RNOW() - a; C.syncN++; if (n === 'readPixels') C.rp++; if (n === 'getBufferSubData') C.gbsd++; return r; }; }
  for (const n of ['getParameter', 'getProgramParameter', 'getShaderParameter', 'getSyncParameter']) { const f = G[n]; G[n] = function () { const a = RNOW(); const r = f.apply(this, arguments); C.sync += RNOW() - a; C.syncN++; return r; }; }
  // (--cheap) after the show, draws, clears and blits into anything over LIM px are scissored to nothing: the GPU's fragment
  // work goes, the small read-back passes (the ground's grid, the probes) stay, so the CPU path is the same visit
  let CHEAP = false, VPA = 0, PSC = false, PSB = [0, 0, 0, 0]; const LIM = 200000;
  const gen = G.enable, gdis = G.disable, gsc = G.scissor, gvp = G.viewport;
  G.viewport = function (x, y, w, h) { VPA = w * h; return gvp.apply(this, arguments); };
  G.enable = function (c) { if (c === 0x0C11) PSC = true; return gen.call(this, c); };
  G.disable = function (c) { if (c === 0x0C11) PSC = false; return gdis.call(this, c); };
  G.scissor = function (x, y, w, h) { PSB = [x, y, w, h]; return gsc.call(this, x, y, w, h); };
  const cheapWrap = (n, big) => { const f = G[n]; G[n] = function () { if (CHEAP && big(arguments)) return; return f.apply(this, arguments); }; };
  ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'clear', 'clearBufferfv', 'clearBufferiv', 'clearBufferuiv', 'clearBufferfi'].forEach((n) => cheapWrap(n, () => VPA > LIM));
  cheapWrap('blitFramebuffer', (a) => Math.abs((a[6] - a[4]) * (a[7] - a[5])) > LIM);
  // (--digest) every byte the page uploads and every uniform value it sets, hashed a frame (each frame's own: one frame that
  // differs leaves the rest comparable): two runs whose digests match ran the same CPU path. The plan's worker answers in
  // real time, so a visit's boot (and the frames its answer lands in) can differ between two runs on a busy machine:
  // compare the frames after the plan's rest is in (both runs' rows the same from there)
  let DIG = 0x811c9dc5 | 0, DIGON = false;
  const digB = (v) => { if (!DIGON || !v) return; let u8; if (ArrayBuffer.isView(v)) u8 = new Uint8Array(v.buffer, v.byteOffset, v.byteLength); else return; let h = DIG; for (let i = 0; i < u8.length; i++) h = Math.imul(h ^ u8[i], 16777619); DIG = h; };
  const digN = (a) => { if (!DIGON) return; let h = DIG; for (let i = 0; i < a.length; i++) { const x = a[i]; if (typeof x === 'number') { h = Math.imul(h ^ (Math.fround(x) * 1e4 | 0), 16777619); } else if (x && ArrayBuffer.isView(x)) { DIG = h; digB(x); h = DIG; } } DIG = h; };
  const LEAN = ${A.lean ? 'true' : 'false'};   // (--lean: no counting or digest wrappers: the heap's own garbage, measured clean)
  if (!LEAN && ${A.digest ? 'true' : 'false'}) {
    for (const n of Object.getOwnPropertyNames(G)) if (/^uniform(Matrix)?[1-4]/.test(n)) { const f = G[n]; G[n] = function () { digN(Array.prototype.slice.call(arguments, 1)); return f.apply(this, arguments); }; }
    ['bufferData', 'bufferSubData', 'texSubImage2D', 'texSubImage3D', 'texImage2D', 'texImage3D'].forEach((n) => { const f = G[n]; G[n] = function () { for (const x of arguments) if (x && ArrayBuffer.isView(x)) digB(x); return f.apply(this, arguments); }; });
  }
  const wrapCount = (n, k, fn) => { if (LEAN) return; const f = G[n]; if (!f) return; G[n] = function () { C[k]++; if (fn) fn.apply(this, arguments); return f.apply(this, arguments); }; };
  ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements'].forEach((n) => wrapCount(n, 'draws'));
  if (!LEAN) { const f = G.useProgram; G.useProgram = function (p) { if (p !== CURP) { C.prog++; CURP = p; } return f.call(this, p); }; }
  wrapCount('bindFramebuffer', 'fb'); wrapCount('bindTexture', 'tex'); wrapCount('bindVertexArray', 'vao'); wrapCount('blitFramebuffer', 'blit'); wrapCount('clear', 'clear');
  ['enable', 'disable', 'blendFunc', 'blendFuncSeparate', 'depthMask', 'depthFunc', 'colorMask', 'viewport', 'cullFace', 'drawBuffers', 'activeTexture', 'pixelStorei', 'bindBuffer', 'bindBufferBase', 'bindBufferRange', 'vertexAttribPointer', 'enableVertexAttribArray', 'vertexAttribDivisor', 'texParameteri'].forEach((n) => wrapCount(n, 'state'));
  for (const n of Object.getOwnPropertyNames(G)) if (/^uniform(Matrix)?[1-4]/.test(n) || n === 'uniformBlockBinding') wrapCount(n, 'uni');
  ['createBuffer', 'createTexture', 'createFramebuffer', 'createVertexArray', 'createRenderbuffer', 'createProgram', 'createShader', 'fenceSync'].forEach((n) => wrapCount(n, 'mk'));
  ['deleteBuffer', 'deleteTexture', 'deleteFramebuffer', 'deleteVertexArray', 'deleteRenderbuffer', 'deleteProgram', 'deleteShader', 'deleteSync'].forEach((n) => wrapCount(n, 'del'));
  wrapCount('linkProgram', 'link'); wrapCount('compileShader', 'comp');
  const bytesOf = (v, off, len, el) => { if (v == null) return 0; if (typeof v === 'number') return el ? 0 : v; if (ArrayBuffer.isView(v)) { const bpe = v.BYTES_PER_ELEMENT || 1; if (len) return len * bpe; return v.byteLength - (off || 0) * bpe; } if (v.byteLength !== undefined) return v.byteLength; return 0; };
  if (!LEAN) { const f = G.bufferData; G.bufferData = function (t, d, u, o, l) { C.bufN++; C.bufB += bytesOf(d, o, l); return f.apply(this, arguments); }; }
  if (!LEAN) { const f = G.bufferSubData; G.bufferSubData = function (t, d, s, o, l) { C.bufN++; C.bufB += bytesOf(s, o, l); return f.apply(this, arguments); }; }
  const BPP = { 0x1401: 1, 0x140B: 2, 0x1406: 4, 0x8D61: 2, 0x1405: 4, 0x1403: 2, 0x8C3B: 4, 0x8368: 4 }, CH = { 0x1908: 4, 0x1907: 3, 0x8227: 2, 0x1903: 1, 0x8D99: 4, 0x8228: 2, 0x8D94: 1, 0x1909: 1, 0x190A: 2 };
  const texB = (w, h, d, fmt, type, src) => { if (src && (ArrayBuffer.isView(src) || typeof src === 'number')) return w * h * d * (CH[fmt] || 4) * (BPP[type] || 1); if (src && src.width) return w * h * 4; return 0; };   // (the region's bytes: a view with an offset is read from there, not whole)
  if (!LEAN) { const f = G.texSubImage2D; G.texSubImage2D = function () { const a = arguments; C.texN++; if (a.length >= 9) C.texB += texB(a[4], a[5], 1, a[6], a[7], a[8]); else C.texB += texB(a[4] && a[4].width || 0, a[4] && a[4].height || 0, 1, 0, 0, a[6] || a[5]); return f.apply(this, a); }; }
  if (!LEAN) { const f = G.texSubImage3D; G.texSubImage3D = function () { const a = arguments; C.texN++; C.texB += texB(a[5], a[6], a[7], a[8], a[9], a[10]); return f.apply(this, a); }; }
  if (!LEAN) { const f = G.texImage2D; G.texImage2D = function () { const a = arguments; C.texN++; if (a.length >= 9) C.texB += texB(a[3], a[4], 1, a[6], a[7], a[8]); return f.apply(this, a); }; }
  if (!LEAN) { const f = G.texImage3D; G.texImage3D = function () { const a = arguments; C.texN++; C.texB += texB(a[3], a[4], a[5], a[7], a[8], a[9]); return f.apply(this, a); }; }
  // the world's own prof() marks (the readable build only)
  let PT = 0; const ST = {};
  window.__PROF = function (name) { const t = RNOW(); if (PT) ST[name] = (ST[name] || 0) + (t - PT) - SYNCIN(); PT = t; };
  let SYNC0 = 0; function SYNCIN() { const d = C.sync - SYNC0; SYNC0 = C.sync; return d; }
  function dragAt(kk) {
    const ev = DRAGEV[kk]; if (!ev) return;
    for (const [type, x, y] of ev) {
      const up = type === 'pointerup';
      const e = new PointerEvent(type, { pointerId: 7, pointerType: PTYPE, isPrimary: true, button: 0, buttons: up ? 0 : 1, clientX: x, clientY: y, bubbles: true, cancelable: true, composed: true });
      Object.defineProperty(e, 'timeStamp', { value: NOW - DRAGAGE });   // (the move's time on the page's clock, DRAGAGE ms before its frame: the browser's own is the real clock's)
      (document.elementFromPoint(x, y) || document.documentElement).dispatchEvent(e);
    }
  }
  let PIX = null;
  function canvasHash() {
    const gl = CTX; if (!gl || gl.isContextLost()) return 'nocontext';
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight; if (!w || !h) return 'empty';
    if (!PIX || PIX.length !== w * h * 4) PIX = new Uint8Array(w * h * 4);
    const rf = gp.call(gl, gl.READ_FRAMEBUFFER_BINDING), pb = gp.call(gl, gl.PIXEL_PACK_BUFFER_BINDING), al = gp.call(gl, gl.PACK_ALIGNMENT);
    if (rf) gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); if (pb) gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); if (al !== 4) gl.pixelStorei(gl.PACK_ALIGNMENT, 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, PIX);
    if (rf) gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rf); if (pb) gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pb); if (al !== 4) gl.pixelStorei(gl.PACK_ALIGNMENT, al);
    const u = new Int32Array(PIX.buffer); let a = 0x811c9dc5 | 0, b = 0x2545f491 | 0;
    for (let i = 0; i < u.length; i++) { const x = u[i]; a = Math.imul(a ^ x, 16777619); b = Math.imul((b + x) | 0, 0x9e3779b1); b ^= b >>> 15; }
    return w + 'x' + h + ':' + (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
  }
  const ROWS = []; const YMC = ${A.yield === 'mc' ? 'true' : 'false'}; const MC = new MessageChannel(); let MCR = null; MC.port1.onmessage = () => { const r = MCR; MCR = null; if (r) r(); };
  window.__H = {
    shown: () => { const c = document.querySelector('canvas.sky'); return !!c && c.classList.contains('on'); },
    step: async (n, dt, k0, rec, hashE) => {
      for (let k = 0; k < n; k++) {
        NOW += dt; FR++; const kk = k0 + k + 1;
        if (rec) dragAt(kk);
        for (const key in C0) C[key] = 0; for (const key in ST) delete ST[key]; PT = 0; SYNC0 = 0; DIG = 0x811c9dc5 | 0;
        const m0 = MEM(), t0 = RNOW();
        const cur = Q.splice(0, Q.length);
        for (const [, cb] of cur) { try { cb(NOW); } catch (e) { console.error('frame: ' + (e && e.stack || e)); } }
        const t1 = RNOW(), m1 = MEM();
        if (rec) {
          const row = { k: kk, cpu: +(t1 - t0 - C.sync).toFixed(3), sync: +C.sync.toFixed(3), heap: m1 - m0, t0: +t0.toFixed(3), t1: +t1.toFixed(3) };
          for (const key in C0) if (key !== 'sync' && C[key]) row[key] = C[key];
          const st = {}; let any = false; for (const key in ST) { st[key] = +ST[key].toFixed(3); any = true; } if (any) row.st = st;
          if (hashE && kk % hashE === 0) row.hash = canvasHash();
          if (DIGON) { row.dig = (DIG >>> 0).toString(16); }
          if (PROBE && window.__W) row.w = window.__W();   // (--probe: the world's state after the frame, a readable build's)
          ROWS.push(row);
        }
        await (YMC ? new Promise((r) => { MCR = r; MC.port2.postMessage(0); }) : new Promise((r) => realRAF(() => r())));
      }
    },
    take: () => ROWS.splice(0, ROWS.length),
    cheap: (on) => { CHEAP = !!on; }, digest: (on) => { DIGON = !!on; },
    frames: () => FR, calls: () => CALLS,
    anchor: function __anchor() { const a = RNOW(); let x = 0; while (RNOW() - a < 8) x += Math.sqrt(x + 1); return [a, RNOW(), x]; }
  };
})();`;

(async () => {
  const args = ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info',
    '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'];
  let srv = null;
  if (A.site) {   // (a folder: served as Cloudflare Pages serves it, tools/gpu/cfserve.js)
    const port = await new Promise((r) => { const t = net.createServer().listen(0, '127.0.0.1', () => { const p = t.address().port; t.close(() => r(p)); }); });
    srv = spawn(process.execPath, [path.join(__dirname, '..', 'gpu', 'cfserve.js'), path.resolve(A.site), String(port)], { stdio: 'ignore' });
    await new Promise((r) => setTimeout(r, 800)); A.url = 'http://127.0.0.1:' + port + '/';
  }
  const b = await (process.env.CHROME_PATH ? chromium.launch({ executablePath: process.env.CHROME_PATH, args }) : chromium.launch({ args }));
  const ctxo = { viewport: { width: W, height: H }, deviceScaleFactor: DPR, isMobile: MOBILE, hasTouch: MOBILE, timezoneId: 'UTC' };
  if (IPHONE) ctxo.userAgent = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
  const ctx = await b.newContext(ctxo);
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e.message).slice(0, 300)));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 300)); });
  await p.addInitScript(INIT);
  const T0 = Date.now();
  await p.goto(A.url, { waitUntil: 'load', timeout: 120000 });
  let f = 0;
  while (!(await p.evaluate(() => window.__H.shown())) && f < 4000) { await p.evaluate((dt) => window.__H.step(5, dt, 0, false, 0), DT); f += 5; }
  const bootF = await p.evaluate(() => window.__H.frames());
  if (!(await p.evaluate(() => window.__H.shown()))) { console.error('never shown', errs); if (srv) srv.kill(); process.exit(2); }
  if (A.cheap) await p.evaluate(() => window.__H.cheap(true));
  if (A.digest) await p.evaluate(() => window.__H.digest(true));
  const cdp = await ctx.newCDPSession(p);
  if (THR > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: THR });
  if (A.cpuprof) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: +(A.cpuprof === true ? 250 : A.cpuprof) }); await cdp.send('Profiler.start'); }
  if (A.heapprof) { await cdp.send('HeapProfiler.enable'); await cdp.send('HeapProfiler.startSampling', { samplingInterval: 2048, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true }); }
  const anchors = [];
  if (A.cpuprof) anchors.push(await p.evaluate(() => window.__H.anchor()));
  const rows = [];
  const CH = 60;
  for (let k = 0; k < NF; k += CH) {
    await p.evaluate(([n, dt, k0, h]) => window.__H.step(n, dt, k0, true, h), [Math.min(CH, NF - k), DT, k, HASH]);
    rows.push(...(await p.evaluate(() => window.__H.take()))); if (A.v) process.stderr.write(`k ${k + CH} ${((Date.now() - T0) / 1000).toFixed(1)} s\n`);
  }
  let cpuprof = null, heapprof = null;
  if (A.cpuprof) { anchors.push(await p.evaluate(() => window.__H.anchor())); cpuprof = (await cdp.send('Profiler.stop')).profile; }
  if (A.heapprof) heapprof = (await cdp.send('HeapProfiler.stopSampling')).profile;
  if (THR > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  if (cpuprof) fs.writeFileSync((A.out || 'prof.json').replace(/\.json$/, '') + '.cpuprofile', JSON.stringify({ anchors, profile: cpuprof }));
  if (heapprof) fs.writeFileSync((A.out || 'prof.json').replace(/\.json$/, '') + '.heapprofile', JSON.stringify(heapprof));
  const out = { cheap: !!A.cheap, url: A.url, vp: A.vp, mobile: MOBILE, iphone: IPHONE, hour: A.hour, seed: SEED, dt: DT, throttle: THR, bootFrames: bootF, wallS: (Date.now() - T0) / 1000, errs, rows };
  fs.writeFileSync(A.out || 'prof.json', JSON.stringify(out));
  const cpus = rows.map((r) => r.cpu).sort((a, b) => a - b), q = (x) => cpus[Math.min(cpus.length - 1, Math.floor(x * cpus.length))];
  console.log(`${A.vp} seed ${SEED} ${A.hour}: boot ${bootF} f, ${rows.length} f in ${out.wallS.toFixed(0)} s; cpu p50 ${q(0.5).toFixed(2)} p95 ${q(0.95).toFixed(2)} p99 ${q(0.99).toFixed(2)} max ${cpus[cpus.length - 1].toFixed(2)} ms; errs ${errs.length}`);
  await b.close(); if (srv) srv.kill();
})().catch((e) => { console.error(e); process.exit(1); });
