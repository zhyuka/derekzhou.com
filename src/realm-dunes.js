(function () {
  'use strict';
  if (window.WORLD && window.WORLD.stamp) window.WORLD.stamp('realm-dunes.js top');
  var W = window.WORLD;
  if (!W || !W.forms) return;
  var K = W.kit, F = W.forms, lch = K.lch, PI = Math.PI;
  var mesaG = F.mesaG, butteG = F.butteG, giantShard = F.giantShard, shard = F.shard, menhir = F.menhir, ruinSegment = F.ruinSegment,
    rampartSegment = F.rampartSegment, pillar = F.pillar, stupa = F.stupa, templeStepped = F.templeStepped, stairDown = F.stairDown;

  var DS = 1500, RS = 4500, A = W.air;
  var CUT_D = [77, 123, 169, 205, 256];
  function dSite(ix, iz, salt) {
    var h = K.cellHash(ix, iz, salt), k = K.hk(h, 2) >>> 24, kind = 0;
    while (k >= CUT_D[kind]) kind++;
    if (kind === 4) kind = 0;
    return { ix: ix, iz: iz, h: h, kind: kind, x: (ix + 0.2 + 0.6 * K.hfl(h)) * DS, z: (iz + 0.2 + 0.6 * K.hfl(K.hk(h, 1))) * DS,
      r: [K.hfl(K.hk(h, 3)), K.hfl(K.hk(h, 4)), K.hfl(K.hk(h, 5)), K.hfl(K.hk(h, 6))] };
  }
  var DUNES_GLSL = `@glsl dunes-glsl`;
  var FORM_K = 0.25;
  var D_STONE = [1, 1, 1, 1], D_DARK = [0.78, 0.76, 0.84, 1], D_ROCK = [1, 1, 1, 2], D_PALE = [1, 1, 1, 3];
  var D_BIRD_L = lch(0.40, 0.04, 300), D_BIRD_S = lch(0.22, 0.035, 288);
  function sRng(s, k) { return K.RNG(K.hk(s.h, k)); }
  function dGreat(C, s) {
    var R, it, k, a, i;
    if (s.kind === 1) {
      R = sRng(s, 11); var gh = R.r(34, 46), gw = R.r(7, 10);
      it = C.add({ kind: 'giantShard', x: s.x, z: s.z, foot: 9, dy: -1.5, yaw: R.r(0, 360), h: gh, w: gw, seed: K.hk(s.h, 12), solid: [gw + 0.42 * gh + 4, gh] });
      C.poi({ kind: 'shard', x: s.x, z: s.z, ref: it, dy: gh * 0.5, pass: 42 + gw });
      if (R.f() < 0.6) C.flock({ kind: 'bird', n: 10 + R.i(8), x: s.x, z: s.z, ref: it, dy: R.r(36, 62), orbit: R.r(26, 40), wheel: R.sign() * R.r(0.2, 0.32), size: R.r(1.3, 1.7), flap: 3.4, spread: R.r(6, 12), lit: D_BIRD_L, shade: D_BIRD_S });
    } else if (s.kind === 2) {
      R = sRng(s, 31); a = s.r[2] * 2 * PI; var d = R.r(380, 700), rM = R.r(170, 260), HM = FORM_K * R.r(150, 230), mx = s.x + Math.sin(a) * d, mz = s.z + Math.cos(a) * d;
      it = C.add({ kind: 'mesa', form: true, x: mx, z: mz, foot: rM * 1.2, yaw: R.r(0, 360), rad: rM, H: HM, seed: K.hk(s.h, 32), solid: [rM * 1.3, HM * 1.42], foot2: [rM * 1.62, HM * 0.14] });
      C.poi({ kind: 'mesa', x: mx, z: mz, ref: it, dy: HM * 0.5, pass: rM + 90 });
      C.poi({ kind: 'ruins', x: s.x, z: s.z, dy: 6, pass: 36 });
    } else if (s.kind === 3) {
      R = sRng(s, 51);
      var ab = [72 + 16 * s.r[0], 150 + 28 * s.r[1]], ang = s.r[2] * PI, ca = Math.cos(ang), sa = Math.sin(ang), rise = 46 + 14 * s.r[3], yawF = 90 - ang * 180 / PI;
      var L2W = function (lx, ly) { return [s.x + ca * lx - sa * ly, s.z + sa * lx + ca * ly]; };
      var tsz = R.r(60, 72), tp = L2W(ab[0] * 0.2, R.r(-0.25, 0.25) * ab[1]);
      it = C.add({ kind: 'temple', x: tp[0], z: tp[1], foot: tsz * 0.5, yaw: yawF + R.r(-5, 5), size: tsz, seed: K.hk(s.h, 52), solid: [tsz * 0.76, tsz * 1.2] });
      var hd = L2W(-ab[0] + 5, 0);
      C.add({ kind: 'stair', x: hd[0], z: hd[1], foot: 0, yaw: yawF, drop: rise + 18, seed: K.hk(s.h, 53) });
      for (k = 0; k < 2; k++) { var q = L2W(-ab[0] + 14, (k ? 1 : -1) * R.r(14, 17)), stH = R.r(15, 19); C.add({ kind: 'stupa', x: q[0], z: q[1], foot: 4, yaw: yawF, h: stH, seed: K.hk(s.h, 54 + k), solid: [stH * 0.45, stH] }); }
      C.poi({ kind: 'temple', x: tp[0], z: tp[1], ref: it, dy: tsz * 0.4, pass: 75 });
      if (R.f() < 0.8) C.flock({ kind: 'bird', n: 12 + R.i(8), x: tp[0], z: tp[1], ref: it, dy: tsz * 1.15, orbit: R.r(55, 80), wheel: R.sign() * R.r(0.12, 0.2), size: R.r(1.4, 1.8), flap: 3.0, spread: R.r(14, 24), lit: D_BIRD_L, shade: D_BIRD_S });
    }
  }
  function dDetails(s, out) {
    var R, k, i;
    if (s.kind === 1) {
      R = sRng(s, 21); var a = s.r[3] * 2 * PI, d = R.r(150, 210), cx = s.x + Math.sin(a) * d, cz = s.z + Math.cos(a) * d, L = R.r(150, 240), dir = a + PI / 2 + R.r(-0.4, 0.4), rh = R.r(9, 14);
      for (var u = -L / 2, n = 0; u < L / 2; u += 26, n++) { if (R.f() < 0.15) continue; out.push({ kind: 'rampart', x: cx + Math.sin(dir) * u, z: cz + Math.cos(dir) * u, foot: 12, yaw: dir * 180 / PI + 90, h: rh * R.r(0.8, 1.1), seed: K.hk(s.h, 200 + n), solid: [16, rh + 2] }); }
      for (i = 0; i < 6; i++) { var b = R.r(0, 2 * PI), r = R.r(18, 95), shH = R.r(5, 14), shW = R.r(2.5, 6); out.push({ kind: 'shard', x: s.x + Math.cos(b) * r, z: s.z + Math.sin(b) * r, foot: 2, yaw: R.r(0, 360), tp: R.r(-25, 25), tr: R.r(-25, 25), h: shH, w: shW, seed: K.hk(s.h, 300 + i), solid: [shW + 0.3 * shH, shH] }); }
    } else if (s.kind === 2) {
      R = sRng(s, 41); var th = s.r[0] * PI, Lw = 150 + 80 * s.r[1], segL = R.r(22, 30), layers = 4 + R.i(3), dx = Math.sin(th), dz = Math.cos(th), px = dz, pz = -dx, flip = R.f() < 0.5 ? 180 : 0;
      k = 0;
      for (var uu = -Lw / 2; uu < Lw / 2; uu += segL, k++) { if (k > 0 && R.f() < 0.12) continue; var off = R.r(-2.5, 2.5), ly = layers - (R.f() < 0.3 ? 1 : 0); out.push({ kind: 'ruin', x: s.x + dx * uu + px * off, z: s.z + dz * uu + pz * off, foot: segL * 0.5, yaw: th * 180 / PI + flip + R.r(-4, 4), len: segL * 1.06, layers: ly, seed: K.hk(s.h, 400 + k), solid: [segL * 0.62, ly * 3 + 4] }); }
      var side = R.sign(), lat = R.r(13, 20), gap = R.r(11, 17), nm = 6 + R.i(4);
      for (k = 0; k < nm; k++) { var u2 = (k - nm / 2) * gap, la = side * (lat + k * R.r(-1.5, 1.5)), mh = R.r(4, 10), mr = R.r(1.0, 1.8); out.push({ kind: 'menhir', x: s.x + dx * u2 + px * la, z: s.z + dz * u2 + pz * la, foot: 1.5, dy: -0.5, yaw: R.r(0, 360), tp: R.r(-8, 8), tr: R.r(-8, 8), h: mh, r: mr, seed: K.hk(s.h, 500 + k), solid: [mr * 1.6, mh] }); }
      var np = 3 + R.i(3);
      for (k = 0; k < np; k++) { var u3 = R.r(-0.4, 0.4) * Lw, la3 = -side * R.r(14, 26), ph2 = R.r(6, 14), pr = R.r(1.2, 1.9); out.push({ kind: 'pillar', x: s.x + dx * u3 + px * la3, z: s.z + dz * u3 + pz * la3, foot: 2, dy: -R.r(0.5, 2), yaw: R.r(0, 360), tp: R.r(-6, 6), tr: R.r(-6, 6), h: ph2, r: pr, seed: K.hk(s.h, 600 + k), solid: [pr * 1.6, ph2] }); }
    }
  }
  function* bornG(B, R, rad, H, col, sh) {
    var lo = B.lod, n = lo ? 16 : 44, NR = lo ? 9 : 22, ol = F.outline(R, n, 1, R.r(0.72, 0.9)), fl = F.flutes(R, n, R.r(0.09, 0.13)), p = R.r(1.5, 1.9), cx = R.r(-0.24, 0.24) * rad, cz = R.r(-0.24, 0.24) * rad, jy = F.flutes(R, n, 0.5), rows = [], i, j;
    for (i = -1; i <= NR; i++) {
      var hn = i < 0 ? 0 : Math.sin(i / NR * PI / 2), y = i < 0 ? -40 : H * hn, row = [];
      var r = rad * Math.max(Math.pow(1 - Math.pow(hn, p), 1 / p), 0.01) * (1 + 0.18 * Math.pow(Math.max(1 - hn / 0.06, 0), 2)), fw = 1 - K.smooth(0.55, 0.92, hn);
      for (j = 0; j < n; j++) row.push([ol[j][0] * r * (1 + (fl[j] - 1) * fw) + cx * hn * hn, y + H * 0.06 * (jy[j] - 1) * hn * hn * hn, ol[j][1] * r * (1 + (fl[j] - 1) * fw) + cz * hn * hn]);
      rows.push(row);
    }
    if (B.rows) B.rows(rows); else { B.lod = 0; yield* F.gridSurfG(B, rows, col, true); B.lod = lo; }
    if (sh) { var a = R.r(0, 2 * PI); B.push(); B.xf(Math.cos(a) * rad * 0.8, 0, Math.sin(a) * rad * 0.8); yield* bornG(B, R, rad * R.r(0.45, 0.6), H * R.r(0.42, 0.58), col, false); B.pop(); }
  }
  function bornReach(it) {
    var T = [[0, 0]], y0 = it.sink, y1 = it.H * 0.5, m = 0;
    var B = { lod: 0, push: function () { T.push(T[T.length - 1].slice()); }, pop: function () { T.pop(); }, xf: function (x, y, z) { var t = T[T.length - 1]; t[0] += x; t[1] += z; },
      rows: function (rows) {
        var t = T[T.length - 1], i, j, e;
        for (i = 0; i + 1 < rows.length; i++) for (j = 0; j < rows[i].length; j++) {
          var a = rows[i][j], b = rows[i + 1][j], lo = Math.max(a[1], y0), hi = Math.min(b[1], y1);
          if (lo > hi) continue;
          for (e = 0; e < 2; e++) { var u = b[1] === a[1] ? 0 : ((e ? hi : lo) - a[1]) / (b[1] - a[1]); m = Math.max(m, Math.hypot(a[0] + (b[0] - a[0]) * u + t[0], a[2] + (b[2] - a[2]) * u + t[1])); }
        }
      } };
    var g = bornG(B, K.RNG(it.seed), it.rad, it.H, null, true); while (!g.next().done) { }
    return m;
  }
  function dDest(C, R) {
    var D = W.dest(); if (!C.inside(D.x, D.z)) return;
    var Q = K.RNG(K.hk(D.seed >>> 0, 91)), rad = Q.r(480, 540), H = Q.r(640, 740);
    var it = C.add({ kind: 'born', form: true, x: D.x, z: D.z, foot: rad * 1.1, yaw: Q.r(0, 360), rad: rad, H: H, sink: 20, seed: Q.seed(), solid: [rad * 1.15, H * 0.8], foot2: [rad * 1.45, H * 0.5] });
    var rf = it.foot2[0] = Math.max(rad * 1.45, bornReach(it) + 4);
    C.poi({ kind: 'destination', x: D.x, z: D.z, ref: it, dy: H * 0.5, r: rf, top: H, pass: rf + 120 });
  }
  function dFirst(C) {
    var P = W.first && W.first(C.V); if (!P || P.kind !== 'rock' || !C.inside(P.x, P.z)) return;
    var Q = K.RNG(P.s), gh = Q.r(38, 46), gw = Q.r(8, 10);
    var it = C.add({ kind: 'giantShard', form: true, x: P.x, z: P.z, foot: 9, dy: -1.5, yaw: Q.r(0, 360), h: gh, w: gw, seed: Q.seed(), solid: [gw + 0.42 * gh + 4, gh] });
    C.poi({ kind: 'shard', x: P.x, z: P.z, ref: it, dy: gh * 0.5, pass: 42 + gw });
  }
  var FORM_N = 6, FORM_D = 0.16, FORM_C = 0.55;
  function dForms(C, s, R) {
    for (var k = 0; k < FORM_N; k++) {
      var x = C.x0 + R.r(0.08, 0.92) * C.size, z = C.z0 + R.r(0.08, 0.92) * C.size, kp = R.f(), kind = R.f(), a1 = R.f(), a2 = R.f(), a3 = R.f(), yaw = R.r(0, 360), seed = R.seed();
      var wc = C.weights(x, z)[1], coast = K.smooth(0.05, 0.35, wc) * (1 - K.smooth(0.55, 0.85, wc));
      if (kp >= FORM_D + FORM_C * coast) continue;
      var bay = coast > 0.3, rad = bay ? 55 + 75 * a1 : (kind < 0.45 ? 150 + 150 * a1 : kind < 0.8 ? 80 + 90 * a1 : 30 + 30 * a1);
      var dx = x - s.x, dz = z - s.z, dd = Math.sqrt(dx * dx + dz * dz);
      if (s.kind > 0 && dd < 480 + rad) continue;
      var it;
      if (bay) {
        var HB = FORM_K * (260 + 180 * a2), isM = a3 < 0.5;
        it = C.add({ kind: isM ? 'mesa' : 'butte', form: true, x: x, z: z, foot: rad * (isM ? 1.45 : 1.2), yaw: yaw, rad: isM ? rad * 1.2 : rad, H: isM ? HB * 0.8 : HB, sink: 20, seed: seed, solid: [rad * (isM ? 1.55 : 1.3), HB * 1.12], foot2: [rad * (isM ? 1.95 : 1.65), HB * 0.15] });
        C.poi({ kind: 'butte', x: x, z: z, ref: it, dy: HB * 0.5, pass: rad * 1.2 + 80 });
        continue;
      }
      var H = FORM_K * (kind < 0.45 ? 140 + 180 * a2 : kind < 0.8 ? 180 + 180 * a2 : 70 + 70 * a2);
      if (kind < 0.45) it = C.add({ kind: 'mesa', form: true, x: x, z: z, foot: rad * 1.2, yaw: yaw, rad: rad, H: H, seed: seed, solid: [rad * 1.3, H * 1.42], foot2: [rad * 1.62, H * 0.14] });
      else if (kind < 0.8) it = C.add({ kind: 'butte', form: true, x: x, z: z, foot: rad * 1.2, yaw: yaw, rad: rad, H: H, seed: seed, solid: [rad * 1.3, H], foot2: [rad * 1.65, H * 0.15] });
      else it = C.add({ kind: 'gshard', form: true, x: x, z: z, foot: 30, yaw: yaw, h: H, w: rad * 0.7, seed: seed, solid: [rad * 0.7 + 0.42 * H + 6, H] });
      C.poi({ kind: 'form', x: x, z: z, ref: it, dy: H * 0.5, pass: rad * 1.2 + 80 });
    }
  }
  function dAirDir(V) { var w = A.day(0, 0, A.H.clouds, V); return w.x || w.z ? Math.atan2(w.x, w.z) : Math.atan2(V.wind[0], V.wind[1]); }
  function dAir(C, R) {
    if (R.f() < 0.28) C.cloud({ kind: 'range', x: C.x0 + R.r(0.2, 0.8) * C.size, z: C.z0 + R.r(0.2, 0.8) * C.size, foot: 0, dy: R.r(480, 680), dir: dAirDir(C.V) + R.r(-15, 15) * PI / 180, len: R.r(1100, 1900), w: R.r(260, 420), h: R.r(150, 240), seed: R.seed() });
  }
  var HELD_H = 100, HELD_SQ = 0.5;
  function dHeld(C) {
    var V = C.V; if (!V || !V.wind) return;
    var wx = A.wx(0, V); if (wx.oro < 0.5) return;
    var HN = wx.N, w = A.day(0, 0, HELD_H, V), sp = Math.sqrt(w.x * w.x + w.z * w.z);
    var ix0 = Math.floor((C.x0 + C.size / 2) / RS), iz0 = Math.floor((C.z0 + C.size / 2) / RS);
    for (var jz = iz0 - 1; jz <= iz0 + 1; jz++) for (var jx = ix0 - 1; jx <= ix0 + 1; jx++) {
      var h = K.ihash(K.cellHash(jx, jz, C.salt) ^ 0x51ed27);
      if ((K.hk(h, 2) >>> 24) >= 115) continue;
      var cx = (jx + 0.25 + 0.5 * K.hfl(h)) * RS, cz = (jz + 0.25 + 0.5 * K.hfl(K.hk(h, 1))) * RS;
      var half = 900 + 700 * K.hfl(K.hk(h, 3)), ang = K.hfl(K.hk(h, 5)) * PI, ax = Math.cos(ang), az = Math.sin(ang);
      if (Math.abs((w.x * ax + w.z * az) / sp) > HELD_SQ) continue;
      var dy = 1100 + 600 * K.hfl(K.hk(h, 22)), hw = A.day(0, 0, dy, V), nx = -az, nz = ax, sg = w.x * nx + w.z * nz < 0 ? -1 : 1;
      var U = Math.abs(hw.x * nx + hw.z * nz), off = Math.min(PI * U / HN, RS), x = cx + sg * nx * off, z = cz + sg * nz * off;
      if (!C.inside(x, z)) continue;
      if (C.weights(x, z)[1] > 0.5) continue;
      var T = 45 + 30 * K.hfl(K.hk(h, 23)), n = 1 + (K.hk(h, 24) >>> 30 > 1 ? 2 : (K.hk(h, 24) >>> 30));
      C.cloud({ kind: 'lens', x: x, z: z, foot: 0, dy: dy, dir: Math.atan2(ax, az), len: half * (1.0 + 0.4 * K.hfl(K.hk(h, 25))), w: 380 + 320 * K.hfl(K.hk(h, 26)), t: T, n: Math.min(n, 3), flow: [hw.x, 0, hw.z], crest: [cx, cz], seed: K.hk(h, 27) });
    }
  }

  function dSmall(C, R) {
    var f = R.f(), x = C.x0 + R.r(0.1, 0.9) * C.size, z = C.z0 + R.r(0.1, 0.9) * C.size, k, n;
    if (f < 0.2) { n = 1 + R.i(3); for (k = 0; k < n; k++) { var mh = R.r(4, 9), mr = R.r(1, 1.7); C.add({ kind: 'menhir', x: x + R.r(-9, 9), z: z + R.r(-9, 9), foot: 1.5, dy: -0.5, yaw: R.r(0, 360), tp: R.r(-10, 10), tr: R.r(-10, 10), h: mh, r: mr, seed: R.seed(), solid: [mr * 1.6, mh] }); } }
    else if (f < 0.31) { var ph = R.r(6, 13), pr = R.r(1.2, 1.9); C.add({ kind: 'pillar', x: x, z: z, foot: 2, dy: -R.r(0.5, 2), yaw: R.r(0, 360), tp: R.r(-6, 6), tr: R.r(-6, 6), h: ph, r: pr, seed: R.seed(), solid: [pr * 1.6, ph] }); }
    else if (f < 0.48) { n = 2 + R.i(3); for (k = 0; k < n; k++) { var sh2 = R.r(5, 13), sw = R.r(2.5, 5.5); C.add({ kind: 'shard', x: x + R.r(-14, 14), z: z + R.r(-14, 14), foot: 2, yaw: R.r(0, 360), tp: R.r(-25, 25), tr: R.r(-25, 25), h: sh2, w: sw, seed: R.seed(), solid: [sw + 0.3 * sh2, sh2] }); } }
    else if (f < 0.54) { var th = R.r(0, 180); for (k = 0; k < 2; k++) { var sl = R.r(20, 26), ly = 3 + R.i(2); C.add({ kind: 'ruin', x: x + Math.sin(th * PI / 180) * k * sl, z: z + Math.cos(th * PI / 180) * k * sl, foot: sl * 0.5, yaw: th, len: sl, layers: ly, seed: R.seed(), solid: [sl * 0.62, ly * 3 + 4] }); } }
  }
  W.realm({
    id: 'dunes', still: 'dunes', speed: 12, look: 90, margin: 12,
    glsl: DUNES_GLSL,
    layout: { scales: [{ size: DS, radius: 5200 }, { size: 375, radius: 1300 }] },
    field: function (R, V) {
      var wind = A.draw(R, V);
      var hue = R.r(-8, 8);
      return { params: [
        lch(0.615, 0.07, 322 + hue), lch(0.665, 0.066, 330 + hue), lch(0.56, 0.085, 284 + hue * 0.5), lch(0.50, 0.09, 276),
        lch(0.60, 0.09, 262), lch(0.50, 0.10, 260), lch(0.58, 0.045, 296), lch(0.50, 0.05, 285),
        lch(0.75, 0.05, 30, 0.3), [wind[0], wind[1], 2.2, 0], lch(0.42, 0.09, 262), lch(0.86, 0.03, 300)
      ] };
    },
    light: function (R, V) {
      var up = A.upwind(V), el = R.r(A.KEY_EL[0], A.KEY_EL[1]), hz = R.r(0.45, 0.85);
      return {
        sunAz: up + R.r(-A.KEY_AZ, A.KEY_AZ), sunEl: el, sunC: lch(0.97, 0.04, 65, 3.1),
        sky: [lch(0.62, 0.08, 272), lch(0.84, 0.05, 238), lch(0.82, 0.058, 230), lch(0.79, 0.068, 225), lch(0.75, 0.078, 222), lch(0.70, 0.085, 224)],
        skyE: [3, 10, 26, 58], skyW: lch(0.88, 0.07, 45), skyK: [0.5, 8, 0.08, 0],
        glow: [0.3, 6, 0.16, 90], glowC: lch(0.95, 0.06, 65),
        fog: [2.0e-4, 1 / 220, 0, 0.6e-4], fog2: [0.45, 0.02, 0, 0], fogB: [lch(0.56, 0.12, 258), 0.8],
        haze: [1.0e-3 * hz, 30, 24, 0],
        ambU: lch(0.7, 0.1, 240), ambD: lch(0.55, 0.07, 330),
        clLit: lch(0.9, 0.055, 330), clShade: lch(0.67, 0.095, 276), clDeep: lch(0.60, 0.11, 268), clRim: lch(0.98, 0.05, 60, 0.9),
        clK: [0.86, 0.35, 0.6, 0.3], clK2: [0.12, 0.75, 0.75, 0.35], clDetail: [120, 4],
        discR: 1.9, discI: 5, stars: 0, hi: [0.22, 0.45, 0.0016, 0.004], hiC: lch(0.95, 0.03, 330),
        bloom: [1.05, 0.45, 0.16], shafts: 0.5, shaftC: lch(0.95, 0.05, 60), exposure: 1.0, sat: 1.04, lift: [0.0, 0.0, 0.004], gain: [1, 1, 1],
        cl: [7.0, 0.13, 0.0035, 1], inCloudK: 1.04
      };
    },
    air: function (C, R) { dAir(C, R); },
    dest: function (C, R) { dDest(C, R); },
    cell: function (C, R, K2) {
      if (C.scale === 0) { var s = dSite(C.ix, C.iz, C.salt); dGreat(C, s); dForms(C, s, R); dFirst(C); dHeld(C); return; }
      var bx = Math.floor((C.x0 + C.size / 2) / DS), bz = Math.floor((C.z0 + C.size / 2) / DS), out = [], i, j, k;
      for (j = -1; j <= 1; j++) for (i = -1; i <= 1; i++) { var s2 = dSite(bx + i, bz + j, C.salt); if (s2.kind === 1 || s2.kind === 2) { out.length = 0; dDetails(s2, out); for (k = 0; k < out.length; k++) if (C.inside(out[k].x, out[k].z)) C.add(out[k]); } }
      var sh0 = dSite(bx, bz, C.salt), dx = C.x0 + C.size / 2 - sh0.x, dz = C.z0 + C.size / 2 - sh0.z;
      if (sh0.kind === 0 || dx * dx + dz * dz > 600 * 600) dSmall(C, R);
    },
    build: function (it, B, R) {
      switch (it.kind) {
        case 'giantShard': giantShard(B, R, it.h, it.w, D_DARK); break;
        case 'gshard': giantShard(B, R, it.h, it.w, D_ROCK); break;
        case 'mesa': return mesaG(B, R, it.rad, it.H, D_ROCK, it.sink ? { sink: it.sink } : null);
        case 'butte': return butteG(B, R, it.rad, it.H, D_ROCK, it.sink ? { sink: it.sink } : null);
        case 'born': return bornG(B, R, it.rad, it.H, D_PALE, true);
        case 'temple': return templeStepped(B, R, it.size, D_STONE, D_PALE);
        case 'stair': var run = it.drop / Math.tan(26 * PI / 180); stairDown(B, 16, run, it.drop, Math.round(it.drop / 1.6), D_PALE, D_STONE); break;
        case 'stupa': stupa(B, R, it.h, D_STONE, D_PALE); break;
        case 'rampart': rampartSegment(B, R, 27, it.h, D_DARK); break;
        case 'ruin': ruinSegment(B, R, it.len, it.layers, D_STONE); break;
        case 'menhir': B.xf(0, 0, 0, 0, it.tp || 0, it.tr || 0); menhir(B, R, it.h, it.r, D_STONE); break;
        case 'pillar': B.xf(0, 0, 0, 0, it.tp || 0, it.tr || 0); pillar(B, R, it.h, it.r, D_STONE); break;
        case 'shard': B.xf(0, 0, 0, 0, it.tp || 0, it.tr || 0); shard(B, R, it.h, it.w, D_DARK); break;
      }
    },
    cloud: function (cl, PF, R) {
      if (cl.kind === 'lens') { K.lens(PF, R, cl.x, cl.base, cl.z, cl.dir, cl.len, cl.w, cl.t, cl.n, { flow: cl.flow }); return; }
      if (cl.kind === 'range') K.range(PF, R, cl.x - Math.sin(cl.dir) * cl.len / 2, cl.base, cl.z - Math.cos(cl.dir) * cl.len / 2, cl.dir, cl.len, cl.w, cl.h);
    },
    scatter: [
      { mesh: function (mb, R) { K.rock(mb, R, 1, 0.6, [0.9, 0.88, 0.95, 1]); }, cell: 7, grid: 30, density: 0.32, size: [0.25, 1.2], sink: 0.35, tilt: 0.7, stretch: 1 },
      { mesh: function (mb, R) { shard(mb, R, 1, 0.35, [0.8, 0.78, 0.86, 1]); }, cell: 22, grid: 22, density: 0.09, size: [1.6, 5.5], sink: 0.1, tilt: 0.9, stretch: 1.6 },
      { mesh: function (mb, R) { K.rock(mb, R, 1, 0.7, [0.62, 0.6, 0.7, 1]); }, cell: 26, grid: 24, density: 0.2, size: [1.6, 4.6], sink: 0.32, tilt: 0.5, stretch: 1.2, salt: 7 }
    ],
    ribbons: function (V) { var sand = lch(0.9, 0.04, 60); return { count: 20, box: 260, length: 70, width: 14, lift: 5, wind: A.vec3(V, A.H.veils, 0), color: [sand[0] * 0.95, sand[1] * 0.92, sand[2] * 0.95, 0.24] }; }
  });
})();
