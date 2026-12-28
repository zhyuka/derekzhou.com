// tools/ios/device/bench/ping.mjs <cap.json> > bench.html: the BOOT lane's ping bench (a throwaway branch, never to
// land). Does a worker's own WebGL2 context, asked for one pixel, answer only once the page's context has finished the
// pipeline builds its first draws queued? WebKit runs every WebGL context's commands on one GPU-process work queue, so
// the worker's synchronous read should wait behind the page's builds; the page then asks nothing synchronous until the
// worker answers, and its thread is never held. Each program is compiled cold: a uniform of its own (named by a nonce,
// read in each main) changes the text Metal compiles, so no cache serves it.
// Modes, each program alone: q (draw, then a 1-pixel read at once: the build's wait on the page's thread), w (draw,
// ask the worker, read once it answers: the read should then cost nothing), n (draw, read 900 ms later). Batches: qb,
// wb (six first draws in one task). wc: the worker asked through C (programs compiling, nothing drawn). d: a first
// draw beside a clear of the shown canvas (is the composite a hidden wait?). window.__bench, read by read.mjs.
import fs from 'node:fs';
const cap = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const fnv = (t) => { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); };
const H = { f07bde58: 'tiny', a3e4be1e: 'cloudbox', '11cf6098': 'sea', e8dd7870: 'stone', '14f66dc': 'sky', '8c0d17d9': 'post', b306c5b4: 'probe', '8b8cad9': 'drift', e1eeed4b: 'land', '3d26a684': 'comp', '7f86797a': 'p20' };
const PROGS = cap.map(([v, f]) => [H[fnv(f)] || fnv(f), v, f]).filter(([n]) => Object.values(H).includes(n) && n !== 'tiny');
if (PROGS.length < 8) throw new Error('only ' + PROGS.length + ' named programs');
process.stdout.write(`<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><body style="margin:0;background:#123">
<canvas id=c width=4 height=4 style="position:fixed;left:0;top:0;width:8px;height:8px"></canvas>
<script>
var PROGS = ${JSON.stringify(PROGS)};
(function () {
var P = performance, B = window.__bench = { ping: 1, n: PROGS.length, ext: {}, rows: [], batch: [], wc: [], d: null, gaps: [], err: [], phase: 'start', t: {} };
function err(s) { if (B.err.length < 20) B.err.push(String(s).slice(0, 200)); }
window.addEventListener('error', function (e) { err('error: ' + e.message); });
window.addEventListener('unhandledrejection', function (e) { err('rejection: ' + e.reason); });
var lt = 0; function raf() { var n = P.now(); if (lt && n - lt > 34) B.gaps.push([Math.round(lt), Math.round(n - lt), B.phase]); lt = n; requestAnimationFrame(raf); } requestAnimationFrame(raf);
function gapIn(t0, t1) { var m = 0; for (var i = 0; i < B.gaps.length; i++) { var g = B.gaps[i]; if (g[0] + g[1] >= t0 && g[0] <= t1) m = Math.max(m, g[1]); } return m; }
var cv = document.getElementById('c'), gl = cv.getContext('webgl2', { antialias: false, depth: false, stencil: false });
if (!gl) { err('no webgl2'); return; }
var K = gl.getExtension('KHR_parallel_shader_compile'), NONCE = String(Date.now() % 1e8);
B.ext.par = !!K; B.ext.ua = navigator.userAgent; B.ext.renderer = String(gl.getParameter(gl.RENDERER)); B.ext.nonce = NONCE;
var tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 4, 4); gl.bindTexture(gl.TEXTURE_2D, null);
var fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
gl.viewport(0, 0, 4, 4); gl.bindVertexArray(gl.createVertexArray());
var px = new Uint8Array(4);
function rp() { var t = P.now(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return Math.round(P.now() - t); }
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
var SAMP = [gl.SAMPLER_2D, gl.SAMPLER_3D, gl.SAMPLER_CUBE, gl.SAMPLER_2D_SHADOW, gl.SAMPLER_2D_ARRAY, gl.SAMPLER_2D_ARRAY_SHADOW, gl.SAMPLER_CUBE_SHADOW, gl.INT_SAMPLER_2D, gl.INT_SAMPLER_3D, gl.INT_SAMPLER_CUBE, gl.INT_SAMPLER_2D_ARRAY, gl.UNSIGNED_INT_SAMPLER_2D, gl.UNSIGNED_INT_SAMPLER_3D, gl.UNSIGNED_INT_SAMPLER_CUBE, gl.UNSIGNED_INT_SAMPLER_2D_ARRAY];
// (the worker: its own context; each message, a clear and a 1-pixel read, then its answer)
var WS = "var g=null,px=new Uint8Array(4);try{g=new OffscreenCanvas(4,4).getContext('webgl2');}catch(e){}postMessage({ready:!!g});onmessage=function(e){var t=performance.now();if(g){g.clear(g.COLOR_BUFFER_BIT);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);}postMessage({id:e.data,w:performance.now()-t});};";
var W = null, wcb = {}, wid = 0, wreadyR, wready = new Promise(function (r) { wreadyR = r; });
try { W = new Worker(URL.createObjectURL(new Blob([WS], { type: 'text/javascript' }))); } catch (e) { err('worker: ' + e); }
if (W) { W.onmessage = function (e) { var d = e.data; if (d.ready !== undefined) { B.ext.worker = d.ready; B.t.worker = Math.round(P.now()); wreadyR(); return; } var f = wcb[d.id]; delete wcb[d.id]; if (f) f(d.w); }; W.onerror = function (e) { err('worker error: ' + e.message); wreadyR(); }; } else wreadyR();
function ping() { return new Promise(function (res) { if (!W || !B.ext.worker) { res([-1, -1]); return; } var id = ++wid, t = P.now(); wcb[id] = function (w) { res([Math.round(P.now() - t), Math.round(w)]); }; W.postMessage(id); }); }
function inj(src, tag) { return src.replace(/void\\s+main\\s*\\(\\s*\\)\\s*\\{/, function (m) { return 'uniform highp float ' + tag + ';\\n' + m + 'if(' + tag + '>1e30)return;'; }); }
function make(i, mode) {
  var r = PROGS[i], tag = 'dzK' + NONCE + '_' + mode + '_' + i, p = gl.createProgram();
  [[gl.VERTEX_SHADER, r[1]], [gl.FRAGMENT_SHADER, r[2]]].forEach(function (q) { var s = gl.createShader(q[0]); gl.shaderSource(s, inj(q[1], tag)); gl.compileShader(s); gl.attachShader(p, s); });
  var t0 = P.now(); gl.linkProgram(p);
  return { p: p, name: r[0], kb: Math.round((r[1].length + r[2].length) / 1024), t0: t0, pollMax: 0, polls: 0 };
}
function done(o) { if (!K) return true; var t = P.now(), r = gl.getProgramParameter(o.p, K.COMPLETION_STATUS_KHR), d = P.now() - t; o.polls++; if (d > o.pollMax) o.pollMax = d; return r; }
function until(f) { return new Promise(function (res) { (function poll() { if (f()) res(); else setTimeout(poll, 2); })(); }); }
async function ready(o) {
  await until(function () { return done(o); });
  o.tc = P.now(); var t = P.now(); o.ok = gl.getProgramParameter(o.p, gl.LINK_STATUS); o.tl = Math.round(P.now() - t);
  if (!o.ok) { o.log = String(gl.getProgramInfoLog(o.p) || '').slice(0, 160); return; }
  t = P.now(); gl.useProgram(o.p); var n = gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS), unit = 0;
  for (var k = 0; k < n; k++) { var u = gl.getActiveUniform(o.p, k); if (SAMP.indexOf(u.type) < 0) continue; var loc = gl.getUniformLocation(o.p, u.name), a = []; for (var j = 0; j < u.size; j++) a.push(unit++); gl.uniform1iv(loc, a); }
  o.units = unit; o.tu = Math.round(P.now() - t);
}
function draw(o) { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.useProgram(o.p); gl.drawArrays(gl.TRIANGLES, 0, 3); }
var SINGLE = PROGS.map(function (_, i) { return i; });
async function single(mode) {
  B.phase = mode;
  for (var k = 0; k < SINGLE.length; k++) {
    var o = make(SINGLE[k], mode); await ready(o);
    var row = [mode, o.name, o.kb, Math.round(o.tc - o.t0), o.tl || 0, o.tu || 0, Math.round(o.pollMax), -1, -1, -1, 0, 0, o.ok ? '' : o.log];
    if (o.ok) {
      gl.getError(); var td = P.now(); draw(o); gl.flush();
      if (mode === 'q') { row[7] = rp(); row[9] = 0; }
      else if (mode === 'w') { var a = await ping(); row[7] = a[0]; row[8] = a[1]; row[9] = rp(); }
      else { await sleep(900); row[9] = rp(); }
      row[10] = gapIn(td, P.now()); row[11] = gl.getError();
    }
    B.rows.push(row); await sleep(500);
  }
}
var BATCH = ['probe', 'sky', 'sea', 'stone', 'post', 'land'].map(function (n) { for (var i = 0; i < PROGS.length; i++) if (PROGS[i][0] === n) return i; return -1; }).filter(function (i) { return i >= 0; });
async function batch(mode) {
  B.phase = mode;
  var os = BATCH.map(function (i) { return make(i, mode); }), tl = P.now();
  for (var k = 0; k < os.length; k++) await ready(os[k]);
  var tc = P.now(); gl.getError(); var td = P.now(); os.forEach(function (o) { if (o.ok) draw(o); }); gl.flush(); var tdd = P.now();
  var r = { mode: mode, n: os.length, kb: os.reduce(function (s, o) { return s + o.kb; }, 0), compile: Math.round(tc - tl), draws: Math.round(tdd - td), wait: -1, lat: -1, after: -1 };
  if (mode === 'qb') r.wait = rp(); else { var a = await ping(); r.lat = a[0]; r.after = rp(); }
  r.gap = gapIn(td, P.now()); r.err = gl.getError(); B.batch.push(r); await sleep(800);
}
async function wc() {
  B.phase = 'wc';
  var os = BATCH.map(function (i) { return make(i, 'wc'); }), tl = P.now(), all = false;
  var watch = (async function () { while (!all) { var a = await ping(); B.wc.push([Math.round(P.now() - tl), a[0], a[1]]); await sleep(30); } })();
  for (var k = 0; k < os.length; k++) await until(function () { return done(os[k]); });
  all = true; B.t.wcDone = Math.round(P.now() - tl); B.t.wcPollMax = Math.round(Math.max.apply(null, os.map(function (o) { return o.pollMax; }))); await watch;
}
async function dshown() {
  B.phase = 'd';
  var i = BATCH[1], o = make(i, 'd'); await ready(o); if (!o.ok) return;
  var td = P.now(); draw(o); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, 4, 4); gl.clearColor(0.1, 0.2, 0.3, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.flush();
  await sleep(1000); B.d = { name: o.name, gap: gapIn(td, P.now()), after: rp() };
}
(async function main() {
  await sleep(1500); await wready; B.t.start = Math.round(P.now());
  var w0 = []; for (var k = 0; k < 3; k++) w0.push(await ping()); B.t.ping0 = w0;
  for (var m of ['q', 'w', 'n']) await single(m);
  for (var m2 of ['qb', 'wb']) await batch(m2);
  await wc(); await dshown();
  B.phase = 'end'; B.end = Math.round(P.now());
})().catch(function (e) { err('main: ' + (e && e.stack || e)); });
})();
</script>`);
