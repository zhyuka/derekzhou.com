  var SIM_DT = 1 / 60;
  var SIM = { t: 0, V: null, u: 0, acc: 0, alpha: 1, steps: 0, fixG: 0, fixO: 0, fixC: 0, inited: false, junction: false, waits: 0 };
  var TH_MAX = 35 * DEG;
  var HEAD_T = 0.035, HEAD_MAX = 2.5;
  function damped2(x, v, target, tau, dt) {
    var e = x - target, k = v + e / tau, ex = Math.exp(-dt / tau);
    return [target + (e + k * dt) * ex, (v - k * dt / tau) * ex];
  }
  var RIDGE_T = [6, 3.5, 2], RIDGE_S = [0.3, 1.2], RIDGE_M = [2, 15];
  function liftStep(V, dt) {
    var w = airW(V), hx = Math.sin(CS.psi), hz = Math.cos(CS.psi), s = 0, i, d = 40, L;
    for (i = 0; i < 3; i++) { var x = CS.x + hx * V.speed * 2 * i, z = CS.z + hz * V.speed * 2 * i; s += w[0] * (groundAt(V, x + d, z, true) - groundAt(V, x - d, z, true)) + w[1] * (groundAt(V, x, z + d, true) - groundAt(V, x, z - d, true)); }
    s /= 6 * d; CS.ls += (s - CS.ls) * (1 - Math.exp(-dt / RIDGE_T[2])); s = CS.ls;
    L = Math.min(RIDGE_M[0] * smooth(0, RIDGE_S[0], s) + (RIDGE_M[1] - RIDGE_M[0]) * smooth(RIDGE_S[0], RIDGE_S[1], s), Math.max(0, V.clear[2] + CEIL_OVER / 2 - CS.c));
    CS.lq = L + (CS.lq - L) * Math.exp(-dt / RIDGE_T[0]); CS.lift = CS.lq + (CS.lift - CS.lq) * Math.exp(-dt / RIDGE_T[1]);
  }
  var VY_J = 2, VY_TV = 0.6;
  function freshState() {
    return { x: 0, y: 0, z: 0, psi: 0, yawV: 0, thU: 0, c: 0, vy: 0, om: 0, omP: 0, since: 9, lift: 0, lq: 0, ls: 0, yawRate: 0,
      lastIn: -1e9, idleAfter: 8, auto: 1, cy: 0, hl: 0, pf: NaN, pfT: 0, sv: 0,
      lat: 0, latT: 0, latT2: 0, tsw: -1, fpsi: NaN, vs: 0, acc: 0, pt: -1e9, climbs: null, gV: null, pfE: 0, cw: NaN };
  }
  var CS = freshState(), CSP = freshState();
  function copyState(a, b) { b.x = a.x; b.y = a.y; b.z = a.z; b.yawV = a.yawV; b.thU = a.thU; b.psi = a.psi; b.cy = a.cy; b.pf = a.pf; b.pfT = a.pfT; b.cw = a.cw; }
  function arrive(V) {
    planVisit(V);
    var cl = V.clear;
    if (!SIM.inited) {
      CS.psi = CS.yawV = airHeading0(); SIM.inited = true;
      if (DEVMODE && POSE) CS.psi = CS.yawV = POSE[2] * DEG;
    }
    CS.x = 0; CS.z = 0; CS.c = cl[1]; CS.vy = 0; CS.ay = 0; CS.thU = clamp(CS.thU, -TH_MAX, TH_MAX); CS.om = 0; CS.omP = 0; CS.sv = 0; CS.lat = 0; CS.latT = 0; CS.latT2 = 0; CS.tsw = -1; CS.fpsi = CS.psi; CS.ppsi = CS.psi; CS.vs = 0; CS.acc = 0; CS.pt = -1e9; if (CS.climbs) CS.climbs.length = 0;
    if (DEVMODE && POSE) { CS.x = POSE[0]; CS.z = POSE[1]; }
    if (CS.x || CS.z) { kwFollow(CS.x, CS.z, true); if (V.G) kwUpload(); }
    CS.cw = NaN; cruiseStep(CS, 0); flightParams(V, CS.cw); CS.c = cl[1];
    if (DEVMODE && POSE && POSE[3] !== undefined && POSE[3] >= 0) CS.c = clamp(POSE[3], cl[0], cl[2]);
    if (DEVMODE && POSE && (CS.x || CS.z)) groundCache(V, CS.x, CS.z, true);
    CS.y = (V.g0max !== undefined && !CS.x && !CS.z ? V.g0max : groundAt(V, CS.x, CS.z, true)) + CS.c;
    CS.yawV = CS.psi;
    var pk = typeof PRE === 'object' && PRE.keep;
    if (BIRDS && !pk) BIRDS.visit(V.k);
    if (pk) PRE.keep = false;
    climateLight(V);
    copyState(CS, CSP);
    SIM.junction = true;
  }
  var KEEP_FLOOR = 1, KEEP_UP = 2.2;
  function keptFloor(cl) { return cl[0] + KEEP_FLOOR * (cl[1] - cl[0]); }
  function keptTilt(th, c, cl, held) {
    if (held || !(th < 0)) return th;
    var a = keptFloor(cl);
    return th * smooth(a, a + Math.max(1, 0.25 * (cl[1] - cl[0])), c);
  }
  function simStep() {
    var t = SIM.t + SIM_DT, j = worldAt(t), V = j.V;
    if (!V) return false;
    if (V !== SIM.V) {
      if (V.st < VSTAGES.length && !(STILLMODE && visitStep(V, true))) { SIM.waits++; return false; }
      arrive(V); SIM.V = V;
    }
    SIM.t = t; SIM.u = j.u; SIM.steps++;
    var dt = SIM_DT, u = j.u, cl = V.clear, v = V.speed;
    if (DEVMODE && SW.camhold) { CS.vy = 0; CS.yawRate = 0; return true; }
    applyInput(dt, t, V);
    var idle = t - CS.lastIn;
    if (idle > CS.idleAfter) CS.auto = Math.min(1, CS.auto + dt / 3); else CS.auto = 0;
    slipStep(V, CS, dt);
    var want = CS.yawV, hd = damped2(0, CS.yawRate, angDiff(want, CS.psi), HEAD_T, dt);
    CS.yawRate = clamp(hd[1], -HEAD_MAX, HEAD_MAX); CS.psi += Math.abs(hd[1]) > HEAD_MAX ? CS.yawRate * dt : hd[0];
    cruiseStep(CS, dt); flightParams(V, CS.cw);
    envSolids(V, CS.x, CS.z);
    var tilt = keptTilt(CS.thU, CS.c, cl, INP.down);
    if (Math.abs(tilt) > 0.02) CS.c += v * Math.sin(tilt) * dt * 0.9;
    if (!INP.down && CS.thU < -0.02 && CS.c < keptFloor(cl)) CS.c = Math.min(keptFloor(cl), CS.c + KEEP_UP * dt);
    if (CS.auto > 0) CS.c += clamp(cl[1] - CS.c, -2.2 * dt, 2.2 * dt) * CS.auto;
    CS.c = clamp(CS.c, leastAt(V, cl), cl[2]);
    pitchLook(V, CS, dt);
    CS.y -= CS.lift; liftStep(V, dt);
    var yT = heightTarget(V, t), w = VY_W, aW = clamp(w * w * (yT - CS.y) - 2 * w * CS.vy, -VY_ACC, yT > CS.y ? VY_ACCU : VY_ACC);
    aW = clamp(aW, (-VY_DN - CS.vy) / VY_TV, (VY_UP - CS.vy) / VY_TV);
    CS.ay += clamp(aW - CS.ay, -VY_J * dt, VY_J * dt);
    CS.vy = clamp(CS.vy + CS.ay * dt, -VY_DN, VY_UP);
    CS.y += CS.vy * dt;
    CS.x += (Math.sin(CS.psi) * v - Math.cos(CS.psi) * CS.sv) * dt; CS.z += (Math.cos(CS.psi) * v + Math.sin(CS.psi) * CS.sv) * dt;
    CS.y += CS.lift;
    var gh = Math.max(groundAt(V, CS.x, CS.z, true, true) + Math.max(cl[0] * 0.6, ((V.L && V.L.mist) || 0) + 1), fogTopAt(V, CS.x, CS.z) + 1);
    if (CS.y < gh) { CS.y = Math.min(gh, CS.y + PUSH_V * dt); if (CS.vy < 0) CS.vy = 0; if (CS.ay < 0) CS.ay = 0; SIM.fixG++; }
    pushOut(V);
    var ceil = Math.max(groundAt(V, CS.x, CS.z, false) + cl[2], fogTopAt(V, CS.x, CS.z) + 1 + MIST_OVER) + CEIL_OVER;
    if (CS.y > ceil) { CS.y = Math.max(ceil, CS.y - PUSH_V * dt); if (CS.vy > 0) CS.vy = 0; if (CS.ay > 0) CS.ay = 0; SIM.fixC++; }
    directorStep(t);
    climateLight(V);
    if (DEVMODE && DEVTRACE) devTrace(V);
    return true;
  }

