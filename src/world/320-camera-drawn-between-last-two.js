  var CAM = { pos: [0, 0, 0], f: [0, 0, 1], r: [1, 0, 0], u: [0, 1, 0], roll: 0, pitch: 0, inCloud: 0, arrive: 0, cover: 0, pmode: 0, hold: -1, open: -1, expo: 1 };
  var CAMV = new Float32Array(12);
  function camPose(V, u, a, out) {
    var A = CSP, Bs = CS;
    var x = lerp(A.x, Bs.x, a), y = lerp(A.y, Bs.y, a), z = lerp(A.z, Bs.z, a);
    var yaw = A.yawV + angDiff(Bs.yawV, A.yawV) * a, uth = lerp(A.thU, Bs.thU, a);
    y += (SV.u > 0 ? lerp(CAMLIFT, SV.cl, SV.u) : CAMLIFT) * Math.min(V.clear[1], 12);
    var look = V.def.look || 90, fx = Math.sin(yaw), fz = Math.cos(yaw);
    var ga = groundAt(V, x + fx * look, z + fz * look, false), gh = groundAt(V, x, z, false);
    var pfNow = Math.atan2(ga - gh, look) * pfK(V), pfA = A.pf === A.pf ? A.pf : pfNow, pfB = Bs.pf === Bs.pf ? Bs.pf : pfNow;
    if (A.pf === A.pf && Bs.pf === Bs.pf) pfNow = lerp(pfA, pfB, a);
    else pfNow += lerp(pfA, pfB, a) - lerp(A.pf === A.pf ? A.pfT : pfNow, Bs.pf === Bs.pf ? Bs.pfT : pfNow, a);
    var fr = basePitch(V) + pfNow, pitch = fr + uth;
    pitch = clamp(pitch, -60 * DEG, 50 * DEG);
    var cp = Math.cos(pitch), f0 = fx * cp, f1 = Math.sin(pitch), f2 = fz * cp;
    var r0 = -f2, r2 = f0, rl = Math.sqrt(r0 * r0 + r2 * r2) || 1; r0 /= rl; r2 /= rl;
    var u0 = -r2 * f1, u1 = r2 * f0 - r0 * f2, u2 = r0 * f1;
    out.pos[0] = x; out.pos[1] = y; out.pos[2] = z;
    out.f[0] = f0; out.f[1] = f1; out.f[2] = f2;
    out.r[0] = r0; out.r[1] = 0; out.r[2] = r2;
    out.u[0] = u0; out.u[1] = u1; out.u[2] = u2;
    out.pitch = pitch; out.inCloud = 0; out.arrive = 0; out.yaw = yaw;
    out.cover = 0; out.pmode = 0; out.hold = -1; out.open = -1; out.expo = 1;
    return out;
  }
  var TALLK = 0;
  var CAMUP = 9;
  var WIDEK = 1, WIDEKT = 1;
  function basePitch(V) {
    var fr = V.def.frame || [0.4, 0.6];
    if (SV.u > 0) return Math.atan((2 * lerp(fr[0], fr[1], lerp(TALLK, SV.tk, SV.u)) - 1) * lerp(FRT.tanY, SV.tanY, SV.u)) + CAMUP * DEG * WIDEK;
    return Math.atan((2 * lerp(fr[0], fr[1], TALLK) - 1) * FR.tanY) + CAMUP * DEG * WIDEK;
  }
  function pfK(V) { return V.def.pitchFollow === undefined ? 0.2 : V.def.pitchFollow; }
  var CW_S = [150, 300, 450], CW_A = 0.25, CW_B = 0.85, CW_V = 0.011, CRUISE_IN = 2;
  function cruiseTarget(S) {
    var hx = Math.sin(S.psi), hz = Math.cos(S.psi), s = 0;
    for (var i = 0; i < CW_S.length; i++) s += kwAt(S.x + hx * CW_S[i], S.z + hz * CW_S[i])[3];
    return smooth(CW_A, CW_B, s / CW_S.length);
  }
  function cruiseStep(S, dt) {
    var T = cruiseTarget(S);
    if (!(S.cw === S.cw)) { S.cw = T; return; }
    S.cw = clamp(S.cw + clamp(T - S.cw, -CW_V * dt, CW_V * dt), 0, 1);
  }
  function cruiseOf(V, cw) { var C = V.def.cruise || AIR_CRUISE, w = cw === cw ? cw : 0; return lerp(C[0], C[1] - CRUISE_IN, w * w * (3 - 2 * w)); }
  function flightParams(V, cw) {
    var A = V.def.clear || [7, 14, 60], w = cw === cw ? cw : 0;
    if (!V.clear || V.clear === V.def.clear) V.clear = A.slice();
    V.clear[0] = A[0]; V.clear[1] = cruiseOf(V, cw); V.clear[2] = A[2];
    V.margin = lerp(V.def.margin || 14, V.def.marginB || V.def.margin || 14, w);
    return V.clear;
  }

