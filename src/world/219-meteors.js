  var METEOR = { LONG: [3, 5], SHORT_W: [3, 25], SHORT_D: [0.3, 1], WAKE: 2, QUIET: 8, GAP: 8, TOP_Y: 0.118, RAD: [1, 4],
    SKIES: { milkyway: [1, 1], aurora: [1, 1], moonlit: [0.5, 0.5] }, BRIGHT: 0.09, Y: [0.06, 0.1], FAST: 15 };
  var METS = { E: null, h: new Float32Array(4), t: new Float32Array(4), c: new Float32Array(3), cW: null, cG: null };
  function meteorList(E, seed, t0, t1) {
    var S = METEOR.SKIES[E.id]; if (!S) return [];
    var R = RNG(subseed(seed, 1100 + (E.n || 0))), out = [], i, nL, nS, moonlit = E.id === 'moonlit';
    nL = R.f() < 0.08 ? 0 : 1; if (S[0] < 1 && R.f() > S[0]) nL = 0;
    nS = 1 + Math.floor(R.f() * 3); if (moonlit) nS = R.f() < 0.5 ? 1 : 0;
    for (i = 0; i < nL + nS; i++) {
      var lg = i < nL, w = lg ? R.r(METEOR.LONG[0], METEOR.LONG[1]) : R.r(METEOR.SHORT_W[0], METEOR.SHORT_W[1]), dur = lg ? 0 : R.r(METEOR.SHORT_D[0], METEOR.SHORT_D[1]);
      var y = moonlit ? R.r(METEOR.BRIGHT, METEOR.Y[1]) : R.r(METEOR.Y[0], METEOR.Y[1]);
      var M = { long: lg, w: w, dur: dur, y: y, u: [R.f(), R.f(), R.f(), R.f()], at: 0, plan: null };
      if (lg) { var P0 = meteorPlan(M, 0, 0, 1, 1); M.dur = (P0.th1 - P0.th0) / M.w; }
      out.push(M);
    }
    var room = t1 - t0, used = 0;
    for (i = 0; i < out.length; i++) used += out[i].dur + METEOR.GAP;
    if (used > room) { while (out.length && used > room) { used -= out[out.length - 1].dur + METEOR.GAP; out.pop(); } }
    var slack = room - used, at = t0;
    for (i = 0; i < out.length; i++) { at += slack * R.f() / out.length; out[i].at = at; at += out[i].dur + METEOR.GAP; }
    return out;
  }
  function meteorAxis(A, B) { var n = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]], l = Math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]) || 1; return [n[0] / l, n[1] / l, n[2] / l]; }
  function meteorPlan(M, psi, pitch, tanX, tanY) {
    var u = M.u, P;
    if (M.long) {
      var azP = psi + (u[0] * 2 - 1) * 0.6 * Math.atan(tanX) / DEG, elP = 6 + 14 * u[1], side = u[2] < 0.5 ? -1 : 1, azR = azP + side * (40 + 20 * u[3]), elR = -(METEOR.RAD[0] + (METEOR.RAD[1] - METEOR.RAD[0]) * u[1]);
      var R0 = dirAzEl(azR, elR); P = dirAzEl(azP, elP);
      var n = meteorAxis(R0, P), thP = Math.acos(Math.max(-1, Math.min(1, R0[0] * P[0] + R0[1] * P[1] + R0[2] * P[2]))) / DEG;
      var th0 = 0, k, lo = 0, s2 = Math.sin(2 * DEG); for (k = 0; k < 90; k++) { if (meteorAt3(R0, n, th0)[1] > s2) break; lo = th0; th0 += 1; }
      for (k = 0; k < 24 && th0 > 0; k++) { var mid = (lo + th0) / 2; if (meteorAt3(R0, n, mid)[1] > s2) th0 = mid; else lo = mid; }
      th0 = lo;
      var t1 = th0 + 90; for (k = 0; k < 180 && meteorAt3(R0, n, t1)[1] >= s2; k++) t1 += 1;
      var a1 = t1 - 1; for (k = 0; k < 24; k++) { var m1 = (a1 + t1) / 2; if (meteorAt3(R0, n, m1)[1] < s2) t1 = m1; else a1 = m1; }
      return { A: R0, n: n, th0: th0, th1: t1, thP: thP };
    }
    var nx = (u[0] * 2 - 1) * 0.8, ny = -0.1 + 0.8 * u[1], cp = Math.cos(pitch * DEG), sp = Math.sin(pitch * DEG), a = psi * DEG;
    var f = [Math.sin(a) * cp, sp, Math.cos(a) * cp], r = [Math.cos(a), 0, -Math.sin(a)], up = [-Math.sin(a) * sp, cp, -Math.cos(a) * sp];
    var S = [f[0] + r[0] * nx * tanX + up[0] * ny * tanY, f[1] + r[1] * nx * tanX + up[1] * ny * tanY, f[2] + r[2] * nx * tanX + up[2] * ny * tanY], l = Math.sqrt(S[0] * S[0] + S[1] * S[1] + S[2] * S[2]);
    S = [S[0] / l, Math.min(Math.max(S[1] / l, Math.sin(20 * DEG)), Math.sin(55 * DEG)), S[2] / l];
    var Rd = dirAzEl(psi + 360 * u[2], 20 + 50 * u[3]), n2 = meteorAxis(Rd, S);
    return { A: S, n: n2, th0: 0, th1: M.w * M.dur, thP: 0 };
  }
  function meteorAt3(A, n, th) {
    var c = Math.cos(th * DEG), s = Math.sin(th * DEG), b = [n[1] * A[2] - n[2] * A[1], n[2] * A[0] - n[0] * A[2], n[0] * A[1] - n[1] * A[0]];
    return [c * A[0] + s * b[0], c * A[1] + s * b[1], c * A[2] + s * b[2]];
  }
  function meteorShape(M, t, dt) {
    var p = M.plan, e = t - M.at; if (!p || e < 0 || e > M.dur) return null;
    var th = p.th0 + M.w * e, wake = M.long ? METEOR.WAKE : Math.max(M.w * 0.12, M.w * dt), tt = Math.max(p.th0, th - wake);
    var y = M.long ? M.y : M.y * Math.sin(Math.PI * e / M.dur);
    return { head: meteorAt3(p.A, p.n, th), tail: meteorAt3(p.A, p.n, tt), y: y, green: M.w > METEOR.FAST };
  }
  function meteorFrom(E, t, first) { return Math.max(E.at, first ? t : E.at) + (first ? METEOR.QUIET : 4); }
  function meteorStep(t) {
    var E = SKY.seq[SKY.i]; if (!E || reduced() || !SIM.V) return;
    if (E.met === undefined) { var first = E === SKY.seq[0]; E.met = meteorList(E, AFTER && !first ? SEEDR : J.seed, meteorFrom(E, t, first), E.at + E.hold); }
    for (var i = 0; i < E.met.length; i++) { var M = E.met[i]; if (!M.plan && t >= M.at && t < M.at + M.dur) M.plan = meteorPlan(M, CS.yawV / DEG, basePitchT(SIM.V) / DEG, FRT.tanX, FRT.tanY); }
  }
  function meteorUniforms(u) {
    if (!u.uMetH) return;
    var E = SKY.seq[SKY.i], t = SIM.t - (1 - SIM.alpha) * SIM_DT + SKY.dt, sh = null, i;
    METS.h[3] = 0;
    if (E && E.met && !reduced()) for (i = 0; i < E.met.length && !sh; i++) sh = meteorShape(E.met[i], t, SIM_DT);
    if (sh) {
      if (!METS.cW) { METS.cW = meteorTint([0.8, 0.035, 85]); METS.cG = meteorTint([0.8, 0.04, 140]); }
      METS.h.set([sh.head[0], sh.head[1], sh.head[2], sh.y]); METS.t.set([sh.tail[0], sh.tail[1], sh.tail[2], 0.75]); METS.c.set(sh.green ? METS.cG : METS.cW);
    }
    gl.uniform4fv(u.uMetH, METS.h); gl.uniform4fv(u.uMetT, METS.t); gl.uniform3fv(u.uMetC, METS.c);
  }
  function meteorTint(lchC) { var c = lchA(lchC), y = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; return [c[0] / y, c[1] / y, c[2] / y]; }
