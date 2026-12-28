(function (root) {
  'use strict';
  var TAU = Math.PI * 2;
  var CH = ['arm_elev', 'arm_sweep', 'pitch_arm', 'ext', 'hand_bend', 'hand_fold_sweep', 'hand_lag', 'pitch_hand', 'tip_load', 'fan_change', 'heave', 'surge', 'elbow', 'wrist', 'fold_coord', 'fold_coord_wrist'];
  var IX = {}; for (var i = 0; i < CH.length; i++) IX[CH[i]] = i;
  var CURL = 8, TWT = 3;
  var RIGN = ['arm_dih', 'arm_swp', 'arm_twi', 'ext', 'hand_dih', 'hand_swp', 'hand_twi', 'tip_dih', 'tip_swp', 'tip_twi', 'tip_spread'];
  function WINGMODEL(MODEL, P) {
    var KM = MODEL.kinds, K = {}, kind;
    for (kind in KM) {
      var m = KM[kind], c = m.channels, ks = { D: m.D, real: m.real, a0: new Float64Array(CH.length), A: [], B: [], N: new Int32Array(CH.length), mean: null, mp: null };
      for (i = 0; i < CH.length; i++) {
        var s = c[CH[i]];
        if (!s) { ks.a0[i] = CH[i] === 'ext' ? 1 : 0; ks.A.push(new Float64Array(0)); ks.B.push(new Float64Array(0)); continue; }
        ks.a0[i] = s.a0; ks.A.push(Float64Array.from(s.a)); ks.B.push(Float64Array.from(s.b)); ks.N[i] = s.a.length;
      }
      ks.small = !!c.fold_coord; ks.foldS = m.meta && m.meta.fold_sweep_deg || 0; ks.foldX = m.meta && m.meta.fold_ext || 0;
      if (m.rig) {
        ks.rig = { a0: new Float64Array(RIGN.length), A: [], B: [] };
        for (i = 0; i < RIGN.length; i++) { var r = m.rig.channels[RIGN[i]]; ks.rig.a0[i] = r.a0; ks.rig.A.push(Float64Array.from(r.a)); ks.rig.B.push(Float64Array.from(r.b)); }
      }
      K[kind] = ks;
    }
    function fr(x) { return x - Math.floor(x); }
    function warp(ph, D, Ds) {
      ph = fr(ph); if (!D || Math.abs(D - Ds) < 1e-6) return ph;
      var s = Math.sin(Math.PI * D), w = Math.sin(Math.PI * ph);
      return fr(ph + (Ds - D) * w * w / (s * s));
    }
    function ev(ks, i, c1, s1, k) {
      var A = ks.A[i], B = ks.B[i], n = A.length, y = 0, c = c1, s = s1, t;
      for (var j = 0; j < n; j++) { y += A[j] * c + B[j] * s; t = c * c1 - s * s1; s = s * c1 + c * s1; c = t; }
      return ks.a0[i] + k * y;
    }
    var NA = CH.length;
    function anatomy(kind, ph, o, out) {
      var ks = K[kind], k = o && o.k !== undefined ? o.k : 1, p = warp(ph, o && o.D, ks.D), c1 = Math.cos(TAU * p), s1 = Math.sin(TAU * p);
      for (var i = 0; i < NA; i++) out[i] = ev(ks, i, c1, s1, k);
      return out;
    }
    var AN = new Float64Array(NA);
    function flap(kind, ph, o, pose, body) {
      var F = P.kinds[kind], G = F.glide, TG = F.tipg, ks = K[kind], curl = o && o.curl !== undefined ? o.curl : CURL, twt = o && o.twt !== undefined ? o.twt : TWT;
      var k = o && o.k !== undefined ? o.k : 1;
      if (ks.rig && !(o && o.plain)) {
        var p = warp(ph, o && o.D, ks.D), R = ks.rig, c1 = Math.cos(TAU * p), s1 = Math.sin(TAU * p);
        for (var j = 0; j < 11; j++) {
          var A = R.A[j], B = R.B[j], y = 0, c = c1, s = s1, t;
          for (var q = 0; q < A.length; q++) { y += A[q] * c + B[q] * s; t = c * c1 - s * s1; s = s * c1 + c * s1; c = t; }
          pose[j] = pose[P.NP + j] = R.a0[j] + k * y;
        }
        pose[3] = Math.min(1, pose[3]); pose[P.NP + 3] = pose[3];
        if (body) { body[0] = ev(ks, IX.surge, c1, s1, k); body[1] = 0; body[2] = ev(ks, IX.heave, c1, s1, k); }
        return pose;
      }
      anatomy(kind, ph, o, AN);
      var ext = ks.small ? 1 - ks.foldX * AN[IX.fold_coord_wrist] : AN[IX.ext]; if (k !== 1) ext = 1 - k * (1 - ext);
      var hfold = ks.small ? -ks.foldS * AN[IX.fold_coord] : AN[IX.hand_fold_sweep];
      for (var sd = 0; sd < 2; sd++) {
        var b = sd * P.NP;
        pose[b] = AN[IX.arm_elev];
        pose[b + 1] = G[1] + AN[IX.arm_sweep];
        pose[b + 2] = G[2] + AN[IX.pitch_arm];
        pose[b + 3] = Math.max(0.3, Math.min(1, ext));
        pose[b + 4] = AN[IX.hand_bend];
        pose[b + 5] = G[5] + hfold + AN[IX.hand_lag];
        pose[b + 6] = G[6] + AN[IX.pitch_hand] - AN[IX.pitch_arm];
        pose[b + 7] = TG[0] + curl * AN[IX.tip_load];
        pose[b + 8] = TG[1];
        pose[b + 9] = TG[2] - twt * AN[IX.tip_load];
        pose[b + 10] = TG[3] + AN[IX.fan_change];
      }
      if (body) { body[0] = AN[IX.surge]; body[1] = 0; body[2] = AN[IX.heave]; }
      return pose;
    }
    function mean(kind, out, step) {
      var ks = K[kind];
      if (!ks.mean) {
        var S = ks.mp || (ks.mp = { m: new Float64Array(2 * P.NP), t: new Float64Array(2 * P.NP), i: 0 }), m = S.m, t = S.t, n = 360, i, j, e = step ? Math.min(n, S.i + step) : n;
        for (i = S.i; i < e; i++) { flap(kind, i / n, null, t, null); for (j = 0; j < m.length; j++) m[j] += t[j] / n; }
        S.i = e; if (e < n) return null;
        ks.mean = m; ks.mp = null;
      }
      for (var q = 0; q < ks.mean.length; q++) out[q] = ks.mean[q];
      return out;
    }
    function rate(kind, spanM) { var r = K[kind].real; return spanM ? r.f * Math.sqrt(r.b / spanM) : r.f; }
    return { RIGN: RIGN, anatomy: anatomy, flap: flap, mean: mean, rate: rate, warp: warp, kinds: K, IX: IX, NA: NA, CH: CH, consts: { CURL: CURL, TWT: TWT } };
  }
  root.WINGMODEL = WINGMODEL;
  if (typeof module !== 'undefined' && module.exports) module.exports = WINGMODEL;
})(typeof self !== 'undefined' ? self : this);
