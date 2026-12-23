'use strict';
// bake-clips.js (tools/gpu): the openings' clips, the world's own first seconds (SPEED, 2026-12-23; the owner: "Ok go
// instant everywhere pls"), baked as the stills are (bake-stills.js: the same SETTLED TWIN, the same page script from
// bake-page.js, llvmpipe through --soft --mesa on a hosted runner), and from the same first shown frame on: frame 0 is
// the still's own picture, then every 2 sim steps (1/30 s; the sim's own fixed 1/60 s, driven at the stills' interval)
// for --secs seconds, read back from the canvas's drawing buffer (readPixels, never a screenshot), no ink birds (the
// birds begin at the cut: their scripts answered empty, as the stills' bake does).
//   xvfb-run -a -s '-screen 0 2400x2700x24 +extension GLX' node tools/gpu/bake-clips.js --soft --mesa
//        --url http://127.0.0.1:PORT/ --twin DIR --out clips --h264enc PATH [--skies day,sunset,dusk,night] [--ks 0,1..]
//        [--masters 393x861,1080x1080,1350x1080] [--secs 16] [--shard I/N] [--procs P] [--limit K] [--force]
// Each clip: <sky>-<k>-<master>.mp4 (H.264) and .av1.mp4, the names world.js asks for (dawn's first frames are day's and rain's sunset's, the
// stills' --same measured it, so four skies). The masters: portrait (393x861, the Apple GPU's tier at 2x: 786x1722),
// squarish (1080x1080) and landscape (1350x1080), both at 1.5x; every phone band portrait (393 wide, 2x) its own (the
// hub, 2026-12-23: Safari's shorter windows must not move at the cut); hour.js shows each cropped as its still is.
// The encode: the frames to Y'CbCr 4:2:0 here (BT.709, full range, rounded to nearest: never darker than the canvas),
// OpenH264's h264enc (BSD-2; built by the workflow from a pinned tag), then muxed to MP4 with its colour marked (ffmpeg,
// stream copy: the bytes are OpenH264's). A fixed QP (portrait 24: 12 s 547 KB, 16 s about 730 KB, under 1 MB on
// phones; the others 26) and an IDR every 32 frames: measured in Chrome's own decode against the canvas, 0.6 levels
// mean error and no channel darker on average at any frame; the rate control's coarse first frame (1.8 levels, its
// green darker) and a single IDR's drift (-0.34 by 12 s) both were.
// The cache: each clip's key is a sha256 of what a clip can see (the canvas's scripts: world, realms, plan, hour; not
// the words, the stylesheet, the sound or the birds, so a change to those rebakes nothing) and the clip's own inputs;
// OUT/clips.json keeps each clip's key and sha256, and an unchanged key with its file there is not baked again.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { spawnSync } = require('child_process');
const PAGE = require('./bake-page.js');
const A = {};
for (let i = 2; i < process.argv.length; i++) { const k = process.argv[i].replace(/^--/, ''), v = process.argv[i + 1]; if (v === undefined || v.startsWith('--')) A[k] = true; else { A[k] = v; i++; } }
if (!A.url || !A.twin || !A.out || !A.h264enc) { console.error('usage: bake-clips.js --soft --mesa --url URL --twin DIR --out DIR --h264enc PATH [...]'); process.exit(2); }
const TWIN = path.resolve(A.twin), OUT = path.resolve(A.out), TMP = path.join(OUT, '.tmp');
const HOURJS = fs.readFileSync(path.join(TWIN, 'hour.js'), 'utf8'), NM = /var N = (\d+),/.exec(HOURJS);
if (!NM) { console.error('bake-clips: no "var N = " in the twin\'s hour script'); process.exit(2); }
const N = +NM[1];
const DAYR = { dawn: [5, 8], day: [8, 13], rain: [13, 16], sunset: [16, 19], dusk: [19, 21], night: [21, 29] }, SKYH = {};   // (hour.js's DAY; bake-stills.js's middle)
for (const k in DAYR) SKYH[k] = DAYR[k][0] + 0.5 * (DAYR[k][1] - DAYR[k][0]);
const SKIES = A.skies ? String(A.skies).split(',') : ['day', 'sunset', 'dusk', 'night'];
const KS = A.ks ? String(A.ks).split(',').map(Number) : Array.from({ length: N }, (_, i) => i);
const MASTERS = { '1080x1080': [1080, 1080, 1.5, false, 8, null, 26], '1350x1080': [1350, 1080, 1.5, false, 8, null, 26] };   // (the last: OpenH264's QP)
for (const s of ['393x861', '393x817', '393x770', '393x724', '393x676', '393x629', '393x524']) MASTERS[s] = [393, +s.split('x')[1], 2, true, 8, 'Apple GPU', 24];   // (each phone band its own: their frusta and lifts differ)
const MS = A.masters ? String(A.masters).split(',') : Object.keys(MASTERS);
const SECS = +(A.secs || 16), FPS = 30, NF = SECS * FPS + 1;
const DT = 68267 / 4096, SETTLE = { t: 4000, extra: 0, quiet: 8, boot: 1 };   // (bake-stills.js's: the same first frame)
const NOBIRDS = new RegExp('/(' + ['inkbirds', 'facetform', 'facetpose', 'wingmodel', 'model', 'labbird', 'birdwing'].join('|') + ')\\.js(\\?|$)');
const ENC = { v: 3, av1: 'svt-av1 10-bit crf 36 preset 6 keyint 32', rgb2yuv: 'bt709 full round', h264: 'openh264 fixed QP, an IDR every 32 frames, complexity 2', fps: FPS };
const H264 = path.resolve(A.h264enc), CFG = path.join(path.dirname(H264), 'testbin');
fs.mkdirSync(TMP, { recursive: true });
function sha(f) { return crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'); }
// what a clip can see: the canvas's scripts by content (the twin's names may carry hashes)
const SEEN = fs.readdirSync(TWIN).filter((n) => /^(world|realm-[a-z]+|plan|hour)(\.[0-9a-f]+)?\.js$/.test(n)).sort();
if (!SEEN.some((n) => /^world/.test(n))) { console.error('bake-clips: no world script in the twin'); process.exit(2); }
const WK = crypto.createHash('sha256').update(JSON.stringify(SEEN.map((n) => [n.replace(/\.[0-9a-f]+\.js$/, '.js'), sha(path.join(TWIN, n))]))).digest('hex');
const manPath = path.join(OUT, 'clips.json'), MAN = fs.existsSync(manPath) ? JSON.parse(fs.readFileSync(manPath, 'utf8')) : {};
let jobs = [], idx = -1;
for (const sky of SKIES) for (const k of KS) for (const m of MS) {
  idx++;
  const W = MASTERS[m]; if (!W) { console.error('bake-clips: no master ' + m); process.exit(2); }
  const name = `${sky}-${k}-${m}.mp4`, key = crypto.createHash('sha256').update(JSON.stringify([WK, sky, SKYH[sky], k, N, m, W, SECS, ENC, SETTLE, 'llvmpipe', 'no ink birds'])).digest('hex');
  if (!A.force && MAN[name] && MAN[name].key === key && fs.existsSync(path.join(OUT, name))) continue;
  jobs.push({ sky, k, m, name, key, W, idx });
}
if (A.shard) {
  const s = /^(\d+)\/(\d+)$/.exec(String(A.shard)); if (!s || +s[1] >= +s[2]) { console.error('bake-clips: --shard I/N'); process.exit(2); }
  jobs = jobs.filter((j) => j.idx % +s[2] === +s[1]);
}
if (A.limit) jobs.splice(+A.limit);
const PROCS = Math.max(1, +(A.procs || 1) | 0);

// RGBA rows bottom-up (readPixels) to Y'CbCr 4:2:0, BT.709 full range, rounded to nearest; an odd width or height loses
// its last column or row (the encoder's frame is even)
function toYuv(px, w, h, ew, eh) {
  const Y = Buffer.alloc(ew * eh), U = Buffer.alloc((ew >> 1) * (eh >> 1)), V = Buffer.alloc((ew >> 1) * (eh >> 1));
  const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));
  for (let y = 0; y < eh; y++) {
    const row = (h - 1 - y) * w * 4;
    for (let x = 0; x < ew; x++) { const o = row + x * 4; Y[y * ew + x] = clamp(0.2126 * px[o] + 0.7152 * px[o + 1] + 0.0722 * px[o + 2]); }
  }
  for (let y = 0; y < eh; y += 2) for (let x = 0; x < ew; x += 2) {
    let r = 0, g = 0, b = 0;
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) { const o = (h - 1 - (y + dy)) * w * 4 + (x + dx) * 4; r += px[o]; g += px[o + 1]; b += px[o + 2]; }
    r /= 4; g /= 4; b /= 4; const yy = 0.2126 * r + 0.7152 * g + 0.0722 * b, q = (y >> 1) * (ew >> 1) + (x >> 1);
    U[q] = clamp((b - yy) / 1.8556 + 128); V[q] = clamp((r - yy) / 1.5748 + 128);
  }
  return Buffer.concat([Y, U, V]);
}
function encode(j, yuv, ew, eh) {
  const qp = j.W[6], bs = yuv.replace(/\.yuv$/, '.264'), mp4 = path.join(OUT, j.name + '.tmp.mp4');
  const r = spawnSync(H264, [path.join(CFG, 'welsenc.cfg'), '-org', yuv, '-sw', ew, '-sh', eh, '-frin', FPS, '-numl', 1, '-lconfig', 0, path.join(CFG, 'layer2.cfg'),
    '-dw', 0, ew, '-dh', 0, eh, '-frout', 0, FPS, '-rc', -1, '-lqp', 0, qp, '-complexity', 2, '-iper', 32, '-threadIdc', 2, '-bf', bs].map(String), { encoding: 'utf8' });
  if (r.status !== 0 || !fs.existsSync(bs)) throw new Error(j.name + ': h264enc failed: ' + (r.stdout + r.stderr).slice(-400));
  const m = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-r', String(FPS), '-i', bs, '-c', 'copy', '-bsf:v', 'h264_metadata=video_full_range_flag=1:colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1', '-movflags', '+faststart', '-f', 'mp4', mp4], { encoding: 'utf8' });
  if (m.status !== 0) throw new Error(j.name + ': mux failed: ' + m.stderr.slice(-400));
  fs.renameSync(mp4, path.join(OUT, j.name)); fs.rmSync(bs, { force: true });
  // and AV1 (SVT-AV1, BSD; 10-bit from the same frames, full range kept): where the browser decodes it in hardware
  const an = j.name.replace(/\.mp4$/, '.av1.mp4'), at = path.join(OUT, an + '.tmp.mp4');
  const a = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'yuv420p', '-s', ew + 'x' + eh, '-r', String(FPS), '-i', yuv,
    '-vf', 'scale=in_range=full:out_range=full,format=yuv420p10le', '-c:v', 'libsvtav1', '-preset', '6', '-crf', '36', '-svtav1-params', 'keyint=32',
    '-color_range', 'pc', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', '-f', 'mp4', at], { encoding: 'utf8' });
  if (a.status !== 0) throw new Error(an + ': AV1 encode failed: ' + a.stderr.slice(-400));
  fs.renameSync(at, path.join(OUT, an)); fs.rmSync(yuv, { force: true });
  MAN[j.name] = { key: j.key, sha: sha(path.join(OUT, j.name)) }; MAN[an] = { key: j.key, sha: sha(path.join(OUT, an)) };
}

(async () => {
  if (!A.soft || !A.mesa) throw new Error('bake-clips: --soft --mesa (llvmpipe, as the stills)');
  const t0 = Date.now(), browsers = [];
  for (let i = 0; i < Math.min(PROCS, jobs.length); i++) browsers.push(await PAGE.launchMesa('bake-clips'));
  let next = 0, done = 0;
  async function one(b, j) {
    const [w, h, dpr, mobile] = j.W, ts = Date.now();
    const ctx = await b.newContext(Object.assign({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, timezoneId: 'UTC' }, mobile ? { isMobile: true, hasTouch: true } : {}));
    await ctx.route(NOBIRDS, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: '/* clips: no ink birds (they begin at the cut) */' }));
    await ctx.route(/\/assets\/clip\//, (r) => r.fulfill({ status: 404, body: '' }));   // (a clip is never in its own bake)
    const p = await ctx.newPage(), logs = [];
    p.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
    await p.addInitScript(PAGE.init({ W: [w, h, dpr, mobile, j.W[4], j.W[5]], k: j.k, sky: j.sky }, SETTLE, SKYH));
    await p.goto(A.url, { waitUntil: 'load', timeout: 600000 });
    let f = -1, tot = 0;
    while (f < 0 && tot < 6000) { f = await p.evaluate(([m, dt]) => window.__B.until(m, dt), [200, DT]); tot += 200; }
    if (f < 0) throw new Error(j.name + ': never shown ' + logs.join(' | '));
    const sky = await p.evaluate(() => document.documentElement.getAttribute('data-sky'));
    if (sky !== j.sky) throw new Error(j.name + ': the page opened on ' + sky);
    const yuv = path.join(TMP, j.name.replace(/\.mp4$/, '.yuv')); const fd = fs.openSync(yuv, 'w'); let ew = 0, eh = 0;
    for (let i = 0; i < NF; i++) {
      if (i) await p.evaluate(([n, dt]) => window.__B.step(n, dt), [2, DT]);
      const [cw, ch, b64] = await p.evaluate(() => { const c = document.querySelector('canvas.sky'), g = c.getContext('webgl2'), W = g.drawingBufferWidth, H = g.drawingBufferHeight, px = new Uint8Array(W * H * 4);
        g.readPixels(0, 0, W, H, g.RGBA, g.UNSIGNED_BYTE, px); let s = ''; for (let k = 0; k < px.length; k += 0x8000) s += String.fromCharCode.apply(null, px.subarray(k, k + 0x8000)); return [W, H, btoa(s)]; });
      if (!i) { ew = cw & ~1; eh = ch & ~1; }
      fs.writeSync(fd, toYuv(Buffer.from(b64, 'base64'), cw, ch, ew, eh));
    }
    fs.closeSync(fd); await ctx.close();
    encode(j, yuv, ew, eh);
    console.log(`bake-clips: ${j.name} ${ew}x${eh} ${NF} frames, ${fs.statSync(path.join(OUT, j.name)).size} B, ${((Date.now() - ts) / 1000).toFixed(0)} s (${++done} of ${jobs.length})` + (logs.length ? ' ' + logs.slice(0, 2).join(' | ') : ''));
  }
  try { await Promise.all(browsers.map(async (b) => { while (next < jobs.length) await one(b, jobs[next++]); })); }
  finally { for (const b of browsers) await b.close(); const tmp = manPath + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(MAN, null, 1)); fs.renameSync(tmp, manPath); }
  console.log(`bake-clips: ${done} clips in ${((Date.now() - t0) / 1000).toFixed(0)} s (${PROCS} at once); world key ${WK.slice(0, 12)}`);
})().catch((e) => { console.error('bake-clips: ' + (e && e.stack || e)); process.exit(1); });
