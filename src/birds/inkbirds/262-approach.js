  /* ---------------- the approach ---------------- */
  function startApproach(b, P, delay) {
    splitOff(b);
    b.st = 'appr'; b.P = P; b.hT = t; b.vLo = airLo(b); b.vHi = airHi(b); P.t0 = t + (delay || 0); P.tries = P.d0 = P.tau0 = P.go = P.hold = 0; P.turned = P.viaGate = false;
    P.D = perchDepth(b, P.k); P.rest = null; P.rx = 0;
    PW.appr = b; PERCHED.push(b);
  }
  /* the perch's place in the world now (its body's rest point: over its foot by its standing height) and its motion */
  var PF2 = [0, 0], PFQ = [0, 0, 0];
  function perchWorld(b, C, dt) {
    var P = b.P; perchFoot(P, PF2);
    if (!(PF2[0] === PF2[0])) return false;
    var up = P.rest || 0.42 * perchSpan(b, P.k);   // (CSS px from its feet up to its body, and P.rx across: the rest rule's, once it is known)
    rayAt(C, PF2[0], PF2[1], P.D, PFQ);   // (the perch's motion is its foot's: the body's rest over it changing (a crouch, a turn) is not the perch moving)
    var et = t - (P.tAt === undefined ? t - dt : P.tAt); P.tAt = t;   // (the time since it was last placed: a step missed counts)
    if (P.ok && et > 1e-4) { var k = b.fa && b.st === 'appr' ? 1 : Math.min(1, et / 0.12);   // (the visit's first arrival, in at the cut as the eye's motion begins: the perch's motion as it is, not eased up to from rest)
      for (var i = 0; i < 3; i++) P.v[i] += ((PFQ[i] - P.af[i]) / et - P.v[i]) * k; }
    else camV(P.v);
    P.af.set(PFQ);
    rayAt(C, PF2[0] + (P.rx || 0), PF2[1] - up, P.D, P.at); P.ok = true; P.foot.set(PF2);
    return true;
  }
  /* a landing's airspeeds: a gull's whole range, not its cruise's (slow flight down to 0.45 of its pace, feet and flaps
     down; a powered burst or a shallow dive up to twice it, as a gull hangs by a ship into a head wind), so it can hold
     a perch that rides the camera through the wind (into a head wind it flies the camera's speed and the wind's; with a
     tail wind, slower) */
  function airLo(b) { return 0.45 * b.K.v; }
  function airHi(b) { return 2 * b.K.v; }
  /* the airspeed it needs to keep pace with the perch (the perch's velocity less the wind's) */
  function airNeed(Vp) { var x = Vp[0] - WINDV[0], y = Vp[1], z = Vp[2] - WINDV[2]; return len3(x, y, z); }
  function windOn(a) { return WINDV[0] * a[0] + WINDV[2] * a[2]; }   // (the wind along a level axis: a camera's r or f)
  function canHold(b, Vp) { var n = airNeed(Vp); return n <= 0.95 * airHi(b) && n >= 0.8 * airLo(b); }
  /* the most it can close on the perch along the line to it (m/s), its velocity over the ground the perch's less the
     closing, its airspeed within the landing's range (a bird ahead of the perch is caught up by it: it flies on the
     perch's way, slower; one beside it comes in sideways, quicker); never under 2, never so quick it arrives in under
     2.5 s */
  function closeMax(b, Vp, ex, ey, ez, d) {
    var vx = Vp[0] - WINDV[0], vy = Vp[1], vz = Vp[2] - WINDV[2], pe = vx * ex + vy * ey + vz * ez, vv = vx * vx + vy * vy + vz * vz;
    var vm = 0.9 * airHi(b), vn = airLo(b), qo = pe * pe - vv + vm * vm, qi = pe * pe - vv + vn * vn;
    /* its airspeed at a closing vc: sqrt(vv - 2 pe vc + vc^2), least at vc = pe. Under its slowest only between the roots
       pe -+ sqrt(qi): the slower side kept where it is there (no turning about), else the quicker side */
    var outer = qo > 0 ? pe + Math.sqrt(qo) : 0, vc;
    if (qi <= 0) vc = outer;
    else { var inner = pe - Math.sqrt(qi), upper = pe + Math.sqrt(qi); vc = inner >= 2 ? inner : outer >= upper ? outer : 0; }
    var v = clamp(Math.min(vc, d / 2.5), 2, 1.15 * b.K.v), lo = 0.72 * b.K.v;
    /* (2026-12-10) a bird ahead of a perch coming at it and flying on away from it through the air: the quicker side
       clamped can leave it a want the other way slower than its ordinary floor, a turn about made at its slowest while
       it drifts across the line (perch 390x844 seed 8 sent to the Email link at the window's edge: out past it and in
       again 5.2 m from its perch). Then it closes at pe: the perch catches it up as it flies on, never turning about */
    if (qi <= 0 && pe >= 2 && v > pe && v < outer && vv - 2 * pe * v + v * v < lo * lo && (b.v[0] - WINDV[0]) * ex + b.v[1] * ey + (b.v[2] - WINDV[2]) * ez > 0) v = pe;
    return v;
  }
  function closeOn(b, P, rx, ry, rz, d, D) { var e = d || 1; return closeMax(b, P.v, rx / e, ry / e, rz / e, D); }   // (closeMax toward the perch from r, d its length)
  /* the gate: on the window wide of the perch on the bird's side, a little over it, as little deeper than the perch as
     makes the last leg PGATE m: so it comes in from the side and beyond, matching the perch's motion as it closes
     (from straight ahead it could close only by flying slower than the camera, barely over its stall) */
  var GQ = [0, 0, 0], GP = { x: 0, y: 0, z: 0, n: 0 }, GA = [0, 0, 0];
  function gateFor(b, P, C, aFix) {
    /* tried every 30 deg round the foot on the window, 0.36 of its least side and 0.12 of its longest out (kept a margin in): the
       one wanting least depth for a last leg of PGATE m (the most from the side: the quickest in), the bird's own side
       first (each 30 deg from it costs 2 m), over it rather than under; in a group (260 notice) its leader's side
       (aFix: the side of its perch the first of them came in by), each 30 deg from it costing 20 m */
    var q = projB(b, C), a0, hc = aFix === undefined ? 2 : 20;
    if (aFix !== undefined) a0 = aFix;
    else if (q.z > 0.5) a0 = Math.atan2(q.y - P.foot[1], q.x - P.foot[0]);
    else a0 = (b.p[0] - C.pos[0]) * C.r[0] + (b.p[2] - C.pos[2]) * C.r[2] >= 0 ? -0.5 : Math.PI + 0.5;
    var L = 0.36 * Math.min(W, H) + 0.12 * Math.max(W, H), best = null, bs = 1e9, k, dz, wr = P.li < 0 ? 0 : windOn(C.r), ba = a0;
    rayAt(C, P.foot[0], P.foot[1], P.D, GA);
    if (slackPerch(b, P)) {   // (a slack perch: its gate beside it at its own depth, if one fits on the window: see slackPerch)
      for (k = 0; k < 12; k++) {
        var sk = Math.ceil(k / 2), sa = a0 + (k % 2 ? 1 : -1) * sk * Math.PI / 6;
        if (Math.abs(Math.cos(sa)) < 0.86) continue;   // (beside it: within 30 deg of level on the window, never over or under it)
        var sx = clamp(P.foot[0] + Math.cos(sa) * L, 0.1 * W, 0.9 * W), sy = clamp(P.foot[1] + Math.sin(sa) * L, 0.08 * H, 0.9 * H);
        rayAt(C, sx, sy, P.D, GQ); if (dist3(GQ, GA) < SLACK_GATE) continue;
        var ss = hc * sk + 60 * Math.max(0, sy - P.foot[1]) / H;
        if (ss < bs) { bs = ss; best = [sx, sy, P.D]; ba = sa; }
      }
      if (best) { P.ga = ba; return best; }
    }
    for (k = 0; k < 12; k++) {
      var hk = Math.ceil(k / 2), a = a0 + (k % 2 ? 1 : -1) * hk * Math.PI / 6;
      var gx = clamp(P.foot[0] + Math.cos(a) * L, 0.1 * W, 0.9 * W), gy = clamp(P.foot[1] + Math.sin(a) * L, 0.08 * H, 0.9 * H);
      for (dz = 4; dz < 60; dz += 2) { rayAt(C, gx, gy, P.D + dz, GQ); if (dist3(GQ, GA) >= PGATE) break; }
      var sc = dz + hc * hk + 60 * Math.max(0, gy - P.foot[1]) / H + (Math.abs(wr) > 1 && Math.cos(a) * Math.sign(wr) < 0.5 ? 100 : 0);   // (from under it costs: it would climb at its slowest)   // (and in a side wind, from any but the downwind side, the gate's way well out along the wind, not over or under the perch: the last leg runs into the wind, physics: birds/wind; landings on ledges fail in wind from behind, doi:10.7554/eLife.43842)
      if (sc < bs) { bs = sc; best = [gx, gy, P.D + dz]; ba = a; }
    }
    P.ga = ba; return best;
  }
  /* a group's (260 notice): the side its first planned gate is on, and each member's touch a gap after the last one
     planned before it. At its gate its time to touch by the closing's law (lastLegT), e; its touch planned (eta) for
     then, or a GAP after the last its group planned, if later, or, ahead of the rest, no sooner than the latest an
     ungated one of them could touch (its way to its gate at its closing on it, then as long from there as this one's;
     within SLOT_WAIT s) less a mean gap for each of them, so the group comes down in one run, its last setting its end
     (a flock's birds strung out 70 m along its way gated 3 s apart each, and the first waiting alone, touched so). Through its last leg it keeps to that plan closed loop: each step its closing the law's
     slowed by the factor (1 to SLOT_MAX) that brings it down then from where it is (slowFor), and never sooner than its
     gap after the touch of each one planned before it, as that one's touch stands now (exact once it is on its landing's
     curve: touchAt), so a closing that runs slow or quick is taken up as it goes; a plan made again keeps its own */
  var SLOT_MAX = 3, SLOT_WAIT = 20, SQ = [0, 0, 0];
  function touchAt(o) {
    var Q = o.P; if (o.st === 'perch') return Q.tt; if (o.st === 'land') return Q.tl + Q.T;
    return o.st === 'appr' && Q.eta && Q.d0 ? t + lastLegT(Q, len3(o.p[0] - Q.at[0], o.p[1] - Q.at[1], o.p[2] - Q.at[2]), Q.sl) : -1e9;
  }
  function lastLegT(P, d, s) {   // (s, from d m: the closing's time to the landing's curve, tau-dot PTAU scaled s, until tau PLAND or PLAND_D m, and the curve's, 2 tau long within its bounds)
    var tf = P.tau0 * Math.pow(Math.min(d / P.d0, 1.2), PTAU), dl = Math.max(PLAND_D, P.d0 * Math.pow(PLAND / (s * P.tau0), 1 / PTAU)), tl = d <= dl ? tf : P.tau0 * Math.pow(dl / P.d0, PTAU);
    return s * (tf - tl) / PTAU + clamp(2 * s * tl, 0.8, 2.6);
  }
  function slowFor(P, d) {
    var T = P.eta, lo = 1, hi = SLOT_MAX, i;
    for (i = 0; i < PERCHED.length; i++) { var o = PERCHED[i]; if (o.P && o.P !== P && o.P.grp === P.grp && o.P.eta && o.P.ord < P.ord) T = Math.max(T, touchAt(o) + P.gap); }
    var rem = T - t;
    if (!(rem > lastLegT(P, d, 1))) return 1;
    if (rem >= lastLegT(P, d, hi)) return hi;
    for (i = 0; i < 10; i++) { var m = 0.5 * (lo + hi); if (lastLegT(P, d, m) < rem) lo = m; else hi = m; }
    return lo;
  }
  function groupSide(b, P) { for (var i = 0; i < PERCHED.length; i++) { var o = PERCHED[i]; if (o !== b && o.P && o.P.grp === P.grp && o.P.ga !== undefined) return o.P.ga; } return undefined; }
  /* (and on its landing's curve) the curve's length, its time to touch, made longer if it would touch less than its gap
     after one of its group on its curve or down before it (its touch exact; planned before it or not: of the larger
     groups (the hub's review of #736, 2026-12-27 05:19Z) one planned later began its curve 0.05 s sooner, and the two
     touched 0.05 s apart, 960x600 seed 3), to at most LAND_X times the length its pace asks: up to 1.5 the curve (a cubic from its place at its pace to rest) still never passes its
     perch and comes back (at 1.5, (1 - s)^3 of the way) */
  var LAND_X = 1.5;
  function landGap(b, P, d, wc) {
    var T = P.tl + P.T, n = 2 * d / Math.max(wc, 2);
    for (var i = 0; i < PERCHED.length; i++) { var o = PERCHED[i]; if (o !== b && o.P && o.P.grp === P.grp && o.P.eta && (o.st === 'land' || o.st === 'perch')) T = Math.max(T, touchAt(o) + P.gap); }
    P.T = Math.max(P.T, Math.min(T - P.tl, LAND_X * n));
  }
  /* (before its gate) one of a group ahead of the rest eases its run to its gate, to as little as PACE_MIN of it: there
     no sooner than the latest of the others still on their way to theirs (each at its closing on its gate now, which
     moves with the eye; within SLOT_WAIT s) less a mean gap for each of them after it, so a flock strung out along its
     way comes in together (by its run's asked pace, 14 m/s, a gull behind closed half as fast on a gate riding the eye's
     12 m/s, and the first waited too little) */
  var PACE_MIN = 0.4;
  function paceFor(b, P, C, gd, sp) {
    var me = gd / Math.max(sp, 1), late = -1e9, m = 0;
    for (var i = 0; i < PERCHED.length; i++) {
      var o = PERCHED[i], Q = o.P; if (o === b || !Q || Q.grp !== P.grp || o.st !== 'appr' || Q.gated || !Q.gate || t < Q.t0) continue;
      rayAt(C, Q.gate[0], Q.gate[1], Q.gate[2], SQ); var ox = SQ[0] - o.p[0], oy = SQ[1] - o.p[1], oz = SQ[2] - o.p[2], od = len3(ox, oy, oz) || 1;
      var ot = od / Math.max(((o.v[0] - Q.v[0]) * ox + (o.v[1] - Q.v[1]) * oy + (o.v[2] - Q.v[2]) * oz) / od, 2);
      if (ot > me && ot < SLOT_WAIT) { late = Math.max(late, ot); m++; }
    }
    var want = late - m * 0.5 * (GAP[0] + GAP[1]);
    return want > me ? Math.max(PACE_MIN, me / want) : 1;
  }
  function slot(b, P, C) {
    if (P.eta) return;
    var e = t + lastLegT(P, P.d0, 1), last = -1e9, nx = -1e9, m = 0;
    P.gap = pick(b.r, GAP); P.ord = 0; P.sl = 1;
    for (var i = 0; i < PERCHED.length; i++) {
      var o = PERCHED[i]; if (o === b || !o.P || o.P.grp !== P.grp) continue;
      if (o.P.eta) { last = Math.max(last, o.P.eta); P.ord++; }
      else if (o.st === 'appr' && o.P.gate && t >= o.P.t0) {
        rayAt(C, o.P.gate[0], o.P.gate[1], o.P.gate[2], SQ); var gx = SQ[0] - o.p[0], gy = SQ[1] - o.p[1], gz = SQ[2] - o.p[2], gd = len3(gx, gy, gz) || 1;
        var pn = e + gd / Math.max(((o.v[0] - o.P.v[0]) * gx + (o.v[1] - o.P.v[1]) * gy + (o.v[2] - o.P.v[2]) * gz) / gd, 2);
        if (pn < e + SLOT_WAIT) { nx = Math.max(nx, pn); m++; }
      }
    }
    P.eta = Math.max(e, last + P.gap, nx - m * 0.5 * (GAP[0] + GAP[1]));
  }
  /* in view (a margin in), beyond the perch, and able to close quickly from there (straight ahead it cannot); or in
     view and nearer than the last leg already */
  function inCone(b, P, C, near) {
    var q = projB(b, C); if (!(q.z > (near ? 0.6 * P.D : P.D + 4) && q.x > 0.06 * W && q.x < 0.94 * W && q.y > 0.06 * H && q.y < 0.94 * H)) return false;
    if (near) return true;   // (in view and already within the last leg: straight in, from where it is)
    var rx = b.p[0] - P.at[0], ry = b.p[1] - P.at[1], rz = b.p[2] - P.at[2], d = len3(rx, ry, rz) || 1;
    return closeOn(b, P, rx, ry, rz, d, d) >= PQUICK;
  }
  /* (BACKLOG row 31, the hub, 2026-12-11 06:16Z) where the bird, on its way o over the ground, will be on the window tau s
     ahead, as the moving and turning eye will see it (LVC: the eye's way and its turn w about the up, its heading
     atan2(x, z)): its window point into AHQ; false if behind the eye */
  var AHQ = { x: 0, y: 0, z: 0 };
  function aheadOnWindow(b, o, C, tau) {
    var th = -LVC.w * tau, c = Math.cos(th), sn = Math.sin(th);
    var rx = b.p[0] + o[0] * tau - (C.pos[0] + LVC.vx * tau), ry = b.p[1] + o[1] * tau - (C.pos[1] + LVC.vy * tau), rz = b.p[2] + o[2] * tau - (C.pos[2] + LVC.vz * tau);
    projReal(C.pos[0] + rx * c + rz * sn, C.pos[1] + ry, C.pos[2] - rx * sn + rz * c, C, AHQ);
    return AHQ.z > 0.5;
  }
  /* the last leg in view: where it would be in 0.6 s, out past the window's margin, it is turned back in across the
     view (its want pushed sideways in the camera's frame, as far as it would be out) */
  function keepInView(b, o, C) {
    var k = 0.6, x = b.p[0] + (o[0] - LVC.vx) * k, y = b.p[1] + (o[1] - LVC.vy) * k, z = b.p[2] + (o[2] - LVC.vz) * k, q = projReal(x, y, z, C, GP);
    if (!(q.z > 0.5)) return;
    var ex = q.x < 0.05 * W ? (0.05 * W - q.x) / W : q.x > 0.95 * W ? (0.95 * W - q.x) / W : 0, ey = q.y < 0.05 * H ? (q.y - 0.05 * H) / H : q.y > 0.95 * H ? (q.y - 0.95 * H) / H : 0;
    if (!ex && !ey) return;
    var m = 2 * VW.tanX * q.z / k;   // (m/s: a window's width in 0.6 s, at its depth)
    for (var i = 0; i < 3; i++) o[i] += (C.r[i] * ex * m + C.u[i] * ey * m * H / W);
  }
  /* (2026-12-10) to a still perch, the last leg never begun flying away from it: let in at 11 m/s away (no check of its motion
     for a still perch), a gull turned about over 35 m, swung across to the perch's upwind side and came back into its flare
     with the side wind (6 of 52 landings on links so on main); a moving perch's last leg takes its own drift (below) */
  /* (the hub, 2026-12-11 14:45Z) not moving away from it, on the range and over the ground: a deep link far below a gull read
     as closing while it sank toward the perch's height and ran from it over the ground at 10 m/s (1920x1080 +6.5 seed 1,
     2560x1440 -6.5 seed 7: closing -1.8 and -2.9 m/s on the range, gated 27 m off, its turn back at its bank cap 2.5 s, the
     range past the carry-off line: round, down at 23.4 and 30.9 s; now 14.2 and 19.4 s) */
  var GATE_AWAY = 3;   // m/s
  function projB(b, C) { return projReal(b.p[0], b.p[1], b.p[2], C, GP); }   // (the bird on the window)
  function onWindow(b, C) { var q = projB(b, C); return q.z > 0.5 && q.x > 0 && q.x < W && q.y > 0 && q.y < H; }
  function bump(s) { var a = PDIP; return s <= 0 ? 0 : s < a ? Math.sin(0.5 * Math.PI * s / a) : s < 1 ? Math.cos(0.5 * Math.PI * (s - a) / (1 - a)) : 0; }
  var AV = [0, 0, 0];
  function flyAV(b, dt, eye) { if (eye) clearOfEye(b, AV); AV[1] = floorUp(b, AV[1], b.K.v, b.P.at[1]); flyTo(b, dt, AV[0], AV[1], AV[2]); }   // (flown at AV: kept off the eye, eye set, and over the floor)
  /* a still perch (under 1 m/s over the ground: a ledge with the eye still); and to one in a side wind, its heading through
     the air with the wind (over GATE_WITH of its air speed along it) */
  var GATE_WITH = 0.5, GATE_UP = 2, GATE_DEEP = 4;
  function stillPerch(P) { return len3(P.v[0], 0, P.v[2]) < 1; }
  /* (BACKLOG, the near-pick absences; the hub, 2026-12-11 10:18Z) a slack perch: one on the move whose way through the air
     is within 1 m/s of the gull's slowest (airLo). From a gate beyond it, the last leg flies with the perch and slower than
     it over the ground, under the gull's floor through the air: it came in across the perch's line at 12 m/s, could not
     turn in and slow at once, ran past it out of view and was carried off (click 960x600 seed 12: the eye forward 9 m/s in
     a 3.7 m/s tail wind, the perch 5.3 m/s through the air; out of view 8.6 s, back from 94 m, down 29 s). Its gate is set
     beside it at its own depth, SLACK_GATE m or more off and within 30 deg of level, on the window: the last leg runs with the perch at its own pace
     through the air and closes from the side (the near shortcut kept: without it gale seed 3's tail-wind gull, gated at a
     side gate by the window's edge, ran out of view 17 m from the eye and was never down). 9 m, so one fits on a phone
     too (+-9 m of window at a perch 33 m out: 390x844 seed 12 down 16.7 s against 29.2, its gate at most 41.2 m out
     against 83; the hub, 10:44Z); where none fits, the gate beyond it, as before. A ledge's only: the pointer's tip, its pace changing
     with the hand, crossed the line and back, its gate switched beside and beyond, and a gull in a gale was turned
     through its form's bound (144 Hz, galeCursor 960x600 seed 2: 1.20x) */
  var SLACK_GATE = 9, NEARER = 2;
  function slackPerch(b, P) { return P.li >= 0 && !stillPerch(P) && airNeed(P.v) < airLo(b) + 1; }
  function withWind(b, P, C, wr) { if (Math.abs(wr) <= 1 || !stillPerch(P)) return false; var ar = (b.v[0] - WINDV[0]) * C.r[0] + (b.v[2] - WINDV[2]) * C.r[2]; return ar * Math.sign(wr) > GATE_WITH * b.V; }
  function approachStep(b, dt, C) {
    var P = b.P;
    if (t < P.t0) { var wv = b.F ? goalVel(b.F, b, dt) : b.v; flyTo(b, dt, wv[0], wv[1], wv[2]); return; }
    if (!perchWorld(b, C, dt)) { giveUp(b, dt); return; }
    var rx = b.p[0] - P.at[0], ry = b.p[1] - P.at[1], rz = b.p[2] - P.at[2], d = len3(rx, ry, rz);
    if (!canHold(b, P.v) && !(P.still && airNeed(P.v) < 0.8 * airLo(b))) { goRound(b, 1, dt); return; }   // (the perch, through the wind, outruns it or is too slow for it; but the visit's first arrival (264) comes down on a perch slower than its slowest flight as onto a post, flaring: before the world's show the eye is held still)
    /* first into the view: to a gate beyond the perch and to its side (on the window, PGATE m deeper), unless it is in
       view already, beyond it and near; from there the last leg is a line between two points in view, so in view all
       its way (the view is convex) */
    if (!P.gated) {
      if (!P.gate) P.gate = gateFor(b, P, C, P.grp ? groupSide(b, P) : undefined);
      rayAt(C, P.gate[0], P.gate[1], P.gate[2], GQ);
      var gx = GQ[0] - b.p[0], gy = GQ[1] - b.p[1], gz = GQ[2] - b.p[2], gd = len3(gx, gy, gz);
      var ux = b.v[0] - P.v[0], uy = b.v[1] - P.v[1], uz = b.v[2] - P.v[2], cn = -(rx * ux + ry * uy + rz * uz) / (d || 1);   // (closing now)
      var wr = windOn(C.r), dw = P.li < 0 || Math.abs(wr) <= 1 || (rx * C.r[0] + rz * C.r[2]) * Math.sign(wr) > 4;   // (in a side wind, straight in only from 4 m or more to its downwind side: the last leg into the wind (from in line, the wind's drift alone takes it over the ground with the wind); to the pointer's moving tip, however it can)
      /* (2026-12-10) and to a still perch, never flying away from it faster than GATE_AWAY (above). A perch on the move had a
         bound too (only drifting under 8 m/s across its line: 390x844 seed 8's clicked gull, handed over at 9.5, was carried
         42 m off), taken out: since #626's closeMax (no turn about at its slowest ahead of a perch coming at it) the last leg
         absorbs the cross drift, so the bound only delayed (32 clicked gulls set to drift 9.5 m/s across their line, handed
         over without it at 8.1-11.1 m/s: none planned again, each down as soon or sooner) and nothing could catch its plant */
      var gOk = (gd < 8 || (!P.viaGate && dw && d < PGATE + 8 && inCone(b, P, C, d < PGATE - 4))) && cn <= 1.25 * closeOn(b, P, rx, ry, rz, d, d) + 1 && (cn > -GATE_AWAY && -(rx * ux + rz * uz) / (len3(rx, 0, rz) || 1) > -GATE_AWAY || len3(P.v[0], 0, P.v[2]) >= 1);   // (and over the ground: see GATE_AWAY)
      /* (BACKLOG row 28, the hub, 2026-12-11 02:33Z) and to a still perch in a side wind, never while its heading through the
         air runs with the wind: there the gate read its place as into the wind (4 m to the perch's downwind side) but not its
         heading, and the last leg had to turn about into the wind, carried off as it turned (perch 960x600 seed 5, wind +6.5,
         the eye still: gated at 31.1 s, 21 m from a link, its heading within 7 deg of downwind at 5.9 m/s through the air and
         12.4 m/s over the ground, its closing falling from +5.6 to -2.7 m/s as it passed; carried 15 m in 2 s, off at 33.1 s,
         a loop behind the eye and a third way in, down at 55.4 s). So past the perch to its downwind side, its heading with
         the wind and within PGATE + 20 m, it turns into the wind where it is (its way along the wind GATE_UP m/s upwind,
         below), that time not counted against its time to the gate (gT): it is gaining, by turning; turned, its gate is
         chosen again from where the turn left it (held at the gate only, flying on for a gate point downwind of it, a gull
         took 6 s and 50 m to turn about and gave up its perch, seed 5; its old gate point 12 m out of its way, seed 7 at
         -6.5 went round). Measured on the side-wind sweep (birds-wind.mjs) */
      var ww = withWind(b, P, C, wr), held = gOk && ww, turn = ww && (rx * C.r[0] + rz * C.r[2]) * Math.sign(wr) > 0 && d < PGATE + 20;   // (turn: past the perch to its downwind side with the wind, turning about into it)
      if (gOk && !held) { P.gated = true; P.d0 = 0; }
      else {
        if (turn) { P.hold += dt; P.gbT = t; P.turned = true; } else if (P.turned) { P.turned = false; regate(P); P.viaGate = true; }   // (turned into the wind: its gate chosen again from where the turn left it, its time from now and the turn still not counted: the turn's time taken off it again, -6.5 seed 7 down at 27.2 s, at 49.1)
        if (!P.gT) { P.gT = Math.max(14, 6 + d / 8); P.gb = gd; P.pb = d; P.gbT = t; }   // (its time to the gate, by how far it began)
        if (gd < P.gb - 1) { P.gb = gd; P.gbT = t; }   // (the nearest it has come to the gate, and when)
        /* (the hub, 2026-12-09) or to its perch, from the farthest it has drawn off since it last gained: a clicked bird flying
           off behind the eye turned and chased a perch running from it through the wind, nearing it 3-4 m/s, never nearer than
           where it began, while its gate, far beyond, hardly neared; judged so it went round still gaining (click 960x600 15); a
           still perch's gate stands still, and its own progress judges it (so judged, side-wind birds near a still perch went
           in with the wind behind them, from a gate far to the side: 54 of 60 into it on main, 53 of 62) */
        if (d > P.pb || len3(P.v[0], 0, P.v[2]) < 1) P.pb = d; else if (d < P.pb - 1) { P.pb = d; P.gbT = t; }
        if (t - P.t0 - P.hold > P.gT && (t - P.gbT > 4 || t - P.t0 - P.hold > 3 * P.gT)) { goRound(b, 0, dt); return; }   // (past its time, round only once it has stopped gaining on the gate: on a quick eye, through the wind, a bird with little air speed to spare over the perch's closes slowly, never not at all)
        var gk = Math.min(14, 0.5 * gd, 0.35 * d + 2) / gd;   // (never so quick near the perch that the last leg cannot stop it)
        if (P.grp) gk *= paceFor(b, P, C, gd, gk * gd);   // (one of a group ahead of the rest: eased, so they come in together)
        AV[0] = P.v[0] + gx * gk; AV[1] = P.v[1] + gy * gk; AV[2] = P.v[2] + gz * gk;
        /* never against the perch's way: a bird ahead lets the perch come to it (flying on its way, slower), so it has
           no turn about to make at the end */
        var pv = len3(P.v[0], 0, P.v[2]);
        if (pv > 1) { var al = (AV[0] * P.v[0] + AV[2] * P.v[2]) / pv, lack = 0.4 * pv - al; if (lack > 0) { AV[0] += lack * P.v[0] / pv; AV[2] += lack * P.v[2] / pv; } }
        /* held for its heading (above): it turns into the wind where it is, on the perch's downwind side, its way over the
           ground along the wind GATE_UP m/s upwind, the rest of its way to the gate as it was; turned, the gate opens */
        if (turn) { var ws = Math.sign(wr), al2 = AV[0] * C.r[0] + AV[2] * C.r[2], dv = -ws * GATE_UP - al2; AV[0] += dv * C.r[0]; AV[2] += dv * C.r[2]; }
        if (turn) { var fl = Math.hypot(C.f[0], C.f[2]) || 1, fx = C.f[0] / fl, fz = C.f[2] / fl, af = AV[0] * fx + AV[2] * fz; if (af < GATE_DEEP) { AV[0] += (GATE_DEEP - af) * fx; AV[2] += (GATE_DEEP - af) * fz; } }   // (and away from the eye: it turns through facing away, on the far side of its perch, never back toward the eye)
        /* out of view, it keeps off the perch until the gate (else it would come at it unseen, from beside the window), by
           a little more than the gate's depth (on its way round to a gate on the wind's side it passes the perch) */
        if (d < PGATE + 4 && !onWindow(b, C)) { var kr = 2 * (PGATE + 4 - d) / (d || 1); AV[0] += rx * kr; AV[1] += ry * kr; AV[2] += rz * kr; }
        flyAV(b, dt, 1);
        return;
      }
    }
    if (!P.d0) { P.d0 = Math.max(d, 8); P.tau0 = P.d0 / closeOn(b, P, rx, ry, rz, d, P.d0); if (P.grp) slot(b, P, C); }
    /* the closing by the tau-dot law, by the way left (closed loop: the closing a constant tau-dot gives at this range,
       v0 (d/d0)^(1 - tau-dot), so a bird slower than it asks only takes longer, never falls behind a clock) */
    var vc = (P.d0 / P.tau0) * Math.pow(Math.min(d / P.d0, 1.2), 1 - PTAU) / (P.eta ? (P.sl = slowFor(P, d)) : 1), tau = d / vc;
    /* carried away from it (past it, or blown off): planned again from here, three times at most, then round */
    if (d > P.d0 * 1.25 + 10) { if (++P.go > 3 || stillPerch(P)) { goRound(b, 0, dt); return; }   // (a still perch: once, then round (row 28: never a loop behind the eye and a third way in); one on the move, three times)
      P.d0 = 0; if (!onWindow(b, C)) regate(P); coast(b, dt); return; }   // (out of view, by the gate again: never in at it unseen)
    if (tau <= PLAND || d <= PLAND_D) {   /* the last of it: down a curve to rest on the perch, from where it is and how it moves */
      ptInit(b); P.yaw = yawN(roomYaw(b, C, apartYaw(b, touchYaw(b)))); P.landYaw = true; P.hd0 = P.hd1 = headPick(b, P.yaw); P.hdD = 0; landRest(b, C);   // (its yaw on the perch decided now, its rest solved once for it: fixed through the landing)
      perchFoot(P, PF2); rayAt(C, PF2[0] + P.rx, PF2[1] - P.rest, P.D, P.at);
      rx = b.p[0] - P.at[0] + P.v[0] * dt; ry = b.p[1] - P.at[1] + P.v[1] * dt; rz = b.p[2] - P.at[2] + P.v[2] * dt; d = len3(rx, ry, rz);   // (from the perch a step ago: where the bird is, before this step)
      var wx = b.v[0] - P.v[0], wy = b.v[1] - P.v[1], wz = b.v[2] - P.v[2], wc = -(rx * wx + ry * wy + rz * wz) / (d || 1);
      b.st = 'land'; b.flareU = 0; P.tl = t - dt; P.ph0 = b.flapA > 0 ? (b.age * ((b.w && b.w.f) || 3) * 1.1) % 1 : 0; P.r0 = [rx, ry, rz]; P.u0 = [wx, wy, wz]; P.T = clamp(2 * d / Math.max(wc, 2), 0.8, b.fa ? FA_LT : 2.6); if (P.grp) landGap(b, P, d, wc);   // (P.ph0: the flare's braking beat taken on at the approach's own phase, 230)
      landCurve(b, dt);   // (the curve begun a step back and flown now: the step it switches in is not lost)
      return;
    }
    /* matched to the perch's motion, then closing: aimed at the dipped way's point, at the closing tau asks */
    var s = clamp(1 - d / P.d0, 0, 1), yo = -PDIP_Y * P.d0 * bump(s);
    var ex = rx, ey = ry - yo, ez = rz, el = len3(ex, ey, ez) || 1;
    var va = vc;
    if (b.fa && faAim(b, P, C, FAU)) { va = vc / Math.max(-(FAU[0] * ex + FAU[1] * ey + FAU[2] * ez) / el, FA_CL); ex = -FAU[0] * el; ey = -FAU[1] * el; ez = -FAU[2] * el; }   // (the visit's first arrival: its way in a spiral about the eye, 264, closing on the perch as the tau-dot law asks: quicker along it)
    AV[0] = P.v[0] - ex / el * va; AV[1] = P.v[1] - ey / el * va; AV[2] = P.v[2] - ez / el * va;
    /* its drift across the line to the perch taken out (else, turning only by its bank, it swings past and round) */
    var ux = b.v[0] - P.v[0], uy = b.v[1] - P.v[1], uz = b.v[2] - P.v[2], ue = (ux * ex + uy * ey + uz * ez) / el;
    AV[0] -= PDAMP * (ux - ue * ex / el); AV[1] -= PDAMP * (uy - ue * ey / el); AV[2] -= PDAMP * (uz - ue * ez / el);
    keepInView(b, AV, C);
    /* (no clearOfEye here while the last leg runs between two points at the perch's depth or deeper, never nearer the eye
       than the perch: on a phone that is nearer than clearOfEye's few spans, and it would push the bird off its landing.
       (The hub, 2026-12-26 21:33Z: ledges on every word) but once nearer the eye than its perch by NEARER m it keeps off
       the eye as anywhere: a gull gated 21 m beyond its perch at 13 m/s across its line could not turn in, swung round
       the perch at 27 m, in front of it and out of the window's side, and came back into view 8.4 m from the eye, drawn
       as a 137 px stroke (perch 960x600 seed 5, wind +6.5, sent to the h, its ledge 3.9 px from the base's: the reach
       measured again; now 15.7 m off, out of view). The visit's first arrival keeps its own way (264: its spiral about
       the eye) */
    b.flapA = b.flap = (s < 0.45 && !b.fa) || ry < -1 ? 1 : 0;   // (down with strong beats; up into it gliding; under it, beating: a glide cannot climb. The visit's first arrival glides its way in, its M spread: 264)
    flyAV(b, dt, !b.fa && len3(b.p[0] - C.pos[0], b.p[1] - C.pos[1], b.p[2] - C.pos[2]) < len3(P.at[0] - C.pos[0], P.at[1] - C.pos[1], P.at[2] - C.pos[2]) - NEARER ? 1 : 0);
  }
  /* the last of the landing, in the perch's frame: a curve from where it is, at the speed it has, to rest on the perch
     (a cubic: its place and its motion at both ends, so no jump and no overshoot; head-on, an even braking), the flare
     its last PFLARE s: its body pitched up to near upright, its wings forward and spread as brakes, its feet out */
  /* the way it will stand facing: at random, over the whole circle, each landing its own (the owner, 2026-11-30:
     "Shouldn't they be 360°"; 2026-12-25: "they should face in random directions"; the wind's two in five into it gone) */
  function touchYaw(b) { return (b.r() - 0.5) * 360; }
  function landStep(b, dt, C) {
    var P = b.P;
    if (!perchWorld(b, C, dt)) { giveUp(b, dt); return; }
    if (landCurve(b, dt)) touchDown(b, C);
  }
  /* (the hub, 2026-12-11 08:01Z: -6.5 seed 8) the curve moves its place alone, so the bank it came in at was held to the
     touch: begun mid-turn at 36 deg, through the stop into the wind its wings came edge on to the eye (2 deg off its ray)
     and the held bank stood them up as a 140 px slash for 1.6 s. A gull rolls level for its last metres: a bank over
     LAND_BANK deg is eased down to it within LAND_ROLL s; one under it is left as it was (levelled, a 9 deg one, phone
     perch seed 11, lifted a stroke already 0.55 of its span over the 0.6 the upright bar counts) */
  var LAND_BANK = 10, LAND_ROLL = 0.4;
  function landCurve(b, dt) {
    var P = b.P, T = P.T, s = clamp((t - P.tl) / T, 0, 1), s2 = s * s, s3 = s2 * s, h0 = 2 * s3 - 3 * s2 + 1, h1 = (s3 - 2 * s2 + s) * T;
    var px = b.p[0], py = b.p[1], pz = b.p[2];
    for (var i = 0; i < 3; i++) b.p[i] = P.at[i] + P.r0[i] * h0 + P.u0[i] * h1;
    b.v[0] = (b.p[0] - px) / dt; b.v[1] = (b.p[1] - py) / dt; b.v[2] = (b.p[2] - pz) / dt;
    b.phi += (clamp(b.phi, -LAND_BANK * DEG, LAND_BANK * DEG) - b.phi) * Math.min(1, dt / LAND_ROLL);   // (its bank taken down to LAND_BANK, never up: see above)
    var tf = Math.min(PFLARE, T); b.flareU = clamp((s * T - (T - tf)) / tf, 0, 1);
    return s >= 1;
  }
  /* a step that switches what it does without flying: carried on along its way, so no step of its motion is lost */
  function cp3(o, a) { o[0] = a[0]; o[1] = a[1]; o[2] = a[2]; }
  function coast(b, dt) { b.p[0] += b.v[0] * dt; b.p[1] += b.v[1] * dt; b.p[2] += b.v[2] * dt; }
  function goRound(b, fast, dt) {   // (fast: the perch outruns it, or is too slow for it: given up at once; then the step coasted)
    var P = b.P; P.tries++;
    if (P.tries > 1 || fast) toAir(b, null);
    /* once round: after 4 s, once at least 3 spans (and 25 m) from the perch, in again; given up after 14 s */
    else { b.st = 'round'; P.roundT = t; P.d0 = 0; P.grp = 0; P.eta = 0; }   // (round, on its own: out of its group's touches, 260 GROUP)
    coast(b, dt);
  }
  function regate(P) { P.d0 = 0; P.gated = false; P.gate = null; P.gT = 0; P.t0 = t; }   // (in again by a gate, from now)
  function roundStep(b, dt, C) {
    var P = b.P;
    perchWorld(b, C, dt);
    var rx = b.p[0] - P.at[0], rz = b.p[2] - P.at[2], rl = len3(rx, 0, rz) || 1, out = Math.max(3 * b.sz, 25);
    var h = Math.atan2(rx, rz) + 0.9, v = b.K.v;
    AV[0] = P.v[0] * 0.6 + v * Math.sin(h); AV[1] = 0.2 * (P.at[1] + 8 - b.p[1]); AV[2] = P.v[2] * 0.6 + v * Math.cos(h);
    flyAV(b, dt, 1);
    if (t - P.roundT > 4 && rl > out) { b.st = 'appr'; regate(P); }
    if (t - P.roundT > 14) toAir(b, null);
  }
  function giveUp(b, dt) {   // (and the step coasted)
    toAir(b, null); coast(b, dt);
  }
  /* the touch: its feet are the perch's from now; it settles */
  function touchDown(b, C) {
    var P = b.P;
    b.st = 'perch'; P.tt = t; if (PW.appr === b) PW.appr = null;
    if (!P.landYaw) { ptInit(b); P.yaw = yawN(roomYaw(b, C, apartYaw(b, touchYaw(b)))); headTo(b, P.yaw, HEAD_D); }   // (its attitude on the perch: any way round (touchYaw); decided at the last leg's start when it flew one) (its head turned to one side as it settles)
    P.yaw0 = P.yawTo = P.yaw; P.yawT = t; P.hdNext = t + headStill(b); P.ptNext = t + ptGap(b);
    P.stay = t + pick(b.r, PSTAY); P.nextAct = t + pick(b.r, [1.2, 2.5]); P.act = P.walk = null; P.rz = t + 1 + (b.vK & 3) / 2; P.sw = P.swing = P.swingV = P.swingP = 0;
    roPlan(b);
    cp3(b.v, P.v);
    makeRoom(b);
  }
  /* a newcomer between two: its neighbours step aside (3 steps at most) */
  function makeRoom(b) {
    var P = b.P, w = 0.7 * perchSpan(b, P.k);   // (its individual distance, 0.7 of a perched span: 260 pickLedge)
    for (var i = 0; i < PERCHED.length; i++) {
      var o = PERCHED[i]; if (o === b || o.st !== 'perch' || !o.P || o.P.kind !== P.kind || o.P.li < 0) continue;
      var dx = o.P.x - P.x; if (Math.abs(dx) < w && Math.abs(o.P.fy - P.fy) < 1.2 * w) { o.P.walk = newWalk(o.P, dx >= 0 ? 1 : -1, 1 + Math.floor(o.r() * 3), 0.13 * w, t + o.lat + roWake(o.P), w); }   // (a roosting one wakes first)
    }
  }

