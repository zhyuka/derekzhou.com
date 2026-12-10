// flood.mjs: the Work link's flood (work-flood), measured in the gates' browser (harness.mjs: SwiftShader, the page's
// clock paused and stepped a frame at a time; no hook of the page). On the build:
//   node .github/ci/flood.mjs build/site [--vp 390x844x1] [--vp ...] [--part window|back|fall] [--gl llvmpipe]
// --gl llvmpipe (the CI lane, 2026-12-09, the hub's gate wall time): every page on Mesa's llvmpipe in place of
// SwiftShader, as the stills bake (tools/gpu/bake-stills.js --mesa): headed full Chromium on the virtual display (run it
// under xvfb-run; headless always falls back to SwiftShader), ANGLE on GL, the gates' other flags; both browsers, the
// flood page's and its twins', so every comparison is one renderer's against itself, and each browser's renderer read
// before any page: anything but llvmpipe stops the run. Unset: SwiftShader, as before.
// --part (the CI lane, 2026-12-09, the hub's gate wall time): one of its three passes alone, so the gate runs them on three
// runners side by side (one job of 29-37 min: the window's pass about 16, Back about 7, the fall-throughs about 6): window,
// the flood beside its twin and the twin's proof; back, the flood page alone to /work, then Back's ebb; fall, the
// fall-throughs and a lost context. Unset: all three, one after another, as before.
// Each window: a Work click while the world runs, frame by frame to /work, beside a twin page up to the hold (35 %
// paper, where the flood's page holds its world). The twin is the world with no birds at all (the rule's own text:
// nothing may ever be darker than the world without birds under it; the hub, 2026-12-02): the same seed and frames,
// its ink birds' and flood's scripts never answered (request interception, no hook of the page), and no click:
//   - the twin proved first, on every window: a third page, with its birds and no click, against the bird-less twin
//     over the same frames: 0 darker pixel-frames (the world's frames the same without the birds, and no ink bird ever
//     darker than the sky under it); else the twin is not trusted and the window fails;
//   - no darkening: no canvas pixel's luminance under the bird-less twin's, frame for frame, to the hold; a pixel whose
//     bird-less luminance is over the darkest bird facet's (a bird crossing the moon: a silhouette) not counted, but
//     printed, and each such pixel within the moon's footprint, else a failure;
//   - the cut: at the cover frame the page's paint is the paper (#fdfcf7: data-white, the canvas, the words and the
//     footer hidden) to /work's first paint;
//   - the world's scale (the owner, 2026-12-09, through the hub: the flood is made of the world's own birds; none nearer,
//     or larger in the window, than the world's own birds get): the flood's birds as it hands them to the ink birds'
//     pass (FLH.extra, 246), read by the gate's own init script (the world's handle, window.WORLD, watched as the page
//     makes it, and the flood's maker wrapped as the ink birds call it: nothing added to the page), with the live camera
//     of each hand-off: no bird in the window ever wider on it (its span at its distance) than the world's largest bird,
//     flWorldPx (a gull perched on the name); every bird one of the world's five kinds at k 1 or less;
//   - the flat share (the hub, 2026-12-10 02:38Z and 03:25Z): the same hand-offs, each with its live camera, replayed into
//     the ink birds' own pass in Node (tools/birds/sim.mjs, its B.extra: 246), each drawn bird 12 px or more measured on
//     its 46 drawn points (its extent across its long axis against its length; flat under a quarter), against the world's
//     own birds in flight measured the same way in the same run (6 natural scenes of 60 s at the window's size): the mean
//     over the flood's frames at most the world's + 10 points, and every frame of 5 birds or more at most the world's + 15
//     (BIRDS' measure, its flatness.mjs and flatworld.mjs, 2026-12-10);
//   - no flash: no 341 x 256 window of the page flashes more than three times within a second, a flash a pair of
//     opposing changes of 10 % or more (the darker under 0.8) over a quarter of its area at once (WCAG 2.3.1);
//   - the navigation: the link's own href (/work), by the cover frame's next few frames;
//   - the fall-throughs: reduced motion, no WebGL2 and a modified click are not held (defaultPrevented false);
//   - a lost context mid-flood: the paper at once, then /work;
//   - F2, the leap at the fingertip (the hub's ruling, 2026-12-03 08:36Z): the Work bird's top edge (the highest row of
//     two or more pixels brightened by over 90 in R+G+B against the frame before the click, in a box from 150 px above
//     the link to its foot, 40 px either side) at least 10 px above the link's centre by 50 ms and 24 px by 150 ms
//     (the last frame at or before each).
// Exit 1 on any failure. Frames at device scale 1 (SwiftShader's cost); the shader's geometry is in device px either way.
import { launch, openPage, DT, SWIFTSHADER, loadPlaywright } from './harness.mjs';
import { serve } from './serve.mjs';
import zlib from 'node:zlib';
import fs from 'node:fs';
import { frustum, loadFlood } from '../../tools/birds/flood-lib.mjs';
import { PAPER, PAPER_STEP } from './flood-paper.mjs';
// (a context closed while the harness's stylesheet route is still answering: its rejection is no failure of the flood)
process.on('unhandledRejection', (e) => { if (!/disposed|closed/i.test(String(e && e.message))) { console.log('::error::flood: ' + e); process.exit(1); } });

const args = process.argv.slice(2), SITE = args.find((a, i) => !a.startsWith('--') && !['--vp', '--part', '--gl'].includes(args[i - 1])) || 'build/site';
const PI = args.indexOf('--part'), PART = PI >= 0 ? args[PI + 1] : 'all';
if (!['all', 'window', 'back', 'fall'].includes(PART)) { console.log('::error::flood: --part ' + PART + ': window, back or fall'); process.exit(2); }
const RUN = (p) => PART === 'all' || PART === p;
const GI = args.indexOf('--gl'), GL = GI >= 0 ? args[GI + 1] : 'swiftshader';
if (!['swiftshader', 'llvmpipe'].includes(GL)) { console.log('::error::flood: --gl ' + GL + ': swiftshader or llvmpipe'); process.exit(2); }
const VPS = args.reduce((l, a, i) => (a === '--vp' ? l.concat([args[i + 1].split('x').map(Number)]) : l), []);
if (!VPS.length) VPS.push([390, 844, 1], [1024, 640, 1]);
const EPOCH = Date.UTC(2026, 10, 30, 18, 0), SEEDS = [12345];
const BIRDLESS = /\/(?:inkbirds|flood)(?:\.[0-9a-f]{8})?\.js(?:\?.*)?$/;   // (the twin's: the ink birds' and the flood's scripts, plain or hashed)
const FL = loadFlood();   // (the flood's plan code as it ships: flWorldPx, the world's largest bird)
/* the gate's own reading of the flood's hand-off (an init script, before the page's: no hook in the page): window.WORLD
   watched as the world makes it, the ink birds' floodWith on its birds wrapped as they set it, so the flood's maker is
   handed a handle whose extra (FLH.extra, 246) notes each call before passing it on: per call, the widest bird in the
   window (its span, B_SPAN x its kind's size x MODEL_K x k, at its distance along the live camera's axis, in device px)
   and any bird not of the world's kinds or over k 1 */
const FL_INIT = `(() => {
  const C = window.__ciFl = { fr: [], f: 0 }, KINDS = ['gull', 'goose', 'crow', 'ibis', 'heron'];
  function note(H, list, n) {
    const cam = H.HOST.camera(), VW = H.VW, fx = (VW.outW / 2) / VW.tanX, fy = (VW.outH / 2) / VW.tanY;
    let big = null, wrong = 0;
    for (let i = 0; i < n; i++) {
      const b = list[i], d = [b.p[0] - cam.pos[0], b.p[1] - cam.pos[1], b.p[2] - cam.pos[2]];
      if (KINDS.indexOf(b.kind) < 0 || !(b.k <= 1)) wrong++;
      const z = d[0] * cam.f[0] + d[1] * cam.f[1] + d[2] * cam.f[2]; if (!(z > 0.06)) continue;
      const sz = H.B_SPAN * H.SORTS[b.kind].size * H.MODEL_K * Math.min(1, b.k), L = fx * sz / z;
      const x = VW.outW / 2 + fx * (d[0] * cam.r[0] + d[1] * cam.r[1] + d[2] * cam.r[2]) / z, y = VW.outH / 2 + fy * (d[0] * cam.u[0] + d[1] * cam.u[1] + d[2] * cam.u[2]) / z;
      if (x < -L / 2 || x > VW.outW + L / 2 || y < -L / 2 || y > VW.outH + L / 2) continue;
      if (!big || L > big.L) big = { L, id: b.id, kind: b.kind, f: C.f };
    }
    const it = []; for (let i = 0; i < n; i++) { const b = list[i]; it.push({ id: b.id, kind: b.kind, k: b.k, p: [b.p[0], b.p[1], b.p[2]], v: [b.v[0], b.v[1], b.v[2]], bank: b.bank, pitch: b.pitch, beat: b.beat, flap: b.flap, fold: b.fold }); }
    const rc = (a) => [a[0], a[1], a[2]];
    C.fr.push({ n, big, wrong, cam: { pos: rc(cam.pos), f: rc(cam.f), r: rc(cam.r), u: rc(cam.u) }, it }); C.f++;
  }
  function wrapMk(mk) { return function (H) { const ex = H.extra; if (ex && !ex.__ci) { H.extra = function (list, n) { try { note(H, list, n); } catch (e) {} return ex(list, n); }; H.extra.__ci = 1; } return mk(H); }; }
  function watchBirds(b) {   // (flood.js after the ink birds: B.floodWith(make); before them: B.floodMake = make, called by them)
    if (!b || b.__ciW) return; b.__ciW = 1; let fw, fm;
    Object.defineProperty(b, 'floodWith', { configurable: true, get() { return fw && function (mk) { return fw(wrapMk(mk)); }; }, set(v) { fw = v; } });
    Object.defineProperty(b, 'floodMake', { configurable: true, get() { return fm; }, set(v) { fm = v && wrapMk(v); } });
  }
  let Wd; Object.defineProperty(window, 'WORLD', { configurable: true, get() { return Wd; }, set(v) { Wd = v; if (v) watchBirds(v.birds); } });
})();`;
const fails = [];
const fail = (m) => { fails.push(m); console.log('::error::flood: ' + m); };
/* the flat share (BIRDS' measure): a drawn bird's 46 points (s.D46, the pass's own) -> its height across its long axis
   (the points' principal axis) over its length */
function flatQ(D) {
  const n = D.length / 2; let mx = 0, my = 0; for (let j = 0; j < n; j++) { mx += D[2 * j]; my += D[2 * j + 1]; } mx /= n; my /= n;
  let sxx = 0, syy = 0, sxy = 0; for (let j = 0; j < n; j++) { const x = D[2 * j] - mx, y = D[2 * j + 1] - my; sxx += x * x; syy += y * y; sxy += x * y; }
  const a = 0.5 * Math.atan2(2 * sxy, sxx - syy), ca = Math.cos(a), sa = Math.sin(a); let l0 = 1e9, l1 = -1e9, h0 = 1e9, h1 = -1e9;
  for (let j = 0; j < n; j++) { const x = D[2 * j] - mx, y = D[2 * j + 1] - my, u = x * ca + y * sa, v = -x * sa + y * ca; l0 = Math.min(l0, u); l1 = Math.max(l1, u); h0 = Math.min(h0, v); h1 = Math.max(h1, v); }
  return (h1 - h0) / Math.max(l1 - l0, 1e-6);
}
async function flatSim(W, H) {
  const { makeSim, SIZES } = await import('../../tools/birds/sim.mjs'), { SCENES } = await import('../../test/birds-scenes.mjs'), size = `${W}x${H}`;
  if (!SIZES[size]) { const b = SIZES['960x600'], k = W / 960; SIZES[size] = { W, H, boxes: b.boxes.map((v) => v * k), nvb: b.nvb.slice() }; }
  return (seed) => { const sc = SCENES.natural(seed, size); sc.opt.dt = 1 / 60; sc.opt.draw = { data: null }; sc.opt.sky = 'afterglow'; return [sc, sc.opt]; };
}
async function flatWorld(W, H) {   // the world's own birds in flight, 12 px or more: the share flat
  const scene = await flatSim(W, H), { makeSim } = await import('../../tools/birds/sim.mjs'); let n = 0, f = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const [sc, opt] = scene(seed), sim = makeSim(opt); sc.setup(sim);
    for (let k = 0; k < 3600; k++) { sim.step(); if (k % 6) continue; const B = sim.B; if (!B) continue; const DF = B.DF();
      for (const b of B.BIRDS) { const s = b.s; if (!s || s.seenF !== DF || !s.D46 || b.st === 'perch' || s.spanPx < 12) continue; n++; if (flatQ(s.D46) < 0.25) f++; } }
  }
  return { n, share: f / Math.max(1, n) };
}
async function flatFlood(frs, W, H) {   // the flood's hand-offs replayed into the pass: per frame (5 drawn or more) and in all
  const scene = await flatSim(W, H), { makeSim } = await import('../../tools/birds/sim.mjs'), [sc, opt] = scene(7);
  opt.speed = 0; opt.yaw = 0; const sim = makeSim(opt); sc.setup(sim);
  const CAM = { pos: [0, 0, 0], f: [0, 0, 1], r: [-1, 0, 0], u: [0, 1, 0], pitch: 0, roll: 0, inCloud: 0, cover: 0 };
  sim.host.camera = () => CAM; sim.host.cameraStep = () => CAM;
  const per = []; let n = 0, f = 0;
  for (const L of frs) {
    if (!L.cam) continue;
    for (const k of ['pos', 'f', 'r', 'u']) for (let i = 0; i < 3; i++) CAM[k][i] = L.cam[k][i];
    if (sim.B) sim.B.extra(L.it, L.it.length);
    sim.step(); const B = sim.B; if (!B) continue; const DF = B.DF(); let fn = 0, ff = 0;
    for (let i = 0; i < B.EXT.n; i++) { const s = B.EXT.q[i].s; if (B.EXT.df !== DF || !s || s.seenF !== DF || !s.D46 || s.spanPx < 12) continue; fn++; if (flatQ(s.D46) < 0.25) ff++; }
    n += fn; f += ff; if (fn >= 5) per.push({ i: per.length, n: fn, share: ff / fn });
  }
  return { n, share: f / Math.max(1, n), per };
}

const srv = await serve(SITE);
async function mesa(extra) {   // (--gl llvmpipe: a headed full Chromium, ANGLE on Mesa's llvmpipe, its renderer read on a blank page)
  if (!process.env.DISPLAY) throw new Error('flood: --gl llvmpipe needs a display (run it under xvfb-run)');
  const env = Object.assign({}, process.env, { LIBGL_ALWAYS_SOFTWARE: '1', GALLIUM_DRIVER: 'llvmpipe' });
  const b = await loadPlaywright().chromium.launch(Object.assign({ headless: false, env, args: ['--use-gl=angle', '--use-angle=gl'].concat(SWIFTSHADER.filter((a) => !/^--use-(gl|angle)=|swiftshader/.test(a))) },
    extra, process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}));
  const p = await b.newPage(), r = await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), e = g && g.getExtension('WEBGL_debug_renderer_info'); return g ? String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)) : 'no WebGL2'; });
  await p.close();
  if (!/llvmpipe/.test(r)) { await b.close(); throw new Error('flood: --gl llvmpipe: the renderer is ' + r); }
  return [b, r];
}
const MESA = GL === 'llvmpipe' ? [await mesa({}), await mesa({ ignoreDefaultArgs: ['--disable-back-forward-cache'] })] : null;
if (MESA) console.log(`flood: every page on ${MESA[0][1]} (the twins' browser) and ${MESA[1][1]} (the flood page's)`);
const browser = MESA ? MESA[0][0] : await launch();
// (Back needs the back-forward cache, which Playwright turns off by default: its own browser, that default dropped)
// (and the full Chromium in its new headless mode where the gate installs it, PW_CORE: the headless shell keeps no such cache)
const bfBrowser = MESA ? MESA[1][0] : await loadPlaywright().chromium.launch(Object.assign({ args: SWIFTSHADER, headless: true, ignoreDefaultArgs: ['--disable-back-forward-cache'] },
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : process.env.PW_CORE ? { channel: 'chromium' } : {}));
const lum = (r, g, b) => { const f = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
/* The silhouette's bound (the hub, 2026-12-02 17:31Z, the owner's OK: a bird crossing the moon is a silhouette in front
   of a light, not a darkened background). A pixel whose bird-less luminance is above the darkest bird facet's is not
   counted: there no bird can be lighter than the sky. That luminance from the birds' own code: their night floor
   (GLOW_ENC, 230) less the facet's largest step down (birdTone, grade-glsl). Bounded: every pixel so excluded must lie
   within the moon's footprint (MOON_FOOT, 225) about the bird-less frame's brightest pixel, on the window's own
   frustum; else the window fails (some other sky got that bright) */
const SRC = (f) => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const GRAB = (f, re) => { const m = re.exec(SRC(f)); if (!m) throw new Error('flood.mjs: ' + re + ' not in ' + f); return Number(m[1]); };
const FLOOR_ENC = GRAB('src/birds/inkbirds/230-paper-every-bird-3d-cut.js', /var GLOW_ENC = ([0-9.]+)/);
const FACET_STEP = GRAB('src/birds/inkbirds/glsl/grade-glsl.glsl', /c \*= 1\.0 \+ ([0-9.]+) \* \(2\.0 \* fract/);
const MOON_FOOT = GRAB('src/world/225-night-sky-moon-path.js', /MOON_FOOT = ([0-9.]+)/);
const SIL = lum(...Array(3).fill(255 * FLOOR_ENC * (1 - FACET_STEP)));   // (the darkest bird facet's luminance)
/* one frame x against the bird-less twin b: [darker px, worst, first [x, y] (y up), excluded px, excluded outside the
   moon's footprint]; fr: the window's frustum */
function against(x, b, fr) {
  let n = 0, w = 0, at = null, ex = 0, out = 0, mi = -1, ml = -1;
  for (let i = 0; i < b.px.length; i += 4) { const l = lum(b.px[i], b.px[i + 1], b.px[i + 2]); if (l > ml) { ml = l; mi = i / 4; } }
  const cx = mi % b.w, cy = Math.floor(mi / b.w), R = Math.tan(MOON_FOOT * Math.PI / 180) * (b.h / 2) / fr.tanY;   // (the footprint's radius in px: the frustum's scale at the centre)
  for (let i = 0; i < x.px.length; i += 4) {
    const lx = lum(x.px[i], x.px[i + 1], x.px[i + 2]), lb = lum(b.px[i], b.px[i + 1], b.px[i + 2]);
    if (!(lx < lb - 1e-9)) continue;
    const px = (i / 4) % x.w, py = Math.floor(i / 4 / x.w);
    if (lb > SIL) { ex++; if (Math.hypot(px - cx, py - cy) > R) out++; continue; }
    n++; w = Math.max(w, lb - lx); if (!at) at = [px, py];
  }
  return [n, w, at, ex, out];
}

async function canvasPixels(arm) {   // the canvas read back (preserveDrawingBuffer: the harness's), every byte, carried as base64 (an Array of 1.3 M numbers a frame was 4 s of the job's 43 min a read: the hub, 2026-12-03 04:50Z)
  const r = await arm.page.evaluate(() => {
    const gl = window.__ci.gl; if (!gl) return null;
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let bin = ''; for (let i = 0; i < px.length; i += 0x8000) bin += String.fromCharCode.apply(null, px.subarray(i, i + 0x8000));
    return { w, h, b64: btoa(bin) };
  });
  return r && { w: r.w, h: r.h, px: new Uint8Array(Buffer.from(r.b64, 'base64')) };
}
function png(buf) {   // a screenshot decoded here (8-bit RGB or RGBA, not interlaced: Chromium's): { w, h, px RGBA }
  let o = 8, w = 0, h = 0, ct = 0; const idat = [];
  while (o < buf.length) {
    const n = buf.readUInt32BE(o), type = buf.toString('ascii', o + 4, o + 8), d = buf.subarray(o + 8, o + 8 + n);
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ct = d[9]; } else if (type === 'IDAT') idat.push(d); else if (type === 'IEND') break;
    o += 12 + n;
  }
  const bpp = ct === 6 ? 4 : 3, raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * bpp, out = new Uint8Array(w * h * 4);
  let prev = new Uint8Array(stride), cur = new Uint8Array(stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0, x = line[i];
      let v;
      if (f === 0) v = x; else if (f === 1) v = x + a; else if (f === 2) v = x + b; else if (f === 3) v = x + ((a + b) >> 1);
      else { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v = x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c); }
      cur[i] = v & 255;
    }
    for (let x = 0; x < w; x++) { const j = (y * w + x) * 4; out[j] = cur[x * bpp]; out[j + 1] = cur[x * bpp + 1]; out[j + 2] = cur[x * bpp + 2]; out[j + 3] = bpp === 4 ? cur[x * bpp + 3] : 255; }
    const t = prev; prev = cur; cur = t;
  }
  return { w, h, px: out };
}
let SHOTN = 0;
async function rawShot(arm) {
  const b = await arm.page.screenshot({ type: 'png' });
  if (process.env.FLOOD_SHOTS) (await import('node:fs')).writeFileSync(`${process.env.FLOOD_SHOTS}/s${String(SHOTN++).padStart(3, '0')}.png`, b);   // (FLOOD_SHOTS=dir: every frame kept, to look at)
  return png(b);
}
function leapTop(a, b, lk, cssW) {   // F2: the top edge of what brightened above the link (b against a), in CSS px above its centre; null if none
  const k = b.w / cssW, x0 = Math.max(0, Math.floor((lk.l - 40) * k)), x1 = Math.min(b.w, Math.ceil((lk.r + 40) * k)), y0 = Math.max(0, Math.floor((lk.t - 150) * k)), y1 = Math.min(b.h, Math.ceil(lk.b * k));
  for (let y = y0; y < y1; y++) {
    let n = 0; for (let x = x0; x < x1; x++) { const i = (y * b.w + x) * 4; if (b.px[i] + b.px[i + 1] + b.px[i + 2] - a.px[i] - a.px[i + 1] - a.px[i + 2] > 90) n++; }
    if (n >= 2) return (lk.t + lk.b) / 2 - y / k;
  }
  return null;
}
async function step(arm) { await arm.page.clock.runFor(DT); arm.frames++; }
async function toShown(arm, extra) {   // to the arm's own show, then extra frames (twins compare frames after the show)
  for (let i = 0; i < 2500; i++) { await step(arm); if (await arm.page.evaluate(() => document.querySelector('canvas.sky')?.classList.contains('on'))) break; }
  arm.shownAt = arm.frames;
  for (let i = 0; i < extra; i++) await step(arm);
}
async function held(arm, mods = {}) {   // a synthetic primary click on #work-link: was it held?
  return arm.page.evaluate((m) => {
    const a = document.getElementById('work-link'); if (!a) return 'no link';
    const e = new MouseEvent('click', Object.assign({ bubbles: true, cancelable: true, button: 0, view: window }, m));
    a.dispatchEvent(e); return e.defaultPrevented;
  }, mods);
}

for (const vp of VPS) {
  const tag = vp.join('x'), WIN = RUN('window');
  // ---------------------------------------------------------------- the flood beside its twin
  if (WIN || RUN('back')) {   // (back alone: the flood page alone, to /work and back; its twins and frames are window's)
  const A = await openPage(bfBrowser, srv.url, { vp, epoch: EPOCH, seeds: SEEDS, init: WIN ? FL_INIT : null });
  const B = WIN ? await openPage(browser, srv.url, { vp, epoch: EPOCH, seeds: SEEDS, block: BIRDLESS }) : null;   // (the twin: the world without birds)
  const V = WIN ? await openPage(browser, srv.url, { vp, epoch: EPOCH, seeds: SEEDS }) : null;   // (the twin's proof: the page with its birds, no click)
  await toShown(A, 90); if (WIN) { await toShown(B, 90); await toShown(V, 90); }
  let nav = -1, cover = null; A.page.on('framenavigated', (f) => { if (f === A.page.mainFrame() && nav < 0) nav = A.frames; });
  /* the cover frame, read in its own task: when data-white is set (the hand-off, then the link's click()), the canvas
     read back and the page's computed paint, before the navigation can take the page away; told over the console */
  A.page.on('console', (m) => { const t = m.text(); if (t.startsWith('flood-cover ')) cover = JSON.parse(t.slice(12)); });
  await A.page.evaluate(([P, S]) => {   // (P, S: flood-paper.mjs's paper and its one step per channel)
    new MutationObserver(() => {
      const r = document.documentElement; if (!r.hasAttribute('data-white')) return;
      const gl = window.__ci.gl, w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const near = (i) => Math.abs(px[i] - P[0]) <= S && Math.abs(px[i + 1] - P[1]) <= S && Math.abs(px[i + 2] - P[2]) <= S;
      let bad = 0; for (let i = 0; i < px.length; i += 4) if (!near(i)) bad++;
      const vis = (q) => { const e = document.querySelector(q); return e ? getComputedStyle(e).visibility : 'none'; };
      console.log('flood-cover ' + JSON.stringify({ bad, px: w * h, canvas: vis('canvas.sky'), main: vis('main'), footer: vis('footer'),
        bg: getComputedStyle(document.body).backgroundColor, root: getComputedStyle(r).backgroundColor, t: performance.now() }));
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-white'] });
  }, [PAPER, PAPER_STEP]);
  await A.ctx.unrouteAll({ behavior: 'ignoreErrors' });   // (request interception keeps a page out of the back-forward cache: off, the page loaded)
  const clickAt = A.frames;
  const lkr = await A.page.evaluate(() => { const r = document.getElementById('work-link')?.getBoundingClientRect(); return r ? { l: r.left, r: r.right, t: r.top, b: r.bottom } : null; });
  const pre = WIN ? await rawShot(A).catch(() => null) : null, f2 = [];   // (F2: the frame before the click; per frame after it, the top edge's height above the link's centre)
  if (await held(A) !== true) { fail(`${tag}: a plain Work click was not held (the world running)`); continue; }
  const flash = [];   // per frame: the page's luminance, on a grid of 4 px
  let darker = 0, worst = 0, frame = 0, vDark = 0, vWorst = 0, vAt = null, exA = 0, exV = 0, outA = 0, outV = 0;
  const FR = frustum(vp[0], vp[1]);
  const scl = { fr: [] };   // (the world's scale: the flood's hand-offs, taken out of the page each frame, before the navigation takes it)
  const drain = async () => { if (!WIN) return; const g = await A.page.evaluate(() => { const C = window.__ciFl; if (!C) return null; const o = C.fr; C.fr = []; return o; }).catch(() => null); if (g) scl.fr.push(...g); };
  for (; frame < 140 && nav < 0; frame++) {
    await step(A);
    if (nav < 0) await drain();
    const t = frame * DT;
    if (WIN && t < 900) {   // up to the hold (the plan's, past 1 s on every window): per pixel against the twin
      await step(B); await step(V);
      const a = await canvasPixels(A), b = await canvasPixels(B), c = await canvasPixels(V);
      if (a && b && a.w === b.w) { const r = against(a, b, FR); darker += r[0]; worst = Math.max(worst, r[1]); exA += r[3]; outA += r[4]; }
      if (c && b && c.w === b.w) { const r = against(c, b, FR); vDark += r[0]; vWorst = Math.max(vWorst, r[1]); if (r[2] && !vAt) vAt = [frame, r[2][0], c.h - 1 - r[2][1]]; exV += r[3]; outV += r[4]; }
    }
    if (cover || nav >= 0) break;
    if (!WIN) continue;
    const sh = await rawShot(A).catch(() => null);
    if (!sh) break;
    if (pre && lkr && (frame + 1) * DT <= 150) f2.push([(frame + 1) * DT, leapTop(pre, sh, lkr, vp[0])]);
    const g = []; for (let y = 0; y < sh.h; y += 4) for (let x = 0; x < sh.w; x += 4) { const i = (y * sh.w + x) * 4; g.push(lum(sh.px[i], sh.px[i + 1], sh.px[i + 2])); }
    flash.push({ w: Math.ceil(sh.w / 4), h: Math.ceil(sh.h / 4), g });
  }
  for (let i = 0; i < 60 && nav < 0; i++) { await step(A).catch(() => {}); await new Promise((ok) => setTimeout(ok, 20)); }
  if (WIN) {
  console.log(`flood ${tag}: the twin's proof (birds, no click, against the bird-less twin): ${vDark} darker pixel-frames` + (vDark ? ` (worst ${vWorst.toFixed(4)}, first at frame ${vAt[0]}, px ${vAt[1]},${vAt[2]})` : '') +
    `; silhouettes not counted (bird-less luminance over ${SIL.toFixed(4)}, the darkest facet's): ${exV} in the proof, ${exA} in the flood; outside the moon's footprint: ${outV + outA}`);
  if (outV + outA) fail(`${tag}: ${outV + outA} pixel-frames excluded as silhouettes lie outside the moon's footprint (${MOON_FOOT} deg about the twin's brightest pixel): some other sky got that bright`);
  if (vDark) fail(`${tag}: the bird-less twin not proved: the page with its birds and no click is darker than it in ${vDark} pixel-frames (worst ${vWorst.toFixed(4)}, first at frame ${vAt[0]}, px ${vAt[1]},${vAt[2]})`);
  else if (darker) fail(`${tag}: ${darker} pixel-frames darker than the world without birds before the hold (worst ${worst.toFixed(4)} in luminance)`);
  const P = 'rgb(253, 252, 247)';
  if (!cover) fail(`${tag}: no cover frame (data-white never set)`);
  else if (cover.canvas !== 'hidden' || cover.main !== 'hidden' || cover.footer !== 'hidden' || cover.bg !== P || cover.root !== P)
    fail(`${tag}: the cover frame is not all paper: ${JSON.stringify(cover)}`);
  {   // the world's scale: every flood bird as the flood handed it to the ink birds' pass, against the world's largest bird
    const dpr = vp[2] || 1, W = vp[0] * dpr, H = vp[1] * dpr, wpx = FL.flWorldPx({ W, H, dpr });
    let big = null, calls = 0, items = 0, wrong = 0;
    if (!scl.fr.length) fail(`${tag}: the world's scale not measured (no hand-off of the flood's birds seen)`);
    else {
      for (const d of scl.fr) {
        calls++; items += d.n; wrong += d.wrong;
        if (d.big && (!big || d.big.L > big.L)) big = d.big;
      }
      console.log(`flood ${tag}: the world's scale: ${calls} hand-offs, ${items} bird-frames, the widest flood bird ${big ? (big.L / dpr).toFixed(1) + ' px (bird ' + big.id + ', ' + big.kind + ', at frame ' + big.f + ')' : 'none in the window'}; the world's largest ${(wpx / dpr).toFixed(1)} px`);
      if (big && big.L > wpx) fail(`${tag}: a flood bird ${(big.L / dpr).toFixed(1)} px wide (bird ${big.id}, ${big.kind}), over the world's largest bird (${(wpx / dpr).toFixed(1)} px)`);
      if (wrong) fail(`${tag}: ${wrong} flood bird-frames not one of the world's kinds at k 1 or less`);
    }
  }
  if (scl.fr.length) {   // the flat share: the hand-offs replayed into the ink birds' pass, against the world's own birds
    const dpr = vp[2] || 1, W = vp[0] * dpr, H = vp[1] * dpr, wd = await flatWorld(W, H), fl = await flatFlood(scl.fr, W, H);
    const worst = fl.per.reduce((m, p) => (p.share > m.share ? p : m), { share: 0, n: 0, i: -1 }), over = fl.per.filter((p) => p.share > wd.share + 0.15);
    console.log(`flood ${tag}: the flat share: the flood ${(100 * fl.share).toFixed(1)} % of ${fl.n} bird-frames drawn (the bar ${(100 * (wd.share + 0.1)).toFixed(1)}), the worst frame ${(100 * worst.share).toFixed(1)} % (${worst.n} drawn; the bar ${(100 * (wd.share + 0.15)).toFixed(1)}); the world's own ${(100 * wd.share).toFixed(1)} % of ${wd.n}`);
    if (!fl.n) fail(`${tag}: the flat share not measured (no flood bird drawn in the replay)`);
    else {
      if (fl.share > wd.share + 0.1) fail(`${tag}: the flood ${(100 * fl.share).toFixed(1)} % flat, over the world's own ${(100 * wd.share).toFixed(1)} % + 10`);
      if (over.length) fail(`${tag}: ${over.length} frames over the world's own + 15 flat (worst ${(100 * worst.share).toFixed(1)} %)`);
    }
  }
  if (nav < 0 || !/\/work$/.test(new URL(A.page.url()).pathname)) fail(`${tag}: no navigation to /work (at ${A.page.url()})`);
  // the flash counter: for each 341 x 256 window (in 4 px cells), the share of cells with a rise and a fall within a second
  let flashes = 0;
  if (flash.length) {
    const { w, h } = flash[0], cw = Math.ceil(341 / 4), ch = Math.ceil(256 / 4), per = Math.round(1000 / DT);
    for (let wy = 0; wy + ch <= h || wy === 0; wy += Math.max(1, ch >> 1)) {
      for (let wx = 0; wx + cw <= w || wx === 0; wx += Math.max(1, cw >> 1)) {
        // WCAG 2.3.1's general flash, as its analysers measure it: a transition of the region where over a quarter of its
        // area changes together, in one frame, by 10 % or more in relative luminance (the darker under 0.8); a flash a
        // pair of opposing transitions; the region fails at more than three flashes within one second
        const ev = [];
        for (let f = 1; f < flash.length; f++) {
          let up = 0, dn = 0, cells = 0;
          for (let y = wy; y < Math.min(h, wy + ch); y++) for (let x = wx; x < Math.min(w, wx + cw); x++) {
            cells++; const k = y * w + x, p = flash[f - 1].g[k], q = flash[f].g[k];
            if (Math.abs(q - p) >= 0.1 && Math.min(p, q) < 0.8) { if (q > p) up++; else dn++; }
          }
          if (up > 0.25 * cells) ev.push([f, 1]); else if (dn > 0.25 * cells) ev.push([f, -1]);
        }
        let most = 0;
        for (let i = 0; i < ev.length; i++) { let c = 0; for (let j = i + 1; j < ev.length && ev[j][0] < ev[i][0] + per; j++) if (ev[j][1] !== ev[j - 1][1]) c++; most = Math.max(most, (c + 1) >> 1); }
        const n = most > 3 ? 1 : 0, all = 1;
        if (n) { flashes++; if (flashes <= 3) console.log(`  flash window at ${wx * 4},${wy * 4} px: ${most} flashes in a second`); }
        if (wx + cw >= w) break;
      }
      if (wy + ch >= h) break;
    }
  }
  {   // F2: the leap at the fingertip
    const at = (ms) => f2.filter((e) => e[0] <= ms).pop(), a = at(50), c = at(150), fmt = (e) => (e ? `${e[1] === null ? 'none' : e[1].toFixed(0) + ' px'} at ${e[0]} ms` : 'no frame');
    console.log(`flood ${tag}: F2, the Work bird's top edge above the link's centre: ${fmt(a)} (want 10 px), ${fmt(c)} (want 24 px)`);
    if (!pre || !lkr) fail(`${tag}: F2 not measured (no frame before the click, or no link)`);
    else if (!a || a[1] === null || a[1] < 10 || !c || c[1] === null || c[1] < 24) fail(`${tag}: F2: the Work bird's top edge ${fmt(a)}, ${fmt(c)}: want 10 px above the link's centre by 50 ms and 24 px by 150 ms`);
  }
  if (flashes) fail(`${tag}: ${flashes} windows of 341 x 256 flashing more than three times a second (a quarter of their area at once)`);
  if (A.logs.length) fail(`${tag}: console errors or CSP: ${A.logs.slice(0, 3).join(' | ')}`);
  console.log(`flood ${tag}: the cut after ${frame} frames (${frame * DT} ms), the page's paint ${cover ? cover.bg : '?'} (the canvas hidden: ${cover ? cover.canvas : '?'}), /work at frame ${nav - clickAt} after the click; darker ${darker}, flashes ${flashes}`);
  } else {   // (back alone: the flood page alone, its click to /work, which Back comes home from)
    if (nav < 0 || !/\/work$/.test(new URL(A.page.url()).pathname)) fail(`${tag}: Back: no navigation to /work to come back from (at ${A.page.url()})`);
    if (A.logs.length) fail(`${tag}: console errors or CSP: ${A.logs.slice(0, 3).join(' | ')}`);
    console.log(`flood ${tag}: the flood page alone to /work, at frame ${nav - clickAt} after the click`);
  }
  // ---------------------------------------------------------------- Back: the page from the back-forward cache, the ebb
  if (RUN('back') && nav >= 0) {
    for (let i = 0; i < 10; i++) await step(A).catch(() => {});
    const back = A.page.goBack({ waitUntil: 'commit' }).catch(() => null);
    for (let i = 0; i < 20; i++) { await new Promise((ok) => setTimeout(ok, 50)); await step(A).catch(() => {}); }
    await back;
    const r = await A.page.evaluate(() => {
      const n = performance.getEntriesByType('navigation')[0];
      return { url: location.pathname, type: n ? n.type : '?', restored: n ? n.notRestoredReasons : 'none', white: document.documentElement.hasAttribute('data-white'), gl: !!(window.__ci && window.__ci.gl) };
    }).catch((e) => ({ err: String(e) }));
    console.log(`flood ${tag}: Back: ${JSON.stringify(r)}`);
    if (r.url !== '/') fail(`${tag}: Back did not come home (${JSON.stringify(r)})`);
    else if (!r.gl) fail(`${tag}: Back did not restore the page from the back-forward cache (${JSON.stringify(r)})`);
    else {
      // the name clear by 150 ms of the ebb and every flood bird gone by 3,000 ms: the canvas's paper (flood-paper.mjs's bound), counted
      const paperIn = async (box) => A.page.evaluate(([bx, P, S]) => {
        const gl = window.__ci.gl, w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4), k = w / innerWidth;
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
        const e = bx ? document.querySelector(bx).getBoundingClientRect() : { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
        const near = (i) => Math.abs(px[i] - P[0]) <= S && Math.abs(px[i + 1] - P[1]) <= S && Math.abs(px[i + 2] - P[2]) <= S;
        let n = 0, all = 0;
        for (let y = Math.floor(e.top * k); y < Math.min(h, e.bottom * k); y++) for (let x = Math.floor(e.left * k); x < Math.min(w, e.right * k); x++) {
          const i = ((h - 1 - y) * w + x) * 4; all++; if (near(i)) n++;
        }
        return { n, all };
      }, [box, PAPER, PAPER_STEP]);
      if (r.white) fail(`${tag}: Back: the page's paper still up after the ebb's first frames`);
      for (let i = 0; i < 10; i++) await step(A);   // (150 ms of the ebb, its first frames counted above at most)
      const nm = await paperIn('h1.name');
      if (nm.n > 0.02 * nm.all) fail(`${tag}: Back: the name not clear by 150 ms of the ebb (${nm.n} of ${nm.all} px the paper)`);
      for (let i = 0; i < 190; i++) await step(A);
      const all = await paperIn(null);
      if (all.n > 0.005 * all.all) fail(`${tag}: Back: flood birds still in view at 3,000 ms (${all.n} of ${all.all} px the paper)`);
      console.log(`flood ${tag}: Back restored from the cache (${JSON.stringify(r.restored)}); the name ${nm.n} px paper at 150 ms; ${all.n} px at 3,000 ms`);
    }
  }
  await A.ctx.close(); if (WIN) { await B.ctx.close(); await V.ctx.close(); }
  }

  // ---------------------------------------------------------------- the fall-throughs and a lost context
  if (RUN('fall')) {
  for (const [what, o, mods] of [['reduced motion', { reducedMotion: 'reduce' }, {}], ['no WebGL2', { nowebgl: true }, {}], ['a ctrl-click', {}, { ctrlKey: true }], ['a middle click', {}, { button: 1 }]]) {
    const C = await openPage(browser, srv.url, Object.assign({ vp, epoch: EPOCH, seeds: SEEDS }, o));
    await toShown(C, 30);
    const r = await held(C, mods);
    if (r !== false) fail(`${tag}: ${what}: the click was held (${r})`);
    await C.ctx.close();
  }
  const L = await openPage(browser, srv.url, { vp, epoch: EPOCH, seeds: SEEDS });
  await toShown(L, 90);
  let lnav = -1; L.page.on('framenavigated', (f) => { if (f === L.page.mainFrame() && lnav < 0) lnav = L.frames; });
  if (await held(L) === true) {
    for (let i = 0; i < 20; i++) await step(L);
    const at = L.frames;
    await L.page.evaluate(() => window.__ci.gl.getExtension('WEBGL_lose_context').loseContext());
    for (let i = 0; i < 10 && lnav < 0; i++) await step(L).catch(() => {});
    if (lnav < 0 || lnav - at > 3) fail(`${tag}: a lost context mid-flood did not cut to /work within 3 frames (${lnav < 0 ? 'never' : lnav - at})`);
  } else fail(`${tag}: the lost-context run's click was not held`);
  await L.ctx.close();
  }
}
await browser.close(); await bfBrowser.close(); await srv.close();
if (fails.length) { console.log(`flood: ${fails.length} failure(s)`); process.exit(1); }
console.log(PART === 'all' ? 'flood: the flood only whitens, covers, does not flash, falls through and cuts as it should'
  : 'flood: ' + { window: 'the flood only whitens, covers and does not flash, its twin proved', back: 'Back ebbs as it should', fall: 'the flood falls through and cuts as it should' }[PART] + ' (--part ' + PART + ')');
