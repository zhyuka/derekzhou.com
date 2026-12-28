  function startApproach(b, P, delay) {
    splitOff(b);
    b.st = 'appr'; b.P = P; b.hT = t; b.vLo = airLo(b); b.vHi = airHi(b); P.t0 = t + (delay || 0); P.tries = P.d0 = P.tau0 = P.go = P.hold = 0; P.turned = P.viaGate = false;
    P.D = perchDepth(b, P.k); P.rest = null; P.rx = 0;
    PW.appr = b; PERCHED.push(b);
  }
  var PF2 = [0, 0], PFQ = [0, 0, 0];
  function perchWorld(b, C, dt) {
    var P = b.P; perchFoot(P, PF2);
    if (!(PF2[0] === PF2[0])) return false;
    var up = P.rest || 0.42 * perchSpan(b, P.k);
    rayAt(C, PF2[0], PF2[1], P.D, PFQ);
    var et = t - (P.tAt === undefined ? t - dt : P.tAt); P.tAt = t;
    if (P.ok && et > 1e-4) { var k = b.fa && b.st === 'appr' ? 1 : Math.min(1, et / 0.12);
      for (var i = 0; i < 3; i++) P.v[i] += ((PFQ[i] - P.af[i]) / et - P.v[i]) * k; }
    else camV(P.v);
    P.af.set(PFQ);
    rayAt(C, PF2[0] + (P.rx || 0), PF2[1] - up, P.D, P.at); P.ok = true; P.foot.set(PF2);
    return true;
  }
  function airLo(b) { return 0.45 * b.K.v; }
  function airHi(b) { return 2 * b.K.v; }
  function airNeed(Vp) { var x = Vp[0] - WINDV[0], y = Vp[1], z = Vp[2] - WINDV[2]; return len3(x, y, z); }
  function windOn(a) { return WINDV[0] * a[0] + WINDV[2] * a[2]; }
  function canHold(b, Vp) { var n = airNeed(Vp); return n <= 0.95 * airHi(b) && n >= 0.8 * airLo(b); }
  function closeMax(b, Vp, ex, ey, ez, d) {
    var vx = Vp[0] - WINDV[0], vy = Vp[1], vz = Vp[2] - WINDV[2], pe = vx * ex + vy * ey + vz * ez, vv = vx * vx + vy * vy + vz * vz;
    var vm = 0.9 * airHi(b), vn = airLo(b), qo = pe * pe - vv + vm * vm, qi = pe * pe - vv + vn * vn;
    var outer = qo > 0 ? pe + Math.sqrt(qo) : 0, vc;
    if (qi <= 0) vc = outer;
    else { var inner = pe - Math.sqrt(qi), upper = pe + Math.sqrt(qi); vc = inner >= 2 ? inner : outer >= upper ? outer : 0; }
    var v = clamp(Math.min(vc, d / 2.5), 2, 1.15 * b.K.v), lo = 0.72 * b.K.v;
    if (qi <= 0 && pe >= 2 && v > pe && v < outer && vv - 2 * pe * v + v * v < lo * lo && (b.v[0] - WINDV[0]) * ex + b.v[1] * ey + (b.v[2] - WINDV[2]) * ez > 0) v = pe;
    return v;
  }
  function closeOn(b, P, rx, ry, rz, d, D) { var e = d || 1; return closeMax(b, P.v, rx / e, ry / e, rz / e, D); }
  var GQ = [0, 0, 0], GP = { x: 0, y: 0, z: 0, n: 0 }, GA = [0, 0, 0];
  function gateFor(b, P, C, aFix) {
    var q = projB(b, C), a0, hc = aFix === undefined ? 2 : 20;
    if (aFix !== undefined) a0 = aFix;
    else if (q.z > 0.5) a0 = Math.atan2(q.y - P.foot[1], q.x - P.foot[0]);
    else a0 = (b.p[0] - C.pos[0]) * C.r[0] + (b.p[2] - C.pos[2]) * C.r[2] >= 0 ? -0.5 : Math.PI + 0.5;
    var L = 0.36 * Math.min(W, H) + 0.12 * Math.max(W, H), best = null, bs = 1e9, k, dz, wr = P.li < 0 ? 0 : windOn(C.r), ba = a0;
    rayAt(C, P.foot[0], P.foot[1], P.D, GA);
    if (slackPerch(b, P)) {
      for (k = 0; k < 12; k++) {
        var sk = Math.ceil(k / 2), sa = a0 + (k % 2 ? 1 : -1) * sk * Math.PI / 6;
        if (Math.abs(Math.cos(sa)) < 0.86) continue;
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
      var sc = dz + hc * hk + 60 * Math.max(0, gy - P.foot[1]) / H + (Math.abs(wr) > 1 && Math.cos(a) * Math.sign(wr) < 0.5 ? 100 : 0);
      if (sc < bs) { bs = sc; best = [gx, gy, P.D + dz]; ba = a; }
    }
    P.ga = ba; return best;
  }
  var SLOT_MAX = 3, SLOT_WAIT = 20, SQ = [0, 0, 0];
  function touchAt(o) {
    var Q = o.P; if (o.st === 'perch') return Q.tt; if (o.st === 'land') return Q.tl + Q.T;
    return o.st === 'appr' && Q.eta && Q.d0 ? t + lastLegT(Q, len3(o.p[0] - Q.at[0], o.p[1] - Q.at[1], o.p[2] - Q.at[2]), Q.sl) : -1e9;
  }
  function lastLegT(P, d, s) {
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
  var LAND_X = 1.5;
  function landGap(b, P, d, wc) {
    var T = P.tl + P.T, n = 2 * d / Math.max(wc, 2);
    for (var i = 0; i < PERCHED.length; i++) { var o = PERCHED[i]; if (o !== b && o.P && o.P.grp === P.grp && o.P.eta && (o.st === 'land' || o.st === 'perch')) T = Math.max(T, touchAt(o) + P.gap); }
    P.T = Math.max(P.T, Math.min(T - P.tl, LAND_X * n));
  }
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
  function inCone(b, P, C, near) {
    var q = projB(b, C); if (!(q.z > (near ? 0.6 * P.D : P.D + 4) && q.x > 0.06 * W && q.x < 0.94 * W && q.y > 0.06 * H && q.y < 0.94 * H)) return false;
    if (near) return true;
    var rx = b.p[0] - P.at[0], ry = b.p[1] - P.at[1], rz = b.p[2] - P.at[2], d = len3(rx, ry, rz) || 1;
    return closeOn(b, P, rx, ry, rz, d, d) >= PQUICK;
  }
  var AHQ = { x: 0, y: 0, z: 0 };
  function aheadOnWindow(b, o, C, tau) {
    var th = -LVC.w * tau, c = Math.cos(th), sn = Math.sin(th);
    var rx = b.p[0] + o[0] * tau - (C.pos[0] + LVC.vx * tau), ry = b.p[1] + o[1] * tau - (C.pos[1] + LVC.vy * tau), rz = b.p[2] + o[2] * tau - (C.pos[2] + LVC.vz * tau);
    projReal(C.pos[0] + rx * c + rz * sn, C.pos[1] + ry, C.pos[2] - rx * sn + rz * c, C, AHQ);
    return AHQ.z > 0.5;
  }
  function keepInView(b, o, C) {
    var k = 0.6, x = b.p[0] + (o[0] - LVC.vx) * k, y = b.p[1] + (o[1] - LVC.vy) * k, z = b.p[2] + (o[2] - LVC.vz) * k, q = projReal(x, y, z, C, GP);
    if (!(q.z > 0.5)) return;
    var ex = q.x < 0.05 * W ? (0.05 * W - q.x) / W : q.x > 0.95 * W ? (0.95 * W - q.x) / W : 0, ey = q.y < 0.05 * H ? (q.y - 0.05 * H) / H : q.y > 0.95 * H ? (q.y - 0.95 * H) / H : 0;
    if (!ex && !ey) return;
    var m = 2 * VW.tanX * q.z / k;
    for (var i = 0; i < 3; i++) o[i] += (C.r[i] * ex * m + C.u[i] * ey * m * H / W);
  }
  var GATE_AWAY = 3;
  function projB(b, C) { return projReal(b.p[0], b.p[1], b.p[2], C, GP); }
  function onWindow(b, C) { var q = projB(b, C); return q.z > 0.5 && q.x > 0 && q.x < W && q.y > 0 && q.y < H; }
  function bump(s) { var a = PDIP; return s <= 0 ? 0 : s < a ? Math.sin(0.5 * Math.PI * s / a) : s < 1 ? Math.cos(0.5 * Math.PI * (s - a) / (1 - a)) : 0; }
  var AV = [0, 0, 0];
  function flyAV(b, dt, eye) { if (eye) clearOfEye(b, AV); AV[1] = floorUp(b, AV[1], b.K.v, b.P.at[1]); flyTo(b, dt, AV[0], AV[1], AV[2]); }
  var GATE_WITH = 0.5, GATE_UP = 2, GATE_DEEP = 4;
  function stillPerch(P) { return len3(P.v[0], 0, P.v[2]) < 1; }
  var SLACK_GATE = 9, NEARER = 2;
  function slackPerch(b, P) { return P.li >= 0 && !stillPerch(P) && airNeed(P.v) < airLo(b) + 1; }
  function withWind(b, P, C, wr) { if (Math.abs(wr) <= 1 || !stillPerch(P)) return false; var ar = (b.v[0] - WINDV[0]) * C.r[0] + (b.v[2] - WINDV[2]) * C.r[2]; return ar * Math.sign(wr) > GATE_WITH * b.V; }
  function approachStep(b, dt, C) {
    var P = b.P;
    if (t < P.t0) { var wv = b.F ? goalVel(b.F, b, dt) : b.v; flyTo(b, dt, wv[0], wv[1], wv[2]); return; }
    if (!perchWorld(b, C, dt)) { giveUp(b, dt); return; }
    var rx = b.p[0] - P.at[0], ry = b.p[1] - P.at[1], rz = b.p[2] - P.at[2], d = len3(rx, ry, rz);
    if (!canHold(b, P.v) && !(P.still && airNeed(P.v) < 0.8 * airLo(b))) { goRound(b, 1, dt); return; }
    if (!P.gated) {
      if (!P.gate) P.gate = gateFor(b, P, C, P.grp ? groupSide(b, P) : undefined);
      rayAt(C, P.gate[0], P.gate[1], P.gate[2], GQ);
      var gx = GQ[0] - b.p[0], gy = GQ[1] - b.p[1], gz = GQ[2] - b.p[2], gd = len3(gx, gy, gz);
      var ux = b.v[0] - P.v[0], uy = b.v[1] - P.v[1], uz = b.v[2] - P.v[2], cn = -(rx * ux + ry * uy + rz * uz) / (d || 1);
      var wr = windOn(C.r), dw = P.li < 0 || Math.abs(wr) <= 1 || (rx * C.r[0] + rz * C.r[2]) * Math.sign(wr) > 4;
      var gOk = (gd < 8 || (!P.viaGate && dw && d < PGATE + 8 && inCone(b, P, C, d < PGATE - 4))) && cn <= 1.25 * closeOn(b, P, rx, ry, rz, d, d) + 1 && (cn > -GATE_AWAY && -(rx * ux + rz * uz) / (len3(rx, 0, rz) || 1) > -GATE_AWAY || len3(P.v[0], 0, P.v[2]) >= 1);
      var ww = withWind(b, P, C, wr), held = gOk && ww, turn = ww && (rx * C.r[0] + rz * C.r[2]) * Math.sign(wr) > 0 && d < PGATE + 20;
      if (gOk && !held) { P.gated = true; P.d0 = 0; }
      else {
        if (turn) { P.hold += dt; P.gbT = t; P.turned = true; } else if (P.turned) { P.turned = false; regate(P); P.viaGate = true; }
        if (!P.gT) { P.gT = Math.max(14, 6 + d / 8); P.gb = gd; P.pb = d; P.gbT = t; }
        if (gd < P.gb - 1) { P.gb = gd; P.gbT = t; }
        if (d > P.pb || len3(P.v[0], 0, P.v[2]) < 1) P.pb = d; else if (d < P.pb - 1) { P.pb = d; P.gbT = t; }
        if (t - P.t0 - P.hold > P.gT && (t - P.gbT > 4 || t - P.t0 - P.hold > 3 * P.gT)) { goRound(b, 0, dt); return; }
        var gk = Math.min(14, 0.5 * gd, 0.35 * d + 2) / gd;
        if (P.grp) gk *= paceFor(b, P, C, gd, gk * gd);
        AV[0] = P.v[0] + gx * gk; AV[1] = P.v[1] + gy * gk; AV[2] = P.v[2] + gz * gk;
        var pv = len3(P.v[0], 0, P.v[2]);
        if (pv > 1) { var al = (AV[0] * P.v[0] + AV[2] * P.v[2]) / pv, lack = 0.4 * pv - al; if (lack > 0) { AV[0] += lack * P.v[0] / pv; AV[2] += lack * P.v[2] / pv; } }
        if (turn) { var ws = Math.sign(wr), al2 = AV[0] * C.r[0] + AV[2] * C.r[2], dv = -ws * GATE_UP - al2; AV[0] += dv * C.r[0]; AV[2] += dv * C.r[2]; }
        if (turn) { var fl = Math.hypot(C.f[0], C.f[2]) || 1, fx = C.f[0] / fl, fz = C.f[2] / fl, af = AV[0] * fx + AV[2] * fz; if (af < GATE_DEEP) { AV[0] += (GATE_DEEP - af) * fx; AV[2] += (GATE_DEEP - af) * fz; } }
        if (d < PGATE + 4 && !onWindow(b, C)) { var kr = 2 * (PGATE + 4 - d) / (d || 1); AV[0] += rx * kr; AV[1] += ry * kr; AV[2] += rz * kr; }
        flyAV(b, dt, 1);
        return;
      }
    }
    if (!P.d0) { P.d0 = Math.max(d, 8); P.tau0 = P.d0 / closeOn(b, P, rx, ry, rz, d, P.d0); if (P.grp) slot(b, P, C); }
    var vc = (P.d0 / P.tau0) * Math.pow(Math.min(d / P.d0, 1.2), 1 - PTAU) / (P.eta ? (P.sl = slowFor(P, d)) : 1), tau = d / vc;
    if (d > P.d0 * 1.25 + 10) { if (++P.go > 3 || stillPerch(P)) { goRound(b, 0, dt); return; }
      P.d0 = 0; if (!onWindow(b, C)) regate(P); coast(b, dt); return; }
    if (tau <= PLAND || d <= PLAND_D) {
      ptInit(b); P.yaw = yawN(roomYaw(b, C, apartYaw(b, touchYaw(b)))); P.landYaw = true; P.hd0 = P.hd1 = headPick(b, P.yaw); P.hdD = 0; landRest(b, C);
      perchFoot(P, PF2); rayAt(C, PF2[0] + P.rx, PF2[1] - P.rest, P.D, P.at);
      rx = b.p[0] - P.at[0] + P.v[0] * dt; ry = b.p[1] - P.at[1] + P.v[1] * dt; rz = b.p[2] - P.at[2] + P.v[2] * dt; d = len3(rx, ry, rz);
      var wx = b.v[0] - P.v[0], wy = b.v[1] - P.v[1], wz = b.v[2] - P.v[2], wc = -(rx * wx + ry * wy + rz * wz) / (d || 1);
      b.st = 'land'; b.flareU = 0; P.tl = t - dt; P.ph0 = b.flapA > 0 ? (b.age * ((b.w && b.w.f) || 3) * 1.1) % 1 : 0; P.r0 = [rx, ry, rz]; P.u0 = [wx, wy, wz]; P.T = clamp(2 * d / Math.max(wc, 2), 0.8, b.fa ? FA_LT : 2.6); if (P.grp) landGap(b, P, d, wc);
      landCurve(b, dt);
      return;
    }
    var s = clamp(1 - d / P.d0, 0, 1), yo = -PDIP_Y * P.d0 * bump(s);
    var ex = rx, ey = ry - yo, ez = rz, el = len3(ex, ey, ez) || 1;
    var va = vc;
    if (b.fa && faAim(b, P, C, FAU)) { va = vc / Math.max(-(FAU[0] * ex + FAU[1] * ey + FAU[2] * ez) / el, FA_CL); ex = -FAU[0] * el; ey = -FAU[1] * el; ez = -FAU[2] * el; }
    AV[0] = P.v[0] - ex / el * va; AV[1] = P.v[1] - ey / el * va; AV[2] = P.v[2] - ez / el * va;
    var ux = b.v[0] - P.v[0], uy = b.v[1] - P.v[1], uz = b.v[2] - P.v[2], ue = (ux * ex + uy * ey + uz * ez) / el;
    AV[0] -= PDAMP * (ux - ue * ex / el); AV[1] -= PDAMP * (uy - ue * ey / el); AV[2] -= PDAMP * (uz - ue * ez / el);
    keepInView(b, AV, C);
    b.flapA = b.flap = (s < 0.45 && !b.fa) || ry < -1 ? 1 : 0;
    flyAV(b, dt, !b.fa && len3(b.p[0] - C.pos[0], b.p[1] - C.pos[1], b.p[2] - C.pos[2]) < len3(P.at[0] - C.pos[0], P.at[1] - C.pos[1], P.at[2] - C.pos[2]) - NEARER ? 1 : 0);
  }
  function touchYaw(b) { return (b.r() - 0.5) * 360; }
  function landStep(b, dt, C) {
    var P = b.P;
    if (!perchWorld(b, C, dt)) { giveUp(b, dt); return; }
    if (landCurve(b, dt)) touchDown(b, C);
  }
  var LAND_BANK = 10, LAND_ROLL = 0.4;
  function landCurve(b, dt) {
    var P = b.P, T = P.T, s = clamp((t - P.tl) / T, 0, 1), s2 = s * s, s3 = s2 * s, h0 = 2 * s3 - 3 * s2 + 1, h1 = (s3 - 2 * s2 + s) * T;
    var px = b.p[0], py = b.p[1], pz = b.p[2];
    for (var i = 0; i < 3; i++) b.p[i] = P.at[i] + P.r0[i] * h0 + P.u0[i] * h1;
    b.v[0] = (b.p[0] - px) / dt; b.v[1] = (b.p[1] - py) / dt; b.v[2] = (b.p[2] - pz) / dt;
    b.phi += (clamp(b.phi, -LAND_BANK * DEG, LAND_BANK * DEG) - b.phi) * Math.min(1, dt / LAND_ROLL);
    var tf = Math.min(PFLARE, T); b.flareU = clamp((s * T - (T - tf)) / tf, 0, 1);
    return s >= 1;
  }
  function cp3(o, a) { o[0] = a[0]; o[1] = a[1]; o[2] = a[2]; }
  function coast(b, dt) { b.p[0] += b.v[0] * dt; b.p[1] += b.v[1] * dt; b.p[2] += b.v[2] * dt; }
  function goRound(b, fast, dt) {
    var P = b.P; P.tries++;
    if (P.tries > 1 || fast) toAir(b, null);
    else { b.st = 'round'; P.roundT = t; P.d0 = 0; P.grp = 0; P.eta = 0; }
    coast(b, dt);
  }
  function regate(P) { P.d0 = 0; P.gated = false; P.gate = null; P.gT = 0; P.t0 = t; }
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
  function giveUp(b, dt) {
    toAir(b, null); coast(b, dt);
  }
  function touchDown(b, C) {
    var P = b.P;
    b.st = 'perch'; P.tt = t; if (PW.appr === b) PW.appr = null;
    if (!P.landYaw) { ptInit(b); P.yaw = yawN(roomYaw(b, C, apartYaw(b, touchYaw(b)))); headTo(b, P.yaw, HEAD_D); }
    P.yaw0 = P.yawTo = P.yaw; P.yawT = t; P.hdNext = t + headStill(b); P.ptNext = t + ptGap(b);
    P.stay = t + pick(b.r, PSTAY); P.nextAct = t + pick(b.r, [1.2, 2.5]); P.act = P.walk = null; P.rz = t + 1 + (b.vK & 3) / 2; P.sw = P.swing = P.swingV = P.swingP = 0;
    roPlan(b);
    cp3(b.v, P.v);
    makeRoom(b);
  }
  function makeRoom(b) {
    var P = b.P, w = 0.7 * perchSpan(b, P.k);
    for (var i = 0; i < PERCHED.length; i++) {
      var o = PERCHED[i]; if (o === b || o.st !== 'perch' || !o.P || o.P.kind !== P.kind || o.P.li < 0) continue;
      var dx = o.P.x - P.x; if (Math.abs(dx) < w && Math.abs(o.P.fy - P.fy) < 1.2 * w) { o.P.walk = newWalk(o.P, dx >= 0 ? 1 : -1, 1 + Math.floor(o.r() * 3), 0.13 * w, t + o.lat + roWake(o.P), w); }
    }
  }

