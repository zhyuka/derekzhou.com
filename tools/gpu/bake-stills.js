'use strict';
// bake-stills.js (tools/gpu): the openings' stills, baked in one browser kept open (--procs P: P of them on one queue).
//   node tools/gpu/bake-stills.js --url http://127.0.0.1:PORT/ --twin DIR --out stills [--skies dawn,day,...] [--ks 0,1..]
//        [--tiers hi,lo] [--shapes 393x861,...] [--png DIR] [--limit K] [--force] [--soft [--mesa]] [--shard I/N] [--procs P] [--same]
// --url serves --twin, a SETTLED TWIN (tools/gpu/twin.js) of the commit's plain build. Each still is that twin's first
// shown frame for one opening (the hour's sky, the opening's index k of N: hour.js turns the harness's entropy k into
// opening k's seed), one window shape (hour.js's bands) and one memory tier, stepped as gstep.js steps (the clock faked
// and frozen in a frame, requestAnimationFrame driven at a fixed interval, fences and parallel compiles reported done,
// the settled twin's hold at 4 s of page time): the canvas's drawing buffer as PNG, then AVIF (Pillow: quality 88,
// 4:4:4, full range, speed 4: sketch A2's settings, byte for byte). Named <sky>-<k>-<tier>-<W>x<H>.avif, the name
// hour.js asks for; the page is checked to have asked for exactly that name (else the bake stops).
// The tiers: hi, the phones the world gives its most memory (an iPhone 390 pt and wider at 3x: 'full', the Apple GPU's
// name) and desktops (the landscape shapes, at 1080 CSS px tall); lo, Android under 8 GB ('lowA', a Mali GPU's name,
// deviceMemory 4), every shape at 393 CSS px on its short side, 3x.
// The cache: each still's key is a sha256 of the world's inputs (every file the twin serves but the stills, by content)
// and the still's own inputs (sky, k, N, tier, shape, the window baked, the encoder's settings); OUT/bake.json keeps
// each still's key and its bytes' sha256 (the build copies a still only when its bytes are these), and a still whose
// key is unchanged and whose file is there is not baked again (--force bakes all). N, the openings per sky, is hour.js's.
// Prints the time per still (the browser's launch apart) and the bytes in all.
// --side (SPEED, 2026-12-09: the ink birds over the still while the world boots): --url serves a --side twin
// (twin.js --side: its show hands out window.__stillSide); for each still, in place of the picture, <name>.side.json:
// { v, cam: { pos, f, r, u, roll, pitch }, w, h, rle } - the first shown frame's camera and its land at half resolution,
// rows from the top, each row's runs alternating from sky (the linear depth under its far value: land). The world reads
// it beside the still (birds over the still: drawn only where the still is sky). The --side twin is the shipped
// build's own, with one edit at its show, so the camera and the land are the still's own first frame's.
// (CI lane, 2026-12-10) --side bakes one sky's sidecars (the first of --skies) for each opening, tier and shape and writes
// the same bytes under every other sky's name: the camera and the land are the opening's, not the sky's (one opening's
// six skies, 2 shapes, measured the same bytes). Each opening's first tier and shape is also baked under the last sky,
// and a sidecar not the same bytes as its first sky's stops the bake. Each sidecar goes in bake.json with its key and
// sha256 (a copy: same, its first sky's name), as a still does, so the merge, the release and the build carry them.
// (SPEED, 2026-12-10: PRE's birds lit as on the opening's first shown frame) a sidecar also holds what the birds read
// there: sky, light, grade, and each drawn bird program's plain uniforms (uni). Those are the sky's (and the opening's),
// not the tier's or the shape's, all but the view's uniforms (SIDE_VIEW: the camera, the projection, the window); the
// camera and the land stay the opening's alone. So each other sky's sidecar of each opening is baked at the first tier
// and shape (its view must be the first sky's: else the bake stops, as the check did), and every other tier and shape
// under that sky is the first sky's view with that sky's light (sideJoin).
// (CI lane, 2026-12-10) and each other sky's sidecar is also drawn at the last tier and shape, which must be the same
// bytes as its join; a sky whose join is not (night: the moon's direction, uSun, is the window's, 13-26 deg apart over
// one opening's windows, and the first set, stills-0b2d9b25, gave night one uSun per opening) has every window drawn,
// none joined (sideRedo): about 27 more drawn a job.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { spawn } = require('child_process');
// (load-perf, 2026-11-26) --soft: on a hosted Linux runner (stills.yml), no GPU: SwiftShader as T1 renders, the gates'
// own flags (.github/ci/harness.mjs SWIFTSHADER) and Playwright found as the gates find it; the 4090's pw.js otherwise
// (2026-11-30, the hub: main to live under 30 min) --mesa (with --soft): Mesa's llvmpipe in place of SwiftShader, through
// ANGLE's GL backend; headless Chromium always falls back to SwiftShader, so a headed full Chromium on a virtual display
// (stills.yml: xvfb-run; DISPLAY must be set). Measured on a 4-core box like ubuntu-latest, 32 stills: SwiftShader
// two processes 3.88 stills a minute, llvmpipe 10.6 (its GPU process takes about a third of SwiftShader's CPU a
// still); against SwiftShader's stills mean 0.03-0.05/255, 99th percentile 1, 0.01-0.05% of pixels over 8/255 (the
// 4090 against SwiftShader: 0.26-0.43, 3-4, up to 0.46%). The renderer is read before the first still: llvmpipe or stop.
const SOFT = process.argv.includes('--soft'), MESA = process.argv.includes('--mesa');
const PW = SOFT ? null : require('./pw.js');
const A = {};
for (let i = 2; i < process.argv.length; i++) { const k = process.argv[i].replace(/^--/, ''), v = process.argv[i + 1]; if (v === undefined || v.startsWith('--')) A[k] = true; else { A[k] = v; i++; } }
if (!A.url || !A.twin || !A.out) { console.error('usage: bake-stills.js --url URL --twin DIR --out DIR [--n 16] [--skies ..] [--tiers hi,lo] [--shapes ..]'); process.exit(2); }
const HOURJS = fs.readFileSync(path.join(path.resolve(A.twin), 'hour.js'), 'utf8'), NM = /var N = (\d+),/.exec(HOURJS);
if (!NM) { console.error('bake-stills: no "var N = " in the hour script of the twin (the count of openings)'); process.exit(2); }
const N = +NM[1], OUT = path.resolve(A.out), PNG = path.resolve(A.png || path.join(OUT, '.png'));
const DAYR = { dawn: [5, 8], day: [8, 13], rain: [13, 16], sunset: [16, 19], dusk: [19, 21], night: [21, 29] };   // (hour.js's DAY)
const AT = A.at !== undefined ? +A.at : 0.5, SKYH = {};   // (--at: how far through its time of day each sky is baked; the middle)
for (const k in DAYR) SKYH[k] = DAYR[k][0] + AT * (DAYR[k][1] - DAYR[k][0]);
const SKIES = A.skies ? String(A.skies).split(',') : Object.keys(SKYH);
const TIERS = A.tiers ? String(A.tiers).split(',') : ['hi', 'lo'];
const ALL = ['393x861', '393x817', '393x770', '393x724', '393x676', '393x629', '393x524', '1080x1080', '1350x1080', '1728x1080', '1920x1080', '2268x1080'];
const SHAPES = A.shapes ? String(A.shapes).split(',') : ALL;
const KS = A.ks ? String(A.ks).split(',').map(Number) : Array.from({ length: N }, (_, i) => i);
const SIDE_FAR = 59000;   // (--side: the linear depth's far value is 60000 (the sky); land is under it)
const ENC = { quality: 88, subsampling: '4:4:4', range: 'full', speed: 4 };
const GL = MESA ? 'llvmpipe' : SOFT ? 'swiftshader' : 'gpu';   // (in each still's key: a still is its renderer's)
// (2026-11-30) the ink birds are never in a first frame (their flights begin from beyond an edge once the world shows:
// 495-birds-host-loading), so the bake never loads their scripts (tools/stills.mjs BIRD_FILES, answered empty): a still
// cannot depend on them, and a change to the birds alone keeps the set (stills-same.mjs). Measured the same bytes with
// and without them (8616f0f0): one opening's 144 stills, every hour, tier and shape, then all 16 openings (4 skies, both
// tiers, a phone and a wide window: 256 of 256); the bake about a fifth quicker.
const NOBIRDS = new RegExp('/(' + ['inkbirds', 'flood', 'facetform', 'facetpose', 'wingmodel', 'model', 'labbird', 'birdwing'].join('|') + ')\\.js(\\?|$)');
const DT = 68267 / 4096, SETTLE = { t: 4000, extra: 0, quiet: 8, boot: 1 };
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(PNG, { recursive: true });

// the window a still is baked in: [css w, css h, dpr, mobile, deviceMemory, gpu name]
function win(shape, tier) {
  const [w, h] = shape.split('x').map(Number);
  if (tier === 'lo') { const s = 393 / Math.min(w, h); return [Math.round(w * s), Math.round(h * s), 3, true, 4, 'Mali-G57 MC2']; }
  return h > w ? [w, h, 3, true, 8, 'Apple GPU'] : [w, h, 1, false, 8, null];
}
// the world's inputs: every file the twin serves (but the stills), by content
function worldKey(dir) {
  const hs = crypto.createHash('sha256'), walk = (d, rel) => { for (const n of fs.readdirSync(d).sort()) { const p = path.join(d, n), r = rel ? rel + '/' + n : n; if (r === 'assets/still') continue; if (fs.statSync(p).isDirectory()) walk(p, r); else hs.update(r + '\0').update(fs.readFileSync(p)); } };
  walk(dir, ''); return hs.digest('hex');
}
function sha(f) { return crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'); }
const WK = worldKey(path.resolve(A.twin));
const manPath = path.join(OUT, 'bake.json'), MAN = fs.existsSync(manPath) ? JSON.parse(fs.readFileSync(manPath, 'utf8')) : {};
const jobs = [];
const SIDE0 = SKIES[0];   // (--side: the sky whose sidecars are baked for every tier and shape)
const LATER = {}, REDONE = new Set();   // (--side: each other sky's windows drawn only if its join is not a draw's; the skies so drawn)
let NIDX = -1;   // (each still's place in the whole list, cached or not: --shard splits by it)
for (const sky of SKIES) for (const k of KS) for (const tier of TIERS) for (const shape of SHAPES) {
  NIDX++;
  const name = `${sky}-${k}-${tier}-${shape}.avif`, W = win(shape, tier);
  if (A.side) {   // (the first sky's sidecar for each opening, tier and shape; each other sky's at the first tier and shape (its light, and the check) and at the last (its join's check); the rest of it only if that join is not the draw)
    const first = tier === TIERS[0] && shape === SHAPES[0], last = !first && tier === TIERS[TIERS.length - 1] && shape === SHAPES[SHAPES.length - 1];
    const check = sky !== SIDE0 && first;
    const sname = name.replace(/\.avif$/, '.side.json');
    const skey = crypto.createHash('sha256').update(JSON.stringify(['side', 2, WK, sky, SKYH[sky], k, N, tier, shape, W, SETTLE, GL])).digest('hex');
    const had = MAN[sname];
    if (!A.force && had && had.key === skey && fs.existsSync(path.join(OUT, sname))) continue;   // (unchanged: not drawn again)
    const j = { sky, k, tier, shape, name: sname, key: skey, W, idx: NIDX, check, last: sky !== SIDE0 && last };
    if (sky === SIDE0 || first || last) jobs.push(j); else (LATER[sky + ',' + k] ||= []).push(j);
    continue;
  }
  const key = crypto.createHash('sha256').update(JSON.stringify([WK, sky, k, N, tier, shape, W, ENC, SETTLE, SKYH[sky]].concat(GL === 'llvmpipe' ? [GL, 'no ink birds'] : []))).digest('hex');
  const had = MAN[name], hk = had && (typeof had === 'string' ? had : had.key);
  if (!A.force && hk === key && fs.existsSync(path.join(OUT, name))) { if (typeof had === 'string') MAN[name] = { key, sha: sha(path.join(OUT, name)) }; continue; }
  jobs.push({ sky, k, tier, shape, name, key, W, idx: NIDX });
}
// --shard I/N (stills.yml's matrix): every Nth still of the whole list from the I-th, so each shard bakes its share of
// every sky, tier and shape (the stills cost about the same) and the shards' outputs never overlap
if (A.shard) {
  const m = /^(\d+)\/(\d+)$/.exec(String(A.shard));
  if (!m || +m[1] >= +m[2]) { console.error('bake-stills: --shard I/N with 0 <= I < N'); process.exit(2); }
  const I = +m[1], NS = +m[2], all = jobs.splice(0, jobs.length);
  for (let i = 0; i < all.length; i++) if ((A.same || A.side ? all[i].k : all[i].idx) % NS === I) jobs.push(all[i]);   // (--same, --side: by opening, so a shard holds every hour of its openings)
}
const PROCS = Math.max(1, Math.floor(+(A.procs || 1)) || 1);   // (--procs P: P browsers in this process, one queue)
const lim = A.limit ? +A.limit : jobs.length;
jobs.splice(lim);

function init(j) {
  const [, , , , mem, gpu] = j.W, h = SKYH[j.sky], epoch = Date.UTC(2026, 9, 29, 0, 0, 0) + Math.round(h * 3600000);
  return `(() => {
  const EPOCH = ${epoch}, ENT = ${j.k}, GPUNAME = ${JSON.stringify(gpu)};
  window.__SETTLE = ${JSON.stringify(SETTLE)};
  Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => ${mem} });
  new MutationObserver((m, ob) => { const l = document.querySelector('link[rel="expect"][blocking="render"]'); if (l) { l.remove(); ob.disconnect(); } }).observe(document, { childList: true, subtree: true });
  let NOW = 0; const Q = []; let QID = 0;
  crypto.getRandomValues = function (a) { for (let i = 0; i < a.length; i++) a[i] = (ENT + i * 0x9e3779b9) >>> 0; return a; };
  const RD = Date;
  function FD(...a) { if (!new.target) return new RD(EPOCH + NOW).toString(); return a.length ? new RD(...a) : new RD(EPOCH + NOW); }
  FD.prototype = RD.prototype; FD.now = () => EPOCH + NOW; FD.parse = RD.parse; FD.UTC = RD.UTC; window.Date = FD;
  const pnow = () => NOW; Performance.prototype.now = pnow; try { performance.now = pnow; } catch (e) {}
  const realRAF = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => { Q.push([++QID, cb]); return QID; };
  window.cancelAnimationFrame = (id) => { for (let i = 0; i < Q.length; i++) if (Q[i][0] === id) { Q.splice(i, 1); return; } };
  const G = WebGL2RenderingContext.prototype, gp = G.getParameter, gpp = G.getProgramParameter, gsp = G.getShaderParameter;
  G.getParameter = function (p) { if (GPUNAME && p === 0x9246) return GPUNAME; if (p === 0x9246 || p === 0x1F01) return 'Harness GPU'; return gp.call(this, p); };
  G.clientWaitSync = function () { return 0x911A; };
  const gsy = G.getSyncParameter; G.getSyncParameter = function (s, p) { return p === 0x9114 ? 0x9119 : gsy.call(this, s, p); };
  G.getProgramParameter = function (pr, p) { return p === 0x91B1 ? true : gpp.call(this, pr, p); };
  G.getShaderParameter = function (sh, p) { return p === 0x91B1 ? true : gsp.call(this, sh, p); };
  const gc = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (t, o) { if (t === 'webgl2') o = Object.assign({}, o || {}, { preserveDrawingBuffer: true }); return gc.call(this, t, o); };
  window.__B = {
    until: async (maxf, dt) => {
      const c = document.querySelector('canvas.sky');
      for (let f = 0; f < maxf; f++) {
        if (c.classList.contains('on')) return f;
        NOW += dt; const cur = Q.splice(0, Q.length);
        for (const [, cb] of cur) { try { cb(NOW); } catch (e) { console.error('frame: ' + (e && e.stack || e)); } }
        await new Promise((r) => realRAF(() => r()));
      }
      return -1;
    },
    step: async (n, dt) => {   // (--side: frames on past the show, the picture already taken)
      for (let f = 0; f < n; f++) { NOW += dt; const cur = Q.splice(0, Q.length); for (const [, cb] of cur) { try { cb(NOW); } catch (e) { console.error('frame: ' + (e && e.stack || e)); } } await new Promise((r) => realRAF(() => r())); }
    },
    shot: () => { const c = document.querySelector('canvas.sky'), r = document.documentElement;
      return { png: c.toDataURL('image/png'), cw: c.width, ch: c.height, sky: r.getAttribute('data-sky'), seed: r.getAttribute('data-seed') }; }
  };
})();`;
}

// the encode: a python process for each batch of 32 stills, run while the browser draws the next (Pillow's AVIF)
const PY = `import json,sys,os
from PIL import Image
for a, b in json.load(open(sys.argv[1])):
    Image.open(a).convert('RGB').save(b + '.tmp', format='AVIF', quality=${ENC.quality}, subsampling='${ENC.subsampling}', range='${ENC.range}', speed=${ENC.speed})
    os.replace(b + '.tmp', b)`;
let encN = 0;
function encode(batch) {
  const list = path.join(PNG, 'encode-' + (encN++) + '.json');
  fs.writeFileSync(list, JSON.stringify(batch.map((j) => [path.join(PNG, j.name.replace(/\.avif$/, '.png')), path.join(OUT, j.name)])));
  return new Promise((ok, no) => spawn('python', ['-c', PY, list], { stdio: 'inherit' }).on('close', (c) => {
    if (c !== 0) return no(new Error('the encode exited ' + c));
    for (const j of batch) MAN[j.name] = { key: j.key, sha: sha(path.join(OUT, j.name)) };   // (its key, and its bytes' hash: the build copies only stills whose bytes are these)
    const tmp = manPath + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(MAN, null, 1)); fs.renameSync(tmp, manPath); ok();
  }));
}

(async () => {
  if (!jobs.length && A.side) sideFinish();
  if (!jobs.length) { const tmp = manPath + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(MAN, null, 1)); fs.renameSync(tmp, manPath); console.log('bake-stills: nothing to bake (every key unchanged)'); report(); return; }
  const t0 = Date.now(), browsers = [];
  for (let i = 0; i < PROCS; i++) browsers.push(MESA ? await launchMesa() : SOFT ? await (await import('../../.github/ci/harness.mjs')).launch() : await PW.chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] }));
  const tL = Date.now(), ctxs = browsers.map(() => new Map()), times = [], encs = [], same = {}; let batch = [], drawn = 0, todoN = jobs.length;
  const pngOf = (j) => path.join(PNG, j.name.replace(/\.avif$/, '.png'));
  async function draw(bi, j) {
    const [w, h, dpr, mobile] = j.W, ck = j.W.join(',');
    let ctx = ctxs[bi].get(ck);
    if (!ctx) {
      ctx = await browsers[bi].newContext(Object.assign({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, timezoneId: 'UTC' }, mobile ? { isMobile: true, hasTouch: true } : {})); ctxs[bi].set(ck, ctx);
      if (GL === 'llvmpipe' && !A.side) await ctx.route(NOBIRDS, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: '/* stills: no ink birds (never in a first frame) */' }));   // (--side keeps them: the sidecar holds what they read once drawn)
    }
    const ts = Date.now(), p = await ctx.newPage(), logs = [];
    p.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) logs.push(m.text().slice(0, 200)); });
    await p.addInitScript(init(j));
    await p.goto(A.url, { waitUntil: 'load', timeout: 600000 });
    const asked = await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--still'));   // (before the show: the world clears it then)
    let f = -1, tot = 0;
    while (f < 0 && tot < 6000) { f = await p.evaluate(([m, dt]) => window.__B.until(m, dt), [200, DT]); tot += 200; }
    if (f < 0) throw new Error(j.name + ': never shown in 6000 frames ' + logs.join(' | '));
    const s = await p.evaluate(() => window.__B.shot());
    if (A.side) await p.evaluate(([n, dt]) => window.__B.step(n, dt), [2, DT]);   // (the birds' uniforms: set once they have drawn)
    const side = A.side ? await p.evaluate(() => { const v = window.__stillSide || null; if (v && v.uniF) { v.uni = v.uniF(); delete v.uniF; } return v; }) : null;
    await p.close();
    if (A.side) {
      if (!side || side.err || !side.depth) throw new Error(j.name + ': no side (a --side twin?) ' + (side && side.err || ''));
      const rle = [];
      for (let y = side.h - 1; y >= 0; y--) {   // (GL rows are bottom-up: written from the top)
        const r = []; let cur = false, n = 0;
        for (let x = 0; x < side.w; x++) { const land = side.depth[y * side.w + x] < SIDE_FAR; if (land === cur) n++; else { r.push(n); n = 1; cur = land; } }
        r.push(n); rle.push(r);
      }
      const c = side.cam, q = (v) => v.map((x) => +x.toFixed(6));
      if (!side.light || !side.grade || !side.uni || !side.uni['birds:paper']) throw new Error(j.name + ': the side has no light, grade or uniforms (the birds would draw unlit)');
      const g = (v) => (Array.isArray(v) ? v.map(g) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, g(x)])) : typeof v === 'number' ? +v.toPrecision(7) : v);
      fs.writeFileSync(path.join(OUT, j.name), JSON.stringify({ v: 1, cam: { pos: q(c.pos), f: q(c.f), r: q(c.r), u: q(c.u), roll: +c.roll.toFixed(6), pitch: +c.pitch.toFixed(6) }, w: side.w, h: side.h, rle, sky: side.sky, light: g(side.light), grade: g(side.grade), uni: g(side.uni) }));
      j.ms = Date.now() - ts; times.push(j.ms); drawn++;
      return;
    }
    if (s.sky !== j.sky || asked.indexOf('/assets/still/' + j.name) < 0) throw new Error(j.name + ': the page asked for ' + asked + ' (sky ' + s.sky + ')');
    fs.writeFileSync(pngOf(j), Buffer.from(s.png.split(',')[1], 'base64'));
    j.ms = Date.now() - ts; times.push(j.ms);
    if (logs.length) console.log(j.name + ': ' + logs.slice(0, 3).join(' | '));
    batch.push(j);
    if (batch.length === 32) { encs.push(encode(batch)); batch = []; }
    if (++drawn % 8 === 0) console.log(`bake-stills: ${drawn} of ${todoN} drawn, ${((Date.now() - tL) / drawn / 1000).toFixed(2)} s a still (${PROCS} at once)`);
  }
  async function pool(list) { let next = 0; await Promise.all(browsers.map(async (_, bi) => { while (next < list.length) await draw(bi, list[next++]); })); }
  try {
    if (A.same && !A.side) {
      // --same (2026-11-30): of a set's 2,304 stills 1,536 were distinct (dawn's the same bytes as day's, rain's as
      // sunset's). The canvas sees the hour only through its opening (the world reads the band, data-sky, once: the
      // skies that land on it, 222; test/unit/stills.mjs pins that), and the bake gives every band the same
      // data-sky-at. So for each opening k this draws every hour's cheapest still first (lo, 393x524, the probe),
      // and the hours whose probes are the same bytes have the same opening: their other stills are drawn once, for
      // the first of them, and the same bytes go under the others' names. Different probes: every still drawn.
      const PROBE = (j) => j.tier === 'lo' && j.shape === '393x524', probes = jobs.filter(PROBE), canon = {};
      await pool(probes);
      for (const k of new Set(jobs.map((j) => j.k))) {
        const seen = new Map();
        for (const sky of SKIES) {
          const p = probes.find((j) => j.k === k && j.sky === sky); if (!p) continue;
          const h = crypto.createHash('sha256').update(fs.readFileSync(pngOf(p))).digest('hex');
          if (seen.has(h)) canon[sky + ',' + k] = seen.get(h); else seen.set(h, sky);
        }
      }
      const todo = [];
      for (const j of jobs) if (!PROBE(j)) { const c = canon[j.sky + ',' + j.k]; if (c) same[j.name] = c + j.name.slice(j.sky.length); else todo.push(j); }
      const pairs = {}; for (const key of Object.keys(canon)) { const [sky] = key.split(','), c = canon[key]; pairs[sky + '=' + c] = (pairs[sky + '=' + c] || 0) + 1; }
      console.log(`bake-stills: --same: ${probes.length} probes; the same opening as an earlier hour: ${Object.entries(pairs).map(([p, n]) => p + ' (' + n + ' openings)').join(', ') || 'none'}; ${todo.length} more to draw, ${Object.keys(same).length} the same bytes`);
      todoN = probes.length + todo.length;
      await pool(todo);
    } else await pool(jobs);
    if (A.side) { const redo = sideRedo(); if (redo.length) { todoN += redo.length; jobs.push(...redo); await pool(redo); } }
  } finally { for (const b of browsers) await b.close(); }
  const tB = Date.now();
  if (batch.length) encs.push(encode(batch));
  await Promise.all(encs);
  // the same pictures under their other hours' names (each its own key; the bytes, and so the sha256, its canonical's)
  for (const [dup, c] of Object.entries(same)) {
    if (!MAN[c] || !fs.existsSync(path.join(OUT, c))) throw new Error(dup + ': its canonical ' + c + ' was not baked');
    fs.copyFileSync(path.join(OUT, c), path.join(OUT, dup));
    MAN[dup] = { key: jobs.find((x) => x.name === dup).key, sha: MAN[c].sha, same: c };
  }
  if (A.side) sideFinish();
  { const tmp = manPath + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(MAN, null, 1)); fs.renameSync(tmp, manPath); }
  const tE = Date.now(), med = times.slice().sort((a, b) => a - b)[times.length >> 1];
  console.log(`bake-stills: ${times.length} stills drawn (${Object.keys(same).length} more the same bytes) in ${((tE - t0) / 1000).toFixed(1)} s (${((tE - t0) / times.length / 1000).toFixed(2)} s a still in all, ${PROCS} at once): the launch ${((tL - t0) / 1000).toFixed(1)} s, ` +
    `the frames ${((tB - tL) / 1000).toFixed(1)} s (median ${(med / 1000).toFixed(2)} s a still), the last encodes ${((tE - tB) / 1000).toFixed(1)} s after`);
  report();
})().catch((e) => { console.error('bake-stills: ' + (e && e.stack || e)); process.exit(1); });

// --side: each sidecar drawn into bake.json; each other sky's view the same as its first sky's, else stop; every other
// tier and shape under every other sky: the first sky's view joined with that sky's light (sideJoin)
const SIDE_VIEW = ['uCam', 'uCamL', 'uCamR', 'uCamU', 'uCamF', 'uProj', 'uVP', 'uRes'];   // (the bird programs' uniforms of the view: the tier's and the shape's)
function sideView(o) { const u = {}; for (const p of Object.keys(o.uni || {})) { u[p] = {}; for (const n of SIDE_VIEW) if (n in o.uni[p]) u[p][n] = o.uni[p][n]; } return JSON.stringify([o.cam, o.w, o.h, o.rle, u]); }
function sideJoin(V, L) {   // (V's view, L's sky: in a sidecar's own order, so V joined with itself is V's bytes)
  const uni = {}; for (const p of Object.keys(L.uni)) { uni[p] = {}; for (const n of Object.keys(L.uni[p])) uni[p][n] = SIDE_VIEW.includes(n) && V.uni[p] && n in V.uni[p] ? V.uni[p][n] : L.uni[p][n]; }
  return JSON.stringify({ v: 1, cam: V.cam, w: V.w, h: V.h, rle: V.rle, sky: L.sky, light: L.light, grade: L.grade, uni });
}
// --side: each other sky's join at its last tier and shape against that window drawn; a sky whose join is not the
// draw has all its other windows drawn now (the browsers still open), and none joined
function sideRedo() {
  const out = [], rd = (n) => fs.readFileSync(path.join(OUT, n), 'utf8');
  if (TIERS.length * SHAPES.length < 2) return out;
  const m = A.shard ? /^(\d+)\/(\d+)$/.exec(String(A.shard)) : null, mine = (k) => !m || k % +m[2] === +m[1], lt = TIERS[TIERS.length - 1], ls = SHAPES[SHAPES.length - 1];
  for (const k of KS) if (mine(k)) for (const sky of SKIES) if (sky !== SIDE0) {
    const s0 = `${sky}-${k}-${TIERS[0]}-${SHAPES[0]}.side.json`, sl = `${sky}-${k}-${lt}-${ls}.side.json`, cl = SIDE0 + sl.slice(sky.length);
    if (sideJoin(JSON.parse(rd(cl)), JSON.parse(rd(s0))) === rd(sl)) continue;
    REDONE.add(sky + ',' + k); out.push(...(LATER[sky + ',' + k] || []));
  }
  if (REDONE.size) console.log(`bake-stills: --side: ${[...REDONE].join(', ')}: the join not the draw at the last window: every window drawn (${out.length} more)`);
  return out;
}
function sideFinish() {
  for (const j of jobs) MAN[j.name] = { key: j.key, sha: sha(path.join(OUT, j.name)) };
  const m = A.shard ? /^(\d+)\/(\d+)$/.exec(String(A.shard)) : null, mine = (k) => !m || k % +m[2] === +m[1];
  const rd = (n) => { if (!MAN[n] || !fs.existsSync(path.join(OUT, n))) throw new Error(n + ': its sidecar was not baked'); return JSON.parse(fs.readFileSync(path.join(OUT, n), 'utf8')); };
  let n = 0, checked = 0, redrawn = 0;
  for (const k of KS) if (mine(k)) for (const sky of SKIES) if (sky !== SIDE0) {
    const s0 = `${sky}-${k}-${TIERS[0]}-${SHAPES[0]}.side.json`, c0 = SIDE0 + s0.slice(sky.length), L = rd(s0);
    if (sideView(L) !== sideView(rd(c0))) throw new Error(s0 + ': its view not the same as ' + c0 + '\'s: a camera or land that depends on the sky (bake every sky\'s)');
    checked++;
    if (REDONE.has(sky + ',' + k)) { redrawn++; continue; }   // (every window drawn: none joined)
    for (const tier of TIERS) for (const shape of SHAPES) {
      if (tier === TIERS[0] && shape === SHAPES[0]) continue;
      if (tier === TIERS[TIERS.length - 1] && shape === SHAPES[SHAPES.length - 1]) continue;   // (drawn, and the same bytes as its join: sideRedo)
      const c = `${SIDE0}-${k}-${tier}-${shape}.side.json`, d = sky + c.slice(SIDE0.length);
      fs.writeFileSync(path.join(OUT, d), sideJoin(rd(c), L));
      MAN[d] = { key: crypto.createHash('sha256').update(MAN[c].key + MAN[s0].key).digest('hex'), sha: sha(path.join(OUT, d)), same: c, light: s0 }; n++;
    }
  }
  console.log(`bake-stills: --side: ${jobs.length} sidecars drawn, ${checked} other skies' views the same as the first sky's, ${n} joined (the first sky's view, that sky's light; each such sky's join the same bytes as its last window drawn), ${redrawn} skies drawn at every window (their join not the draw)`);
}

// --mesa: a headed Chromium on the virtual display, ANGLE on Mesa's llvmpipe (the gates' own flags but the backend's
// three), and its renderer read on a blank page before any still: anything but llvmpipe stops the bake
async function launchMesa() {
  if (!SOFT) throw new Error('--mesa goes with --soft (the hosted runner\'s Playwright)');
  if (!process.env.DISPLAY) throw new Error('--mesa: no DISPLAY (stills.yml runs it under xvfb-run)');
  const H = await import('../../.github/ci/harness.mjs'), pw = H.loadPlaywright(), env = Object.assign({}, process.env, { LIBGL_ALWAYS_SOFTWARE: '1', GALLIUM_DRIVER: 'llvmpipe' });
  const o = { headless: false, args: ['--use-gl=angle', '--use-angle=gl'].concat(H.SWIFTSHADER.slice(3)), env };
  if (process.env.CHROME_PATH) o.executablePath = process.env.CHROME_PATH;
  const b = await pw.chromium.launch(o), p = await b.newPage();
  const r = await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), e = g && g.getExtension('WEBGL_debug_renderer_info'); return g ? String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)) : 'no WebGL2'; });
  await p.close();
  if (!/llvmpipe/.test(r)) { await b.close(); throw new Error('--mesa: the renderer is ' + r + ' (want Mesa llvmpipe)'); }
  console.log('bake-stills: the renderer ' + r);
  return b;
}

function report() {
  let n = 0, bytes = 0; const by = {};
  for (const f of fs.readdirSync(OUT).filter((x) => x.endsWith('.avif'))) { const s = fs.statSync(path.join(OUT, f)).size, sh = f.replace(/^.*-(\d+x\d+)\.avif$/, '$1'); n++; bytes += s; (by[sh] = by[sh] || []).push(s); }
  console.log(`bake-stills: ${OUT}: ${n} stills, ${bytes} B in all` + Object.keys(by).sort().map((k) => `\n  ${k.padEnd(10)} ${String(by[k].length).padStart(5)}  largest ${Math.max(...by[k])} B  mean ${Math.round(by[k].reduce((a, b) => a + b, 0) / by[k].length)} B`).join(''));
}
