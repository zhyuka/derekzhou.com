  var SLIP_O2 = [];
  function solidAt(O, x, y, z, mh) {
    for (var i = 0; i < O.length; i++) {
      var o = O[i], dx = x - o.x, dz = z - o.z;
      if (o.c) { if (y <= o.y1 + mh && y >= o.y0 - mh && dx * dx + dz * dz < (o.r + mh) * (o.r + mh)) return true; }
      else { var dy = y - o.y, R = o.r + mh * 2; if (dx * dx + dy * dy + dz * dz < R * R) return true; }
    }
    return false;
  }
  function arrivalCovered(V) { return !shown && SIM.t < 1; }
  var SLIP_REPSI = 2 * DEG, SLIP_REGAP = 0.1;
  function slipStep(V, S, dt) {
    var v = V.speed;
    if (!(S.fpsi === S.fpsi) || Math.abs(angDiff(S.psi, S.fpsi)) > 0.004) { S.latT -= S.lat; S.latT2 -= S.lat; S.lat = 0; S.fpsi = S.psi; }
    if (SIM.t - S.pt >= SLIP_PLAN || (SIM.t - S.pt >= SLIP_REGAP && !(Math.abs(angDiff(S.psi, S.ppsi)) < SLIP_REPSI))) { S.pt = SIM.t; S.ppsi = S.psi; slipPlan(V, S); }
    if (S.tsw > 0 && SIM.t >= S.tsw) { S.latT = S.latT2; S.tsw = -1; }
    S.sv = slipCtl(S.sv, S.latT - S.lat, S.vs || SLIP_SPD[0] * v, (S.acc || SLIP_ACC) * v, dt);
    if (Math.abs(S.latT - S.lat) < 0.05 && Math.abs(S.sv) < 0.02) S.sv = 0;
    S.lat += S.sv * dt;
  }
  var HARD_IN = 1.25;
  function pushOut(V) {
    var O = nearObstacles(V, 80), mh = 3.5, ds = PUSH_V * SIM_DT;
    for (var i = 0; i < O.length; i++) {
      var o = O[i], dx = CS.x - o.x, dz = CS.z - o.z;
      if (o.c) {
        if (CS.y > o.y1 + mh || CS.y < o.y0) continue;
        var d = Math.sqrt(dx * dx + dz * dz), R = o.r + mh;
        if (d >= R) continue;
        var up = o.y1 + mh - CS.y, outh = R - d;
        if (up < outh) { CS.y = Math.max(Math.min(o.y1 + mh, CS.y + ds), o.y1 + HARD_IN); if (CS.vy < 0) CS.vy = 0; if (CS.ay < 0) CS.ay = 0; }
        else { var k = Math.max(Math.min(R, d + ds), o.r + HARD_IN) / Math.max(d, 1e-3); CS.x = o.x + dx * k; CS.z = o.z + dz * k; }
        SIM.fixO++;
      } else {
        var dy = CS.y - o.y, dd = Math.sqrt(dx * dx + dy * dy + dz * dz), R2 = o.r + mh * 2;
        if (dd >= R2) continue;
        var k2 = Math.max(Math.min(R2, dd + ds), o.r + HARD_IN) / Math.max(dd, 1e-3); CS.x = o.x + dx * k2; CS.y = o.y + dy * k2; CS.z = o.z + dz * k2;
        SIM.fixO++;
      }
    }
    for (var p = 0, m = 1; p < 3 && m; p++) for (m = 0, i = 0; i < O.length; i++) if (hardFloor(O[i])) m = ++SIM.fixO;
  }
  function hardFloor(o) {
    var dx = CS.x - o.x, dz = CS.z - o.z, d = Math.hypot(dx, dz), dy, q, s;
    if (!o.c) {
      dy = CS.y - o.y; s = Math.hypot(d, dy);
      if (s - o.r >= HARD_IN - 1e-9 || s < 1e-6) return 0;
      q = (o.r + HARD_IN) / s; CS.y = o.y + dy * q;
    } else {
      var dr = d - o.r, up = CS.y > (o.y0 + o.y1) / 2, dv = up ? CS.y - o.y1 : o.y0 - CS.y, a = Math.max(dr, 0), b = Math.max(dv, 0);
      if (Math.hypot(a, b) + Math.min(Math.max(dr, dv), 0) >= HARD_IN - 1e-9) return 0;
      s = a && b ? HARD_IN / Math.hypot(a, b) : 0;
      if (s) { q = (o.r + a * s) / d; CS.y = up ? o.y1 + b * s : o.y0 - b * s; }
      else if (dr > dv) q = (o.r + HARD_IN) / d;
      else { CS.y = up ? o.y1 + HARD_IN : o.y0 - HARD_IN; return 1; }
    }
    CS.x = o.x + dx * q; CS.z = o.z + dz * q; return 1;
  }

