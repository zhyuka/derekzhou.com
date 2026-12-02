// tools/birds/flood-frames.mjs (dev only, never shipped): the flood's plan rasterised in Node, as flat tones over a
// sky, to PNG frames and contact sheets at any story ms: the one-minute loop for the composition, the timing and the
// cover (docs/birds.md, THE FLOOD). Each bird is posed by the planner's floodAt (the shader's CPU mirror) and drawn by
// its 58 triangles, each facet its tone (the ink birds' night floor, its +-6 % step, the page's light by distance).
//   node tools/birds/flood-frames.mjs [--out DIR] [--win 390x844@3] [--sky glow|blue|first|moon] [--seed N]
//        [--t 0,300,550,850,1000,1200,1330,1400] [--scale 4] [--full] [--crop x,y,w,h] [--pitch 7.5] [--stats]
import fs from 'node:fs';
import path from 'node:path';
import { loadFlood, view, image, triangle, png, toBytes } from './flood-lib.mjs';

const A = {}; for (let i = 2; i < process.argv.length; i++) { const k = process.argv[i]; if (k.startsWith('--')) { const v = process.argv[i + 1]; if (!v || v.startsWith('--')) A[k.slice(2)] = true; else { A[k.slice(2)] = v; i++; } } }
const out = A.out || 'flood-frames', [ws, ds] = String(A.win || '390x844@3').split('@'), [cw, ch] = ws.split('x').map(Number), dpr = Number(ds || 1);
const sky = A.sky || 'glow', seed = Number(A.seed || 1), times = String(A.t || '0,200,300,450,550,700,850,1000,1100,1200,1280,1330,1400').split(',').map(Number);
const scale = Number(A.scale || (dpr * 2)), pitch = Number(A.pitch || 7.5);
fs.mkdirSync(out, { recursive: true });
const F = loadFlood(), V = view(cw, ch, dpr, pitch), PT = F.floodPoses();
// the link's centre (CSS px, y down): Work, bottom left of the footer
const lk = { x: (cw < 700 ? 52 : 120) * dpr, y: (ch - (cw < 700 ? 34 : 40)) * dpr };
const P = F.floodPlan(seed, V, sky, lk);
const SKY = { glow: [[0.98, 0.72, 0.55], [0.55, 0.45, 0.62]], blue: [[0.32, 0.42, 0.66], [0.12, 0.18, 0.36]], first: [[0.86, 0.78, 0.74], [0.42, 0.5, 0.66]], moon: [[0.1, 0.13, 0.22], [0.02, 0.03, 0.07]] }[sky];
const FLOOR = 0.72;
console.error(`flood-frames: ${cw}x${ch}@${dpr} ${sky} seed ${seed}: ${P.n} birds (${P.nFlock} flock ${P.cast.flock}, other ${P.cast.other}, hero ${P.cast.hero}), side ${P.side}, d_c ${P.dc.toFixed(3)} m`);

const X = new Float64Array(46 * 3), pr = [0, 0, 0];
function frame(T) {
  const t = T / 1000, img = image(V.W, V.H);
  for (let y = 0; y < V.H; y++) { const k = y / (V.H - 1); for (let x = 0; x < V.W; x++) { const o = (y * V.W + x) * 3; for (let c = 0; c < 3; c++) img.c[o + c] = SKY[1][c] + (SKY[0][c] - SKY[1][c]) * k; } }
  // the far range in its order, the near range back to front by its depth now
  const nearD = [];
  for (const i of P.near) { if (F.floodAt(P.B, i, t, t, PT, X)) { let z = 0; for (let j = 0; j < 46; j++) z += (X[3 * j] - V.vc[0] * t) * V.f[0] + (X[3 * j + 1] - V.vc[1] * t) * V.f[1] + (X[3 * j + 2] - V.vc[2] * t) * V.f[2]; nearD.push([i, z / 46]); } }
  nearD.sort((a, b) => b[1] - a[1]);
  const order = P.far.concat(nearD.map((x) => x[0]));
  const st = { birds: 0, sep: 0, spans: [] };
  for (const i of order) {
    if (!F.floodAt(P.B, i, t, t, PT, X)) continue;
    const kind = F.FL_KINDS[P.B[i * F.FL_NF + 19]], tri = F.tri(kind), tf = F.tf(kind), S = [], Z = [], Q = [];
    let bad = false;
    for (let j = 0; j < 46; j++) { const q = [X[3 * j] - V.vc[0] * t, X[3 * j + 1] - V.vc[1] * t, X[3 * j + 2] - V.vc[2] * t]; F.flProj(V, q, pr); S.push([pr[0], V.H - pr[1]]); Z.push(pr[2]); Q.push(q); }
    let drawn = 0, xmin = 1e9, xmax = -1e9;
    for (let k = 0; k < tri.length; k += 3) {
      const a = tri[k], b = tri[k + 1], c = tri[k + 2];
      if (Math.max(Z[a], Z[b], Z[c]) < F.FL_ZN) continue;   // (the pass's own: a corner nearer seen as if FL_ZN off)
      const e1 = [0, 1, 2].map((m) => Q[b][m] - Q[a][m]), e2 = [0, 1, 2].map((m) => Q[c][m] - Q[a][m]);
      const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], nl = Math.hypot(...n) || 1;
      const cen = [Q[a], Q[b], Q[c]].reduce((x, y) => (Math.hypot(...y) < Math.hypot(...x) ? y : x)), d = Math.hypot(...cen), fc = Math.abs((n[0] * cen[0] + n[1] * cen[1] + n[2] * cen[2]) / (nl * d));
      const col = [0, 1, 2].map((m) => F.floodTone(0, FLOOR, tf[k / 3], d, fc, m));
      drawn += triangle(img, S[a], S[b], S[c], col);
      for (const v of [a, b, c]) { xmin = Math.min(xmin, S[v][0]); xmax = Math.max(xmax, S[v][0]); }
    }
    if (drawn) { st.birds++; st.spans.push((xmax - xmin) / V.dpr); if (P.B[i * F.FL_NF + 31] >= 2 && xmax - xmin >= 12 * V.dpr) st.sep++; }
  }
  let cov = 0, paper = 0;
  for (let i = 0; i < V.W * V.H; i++) { if (img.m[i]) cov++; const o = 3 * i; if (Math.round(img.c[o] * 255) === 253 && Math.round(img.c[o + 1] * 255) === 252 && Math.round(img.c[o + 2] * 255) === 247) paper++; }
  st.cover = cov / (V.W * V.H); st.paper = paper / (V.W * V.H);
  return { img, st };
}
function down(img, s) {   // a box filter by s
  const w = Math.floor(img.W / s), h = Math.floor(img.H / s), o = new Uint8Array(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) {
    let a = 0; for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) a += img.c[((y * s + j) * img.W + x * s + i) * 3 + c];
    o[(y * w + x) * 3 + c] = Math.round(255 * a / (s * s));
  }
  return { w, h, o };
}
const tiles = [], tag = `${cw}x${ch}-${sky}-${seed}`;
for (const T of times) {
  const { img, st } = frame(T);
  console.error(`  ${String(T).padStart(5)} ms: cover ${(100 * st.cover).toFixed(1)} %, paper ${(100 * st.paper).toFixed(1)} %, birds drawn ${st.birds}, near separate ${st.sep}`);
  if (A.full) fs.writeFileSync(path.join(out, `${tag}-${T}.png`), png(img.W, img.H, toBytes(img)));
  if (A.crop) { const [x, y, w, h] = A.crop.split(',').map(Number), b = toBytes(img), c = new Uint8Array(w * h * 3); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) for (let k = 0; k < 3; k++) c[(j * w + i) * 3 + k] = b[((y + j) * img.W + x + i) * 3 + k]; fs.writeFileSync(path.join(out, `${tag}-${T}-crop.png`), png(w, h, c)); }
  tiles.push({ T, d: down(img, scale) });
}
// the contact sheet: the tiles in a row (wrapping at 7), 4 px of grey between
const cols = Math.min(7, tiles.length), rows = Math.ceil(tiles.length / cols), tw = tiles[0].d.w, th = tiles[0].d.h, G = 4;
const SW = cols * tw + (cols + 1) * G, SH = rows * th + (rows + 1) * G, sheet = new Uint8Array(SW * SH * 3).fill(60);
tiles.forEach((t, n) => { const ox = G + (n % cols) * (tw + G), oy = G + Math.floor(n / cols) * (th + G); for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) for (let c = 0; c < 3; c++) sheet[((oy + y) * SW + ox + x) * 3 + c] = t.d.o[(y * tw + x) * 3 + c]; });
const f = path.join(out, `${tag}-sheet.png`);
fs.writeFileSync(f, png(SW, SH, sheet));
console.error('  ' + f + ' (' + times.join(', ') + ' ms)');
