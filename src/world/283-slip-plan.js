  var SLIP_T = 90, SLIP_REACH = 1200, SLIP_WIDE = 250, SLIP_FAR = 4000, SLIP_SPD = [0.04, 0.08, 0.13, 0.2, 0.25, 0.35, 0.45], SLIP_SPDK = [0, 0, 0, 3000, 5000, 8000, 12000], SLIP_ACC = 0.034, SLIP_ACC2 = 0.05, SLIP_PLAN = 0.25, SLIP_DT = 0.5, SDT = 0.5;
  var SLIP_IN = 6, SLIP_WIN = 1e5, SLIP_WOUT = 15, SLIP_SOFT = 8, SLIP_WSOFT = 3, SLIP_KC = 100, SLIP_URG = 15, SLIP_URGI = 20, SLIP_NC = 30, CLIMB_LEAD = 2.2;
  var SLIP_O = [], SPN = 0, SPMAX = 400, SPS = new Float64Array(SPMAX), SPSH = new Float64Array(SPMAX), SPL = new Float64Array(SPMAX), SPLH = new Float64Array(SPMAX), SPRI = new Float64Array(SPMAX), SPU = new Float64Array(SPMAX), SPUI = new Float64Array(SPMAX);
  var SPK0 = new Int32Array(SPMAX), SPK1 = new Int32Array(SPMAX), SPORD = new Int32Array(SPMAX), SPX = new Float64Array(420), SPC = new Float64Array(900);
  var SLIP_LAD = [15, 30, 50, 80, 120, 170, 230, 300], SLIP_LAD2 = [20, 40, 60, 90, 120, 160, 200, 250, 300, 360, 420], SLIP_SP2 = [1, 2, 4, 6], SPKEY = new Float64Array(SPMAX);
  function slipOrder(n) {
    for (var i = 0; i < n; i++) { SPORD[i] = i; SPKEY[i] = SPS[i] - SPSH[i]; }
    for (i = 1; i < n; i++) { var o = SPORD[i], k = SPKEY[o], j = i - 1; while (j >= 0 && SPKEY[SPORD[j]] > k) { SPORD[j + 1] = SPORD[j]; j--; } SPORD[j + 1] = o; }
  }
  function slipCtl(sv, e, vs, a, dt) {
    var want = (e < 0 ? -1 : 1) * Math.min(vs, Math.sqrt(2 * a * Math.abs(e)) * 0.85);
    return sv + clamp(want - sv, -a * dt, a * dt);
  }
  function slipAdd(sc, sh, lc, lh, ri, v) {
    if (SPN >= SPMAX) return;
    var t = Math.max(sc - sh, 0) / v;
    SPS[SPN] = sc; SPSH[SPN] = sh; SPL[SPN] = lc; SPLH[SPN] = lh; SPRI[SPN] = ri; SPU[SPN] = 0.3 + 3 * Math.exp(-t / SLIP_URG); SPUI[SPN] = 0.02 + Math.exp(-t / SLIP_URGI); SPN++;
  }
  var SPOFF = 0, SLIPO = new Float64Array(3);
  function slipMeet(s, v, wh) { var cl = v - wh; return s > 0 && cl > 0.5 ? s / cl : s / v; }
  function slipGather(V, S, wide) {
    var v = V.speed, cl = V.clear, m = V.margin || V.def.margin || 14, hx = Math.sin(S.psi), hz = Math.cos(S.psi), rx = -hz, rz = hx, i;
    var x0 = S.x, z0 = S.z, climbs = S.climbs || (S.climbs = []); climbs.length = 0; SPN = 0;
    var T0 = Math.max(SLIP_T, SLIP_REACH / v), T = T0, O = nearObstaclesAt(V, x0, z0, SLIP_FAR, SLIP_O);
    for (i = 0; i < O.length; i++) {
      var w0 = O[i], w = obstR(w0, S.y, 0), ws = (w0.x - x0) * hx + (w0.z - z0) * hz;
      if (w >= SLIP_WIDE && ws > -w && Math.abs((w0.x - x0) * rx + (w0.z - z0) * rz) < w + v * T) T = Math.max(T, Math.min(SLIP_FAR, ws + w) / v);
    }
    SDT = T > T0 ? T / Math.round(T0 / SLIP_DT) : SLIP_DT;
    var Smax = v * T, Lmax = SLIP_SPD[SLIP_SPD.length - 1] * v * T * 0.75 + (wide || 0);
    O = nearObstaclesAt(V, x0, z0, Smax + 320, SLIP_O);
    for (i = 0; i < O.length; i++) {
      var o = O[i], ox = o.x - x0, oz = o.z - z0, s = ox * hx + oz * hz, l = ox * rx + oz * rz, mm = m * (o.cloud ? 1.6 : 1);
      if (o.w) { var mt = slipMeet(s, v, o.w[0] * hx + o.w[1] * hz); s = v * mt; l += (o.w[0] * rx + o.w[1] * rz) * mt; }
      var rr = Math.max(obstR(o, S.y, mm), obstR(o, S.y + 20, mm), obstR(o, S.y - 20, mm));
      if (rr < 0 || s < -rr || s > Smax + rr || Math.abs(l) > Lmax + rr) continue;
      if (!o.cloud && (o.c || o.y <= S.y + 5) && climbOK(V, S, o, s, obstTop(o) + m)) { climbs.push(o); continue; }
      var ri = Math.max(obstR(o, S.y, SLIP_IN), obstR(o, S.y + 20, SLIP_IN), obstR(o, S.y - 20, SLIP_IN), 0);
      slipAdd(s, rr, l, rr, ri, v);
    }
    var L = V.cellList;
    for (var ci = 0; L && ci < L.length; ci++) {
      var C = L[ci]; if (C.st < 2 || !C.softB || !C.soft) continue;
      var off = cellOff(C, SIM.t, SLIPO), wv = C.air ? airW(V) : null, wh = wv ? wv[0] * hx + wv[1] * hz : 0, wr = wv ? wv[0] * rx + wv[1] * rz : 0, xc = x0 - off[0], zc = z0 - off[1];
      for (var bj = 0; bj < C.softB.length; bj++) {
        var sb = C.softB[bj], bx = sb[0] - xc, bz = sb[2] - zc, bs = bx * hx + bz * hz, bl = bx * rx + bz * rz, R = sb[3] + SLIP_SOFT;
        if (wv) { var bt = slipMeet(bs, v, wh); bl += wr * bt; bs = v * bt; }
        if (bs < -R || bs > Smax + R || Math.abs(bl) > Lmax + R || Math.abs(sb[1] + off[2] - S.y) > R) continue;
        var s0 = 1e9, s1 = -1e9, l0 = 1e9, l1 = -1e9, Sf = C.soft;
        for (var li = sb[4]; li < sb[5]; li += 4) {
          var dy = S.y - off[2] - Sf[li + 1], Rl = Sf[li + 3] + SLIP_SOFT; if (dy >= Rl || dy <= -Rl) continue;
          var r2 = Math.sqrt(Rl * Rl - dy * dy), qx = Sf[li] - xc, qz = Sf[li + 2] - zc, qs = qx * hx + qz * hz, ql = qx * rx + qz * rz;
          if (wv) { var qt = slipMeet(qs, v, wh); ql += wr * qt; qs = v * qt; }
          if (qs - r2 < s0) s0 = qs - r2; if (qs + r2 > s1) s1 = qs + r2; if (ql - r2 < l0) l0 = ql - r2; if (ql + r2 > l1) l1 = ql + r2;
        }
        if (s1 < 0 || s0 > Smax) continue;
        slipAdd((s0 + s1) / 2, (s1 - s0) / 2, (l0 + l1) / 2, (l1 - l0) / 2, -1, v);
      }
    }
    var K = Math.round(T / SDT);
    for (i = 0; i < SPN; i++) { SPK0[i] = Math.max(0, Math.ceil((SPS[i] - SPSH[i]) / (v * SDT))); SPK1[i] = Math.min(K, Math.floor((SPS[i] + SPSH[i]) / (v * SDT))); }
    return K;
  }
  function slipCost(V, K, lim) {
    var v = V.speed, cost = 0;
    for (var i = 0; i < SPN && cost < lim; i++) {
      var po = 0, pi = 0, sc = SPS[i], sh = SPSH[i], lc = SPL[i], lh = SPLH[i], ri = SPRI[i];
      for (var k = SPK0[i]; k <= SPK1[i]; k++) {
        var hw = lh, ds = k * v * SDT - sc, ax;
        if (ri >= 0) { var q2 = sh * sh - ds * ds; if (q2 <= 0) continue; hw = Math.sqrt(q2); }
        ax = Math.abs(SPX[k] + SPOFF - lc);
        if (hw - ax > po) po = hw - ax;
        if (ri > 0) { var q3 = ri * ri - ds * ds; if (q3 > 0 && Math.sqrt(q3) - ax > pi) pi = Math.sqrt(q3) - ax; }
      }
      cost += ri >= 0 ? SPU[i] * SLIP_WOUT * po + SPUI[i] * SLIP_WIN * pi : SPU[i] * SLIP_WSOFT * po;
    }
    return cost;
  }
  function slipPlan(V, S) {
    var c0 = slipPlanA(V, S, SLIP_ACC, true);
    if (c0 < SLIP_WIN * 0.02) { S.acc = SLIP_ACC; return; }
    var lt = S.latT, lt2 = S.latT2, tw = S.tsw, vs = S.vs;
    var c1 = slipPlanA(V, S, SLIP_ACC2, false);
    if (c1 < c0) S.acc = SLIP_ACC2;
    else { S.latT = lt; S.latT2 = lt2; S.tsw = tw; S.vs = vs; S.acc = SLIP_ACC; }
  }
