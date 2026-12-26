  /* ---------------- the perched body: a bird on its perch has a body, its folded wings on its sides ---------------- */

  /* (the hub's review of #727, 2026-12-26, on the owner's photo of blackbirds on wires and his "should be more like this":
     folded wings alone read at true size as a post with a bar on top, a closed umbrella; pose alone can't make a bird,
     for folded wings have no head and no breast) a bird on its perch has a BODY whose whole outline is the photo's birds;
     in the air nothing changes. Measured on 25 birds of the photo (the hub's), the long axis 51-88 deg from level (median
     71), the width over the length in ten equal parts from the crown to the tail's end, median (quartiles): .21 (.20-.24),
     .28 (.26-.33), .34 (.30-.37), .35 (.32-.38), .34 (.32-.37), .30 (.27-.34), .22 (.20-.26), .18 (.15-.21), .16 (.15-.18),
     .17 (.15-.18): a round crown, no thin neck, fullest at 30-50 %, narrowing to a tail half as wide with a squared end.
     Side on the head a little forward with a short beak, the back one smooth line, the breast the rounder side; from
     before and behind symmetrical, no beak from behind.

     Its form: five spheres along its axis (the head, the breast, the belly), a tail (a frustum, its end square) and a
     beak (a wedge), in the bird's own frame (x forward: up its body when perched; y left; z up: its back), spans, about
     the folded wings: the crown BODY.xc over the shoulder (the wings' root, vertex 0), the tail's end BODY.xt below it,
     the axis BODY.zax toward the breast. Seen as near flat as the perched bird is drawn (230 placeAt's flattening), a
     chain of spheres outlines as the hull of its discs on the window: the pass (fs-paper-2) draws that outline exact and
     antialiased from nine points a bird (no mesh: a closed mesh's every edge is shared, so the pass would draw its
     outline hard, stepped, and the night's halo would find no outline). Each section an ellipse, its breadth BODY.kap of
     its depth (a bird is deeper than broad): from before or behind, its axis leaning toward or from the eye, it drew
     12 % wider over its length than side on, past the photo's quartiles. Its sides: six planes about its axis, each lit
     as a facet (their light, their tone's step: 30-35 after the wings' 30), so it reads as the wings' paper.
     Its folded wings lie inside it, on its sides (bodySq): nothing past its outline when it is settled; the wings' own
     planes show over its near side, as a bird's folded wing on its flank. It grows out of the wings' root over the
     flare's last 0.15 s as the wings fold (their fold, 230 poseFly) and goes back in on the leap (BLEND_T[1], as the
     wings open): its size only, never its opacity. Its feet stay FOOT_K of the way from the shoulder to the wings' tips
     (230 footOf), three fifths down the body from the crown: two fifths of it hangs below where it lands */
  var BODY_ST = [[0.10, 0.098, 0.045], [0.30, 0.172, 0.012], [0.40, 0.175, 0], [0.47, 0.152, -0.01], [0.57, 0.12, -0.015]];   // the spheres: [its place down the axis from the crown, its radius, its centre toward the breast] (shares of its length)
  var BODY = { xc: 0.075, xt: -0.37, zax: -0.035, kap: 0.88, tail: [0.6, 1, 0.092, 0.076, -0.02] /* (from, to; its half width at each; toward the breast) */, beak: [0.13, 0.055, 0.04] /* (its root down the axis, its reach past the head, its half width at the root: short and stout; at 0.027 it read at 3x as a needle) */,
    kinds: { crow: { k: 1.06 }, swallow: { slim: 0.96, xt: -0.4, notch: 0.06 } } };   // (the crow larger, the swallow slimmer, its tail longer and notched)
  var BDEF = {}, SQM = 0.86, SQ3 = new Float64Array(3);   // (SQM: the folded wings kept inside the body by this share of its radius: a facet's edge and the pass's filter clear of its outline)
  /* a kind's body in its own frame: the spheres (x, z, radius), the tail's two ends (x, z, half width), the beak's root
     (x, z, half width) and tip (x, z), spans */
  function bodyDef(kind) {
    var d = BDEF[kind]; if (d) return d;
    var o = BODY.kinds[kind] || {}, K = o.k || 1, sl = o.slim || 1, xc = BODY.xc * K, L = (BODY.xc - (o.xt || BODY.xt)) * K, i, T = BODY.tail, bk = BODY.beak, p = PERCH.pitch * DEG;
    d = BDEF[kind] = { L: L, xc: xc, xt: xc - L, S: new Float64Array(15), T: new Float64Array(6), K: new Float64Array(5), notch: (o.notch || 0) * L };
    for (i = 0; i < 5; i++) { d.S[3 * i] = xc - L * BODY_ST[i][0]; d.S[3 * i + 1] = BODY.zax - BODY_ST[i][2] * L; d.S[3 * i + 2] = BODY_ST[i][1] * L * sl; }
    d.T[0] = xc - L * T[0]; d.T[1] = BODY.zax - T[4] * L; d.T[2] = T[2] * L * sl; d.T[3] = xc - L * T[1]; d.T[4] = d.T[1]; d.T[5] = T[3] * L * sl;
    var bx = xc - L * bk[0], bz = BODY.zax - BODY_ST[0][2] * L, reach = d.S[2] + bk[1] * L;   // (level forward in the air when perched: its pitch turned back)
    d.K[0] = bx; d.K[1] = bz; d.K[2] = bk[2] * L; d.K[3] = bx + Math.cos(p) * reach; d.K[4] = bz - Math.sin(p) * reach;
    return d;
  }
  /* its share grown: 1 perched; over the flare's last 0.15 s as its wings fold; back to 0 over the leap's crossfade */
  function bodyGrow(b) {
    if (b.st === 'perch') return 1;
    if (b.st === 'land') return smoothK(0.75, 1, flareAt(b));
    return (b.st === 'fly' || b.st === 'appr') && TD - b.lvT < BLEND_T[1] ? 1 - smoothK(0, BLEND_T[1], TD - b.lvT) : 0;
  }
  /* a point of its folded wings (its frame, spans) moved w of the way inside the grown body: down its axis no higher
     than the head's centre and no lower than the tail's end, and about its axis within SQM of the section there (its
     ellipse: breadth kap, depth 1) */
  function bodySq(d, x, y, z, w, o) {
    var S = d.S, xs = clamp(x, d.xt + 0.03 * d.L, S[0]), za, r, i, u;
    if (xs >= S[12]) {
      for (i = 0; i < 3 && xs < S[3 * i + 3]; i++);
      u = (S[3 * i] - xs) / (S[3 * i] - S[3 * i + 3]); za = S[3 * i + 1] + (S[3 * i + 4] - S[3 * i + 1]) * u; r = S[3 * i + 2] + (S[3 * i + 5] - S[3 * i + 2]) * u;
    } else { u = clamp((d.T[0] - xs) / (d.T[0] - d.T[3]), 0, 1); za = d.T[1] + (d.T[4] - d.T[1]) * u; r = d.T[2] + (d.T[5] - d.T[2]) * u; }
    var dy = y, dz = z - za, rho = Math.sqrt(dy * dy / (BODY.kap * BODY.kap) + dz * dz), f = rho > SQM * r ? SQM * r / rho : 1;
    o[0] = x + (xs - x) * w; o[1] = y + (dy * f - y) * w; o[2] = z + (za + dz * f - z) * w;
    return o;
  }
  /* its body on the window (device px, y up): the five spheres (x, y, radius, 1/depth), the tail's ends (x, y, half
     width, 1/depth), the beak's root (x, y, half width, 1/depth) and tip (x, y, the notch's depth, 1/depth): its form
     grown about the wings' root (s.V0), placed and flattened as its wings (230 placeAt); the sections' radius on the
     window by the eye's way round its axis; into s.BT, and the sides' turn on the window (s.bodyPhi, s.bodySgn) */
  var BW3 = new Float64Array(3), BD = new Float64Array(6);   // (BD: the drawn body's growth, flattening, size and its axes along the view: bodyWin's)
  /* a point of its frame (y 0) grown, placed and flattened as its wings are, on the window: its radius there, its 1/depth */
  function bodyWin(s, C, x, z, rad, j) {
    var B = s.B, V0 = s.V0, g = BD[0], q = BD[1], sp = BD[2], d0 = BD[3], d1 = BD[4], d2 = BD[5];
    var vx = V0[0] + (x - V0[0]) * g, vy = V0[1] - V0[1] * g, vz = V0[2] + (z - V0[2]) * g;
    var e = q * ((vx - V0[0]) * d0 + (vy - V0[1]) * d1 + (vz - V0[2]) * d2) * sp, X = vx * sp - e * d0, Y = vy * sp - e * d1, Z = vz * sp - e * d2;
    for (var c = 0; c < 3; c++) BW3[c] = s.body[c] + X * B[c] + Y * B[3 + c] + Z * B[6 + c];
    var zc = winAt(C, BW3[0], BW3[1], BW3[2], s.BT, 4 * j); if (!(zc > 0.5)) return false;
    s.BT[4 * j + 2] = rad / zc; s.BT[4 * j + 3] = 1 / zc; return true;
  }
  function bodyDraw(b, s, C) {
    var g = s.bodyG; if (!(g > 0)) return false;
    var d = bodyDef(s.kind), B = s.B, sp = b.sz, k = (VW.outW / 2) / VW.tanX, i;
    var ex = -s.body[0], ey = -s.body[1], ez = -s.body[2], eY = ex * B[3] + ey * B[4] + ez * B[5], eZ = ex * B[6] + ey * B[7] + ez * B[8], en = Math.sqrt(eY * eY + eZ * eZ);
    var cy = en > 1e-9 ? eY / en : Math.SQRT1_2, cz = en > 1e-9 ? eZ / en : Math.SQRT1_2, rk = Math.sqrt(BODY.kap * BODY.kap * cz * cz + cy * cy) * g * sp * k;
    BD[0] = g; BD[1] = s.flat || 0; BD[2] = sp;
    BD[3] = B[0] * C.f[0] + B[1] * C.f[1] + B[2] * C.f[2]; BD[4] = B[3] * C.f[0] + B[4] * C.f[1] + B[5] * C.f[2]; BD[5] = B[6] * C.f[0] + B[7] * C.f[1] + B[8] * C.f[2];
    for (i = 0; i < 5; i++) if (!bodyWin(s, C, d.S[3 * i], d.S[3 * i + 1], d.S[3 * i + 2] * rk, i)) return false;
    if (!bodyWin(s, C, d.T[0], d.T[1], d.T[2] * rk, 5) || !bodyWin(s, C, d.T[3], d.T[4], d.T[5] * rk, 6)) return false;
    if (!bodyWin(s, C, d.K[0], d.K[1], d.K[2] * g * sp * k, 7) || !bodyWin(s, C, d.K[3], d.K[4], d.notch * g * sp * k, 8)) return false;
    /* the sides: the eye's angle about its axis (from its left toward its back), and which way that angle turns across
       the axis on the window (the pass's offset across it, right of the axis from the crown down) */
    var ph = Math.atan2(eZ, eY), ax = s.BT[16] - s.BT[0], ay = s.BT[17] - s.BT[1], al = Math.sqrt(ax * ax + ay * ay) || 1;
    var tx = -Math.sin(ph) * B[3] + Math.cos(ph) * B[6], ty = -Math.sin(ph) * B[4] + Math.cos(ph) * B[7], tz = -Math.sin(ph) * B[5] + Math.cos(ph) * B[8];
    var tr = tx * C.r[0] + ty * C.r[1] + tz * C.r[2], tu = tx * C.u[0] + ty * C.u[1] + tz * C.u[2];
    s.bodyPhi = ph; s.bodySgn = tr * (-ay / al) + tu * (ax / al) >= 0 ? 1 : -1;
    return true;
  }
  /* its six sides' light (linear, before the grade), as the wings' facets are lit (facetpose's light, its constants
     LT): each side's normal (about its axis, from its back, 60 deg a side), in facetpose's axes (y and z swapped) */
  function bodyLight(s) {
    var LT = FP2.LT, sd = LZ.sunDir, sv = LZ.sunVis, sc = LZ.sunC, au = LZ.ambU, ad = LZ.ambD, cl = LZ.clLit, eye = EYEZ, B = s.B, kk, c;
    var back = Math.max(0, -(eye[0] * sd[0] + eye[1] * sd[1] + eye[2] * sd[2]));
    for (kk = 0; kk < 6; kk++) {
      var a = (90 + 60 * kk) * DEG, ca = Math.cos(a), sa = Math.sin(a);
      var nx = ca * B[3] + sa * B[6], nz = ca * B[4] + sa * B[7], ny = ca * B[5] + sa * B[8], ne = nx * eye[0] + ny * eye[1] + nz * eye[2];
      if (ne < 0) { nx = -nx; ny = -ny; nz = -nz; ne = -ne; }
      var dS = nx * sd[0] + ny * sd[1] + nz * sd[2], direct = sv * clamp((dS + LT.WRAP) / (1 + LT.WRAP), 0, 1), through = sv * LT.TRANS * Math.max(-dS, 0);
      var wsky = LT.SKYT + (1 - LT.SKYT) * (0.5 + 0.5 * nz), bnc = LT.BOUNCE * Math.max(-nz, 0) * LZ.seaLit, rim = sv * LT.RIM * Math.pow(1 - ne, LT.RIM_P) * (0.4 + 0.6 * back);
      for (c = 0; c < 3; c++) s.BFE[3 * kk + c] = LT.GAIN * LT.PAPER[c] * (LT.SUN_K * sc[c] * (direct + through + rim) + ad[c] + (au[c] - ad[c]) * wsky + bnc * cl[c]);
    }
  }
