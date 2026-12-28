  var SKY_RATE = 100;
  var AIR_DIR = [0, 1];
  var AIR_HEARD_Y = 2;
  var AIR_H = { veils: 5, birds: 40, sea: 100, clouds: 800, deck: 7000 };
  var AIR_U10 = [5, 3, 7.5], AIR_Z0 = 0.003, AIR_LN10 = Math.log(10 / AIR_Z0), AIR_LAYERS = [[100, 300, 1.3, 20], [1500, 3000, 2, 40]], AIR_ALOFT = [3000, 9000, 40];
  var AIR_KEY_EL = [5, 14], AIR_KEY_AZ = 55;
  var AIR_SUN_EL = { afterglow: -3, bluehour: -7, firstlight: -3 }, AIR_SUN_NIGHT = -24;
  var AIR_CRUISE = [14, 32];
  var AIR_APART = { maps: 'physics: air/wind-profile', gusts: 'physics: air/gust-field (the birds read HOST.gust)', score: 'physics: air/score-gusts (its gusts its own until it reads the field at the camera: the sound lane)' };
  var AIR_W = { x: 0, z: 0 }, AIR_MOON = { d: [0, -1, 0], w: 0, s: 0, v: 0, leg: 0, el: -90, az: 0 };
  function airDraw(R, V) {
    var wa = R.r(0, 2 * PI), w = [Math.sin(wa), Math.cos(wa)];
    V.wind = w; V.windAz = wa * 180 / PI; V.u10 = airU10(V.seed); AIR_DIR[0] = w[0]; AIR_DIR[1] = w[1];
    return w;
  }
  var AIR_P = { s: 0, add: 0, veer: 0 };
  function airEase(a, b, y) { var k = Math.max(0, Math.min(1, (y - a) / (b - a))); return k * k * (3 - 2 * k); }
  function airProfile(y) {
    var lg = Math.log(Math.max(y, AIR_Z0) / AIR_Z0) / AIR_LN10, L0 = AIR_LAYERS[0], L1 = AIR_LAYERS[1], A = AIR_ALOFT;
    AIR_P.add = 0;
    if (y <= L0[0]) { AIR_P.s = lg; AIR_P.veer = 0; return AIR_P; }
    var k0 = airEase(L0[0], L0[1], y), k1 = airEase(L1[0], L1[1], y), lg0 = Math.log(L0[0] / AIR_Z0) / AIR_LN10;
    AIR_P.s = lg0 + (L0[2] - lg0) * k0 + (L1[2] - L0[2]) * k1; AIR_P.veer = L0[3] * k0 + (L1[3] - L0[3]) * k1;
    if (y > A[0]) { var ka = Math.min((y - A[0]) / (A[1] - A[0]), 1); AIR_P.s *= 1 - ka; AIR_P.add = A[2] * ka; }
    return AIR_P;
  }
  function airU10(seed) {
    var u = RNG(subseed(seed, 61)).f(), s2 = 2 * Math.pow(AIR_U10[0] / Math.sqrt(PI / 2), 2), F = function (r) { return 1 - Math.exp(-r * r / s2); };
    var a = F(AIR_U10[1]), b = F(AIR_U10[2]);
    return Math.sqrt(-s2 * Math.log(1 - (a + (b - a) * u)));
  }
  function u10Of(V) { V = V || SIM.V; return V && V.u10 ? V.u10 : 0; }
  function airSpeed(y, V) { var p = airProfile(y), u = u10Of(V); return u ? u * p.s + p.add : 0; }
  var AIR_BYSKY = { afterglow: [1, 1, 1], bluehour: [0.7, 1.2, 0.65], firstlight: [0.35, 1.3, 0.5], moonlit: [0.5, 1.4, 0.6], milkyway: [0.4, 1.5, 0.5], aurora: [0.45, 1.4, 0.55] };
  var AIR_NC = 3, AIR_ONE = [1, 1, 1], AIR_SL = [20, 100, 300, 1500], AIR_WX = [1, 1, 1], AIR_IA = [0, 0, 0], AIR_IB = [0, 0, 0], AIR_TC = [0, 0, 0], AIR_ABC = [1, 0, 0];
  function airDay(x, z, y, V) { var a = airBase(x, z, y, V); return { x: a.x, z: a.z }; }
  function airTable() { var o = ({}), k; for (k in AIR_BYSKY) o[k] = AIR_BYSKY[k].slice(); return o; }
  function airSh(e) { return (e && AIR_BYSKY[e.id]) || AIR_ONE; }
  function airIdx(seq, tS) { var i = seq.length - 1; while (i > 0 && seq[i].at > tS) i--; return i; }
  function airPre(seq, i) {
    var j = i; while (j > 0 && !seq[j].aI) j--;
    if (!seq[j].aI) seq[j].aI = [0, 0, 0];
    for (; j < i; j++) { var e = seq[j], A = airSh(e), B = airSh(seq[j + 1]), o = [0, 0, 0]; for (var c = 0; c < AIR_NC; c++) o[c] = e.aI[c] + e.hold * A[c] + e.move * (A[c] + B[c]) / 2; seq[j + 1].aI = o; }
    return seq[i].aI;
  }
  function airInt(tS, out) {
    var seq = SKY.seq, c; if (!seq.length) { for (c = 0; c < AIR_NC; c++) out[c] = tS * AIR_ONE[c]; return out; }
    if (tS <= seq[0].at) { var A0 = airSh(seq[0]); for (c = 0; c < AIR_NC; c++) out[c] = (tS - seq[0].at) * A0[c]; return out; }
    var i = airIdx(seq, tS), e = seq[i], A = airSh(e), P = airPre(seq, i), d = tS - e.at, nx = seq[i + 1];
    if (!nx || d <= e.hold) { for (c = 0; c < AIR_NC; c++) out[c] = P[c] + d * A[c]; return out; }
    var B = airSh(nx), x = Math.min(1, (d - e.hold) / e.move), q = x * x * x - x * x * x * x / 2;
    for (c = 0; c < AIR_NC; c++) out[c] = P[c] + e.hold * A[c] + e.move * (A[c] * x + (B[c] - A[c]) * q);
    return out;
  }
  function weather(t) {
    var seq = SKY.seq, c; t = t === undefined ? SIM.t : t;
    if (!seq.length) { for (c = 0; c < AIR_NC; c++) AIR_WX[c] = AIR_ONE[c]; return AIR_WX; }
    var tS = t + SKY.dt, i = airIdx(seq, tS), e = seq[i], A = airSh(e), B = seq[i + 1] ? airSh(seq[i + 1]) : A, k = Math.max(0, Math.min(1, (tS - e.at - e.hold) / e.move)), q = k * k * (3 - 2 * k);
    for (c = 0; c < AIR_NC; c++) AIR_WX[c] = A[c] + (B[c] - A[c]) * q;
    return AIR_WX;
  }
  var AIR_MIST = { afterglow: 0, bluehour: 1, firstlight: 10, moonlit: 3.5, milkyway: 3.5, aurora: 3.5 };
  var AIR_MIST_RATE = 0.18, AIR_WXK = { ridge: 1.28, oro: [7.2, 8.2], oroU: 7.7, N: 0.01, vis: [10, 4], dust: [5.8, 7] };
  var AIR_WXO = { mist: 0, moist: 0, oro: 0, ridge: 0, oroU: AIR_WXK.oroU, N: AIR_WXK.N, vis: AIR_WXK.vis[0], dust: 0 };
  var AIR_MOIST = [4.02, 4.1];
  function airMoist(V) { return 1 - airEase(AIR_MOIST[0], AIR_MOIST[1], u10Of(V)); }
  function airMistOf(id, q) { var d = AIR_MIST[id]; return d === undefined ? 0 : q * d; }
  function airMistAt(t, q) {
    var seq = SKY.seq; if (!seq.length) return 0;
    var tS = t + (SKY.dt || 0), i = airIdx(seq, tS), j, e, a, b, t0, r;
    for (j = i; j >= Math.max(0, i - 1); j--) {
      e = seq[j]; if (!seq[j + 1]) continue;
      t0 = e.at + e.hold; if (tS < t0) continue;
      a = airMistOf(e.id, q); b = airMistOf(seq[j + 1].id, q); r = AIR_MIST_RATE * (tS - t0);
      if (r < Math.abs(b - a)) return a + (b > a ? r : -r);
      if (j === i) return b;
    }
    return airMistOf(seq[i].id, q);
  }
  function airWx(t, V) {
    t = t === undefined ? SIM.t : t;
    var u = u10Of(V), K = AIR_WXK, o = AIR_WXO;
    o.moist = airMoist(V); o.mist = airMistAt(t, o.moist);
    o.ridge = K.ridge * u; o.oro = airEase(K.oro[0], K.oro[1], o.ridge);
    o.dust = airEase(K.dust[0], K.dust[1], u); o.vis = K.vis[0] + (K.vis[1] - K.vis[0]) * o.dust;
    return o;
  }
  function airClock(t) { var dt = SKY.dt || 0; airInt(t + dt, AIR_IA); airInt(dt, AIR_IB); for (var c = 0; c < AIR_NC; c++) AIR_TC[c] = AIR_IA[c] - AIR_IB[c]; return AIR_TC; }
  function airABC(y) {
    var e1 = y <= AIR_SL[0] ? 0 : airEase(0, 1, Math.log(y / AIR_SL[0]) / Math.log(AIR_SL[1] / AIR_SL[0])), e2 = airEase(AIR_SL[2], AIR_SL[3], y);
    AIR_ABC[0] = 1 - e1; AIR_ABC[1] = e1 * (1 - e2); AIR_ABC[2] = e1 * e2; return AIR_ABC;
  }
  function airShare(y, t) { var w = weather(t), m = airABC(y); return m[0] * w[0] + m[1] * w[1] + m[2]; }
  function airCarried(y, t) { var T = airClock(t), m = airABC(y); return m[0] * T[0] + m[1] * T[1] + m[2] * t; }
  var UAIR = new Float32Array([0, 1, 1, 0]);
  function airFrameU(u) { var w = weather(u); UAIR[1] = w[0]; UAIR[2] = w[2]; UAIR[0] = airClock(u)[0]; }
  function airBase(x, z, y, V) {
    var w = (V || SIM.V || {}).wind, p = airProfile(y), u = u10Of(V), s = u ? u * p.s + p.add : 0, v = p.veer * PI / 180, c = Math.cos(v), n = Math.sin(v);
    AIR_W.x = w ? (w[0] * c + w[1] * n) * s : 0; AIR_W.z = w ? (w[1] * c - w[0] * n) * s : 0;
    return AIR_W;
  }
  function windAt(x, z, y, t, V) {
    var a = airBase(x, z, y, V), k = airShare(y, t === undefined ? SIM.t : t); a.x *= k; a.z *= k; return a;
  }
  function airVec3(V, y, lift, k) { var a = airBase(0, 0, y, V); k = k === undefined ? 1 : k; return [a.x * k, lift, a.z * k]; }
  function airUpwind(V) { return Math.atan2(-V.wind[0], -V.wind[1]) * 180 / PI; }
  function airKeySet(L) { L.sunDir = dirAzEl(L.sunAz, L.sunEl); return L.sunDir; }
  function keyAt(V) { return V.light.sunDir; }
  function airSunEl(id) { var e = AIR_SUN_EL[id]; return e === undefined ? null : e; }
  function airSkySun(V, el) { return el === null ? Array.prototype.slice.call(keyAt(V)) : dirAzEl(V.light.sunAz, el); }
  function airMoon(t) { return moonShown(t, AIR_MOON); }
  var AIR_LAT = 64, AIR_OBL = 23.4393, AIR_SIDEREAL = 86164.1, AIR_GAL = { pole: [192.8595, 27.1283], centre: [266.4051, -28.9362] };
  var AIR_FRAME = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  var AIR_SKYF = { M: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]), pole: [0, 1, 0], ecl: [0, 1, 0], galPole: [0, 1, 0], galCentre: [1, 0, 0], sun: [0, 1, 0], lat: AIR_LAT, lst: 0, sunDec: 0 };
  var AIR_SV = { V: null, n: -1, azN: 0, lam: 0, ra: 0, dec: 0, lst0: 0, N: [0, 0, 1], E: [-1, 0, 0], P: [0, 1, 0], Q: [0, 1, 0], eq: null };
  function airEq(ra, dec, o) { var a = ra * DEG, d = dec * DEG; o = o || [0, 0, 0]; o[0] = Math.cos(d) * Math.cos(a); o[1] = Math.cos(d) * Math.sin(a); o[2] = Math.sin(d); return o; }
  function airSunH(h, morning, dec) {
    var f = AIR_LAT * DEG, d = dec * DEG, c = (Math.sin(h * DEG) - Math.sin(f) * Math.sin(d)) / (Math.cos(f) * Math.cos(d)), H = Math.acos(Math.max(-1, Math.min(1, c)));
    return morning ? 2 * PI - H : H;
  }
  function airSvSet(V) {
    var S = AIR_SV, seq = SKY.seq, c;
    if (S.V !== V) {
      var u = RNG(subseed(V.seed, 63)).f(), lam = PI + PI * u, e = AIR_OBL * DEG, ra = Math.atan2(Math.cos(e) * Math.sin(lam), Math.cos(lam)), dec = Math.asin(Math.sin(e) * Math.sin(lam)) / DEG;
      var f = AIR_LAT * DEG, d = dec * DEG, h = airSunEl('afterglow') * DEG;
      var cA = (Math.sin(d) - Math.sin(f) * Math.sin(h)) / (Math.cos(f) * Math.cos(h)), A = 2 * PI - Math.acos(Math.max(-1, Math.min(1, cA)));
      S.V = V; S.n = -1; S.lam = lam; S.ra = ((ra % (2 * PI)) + 2 * PI) % (2 * PI); S.dec = dec; S.azN = V.light.sunAz + A / DEG;
      var N = dirAzEl(S.azN, 0); for (c = 0; c < 3; c++) S.N[c] = N[c];
      S.E[0] = -N[2]; S.E[1] = 0; S.E[2] = N[0];
      for (c = 0; c < 3; c++) { S.P[c] = Math.cos(f) * N[c] + (c === 1 ? Math.sin(f) : 0); S.Q[c] = -Math.sin(f) * N[c] + (c === 1 ? Math.cos(f) : 0); }
      S.eq = { ecl: [0, -Math.sin(e), Math.cos(e)], gp: airEq(AIR_GAL.pole[0], AIR_GAL.pole[1]), gc: airEq(AIR_GAL.centre[0], AIR_GAL.centre[1]), sun: airEq(S.ra / DEG, S.dec) };
    }
    if (S.n < 0 && seq.length) {
      var o = seq[0].id, el = airSunEl(o); S.lst0 = airSunH(el === null ? AIR_SUN_NIGHT : el, o === 'firstlight', S.dec) + S.ra; S.n = 0;
      if (o === 'milkyway') S.lst0 = airGalLst(S, V);
    } else if (S.n < 0) S.lst0 = airSunH(airSunEl('afterglow'), false, S.dec) + S.ra;
    return S;
  }
  var AIR_GALV = [[Math.tan(36 * DEG), Math.tan(36 * DEG) / 1.6, 0, 1 / 1.6, 9], [Math.tan(21 * DEG), Math.min(Math.tan(21 * DEG) * 852 / 393, Math.tan(40 * DEG)), 1, 852 / 393, 0]];
  function airGalBand(gp, yaw, fr, W, gc) {
    var tX = W[0], tY = W[1], p = Math.atan((2 * (fr[0] + (fr[1] - fr[0]) * W[2]) - 1) * tY) + W[4] * DEG, cp = Math.cos(p), sp = Math.sin(p), i, k;
    var f = [Math.sin(yaw) * cp, sp, Math.cos(yaw) * cp], r = [Math.cos(yaw), 0, -Math.sin(yaw)], u = [-Math.sin(yaw) * sp, cp, -Math.cos(yaw) * sp];
    var dt = function (x, y) { return x[0] * y[0] + x[1] * y[1] + x[2] * y[2]; }, ug = dt(u, gp), o = { tilt: 90, n: 0, br: 0, l: 0 };
    if (Math.abs(ug) < 1e-6) return o;
    var a = -dt(f, gp) / (tY * ug), m = -tX * dt(r, gp) / (tY * ug), hz = -sp / (tY * cp), lo = hz + 0.35 * (1 - hz), q = [gp[1] * gc[2] - gp[2] * gc[1], gp[2] * gc[0] - gp[0] * gc[2], gp[0] * gc[1] - gp[1] * gc[0]];
    o.tilt = Math.atan(Math.abs(m) * W[3]) / DEG;
    for (i = -9; i <= 9; i++) {
      var x = i / 10, y = a + m * x, d = [0, 0, 0];
      if (y < lo || y > 0.7) continue;
      for (k = 0; k < 3; k++) d[k] = f[k] + x * tX * r[k] + y * tY * u[k];
      var l = Math.atan2(dt(d, q), dt(d, gc)) / DEG, w = 0.25 + 0.28 * (1 + Math.cos(l * DEG)) + 0.8 * Math.exp(-Math.pow((l - 75) / 20, 2));
      o.n += 1 / 19; if (y < 0.6 && w > o.br) { o.br = w; o.l = l; }
    }
    return o;
  }
  function airGalScore(gp, gc, yaw, fr) {
    var s = 0;
    for (var w = 0; w < AIR_GALV.length; w++) { var b = airGalBand(gp, yaw, fr, AIR_GALV[w], gc); s += b.tilt - 400 * b.br + (b.n < 0.4 ? 2000 * (0.4 - b.n) : 0); }
    return s;
  }
  function airGalLst(S, V) {
    var yaw = airHeading0(), fr = (V.def && V.def.frame) || [0.4, 0.6], best = Infinity, bl = S.lst0, k, c, gp = [0, 0, 0], gc = [0, 0, 0];
    for (k = 0; k < 720; k++) {
      var lst = S.lst0 + k * PI / 360, cl = Math.cos(lst), sl = Math.sin(lst);
      for (c = 0; c < 3; c++) { var m0 = cl * S.Q[c] - sl * S.E[c], m1 = sl * S.Q[c] + cl * S.E[c]; gp[c] = m0 * S.eq.gp[0] + m1 * S.eq.gp[1] + S.P[c] * S.eq.gp[2]; gc[c] = m0 * S.eq.gc[0] + m1 * S.eq.gc[1] + S.P[c] * S.eq.gc[2]; }
      var sc = airGalScore(gp, gc, yaw, fr);
      if (sc < best - 1e-9) { best = sc; bl = lst; }
    }
    return bl;
  }
  function airSphereW(v, o) { var M = AIR_SKYF.M; for (var j = 0; j < 3; j++) o[j] = M[j] * v[0] + M[3 + j] * v[1] + M[6 + j] * v[2]; return o; }
  function skySphere(tS, V) {
    V = V || SIM.V; var F = AIR_SKYF; if (!V || !V.light) return F;
    tS = tS === undefined ? SIM.t + (SKY.dt || 0) : tS;
    var S = airSvSet(V), E = S.E, Q = S.Q, P = S.P, c;
    var lst = S.lst0 + SKY_RATE * 2 * PI / AIR_SIDEREAL * tS, cl = Math.cos(lst), sl = Math.sin(lst);
    for (c = 0; c < 3; c++) { F.M[c] = cl * Q[c] - sl * E[c]; F.M[3 + c] = sl * Q[c] + cl * E[c]; F.M[6 + c] = P[c]; }
    airSphereW(S.eq.ecl, F.ecl); airSphereW(S.eq.gp, F.galPole); airSphereW(S.eq.gc, F.galCentre); airSphereW(S.eq.sun, F.sun);
    for (c = 0; c < 3; c++) F.pole[c] = P[c];
    F.lst = lst; F.sunDec = S.dec;
    return F;
  }
  function skyFrame(tS, V) {
    var M = skySphere(tS, V).M, r, c;
    for (r = 0; r < 3; r++) for (c = 0; c < 3; c++) AIR_FRAME[r * 3 + c] = M[c * 3 + r];
    return AIR_FRAME;
  }
  var AIR_MOOND = { d: [0, -1, 0], w: 0, az: 0, el: -90, up: false }, AIR_MOONS = { d: [0, -1, 0], w: 0, s: 0, v: 0, leg: 0, el: -90, az: 0 };
  function airMoonDir() {
    var V = SIM.V, o = AIR_MOOND;
    if (!V) { o.d[0] = 0; o.d[1] = -1; o.d[2] = 0; o.w = 0; o.az = 0; o.el = -90; o.up = false; return o; }
    var m = moonShown(SIM.t - (1 - SIM.alpha) * SIM_DT + SKY.dt, AIR_MOONS);
    o.d[0] = m.d[0]; o.d[1] = m.d[1]; o.d[2] = m.d[2]; o.w = m.w; o.az = m.az; o.el = m.el; o.up = m.w > 0; return o;
  }
  function airHeading0() { var T = [90, 329, 300, 120, 235, 230, null, 70, 245, 50, 305, 210, 60, null, 250, 125], k; for (k = 0; k < T.length; k++) if (((11 + k * 0x9e3779b9) >>> 0) === J.seed && T[k] !== null) return T[k] * DEG; return RNG(subseed(J.seed, 77)).r(0, 2 * PI); }
  var AIR_UT0 = 40;
  var AIR_GUST = [0.26, 22, 1.92946, 1500], AIR_GOCT = [[1, 1, 0x27d4eb2d], [2.03, 0.5, 0x165667b1], [4.11, 0.25, 0x61c88647]];
  function aih(x) { x >>>= 0; x ^= x >>> 16; x = Math.imul(x, 0x7feb352d); x ^= x >>> 15; x = Math.imul(x, 0x846ca68b); x ^= x >>> 16; return x >>> 0; }
  function aLat(i, j, s) { var h = aih((Math.imul(i >>> 0, 0x8da6b343) ^ aih(((j >>> 0) + 0x68e31da4) >>> 0)) >>> 0); return ((aih((h ^ s) >>> 0) >>> 8) / 16777216) * 2 - 1; }
  function aQ(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
  function aVn(x, y, s) { var i = Math.floor(x), j = Math.floor(y), u = aQ(x - i), v = aQ(y - j), a = aLat(i, j, s), b = aLat(i + 1, j, s), c = aLat(i, j + 1, s), d = aLat(i + 1, j + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
  function gustN(xi, eta) { var v = 0, k, o; for (k = 0; k < 3; k++) { o = AIR_GOCT[k]; v += o[1] * aVn(xi * o[0], eta * o[0], o[2]); } return v * AIR_GUST[2]; }
  var AIR_GW = { x: 0, z: 0, W: 0 };
  function airFrame(V) { var w = (V || SIM.V || {}).wind, U = u10Of(V); AIR_GW.W = w ? U : 0; AIR_GW.x = w ? w[0] : 0; AIR_GW.z = w ? w[1] : 0; return AIR_GW; }
  function gustAt(x, z, y, t, V) {
    var f = airFrame(V), U = f.W; if (!(U > 0)) return 0; t = t === undefined ? SIM.t : t;
    var L = AIR_GUST[1] * U, sl = ((V || SIM.V || {}).salt || 0) >>> 0, ox = (aih(sl) >>> 8) / 16777216 * 4096, oz = (aih((sl + 1) >>> 0) >>> 8) / 16777216 * 4096;
    var T = airClock(t), xi = (x * f.x + z * f.z - U * T[0]) / L + ox, eta = (z * f.x - x * f.z) / L + oz;
    return AIR_GUST[0] * weather(t)[2] * U * Math.exp(-1.5 * Math.max(y, 0) / AIR_GUST[3]) * airShare(y, t) * gustN(xi, eta);
  }
  function gustSigma(y, V, t) { t = t === undefined ? SIM.t : t; var U = airFrame(V).W; return U > 0 ? AIR_GUST[0] * weather(t)[2] * U * Math.exp(-1.5 * Math.max(y, 0) / AIR_GUST[3]) * airShare(y, t) : 0; }
  function gustPhase(x, z, y, t, V) { var f = airFrame(V); t = t === undefined ? SIM.t : t; return f.W > 0 ? airClock(t)[0] - (x * f.x + z * f.z) / f.W : NaN; }
  function airHeard(x, z, y, t, V) {
    var w = windAt(x, z, y, t, V), wx = w.x, wz = w.z;
    return { x: wx, z: wz, gust: gustAt(x, z, y, t, V), sigma: gustSigma(y, V, t), phase: gustPhase(x, z, y, t, V), carry: u10Of(V) * weather(t === undefined ? SIM.t : t)[0], y: y };
  }
  function airGustGlsl() {
    var o = AIR_GOCT, s = '#define AIR_GUST_I ' + airF(AIR_GUST[0]) + '\n#define AIR_GUST_T ' + airF(AIR_GUST[1]) + '\n#define AIR_GUST_H ' + airF(AIR_GUST[3]) + '\n#define AIR_VEILS_Y ' + airF(AIR_H.veils) + '\n';
    s += 'float airGustW(float U, float y) { return U * exp(-1.5 * max(y, 0.0) / AIR_GUST_H); }\n';
    s += 'float airLat(int i, int j, uint s) { return hf(ih(ih2(ivec2(i, j)) ^ s)) * 2.0 - 1.0; }\n';
    s += 'float airVn(vec2 p, uint s) { vec2 c = floor(p), f = p - c, u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); ivec2 i = ivec2(c); float a = airLat(i.x, i.y, s), b = airLat(i.x + 1, i.y, s), cc = airLat(i.x, i.y + 1, s), d = airLat(i.x + 1, i.y + 1, s); return a + (b - a) * u.x + (cc - a) * u.y + (a - b - cc + d) * u.x * u.y; }\n';
    s += 'float airGustN(vec2 q) { return (' + o.map(function (k) { return airF(k[1]) + ' * airVn(q * ' + airF(k[0]) + ', ' + k[2] + 'u)'; }).join(' + ') + ') * ' + airF(AIR_GUST[2]) + '; }\n';
    s += 'float airGust(vec2 xz, vec2 w, float U, float W, float t) { if (U <= 0.0) return 0.0; float L = AIR_GUST_T * U; return AIR_GUST_I * W * airGustN(vec2(dot(xz, w) - U * t, xz.y * w.x - xz.x * w.y) / L + vec2(hf(ih(uSalt)), hf(ih(uSalt + 1u))) * 4096.0); }\n';
    return s;
  }
  function airF(v) { var s = String(v); return /[.e]/.test(s) ? s : s + '.0'; }
  var AIR_LD = new Float32Array(3), AIR_LDM = { t: NaN, L: null, V: null }, AIR_LDT = [0, 0, 0], AIR_MOONR = { d: [0, -1, 0], w: 0, s: 0, v: 0, leg: 0, el: -90, az: 0 };
  function airMoonShare(tS) {
    var seq = SKY.seq; if (!seq.length) return 0;
    var i = seq.length - 1; while (i > 0 && seq[i].at > tS) i--;
    var e = seq[i], a = e.id === 'moonlit' ? 1 : 0, b = seq[i + 1] ? (seq[i + 1].id === 'moonlit' ? 1 : 0) : a, k = Math.max(0, Math.min(1, (tS - e.at - e.hold) / e.move));
    return a + (b - a) * k * k * (3 - 2 * k);
  }
  function airMoonRef(tS) {
    var seq = SKY.seq; if (!seq.length) return NaN;
    var i = seq.length - 1; while (i > 0 && seq[i].at > tS) i--;
    var e = seq[i], nx = seq[i + 1];
    if (e.id === 'moonlit') return e.at + e.hold;
    return nx && nx.id === 'moonlit' ? nx.at : NaN;
  }
  function airTurnLow(a, b, r, f, o) {
    var za = Math.atan2(a[0], a[2]), zb = Math.atan2(b[0], b[2]), ea = Math.asin(Math.max(-1, Math.min(1, a[1]))), eb = Math.asin(Math.max(-1, Math.min(1, b[1])));
    var w = function (x) { return x - Math.round(x / (2 * PI)) * 2 * PI; }, dr = w(r - za), dz = dr + w(zb - za - dr);
    var z = za + dz * f, el = ea + (eb - ea) * f, c = Math.cos(el);
    o[0] = Math.sin(z) * c; o[1] = Math.sin(el); o[2] = Math.cos(z) * c; return o;
  }
  function airLightDir(L) {
    var V = SIM.V, k = L.sunDir, c, tD = SIM.t - (1 - SIM.alpha) * SIM_DT + SKY.dt;
    if (AIR_LDM.t === tD && AIR_LDM.L === L && AIR_LDM.V === V) return AIR_LD;
    AIR_LDM.t = tD; AIR_LDM.L = L; AIR_LDM.V = V;
    for (c = 0; c < 3; c++) AIR_LD[c] = k[c];
    if (!V) return AIR_LD;
    var f = airMoonShare(tD); if (!(f > 0)) return AIR_LD;
    var m = airMoonDir(), d = m.d, h = Math.sqrt(d[0] * d[0] + d[2] * d[2]), e = Math.max(Math.asin(Math.max(-1, Math.min(1, d[1]))), AIR_KEY_EL[0] * DEG);
    if (h < 1e-9) return AIR_LD;
    AIR_LDT[0] = d[0] / h * Math.cos(e); AIR_LDT[1] = Math.sin(e); AIR_LDT[2] = d[2] / h * Math.cos(e);
    var tR = airMoonRef(tD), rz = Math.atan2(AIR_LDT[0], AIR_LDT[2]);
    if (f < 1 && tR === tR) { var q = moonShown(tR, AIR_MOONR).d; if (q[0] * q[0] + q[2] * q[2] > 1e-18) rz = Math.atan2(q[0], q[2]); }
    return airTurnLow(k, AIR_LDT, rz, f, AIR_LD);
  }
  var AIRAPI = { draw: airDraw, windAt: windAt, heard: airHeard, wx: airWx, MIST: function () { var o = ({}), k; for (k in AIR_MIST) o[k] = AIR_MIST[k]; return o; }, share: airShare, carried: airCarried, clock: airClock, BYSKY: airTable, day: airDay, gustAt: gustAt, gustPhase: gustPhase, gustSigma: gustSigma, u10: u10Of, vec3: airVec3, upwind: airUpwind, H: AIR_H, KEY_EL: AIR_KEY_EL, KEY_AZ: AIR_KEY_AZ, keyAt: keyAt, skySun: airSkySun, moonAt: airMoon, moonDir: airMoonDir, skyFrame: skyFrame, skySphere: skySphere, weather: weather, SKY_RATE: SKY_RATE, APART: AIR_APART };
