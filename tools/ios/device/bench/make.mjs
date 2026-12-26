// tools/ios/device/bench/make.mjs <cap-wk.json> <cap-d3d.json> <clip url> > bench.html: the compile bench (the hub,
// 2026-12-26: "many variants in one run"). The captures are every program the live page links, as [vertex, fragment]
// pairs, from headless Chromium as iPhone Safari (wk: WebKit's DEFS, PLAIN_LOOPS) and as ANGLE Direct3D11 (d3d: the
// split height, HPSPLIT, and its passes). The page plays the clip, waits for its first frame, then compiles each variant
// alone, cold (a #define of its own, so no cache serves it), and times the link to COMPLETION_STATUS, a first draw, and
// the clip's presented frames (requestVideoFrameCallback: wall gap and mediaTime) throughout: window.__bench.
import fs from 'node:fs';
const [wkF, d3F, clip] = process.argv.slice(2);
const wk = JSON.parse(fs.readFileSync(wkF, 'utf8')).progs, d3 = JSON.parse(fs.readFileSync(d3F, 'utf8')).progs;
// (the programs by their fragment's FNV-1a hash, as observe.js names them: summary.mjs's table of the live build)
const fnv = (t) => { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); };
const H = { tiny: 'f07bde58', cloudbox: 'a3e4be1e', sea: '11cf6098', stone: 'e8dd7870', sky: '14f66dc', post: '8c0d17d9', probe: 'b306c5b4', drift: '8b8cad9', composite: 'ab6ef393', land: 'e1eeed4b' };
const named = {};
for (const [n, h] of Object.entries(H)) { named[n] = wk.find(([v, f]) => fnv(f) === h); if (!named[n]) throw new Error('no program ' + n + ' (' + h + ') in the capture: a new build? name them again'); }
const hp = d3.filter(([v, f]) => /void main\(\)\s*\{\s*gridW\(\)/.test(f));
if (hp.length < 4) throw new Error(hp.length + ' split passes');
const PL = '#define PLAIN_LOOPS\n', HS = '#define HPSPLIT\n';
const on = (t, d) => t.replace(/\n/, '\n' + d);          // after #version
const off = (t, d) => t.split(d).join('');
const V = [];
for (const [n, [v, f]] of Object.entries(named)) {
  V.push([n + ' today', v, f]);
  if (n !== 'tiny') V.push([n + ' UZ=uZ', off(v, PL), off(f, PL)]);
}
for (const n of ['land', 'probe']) { const [v, f] = named[n]; V.push([n + ' split', on(v, HS), on(f, HS)], [n + ' split UZ=uZ', on(off(v, PL), HS), on(off(f, PL), HS)]); }
hp.forEach(([v, f], i) => { const w = (t) => (/PLAIN_LOOPS\n/.test(t.split('\n').slice(0, 12).join('\n')) ? t : on(t, PL)); V.push(['hp pass ' + i, w(v), w(f)], ['hp pass ' + i + ' UZ=uZ', off(v, PL), off(f, PL)]); });
process.stdout.write(`<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><body style="margin:0;background:#000">
<video id=v muted playsinline loop preload=none src="${clip}" style="position:fixed;inset:0;width:100%;height:100%;object-fit:cover"></video>
<canvas id=c width=64 height=64 style="position:fixed;left:0;top:0;width:8px;height:8px"></canvas>
<script>
var V = ${JSON.stringify(V)};
var B = window.__bench = { n: V.length, done: 0, rows: [], gaps: [], on: 0, err: '' }, P = performance, v = document.getElementById('v');
var gl = document.getElementById('c').getContext('webgl2'), K = gl && gl.getExtension('KHR_parallel_shader_compile'), NONCE = String(Date.now() % 1e9);
var lt = -1, lm = -1;
function frame(now, m) { var t = P.now(); if (!B.on) B.on = Math.round(t); if (lt >= 0 && t - lt > 50) B.gaps.push([Math.round(t), Math.round(t - lt), Math.round((m.mediaTime - lm) * 1000)]); lt = t; lm = m.mediaTime; v.requestVideoFrameCallback(frame); }
v.requestVideoFrameCallback(frame);
/* (the iPhone's first run, 2026-12-26: the set named at make time had left live) the clip from the set live serves now:
   its folder from live's hour.js (named by its hash in the page), the clip's own name kept */
fetch('/').then(function (r) { return r.text(); }).then(function (h) { var m = /src="(\/hour[^"]*\.js)"/.exec(h); return fetch(m ? m[1] : '/hour.js'); }).then(function (r) { return r.text(); }).then(function (t) { var f = /\/assets\/clip\/([0-9a-f]{8})\//.exec(t); if (f) v.src = v.getAttribute('src').replace(/\/assets\/clip\/[0-9a-f]{8}\//, '/assets/clip/' + f[1] + '/'); B.clip = v.src; return v.play(); }).catch(function (e) { B.err = 'play: ' + e; });
function one(i) {
  if (i >= V.length) { B.end = Math.round(P.now()); return; }
  var r = V[i], tag = '#define DZB_' + NONCE + '_' + i + '\\n', p = gl.createProgram(), s = [[gl.VERTEX_SHADER, r[1]], [gl.FRAGMENT_SHADER, r[2]]].map(function (q) { var sh = gl.createShader(q[0]); gl.shaderSource(sh, q[1].replace(/\\n/, '\\n' + tag)); gl.compileShader(sh); gl.attachShader(p, sh); return sh; });
  var t0 = P.now(); gl.linkProgram(p);
  (function poll() {
    if (K && !gl.getProgramParameter(p, K.COMPLETION_STATUS_KHR)) { setTimeout(poll, 2); return; }
    var tc = P.now(), ok = gl.getProgramParameter(p, gl.LINK_STATUS), td = tc;
    if (ok) { gl.useProgram(p); gl.drawArrays(gl.TRIANGLES, 0, 3); var px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); td = P.now(); }
    B.rows.push([r[0], r[1].length + r[2].length, Math.round(t0), Math.round(tc - t0), Math.round(td - tc), ok ? 1 : 0, ok ? '' : String(gl.getProgramInfoLog(p) || gl.getShaderInfoLog(s[1]) || gl.getShaderInfoLog(s[0])).slice(0, 200)]);
    B.done = i + 1; setTimeout(function () { one(i + 1); }, 600);
  })();
}
(function start() { if (!B.on && P.now() < 15000) { setTimeout(start, 100); return; } setTimeout(function () { one(0); }, 1500); })();
</script>`);
