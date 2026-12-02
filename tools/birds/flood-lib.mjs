// tools/birds/flood-lib.mjs (dev only, never shipped): the flood's planner (src/birds/inkbirds/245-flood.js, its pure
// part: everything before "the flood: its pass") run in Node with the wing model as it ships, for
// tools/birds/flood-frames.mjs and test/unit/flood.mjs. Also: a view like the world's camera, a triangle rasteriser
// (exact coverage by 4 x 4 samples a pixel) and a PNG writer.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const rd = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

export function loadFlood() {
  const ctx = { Math, Float64Array, Float32Array, Int32Array, Uint8Array, Object, Array, JSON };
  ctx.self = ctx; ctx.window = ctx; vm.createContext(ctx);
  for (const f of ['model', 'facetform', 'facetpose', 'wingmodel', 'labbird']) vm.runInContext(rd('src/birds/model/' + f + '.js'), ctx);
  const LB = ctx.LABBIRD(ctx.FACETFORM, ctx.FACETPOSE, ctx.WINGMODEL, ctx.WINGMODEL_DATA);
  const C010 = rd('src/birds/inkbirds/010-constants.js');
  const grab = (src, name) => { const m = new RegExp('var ' + name + ' = ([^;]*);').exec(src); if (!m) throw new Error('flood-lib: no ' + name); return m[1]; };
  const SRC = rd('src/birds/inkbirds/245-flood.js'), cut = SRC.indexOf('  /* ---------------- the flood: its pass');
  const PURE = cut > 0 ? SRC.slice(0, cut) : SRC;
  const head = `var DEG = Math.PI / 180, TAU = 2 * Math.PI, G = 9.81, B_SPAN = ${grab(rd('src/birds/inkbirds/020-3d-birds-in-world.js'), 'B_SPAN')}, MODEL_K = ${grab(rd('src/birds/inkbirds/230-paper-every-bird-3d-cut.js'), 'MODEL_K')}, SIZE_VAR = ${grab(C010, 'SIZE_VAR')};\nvar SORTS = ${grab(C010, 'SORTS')};\n`;
  const names = ['floodPlan', 'floodAt', 'floodCoreOf', 'floodPoses', 'floodTone', 'floodRnd', 'floodSheet', 'floodWaveT', 'floodCoreD', 'flPath', 'flAttitude', 'flProj', 'flRay', 'flPlanes', 'floodPack',
    'FL_TC', 'FL_NF', 'FL_KINDS', 'FL_ROWS', 'FL_CORE', 'FL_CAST', 'FG', 'FL_FAR', 'FL_PAPER', 'FL_PAGE_D', 'FL_V', 'FL_WHIFF', 'FL_GLIDE_PX', 'FL_ZN'];
  const F = vm.runInThisContext('(function (LB) {\n' + head + PURE + '\n  return { ' + names.map((n) => `${n}: typeof ${n} === 'undefined' ? undefined : ${n}`).join(', ') + ' };\n})')(LB);
  F.LB = LB;
  F.tri = (kind) => LB.flexKind(kind).tri;
  F.tf = (kind) => LB.flexKind(kind).tf;
  return F;
}

// the world's frustum for a window (386 frustumFor, FOV_LONG 72)
export function frustum(w, h) {
  const DEG = Math.PI / 180, tl = Math.tan(72 * DEG / 2), a = w / h, o = {};
  if (a >= 1) { o.tanX = tl; o.tanY = tl / a; }
  else { o.tanX = Math.max(tl * a, Math.tan(21 * DEG)); o.tanY = Math.min(o.tanX / a, Math.tan(40 * DEG)); o.tanX = o.tanY * a; }
  return o;
}
// a view: CSS w x h at dpr, the camera pitched (deg, + up) and rolled, flying vc m/s on its heading
export function view(w, h, dpr, pitch = -4, roll = 0, speed = 12, ground = -60) {
  const fr = frustum(w, h), p = pitch * Math.PI / 180, q = roll * Math.PI / 180;
  const f = [0, Math.sin(p), Math.cos(p)], u0 = [0, Math.cos(p), -Math.sin(p)], r0 = [1, 0, 0];
  const r = r0.map((x, i) => x * Math.cos(q) + u0[i] * Math.sin(q)), u = u0.map((x, i) => x * Math.cos(q) - r0[i] * Math.sin(q));
  return { W: Math.round(w * dpr), H: Math.round(h * dpr), dpr, tanX: fr.tanX, tanY: fr.tanY, r, u, f, vc: [0, 0, speed], ground };
}

// an RGB image (Float32 0-1 a channel) and coverage rasteriser: flat triangles, 4 x 4 samples a pixel, over
export function image(W, H) { return { W, H, c: new Float32Array(W * H * 3), m: new Uint8Array(W * H) }; }
const SX = [0.125, 0.375, 0.625, 0.875];
export function triangle(img, a, b, c, col, mark = 1) {   // a, b, c: [x, y] device px, y DOWN
  const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), x1 = Math.min(img.W - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
  const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), y1 = Math.min(img.H - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
  if (x1 < x0 || y1 < y0) return 0;
  const ar = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  if (Math.abs(ar) < 1e-9) return 0;
  const s = ar > 0 ? 1 : -1;
  const E = (p, q, x, y) => s * ((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]));
  let n = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    // the pixel wholly inside: its four corners inside
    let cov;
    if (E(a, b, x, y) >= 0 && E(b, c, x, y) >= 0 && E(c, a, x, y) >= 0 && E(a, b, x + 1, y) >= 0 && E(b, c, x + 1, y) >= 0 && E(c, a, x + 1, y) >= 0 &&
      E(a, b, x, y + 1) >= 0 && E(b, c, x, y + 1) >= 0 && E(c, a, x, y + 1) >= 0 && E(a, b, x + 1, y + 1) >= 0 && E(b, c, x + 1, y + 1) >= 0 && E(c, a, x + 1, y + 1) >= 0) cov = 1;
    else {
      let k = 0;
      for (const sy of SX) for (const sx of SX) { const px = x + sx, py = y + sy; if (E(a, b, px, py) >= 0 && E(b, c, px, py) >= 0 && E(c, a, px, py) >= 0) k++; }
      if (!k) continue;
      cov = k / 16;
    }
    const o = (y * img.W + x) * 3;
    img.c[o] += (col[0] - img.c[o]) * cov; img.c[o + 1] += (col[1] - img.c[o + 1]) * cov; img.c[o + 2] += (col[2] - img.c[o + 2]) * cov;
    if (cov === 1) img.m[y * img.W + x] = mark; else if (!img.m[y * img.W + x]) img.m[y * img.W + x] = 255;
    n++;
  }
  return n;
}

// PNG (8-bit RGB), from an image or raw bytes
const CRC = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return t; })();
function crc(buf) { let c = -1; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }
function chunk(type, data) { const l = Buffer.alloc(4); l.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); }
export function png(W, H, rgb) {   // rgb: Uint8Array W*H*3
  const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) { raw[y * (W * 3 + 1)] = 0; rgb.subarray ? Buffer.from(rgb.buffer, rgb.byteOffset + y * W * 3, W * 3).copy(raw, y * (W * 3 + 1) + 1) : 0; }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(W, 0); ih.writeUInt32BE(H, 4); ih[8] = 8; ih[9] = 2; ih[10] = 0; ih[11] = 0; ih[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}
export function toBytes(img) { const o = new Uint8Array(img.W * img.H * 3); for (let i = 0; i < o.length; i++) o[i] = Math.max(0, Math.min(255, Math.round(img.c[i] * 255))); return o; }

// a PNG read (8-bit RGB or RGBA, not interlaced: Chromium's screenshots): { w, h, px RGB }
export function readPng(buf) {
  let o = 8, w = 0, h = 0, ct = 0; const idat = [];
  while (o < buf.length) {
    const n = buf.readUInt32BE(o), type = buf.toString('ascii', o + 4, o + 8), d = buf.subarray(o + 8, o + 8 + n);
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ct = d[9]; } else if (type === 'IDAT') idat.push(d); else if (type === 'IEND') break;
    o += 12 + n;
  }
  const bpp = ct === 6 ? 4 : 3, raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * bpp, out = new Uint8Array(w * h * 3);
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
    for (let x = 0; x < w; x++) { const j = (y * w + x) * 3; out[j] = cur[x * bpp]; out[j + 1] = cur[x * bpp + 1]; out[j + 2] = cur[x * bpp + 2]; }
    const t = prev; prev = cur; cur = t;
  }
  return { w, h, px: out };
}
// a contact sheet of PNG files (each box-filtered by s), in rows of cols
export function sheet(files, s, cols, outFile) {
  const im = files.map((f) => readPng(fs.readFileSync(f))), tw = Math.floor(im[0].w / s), th = Math.floor(im[0].h / s), G = 4, rows = Math.ceil(im.length / cols);
  const SW = cols * tw + (cols + 1) * G, SH = rows * th + (rows + 1) * G, o = new Uint8Array(SW * SH * 3).fill(60);
  im.forEach((m, n) => { const ox = G + (n % cols) * (tw + G), oy = G + Math.floor(n / cols) * (th + G);
    for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) for (let c = 0; c < 3; c++) { let a = 0; for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) a += m.px[((y * s + j) * m.w + x * s + i) * 3 + c]; o[((oy + y) * SW + ox + x) * 3 + c] = Math.round(a / (s * s)); } });
  fs.writeFileSync(outFile, png(SW, SH, o));
}
