import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '../.github/ci/serve.mjs';
import { loadPlaywright } from '../.github/ci/harness.mjs';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), SITE = path.resolve(args.find((a) => !a.startsWith('--')) || path.join(ROOT, 'build', 'site'));
const TOL = 2;
const SRC = path.join(ROOT, 'src', 'world', '226-moonlit-stay.js'), GOLD = path.join(ROOT, 'test', 'golden', 'still-words.json');
const src = fs.readFileSync(SRC, 'utf8'), RE = /var STILL_WORDS = (\{.*?\});/, m = RE.exec(src), mm = /var STILL_MIN = (\{.*?\});/.exec(src);
if (!m || !mm) { console.error('still-words: no "var STILL_WORDS = {...};" or "var STILL_MIN = {...};" in ' + path.relative(ROOT, SRC)); process.exit(1); }
const MIN = JSON.parse(mm[1]);

const r1 = (v) => Math.round(v * 10) / 10;
async function boxes(b, url, w, h, dpr, mobile) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: mobile, hasTouch: mobile, javaScriptEnabled: false, locale: 'en-US' });
  const page = await ctx.newPage();
  await ctx.route(/\.css(\?.*)?$/, async (route) => { const r = await route.fetch(); route.fulfill({ response: r, body: (await r.text()).replace(/font-display:\s*optional/g, 'font-display: block') + '\nnoscript{display:none}' }); });
  await page.goto(url, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready.then(() => true));
  const out = await page.evaluate(() => {
    const box = (el) => { if (!el) return [0, 0, 0, 0]; const q = el.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom]; };
    const h1 = document.querySelector('h1'), svg = h1 && h1.querySelector('svg'), p = svg && svg.querySelector('path');
    let name = box(h1);
    if (p) { const vb = svg.viewBox.baseVal, r = svg.getBoundingClientRect(), bb = p.getBBox(), sc = Math.min(r.width / vb.width, r.height / vb.height), ox = r.left + (r.width - vb.width * sc) / 2, oy = r.top + (r.height - vb.height * sc) / 2;
      name = [ox + (bb.x - vb.x) * sc, oy + (bb.y - vb.y) * sc, ox + (bb.x + bb.width - vb.x) * sc, oy + (bb.y + bb.height - vb.y) * sc]; }
    const links = document.querySelectorAll('footer a');
    return [name, box(document.querySelector('.words')), box(document.querySelector('.credit')), box(links[0]), box(links[1]), box(links[2])];
  });
  await ctx.close();
  return out;
}

const ASM = fs.mkdtempSync(path.join(os.tmpdir(), 'still-words-'));
process.on('exit', () => fs.rmSync(ASM, { recursive: true, force: true }));
execFileSync(process.execPath, [path.join(ROOT, 'tools', 'parts.mjs'), 'assemble', path.join(ROOT, 'src'), ASM], { stdio: ['ignore', 'ignore', 'pipe'] });
const WORLD = fs.readFileSync(path.join(ASM, 'world.js'), 'utf8');
const piece = (a, b) => { const i = WORLD.indexOf(a), j = WORLD.indexOf(b, i + a.length); if (i < 0 || j < 0) { console.error('still-words: no ' + JSON.stringify(a) + ' in the world'); process.exit(1); } return WORLD.slice(i, j); };
const CAM = vm.runInThisContext('(function () { var DEG = Math.PI / 180, CAMUP = ' + /var CAMUP = ([\d.]+);/.exec(WORLD)[1] + ', FOV_LONG = ' + /var FOV_LONG = ([\d.]+);/.exec(WORLD)[1] +
  '; function smooth(a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); } function lerp(a, b, t) { return a + (b - a) * t; }\n' +
  piece('  function frustumFor(', '  function setFrustum(') + piece('  function stillView(', '\n  }\n') + '\n  }\n' + piece('  var MRD = Math.PI', '  function mrSamples(') + ' return { stillView, mrCam, mrPix, mrProj }; })')();
const FRAME = JSON.parse(/frame: (\[[\d., ]+\])/.exec(WORLD)[1]);
const BARS = [[360, 724, 780], [375, 553, 647], [375, 629, 762], [390, 664, 797], [393, 659, 793], [393, 795, 851], [402, 650, 812], [402, 650, 874], [412, 859, 915], [414, 715, 828], [428, 746, 879], [430, 739, 873], [440, 760, 894], [440, 760, 956]];
const PICK = [['1000/2080', '393x861'], ['1000/1960', '393x817'], ['1000/1893', '393x770'], ['1000/1840', '393x724'], ['1000/1720', '393x676'], ['1000/1600', '393x629'], ['1000/1333', '393x524']];
const pickOf = (a) => { for (const [q, sh] of PICK) { const [x, y] = q.split('/').map(Number); if (a <= x / y) return sh; } return null; };
function barsOf(key) {
  const sh = key.split('-')[1], [sw, sh2] = MIN[key];
  return BARS.filter(([W, , Hl]) => pickOf(W / Hl) === sh && W >= sw - 0.5 && Hl >= sh2 - 0.5);
}
function frameOf(key) { const [tier, sh] = key.split('-'), [w, h] = sh.split('x').map(Number), s = tier === 'lo' ? 393 / Math.min(w, h) : 1; return [Math.round(w * s), Math.round(h * s)]; }
function coverIn(key, W, H) { const [bw, bh] = frameOf(key), c = Math.max(W / bw, H / bh), ox = (W - bw * c) / 2, oy = (H - bh * c) / 2; return (q) => [(q[0] - ox) / c, (q[1] - oy) / c, (q[2] - ox) / c, (q[3] - oy) / c]; }
function ownIn(key, W, H) {
  const [bw, bh] = frameOf(key), vS = CAM.stillView(bw, bh, FRAME, {}), vL = CAM.stillView(W, H, FRAME, {});
  const CS = CAM.mrCam(0, vS.pN), CL = CAM.mrCam(0, vL.pN), IS = { W: bw, H: bh, tanX: vS.tanX, tanY: vS.tanY }, IL = { W, H, tanX: vL.tanX, tanY: vL.tanY };
  return (q) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of [[q[0], q[1]], [q[2], q[1]], [q[0], q[3]], [q[2], q[3]]]) { const p = CAM.mrProj(CS, IS, CAM.mrPix(CL, IL, x, y)); const px = (p[0] + 1) / 2 * bw, py = (1 - p[1]) / 2 * bh; x0 = Math.min(x0, px); y0 = Math.min(y0, py); x1 = Math.max(x1, px); y1 = Math.max(y1, py); }
    return [x0, y0, x1, y1]; };
}
function union(key, A, S, min, bars) {
  const [sw, sh2] = min, L = [[S, coverIn(key, sw, sh2)]];
  for (const [W, , Hl, shown, hidden] of bars || []) { const cv = coverIn(key, W, Hl), ow = ownIn(key, W, Hl); L.push([shown, cv], [hidden, cv], [shown, ow], [hidden, ow]); }
  return A.map((B, i) => { const u = B.slice(); for (const [X, f] of L) { const M = f(X[i]); u[0] = Math.min(u[0], M[0]); u[1] = Math.min(u[1], M[1]); u[2] = Math.max(u[2], M[2]); u[3] = Math.max(u[3], M[3]); } return u.map(r1); });
}
const SHAPES = ['393x861', '393x817', '393x770', '393x724', '393x676', '393x629', '393x524', '1080x1080', '1350x1080', '1728x1080', '1920x1080', '2268x1080'];
const srv = await serve(SITE), b = await loadPlaywright().chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}), T = {}, G = {};
try {
  const jobs = [];
  for (const tier of ['hi', 'lo']) for (const sh of SHAPES) jobs.push(async () => {
    const key = tier + '-' + sh, [w, h] = sh.split('x').map(Number), s = tier === 'lo' ? 393 / Math.min(w, h) : 1, mob = tier === 'lo' || h > w, dpr = mob ? 3 : 1;
    const bw = Math.round(w * s), bh = Math.round(h * s), [sw, sh2] = MIN[key];
    const A = await boxes(b, srv.url, bw, bh, dpr, mob), S = await boxes(b, srv.url, sw, sh2, dpr, mob), BB = [];
    for (const [W, Hs, Hl] of h > w ? barsOf(key) : []) BB.push([W, Hs, Hl, (await boxes(b, srv.url, W, Hs, 3, true)).map((B) => B.map(r1)), (await boxes(b, srv.url, W, Hl, 3, true)).map((B) => B.map(r1))]);
    G[key] = { min: [sw, sh2], bake: A.map((B) => B.map(r1)), small: S.map((B) => B.map(r1)) };
    if (BB.length) G[key].bars = BB;
    T[key] = union(key, G[key].bake, G[key].small, G[key].min, G[key].bars);
  });
  for (let i = 0; i < jobs.length; i += 6) await Promise.all(jobs.slice(i, i + 6).map((f) => f()));
} finally { await b.close(); await srv.close(); }
const order = (o) => Object.fromEntries(Object.keys(o).sort((a, z) => (a.split('-')[0] === z.split('-')[0] ? SHAPES.indexOf(a.slice(3)) - SHAPES.indexOf(z.slice(3)) : a < z ? -1 : 1)).map((k) => [k, o[k]]));
const TT = order(T), GG = order(G);

if (args.includes('--write')) {
  fs.writeFileSync(SRC, src.replace(RE, 'var STILL_WORDS = ' + JSON.stringify(TT) + ';'));
  fs.writeFileSync(GOLD, JSON.stringify(GG, null, 1) + '\n');
  console.log('still-words: the table and ' + path.relative(ROOT, GOLD) + ' written (' + Object.keys(TT).length + ' bake windows)');
} else if (args.includes('--check')) {
  const have = JSON.parse(m[1]), gold = fs.existsSync(GOLD) ? JSON.parse(fs.readFileSync(GOLD, 'utf8')) : {}, bad = [];
  const cmp = (name, a, z, tol) => { for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { const x = a && a[i] ? a[i][j] : NaN; if (!(Math.abs(x - z[i][j]) <= tol)) bad.push(`${name} box ${i}[${j}]: ${x} kept, ${z[i][j]} measured`); } };
  for (const k of Object.keys(TT)) {
    const g = gold[k] || {};
    cmp(k + ' (bake window)', g.bake, GG[k].bake, TOL); cmp(k + ' (smallest window ' + GG[k].min.join('x') + ')', g.small, GG[k].small, TOL);
    for (let j = 0; j < (GG[k].bars || []).length; j++) { const z = GG[k].bars[j], y = (g.bars || [])[j] || []; if (y.slice(0, 3).join() !== z.slice(0, 3).join()) bad.push(`${k}: the phone windows with a bar ${(g.bars || []).length} kept, ${GG[k].bars.length} measured`); cmp(k + ' (' + z.slice(0, 3).join('x') + ', the bar shown)', y[3], z[3], TOL); cmp(k + ' (' + z.slice(0, 3).join('x') + ', the bar hidden)', y[4], z[4], TOL); }
    if ((g.bars || []).length !== (GG[k].bars || []).length) bad.push(`${k}: ${(g.bars || []).length} phone windows with a bar kept, ${(GG[k].bars || []).length} measured`);
    if (g.bake && g.small && g.min) cmp(k + ' (226: the union of the golden file)', have[k], union(k, g.bake, g.small, g.min, g.bars), 0.051);
  }
  if (bad.length) { console.error('still-words: ' + bad.length + ' values off, the stylesheet has moved the words (node tools/still-words.mjs --write):\n  ' + bad.slice(0, 12).join('\n  ')); process.exit(1); }
  console.log('still-words: ' + Object.keys(TT).length + ' bake windows and their smallest, every box within ' + TOL + ' px of the golden file, 226\'s table its union');
} else console.log(JSON.stringify(TT));
