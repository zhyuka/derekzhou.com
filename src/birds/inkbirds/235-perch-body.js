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

     The shape (the hub's next review, 2026-12-26: ten widths can't tell a round head from a pointed one, and the five
     spheres read at true size as a spearhead, a paintbrush; so it drew the shape beside the photo until it read as a bird
     at 75 px and at 25 px): in shares of its length from the crown, toward the breast, a head of its own (a sphere, round
     from any side), eight spheres down its body close enough that the hull of their discs reads as a curve at 3x (no
     straight sides), a tail of three stations, wide at its root, waisted, and spread to a square end with rounded
     corners and a shallow notch, and a stout beak, a wedge from inside the head to a point, level in the air.
     Its head turns off its body (headAt): in the photo nearly every bird looks to one side, so its beak shows from behind
     and before too. In the bird's own frame (x forward: up its body when perched; y left; z up: its back), spans, about
     the folded wings: the crown BODY.xc over the shoulder (the wings' root, vertex 0), the tail's end BODY.xt below it, the
     axis BODY.zax toward the breast. Seen as near flat as the perched bird is drawn (230 placeAt's flattening), the pass
     (fs-paper-2) draws its outline exact and antialiased from fourteen points a bird (no mesh: a closed mesh's every edge
     is shared, so the pass would draw its outline hard, stepped, and the night's halo would find no outline). Each of the
     body's sections an ellipse, its breadth BODY.kap of its depth (a bird is deeper than broad); the head and the beak
     round. Drawn over its folded wings, nothing of them showing, in one calm tone: its light changes smoothly round it
     (bodyLight's six sides' light, blended between their middles: no facet's edge).
     Its folded wings lie inside it (bodySq): nothing past its outline when it is settled. It grows out of the wings'
     root over the flare's last 0.15 s as the wings fold (their fold, 230 poseFly) and goes back in on the leap
     (BLEND_T[1], as the wings open): its size only, never its opacity. Its feet stay FOOT_K of the way from the shoulder
     to the wings' tips (230 footOf): part of it hangs below where it lands */
  var BODY = { xc: 0.075, xt: -0.37, zax: -0.035, kap: 0.94,
    head: [0.122, 0.036, 0.122],   // (its place down the axis from the crown, toward the breast, its radius: shares of its length)
    st: [[0.185, 0.022, 0.131], [0.255, 0.010, 0.152], [0.33, 0.003, 0.168], [0.41, 0, 0.174], [0.49, 0, 0.168], [0.56, -0.004, 0.148], [0.625, -0.012, 0.119], [0.68, -0.02, 0.093]],   // (the body's spheres, so)
    tail: [[0.66, -0.022, 0.080], [0.80, -0.028, 0.074], [1.0, -0.034, 0.096]], corner: 0.022, notch: 0.018,   // (its three stations: place, toward the breast, half width; between them as the pass draws it, fs-paper-2; its end's corners rounded, its notch)
    beak: [0.045, 0.012, 0.056, 0.19, 0.042, 0.008],   // (from the head's centre: its root along its way, down, its half width; its tip so: stout, a wedge)
    kinds: { crow: { k: 1.06 }, swallow: { slim: 0.96, tail: 0.07, notch: 0.06 } } };   // (the crow larger; the swallow slimmer, its tail longer and its notch deeper)
  var BDEF = {}, SQM = 0.86, SQ3 = new Float64Array(3);   // (SQM: the folded wings kept inside the body by this share of its radius: a facet's edge and the pass's filter clear of its outline)
  /* a kind's body in its own frame (spans): its nine spheres (x, z, radius: the head first), the tail's three stations
     (x, z, half width), the beak's (its root and tip along its way and down, their half widths), its length */
  function bodyDef(kind) {
    var d = BDEF[kind]; if (d) return d;
    var o = BODY.kinds[kind] || {}, K = o.k || 1, sl = o.slim || 1, L = (BODY.xc - BODY.xt) * K, xc = BODY.xc * K, i, T = BODY.tail, st;
    d = BDEF[kind] = { L: L, xc: xc, xt: xc - L * (1 + (o.tail || 0)), S: new Float64Array(27), T: new Float64Array(9), K: new Float64Array(6), corner: BODY.corner * L, notch: (o.notch || BODY.notch) * L };
    for (i = 0; i < 9; i++) { st = i ? BODY.st[i - 1] : BODY.head; d.S[3 * i] = xc - L * st[0]; d.S[3 * i + 1] = BODY.zax - st[1] * L; d.S[3 * i + 2] = st[2] * L * (i ? sl : 1); }
    for (i = 0; i < 3; i++) { st = T[i]; d.T[3 * i] = xc - L * (st[0] + (i === 2 ? o.tail || 0 : 0)); d.T[3 * i + 1] = BODY.zax - st[1] * L; d.T[3 * i + 2] = st[2] * L * sl; }
    for (i = 0; i < 6; i++) d.K[i] = BODY.beak[i] * L;
    return d;
  }
  /* its share grown: 1 perched; over the flare's last 0.15 s as its wings fold; back to 0 over the leap's crossfade */
  function bodyGrow(b) {
    if (b.st === 'perch') return 1;
    if (b.st === 'land') return smoothK(0.75, 1, flareAt(b));
    return (b.st === 'fly' || b.st === 'appr') && TD - b.lvT < BLEND_T[1] ? 1 - smoothK(0, BLEND_T[1], TD - b.lvT) : 0;
  }
  /* the tail's half width at x (its frame), the pass's: from its root to its waist h2 + (h1 - h2)(1 - f)^2, from there to
     its end h2 + (h3 - h2)f^1.6 */
  function tailHw(T, x) {
    var f;
    if (x >= T[3]) { f = clamp((T[0] - x) / (T[0] - T[3]), 0, 1); return T[5] + (T[2] - T[5]) * (1 - f) * (1 - f); }
    f = clamp((T[3] - x) / (T[3] - T[6]), 0, 1); return T[5] + (T[8] - T[5]) * Math.pow(f, 1.6);
  }
  /* a point of its folded wings (its frame, spans) moved w of the way inside the grown body: down its axis no higher
     than the head's centre and no higher than the tail's notch, and about its axis within SQM of the section there (its
     ellipse: breadth kap, depth 1) */
  function bodySq(d, x, y, z, w, o) {
    var S = d.S, T = d.T, xs = clamp(x, d.xt + 0.03 * d.L + d.notch, S[0]), za, r, i, u;
    if (xs >= S[24]) {
      for (i = 0; i < 7 && xs < S[3 * i + 3]; i++);
      u = (S[3 * i] - xs) / (S[3 * i] - S[3 * i + 3]); za = S[3 * i + 1] + (S[3 * i + 4] - S[3 * i + 1]) * u; r = S[3 * i + 2] + (S[3 * i + 5] - S[3 * i + 2]) * u;
    } else { i = xs >= T[3] ? 0 : 3; u = clamp((T[i] - xs) / (T[i] - T[i + 3]), 0, 1); za = T[i + 1] + (T[i + 4] - T[i + 1]) * u; r = tailHw(T, xs); }
    var dy = y, dz = z - za, rho = Math.sqrt(dy * dy / (BODY.kap * BODY.kap) + dz * dz), f = rho > SQM * r ? SQM * r / rho : 1;
    o[0] = x + (xs - x) * w; o[1] = y + (dy * f - y) * w; o[2] = z + (za + dz * f - z) * w;
    return o;
  }
  /* its head's turn (deg, about the up: its beak's way off its body's, left of it positive) drawn now: a perched bird's
     from its perch (264 headStep), held as last drawn into the leap */
  function headAt(b, s) {
    var P = b.P;
    if (P && (b.st === 'perch' || b.st === 'land')) s.headY = P.hd0 + (P.hd1 - P.hd0) * ease(P.hdD > 0 ? (TD - P.hdT) / P.hdD : 1);
    return s.headY;
  }
  /* its body on the window (device px, y up), fourteen points: its nine spheres (x, y, radius), the tail's three stations
     (x, y, half width; the root's w its end's corners' radius, the waist's its notch's depth), the beak's root and tip
     (x, y, half width): its form grown about the wings' root (s.V0), placed and flattened as its wings (230 placeAt); the
     sections' radius on the window by the eye's way round its axis; into s.BT, and the sides' turn on the window
     (s.bodyPhi, s.bodySgn) */
  var BW3 = new Float64Array(3), BD = new Float64Array(6);   // (BD: the drawn body's growth, flattening, size and its axes along the view: bodyWin's)
  /* a point of its frame grown, placed and flattened as its wings are, on the window: its radius there */
  function bodyWin(s, C, x, y, z, rad, j) {
    var B = s.B, V0 = s.V0, g = BD[0], q = BD[1], sp = BD[2], d0 = BD[3], d1 = BD[4], d2 = BD[5];
    var vx = V0[0] + (x - V0[0]) * g, vy = V0[1] + (y - V0[1]) * g, vz = V0[2] + (z - V0[2]) * g;
    var e = q * ((vx - V0[0]) * d0 + (vy - V0[1]) * d1 + (vz - V0[2]) * d2) * sp, X = vx * sp - e * d0, Y = vy * sp - e * d1, Z = vz * sp - e * d2;
    for (var c = 0; c < 3; c++) BW3[c] = s.body[c] + X * B[c] + Y * B[3 + c] + Z * B[6 + c];
    var zc = winAt(C, BW3[0], BW3[1], BW3[2], s.BT, 4 * j); if (!(zc > 0.5)) return false;
    s.BT[4 * j + 2] = rad / zc; s.BT[4 * j + 3] = 0; return true;
  }
  function bodyDraw(b, s, C) {
    var g = s.bodyG; if (!(g > 0)) return false;
    var d = bodyDef(s.kind), B = s.B, sp = b.sz, k = (VW.outW / 2) / VW.tanX, gk = g * sp * k, i;
    var ex = -s.body[0], ey = -s.body[1], ez = -s.body[2], eY = ex * B[3] + ey * B[4] + ez * B[5], eZ = ex * B[6] + ey * B[7] + ez * B[8], en = Math.sqrt(eY * eY + eZ * eZ);
    var cy = en > 1e-9 ? eY / en : Math.SQRT1_2, cz = en > 1e-9 ? eZ / en : Math.SQRT1_2, rk = Math.sqrt(BODY.kap * BODY.kap * cz * cz + cy * cy) * gk;
    BD[0] = g; BD[1] = s.flat || 0; BD[2] = sp;
    BD[3] = B[0] * C.f[0] + B[1] * C.f[1] + B[2] * C.f[2]; BD[4] = B[3] * C.f[0] + B[4] * C.f[1] + B[5] * C.f[2]; BD[5] = B[6] * C.f[0] + B[7] * C.f[1] + B[8] * C.f[2];
    for (i = 0; i < 9; i++) if (!bodyWin(s, C, d.S[3 * i], 0, d.S[3 * i + 1], d.S[3 * i + 2] * (i ? rk : gk), i)) return false;
    for (i = 0; i < 3; i++) if (!bodyWin(s, C, d.T[3 * i], 0, d.T[3 * i + 1], d.T[3 * i + 2] * rk, 9 + i)) return false;
    var sw = s.BT[46] / d.T[8]; s.BT[39] = d.corner * sw; s.BT[43] = d.notch * sw * gk / rk;   // (its end's corners and notch on the window, by its end's own scale there)
    /* its beak: from the head's centre along its way (level in the air: its pitch turned back, and its head's turn off its
       body's way) and down */
    var p = PERCH.pitch * DEG, cp = Math.cos(p), spp = Math.sin(p), hy = headAt(b, s) * DEG, ch = Math.cos(hy), sh = Math.sin(hy), K = d.K;
    var wx = ch * cp, wy = sh, wz = -ch * spp, hx = d.S[0], hz = d.S[1];
    if (!bodyWin(s, C, hx + K[0] * wx - K[1] * spp, K[0] * wy, hz + K[0] * wz - K[1] * cp, K[2] * gk, 12)) return false;
    if (!bodyWin(s, C, hx + K[3] * wx - K[4] * spp, K[3] * wy, hz + K[3] * wz - K[4] * cp, K[5] * gk, 13)) return false;
    /* the sides: the eye's angle about its axis (from its left toward its back), and which way that angle turns across
       the axis on the window (the pass's offset across it, right of the axis from the crown down) */
    var ph = Math.atan2(eZ, eY), ax = s.BT[44] - s.BT[0], ay = s.BT[45] - s.BT[1], al = Math.sqrt(ax * ax + ay * ay) || 1;
    var tx = -Math.sin(ph) * B[3] + Math.cos(ph) * B[6], ty = -Math.sin(ph) * B[4] + Math.cos(ph) * B[7], tz = -Math.sin(ph) * B[5] + Math.cos(ph) * B[8];
    var tr = tx * C.r[0] + ty * C.r[1] + tz * C.r[2], tu = tx * C.u[0] + ty * C.u[1] + tz * C.u[2];
    s.bodyPhi = ph; s.bodySgn = tr * (-ay / al) + tu * (ax / al) >= 0 ? 1 : -1;
    return true;
  }
  /* its six sides' light (linear, before the grade), as the wings' facets are lit (facetpose's light, its constants
     LT): each side's normal (about its axis, from its left, 60 deg a side), in facetpose's axes (y and z swapped); the
     pass blends between them round it, so each its own normal's light, never flipped to face the eye (a side past the
     outline its rim's) */
  function bodyLight(s) {
    var LT = FP2.LT, sd = LZ.sunDir, sv = LZ.sunVis, sc = LZ.sunC, au = LZ.ambU, ad = LZ.ambD, cl = LZ.clLit, eye = EYEZ, B = s.B, kk, c;
    var back = Math.max(0, -(eye[0] * sd[0] + eye[1] * sd[1] + eye[2] * sd[2]));
    for (kk = 0; kk < 6; kk++) {
      var a = (90 + 60 * kk) * DEG, ca = Math.cos(a), sa = Math.sin(a);
      var nx = ca * B[3] + sa * B[6], nz = ca * B[4] + sa * B[7], ny = ca * B[5] + sa * B[8], ne = nx * eye[0] + ny * eye[1] + nz * eye[2];
      ne = Math.max(ne, 0);
      var dS = nx * sd[0] + ny * sd[1] + nz * sd[2], direct = sv * clamp((dS + LT.WRAP) / (1 + LT.WRAP), 0, 1), through = sv * LT.TRANS * Math.max(-dS, 0);
      var wsky = LT.SKYT + (1 - LT.SKYT) * (0.5 + 0.5 * nz), bnc = LT.BOUNCE * Math.max(-nz, 0) * LZ.seaLit, rim = sv * LT.RIM * Math.pow(1 - ne, LT.RIM_P) * (0.4 + 0.6 * back);
      for (c = 0; c < 3; c++) s.BFE[3 * kk + c] = LT.GAIN * LT.PAPER[c] * (LT.SUN_K * sc[c] * (direct + through + rim) + ad[c] + (au[c] - ad[c]) * wsky + bnc * cl[c]);
    }
  }
