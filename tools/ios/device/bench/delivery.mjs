// tools/ios/device/bench/delivery.mjs <cap-wk.json> <fragmented.mp4> <clip name> > bench.html: the clip-delivery bench
// (the hub, 2026-12-26: "why does the clip stop at all?"). One page, six modes in turn; each plays a fresh clip, waits for
// its first frame (and, where the mode says, for the whole clip in hand), then compiles the same nine programs, each made
// really cold: a uniform-scaled constant of its own added to the output (it survives ANGLE's translation; an unused
// #define did not). Modes: a src = the mp4's address; b the same mp4 fetched whole, played from a blob: address; c
// ManagedMediaSource, the fragmented mp4 appended whole before play; d src, the compiles held until buffered covers the
// clip; e1 as d, each first draw a frame after its compile; e2 as d, no first draws. Read: requestVideoFrameCallback's
// gaps (wall, mediaTime) per mode, each compile's ms, and a coloured corner per mode for a film of the screen.
import fs from 'node:fs';
const [wkF, fmp4F, clipName] = process.argv.slice(2);
const wk = JSON.parse(fs.readFileSync(wkF, 'utf8')).progs;
const fnv = (t) => { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); };
const H = { cloudbox: 'a3e4be1e', sea: '11cf6098', stone: 'e8dd7870', sky: '14f66dc', post: '8c0d17d9', probe: 'b306c5b4', drift: '8b8cad9', composite: 'ab6ef393', land: 'e1eeed4b' };
const P = Object.entries(H).map(([n, h]) => { const p = wk.find(([v, f]) => fnv(f) === h); if (!p) throw new Error('no ' + n); return [n, p[0], p[1]]; });
const fm = fs.readFileSync(fmp4F).toString('base64');
process.stdout.write(`<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><body style="margin:0;background:#000">
<canvas id=c width=64 height=64 style="position:fixed;left:0;bottom:0;width:8px;height:8px;z-index:2"></canvas><div id=m style="position:fixed;right:0;top:0;width:96px;height:96px;z-index:3;background:#000"></div>
<script>
var P = ${JSON.stringify(P)}, FM = '${fm}', NAME = '${clipName}';
var MODES = ['a', 'c', 'd', 'e2', 'f1', 'g1', 'g2', 'h'], COL = { a: [1, 0, 0], b: [0, 1, 0], c: [0, 0, 1], d: [1, 1, 0], e1: [1, 0, 1], e2: [0, 1, 1], f1: [1, 0.5, 0], f2: [0.5, 0, 1], f3: [1, 1, 1], g1: [0.5, 1, 0], g2: [0, 0.5, 1], h: [1, 0, 0.5] };
var CUR = '', B = window.__bench = { modes: [], rows: [], gaps: [], err: [], done: 0 }, T = performance;
var gl = document.getElementById('c').getContext('webgl2'), K = gl.getExtension('KHR_parallel_shader_compile'), DS = gl.getExtension('WEBGL_debug_shaders'), SEQ = 0, TX = {};
function fnv(t) { var h = 0x811c9dc5; for (var i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); }
function now() { return Math.round(T.now()); }
function cold(t, frag, k) {   // a constant of its own, scaled by a uniform, added to the first output (survives translation)
  if (!frag) return t;
  var m = /(?:^|[;\\n])\\s*(?:layout\\s*\\([^)]*\\)\\s*)?out\\s+(?:highp\\s+|mediump\\s+|lowp\\s+)?vec4\\s+(\\w+)\\s*;/.exec(t); if (!m) return t;   // (the output itself, not a function's out parameter)
  var i = t.lastIndexOf('void main'), e = t.lastIndexOf('}');
  return t.slice(0, i) + 'uniform float uDzB;\\n' + t.slice(i, e) + m[1] + ' += vec4(uDzB * ' + (k * 0.000173 + 0.0011).toFixed(7) + ');\\n' + t.slice(e);
}
function clipUrl(cb) {
  fetch('/').then(function (r) { return r.text(); }).then(function (h) { var m = /src="(\\/hour[^"]*\\.js)"/.exec(h); return fetch(m ? m[1] : '/hour.js'); }).then(function (r) { return r.text(); })
    .then(function (t) { var f = /\\/assets\\/clip\\/([0-9a-f]{8})\\//.exec(t); cb('/assets/clip/' + (f ? f[1] + '/' : '') + NAME + '.mp4'); }).catch(function (e) { B.err.push('url: ' + e); cb('/assets/clip/' + NAME + '.mp4'); });
}
function video(mode, url, ready, label) {
  var v = document.createElement('video'); v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.disableRemotePlayback = true;
  v.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;object-fit:cover;z-index:1'; document.body.appendChild(v);
  var lt = -1, lm = -1; function fr(n, md) { var t = T.now(); if (lt >= 0 && t - lt > 50) B.gaps.push([label || mode, Math.round(t), Math.round(t - lt), Math.round((md.mediaTime - lm) * 1000)]); lt = t; lm = md.mediaTime; v.requestVideoFrameCallback(fr); }
  v.requestVideoFrameCallback(fr);
  var first = false; v.requestVideoFrameCallback(function () { first = true; });
  function go() { v.play().catch(function (e) { B.err.push(mode + ' play: ' + e); }); }
  if (mode === 'b') fetch(url).then(function (r) { return r.blob(); }).then(function (b) { v.src = URL.createObjectURL(b); go(); }).catch(function (e) { B.err.push('b: ' + e); });
  else if (mode === 'c') {
    var MS = window.ManagedMediaSource || window.MediaSource; if (!MS) { B.err.push('c: no ManagedMediaSource'); }
    else { var ms = new MS(); v.src = URL.createObjectURL(ms); ms.addEventListener('sourceopen', function () {
      var sb = ms.addSourceBuffer('video/mp4; codecs="avc1.42c020"'), u = Uint8Array.from(atob(FM), function (c) { return c.charCodeAt(0); });
      sb.addEventListener('updateend', function () { try { ms.endOfStream(); } catch (e) {} go(); }); sb.appendBuffer(u); }); }
  } else { v.src = url; go(); }
  var t0 = T.now();
  (function wait() {
    var whole = mode === 'b' || mode === 'c' || (v.buffered.length && v.duration > 0 && v.buffered.end(v.buffered.length - 1) >= v.duration - 0.1);
    var need = mode !== 'a' && mode !== 'b' && mode !== 'c';   // (d, e and f: the compiles held until the whole clip is buffered)
    if (first && (!need || whole)) { ready(v, whole); return; }
    if (T.now() - t0 > 12000) { B.err.push(mode + ': not ready (first ' + first + ', whole ' + whole + ')'); ready(v, whole); return; }
    setTimeout(wait, 20);
  })();
}
function compileAll(mode, done) {
  var i = 0, later = [];
  (function next() {
    if (i >= P.length) { if (mode === 'e1' || mode === 'f2' || mode === 'g2') drawLater(); else done(); return; }
    var r = P[i], k = ++SEQ, p = gl.createProgram();
    [[gl.VERTEX_SHADER, r[1], false], [gl.FRAGMENT_SHADER, r[2], true]].forEach(function (q) { var sh = gl.createShader(q[0]); gl.shaderSource(sh, cold(q[1], q[2], k)); gl.compileShader(sh); gl.attachShader(p, sh); if (q[2] && DS) TX[mode + ' ' + r[0]] = fnv(DS.getTranslatedShaderSource(sh) || ''); });
    var t0 = T.now(); gl.linkProgram(p);
    (function poll() {
      if (K && !gl.getProgramParameter(p, K.COMPLETION_STATUS_KHR)) { setTimeout(poll, 2); return; }
      var tc = T.now();
      // f3: every other synchronous query only once the completion has been true for a frame
      (mode === 'f3' ? requestAnimationFrame : function (f) { f(); })(function () {
        var ok = gl.getProgramParameter(p, gl.LINK_STATUS), td = T.now();
        if (ok && (mode === 'a' || mode === 'b' || mode === 'c' || mode === 'd' || mode === 'f3' || mode === 'h')) td = draw(p);
        if (ok && (mode === 'e1' || mode === 'f2' || mode === 'g2')) later.push([r[0], p]);
        var row = [mode, r[0], Math.round(t0), Math.round(tc - t0), Math.round(td - tc), ok ? 1 : 0, ok ? '' : String(gl.getProgramInfoLog(p) || '').slice(0, 300)];
        B.rows.push(row);
        if (ok && (mode === 'f1' || mode === 'g1')) { fenced(p, function (ms) { row[4] = ms; i++; setTimeout(next, 300); }); return; }
        i++; setTimeout(next, 300);
      });
    })();
  })();
  function drawLater() { var j = 0; (function one() { if (j >= later.length) { done(); return; } requestAnimationFrame(function () {
    var t = T.now(), q = later[j];
    if (mode === 'f2' || mode === 'g2') { fenced(q[1], function (ms) { B.rows.push([mode + ' draw', q[0], Math.round(t), 0, ms, 1]); j++; one(); }); return; }
    var td = draw(q[1]); B.rows.push([mode + ' draw', q[0], Math.round(t), 0, Math.round(td - t), 1]); j++; one(); }); })(); }
}
// f1, f2: the first draw, flushed, its end read by a fence polled once a frame: no readPixels (no synchronous wait on the GPU process)
function fenced(p, cb) { var t = T.now(); var one = /^g/.test(CUR); if (one) gl.viewport(0, 0, 1, 1); gl.useProgram(p); gl.drawArrays(gl.TRIANGLES, 0, 3); if (one) gl.viewport(0, 0, 64, 64); var f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();   // (g: the pipeline built by a 1x1 draw)
  (function wait() { var st = gl.clientWaitSync(f, 0, 0); if (st === gl.TIMEOUT_EXPIRED) { requestAnimationFrame(wait); return; } gl.deleteSync(f); cb(Math.round(T.now() - t)); })(); }
function draw(p) { gl.useProgram(p); gl.drawArrays(gl.TRIANGLES, 0, 3); var px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return T.now(); }
clipUrl(function (url) {
  B.url = url; B.tx = TX; var m = 0;
  (function mode() {
    if (m >= MODES.length) { B.end = now(); B.tx = TX; return; }
    var md = MODES[m], c = COL[md]; document.getElementById('m').style.background = 'rgb(' + c.map(function (x) { return x * 255; }).join(',') + ')';   // (the mode's colour, for the film: a plain element, as a canvas's buffer is cleared once shown)
    var rec = { mode: md, start: now() }; B.modes.push(rec); CUR = md;
    video(md === 'h' ? 'd' : md, url, function (v, whole) {
      rec.ready = now(); rec.whole = whole;
      if (md === 'h') {   // (h: a second clip, fed through ManagedMediaSource, playing beside the first (src) through the compiles)
        var v2 = null; video('c', url, function (w) { v2 = w; w.style.zIndex = '0'; rec.second = now(); }, 'h2'); rec.v2 = function () { return v2; };
      }
      setTimeout(function () { rec.compile = now(); compileAll(md, function () { rec.compiled = now(); setTimeout(function () { rec.end = now(); v.pause(); v.remove(); if (rec.v2 && rec.v2()) { rec.v2().pause(); rec.v2().remove(); } document.getElementById('m').style.background = '#000'; B.done = m + 1; m++; setTimeout(mode, 1000); }, 1500); }); }, 1000);
    }, md === 'h' ? 'h' : '');
  })();
});
</script>`);
