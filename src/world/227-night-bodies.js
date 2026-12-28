  var STAR_LIM = [[0, -4], [3, -1], [6, 1], [9, 3], [12, 4.5], [15, 5.6], [18, 6.5], [24, 7]];
  var VEN_EL = [24, 46], VEN_TRY = 12, VEN_TOP_Y = 0.118, VEN_GLOW = 10;
  var JUP_EL = [90, 180], JUP_TOP_Y = 0.104;
  var JUPB = { v: new Float32Array(4), eps: -1, side: 1, seed: NaN, d: [0, 0, 0] };
  var NIGHTB = { m: new Float32Array(4), v: new Float32Array(4), seed: NaN, eps: 0, side: 1, morning: false, fails: -1, D0: 24, d: [0, 0, 0] };
  function starLim(D) {
    var T = STAR_LIM, i;
    if (D <= T[0][0]) return T[0][1];
    for (i = 1; i < T.length; i++) if (D <= T[i][0]) return T[i - 1][1] + (T[i][1] - T[i - 1][1]) * (D - T[i - 1][0]) / (T[i][0] - T[i - 1][0]);
    return T[T.length - 1][1];
  }
  var ZEN = [0, 0, 0];
  function zenithY(L) { skyGradCPU(L, 90, ZEN); return Math.max(ZEN[0] * 0.2126 + ZEN[1] * 0.7152 + ZEN[2] * 0.0722, 1e-4); }
  function skyElOf(O) { return O.skyEl === null || O.skyEl === undefined ? AIR_SUN_NIGHT : O.skyEl; }
  function skyDepth() {
    var A = SKY.A, B = SKY.B, k = SKY.k;
    if (!A) return -AIR_SUN_NIGHT;
    if (SUNU.on) return -SUNU.es;
    if (B && A.skyEl !== null && B.skyEl !== null && k > 0 && k < 1) return -Math.asin(clamp(SKY.skyS[1], -1, 1)) / DEG;
    return -(B && k >= 1 ? skyElOf(B) : skyElOf(A));
  }
  var VEN_F = { seed: NaN, morning: null, D0: NaN, az: NaN, P: [0, 1, 0], sg: 1 };
  function venusFrame(V, morning, D0) {
    var F = VEN_F;
    if (F.seed === J.seed && F.morning === morning && F.D0 === D0 && F.az === V.light.sunAz) return F;
    var f = AIR_LAT * DEG, d = skySphere(SIM.t + (SKY.dt || 0), V).sunDec * DEG, h = -D0 * DEG;
    var A = Math.acos(clamp((Math.sin(d) - Math.sin(f) * Math.sin(h)) / (Math.cos(f) * Math.cos(h)), -1, 1)), bs = morning ? A : 2 * PI - A;
    var S0 = airSkySun(V, -D0), kn = Math.sqrt(S0[0] * S0[0] + S0[2] * S0[2]) || 1, K = [S0[0] / kn, 0, S0[2] / kn], Rk = [-K[2], 0, K[0]];
    var N = [Math.cos(bs) * K[0] - Math.sin(bs) * Rk[0], 0, Math.cos(bs) * K[2] - Math.sin(bs) * Rk[2]];
    F.P = [N[0] * Math.cos(f), Math.sin(f), N[2] * Math.cos(f)]; F.sg = RNG(subseed(J.seed, 1200)).f() < 0.5 ? -1 : 1;
    F.seed = J.seed; F.morning = morning; F.D0 = D0; F.az = V.light.sunAz;
    return F;
  }
  function venusEcl(F, S, out) {
    var P = F.P, ps = P[0] * S[0] + P[1] * S[1] + P[2] * S[2], q = [P[0] - ps * S[0], P[1] - ps * S[1], P[2] - ps * S[2]], cd = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2]) || 1, i;
    for (i = 0; i < 3; i++) q[i] /= cd;
    var t = [S[1] * q[2] - S[2] * q[1], S[2] * q[0] - S[0] * q[2], S[0] * q[1] - S[1] * q[0]], ca = Math.min(1, Math.cos(23.44 * DEG) / cd), sa = F.sg * Math.sqrt(1 - ca * ca);
    for (i = 0; i < 3; i++) out[i] = ca * q[i] + sa * t[i];
    return out;
  }
  function venusDir(F, eps, side, D, D0, out) {
    var V = SIM.V, S = airSkySun(V, -D0), E = venusEcl(F, S, [0, 0, 0]), i;
    var t = [E[1] * S[2] - E[2] * S[1], E[2] * S[0] - E[0] * S[2], E[0] * S[1] - E[1] * S[0]], n = Math.sqrt(t[0] * t[0] + t[1] * t[1] + t[2] * t[2]) || 1, c = Math.cos(eps * DEG), s = Math.sin(eps * DEG) * side / n;
    for (i = 0; i < 3; i++) out[i] = c * S[i] + s * t[i];
    return sinkTurn(out, D, D0);
  }
  function sinkTurn(out, D, D0) {
    var az = SIM.V.light.sunAz * DEG, kx = Math.sin(az), kz = Math.cos(az), a = out[0] * kx + out[2] * kz, b = out[1], w = -out[0] * kz + out[2] * kx, dl = (D0 - D) * DEG, cl = Math.cos(dl), sl = Math.sin(dl);
    var a2 = a * cl - b * sl, b2 = a * sl + b * cl;
    out[0] = a2 * kx - w * kz; out[1] = b2; out[2] = a2 * kz + w * kx;
    return out;
  }
  var COM_K = [6, 7], COM_EL = [14, 50], COM_B = [0, 35], COM_L = 22, COM_TOP_Y = 0.12, COM_TRY = 64;
  var COMB = { v: new Float32Array(4), t: new Float32Array(4), seed: NaN, eps: -1, b: 0, s: 1, d: [0, 0, 0] };
  function cometOn(seed) { return COM_K.some(function (k) { return seed === (11 + k * 0x9e3779b9) >>> 0; }); }
  function cometDir(F, eps, side, b, D, D0, out) {
    venusDir(F, eps, side, D0, D0, out);
    var S = airSkySun(SIM.V, -D0), cb = Math.cos(b * DEG), sb = Math.sin(b * DEG), sv = S[0] * out[0] + S[1] * out[1] + S[2] * out[2], x = [S[1] * out[2] - S[2] * out[1], S[2] * out[0] - S[0] * out[2], S[0] * out[1] - S[1] * out[0]], i;
    for (i = 0; i < 3; i++) out[i] = out[i] * cb + x[i] * sb + S[i] * sv * (1 - cb);
    return sinkTurn(out, D, D0);
  }
  function cometTail(h, S, out) {
    var sh = S[0] * h[0] + S[1] * h[1] + S[2] * h[2], n = 0, i;
    for (i = 0; i < 3; i++) { out[i] = sh * h[i] - S[i]; n += out[i] * out[i]; }
    n = Math.sqrt(n) || 1;
    for (i = 0; i < 3; i++) out[i] /= n;
    return out;
  }
  function cometFails(I, F, eps, b, D0) {
    var C = mrCam(I.psi, I.pN), grow = I.keepPx + VEN_GLOW * (I.keepPx / MOON_KEEP), h = [0, 0, 0], T = [0, 0, 0], D, x, k, B;
    for (D = D0; D <= -AIR_SUN_NIGHT + 1e-9; D += 1) {
      cometDir(F, eps, NIGHTB.side, b, D, D0, h); cometTail(h, airSkySun(SIM.V, -D), T);
      for (x = 0; x <= COM_L; x += 4) {
        var p = [0, 1, 2].map(function (i) { return h[i] * Math.cos(x * DEG) + T[i] * Math.sin(x * DEG); });
        if (p[1] <= 0) continue;
        var q = mrProj(C, I, p);
        if (q[2] <= 0) continue;
        var px = (q[0] + 1) / 2 * I.W, py = (1 - q[1]) / 2 * I.H;
        for (k = 0; k < I.boxes.length; k++) { B = I.boxes[k]; if (B[2] - B[0] > 1 && B[3] - B[1] > 1 && px > B[0] - grow && px < B[2] + grow && py > B[1] - grow && py < B[3] + grow) return true; }
      }
      if (h[1] <= 0) break;
    }
    return false;
  }
  function cometPlan(F, D0, I, I2) {
    var L = SKY.landing && SKY.landing.sky, R = RNG(subseed(J.seed, 1301)), k, h = [0, 0, 0];
    COMB.eps = -1; COMB.seed = J.seed; COMB.s = R.f() < 0.5 ? -1 : 1;
    if (!cometOn(J.seed) || (L !== 'afterglow' && L !== 'bluehour' && L !== 'firstlight')) return;
    for (k = 0; k < COM_TRY; k++) {
      var e = R.r(COM_EL[0], COM_EL[1]), b = R.r(COM_B[0], COM_B[1]) * (R.f() < 0.5 ? -1 : 1);
      if (cometFails(I, F, e, b, D0) || (I2 && cometFails(I2, F, e, b, D0))) continue;
      cometDir(F, e, NIGHTB.side, b, D0, D0, h);
      if (venusSeen(I, h)) { COMB.eps = e; COMB.b = b; return; }
    }
  }
  function venusFails(I, F, eps, side, D0) {
    var C = mrCam(I.psi, I.pN), grow = I.keepPx + VEN_GLOW * (I.keepPx / MOON_KEEP), n = 0, d = [0, 0, 0], D, b, B;
    for (D = D0; D <= -AIR_SUN_NIGHT + 1e-9; D += 0.5) {
      venusDir(F, eps, side, D, D0, d);
      if (d[1] <= 0) break;
      var q = mrProj(C, I, d);
      if (q[2] <= 0) continue;
      var x = (q[0] + 1) / 2 * I.W, y = (1 - q[1]) / 2 * I.H;
      for (b = 0; b < I.boxes.length; b++) { B = I.boxes[b]; if (B[2] - B[0] > 1 && B[3] - B[1] > 1 && x > B[0] - grow && x < B[2] + grow && y > B[1] - grow && y < B[3] + grow) { n++; break; } }
    }
    return n;
  }
  function venusSeen(I, d) {
    var q = mrProj(mrCam(I.psi, I.pN), I, d);
    return d[1] > 0.02 && q[2] > 0 && Math.abs(q[0]) < 0.92 && Math.abs(q[1]) < 0.92;
  }
  function bodyPick(R, EL, side, F, D0, I, I2) {
    var seen = -1, up = -1, k, d = [0, 0, 0];
    for (k = 0; k < VEN_TRY && seen < 0; k++) {
      var e = R.r(EL[0], EL[1]);
      if (venusFails(I, F, e, side, D0) || (I2 && venusFails(I2, F, e, side, D0))) continue;
      venusDir(F, e, side, D0, D0, d);
      if (venusSeen(I, d)) seen = e; else if (up < 0 && d[1] > 0.02) up = e;
    }
    return [seen >= 0 ? seen : up, seen >= 0];
  }
  function venusPlan(V, I, I2) {
    if (!V || !V.light || !I) return false;
    var morning = !!(SKY.landing && SKY.landing.sky === 'firstlight'), R = RNG(subseed(J.seed, 84));
    var el0 = SKY.landing ? airSunEl(SKY.landing.sky) : null, D0 = -(el0 === null ? AIR_SUN_NIGHT : el0), F = venusFrame(V, morning, D0);
    NIGHTB.side = morning ? -1 : 1; NIGHTB.morning = morning;
    var P = bodyPick(R, VEN_EL, NIGHTB.side, F, D0, I, I2);
    NIGHTB.eps = P[0]; NIGHTB.seen = P[1]; NIGHTB.D0 = D0; NIGHTB.seed = J.seed;
    var RJ = RNG(subseed(J.seed, 1201)); JUPB.side = RNG(subseed(J.seed, 1202)).f() < 0.5 ? -1 : 1;
    JUPB.eps = bodyPick(RJ, JUP_EL, JUPB.side, F, D0, I, I2)[0]; JUPB.seed = J.seed;
    cometPlan(F, D0, I, I2);
    NIGHTB.none = NIGHTB.eps < 0;
    NIGHTB.fails = NIGHTB.none ? 1 : 0;
    return true;
  }
  function venusStep() { if (NIGHTB.seed !== J.seed) { var I0 = moonInputs(null), IS = stillInputs(I0); venusPlan(SIM.V, IS, IS !== I0 ? I0 : null); } }
  function venusResized(heightOnly) {
    if (NIGHTB.seed !== J.seed) return;
    var I = moonInputs(null); if (!I) return;
    var F = venusFrame(SIM.V, NIGHTB.morning, NIGHTB.D0);
    if (heightOnly && (NIGHTB.none || !venusFails(I, F, NIGHTB.eps, NIGHTB.side, NIGHTB.D0)) && (JUPB.eps < 0 || !venusFails(I, F, JUPB.eps, JUPB.side, NIGHTB.D0))) return;
    venusPlan(SIM.V, I);
  }
  function nightBodiesUniforms(u) {
    var V = SIM.V, D = skyDepth();
    NIGHTB.m[0] = starLim(D); NIGHTB.m[1] = V && V.L && V.L.skyFlat ? zenithY(V.L) : 0.016; NIGHTB.m[2] = VEN_TOP_Y; NIGHTB.m[3] = 1 - smooth(15, 18, D);
    NIGHTB.v[3] = 0;
    if (V && V.light && NIGHTB.seed === J.seed && !NIGHTB.none) { venusDir(venusFrame(V, NIGHTB.morning, NIGHTB.D0), NIGHTB.eps, NIGHTB.side, D, NIGHTB.D0, NIGHTB.d); NIGHTB.v[0] = NIGHTB.d[0]; NIGHTB.v[1] = NIGHTB.d[1]; NIGHTB.v[2] = NIGHTB.d[2]; NIGHTB.v[3] = 1; }
    if (u.uStarM) gl.uniform4fv(u.uStarM, NIGHTB.m);
    JUPB.v[3] = 0;
    if (V && V.light && JUPB.seed === J.seed && JUPB.eps >= 0) { venusDir(venusFrame(V, NIGHTB.morning, NIGHTB.D0), JUPB.eps, JUPB.side, D, NIGHTB.D0, JUPB.d); JUPB.v[0] = JUPB.d[0]; JUPB.v[1] = JUPB.d[1]; JUPB.v[2] = JUPB.d[2]; JUPB.v[3] = JUP_TOP_Y; }
    COMB.v[3] = 0;
    if (V && V.light && COMB.seed === J.seed && COMB.eps >= 0) { cometDir(venusFrame(V, NIGHTB.morning, NIGHTB.D0), COMB.eps, NIGHTB.side, COMB.b, D, NIGHTB.D0, COMB.d); cometTail(COMB.d, airSkySun(V, -D), COMB.t); COMB.v.set(COMB.d); COMB.v[3] = COM_TOP_Y; COMB.t[3] = COMB.s; }
    if (u.uCom) { gl.uniform4fv(u.uCom, COMB.v); gl.uniform4fv(u.uComT, COMB.t); }
    if (u.uVen) gl.uniform4fv(u.uVen, NIGHTB.v);
    if (u.uJup) gl.uniform4fv(u.uJup, JUPB.v);
  }
