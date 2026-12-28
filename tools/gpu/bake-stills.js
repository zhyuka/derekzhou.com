'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { spawn } = require('child_process');
const SOFT = process.argv.includes('--soft'), MESA = process.argv.includes('--mesa');
const PW = SOFT ? null : require('./pw.js');
const A = {};
for (let i = 2; i < process.argv.length; i++) { const k = process.argv[i].replace(/^--/, ''), v = process.argv[i + 1]; if (v === undefined || v.startsWith('--')) A[k] = true; else { A[k] = v; i++; } }
if (!A.url || !A.twin || !A.out) { console.error('usage: bake-stills.js --url URL --twin DIR --out DIR [--n 16] [--skies ..] [--tiers hi,lo] [--shapes ..]'); process.exit(2); }
const HOURJS = fs.readFileSync(path.join(path.resolve(A.twin), 'hour.js'), 'utf8'), NM = /var N = (\d+),/.exec(HOURJS);
if (!NM) { console.error('bake-stills: no "var N = " in the hour script of the twin (the count of openings)'); process.exit(2); }
const N = +NM[1], OUT = path.resolve(A.out), PNG = path.resolve(A.png || path.join(OUT, '.png'));
const DAYR = { dawn: [5, 8], day: [8, 13], rain: [13, 16], sunset: [16, 19], dusk: [19, 21], night: [21, 29] };
const AT = A.at !== undefined ? +A.at : 0.5, SKYH = {};
for (const k in DAYR) SKYH[k] = DAYR[k][0] + AT * (DAYR[k][1] - DAYR[k][0]);
const SKIES = A.skies ? String(A.skies).split(',') : Object.keys(SKYH);
const TIERS = A.tiers ? String(A.tiers).split(',') : ['hi', 'lo'];
const ALL = ['393x861', '393x817', '393x770', '393x724', '393x676', '393x629', '393x524', '1080x1080', '1350x1080', '1728x1080', '1920x1080', '2268x1080'];
const SHAPES = A.shapes ? String(A.shapes).split(',') : ALL;
const KS = A.ks ? String(A.ks).split(',').map(Number) : Array.from({ length: N }, (_, i) => i);
const SIDE_FAR = 59000;
const ENC = { quality: 88, subsampling: '4:4:4', range: 'full', speed: 4 };
const GL = MESA ? 'llvmpipe' : SOFT ? 'swiftshader' : 'gpu';
const NOBIRDS = new RegExp('/(' + ['inkbirds', 'facetform', 'facetpose', 'wingmodel', 'model', 'labbird', 'birdwing'].join('|') + ')\\.js(\\?|$)');
const DT = 68267 / 4096, SETTLE = { t: 4000, extra: 0, quiet: 8, boot: 1 };
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(PNG, { recursive: true });

function win(shape, tier) {
  const [w, h] = shape.split('x').map(Number);
  if (tier === 'lo') { const s = 393 / Math.min(w, h); return [Math.round(w * s), Math.round(h * s), 3, true, 4, 'Mali-G57 MC2']; }
  return h > w ? [w, h, 3, true, 8, 'Apple GPU'] : [w, h, 1, false, 8, null];
}
function worldKey(dir) {
  const hs = crypto.createHash('sha256'), walk = (d, rel) => { for (const n of fs.readdirSync(d).sort()) { const p = path.join(d, n), r = rel ? rel + '/' + n : n; if (r === 'assets/still') continue; if (fs.statSync(p).isDirectory()) walk(p, r); else hs.update(r + '\0').update(fs.readFileSync(p)); } };
  walk(dir, ''); return hs.digest('hex');
}
function sha(f) { return crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'); }
const WK = worldKey(path.resolve(A.twin));
const manPath = path.join(OUT, 'bake.json'), MAN = fs.existsSync(manPath) ? JSON.parse(fs.readFileSync(manPath, 'utf8')) : {};
const jobs = [];
const SIDE0 = SKIES[0];
const LATER = {}, REDONE = new Set();
let NIDX = -1;
for (const sky of SKIES) for (const k of KS) for (const tier of TIERS) for (const shape of SHAPES) {
  NIDX++;
  const name = `${sky}-${k}-${tier}-${shape}.avif`, W = win(shape, tier);
  if (A.side) {
    const first = tier === TIERS[0] && shape === SHAPES[0], last = !first && tier === TIERS[TIERS.length - 1] && shape === SHAPES[SHAPES.length - 1];
    const check = sky !== SIDE0 && first;
    const sname = name.replace(/\.avif$/, '.side.json');
    const skey = crypto.createHash('sha256').update(JSON.stringify(['side', 2, WK, sky, SKYH[sky], k, N, tier, shape, W, SETTLE, GL])).digest('hex');
    const had = MAN[sname];
    if (!A.force && had && had.key === skey && fs.existsSync(path.join(OUT, sname))) continue;
    const j = { sky, k, tier, shape, name: sname, key: skey, W, idx: NIDX, check, last: sky !== SIDE0 && last };
    if (sky === SIDE0 || first || last) jobs.push(j); else (LATER[sky + ',' + k] ||= []).push(j);
    continue;
  }
  const key = crypto.createHash('sha256').update(JSON.stringify([WK, sky, k, N, tier, shape, W, ENC, SETTLE, SKYH[sky]].concat(GL === 'llvmpipe' ? [GL, 'no ink birds'] : []))).digest('hex');
  const had = MAN[name], hk = had && (typeof had === 'string' ? had : had.key);
  if (!A.force && hk === key && fs.existsSync(path.join(OUT, name))) { if (typeof had === 'string') MAN[name] = { key, sha: sha(path.join(OUT, name)) }; continue; }
  jobs.push({ sky, k, tier, shape, name, key, W, idx: NIDX });
}
if (A.shard) {
  const m = /^(\d+)\/(\d+)$/.exec(String(A.shard));
  if (!m || +m[1] >= +m[2]) { console.error('bake-stills: --shard I/N with 0 <= I < N'); process.exit(2); }
  const I = +m[1], NS = +m[2], all = jobs.splice(0, jobs.length);
  for (let i = 0; i < all.length; i++) if ((A.same || A.side ? all[i].k : all[i].idx) % NS === I) jobs.push(all[i]);
}
const PROCS = Math.max(1, Math.floor(+(A.procs || 1)) || 1);
const lim = A.limit ? +A.limit : jobs.length;
jobs.splice(lim);

const PAGE = require('./bake-page.js');
function init(j) { return PAGE.init(j, SETTLE, SKYH); }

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
    for (const j of batch) MAN[j.name] = { key: j.key, sha: sha(path.join(OUT, j.name)) };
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
      if (GL === 'llvmpipe' && !A.side) await ctx.route(NOBIRDS, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: '/* stills: no ink birds (never in a first frame) */' }));
    }
    const ts = Date.now(), p = await ctx.newPage(), logs = [];
    p.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) logs.push(m.text().slice(0, 200)); });
    await p.addInitScript(init(j));
    await p.goto(A.url, { waitUntil: 'load', timeout: 600000 });
    const asked = await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--still'));
    let f = -1, tot = 0;
    while (f < 0 && tot < 6000) { f = await p.evaluate(([m, dt]) => window.__B.until(m, dt), [200, DT]); tot += 200; }
    if (f < 0) throw new Error(j.name + ': never shown in 6000 frames ' + logs.join(' | '));
    const s = await p.evaluate(() => window.__B.shot());
    if (A.side) await p.evaluate(([n, dt]) => window.__B.step(n, dt), [2, DT]);
    const side = A.side ? await p.evaluate(() => { const v = window.__stillSide || null; if (v && v.uniF) { v.uni = v.uniF(); delete v.uniF; } return v; }) : null;
    await p.close();
    if (A.side) {
      if (!side || side.err || !side.depth) throw new Error(j.name + ': no side (a --side twin?) ' + (side && side.err || ''));
      const rle = [];
      for (let y = side.h - 1; y >= 0; y--) {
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

const SIDE_VIEW = ['uCam', 'uCamL', 'uCamR', 'uCamU', 'uCamF', 'uProj', 'uVP', 'uRes'];
function sideView(o) { const u = {}; for (const p of Object.keys(o.uni || {})) { u[p] = {}; for (const n of SIDE_VIEW) if (n in o.uni[p]) u[p][n] = o.uni[p][n]; } return JSON.stringify([o.cam, o.w, o.h, o.rle, u]); }
function sideJoin(V, L) {
  const uni = {}; for (const p of Object.keys(L.uni)) { uni[p] = {}; for (const n of Object.keys(L.uni[p])) uni[p][n] = SIDE_VIEW.includes(n) && V.uni[p] && n in V.uni[p] ? V.uni[p][n] : L.uni[p][n]; }
  return JSON.stringify({ v: 1, cam: V.cam, w: V.w, h: V.h, rle: V.rle, sky: L.sky, light: L.light, grade: L.grade, uni });
}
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
    if (REDONE.has(sky + ',' + k)) { redrawn++; continue; }
    for (const tier of TIERS) for (const shape of SHAPES) {
      if (tier === TIERS[0] && shape === SHAPES[0]) continue;
      if (tier === TIERS[TIERS.length - 1] && shape === SHAPES[SHAPES.length - 1]) continue;
      const c = `${SIDE0}-${k}-${tier}-${shape}.side.json`, d = sky + c.slice(SIDE0.length);
      fs.writeFileSync(path.join(OUT, d), sideJoin(rd(c), L));
      MAN[d] = { key: crypto.createHash('sha256').update(MAN[c].key + MAN[s0].key).digest('hex'), sha: sha(path.join(OUT, d)), same: c, light: s0 }; n++;
    }
  }
  console.log(`bake-stills: --side: ${jobs.length} sidecars drawn, ${checked} other skies' views the same as the first sky's, ${n} joined (the first sky's view, that sky's light; each such sky's join the same bytes as its last window drawn), ${redrawn} skies drawn at every window (their join not the draw)`);
}

async function launchMesa() {
  if (!SOFT) throw new Error('--mesa goes with --soft (the hosted runner\'s Playwright)');
  return PAGE.launchMesa('bake-stills');
}

function report() {
  let n = 0, bytes = 0; const by = {};
  for (const f of fs.readdirSync(OUT).filter((x) => x.endsWith('.avif'))) { const s = fs.statSync(path.join(OUT, f)).size, sh = f.replace(/^.*-(\d+x\d+)\.avif$/, '$1'); n++; bytes += s; (by[sh] = by[sh] || []).push(s); }
  console.log(`bake-stills: ${OUT}: ${n} stills, ${bytes} B in all` + Object.keys(by).sort().map((k) => `\n  ${k.padEnd(10)} ${String(by[k].length).padStart(5)}  largest ${Math.max(...by[k])} B  mean ${Math.round(by[k].reduce((a, b) => a + b, 0) / by[k].length)} B`).join(''));
}
