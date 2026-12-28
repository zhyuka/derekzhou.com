  var NEAR_OBST = [];
  function nearObstacles(V, range) { return nearObstaclesAt(V, CS.x, CS.z, range, NEAR_OBST); }
  var OBO = new Float64Array(3);
  function nearObstaclesAt(V, x, z, range, out, t) {
    out.length = 0;
    var L = V.cellList; if (!L) return out;
    var tt = t === undefined ? SIM.t : t, pool = out.pool || (out.pool = []), np = 0;
    for (var i = 0; i < L.length; i++) {
      var C = L[i]; if (C.st < 2 || !C.obst.length) continue;
      var off = cellOff(C, tt, OBO), dx = C.bound[0] + off[0] - x, dz = C.bound[2] + off[1] - z, R = range + C.bound[3];
      if (dx * dx + dz * dz > R * R) continue;
      if (!C.air) { for (var k = 0; k < C.obst.length; k++) out.push(C.obst[k]); continue; }
      for (var k2 = 0; k2 < C.obst.length; k2++) {
        var o = C.obst[k2], q = pool[np] || (pool[np] = {}); np++;
        q.c = o.c; q.x = o.x + off[0]; q.z = o.z + off[1]; q.y = o.y + off[2]; q.r = o.r; q.y0 = o.y0 + off[2]; q.y1 = o.y1 + off[2]; q.cloud = o.cloud; q.w = airW(V);
        out.push(q);
      }
    }
    return out;
  }
  function obstR(o, y, m) {
    if (o.c) return (y > o.y0 - m && y < o.y1 + m) ? o.r + m : -1;
    var dy = y - o.y, R = o.r + m;
    return Math.abs(dy) < R ? Math.sqrt(R * R - dy * dy) : -1;
  }
  function obstTop(o) { return o.c ? o.y1 : o.y + o.r; }
  var TAN_CLIMB = Math.tan(11 * DEG), VY_UP = 2.6, VY_DN = 2.2, VY_ACC = 0.5, VY_ACCU = 1.0, VY_W = 0.55, HT_T = 12, CEIL_OVER = 10, PUSH_V = 3.9;
  var HT_W = 6, HT_LEAST = 2;
  var MIST_OVER = 5;
  function leastAt(V, cl) { return Math.max(cl[0], ((V.L && V.L.mist) || 0) + 1 + MIST_OVER); }
  function heightTarget(V, t) {
    var v = V.speed, cl = V.clear, hx = Math.sin(CS.psi), hz = Math.cos(CS.psi), T = HT_T, i, s, sw = 0, sy = 0;
    var g0 = groundAt(V, CS.x, CS.z, true), lc = leastAt(V, cl);
    for (i = 0; i <= 16; i++) { s = v * HT_W * i / 16; var wi = 1 - i / 20; sw += wi; sy += wi * groundAt(V, CS.x + hx * s, CS.z + hz * s, true); }
    var yT = sy / sw + CS.c;
    for (i = 0; i <= 16; i++) {
      s = v * T * i / 16; var ye = groundAt(V, CS.x + hx * s, CS.z + hz * s, true) + Math.max(cl[0] * HT_LEAST, lc) - s * TAN_CLIMB;
      if (ye > yT) yT = ye;
      var yf = fogTopAt(V, CS.x + hx * s, CS.z + hz * s) + 1 + MIST_OVER - s * TAN_CLIMB;
      if (yf > yT) yT = yf;
    }
    var O = nearObstacles(V, v * T + 60), m = V.margin || V.def.margin || 14, e = CS.latT - CS.lat, lo = Math.min(0, e), hi = Math.max(0, e), lead = v * CLIMB_LEAD;
    for (i = 0; i < O.length; i++) {
      var o = O[i], ox = o.x - CS.x, oz = o.z - CS.z, s2 = ox * hx + oz * hz;
      if (s2 < -o.r - m || s2 > v * T + o.r) continue;
      var l2 = -ox * hz + oz * hx, lat = l2 < lo ? lo - l2 : (l2 > hi ? l2 - hi : 0), top = obstTop(o) + m;
      if (lat > o.r + m || (!o.c && !o.cloud && o.y > CS.y + 5) || !climbOK(V, CS, o, s2, top)) continue;
      var ye2 = top + 4 - Math.max(s2 - o.r - lead, 0) * TAN_CLIMB;
      if (ye2 > yT) yT = ye2;
    }
    var CB = CS.climbs;
    if (CB) for (i = 0; i < CB.length; i++) {
      var q = CB[i], qx = q.x - CS.x, qz = q.z - CS.z, s4 = qx * hx + qz * hz;
      if (s4 <= v * T + q.r || s4 > Math.max(v * SLIP_T, SLIP_REACH) + q.r) continue;
      var l4 = -qx * hz + qz * hx, dl = l4 < lo ? lo - l4 : (l4 > hi ? l4 - hi : 0);
      if (dl > q.r + m) continue;
      var ye4 = obstTop(q) + m + 4 - Math.max(s4 - q.r - lead, 0) * TAN_CLIMB;
      if (ye4 > yT) yT = ye4;
    }
    return Math.max(yT, g0 + lc, fogTopAt(V, CS.x, CS.z) + 1 + MIST_OVER);
  }
  var CR_D = [0.15, 0.5, 1, 1.6, 2.4], CR_CLEAR = 6;
  function climbOK(V, S, o, s, top) {
    var cl = V.clear, gi = groundAt(V, o.x, o.z, false);
    if (o.c && o.y0 + 30 < gi) gi = o.y0 + 30;
    if (top > gi + cl[2]) return false;
    var hx = Math.sin(S.psi), hz = Math.cos(S.psi), e = S.latT - S.lat, lead = V.speed * CLIMB_LEAD, edge = s - o.r;
    for (var i = 0; i < CR_D.length; i++) {
      var d = CR_D[i] * lead, q = edge - d;
      if (q < 0) continue;
      var need = obstTop(o) + CR_CLEAR - Math.max(d - lead, 0) * TAN_CLIMB, gq = groundAt(V, S.x + hx * q - hz * e, S.z + hz * q + hx * e, false);
      if (need > gq + cl[2] + CEIL_OVER) return false;
    }
    return true;
  }
