  var HEAD_MAX = 75, HEAD_OFF = 40, HEAD_D = 0.15;
  function headPick(b, yaw) {
    var P = b.P, n = ++P.hdN, k, th, h;
    for (k = 0; k < 8; k++) { th = HEAD_MAX * nz(b.vK + 1201 + 13 * n + 7 * k); h = ((yaw - th) % 180 + 180) % 180; if (h >= HEAD_OFF && h <= 180 - HEAD_OFF) return th; }
    return clamp(((yaw - 90) % 180 + 270) % 180 - 90, -HEAD_MAX, HEAD_MAX);
  }
  function headStill(b) { return 2.5 + 2.5 * (1 + nz(b.vK + 1301 + 17 * b.P.hdN)); }
  function headNow(P, T) { return P.hd0 + (P.hd1 - P.hd0) * ease(P.hdD > 0 ? (T - P.hdT) / P.hdD : 1); }
  var PT_UP = [68, 85], PT_LEAN = [45, 60], PT_MID = [60, 68], PT_D = [0.3, 0.6], PT_GAP = [6, 20];
  function ptInit(b) {
    var P = b.P; P.ptK = b.vK + 1501 + 31 * Math.floor(t * 61); var u = 0.5 + 0.5 * nz(P.ptK);
    P.ptB = P.up || u < 2 / 3 ? PT_UP : u < 11 / 12 ? PT_LEAN : PT_MID;
    if (P.pmin > P.ptB[0]) P.ptB = P.pmin > P.ptB[1] ? [Math.max(PT_UP[0], P.pmin), Math.max(PT_UP[1], P.pmin)] : [P.pmin, P.ptB[1]];
    P.ptN = 0; P.pt0 = P.pt1 = ptPick(b); P.ptD = 0; P.ptT = t;
  }
  function ptPick(b) { var P = b.P, n = ++P.ptN; return mix(0.5 + 0.5 * nz(P.ptK + 7 + 13 * n), P.ptB[0], P.ptB[1]); }
  function ptNow(P, T) { return P.ptB ? P.pt0 + (P.pt1 - P.pt0) * ease(P.ptD > 0 ? (T - P.ptT) / P.ptD : 1) : PERCH.pitch; }
  function ptGap(b) { return mix(0.5 + 0.5 * nz(b.P.ptK + 5 + 13 * b.P.ptN), PT_GAP[0], PT_GAP[1]); }
  var RO_DAY = 0.25, RO_DARK = 0.8, RO_AFTER = [15, 40], RO_STAY = [20, 50], RO_STAY_D = [60, 150], RO_IN = 1.5, RO_OUT = 0.3;
  function roNow(P, T) { return P.roD > 0 ? P.ro0 + (P.ro1 - P.ro0) * ease((T - P.roT) / P.roD) : P.ro1; }
  function roTo(P, v, D) { P.ro0 = roNow(P, t); P.ro1 = v; P.roT = t; P.roD = D; }
  function roDark() { var cl = skyCls(); return cl === 'glow' || cl === 'blue' || cl === 'moon'; }
  function roPlan(b) {
    var P = b.P, dark = roDark(); P.ro0 = P.ro1 = P.roD = P.roAt = 0; P.roT = t; P.roOn = false;
    if (P.li < 0 || (!(dark && b.kind === 'crow' && P.kind === 'name') && 0.5 + 0.5 * nz(P.ptK + 41) >= (dark ? RO_DARK : RO_DAY))) return;
    P.roAt = t + mix(0.5 + 0.5 * nz(P.ptK + 43), RO_AFTER[0], RO_AFTER[1]);
    P.stay = Math.max(P.stay, P.roAt + RO_IN + mix(0.5 + 0.5 * nz(P.ptK + 47), dark ? RO_STAY_D[0] : RO_STAY[0], dark ? RO_STAY_D[1] : RO_STAY[1]));
  }
  function roWake(P, D) { var r = roNow(P, t); P.roOn = false; P.roAt = 0; if (!(r > 0)) return 0; var w = D === undefined ? RO_OUT * r : D; roTo(P, 0, w); return w; }
  function headTo(b, yaw, D) { var P = b.P; P.hd0 = headNow(P, t); P.hd1 = headPick(b, yaw); P.hdT = t; P.hdD = D; }
  var WKA = [0, 0, 0];
  function walkAt(P, T, o) {
    var wk = P.walk, k = Math.floor((T - wk.t0) / 0.45), f = ((T - wk.t0) % 0.45) / 0.22;
    if (k >= wk.n) { o[0] = wk.x0 + wk.dir * wk.step * wk.n; o[1] = 0; o[2] = 1; }
    else { o[0] = wk.x0 + wk.dir * wk.step * (k + ease(Math.min(1, f))); o[1] = f < 1 ? Math.sin(Math.PI * f) : 0; o[2] = 0; }
    return o;
  }
  var WALK_DY = 2;
  function newWalk(P, dir, n, step, t0, gap) {
    var L = ledges(), li = P.li, x = P.x, g, e, m, i, o;
    for (g = 0; li >= 0 && g < 64; g++) {
      m = L[li].pts; e = m[m.length > 2 ? (m.length >> 1) + dir : dir > 0 ? 1 : 0][0];
      if (g && (e - x) * dir <= 0) break;
      var ye = surfY(m, e); if (ye === ye && Math.abs(ye - P.fy) > WALK_DY) break;
      x = e; li = nearLedge(x + dir / 2, P.fy, li);
    }
    for (i = 0; gap && i < PERCHED.length; i++) {
      o = PERCHED[i].P; if (!o || o === P || o.li < 0 || Math.abs(o.fy - P.fy) > 1.2 * gap) continue;
      e = o.walk ? o.walk.x0 + o.walk.dir * o.walk.n * o.walk.step : o.x; if ((e - P.x) * dir > 0 && (x - e) * dir > -gap) x = e - dir * gap;
    }
    n = Math.min(n, Math.floor(Math.max(0, (x - P.x) * dir) / step));
    return n > 0 ? { dir: dir, n: n, step: step, t0: t0, x0: P.x } : null;
  }
  function perchedStep(b, dt, C) {
    var P = b.P, r = b.r, cl = skyCls(), roost = b.kind === 'crow' && P.li >= 0 && (cl === 'moon' || cl === 'glow' || cl === 'blue');
    if (P.wake && t >= P.wake) { P.wake = 0; if (P.wakeNew) RO.F = null; leave(b, 'roost'); return; }
    if (P.li < 0) {
      P.swingP = P.swing; var aw = PW.psx * P.D * VW.tanX / (W / 2), ag = Math.abs(aw) / G, w0 = TAU * 2.5;
      P.swingV += (w0 * w0 * (-Math.atan(aw / G) / 0.8 - P.swing) - 1.4 * w0 * P.swingV) * dt; P.swing += P.swingV * dt; P.swing = clamp(P.swing, -1.3, 1.3);
      if (ag > 1 && !P.act) P.act = { k: 'wings', t0: t, T: 0.6 };
      var sp = len3(PW.pvx, PW.pvy, 0);
      if (PTR.gone || PTR.steer || sp > PJ_JERK || ag > 2 || ptrEdge(20)) { leave(b, 'tip'); return; }
    }
    if (P.walk && t >= P.walk.t0) {
      walkAt(P, t, WKA); P.x = WKA[0]; P.hop = WKA[1]; if (WKA[2]) P.walk = null;
      var Lg = ledges()[P.li]; if (Lg) { var Q = Lg.pts, e0 = Q[0][0], e1 = Q[Q.length - 1][0]; if (P.x < e0 || P.x > e1) { var L2 = nearLedge(P.x, P.fy, P.li); if (L2 >= 0) P.li = L2; else { P.x = clamp(P.x, e0, e1); P.walk = null; } } }
    } else P.hop = 0;
    if (!perchWorld(b, C, dt)) { leave(b, 'lost'); return; }
    cp3(b.p, P.at); cp3(b.v, P.v);
    if (P.yawTo !== P.yaw && t - P.yawT >= P.yawD) P.yaw = P.yawTo;
    if (P.roAt && t >= P.roAt && !P.act && !P.walk && t - P.yawT >= P.yawD && t - P.ptT >= P.ptD && P.li >= 0) {
      P.roAt = 0; P.roOn = true; roTo(P, 1, RO_IN);
      if (P.pt1 < PT_UP[0]) { P.pt0 = ptNow(P, t); P.ptB = PT_UP; P.pt1 = mix(0.5 + 0.5 * nz(P.ptK + 49), PT_UP[0], PT_UP[1]); P.ptT = t; P.ptD = RO_IN; }
    }
    if (t >= P.hdNext && t - P.yawT >= P.yawD && !P.roOn) { headTo(b, P.yaw, HEAD_D); P.hdNext = t + HEAD_D + headStill(b); }
    if (t >= P.ptNext && t - P.yawT >= P.yawD && !P.act && !P.walk && !P.roOn) { P.pt0 = ptNow(P, t); P.pt1 = ptPick(b); P.ptT = t; P.ptD = mix(0.5 + 0.5 * nz(P.ptK + 3 + 13 * P.ptN), PT_D[0], PT_D[1]); P.ptNext = t + P.ptD + ptGap(b); }
    if (!P.act && !P.walk && t - P.yawT >= P.yawD && !P.roOn) {
      if (P.rz && t >= P.rz) { if (P.kind !== 'name' && P.kind !== 'line' && P.kind !== 'credit') P.act = { k: 'rouse', t0: t, T: 0.8 }; P.rz = 0; }
      else if (!P.sw && !roost && t - P.tt > 20 && P.kind !== 'name' && P.kind !== 'line' && P.kind !== 'credit') { P.act = { k: 'wings', t0: t, T: pick(r, [1.2, 1.6]) }; P.sw = 1; }
    }
    if (t >= P.nextAct && !P.act && !P.walk && !P.roOn) {
      var u = r(), to = null;
      if (u < 0.15 && t - P.tt > 2) { to = P.yaw + (r() < 0.5 ? -1 : 1) * pick(r, [90, 180]); P.yawD = pick(r, P.up ? [0.35, 0.6] : [0.2, 0.4]); P.hopTurn = !P.up; }
      else if (u < 0.7) { to = P.yaw + (r() < 0.5 ? -1 : 1) * pick(r, [10, 40]); P.yawD = pick(r, [0.12, 0.2]); P.hopTurn = false; }
      if (to !== null) { to = apartYaw(b, to); if (P.kind !== 'name' || inkPts(b, C, to) <= inkPts(b, C, P.yaw)) { var wn = to - yawN(to); P.yaw0 = P.yaw - wn; P.yawTo = to - wn; P.yawT = t; headTo(b, P.yawTo, P.yawD); P.hdNext = Math.max(P.hdNext, t + P.yawD + headStill(b)); } }
      else if (u < 0.82 && P.kind === 'name' && !roost) { var ps = perchSpan(b, P.k), nw = Math.min(3, Math.floor((P.rw - REACH[0]) / (0.08 * ps / nameMap()[2]))); if (nw >= 1) P.walk = newWalk(P, r() < 0.5 ? -1 : 1, 1 + Math.floor(r() * nw), 0.08 * ps, t, 0.7 * ps); }
      P.nextAct = t + pick(r, roost ? [12, 30] : [4, 12]);
    }
    if (P.act && t - P.act.t0 > P.act.T) P.act = null;
    if (roost || P.wake) return;
    if (P.goT !== undefined && t >= P.goT && !P.roOn && !(t - P.yawT < P.yawD)) { leave(b, 'pair'); return; }
    if (t >= P.stay) { leave(b, 'wish'); return; }
    if (P.li >= 0 && t - P.tt > PDWELL && STEPS % 20 === b.id % 20 && !(t - P.yawT < P.yawD) && !P.roOn) { var J = passingFlock(b, C); if (J && t - PW.jn[0] >= JOIN_W) { leave(b, 'join', J); return; } }
  }
  var JOIN_W = 1.5;
  function nearLedge(x, y, not) { var L = ledges(), best = -1, bd = 12; for (var i = 0; i < L.length; i++) { if (i === not) continue; var d = Math.abs(surfY(L[i].pts, x) - y); if (d < bd) { bd = d; best = i; } } return best; }
  function passingFlock(b, C) {
    for (var i = 0; i < FLOCKS.length; i++) {
      var F = FLOCKS[i]; if (F.far || F.kind !== b.kind || !F.lead || F.lead.st !== 'fly' || F === b.F || F === RO.F || F.m.length < 2 || F.crossA || (F.goal && F.goal.k === 'sink')) continue;
      var dx = F.lead.p[0] - b.p[0], dy = F.lead.p[1] - b.p[1], dz = F.lead.p[2] - b.p[2];
      if (dx * dx + dy * dy + dz * dz < 200 * 200) return F;
    }
    return null;
  }

  function leave(b, why, J) {
    var P = b.P; if (!P || P.leaving) return;
    if (b.st !== 'perch') { toAir(b, J); return; }
    if (why !== 'startle') { PW.jn[0] = PW.jn[1]; PW.jn[1] = t; }
    var h0 = P.hop || 0; if (P.walk && t >= P.walk.t0) { walkAt(P, t, WKA); P.x = WKA[0]; h0 = WKA[1]; }
    P.walk = null; P.hop = 0;
    if (P.yawTo !== undefined && t - P.yawT < P.yawD && t >= P.yawT) {
      var tu = (Math.min(t, Math.max(TD, P.yawT)) - P.yawT) / P.yawD;
      h0 = Math.max(h0, (P.hopTurn ? 3.2 : 0.7) * Math.sin(Math.PI * tu));
      P.yaw = P.yaw0 + (P.yawTo - P.yaw0) * ease(tu); P.yawD = 0;
      P.hd0 = P.hd1 = headNow(P, Math.min(t, Math.max(TD, P.hdT))); P.hdD = 0;
    }
    var tc = why === 'startle' ? pick(b.r, [0.05, 0.12]) : pick(b.r, [0.12, 0.3]), wk = roWake(P, why === 'startle' ? 0.7 * tc : undefined);
    if (why === 'wish') pairGo(b);
    P.act = null; P.leaving = { t0: why === 'startle' ? t : t + wk, why: why, J: J, tc: tc, hop0: h0 };
  }
  var PAIR_P = 0.4, PAIR_T = [0.3, 1.2];
  function pairGo(b) {
    var P = b.P; if (!P.grp || b.r() >= PAIR_P) return;
    for (var i = 0; i < PERCHED.length; i++) { var o = PERCHED[i]; if (o === b || o.st !== 'perch' || !o.P || o.P.grp !== P.grp || o.P.leaving || o.P.goT !== undefined || o.P.roOn || o.P.wake) continue; o.P.goT = t + pick(o.r, PAIR_T); return; }
  }
  function leavingStep(b, dt, C) {
    var P = b.P, L = P.leaving, u = t - L.t0;
    if (!perchWorld(b, C, dt)) { toAir(b, L.J); return; }
    if (u < L.tc) { cp3(b.p, P.at); cp3(b.v, P.v); return; }
    var hs = Math.sin(P.yaw * DEG) * 0.65, hc = Math.cos(P.yaw * DEG) * 0.65, up = 0.75; if (hc < 0) hc *= 0.5;
    var ax = C.r[0] * hs + C.f[0] * hc + C.u[0] * up, ay = C.r[1] * hs + C.f[1] * hc + C.u[1] * up, az = C.r[2] * hs + C.f[2] * hc + C.u[2] * up, al = len3(ax, ay, az) || 1, push = pick(b.r, [3, 4.2]);
    b.v[0] = P.v[0] + ax / al * push; b.v[1] = P.v[1] + ay / al * push; b.v[2] = P.v[2] + az / al * push;
    cp3(b.p, P.at);
    toAir(b, L.J, true);
  }
  function toAir(b, J, leapt) {
    var P = b.P, ro = P && P.leaving && P.leaving.why === 'roost';
    if (ro && RO.F && RO.F.lead && FLOCKS.indexOf(RO.F) >= 0) J = RO.F;
    if (ro) b.offT = t + 120;
    perchFree(b); b.fa = false;
    var st = b.st; b.st = 'fly'; b.vLo = b.vHi = 0;
    var ax = b.v[0] - WINDV[0], az = b.v[2] - WINDV[2], hz = Math.sqrt(ax * ax + az * az);
    b.psi = Math.atan2(ax, az);
    if (P && st === 'perch') { b.lvY = P.yaw; b.lvP = ptNow(P, t); b.lvT = t; }
    b.V = Math.max(0.75 * b.K.v, Math.sqrt(ax * ax + b.v[1] * b.v[1] + az * az)); b.gam = clamp(Math.atan2(b.v[1], Math.max(hz, 0.5)), -b.K.dive * DEG, b.K.climb * DEG); b.phi = 0;
    b.burst = leapt ? { t0: t, n: 3 + Math.floor(b.r() * 3) } : null;
    if (J && J.lead) {
      if (b.F && b.F !== J) { var F0 = leaveFlock(b); if (!F0.m.length) dropFlock(F0); }
      var q = endPlace(J); q[2] = 0.3; b.F = J; b.slot = q; catchUp(J); J.m.push(b); J.off = false; J.lk = true;
    } else {
      if (!b.F) soloFlock(b);
      var r = b.r, g = ro ? 'commute' : weighted(r, [['out', 30], ['commute', 35], ['sink', 15], ['pass', 20]]);
      if (g === 'pass' && t < POP.passT) g = 'commute';
      if (!NIGHT_K[b.kind] && skyCls() === 'moon') g = 'sink';
      if (g === 'pass') passTaken(r);
      newGoal(b.F, g, r, skyCls());
      if (ro) RO.F = b.F;
    }
  }
  var RO = { cls: '', F: null, row: [], r: null, pairs: false, elig: false };
  function onLetters(o) { return o.st === 'perch' && o.P && o.P.li >= 0; }
  function byX(a, c) { return a.P.x - c.P.x; }
  var RO_PAIRS = 0.25;
  function morningPairs(r, n) { return n > 3 && r() < RO_PAIRS; }
  function roostWake() {
    var c = skyCls(), was = RO.cls, row = RO.row, i; RO.cls = c;
    if (c !== 'first' || was !== 'moon') return;
    var r = RO.r || (RO.r = vstream(8803));
    row.length = 0;
    for (i = 0; i < PERCHED.length; i++) { var o = PERCHED[i]; if (onLetters(o) && o.kind === 'crow' && !o.P.leaving) row.push(o); }
    var n = row.length; if (!n) return;
    row.sort(byX); RO.F = null;
    var pairs = morningPairs(r, n); RO.pairs = pairs; RO.elig = n > 3; var T = pick(r, pairs ? [10, 30] : [0.25, 0.7]), bold = n > 2 && r() < 0.3 ? Math.floor(r() * n) : -1, k = 0, m = pairs ? Math.ceil(n / 2) : n;
    if (bold >= 0) row[bold].P.stay = t + pick(r, PSTAY);
    for (i = 0; i < n; i++) { if (i === bold) continue; var g = pairs ? k >> 1 : k; row[i].P.wake = t + 0.02 + g * T / Math.max(1, m - 1); row[i].P.wakeNew = pairs ? !(k & 1) : !k; k++; }
  }

  var CLKQ = [];
  function pointerStep(dt, C) {
    var was = !PTR.gone, ox = PTR.x, oy = PTR.y;
    PW.qx = PW.fx; PW.qy = PW.fy;
    if (HOST.pointer) HOST.pointer(PTR); else PTR.gone = true;
    if (PTR.gone || !was) { PW.pvx = PW.pvy = PW.pax = PW.pay = PW.psx = PW.ptrStill = PW.fvx = PW.fvy = 0; PW.fx = PW.qx = PTR.x; PW.fy = PW.qy = PTR.y; }
    else {
      var fe = Math.exp(-PTR_W * dt), fqx = PW.fx - PTR.x, fqy = PW.fy - PTR.y, fcx = PW.fvx + PTR_W * fqx, fcy = PW.fvy + PTR_W * fqy;
      PW.fx = PTR.x + (fqx + fcx * dt) * fe; PW.fy = PTR.y + (fqy + fcy * dt) * fe; PW.fvx = (PW.fvx - PTR_W * fcx * dt) * fe; PW.fvy = (PW.fvy - PTR_W * fcy * dt) * fe;
      var vx = (PTR.x - ox) / dt, vy = (PTR.y - oy) / dt, k = Math.min(1, dt / 0.05);
      var nvx = PW.pvx + (vx - PW.pvx) * k, nvy = PW.pvy + (vy - PW.pvy) * k;
      PW.pax = (nvx - PW.pvx) / dt; PW.pay = (nvy - PW.pvy) / dt; PW.pvx = nvx; PW.pvy = nvy; PW.psx += (PW.pax - PW.psx) * Math.min(1, dt / 0.1);
      var sp = len3(nvx, nvy, 0);
      PW.ptrStill = sp < PJ_SLOW ? PW.ptrStill + dt : 0;
      if (sp > PJ_JAB) jab(PTR.x, PTR.y, sp);
    }
    if (HOST.clicks) { HOST.clicks(CLKQ); for (var i = 0; i + 1 < CLKQ.length; i += 2) clickBird(CLKQ[i], CLKQ[i + 1], C); }
  }
  function jab(x, y, sp) {
    if (t - PW.jabT < 30) return;
    var hit = null, i;
    for (i = 0; i < PERCHED.length; i++) { var b = PERCHED[i]; if (b.st !== 'perch' || !b.P) continue; var w = perchSpan(b, b.P.k); if (Math.abs(b.P.foot[0] - x) < 1.2 * w && Math.abs(b.P.foot[1] - 0.4 * w - y) < 1.2 * w) { hit = b; break; } }
    if (!hit) return;
    PW.jabT = t;
    var row = PERCHED.filter(onLetters).sort(function (a, c) { return Math.abs(a.P.x - hit.P.x) - Math.abs(c.P.x - hit.P.x); });
    var at = 0;
    for (i = 0; i < row.length; i++) { var o = row[i]; if (o !== hit && o.r() < 0.15) continue; o.P.startleT = t + at; at += pick(o.r, [0.12, 0.25]); }
  }
  var CQ = [0, 0, 0];
  function clickBird(x, y, C) {
    if (HOST.reduced() || FORCED) return null;
    var r = vstream(8000 + (++PW.k)), kind = weighted(r, [['gull', 70], ['crow', 20], ['swallow', 10]]);
    if (skyCls() === 'moon') kind = 'gull';
    var b0 = { S: SORTS[kind], sz: B_SPAN * SORTS[kind].size * MODEL_K }, D = perchDepth(b0, 0.55);
    rayAt(C, x, y, D, CQ);
    var F = newFlock(CQ[0], CQ[1], CQ[2], Math.atan2(C.f[0], C.f[2]) + (x < W / 2 ? -0.9 : 0.9), skyCls(), ['single', kind, 1], 1), b = F.lead;
    b.v[0] = LVC.vx + C.u[0] * 3; b.v[1] = LVC.vy + C.u[1] * 3; b.v[2] = LVC.vz + C.u[2] * 3;
    var ax = b.v[0] - WINDV[0], az = b.v[2] - WINDV[2]; b.psi = Math.atan2(ax, az); b.V = Math.max(b.K.v, len3(ax, 0, az)); b.gam = 10 * DEG;
    b.burst = { t0: t, n: 4 + Math.floor(r() * 2) };
    return b;
  }

  var FA_OX = [0, 0.15, 0.3, 0.5], FA_PAIR = 0.25, FA_OUT = 0.03, FA_UP = 0.06, FA_VC = 1.4;
  var FA_ANG = 60 * DEG, FA_RAY = 60 * DEG, FA_BANK = 10, FA_WR = [16 * DEG, 28 * DEG], FA_UPW = 0.3, FA_UPF = 0.6, FA_UPA = 7 * DEG, FA_OUTP = 8 * DEG, FA_FLY = 3, FA_TRIES = 6, FA_BL = 8, FA_LT = 1.8, FA_CL = 0.5, FA_LEN = 46;
  var FAU = [0, 0, 0], P0FA = { at: null };
  function spiralB(Q, A, C) {
    var qx = Q[0] - C.pos[0], qz = Q[2] - C.pos[2], ax = A[0] - C.pos[0], az = A[2] - C.pos[2];
    return Math.atan2(Math.abs(angDiff(Math.atan2(ax, az), Math.atan2(qx, qz))), Math.log(len3(qx, 0, qz) / (len3(ax, 0, az) || 1)));
  }
  function faAim(b, P, C, o) {
    var A = P.at, qx = b.p[0] - C.pos[0], qz = b.p[2] - C.pos[2], ax = A[0] - C.pos[0], az = A[2] - C.pos[2], rq = len3(qx, 0, qz) || 1, ra = len3(ax, 0, az) || 1;
    var dA = len3(b.p[0] - A[0], b.p[1] - A[1], b.p[2] - A[2]), wS = smoothK(PLAND_D, PLAND_D + FA_BL, dA); if (!(wS > 0)) return false;
    var th = Math.atan2(qx, qz), dth = angDiff(Math.atan2(ax, az), th), L = Math.log(rq / ra), B = Math.atan2(Math.abs(dth), L), sg = dth < 0 ? -1 : 1;
    var hx = Math.cos(B) * -qx / rq + Math.sin(B) * sg * Math.cos(th), hz = Math.cos(B) * -qz / rq - Math.sin(B) * sg * Math.sin(th);
    var sh = Math.max(Math.abs(L) * 0.5 * (rq + ra) / Math.max(Math.abs(Math.cos(B)), 0.2), len3(b.p[0] - A[0], 0, b.p[2] - A[2]), 1), vy = (A[1] - b.p[1]) / sh, n = len3(hx, vy, hz) || 1;
    o[0] = hx / n; o[1] = vy / n; o[2] = hz / n;
    if (wS < 1) {
      var lx = (A[0] - b.p[0]) / dA, ly = (A[1] - b.p[1]) / dA, lz = (A[2] - b.p[2]) / dA, sx = o[0], sy = o[1], sz = o[2];
      for (var w = wS; w <= 1.001; w += 0.1) { o[0] = lx + (sx - lx) * w; o[1] = ly + (sy - ly) * w; o[2] = lz + (sz - lz) * w; n = len3(o[0], o[1], o[2]) || 1; o[0] /= n; o[1] /= n; o[2] /= n; if (Math.abs(o[0] * qx + o[2] * qz) <= Math.cos(FA_RAY) * rq * len3(o[0], 0, o[2])) break; }
    }
    return true;
  }
  var FAHI = 0, FAQ = [0, 0, 0], FB = { at: null }, FBB = { p: FAQ };
  function faWing(b, P, C, x, y, D, A, vx, vz) {
    rayAt(C, x, y, D, FAQ); FB.at = A; var lo = 9, hi = -9;
    for (var e = 0; e < 2; e++) {
      if (!faAim(FBB, FB, C, FAU)) break; var d = len3(A[0] - FAQ[0], A[1] - FAQ[1], A[2] - FAQ[2]);
      var v1 = closeOn(b, P, FAQ[0] - A[0], FAQ[1] - A[1], FAQ[2] - A[2], d, Math.max(d, 8));
      for (var q = 0; q < 3; q++) {
        var vc = v1 * (1 + (FA_VC - 1) * q / 2), hx = vx + FAU[0] * vc - WINDV[0], hz = vz + FAU[2] * vc - WINDV[2], rx = FAQ[0] - C.pos[0], rz = FAQ[2] - C.pos[2];
        var wr = Math.PI / 2 - Math.acos(Math.min(1, Math.abs(hx * rx + hz * rz) / ((len3(hx, 0, hz) * len3(rx, 0, rz)) || 1)));
        lo = Math.min(lo, wr); hi = Math.max(hi, wr);
      }
      for (var k = 0; k < 3; k++) FAQ[k] = A[k] + (FAQ[k] - A[k]) * (PLAND_D + FA_BL) / (d || 1);
    }
    FAHI = hi; return lo < FA_WR[0] ? lo - FA_WR[0] - 10 : -Math.max(hi - FA_WR[1], 0);
  }
  function edgeY(C, x, D, y) { var nx = (2 * x / W - 1) * VW.tanX, ny = ((y - C.pos[1]) / D - C.f[1] - C.r[1] * nx) / (C.u[1] || 1); return Math.max(H / 2 * (1 - ny / VW.tanY), -FA_OUT * H); }
  function perchPxM(D) { return (W / 2) / (VW.tanX * D); }
  var FS2B = new Float64Array(7), FB2 = new Float64Array(7), FBA = new Float64Array(7), FAA = [0, 0, 0], FAQ2 = [0, 0, 0], FT2 = [0, 0];
  function faSolve(b, P, C, i, sd, vx, vz, ox) {
    var A = FAA, Q = FAQ2, ft = FT2; perchFoot(P, ft);
    var D0 = perchDepth(b, P.k), D = D0, ex0 = sd < 0 ? -(ox || FA_OUT) * W : (1 + (ox || FA_OUT)) * W, ey0 = ft[1] - FA_UP * H - 0.04 * H * i;
    rayAt(C, ft[0], ft[1], D0, A);
    var bw = -Infinity, up = 0, yA = A[1] + FA_UP * H / perchPxM(D0), ey = ey0, exB = ex0, ex1 = ex0;
    for (var si = 0; si < 2 && bw < 0; si++) for (var o = 0; o < 2 && bw < 0; o++) for (var g = 0; g <= 30 && bw < 0; g += 5) {
      ex0 = si ? W - ex1 : ex1;
      var eg = 9, dg = 0, yg = ey0;
      for (var dz = o ? -0.45 * D0 : 0; dz <= (o ? 0 : 60); dz += 0.25) { var yy = o ? edgeY(C, ex0, D0 + dz, yA) - 0.04 * H * i : ey0; rayAt(C, ex0, yy, D0 + dz, Q); if (len3(Q[0] - A[0], Q[1] - A[1], Q[2] - A[2]) < PLAND_D + FA_BL) continue; var B = spiralB(Q, A, C), e = Math.abs((o ? Math.PI - B : B) - FA_ANG - g * DEG); if (e < eg) { eg = e; dg = dz; yg = yy; } }
      if (eg > 5 * DEG) continue;
      var wg = faWing(b, P, C, ex0, yg, D0 + dg, A, vx, vz) - (o ? FA_OUTP : 0);
      if (wg > bw + 1e-9) { bw = wg; D = D0 + dg; ey = yg; exB = ex0; up = FAHI > FA_WR[1] + FA_UPA ? FA_UPW : 0; }
    }
    FS2B[0] = D; FS2B[1] = ey; FS2B[2] = exB; FS2B[3] = up; FS2B[4] = A[0]; FS2B[5] = A[1]; FS2B[6] = A[2];
    return bw;
  }
  function firstArrival(C) {
    if (HOST.reduced() || FORCED || !ledges().length) return;
    var r = vstream(8900), n = r() < FA_PAIR ? 2 : 1, k0 = POP.k, bk0 = BK, ap = PW.appr; POP.k = 60000; BK = 900000;
    var cl = skyCls(), kd = cl === 'glow' || cl === 'blue' ? 'crow' : 'gull', F = newFlock(C.pos[0], C.pos[1], C.pos[2], 0, cl, [n > 1 ? 'pair' : 'single', kd, n], 1);
    var fl = HOST.flight(PASSF), vx = LVC.vx, vz = LVC.vz, Q = [0, 0, 0], A = [0, 0, 0], ft = [0, 0], sd = 0, M = F.m.slice();
    if (fl.ok) { vx = fl.speed * Math.sin(fl.psi); vz = fl.speed * Math.cos(fl.psi); }
    for (var i = 0; i < M.length; i++) {
      var b = M[i], P = null, bw = -9, aw = -Infinity, aP = null;
      for (var go = 0; go < FA_OX.length && !P; go++) for (var tr = 0; tr < FA_TRIES && bw < 0; tr++) {
        var Pt = pickLedge(b, r, 'name'); if (!Pt || ledges()[Pt.li].top || !(perchFoot(Pt, ft)[0] === ft[0])) continue;
        if (!sd) { var wr = windOn(C.r); sd = Math.abs(wr) > 1 ? Math.sign(wr) : Pt.x < W / 2 ? -1 : 1; }
        var w = faSolve(b, Pt, C, i, sd, vx, vz, FA_OX[go]); rayAt(C, FS2B[2], FS2B[1], FS2B[0], Q); if (w >= 0 && len3(Q[0] - FS2B[4], Q[1] - FS2B[5], Q[2] - FS2B[6]) > FA_LEN) w = -1e-6;
        if (w > bw) { bw = w; P = Pt; FB2.set(FS2B); } else if (!P && w > aw) { aw = w; aP = Pt; FBA.set(FS2B); }
      }
      if (!P && aP && !i) { P = aP; FB2.set(FBA); }
      if (!P) { dropBird(b); continue; }
      var D = FB2[0], ey = FB2[1], exB = FB2[2], up = FB2[3]; A[0] = FB2[4]; A[1] = FB2[5]; A[2] = FB2[6];
      rayAt(C, exB, ey, D, Q);
      b.p[0] = Q[0]; b.p[1] = Q[1]; b.p[2] = Q[2]; b.pp[0] = Q[0]; b.pp[1] = Q[1]; b.pp[2] = Q[2]; var d = len3(A[0] - Q[0], A[1] - Q[1], A[2] - Q[2]) || 1, vc = FA_VC * closeOn(b, P, Q[0] - A[0], Q[1] - A[1], Q[2] - A[2], d, Math.max(d, 8));
      P0FA.at = A; faAim(b, P0FA, C, FAU); b.v[0] = vx + FAU[0] * vc; b.v[1] = FAU[1] * vc; b.v[2] = vz + FAU[2] * vc; b.v0[0] = b.v[0]; b.v0[1] = b.v[1]; b.v0[2] = b.v[2];
      var ax = b.v[0] - WINDV[0], az = b.v[2] - WINDV[2]; b.psi = Math.atan2(ax, az); b.V = Math.max(b.K.v, len3(ax, 0, az)); b.gam = Math.atan2(b.v[1], Math.max(len3(ax, 0, az), 0.5)); b.phi = b.phi0 = 0;
      startApproach(b, P, 0); P.gated = true; P.still = true; b.fa = true;
      b.faUp = len3(vx, 0, vz) > FA_FLY ? FA_UPF : up; b.flapA = b.flap = 0;
    }
    POP.k = k0; BK = bk0; PW.appr = ap;
    PW.nextT = Math.max(PW.nextT, t + PFIRST);
  }

  var LVC_F = [0, 0, 1], LVC_R = [1, 0, 0];
  function perchesStep(C, dt) {
    LVC_F[0] = C.f[0]; LVC_F[2] = C.f[2]; LVC_R[0] = C.r[0]; LVC_R[2] = C.r[2];
    if (FORCED || HOST.reduced()) return;
    camV(VPN); notice(C); noticePointer(C);
    for (var i = PERCHED.length - 1; i >= 0; i--) { var b = PERCHED[i]; if (b.P && b.P.startleT !== undefined && t >= b.P.startleT && b.st === 'perch') { b.P.startleT = undefined; leave(b, 'startle'); } }
  }
  function perchStep(b, dt, C) {
    if (b.st === 'appr') approachStep(b, dt, C);
    else if (b.st === 'round') roundStep(b, dt, C);
    else if (b.st === 'land') landStep(b, dt, C);
    else if (b.st === 'perch') { if (b.P.leaving) leavingStep(b, dt, C); else perchedStep(b, dt, C); }
  }
  function perchFree(b) { var i = PERCHED.indexOf(b); if (i >= 0) PERCHED.splice(i, 1); if (PW.appr === b) PW.appr = null; b.P = null; }
  function perchReset() { PERCHED.length = 0; PW.appr = null; PW.nextT = t + PFIRST; PW.ptrNext = t + PJ_FIRST; PW.ledges = null; PW.jabT = -1e9; PW.seekEnd = 0; }
