  function cloudWind(V, layer, out) {
    var o = out || new Float64Array(2);
    if (!V || !V.wind) { o[0] = 0; o[1] = 0; return o; }
    var a = airBase(0, 0, layer === 'deck' ? AIR_H.deck : layer === 'sea' ? AIR_H.sea : AIR_H.clouds, V); o[0] = a.x; o[1] = a.z; return o;
  }
  var SEA_T = [840, 1320], SEAU = new Float32Array(4), SEAW = new Float64Array(2);
  function seaUniform(V, t) {
    if (!V || !V.wind) { SEAU[0] = SEAU[1] = SEAU[2] = SEAU[3] = 0; return SEAU; }
    var w = V.seaW || (V.seaW = cloudWind(V, 'sea', SEAW).slice());
    SEAU[0] = w[0] * t; SEAU[1] = w[1] * t;
    for (var i = 0; i < 2; i++) { var ph = 2 * PI * t / SEA_T[i]; SEAU[2 + i] = ph - Math.floor(ph / (2 * PI)) * 2 * PI; }
    return SEAU;
  }
  function cloudWindAt(V, h, out) { var o = out || new Float64Array(2), a = airBase(0, 0, h, V); o[0] = a.x; o[1] = a.z; return o; }
  var CLOUD_UP = 1.5, CLOUD_LEAN = 0.15, LEANA = new Float64Array(2), LEANB = new Float64Array(2);
  function cloudLean(V, hBase, hTop) {
    var a = cloudWindAt(V, hBase, LEANA), b = cloudWindAt(V, hTop, LEANB), dx = b[0] - a[0], dz = b[1] - a[1], du = Math.sqrt(dx * dx + dz * dz);
    if (du < 1e-9) return [0, 0];
    var k = Math.min(du / (2 * CLOUD_UP), CLOUD_LEAN) / du; return [dx * k, dz * k];
  }
  var LIFE_A = 0.2, LIFE_T = [720, 1800];
  function cloudLife(o, t) { var l = o.life; if (!l) return 1; return 1 + LIFE_A * (0.5 - 0.5 * Math.cos(2 * PI * t / l[0] + l[1])); }
  function cloudT() { return SIM.t - (1 - SIM.alpha) * SIM_DT; }
  function cloudPos(o, t, out) {
    var r = out || new Float64Array(3), w = o.w;
    r[0] = o.c0[0] + (w ? w[0] * t : 0); r[1] = o.c0[1] + (o.cell && o.cell.lift ? cellLift(o.cell, t) : 0); r[2] = o.c0[2] + (w ? w[1] * t : 0); return r;
  }
  function airW(V) { return V.airW || (V.airW = cloudWind(V, 'low')); }
  function airD(V, t, out) { var w = airW(V), o = out || new Float64Array(2); o[0] = w[0] * t; o[1] = w[1] * t; return o; }
  function cellOff(C, t, out) {
    var o = out || new Float64Array(3);
    if (!C.air) { o[0] = 0; o[1] = 0; o[2] = 0; return o; }
    var w = airW(C.V); o[0] = w[0] * t - C.dL[0]; o[1] = w[1] * t - C.dL[1]; o[2] = cellLift(C, t); return o;
  }
  var LIFT_DT = 2, LIFT_T = 280, LIFT_V = 0.5, LIFT_M = 8;
  function bandTopMost(land) { return Math.max(SEA_LO + RISE + HEAP_MAX, (land === undefined || land !== land ? -1e9 : land) + FORM_ALLOW) + FLY_TOP + BAND_M; }
  function liftNeed(C, N, k, w) {
    var q = k - C.liftK, n = N[q];
    if (n === undefined) {
      var L = C.lift, tau = k * LIFT_DT, ox = w[0] * tau - C.dL[0], oz = w[1] * tau - C.dL[1]; n = 0;
      for (var i = 0; i < L.length; i++) { var b = L[i], e0 = bandTopAt(b.x + ox, b.z + oz, b.land) + LIFT_M - b.low; if (e0 > n) n = e0; }
      N[q] = n;
    }
    return n;
  }
  function cellLift(C, t) {
    var L = C.lift; if (!L || !L.length) return 0;
    if (C.liftT === t) return C.liftY;
    var w = airW(C.V), k0 = Math.floor((t - LIFT_T) / LIFT_DT), k1 = Math.ceil((t + LIFT_T) / LIFT_DT), y = 0, N = C.liftN, k, d, e;
    if (!N || k0 < C.liftK) { N = C.liftN = []; C.liftK = k0; }
    else if (k0 - C.liftK > 512) { N = C.liftN = N.slice(k0 - C.liftK); C.liftK = k0; }
    if (C.liftUL !== L || C.liftUn !== L.length) {
      var u = 0; for (k = 0; k < L.length; k++) u = Math.max(u, bandTopMost(L[k].land) + LIFT_M - L[k].low);
      C.liftU = u + 1e-6; C.liftUL = L; C.liftUn = L.length;
    }
    var U = C.liftU, kc = Math.min(k1, Math.max(k0, Math.round(t / LIFT_DT)));
    for (k = kc; k <= k1; k++) { d = LIFT_V * Math.abs(t - k * LIFT_DT); if (U - d <= y) break; e = liftNeed(C, N, k, w) - d; if (e > y) y = e; }
    for (k = kc - 1; k >= k0; k--) { d = LIFT_V * Math.abs(t - k * LIFT_DT); if (U - d <= y) break; e = liftNeed(C, N, k, w) - d; if (e > y) y = e; }
    C.liftT = t; C.liftY = y; return y;
  }
