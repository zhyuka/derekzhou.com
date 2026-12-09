// tools/birds/flood-frames.mjs (dev only, never shipped): the flood's plan rasterised in Node, as flat tones over a
// sky, to PNG frames and contact sheets at any story ms: the one-minute loop for the composition, the timing and the
// cover (docs/birds.md, THE FLOOD). Each bird is posed by the planner's floodAt (the shader's CPU mirror) and drawn by
// its 58 triangles, each facet its tone (the ink birds' night floor, its +-6 % step, the page's light by distance).
//   node tools/birds/flood-frames.mjs [--out DIR] [--win 390x844@3] [--sky glow|blue|first|moon] [--seed N]
//        [--t 0,300,550,850,1000,1200,1330,1400] [--scale 4] [--full] [--crop x,y,w,h] [--pitch 7.5] [--stats]
import fs from 'node:fs';
import path from 'node:path';
import { loadFlood, view, png, toBytes, floodFrame } from './flood-lib.mjs';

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
console.error(`flood-frames: ${cw}x${ch}@${dpr} ${sky} seed ${seed}: ${P.n} birds (${P.nFlock} flock ${P.cast.flock}, other ${P.cast.other}), side ${P.side}, the world's largest bird ${(P.wpx / dpr).toFixed(0)} CSS px`);

function frame(T) { return floodFrame(F, V, P, PT, T, SKY, { dbg: !!A.flatdbg, log: (m) => console.error(m) }); }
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
  console.error(`  ${String(T).padStart(5)} ms: cover ${(100 * st.cover).toFixed(1)} %, paper ${(100 * st.paper).toFixed(1)} %, largest one-tone ${(100 * st.flat).toFixed(1)} %, straight ${(100 * (st.straight || 0)).toFixed(1)} %, birds drawn ${st.birds}, near separate ${st.sep}`);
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
