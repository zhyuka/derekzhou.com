// tools/birds/flood-lib.mjs (dev only, never shipped): the flood's planner (src/birds/flood/010-plan.js, its pure part) run in Node with the wing model as it ships, for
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
  const PURE = rd('src/birds/flood/010-plan.js');   // (the flood's plan: no GL, no host)
  const head = `var DEG = Math.PI / 180, TAU = 2 * Math.PI, G = 9.81, B_SPAN = ${grab(rd('src/birds/inkbirds/020-3d-birds-in-world.js'), 'B_SPAN')}, MODEL_K = ${grab(rd('src/birds/inkbirds/230-paper-every-bird-3d-cut.js'), 'MODEL_K')}, SIZE_VAR = ${grab(C010, 'SIZE_VAR')};\nvar SORTS = ${grab(C010, 'SORTS')};\n`;
  const names = ['FLR', 'FL_FEATHER', 'floodFeatherAt', 'floodPlan', 'floodAt', 'floodCoreOf', 'floodPoses', 'floodTone', 'floodRnd', 'floodSheet', 'floodWaveT', 'floodCoreD', 'flPath', 'flAttitude', 'flProj', 'flRay', 'flPlanes', 'floodPack',
    'FL_TC', 'FL_NF', 'FL_KINDS', 'FL_ROWS', 'FL_CORE', 'FL_CAST', 'FG', 'FL_FAR', 'FL_PAPER', 'FL_PAGE_D', 'FL_V', 'FL_WHIFF', 'FL_GLIDE_PX', 'FL_ZN', 'FL_QW', 'FL_ARM', 'FL_NPRI', 'FL_PSEG', 'FL_NPC', 'flBody', 'FL_NBF'];
  const F = vm.runInThisContext('(function (LB) {\n' + head + PURE + '\n  return { ' + names.map((n) => `${n}: typeof ${n} === 'undefined' ? undefined : ${n}`).join(', ') + ' };\n})')(LB);
  F.LB = LB;
  { const plan = F.floodPlan; let pt = null; F.floodPlan = (seed, V, cls, lk, PT) => plan(seed, V, cls, lk, PT === null ? undefined : PT || (pt = pt || F.floodPoses())); }   // (the pass's own: the table is baked before a flood starts)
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

/* one frame of the flood rasterised (flat tones over a sky: SKY [top, bottom] linear-ish RGB 0-1) at story ms T: each
   bird by floodAt and its 58 triangles (the near ones' feathers too), each facet its tone; returns the image and its
   numbers: cover, paper, flat (the largest connected region of one exact 8-bit tone among the covered pixels: the
   hub's bar, at most 1/6 of the window before 1,300 ms), birds drawn. o.dbg paints that region red and logs its facet */
const FX = new Float64Array(46 * 3), FY = new Float64Array(18 * 600), FPR = [0, 0, 0], FLOOR = 0.72;
export function floodFrame(F, V, P, PT, T, SKY, o = {}) {
  const X = FX, Y = FY, pr = FPR, A = { flatdbg: o.dbg };
  const t = T / 1000, img = image(V.W, V.H);
  for (let y = 0; y < V.H; y++) { const k = y / (V.H - 1); for (let x = 0; x < V.W; x++) { const o = (y * V.W + x) * 3; for (let c = 0; c < 3; c++) img.c[o + c] = SKY[1][c] + (SKY[0][c] - SKY[1][c]) * k; } }
  // the far range in its order, the near range back to front by its depth now
  const nearD = [];
  for (const i of P.near) { if (F.floodAt(P.B, i, t, t, PT, X)) { let z = 0; for (let j = 0; j < 46; j++) z += (X[3 * j] - V.vc[0] * t) * V.f[0] + (X[3 * j + 1] - V.vc[1] * t) * V.f[1] + (X[3 * j + 2] - V.vc[2] * t) * V.f[2]; nearD.push([i, z / 46]); } }
  nearD.sort((a, b) => b[1] - a[1]);
  const order = P.far.concat(nearD.map((x) => x[0]));
  const st = { birds: 0, sep: 0, spans: [], tris: [] };
  for (const i of order) {
    if (!F.floodAt(P.B, i, t, t, PT, X)) continue;
    const kind = F.FL_KINDS[P.B[i * F.FL_NF + 19]], near = P.B[i * F.FL_NF + 31] >= F.FG.close, FF = F.FL_FEATHER, S = [], Z = [], Q = [];
    let tri = Array.from(F.tri(kind)), tf = Array.from(F.tf(kind)), np = 46;
    if (near) { np += F.floodFeatherAt(X, F.FLR.fl, Y); for (let k = 0; k < FF.T.length; k++) tri.push(46 + FF.T[k]); for (let k = 0; k < FF.F.length; k++) tf.push(FF.F[k]); }
    else { F.floodFeatherAt(X, F.FLR.fl, Y, 2 * F.FL_QW); np += FF.n; for (let k = 0; k < FF.BT.length; k++) tri.push(46 + FF.BT[k]); for (let k = 0; k < FF.BF.length; k++) tf.push(FF.BF[k]); }   // (a far bird's body, 2 triangles a quad)
    const XX = Float64Array.from([...X, ...Y.subarray(0, 3 * FF.n)]);
    for (let j = 0; j < np; j++) { const q = [XX[3 * j] - V.vc[0] * t, XX[3 * j + 1] - V.vc[1] * t, XX[3 * j + 2] - V.vc[2] * t]; F.flProj(V, q, pr); S.push([pr[0], V.H - pr[1]]); Z.push(pr[2]); Q.push(q); }
    let drawn = 0, xmin = 1e9, xmax = -1e9;
    for (let k = 0; k < tri.length; k += 3) {
      const a = tri[k], b = tri[k + 1], c = tri[k + 2];
      if (Math.max(Z[a], Z[b], Z[c]) < F.FL_ZN) continue;   // (the pass's own: a corner nearer seen as if FL_ZN off)
      const e1 = [0, 1, 2].map((m) => Q[b][m] - Q[a][m]), e2 = [0, 1, 2].map((m) => Q[c][m] - Q[a][m]);
      const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], nl = Math.hypot(...n) || 1;
      const cen = [Q[a], Q[b], Q[c]].reduce((x, y) => (Math.hypot(...y) < Math.hypot(...x) ? y : x)), d = Math.hypot(...cen), fc = Math.abs((n[0] * cen[0] + n[1] * cen[1] + n[2] * cen[2]) / (nl * d));
      const col = [0, 1, 2].map((m) => F.floodTone(0, FLOOR, tf[k / 3], d, fc, m, P.fold, Math.min(Z[a], Z[b], Z[c])));
      const dn = triangle(img, S[a], S[b], S[c], col); drawn += dn;
      if (A.flatdbg && dn) st.tris.push([i, k / 3, tf[k / 3], S[a], S[b], S[c], d.toFixed(3), fc.toFixed(2)]);
      for (const v of [a, b, c]) { xmin = Math.min(xmin, S[v][0]); xmax = Math.max(xmax, S[v][0]); }
    }
    if (drawn) { st.birds++; st.spans.push((xmax - xmin) / V.dpr); if (P.B[i * F.FL_NF + 31] >= 2 && xmax - xmin >= 12 * V.dpr) st.sep++; }
  }
  let cov = 0, paper = 0;
  for (let i = 0; i < V.W * V.H; i++) { if (img.m[i]) cov++; const o = 3 * i; if (Math.round(img.c[o] * 255) === 253 && Math.round(img.c[o + 1] * 255) === 252 && Math.round(img.c[o + 2] * 255) === 247) paper++; }
  st.cover = cov / (V.W * V.H); st.paper = paper / (V.W * V.H);
  /* the largest connected region of one tone (exact 8-bit RGB) among the covered pixels: the hub's bar, at most 1/6 of
     the window before 1,300 ms */
  const lab = new Int32Array(V.W * V.H).fill(-1), b8 = (i) => (Math.round(img.c[3 * i] * 255) << 16) | (Math.round(img.c[3 * i + 1] * 255) << 8) | Math.round(img.c[3 * i + 2] * 255);
  let big = 0; const stk = [];
  for (let s0 = 0; s0 < V.W * V.H; s0++) {
    if (!img.m[s0] || lab[s0] >= 0) continue;
    const tone = b8(s0); let n = 0; lab[s0] = s0; stk.push(s0);
    while (stk.length) { const p = stk.pop(), x = p % V.W; n++;
      for (const q of [x > 0 ? p - 1 : -1, x < V.W - 1 ? p + 1 : -1, p - V.W, p + V.W]) if (q >= 0 && q < V.W * V.H && img.m[q] && lab[q] < 0 && b8(q) === tone) { lab[q] = s0; stk.push(q); } }
    if (n > big) { big = n; st.bigAt = s0; }
  }
  if (A.flatdbg && st.bigAt !== undefined) for (let i = 0; i < V.W * V.H; i++) if (lab[i] === st.bigAt) { img.c[3 * i] = 1; img.c[3 * i + 1] = 0; img.c[3 * i + 2] = 0; }
  if (A.flatdbg && st.bigAt !== undefined) { const px = st.bigAt % V.W + 0.5, py = Math.floor(st.bigAt / V.W) + 0.5, sd = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    for (let j = st.tris.length - 1; j >= 0; j--) { const [bi, ti, fa, a, b, c, dd, cc] = st.tris[j], P0 = [px, py], s1 = sd(a, b, P0), s2 = sd(b, c, P0), s3 = sd(c, a, P0); if ((s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0)) { (o.log || (() => {}))(`  flat at bird ${bi} tri ${ti} facet ${fa} d ${dd} c ${cc}`); break; } } }
  st.flat = big / (V.W * V.H);
  /* the hub's second bar (2026-12-02 19:18Z): the longest straight run of the birds-or-paper / sky boundary, within
     1.5 px of one line (a gap of up to 3 px bridged), as a share of the window's width; the window's own edges are
     not boundary. Every 1 deg of angle */
  if (o.straight !== false) {
    const bx = [], by = [];
    for (let y = 1; y < V.H - 1; y++) for (let x = 1; x < V.W - 1; x++) {
      const i = y * V.W + x; if (!img.m[i]) continue;
      if (!img.m[i - 1] || !img.m[i + 1] || !img.m[i - V.W] || !img.m[i + V.W]) { bx.push(x + 0.5); by.push(y + 0.5); }
    }
    let best = 0;
    for (let a = 0; a < 180 && bx.length; a++) {
      const th = a * Math.PI / 180, c = Math.cos(th), sn = Math.sin(th), bins = new Map();
      for (let k = 0; k < bx.length; k++) { const rho = bx[k] * c + by[k] * sn, t = -bx[k] * sn + by[k] * c, b0 = Math.floor(rho / 1.5);
        for (const b of [b0, b0 - 1]) { if (Math.abs(rho - (b + 1) * 1.5) > 1.5) continue; let L = bins.get(b); if (!L) bins.set(b, L = []); L.push(t); } }
      for (const [bk, L] of bins) { if (L.length * 1 < best) continue; L.sort((p, q) => p - q); let s0 = L[0];
        for (let k = 1; k <= L.length; k++) { if (k === L.length || L[k] - L[k - 1] > 3) { if (L[k - 1] - s0 > best) { best = L[k - 1] - s0; st.sline = [th, s0, L[k - 1], (bk + 1) * 1.5]; } if (k < L.length) s0 = L[k]; } } }
    }
    st.straight = best / V.W;
    if (o.dbg && st.sline) { const [th, t0, t1, rh] = st.sline, c = Math.cos(th), sn = Math.sin(th);
      for (let k = 0; k < bx.length; k++) { const t = -bx[k] * sn + by[k] * c, rho = bx[k] * c + by[k] * sn; if (t >= t0 && t <= t1 && Math.abs(rho - rh) <= 1.5) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const i = 3 * ((Math.floor(by[k]) + dy) * V.W + Math.floor(bx[k]) + dx); img.c[i] = 0; img.c[i + 1] = 0.8; img.c[i + 2] = 0; } }
      (o.log || (() => {}))(`  straight: ${(t1 - t0).toFixed(0)} px at ${(th * 180 / Math.PI).toFixed(0)} deg, rho ${rh}`); }
  }
  return { img, st };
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
