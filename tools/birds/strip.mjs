// strip.mjs: a perched bird's change drawn frame by frame (the hub's review of #727, 2026-12-26: "a strip of consecutive
// frames at true size ... the last 0.5 s of a landing and the first 0.4 s of a leap, from the side, three-quarter, before
// and behind"). The bird sim (tools/birds/sim.mjs) flies a gull or another kind down to a ledge, its facing on the perch
// set at the last leg's start (where the page draws it at random), then sends it off again; every frame's drawing is
// drawn here by the paper pass's twin (src/birds/inkbirds/glsl/fs-paper-2.glsl, in JS, 4x4 samples a pixel): each
// pixel's nearest facet by its depth in that facet's own light mixed with the bird's one tone by its LOD, each facet's
// +-6 % step, the pen along the leading edge's M in the one tone, the perched body (its head and breast) under its
// wings, in its sides' light; the grade's shoulder and sRGB, on a plain dusk sky. No air, halo or cloud: the form alone.
// Each row one facing at one size, scaled so the bird settled on its perch is PX device px high (the page's phone draws
// it about 75); the frames' times from the touch (or the leap) under them.
//   node tools/birds/strip.mjs [--kind gull] [--yaws 90,45,180,0] [--px 75,25] [--fps 60] [--out DIR] [--seed 1]
//   node tools/birds/strip.mjs --still [--kind gull] [--yaws 0,30,...] [--px 75,25] [--out DIR] [--pitch 71] [--roost 0]
//     (settled, at each facing; at a pitch, deg from level, and a roost's share, 0 awake to 1 roosting: 264 ptNow, roNow)
// Writes DIR/strip-KIND-FPS.png (or DIR/still-KIND.png) and prints the outline's area, width and height a frame (device
// px at the page's own size), their largest step, and frames where a part of the body stands apart from the wings.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { makeSim } from './sim.mjs';
import { SCENES } from '../../test/birds-scenes.mjs';

const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; };
const KIND = arg('kind', 'gull'), YAWS = arg('yaws', A.includes('--still') ? '0,30,60,90,120,150,180,-150,-120,-90,-60,-30' : '90,45,180,0').split(',').map(Number);
const LAND = +arg('land', 0.5), LEAP = +arg('leap', 0.4), PXS = arg('px', '75,25').split(',').map(Number), FPS = +arg('fps', 60), OUT = path.resolve(arg('out', '.')), SEED = +arg('seed', 1), SKYN = arg('sky', 'fair'), ZOOM = +arg('zoom', 1), PITCH = +arg('pitch', 71), ROOST = +arg('roost', 0);
const SKY = [0.39, 0.25, 0.38], NV = 46;

/* ---------------- the frames: the sim's drawing of one bird, copied ---------------- */
function snap(b, sim) {
  const s = b.s; if (!s || s.seenF !== sim.B.DF()) return null;
  const bo = s.bodyOk && s.bodyG > 0;
  return { t: sim.t, st: b.st, D: Float64Array.from(s.D46), IZ: Float64Array.from(s.IZ), FE: Float64Array.from(s.FE), E: Float64Array.from(s.E), lod: s.halo > 0 ? 0 : s.lod, floor: s.floorPx,
    tip: s.F46 ? 0.5 * (Math.abs(s.F46[49]) + Math.abs(s.F46[88])) : 0, BT: bo ? Float64Array.from(s.BT) : null, BFE: bo ? Float64Array.from(s.BFE) : null, near: bo ? Float32Array.from(s.NEAR) : null, phi: s.bodyPhi, sgn: s.bodySgn, g: s.bodyG, q: bo ? s.wq : 0, fold: s.foldK === undefined ? null : s.foldK };
}
function quiet(P) { P.act = null; P.walk = null; P.nextAct = 1e9; P.stay = Infinity; P.roAt = 0; P.ptNext = 1e9; }
/* a landing at a facing and the leap after it: the frames from LAND s before the touch to 0.1 s after it, and from the leave
   to LEAP s after its feet leave */
function landAndLeap(kind, yaw, fps, seed) {
  const sc = SCENES.perch(seed, '960x600'); sc.opt.dt = 1 / fps; sc.opt.frames = true; sc.opt.draw = { data: null }; sc.opt.sky = SKYN;
  const sim = makeSim(sc.opt); sim.run(0.5);
  const r = (k) => ((Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1;
  const F = sim.flock(sim.ahead(30 + 40 * r(1), (r(2) < 0.5 ? -1 : 1) * (0.5 + 0.8 * r(3)), 2 + 10 * r(4)), 'single', kind, 1, sim.heading()), b = F.lead;
  if (!sim.land(b, 0)) return null;
  const frames = []; let set = false, tTouch = null;
  while (sim.t < 60) {
    sim.frame(1 / fps);
    const P = b.P;
    if (P && P.landYaw && !set) { P.yaw = yaw; sim.B.landRest(b, sim.C); set = true; }
    const f = snap(b, sim); if (f) frames.push(f);
    if (b.st === 'perch' && tTouch === null) { tTouch = sim.t; quiet(P); }
    if (tTouch !== null && sim.t > tTouch + 1.5) break;
    if (frames.length > 60 * fps) frames.shift();
  }
  if (tTouch === null) return null;
  const land = frames.filter((f) => f.t >= tTouch - LAND - 1e-6 && f.t <= tTouch + 0.1 + 1e-6).map((f) => ({ ...f, at: f.t - tTouch }));
  const rest = frames[frames.length - 1];
  quiet(b.P); sim.B.leave(b, 'own'); const leap = []; let tUp = null;
  while (sim.t < tTouch + 6) {
    sim.frame(1 / fps); const f = snap(b, sim); if (f) leap.push(f);
    if (b.st !== 'perch' && tUp === null) tUp = sim.t;
    if (tUp !== null && sim.t > tUp + LEAP) break;
  }
  return { land, leap: leap.map((f) => ({ ...f, at: f.t - (tUp ?? f.t) })), rest, yaw: b.P ? b.P.yaw : yaw, tri: sim.B.LB.flexKind(kind) };
}
/* a kind settled on a ledge at each facing */
function settled(kind, yaws) {
  const sc = SCENES.perch(2, '960x600'); sc.opt.dt = 1 / 60; sc.opt.draw = { data: null }; sc.opt.sky = SKYN; const sim = makeSim(sc.opt); sim.run(0.5);
  const F = sim.flock(sim.ahead(40, 0.6, 6), 'single', kind, 1, sim.heading()), b = F.lead;
  let P = null; for (let k = 0; k < 4000 && !(P && P.kind === 'link'); k++) P = sim.B.pickLedge(b, b.r);
  sim.B.startApproach(b, P, 0); sim.step(); for (let i = 0; i < 3; i++) b.p[i] = P.at[i]; sim.B.touchDown(b, sim.C);
  for (let k = 0; k < 60; k++) { quiet(b.P); sim.step(); }
  const out = [];
  for (const yaw of yaws) {
    const Q = b.P; Q.yaw = Q.yaw0 = Q.yawTo = yaw; Q.yawT = sim.t - 1; Q.yawD = 0;
    Q.pt0 = Q.pt1 = PITCH; Q.ptD = 0; Q.ro0 = Q.ro1 = ROOST; Q.roD = 0; Q.roOn = ROOST > 0;
    for (let k = 0; k < 3; k++) { quiet(Q); sim.step(); }
    out.push({ ...snap(b, sim), at: yaw });
  }
  return { frames: out, tri: sim.B.LB.flexKind(kind) };
}

/* ---------------- the pass's twin ---------------- */
function rc(px, py, ax, ay, ra, bx, by, rb) {   // the hull of two discs: [distance, offset across its axis over the radius]
  const ex = bx - ax, ey = by - ay, h = Math.hypot(ex, ey);
  if (h <= Math.abs(ra - rb) + 1e-4) { const da = Math.hypot(px - ax, py - ay) - ra, db = Math.hypot(px - bx, py - by) - rb; return da < db ? [da, 0] : [db, 0]; }
  const ux = ex / h, uy = ey / h, sx = (px - ax) * -uy + (py - ay) * ux, qy = (px - ax) * ux + (py - ay) * uy, qx = Math.abs(sx);
  const bb = (ra - rb) / h, aa = Math.sqrt(1 - bb * bb), k = -bb * qx + aa * qy, t = Math.min(Math.max(qy / h, 0), 1);
  const d = k < 0 ? Math.hypot(qx, qy) - ra : k > aa * h ? Math.hypot(qx, qy - h) - rb : aa * qx + bb * qy - ra;
  return [d, sx / Math.max(ra + (rb - ra) * t, 1e-3)];
}
const herm = (a, b, ma, mb, t) => (2 * t ** 3 - 3 * t * t + 1) * a + (t ** 3 - 2 * t * t + t) * ma + (3 * t * t - 2 * t ** 3) * b + (t ** 3 - t * t) * mb;
function bodyAt(Q, px, py) {   // the pass's body: [distance, offset across the axis]
  let d = Infinity, bu = 0; const P = (i) => [Q[4 * i], Q[4 * i + 1], Q[4 * i + 2], Q[4 * i + 3]];
  for (let i = 0; i < 8; i++) { const a = P(i), b = P(i + 1), v = rc(px, py, a[0], a[1], a[2], b[0], b[1], b[2]); if (v[0] < d) { d = v[0]; bu = v[1]; } }
  const T0 = P(9), T1 = P(10), T2 = P(11), tl = Math.max(Math.hypot(T2[0] - T0[0], T2[1] - T0[1]), 1e-3), tx = (T2[0] - T0[0]) / tl, ty = (T2[1] - T0[1]) / tl;
  const tu = (px - T0[0]) * tx + (py - T0[1]) * ty, tv = (px - T0[0]) * -ty + (py - T0[1]) * tx, u1 = Math.min(Math.max((T1[0] - T0[0]) * tx + (T1[1] - T0[1]) * ty, 1e-3), tl - 1e-3), tc = Math.min(Math.max(tu, 0), tl);
  const l2 = tl - u1, s0 = (T1[2] - T0[2]) / u1, s1 = (T2[2] - T1[2]) / l2, mh = 0.5 * (s0 + s1), hh = tc < u1 ? herm(T0[2], T1[2], s0 * u1, mh * u1, tc / u1) : herm(T1[2], T2[2], mh * l2, s1 * l2, (tc - u1) / l2);
  const rcn = Math.min(T0[3], 0.5 * hh), cx = tu - (tl - rcn), cy = Math.abs(tv) - (hh - rcn);
  let dt = Math.max(Math.hypot(Math.max(cx, 0), Math.max(cy, 0)) + Math.min(Math.max(cx, cy), 0) - rcn, -tu);
  if (T1[3] > 0) { const nw = 0.6 * T2[2], nk = T1[3] / Math.max(nw, 1e-3); dt = Math.max(dt, -((tl - tu) - T1[3] + Math.abs(tv) * nk) / Math.sqrt(1 + nk * nk)); }
  const kf = 0.25 * T0[2], hm = Math.max(kf - Math.abs(dt - d), 0) / Math.max(kf, 1e-3);
  if (dt < d) bu = Math.min(Math.max(tv / Math.max(hh, 1e-3), -1), 1);
  d = Math.min(d, dt) - 0.25 * kf * hm * hm;
  return [d, bu];
}
const enc1 = (c) => { c = Math.min(Math.max(c, 0), 1); return c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055; };
function shoulder(c) { const m = Math.max(...c), K = 0.78; if (m <= K) return c; const mm = K + (1 - K) * (1 - Math.exp(-(m - K) / (1 - K))); return c.map((v) => v * mm / m); }
function segD(px, py, ax, ay, bx, by) { const ex = bx - ax, ey = by - ay, h = Math.min(Math.max(((px - ax) * ex + (py - ay) * ey) / Math.max(ex * ex + ey * ey, 1e-9), 0), 1); return Math.hypot(px - ax - ex * h, py - ay - ey * h); }
/* one frame into img (W x H RGB floats, encoded) at (ox, oy) for a cell cw x ch, its window point (cx0, cy0) at the cell's
   centre, scaled k; tags: per pixel 1 wing, 2 body, for the measures */
function draw(f, K, k, cx0, cy0, cw, ch, img, W, ox, oy, tags) {
  const T = K.tri, tf = K.tf, CH = K.chain, D = f.D, SS = 4, hw = 0.5 * f.floor * (f.BT ? 1 - f.g : 1) * k, Wbody = f.BT;
  const tri = []; let ux0 = 1e9, uy0 = 1e9, ux1 = -1e9, uy1 = -1e9;
  for (let i = 0; i < T.length; i += 3) { const a = T[i], b = T[i + 1], c = T[i + 2], q = [(D[2 * a] - cx0) * k, (D[2 * a + 1] - cy0) * k, (D[2 * b] - cx0) * k, (D[2 * b + 1] - cy0) * k, (D[2 * c] - cx0) * k, (D[2 * c + 1] - cy0) * k, f.IZ[a], f.IZ[b], f.IZ[c], tf[i / 3]]; q.push(Math.min(q[0], q[2], q[4]), Math.min(q[1], q[3], q[5]), Math.max(q[0], q[2], q[4]), Math.max(q[1], q[3], q[5])); ux0 = Math.min(ux0, q[10]); uy0 = Math.min(uy0, q[11]); ux1 = Math.max(ux1, q[12]); uy1 = Math.max(uy1, q[13]); tri.push(q); }
  const BT = Wbody ? Wbody.map((v, i) => (i % 4 === 0 ? (v - cx0) * k : i % 4 === 1 ? (v - cy0) * k : i % 4 === 2 ? v * k : (i === 39 || i === 43 ? v * k : v))) : null;
  const ch7 = CH.map((i) => [(D[2 * i] - cx0) * k, (D[2 * i + 1] - cy0) * k]);
  if (BT) for (let i = 0; i < 12; i++) { const r = BT[4 * i + 2]; ux0 = Math.min(ux0, BT[4 * i] - r); uy0 = Math.min(uy0, BT[4 * i + 1] - r); ux1 = Math.max(ux1, BT[4 * i] + r); uy1 = Math.max(uy1, BT[4 * i + 1] + r); }
  ux0 -= hw + 1; uy0 -= hw + 1; ux1 += hw + 1; uy1 += hw + 1;
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    let r = 0, g = 0, bl = 0, wn = 0, bn = 0;
    { const qx = x - cw / 2, qy = ch / 2 - y; if (qx + 1 < ux0 || qx > ux1 || qy < uy0 || qy - 1 > uy1) { const o = 3 * ((oy + y) * W + ox + x); img[o] = enc1(SKY[0]); img[o + 1] = enc1(SKY[1]); img[o + 2] = enc1(SKY[2]); if (tags) tags[y * cw + x] = 0; continue; } }
    for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
      const px = x - cw / 2 + (sx + 0.5) / SS, py = (ch / 2 - y) - (sy + 0.5) / SS;   // (y up)
      let fz = -1, ff = -1;
      for (const t of tri) {
        if (px < t[10] || px > t[12] || py < t[11] || py > t[13]) continue;
        const [ax, ay, bx, by, cx, cy] = t, ar = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (Math.abs(ar) < 1e-6) continue;
        const la = ((bx - px) * (cy - py) - (by - py) * (cx - px)) / ar, lb = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) / ar, lc = 1 - la - lb;
        if (la < 0 || lb < 0 || lc < 0) continue;
        const iz = la * t[6] + lb * t[7] + lc * t[8]; if (iz > fz) { fz = iz; ff = t[9]; }
      }
      let c = null, tag = 0;
      const side = (bu) => { const su = (((f.phi + f.sgn * Math.asin(Math.min(Math.max(bu, -1), 1)) - Math.PI / 2) / (2 * Math.PI)) % 1 + 1) % 1 * 6, i0 = Math.floor(su) % 6, i1 = (i0 + 1) % 6, w = su - Math.floor(su); return [0, 1, 2].map((q) => f.BFE[3 * i0 + q] + (f.BFE[3 * i1 + q] - f.BFE[3 * i0 + q]) * w); };
      const wing = () => { const qf = BT ? f.q : 0, st = 1 + 0.06 * (1 - qf) * (2 * ((ff * 0.618034) % 1) - 1), sd = qf > 0 ? side(bodyAt(BT, px, py)[1]) : null; c = [0, 1, 2].map((q) => (f.E[q] + ((sd ? f.FE[3 * ff + q] + (sd[q] - f.FE[3 * ff + q]) * qf : f.FE[3 * ff + q]) - f.E[q]) * f.lod) * st); tag = 1; };
      if (ff >= 0 && (!BT || f.near[ff] > 0.5)) wing();   // (a facet on the eye's side of its body: over it, the pass's wo)
      else {
        if (BT) {
          const [d, bu] = bodyAt(BT, px, py);
          if (d <= 0) { const sd = side(bu); c = [0, 1, 2].map((q) => (f.E[q] + (sd[q] - f.E[q]) * f.lod)); tag = 2; }
        }
        if (!c && ff >= 0) wing();
      }
      if (hw > 0) { let ds = 1e9; for (let i = 0; i < 6; i++) ds = Math.min(ds, segD(px, py, ch7[i][0], ch7[i][1], ch7[i + 1][0], ch7[i + 1][1])); if (ds <= hw) { c = [f.E[0], f.E[1], f.E[2]]; tag = tag || 1; } }
      if (c) { c = shoulder(c); r += enc1(c[0]); g += enc1(c[1]); bl += enc1(c[2]); if (tag === 1) wn++; else bn++; }
      else { r += enc1(SKY[0]); g += enc1(SKY[1]); bl += enc1(SKY[2]); }
    }
    const n = SS * SS, o = 3 * ((oy + y) * W + ox + x); img[o] = r / n; img[o + 1] = g / n; img[o + 2] = bl / n;
    if (tags) tags[y * cw + x] = (wn + bn >= n / 2 ? (wn >= bn ? 1 : 2) : 0) | (wn + bn === n && (wn === n || bn === n) ? 4 : 0);   // (4: wholly the one)
  }
}
function png(file, img, W, H) {
  if (ZOOM > 1) { const Z = ZOOM, o = new Float32Array(3 * W * Z * H * Z); for (let y = 0; y < H * Z; y++) for (let x = 0; x < W * Z; x++) for (let q = 0; q < 3; q++) o[3 * (y * W * Z + x) + q] = img[3 * (((y / Z) | 0) * W + ((x / Z) | 0)) + q]; img = o; W *= Z; H *= Z; }
  const raw = Buffer.alloc((3 * W + 1) * H); for (let y = 0; y < H; y++) { raw[y * (3 * W + 1)] = 0; for (let x = 0; x < 3 * W; x++) raw[y * (3 * W + 1) + 1 + x] = Math.round(Math.min(Math.max(img[y * 3 * W + x], 0), 1) * 255); }
  const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
  const crc = (buf) => { let c = 0xffffffff; for (const v of buf) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const hd = Buffer.alloc(13); hd.writeUInt32BE(W, 0); hd.writeUInt32BE(H, 4); hd[8] = 8; hd[9] = 2;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hd), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
/* a frame's extent on the window (device px): its wings' points and its body's discs */
function extent(f) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const D = f.D;
  for (let i = 0; i < NV; i++) { x0 = Math.min(x0, D[2 * i]); x1 = Math.max(x1, D[2 * i]); y0 = Math.min(y0, D[2 * i + 1]); y1 = Math.max(y1, D[2 * i + 1]); }
  if (f.BT) for (let i = 0; i < 12; i++) { const r = f.BT[4 * i + 2]; x0 = Math.min(x0, f.BT[4 * i] - r); x1 = Math.max(x1, f.BT[4 * i] + r); y0 = Math.min(y0, f.BT[4 * i + 1] - r); y1 = Math.max(y1, f.BT[4 * i + 1] + r); }
  return [x0, y0, x1, y1];
}
/* the outline's area, width and height, and the body's pixels not touching the wings' (a part standing apart), at the
   page's own size (k = 1, 2 cells a px) */
function measure(f, K) {
  const [x0, y0, x1, y1] = extent(f), R = 2, cw = Math.ceil((x1 - x0) * R) + 4, ch = Math.ceil((y1 - y0) * R) + 4, img = new Float32Array(3 * cw * ch), tags = new Uint8Array(cw * ch);
  draw(f, K, R, (x0 + x1) / 2, (y0 + y1) / 2, cw, ch, img, cw, 0, 0, tags);
  const full = Uint8Array.from(tags, (v) => v & 4); for (let i = 0; i < tags.length; i++) tags[i] &= 3;
  let n = 0, xa = 1e9, xb = -1e9, ya = 1e9, yb = -1e9; for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (tags[y * cw + x]) { n++; xa = Math.min(xa, x); xb = Math.max(xb, x); ya = Math.min(ya, y); yb = Math.max(yb, y); }
  /* the body's cells reached from a wing cell through body cells: any left over stand apart */
  const seen = new Uint8Array(cw * ch), q = []; for (let i = 0; i < cw * ch; i++) if (tags[i] === 1) { seen[i] = 1; q.push(i); }
  while (q.length) { const v = q.pop(), x = v % cw, y = (v - x) / cw; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + dx, w = y + dy; if (u >= 0 && u < cw && w >= 0 && w < ch && !seen[w * cw + u] && tags[w * cw + u] === 2) { seen[w * cw + u] = 1; q.push(w * cw + u); } } }
  let apart = 0; for (let i = 0; i < cw * ch; i++) if (tags[i] === 2 && !seen[i]) apart++;
  /* the light across the join: each cell wholly its body against each wholly its wings' within 2 cells (a px), their
     colours' difference (8-bit sRGB, the largest channel) */
  let jn = 0, js = 0, jm = 0;
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const u = y * cw + x; if (!full[u] || tags[u] !== 2) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const X = x + dx, Y = y + dy, v = Y * cw + X; if (X < 0 || Y < 0 || X >= cw || Y >= ch || !full[v] || tags[v] !== 1) continue;
      const dd = Math.max(...[0, 1, 2].map((c) => Math.abs(img[3 * u + c] - img[3 * v + c]))) * 255; jn++; js += dd; jm = Math.max(jm, dd);
    }
  }
  return { area: n / (R * R), w: n ? (xb - xa + 1) / R : 0, h: n ? (yb - ya + 1) / R : 0, apart: apart / (R * R), join: jn ? js / jn : 0, joinMax: jm, joinN: jn };
}
/* rows of frames: each row [label, frames, K, px], scaled so the settled bird (ref) is px high */
function sheet(file, rows) {
  const cells = rows.map(([lab, fr, K, px, ref]) => { const e = extent(ref), k = px / (e[3] - e[1]); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const f of fr) { const q = extent(f); x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[2]); y1 = Math.max(y1, q[3]); } return { lab, fr, K, k, x0, y0, x1, y1, cw: Math.ceil(Math.max(px * 0.9, ...fr.map((f) => { const q = extent(f); return (q[2] - q[0]) * k; })) + 6), ch: Math.ceil(Math.max(...fr.map((f) => { const q = extent(f); return (q[3] - q[1]) * k; })) + 6) }; });
  const WR = +arg('wrap', 0) || 1e9, lines = (c) => Math.ceil(c.fr.length / WR);
  const W = Math.max(...cells.map((c) => Math.min(WR, c.fr.length) * (c.cw + 2))), H = cells.reduce((a, c) => a + lines(c) * (c.ch + 2) + 4, 0), img = new Float32Array(3 * W * H).fill(0.12);
  let oy = 0;
  for (const c of cells) {
    c.fr.forEach((f, i) => { const q = extent(f); draw(f, c.K, c.k, (q[0] + q[2]) / 2, (q[1] + q[3]) / 2, c.cw, c.ch, img, W, (i % WR) * (c.cw + 2), oy + Math.floor(i / WR) * (c.ch + 2), null); });
    oy += lines(c) * (c.ch + 2) + 4;
  }
  png(file, img, W, H); return cells.map((c) => c.lab);
}

fs.mkdirSync(OUT, { recursive: true });
if (A.includes('--still')) {
  const S = settled(KIND, YAWS), rows = [];
  for (const px of PXS) rows.push([`${px}px`, S.frames, S.tri, px, S.frames[0]]);
  sheet(path.join(OUT, `still-${KIND}${ROOST ? '-roost' : ''}.png`), rows);
  for (const f of S.frames) { const m = measure(f, S.tri); console.log(`${KIND} yaw ${f.at}: area ${m.area.toFixed(0)} w ${m.w.toFixed(1)} h ${m.h.toFixed(1)} apart ${m.apart.toFixed(1)} join ${m.join.toFixed(1)} (max ${m.joinMax.toFixed(0)}, ${m.joinN} cells)`); }
  console.log('wrote', path.join(OUT, `still-${KIND}${ROOST ? '-roost' : ''}.png`));
} else {
  const rows = [];
  for (const yaw of YAWS) {
    const R = landAndLeap(KIND, yaw, FPS, SEED); if (!R) { console.log(`yaw ${yaw}: no landing`); continue; }
    let worst = { area: 0, w: 0, h: 0 }, apart = 0, prev = null; const J = { kind: KIND, yaw, fps: FPS };
    for (const [nm, seg] of [['land', R.land], ['leap', R.leap]]) {
      prev = null; const rel = { area: 0, w: 0, h: 0 }, abs = { area: 0, w: 0, h: 0 }, ser = []; let jm = 0, ap = 0;
      for (const f of seg) {
        const m = measure(f, R.tri);
        if (prev) for (const k of ['area', 'w', 'h']) { const d = Math.abs(m[k] - prev[k]); worst[k] = Math.max(worst[k], d / Math.max(prev[k], 1)); rel[k] = Math.max(rel[k], d / Math.max(prev[k], m[k], 1)); abs[k] = Math.max(abs[k], d); }
        ser.push([+f.at.toFixed(4), +m.area.toFixed(2), m.w, m.h, +(f.g || 0).toFixed(4)]);
        apart = Math.max(apart, m.apart); ap = Math.max(ap, m.apart); jm = Math.max(jm, m.joinMax); prev = m;
      }
      J[nm] = { rel, abs, apart: ap, joinMax: jm, n: seg.length, ser };
    }
    if (A.includes('--json')) console.log('JSON ' + JSON.stringify(J));
    if (A.includes('--dump')) for (const f of [...R.land, ...R.leap]) console.log(`  ${f.st} ${f.at.toFixed(3)} g ${(+f.g).toFixed(3)} tip ${f.tip.toFixed(3)} body ${f.BT ? Array.from({ length: 12 }, (_, i) => f.BT[4 * i + 2].toFixed(1)).join(',') : '-'}`);
    if (A.includes('--series')) for (const [nm, seg] of [['land', R.land], ['leap', R.leap]]) console.log(`  ${nm} ` + seg.map((f) => { const m = measure(f, R.tri); return `${f.at.toFixed(3)}:${m.area.toFixed(0)}/${m.w.toFixed(0)}x${m.h.toFixed(0)}`; }).join(' '));
    console.log(`${KIND} yaw ${yaw} (drawn ${R.yaw.toFixed(0)}): ${R.land.length} landing frames, ${R.leap.length} leap frames; largest step a frame: area ${(100 * worst.area).toFixed(1)} %, width ${(100 * worst.w).toFixed(1)} %, height ${(100 * worst.h).toFixed(1)} %; body apart from the wings at most ${apart.toFixed(1)} px²`);
    for (const px of PXS) { rows.push([`${yaw} land ${px}`, R.land, R.tri, px, R.rest]); rows.push([`${yaw} leap ${px}`, R.leap, R.tri, px, R.rest]); }
  }
  if (!A.includes('--json') || A.includes('--png')) {   // (--json alone: the measures, no picture)
    const lab = sheet(path.join(OUT, `strip-${KIND}-${FPS}.png`), rows);
    console.log('rows:', lab.join(' | '));
    console.log('wrote', path.join(OUT, `strip-${KIND}-${FPS}.png`));
  }
}
