  /* ---------------- the paper: every bird a 3D cut-paper body, posed by its own flight (birds3d) ---------------- */

  /* Each bird is the faceted M flown by the measured wing: posed every frame along its way through the air, banked as
     it turns, or standing on its perch; lit by the world's light; drawn by one instanced pass after the composite. */
  var LB = LABBIRD(window.FACETFORM, window.FACETPOSE, window.WINGMODEL, window.WINGMODEL_DATA), BW = BIRDWING(LB, window.WINGMODEL_DATA), FP = LB.P, FP2 = LB.flexPose(), NP = FP.NP, KMD = window.WINGMODEL_DATA.kinds;
  var NV = 46, NFAC = 30, P16MAP = window.FACETFORM.kinds.gull.p16, CHAIN = window.FACETFORM.kinds.gull.chain;   // (every kind's: the 16 points' vertices, -1 the body point; the leading edge's M)

  /* the glide with its load (the wing model's, no trims) */
  var ZTRIM = [0, 0, 0, 0, 0, 0, 1, 1, 1], GS0 = { flap: 0, ph: 0, k: 1, D: 0.5, a: 0, e: 0 }, GLW = { kind: 'gull', trim: ZTRIM }, GB3 = new Float64Array(3);
  function glide22(kind, out) { GLW.kind = kind; GLW.trim = ZTRIM; BW.poseS(GLW, GS0, 0, out, GB3); return out; }
  var MODEL_K = 1.19;          // the drawn model's span on its ink span (the glide seen from below and behind looks 0.64-0.75 of its span): paths and MPU unchanged
  var SPECK = 2;               // device px of span: under it a bird's wings and light are made one frame in four (drawPaper)
  var HOLD_POSE = [3, 8];      // device px of span: below 8 the beat's swing eases into the held glide, held in full at 3 (a speck holds its glide); from 8 px the measured beat in full, so a 1440 px desktop's birds (10-25 px) beat their whole stroke
  var TONE_T = 0.4;            // s: the bird's one tone eased (never a blink)
  var GLOW_ENC = 0.72, HALO_A = 0.14, HALO_E = [3, 2];   // night: the paper's own light (as encoded), the halo's strength and e-folding (CSS px: a desktop, a phone)
  var AOA = [1.5, 1];          // deg: the body's angle to its way through the air gliding, flapping (the body all but along its way, the wing's own incidence carrying the rest)
  var FILTER = [1, 1.5];       // device px: the edge's filter for a bird of 24 px and more, and for a speck of 4 and less

  /* ---------------- the pose: every bird, in the air or on a perch ---------------- */
  /* In the air its body lies along its way through the air (no sideslip), rolled by its own bank (the integrator's: the
     bank that turns it), pitched by its climb and its angle of attack, in the flare pitched up toward upright. Its
     wings: the measured wing at its own age (the schedule's bouts and glides), or the beats it is making now (the
     strong beats after a take-off or a click; the beats down into an approach), the glide set into the flare's brakes.
     On a perch it stands in the perch's frame (the camera's: the ledge is on the window), yawed and pitched as it
     stands, its feet on the ink (the rest rule, solved every frame from where the perch is drawn). A change from one
     to the other blends from the attitude last drawn (BLEND_T s): nothing snaps */
  var WO = { swing: 1 }, VV = [0, 0, 0], BLEND_T = [0.3, 0.35];
  var GP22 = new Float64Array(22), GT1 = new Float64Array(22), GT2 = new Float64Array(22), GOPT = { k: 1, D: undefined }, GBODY = new Float64Array(3), GMEAN = {};
  function smoothK(a, b, x) { return ease((x - a) / (b - a)); }
  function gmix(o, a, b, w) { for (var i = 0; i < 22; i++) o[i] = a[i] + (b[i] - a[i]) * w; return o; }
  function gbeat(kind, ph, k, out) { GOPT.k = k; GOPT.D = undefined; LB.cycle(kind, ph - Math.floor(ph), GOPT, out, GBODY); return out; }
  /* the perching kinds' mean beat, and the name's ledges, made at the boot (never in a landing's flare) */
  function prebuild() { for (var k in KINDS) if (KINDS[k].perch && FP.kinds[k] && KMD[k]) gmean(k); nameLedges(); }
  function gmean(kind) { if (GMEAN[kind]) return GMEAN[kind]; var M = FP.pose(), T = FP.pose(); for (var i = 0; i < 120; i++) { gbeat(kind, i / 120, 1, T); for (var j = 0; j < 22; j++) M[j] += T[j] / 120; } return (GMEAN[kind] = M); }
  var WIND_ON = true, WINDV = [0, 0, 0];
  function windNow() { if (WIND_ON && HOST.wind && !FORCED) HOST.wind(WINDV); else WINDV[0] = WINDV[1] = WINDV[2] = 0; return WINDV; }
  /* the basis now (forward, left, up: 9 numbers, A) into s.B, blended from the last one drawn while a change is fresh */
  function basis(s, A) {
    var B = s.B, u = s.bT0 >= 0 ? clamp((TD - s.bT0) / s.bTT, 0, 1) : 1;
    if (u < 1 && s.bFrom) {
      var w = ease(u), F0 = s.bFrom;
      ortho(B, F0[0] + (A[0] - F0[0]) * w, F0[1] + (A[1] - F0[1]) * w, F0[2] + (A[2] - F0[2]) * w, F0[6] + (A[6] - F0[6]) * w, F0[7] + (A[7] - F0[7]) * w, F0[8] + (A[8] - F0[8]) * w);
    } else B.set(A);
  }
  /* forward made unit, up made square to it and unit, left their cross: into o (9 numbers) */
  function ortho(o, fx, fy, fz, zx, zy, zz) {
    var fl = Math.sqrt(fx * fx + fy * fy + fz * fz) || 1; fx /= fl; fy /= fl; fz /= fl;
    var dz = zx * fx + zy * fy + zz * fz; zx -= dz * fx; zy -= dz * fy; zz -= dz * fz; var zl = Math.sqrt(zx * zx + zy * zy + zz * zz) || 1; zx /= zl; zy /= zl; zz /= zl;
    o[0] = fx; o[1] = fy; o[2] = fz; o[3] = zy * fz - zz * fy; o[4] = zz * fx - zx * fz; o[5] = zx * fy - zy * fx; o[6] = zx; o[7] = zy; o[8] = zz;
  }
  /* a change of state: blend from the last drawn basis */
  function blendFrom(s, T) { if (!s || !s.B) return; if (!s.bFrom) s.bFrom = new Float64Array(9); s.bFrom.set(s.B); s.bT0 = TD; s.bTT = T; }
  /* the wings in the air: the schedule's, or the beats it makes now (a burst: the first the biggest, about a fifth
     quicker than its level beat) */
  function wingsAir(b, s, rest) {
    var kind = s.kind, w0 = b.w, swing = smoothK(HOLD_POSE[0], HOLD_POSE[1], s.spanPx || 20), WS0 = null;
    WO.swing = swing; WO.rough = 0;
    var f = (w0 && w0.f) || 3, bu = b.burst;
    if (bu && !rest) {
      var ub = Math.max(0, TD - bu.t0), nb = ub * f * 1.2;
      if (nb < bu.n) { gbeat(kind, nb, 1.3 - 0.18 * Math.min(1, nb / bu.n), s.P22); nob(s, 1); return; }
      b.burst = null;
      if (w0 && w0.wing && !b.wOff && b.st === 'fly') {   // (the schedule takes the burst's phase on, BW.skip: no half-beat at the handover, only the beat's size eased over XF_T)
        var pg = BW.psiAt(w0.wing, AD) - nb; BW.skip(w0.wing, (pg - Math.floor(pg)) / f);
        for (var it = 0; it < 3; it++) { pg = BW.psiAt(w0.wing, AD) - nb; BW.skip(w0.wing, (pg - Math.round(pg)) / f); }   // (again at the schedule's own rate, three times: inside a bout its phase runs at f only on average, so one step left up to 0.028 cycle)
        s.buE = TD;
      }
    }
    if (b.st === 'appr' && b.flapA !== undefined && !rest) {   // (down into the approach with strong beats, up into the perch gliding)
      if (b.flapA > 0) { gbeat(kind, AD * f * 1.1, 1.15, s.P22); nob(s, 1); return; }
      glide22(kind, s.P22); gmix(s.P22, s.P22, PERCH.poses.raise, (b.faUp || 0) + (1 - (b.faUp || 0)) * 0.25 * smoothK(0.45, 1, b.P && b.P.d0 ? 1 - Math.min(1, dist3(b.p, b.P.at) / b.P.d0) : 0)); nob(s, 0); return;
    }
    if (b.st === 'land') {   // (the flare: wings open and a little forward, braking with the hands, the feet out)
      var u = flareAt(b), GL = glide22(kind, GT2);
      gmix(GT1, GL, PERCH.poses.flare, smoothK(0, 0.5, u)); if (u > PFOLD) gmix(GT1, GT1, foldOf(kind), smoothK(PFOLD, 1, u));   // (the wings folded over the flare's last 0.15 s, from its pose, never the glide's: it touches down already seated (the hub, 2026-12-10 19:58Z), no settle on the perch)
      gbeat(kind, f * 1.45 * Math.max(0, TD - b.P.tl) + (b.P.ph0 || 0), 0.9, GP22); var M = gmean(kind), wb = 0.45 * (1 - smoothK(0, 0.2, TD - b.P.tl));   // (no beat once the flare begins (the hub, 2026-12-10 16:48Z): the approach's stroke finished over 0.2 s, then a glide into the touch, braking with the hands; beating on, its up-strokes drew a landing at 32 % of its glide)   // (from the approach's beat's phase: a beat taken on at its own phase, not averaged with the opposite one in the hand-over (a gull beating up into its perch drew 37% of its glide's area: the by-eye review, 3a))
      for (var j = 0; j < 22; j++) s.P22[j] = GT1[j] + wb * (GP22[j] - M[j]);
      nob(s, wb); return;
    }
    if (w0 && w0.wing && !b.wOff) { WS0 = BW.state(w0.wing, AD, s.WSD); BW.poseS(w0.wing, WS0, AD, s.P22, s.B3, WO);
      if (s.buE >= 0) { var ux = (TD - s.buE) / XF_T; if (ux >= 1) s.buE = -1; else {   // (out of a burst: the burst's beat at the schedule's own phase, eased into the schedule's)
        var wx = ease(ux); gbeat(kind, WS0.ph, 1.12, GT1); for (var q = 0; q < 22; q++) s.P22[q] = GT1[q] + wx * (s.P22[q] - GT1[q]); for (q = 0; q < 3; q++) s.B3[q] *= wx;
        s.flapW = 1 + wx * (WS0.e * swing - 1); return; } } }   // (the wing as it is at the frame's own time)   // (a speck that works out no wing holds its glide)
    else { glide22(kind, s.P22); nob(s, 0); return; }
    s.flapW = WS0.e * swing;
  }
  /* (the hub, 2026-12-11 18:53Z) a gull banked with its wings near the eye's ray draws its rolled pair seen along its length:
     a stroke span x sin(bank) tall (1920x1080 +6.5 seed 7 before its flare, banked 25-36 deg, its wings 17-30 deg off the ray:
     50 px). So its bank is drawn no steeper than RAY_BANK while its wings lie within RAY_NEAR deg of the ray (wholly within
     RAY_FULL); a shallower bank drawn as it is, the flight's own bank and its way unchanged, the land phase as it banks (the
     share eased out over its first XF_T s, never a step at the switch: the 144 Hz form test). The share by how near: 0 to 1 */
  var RAY_NEAR = 35, RAY_FULL = 15, RAY_BANK = 15 * DEG;
  function rayBank(b, C, p, lx, lz) {
    var e = b.st === 'land' ? 1 - smoothK(0, XF_T, TD - (b.P ? b.P.tl : TD)) : 1; if (!(e > 0)) return 0;
    var rx = p[0] - C.pos[0], ry = p[1] - C.pos[1], rz = p[2] - C.pos[2], rl = Math.sqrt(rx * rx + ry * ry + rz * rz) || 1;
    return e * (1 - smoothK(RAY_FULL, RAY_NEAR, Math.acos(Math.min(1, Math.abs(lx * rx + lz * rz) / rl)) / DEG));
  }
  /* (the hub, 2026-12-11 21:29Z: (p2a)) the flat pair's line on the window leaning steeply in an approach turn: a slash (2560x1440
     -6.5 seed 8, 110 px; 1920x1080 -6.5 seed 6, 83). How far it leans is the drawn bank and the view's own tilt together, so a cap
     on the bank alone can tilt it up as well as down (414x896 +6.5 seed 1). So the lean is taken from the drawing's own basis: its
     rolled lateral axis projected: into LN its angle from level on the window (deg) and its length over a metre's there (1 square to
     the eye's ray, 0 along it); false behind the eye */
  var LQ = { x: 0, y: 0, z: 0, n: 0 }, LQ2 = { x: 0, y: 0, z: 0, n: 0 }, LN = [0, 0], LEAN_MAX = 30, LEAN_OFF = 38, LEAN_RAY = [0.45, 0.6];
  function leanOf(p, C, rr, lx, lz, bzx, bzy, bzz) {
    var cr = Math.cos(rr), sr = Math.sin(rr), ax = lx * cr + bzx * sr, ay = bzy * sr, az = lz * cr + bzz * sr;
    projReal(p[0], p[1], p[2], C, LQ); projReal(p[0] + ax, p[1] + ay, p[2] + az, C, LQ2); if (!(LQ.z > 0.5 && LQ2.z > 0.5)) return false;
    var dx = LQ2.x - LQ.x, dy = LQ2.y - LQ.y; LN[0] = Math.atan2(Math.abs(dy), Math.abs(dx)) / DEG; LN[1] = Math.sqrt(dx * dx + dy * dy) * VW.tanX * LQ.z / (W / 2);
    return true;
  }
  /* the bank drawn so that line leans no more than LEAN_MAX: toward level only as far as needed (bisected), never past it. Eased
     out, so the drawing never steps (the 60-240 Hz form tests): as the line drawn level leans from LEAN_MAX to LEAN_OFF (that lean
     is the view's, not the bank's: 820x1180 +6.5 seed 1), and as the wings come near the eye's ray (LEAN_RAY, the line short:
     rayBank's). The approach only, eased in over its first XF_T s and out over the land phase's first; the flight's own bank and
     its way unchanged */
  function leanBank(b, C, p, rr, lx, lz, bzx, bzy, bzz) {
    var k = b.st === 'appr' && b.P ? smoothK(0, XF_T, TD - b.P.t0) : b.st === 'land' && b.P ? 1 - smoothK(0, XF_T, TD - b.P.tl) : 0;
    if (!(k > 0) || !rr) return rr;
    if (!leanOf(p, C, rr, lx, lz, bzx, bzy, bzz) || !(LN[0] > LEAN_MAX) || !leanOf(p, C, 0, lx, lz, bzx, bzy, bzz)) return rr;
    k *= (1 - smoothK(LEAN_MAX, LEAN_OFF, LN[0])) * smoothK(LEAN_RAY[0], LEAN_RAY[1], LN[1]); if (!(k > 0)) return rr;
    var lo = 0, hi = 1; for (var it = 0; it < 12; it++) { var mid = 0.5 * (lo + hi); if (leanOf(p, C, rr * mid, lx, lz, bzx, bzy, bzz) && LN[0] <= LEAN_MAX) lo = mid; else hi = mid; }
    return rr + k * (rr * lo - rr);
  }
  /* no glide's bank (B3) and the wings' share of a beat, w */
  function nob(s, w) { s.B3[0] = s.B3[1] = s.B3[2] = 0; s.flapW = w; }
  /* a change of what the wings are doing (a burst begun or ended, the approach's beats and glide, the flare, the perch,
     the leap): the pose carried over from the one last drawn, eased into the new one over XF_T s, never a snap */
  var XF_T = 0.22, XF_V = 0.06;
  function wingKey(b) { var k = b.st === 'fly' ? 1 : b.st === 'appr' ? 2 : b.st === 'round' ? 3 : b.st === 'land' ? 4 : 5; k = k * 8 + (b.burst ? 4 : 0) + (b.st === 'appr' ? (b.flapA === 1 ? 2 : b.flapA === 0 ? 1 : 0) : 0); return k; }   // (not the leave: perchPose eases into its opening itself)
  function wingXF(b, s) {
    var k = wingKey(b), i;
    if (s.xKey >= 0 && k !== s.xKey && s.buE !== TD) { s.XF22.set(s.LP22); s.XV22.set(s.LV22); s.XB3.set(s.LB3); s.xFW = s.lFW; s.xT0 = TD; s.xT1 = s.lT; var uq = b.st === 'perch' && (s.xKey >> 3) === 4 ? flareU(b, s.lT) : -1; s.xTq = uq >= PFOLD ? uq : -1; }
    s.xKey = k;
    if (s.xT0 >= 0) { var u = Math.max(0, TD - s.xT0) / XF_T; if (u >= 1) s.xT0 = -1; else { var w = ease(u), g = XF_V * (1 - Math.exp(-Math.max(0, TD - s.xT1) / XF_V)); var F = s.xTq >= 0 ? foldOf(s.kind) : null, dq = F ? 1 - smoothK(PFOLD, 1, Math.min(1, s.xTq)) : 0, kq = dq > 1e-9 ? (1 - smoothK(PFOLD, 1, Math.min(1, flareU(b, TD)))) / dq : 0; for (i = 0; i < 22; i++) { var o = F ? F[i] + (s.XF22[i] - F[i]) * kq : s.XF22[i] + s.XV22[i] * g; s.P22[i] = o + (s.P22[i] - o) * w; } for (i = 0; i < 3; i++) s.B3[i] = s.XB3[i] + (s.B3[i] - s.XB3[i]) * w; s.flapW = s.xFW + ((s.flapW || 0) - s.xFW) * w; } }   // (the pose, the glide's bank and the wings' angle of attack, all three)   // (from the old pose still moving as it was, its speed dying away over XF_V s: no stop at the change)
    var dl = TD - s.lT; for (i = 0; i < 22; i++) { s.LV22[i] = dl > 0 && dl < 0.1 ? (s.P22[i] - s.LP22[i]) / dl : 0; s.LP22[i] = s.P22[i]; } s.lT = TD; for (i = 0; i < 3; i++) s.LB3[i] = s.B3[i]; s.lFW = s.flapW || 0;
  }
  /* onto the perch from the flare's fold-in: its own curve carried on to its end (its kind's fold, at rest: the fold-in's
     smoothK ends still), from its last drawn frame, the fold's last few degrees still moving fast (500 deg/s at the
     touch). Carried on along that frame's speed, its wings swung 17 deg past the fold, the arms to -105, over the first
     0.15 s down; stopped dead there, or set on the fold at once (a perched frame is drawn at a time up to a step before
     the touch), they kicked the form's step past its bound at 144-240 Hz (2.39x). Only from a frame in the fold-in (an
     early touch, or none: the crossfade as for any change). flareU: the flare's progress at a time, unclamped (flareAt's) */
  function flareU(b, t) { var P = b.P; if (!P || !(P.T > 0)) return -1; var tf = Math.min(PFLARE, P.T); return (t - P.tl - (P.T - tf)) / tf; }
  /* the flare's progress (0 to 1) at the frame's own time: landStep's sum, read at TD (b.flareU is the step's) */
  function flareAt(b) { var P = b.P; if (!P || !(P.T > 0)) return b.flareU || 0; var T = P.T, tf = Math.min(PFLARE, T); return clamp((Math.max(0, TD - P.tl) - (T - tf)) / tf, 0, 1); }
  function dist3(a, c) { var x = a[0] - c[0], y = a[1] - c[1], z = a[2] - c[2]; return Math.sqrt(x * x + y * y + z * z); }
  /* where a bird is at the frame's time: stepped this step, between where it was and is (q of the way back, by the
     loop's own alpha); else (a coarse speck) carried back along its way by bb s */
  var DP = [0, 0, 0];
  function drawnAt(b, q, bb, o) { for (var i = 0; i < 3; i++) o[i] = q > 0 ? b.p[i] - (b.p[i] - b.pp[i]) * q : b.p[i] - b.v[i] * bb; return o; }
  /* a bird in the air, posed: its place now (between the last two steps: back along its way), its basis, its wings */
  function poseFly(b, C, s, rest, back) {
    var i;
    drawnAt(b, QB, back, DP); var px = DP[0], py = DP[1], pz = DP[2];
    for (i = 0; i < 3; i++) VV[i] = b.v[i] - (b.v[i] - b.v0[i]) * QB;   // (its way at the frame's time: between its last two steps)
    var hs = Math.sin(b.psi), hc = Math.cos(b.psi); VV[0] -= WINDV[0]; VV[1] -= WINDV[1]; VV[2] -= WINDV[2]; var va = 1 - VV[0] * hs - VV[2] * hc;   // (through the air: the step's wind (a free bird's own gust left out: at an approach's start it would step the attitude by the gust)
    if (va > 0) { VV[0] += va * hs; VV[2] += va * hc; }   // (at least 1 m/s ahead along its heading: a landing slowed below a tail wind drifts back through the air, and drawn along that it swung through straight down, its attitude flipped in a frame)
    var vl = Math.sqrt(VV[0] * VV[0] + VV[1] * VV[1] + VV[2] * VV[2]);
    if (!(vl > 0.3)) { VV[0] = Math.sin(b.psi); VV[1] = 0; VV[2] = Math.cos(b.psi); vl = 1; }
    var fx = VV[0] / vl, fy = VV[1] / vl, fz = VV[2] / vl;
    var lx = fz, lz = -fx, ll = Math.sqrt(lx * lx + lz * lz) || 1; lx /= ll; lz /= ll; var ly = 0;
    var ux = fy * lz - fz * ly, uy = fz * lx - fx * lz, uz = fx * ly - fy * lx;
    if (!s.hold) { wingsAir(b, s, rest); wingXF(b, s); }
    var fu = b.st === 'land' ? flareAt(b) : 0, flare = 80 * smoothK(0, 0.85, fu);
    var aoa = (AOA[0] + (AOA[1] - AOA[0]) * (s.flapW || 0) + flare) * DEG, ca = Math.cos(aoa), sa = Math.sin(aoa);
    var bxx = fx * ca + ux * sa, bxy = fy * ca + uy * sa, bxz = fz * ca + uz * sa;
    var bzx = ux * ca - fx * sa, bzy = uy * ca - fy * sa, bzz = uz * ca - fz * sa;
    var rr = -(b.phi - (b.phi - b.phi0) * QB) * (1 - fu) - (b.tum - (b.tum - b.tum0) * QB), rk = rayBank(b, C, DP, lx, lz); if (rk > 0 && Math.abs(rr) > RAY_BANK) rr = Math.sign(rr) * (Math.abs(rr) - rk * (Math.abs(rr) - RAY_BANK)); rr = leanBank(b, C, DP, rr, lx, lz, bzx, bzy, bzz); var cr = Math.cos(rr), sr = Math.sin(rr);
    var O = BX9;
    O[0] = bxx; O[1] = bxy; O[2] = bxz; O[3] = lx * cr + bzx * sr; O[4] = ly * cr + bzy * sr; O[5] = lz * cr + bzz * sr;
    O[6] = bzx * cr - lx * sr; O[7] = bzy * cr - ly * sr; O[8] = bzz * cr - lz * sr;
    /* the landing: its attitude eased over the flare into the perched one it will stand in (the touch's yaw decided at
       the last leg's start); the take-off: out of the perched one it stood in over its first LVT s (264 toAir; the hub's audit,
       2026-11-30: it spun 80 deg in a step). Each by way of the yaw turned between its heading's and the perched one
       (any way round: a blend straight between two facing far apart flips through a degenerate frame) */
    var wl = 0, yT = 0, pT = PERCH.pitch, hx = fx, hz = fz;
    if (b.st === 'land' && b.P && b.P.landYaw) { wl = smoothK(0, 1, fu); yT = b.P.yaw; pT = ptNow(b.P, TD); }
    else if ((b.st === 'fly' || b.st === 'appr') && TD - b.lvT < LVT) { wl = 1 - smoothK(0, LVT, TD - b.lvT); yT = b.lvY; pT = b.lvP; hx = Math.sin(b.psi); hz = Math.cos(b.psi); }   // (its heading, not its way through the air: the leap is mostly up)   // (and on an approach begun inside it: a bird off on a wish or to a flock can pick its next ledge 0.2 s up, and the ease cut there snapped its form 11-30x the 240 Hz bound on a phone, the hub's audit of 2026-12-03)
    {
      var lk = b.st === 'land' ? -1 : b.lvT; if (!(wl > 0) || s.lyK !== lk) s.lyOn = false; s.lyK = lk; s.ptY = pT; s.roY = 0;   // (the pitch its body is drawn at: 235's beak, level in the air; awake in the air)   // (one blend's way round: a landing's, or a take-off's (its lvT), never carried from the one to the other over a perch, drawn elsewhere)
      if (wl > 0) {
        var y0 = Math.atan2(hx * C.r[0] + hz * C.r[2], hx * C.f[0] + hz * C.f[2]);
        var dy = angDiff(yT * DEG, y0); if (s.lyOn && Math.abs(dy - s.lyW) > Math.PI) dy += dy < s.lyW ? TAU : -TAU; s.lyW = dy; s.lyOn = true;   // (the way round kept from drawing to drawing: by the shorter way alone, a flight heading passing behind the perched yaw (180 deg apart) turned the blend the other way round in a frame, the bird drawn mirrored: 1.25x the 60 Hz bound and 16x at 240 Hz, a landing on the pointer, B2)
        perchBasis(C, (y0 + dy * wl) / DEG, pT * DEG, 0, PB9);
        ortho(O, O[0] + (PB9[0] - O[0]) * wl, O[1] + (PB9[1] - O[1]) * wl, O[2] + (PB9[2] - O[2]) * wl, O[6] + (PB9[6] - O[6]) * wl, O[7] + (PB9[7] - O[7]) * wl, O[8] + (PB9[8] - O[8]) * wl);
      }
    }
    basis(s, O);
    place(b, s, C, px, py, pz);
    return true;
  }
  /* the 46 vertices from its pose, scaled to its size, turned by its basis, from the camera; the 16 points beside them */
  function place(b, s, C, px, py, pz) {
    var V = s.V46, F = s.F46;
    if (!sameFlex(s)) LB.flexOf(s.kind, s.P22, F);
    for (var i = 0; i < 3 * NV; i++) V[i] = F[i];
    LB.bodyOn(NV, s.B3, V);
    s.flat = b.st === 'land' ? 0.9 * smoothK(0.5, 1, flareAt(b)) : TD - b.lvT < LVT ? 0.9 * (1 - smoothK(0, LVT, TD - b.lvT)) : 0;   // (into the perched flattening over the flare; out of it over a take-off's first LVT s)
    placeAt(b, s, C, px, py, pz, V);
  }
  /* the pose the flexing form (F46) was last made from: the same kind and pose (a speck holds its glide: HOLD_POSE)
     make the same form, so it is kept; the body's heave, surge and bank go on it afresh each frame (LB.geom's sums) */
  function sameFlex(s) {
    var P = s.P22, G = s.G22, i, same = s.gKind === s.kind;
    for (i = 0; i < 22 && same; i++) same = G[i] === P[i];
    if (same) return true;
    G.set(P);
    s.gKind = s.kind;
    return false;
  }
  /* ... the same geometry V moved to (px, py, pz): the rest rule's tries rebuild nothing */
  function placeAt(b, s, C, px, py, pz, V) {
    var i, sp = b.sz, B = s.B, q = s.flat || 0, g = s.bodyG = bodyGrow(b, s), wq = g * (1 - (b.st === 'perch' && s.wOut || 0)), bd = wq > 0 ? bodyNow(s) : null;   // (its body grown: its folded folded wings laid round it, 235 wingWrap; let off it as they stretch)
    var ox = px - C.pos[0], oy = py - C.pos[1], oz = pz - C.pos[2], X = s.X46;
    if (bd) { var bz = ox * C.f[0] + oy * C.f[1] + oz * C.f[2]; PEN_IN = s.floorPx > 0 && bz > 0.5 && VW.tanX > 0 ? 0.5 * s.floorPx * bz * VW.tanX / (sp * VW.outW / 2) : 0; }   // (its pen's half width in its own units here: 235 PEN_IN)
    s.V0[0] = V[0]; s.V0[1] = V[1]; s.V0[2] = V[2];
    /* (perched, and into it over the flare: s.flat) its depth along the view drawn at a tenth about its shoulder (the
       wings' root, vertex 0), as seen, nothing: a bird is near flat at its distance, so at any yaw its form is its own,
       not the perspective's (the owner, 2026-11-30: "Shouldn't they be 360°"; drawn whole, a three-quarter bird low on a
       phone hung its tips 9.6 px lower; footWin draws its feet so too) */
    var d0 = B[0] * C.f[0] + B[1] * C.f[1] + B[2] * C.f[2], d1 = B[3] * C.f[0] + B[4] * C.f[1] + B[5] * C.f[2], d2 = B[6] * C.f[0] + B[7] * C.f[1] + B[8] * C.f[2];
    for (i = 0; i < NV; i++) {
      var vx = V[3 * i], vy = V[3 * i + 1], vz = V[3 * i + 2];
      if (bd) { wingWrap(bd, i, vx, vy, vz, wq, WO3); vx = WO3[0]; vy = WO3[1]; vz = WO3[2]; if (s.SV) { shellAt(bd, vx); s.SV[i] = vy * d1 + (vz - SQ3[0]) * d2; } }
      var x = vx * sp, y = vy * sp, z = vz * sp, e = q * ((vx - V[0]) * d0 + (vy - V[1]) * d1 + (vz - V[2]) * d2) * sp;
      x -= e * d0; y -= e * d1; z -= e * d2;
      X[3 * i] = ox + x * B[0] + y * B[3] + z * B[6]; X[3 * i + 1] = oy + x * B[1] + y * B[4] + z * B[7]; X[3 * i + 2] = oz + x * B[2] + y * B[5] + z * B[8];
    }
    if (bd && s.SV) wingNear(s);
    s.body[0] = ox; s.body[1] = oy; s.body[2] = oz;
    for (i = 0; i < 48; i++) { var vi = P16MAP[(i / 3) | 0]; s.X16[i] = vi < 0 ? s.body[i % 3] : X[3 * vi + i % 3]; }
  }
  /* the perched pose: seated from the touch (the fold came in the flare), its own breath (its own slow noise, never a
     clock's sine), its wings stretched out low or a rouse, a crouch to leave, a hop (a turn or a step) */
  function perchPose(b, s) {
    var P = b.P, Q = PERCH.poses, u = Math.max(0, TD - P.tt);
    var F0 = foldOf(s.kind); for (var i0 = 0; i0 < 22; i0++) s.P22[i0] = F0[i0];   // (perched from the touch: the fold came in the flare)
    var ks = smoothK(0, 0.6, u), j;   /* (the by-eye review, 3b: two birds side by side stood stamped, the one fold and one breath; so each its own pleats'
       spread and its own breath's pace. The seat (2026-12-10) kept only those: each other term of the M's own variation dropped a wingtip under
       its feet or opened a dot of sky, at some yaw; its breath only lifts. Standing (2026-12-25) its two wings meet edge to edge down its
       middle, seen from behind or before, so both take the one spread, and it only closes them: a wing's own, or one opened, drew a seam
       of sky between them, or between a crow's fingers) */
    var sv = -5 * ks * (1 + nz(b.vK + 204)), av = 4 * ks * nz(b.vK + 211);   // (and its arms' own lie, +-4 deg on both alike: with one spread for both wings two neighbours' rows came within 2 %, a crow turning past another's facing one stamp for a look (the by-eye review's bar); it opens no sky (the gull's none, at +-4))
    for (j = 0; j < 2; j++) { s.P22[j * NP + 10] += sv; s.P22[j * NP] += av; }
    var bh = 0.45 * (1 + wave(b.vK + 19, AD / (2.3 * (1 + 0.25 * nz(b.vK + 37)))));   // (its breath moves the hands only, lowering them a little: lifting the arms too deepened the seat's V (2026-12-10), and standing (2026-12-25) a lift of the hands drew them apart down its middle, from before a slit of sky up its breast (960x600 seed 1, a gull at yaw 179: 12 px); lowered 0-0.9 deg they meet as folded)
    s.P22[4] -= bh; s.P22[NP + 4] -= bh;
    var A = P.act; s.wOut = 0;
    if (A) {
      var ua = (TD - A.t0) / A.T, wa = Math.sin(Math.PI * clamp(ua, 0, 1));
      if (A.k === 'wings') { var ws = 0.7 * ease(1.4 * wa); s.wOut = ws / 0.7; /* (its wings out of the fold, off its body: placeAt, 235 wingWrap) */ for (j = 0; j < 2; j++) { s.P22[j * NP] += (Q.stretch[j * NP] - s.P22[j * NP]) * ws; s.P22[j * NP + 3] += (Q.stretch[j * NP + 3] - s.P22[j * NP + 3]) * ws; } }   // (both wings let down from the shoulders and out a little, and folded again: its arms alone, its hands and pleats as folded, so it opens no seam of sky at any point of it, nor a crow's fingers (seated, raised, from the side they stood up as two thin strokes))
      else { var sk = -6 * wa * (1 - Math.cos(TAU * 1.5 * ua * A.T)); s.P22[10] += sk; s.P22[NP + 10] += sk; }   // (a rouse: a slow shake (1.5 Hz, drawn under 4 Hz) of its folded pleats, both wings together and only closing them (opened, or each its own way, a seam of sky down its middle: 230 perchPose's spread), the arms still (seated, its arms shaken up stood a thin stroke end on, down dropped its wings under its feet), never a flicker (a real one is 10+ Hz, at a few px glitter))
    }
    nob(s, 0);
  }
  /* the perched pose's scratch; tilt turns a vector by the perch's elevation (PERCH.el, in TCE/TSE) about the camera's right */
  var RQ = [0, 0, 0], PFD = [0, 0], F0V = [0, 0, 0], L0V = [0, 0, 0], U0V = [0, 0, 0], TCE = 1, TSE = 0;
  function tilt(C, v0, v1, v2, o, j) { var a = v0 * C.u[0] + v1 * C.u[1] + v2 * C.u[2], bb = v0 * C.f[0] + v1 * C.f[1] + v2 * C.f[2], c = v0 * C.r[0] + v1 * C.r[1] + v2 * C.r[2], a2 = a * TCE + bb * TSE, b2 = bb * TCE - a * TSE; for (var i = 0; i < 3; i++) o[j + i] = C.r[i] * c + C.u[i] * a2 + C.f[i] * b2; }
  /* the rest rule (the owner, 2026-12-25: "part of body below where they land"): its feet, a point of its own form
     (FOOT_K of the way from its shoulder to its tail's end in its perched pose: the same point whatever its wings do, a
     breath, a rouse, the stretch or the crouch, so none of them lifts or drops it), on the surface at the perch's foot (a
     letter's ink under it, or the tip), its body over and beside them as its basis draws it: two fifths of its height
     below the ink, the belly and the tail behind the letter as a wire passes before a bird. Solved on the window: into
     RX its body's place beside its feet (CSS px across), returned its height over them (CSS px up) */
  var FOOTB = {}, RX = 0, FTW = [0, 0];
  function footOf(kind, fk) {   // (cached by kind, then a scan of its few shares: no key made a call)
    if (fk === undefined) fk = FOOT_K; var A = FOOTB[kind] || (FOOTB[kind] = []), f, g, i;
    for (i = 0; i < A.length; i += 2) if (A[i] === fk) return A[i + 1];
    g = touchGeom(kind); f = new Float64Array(3); for (i = 0; i < 3; i++) f[i] = g[i] + fk * (0.5 * (g[48 + i] + g[87 + i]) - g[i]); A.push(fk, f); return f;
  }   // (fk: its perch's, 260 FOOT_TOP on the small text)   // (the tail's end: the two tips, vertices 16 and 29)
  /* its feet on the window (o: CSS px) with its body at the world point p, on its basis and depth's flattening (placeAt's) */
  function footWin(b, s, C, p, o) {
    var F = footOf(s.kind, b.P ? b.P.fk : FOOT_K), B = s.B, q = s.flat || 0, sp = b.sz, i;
    var d0 = B[0] * C.f[0] + B[1] * C.f[1] + B[2] * C.f[2], d1 = B[3] * C.f[0] + B[4] * C.f[1] + B[5] * C.f[2], d2 = B[6] * C.f[0] + B[7] * C.f[1] + B[8] * C.f[2], e = q * (F[0] * d0 + F[1] * d1 + F[2] * d2);
    var x = (F[0] - e * d0) * sp, y = (F[1] - e * d1) * sp, z = (F[2] - e * d2) * sp;
    for (i = 0; i < 3; i++) RQ2[i] = p[i] - C.pos[i] + x * B[i] + y * B[3 + i] + z * B[6 + i];
    var zc = RQ2[0] * C.f[0] + RQ2[1] * C.f[1] + RQ2[2] * C.f[2];
    o[0] = W / 2 + (RQ2[0] * C.r[0] + RQ2[1] * C.r[1] + RQ2[2] * C.r[2]) / zc * (W / 2) / VW.tanX; o[1] = H / 2 - (RQ2[0] * C.u[0] + RQ2[1] * C.u[1] + RQ2[2] * C.u[2]) / zc / VW.tanY * (H / 2);
  }
  var RQ2 = [0, 0, 0];
  function restSolve(b, C, s, fxp, fyp, lift, V) {
    if (!V) { LB.geom(s.kind, s.P22, s.B3, s.V46, 'this'); V = s.V46; }
    var P = b.P, sp = perchSpan(b, P.k), up = P.rest || 0.42 * sp, rx = P.rx || 0, ty = fyp - lift * sp;
    for (var it = 0; it < 4; it++) {
      rayAt(C, fxp + rx, ty - up, P.D, RQ); footWin(b, s, C, RQ, FTW);
      var ex = FTW[0] - fxp, ey = FTW[1] - ty; rx -= ex; up += ey;
      if (Math.abs(ex) < 0.01 && Math.abs(ey) < 0.01) break;
    }
    rayAt(C, fxp + rx, ty - up, P.D, RQ); placeAt(b, s, C, RQ[0], RQ[1], RQ[2], V);
    RX = rx; return up;
  }
  /* where its rest will be at the touch: the touch pose on the perched basis it will stand in, solved in the step (at
     the approach's start and again at the last leg's, its yaw decided then), never from what was drawn: the landing
     closes on that, so the touch is where its feet are */
  var TOUCHG = {}, ZERO3 = new Float64Array(3);
  /* the touch pose's geometry, a kind's own (the same every landing) */
  function touchGeom(kind) { var g = TOUCHG[kind]; if (!g) { g = TOUCHG[kind] = new Float64Array(3 * NV); LB.geom(kind, foldOf(kind), ZERO3, g, 'this'); } return g; }   // (the pose it touches down in: perched)
  var PRB = null;
  /* a scratch bird record for a rest solved ahead (the touch's, a turn's end): its kind's form on a basis of its own */
  function prb(b) {
    if (!PRB) PRB = { kind: 'gull', B: new Float64Array(9), V46: new Float64Array(3 * NV), X46: new Float64Array(3 * NV), X16: new Float64Array(48), body: new Float64Array(3), B3: new Float64Array(3), flat: 0.9, V0: new Float64Array(3), bodyG: 0, BT: new Float32Array(56), headY: 0 };
    PRB.kind = FP.kinds[b.kind] && KMD[b.kind] ? b.kind : 'gull'; return PRB;
  }
  function landRest(b, C) {
    var P = b.P; perchFoot(P, PFD); if (!(PFD[0] === PFD[0])) return;
    var R = prb(b); perchBasis(C, P.yaw, ptNow(P, t) * DEG, 0, R.B);
    P.rest = null; P.rx = 0; P.rest = restSolve(b, C, R, PFD[0], PFD[1], 0, touchGeom(R.kind)); P.rx = RX;
  }
  /* (the hub, 2026-12-10 12:00Z: clear of the strokes, read as drawn) a facing on the name it may rest in: its settled form
     drawn at that yaw on its ledge leaves no point in a stroke above its feet; else the nearest that does, 15 deg a step
     either way (side on, a gull on the o stood its front 11 px into the h's stroke beside it, 390x844) */
  function inkPts(b, C, y) {
    var P = b.P, R = prb(b), nm = nameMap(), I = nameInk(), k2 = (W / 2) / VW.tanX, n = 0, i, m = 0.06 * perchSpan(b, P.k);
    perchFoot(P, PFD); if (!nm || !(PFD[0] === PFD[0])) return 0;
    perchBasis(C, y, ptNow(P, t) * DEG, 0, R.B); restSolve(b, C, R, PFD[0], PFD[1], 0, touchGeom(R.kind));
    for (i = 0; i < NV; i++) {
      var X = R.X46[3 * i], Y = R.X46[3 * i + 1], Z = R.X46[3 * i + 2], zc = X * C.f[0] + Y * C.f[1] + Z * C.f[2];
      var sx = W / 2 + (X * C.r[0] + Y * C.r[1] + Z * C.r[2]) / zc * k2, sy = H / 2 - (X * C.u[0] + Y * C.u[1] + Z * C.u[2]) / zc / VW.tanY * (H / 2);
      if (sy > PFD[1] - 2) continue;
      for (var e = 0; e < 6; e++) if (inkAt(nm, I, sx + (e % 3 - 1) * m, sy - (e / 3 | 0) * m)) { n++; break; }   // (a margin beside and above each point, never below onto its own stroke: its own pleats' spread and breath, 230 perchPose, are not in the seat)
    }
    return n;
  }
  function inkAt(nm, I, x, y) {   // (a point of the window in the name's ink)
    var u = (y - nm[1]) / nm[2], c = I[Math.floor((x - nm[0]) / nm[2] / PERCH_INK.col)], j;
    if (!c || u < 0 || u >= PERCH_INK.h) return false;
    for (j = 0; j < c.length; j++) if (u >= c[j][0] && u < c[j][1]) return false;
    return true;
  }
  function roomYaw(b, C, y) {
    if (!b.P || b.P.kind !== 'name') return y;
    var best = y, bn = 1e9, k, c, n;
    for (k = 0; k < 25 && bn; k++) { c = k ? apartYaw(b, y + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 15) : y; n = inkPts(b, C, c); if (n < bn) { bn = n; best = c; } }
    return best;
  }
  /* a bird on its perch, posed in the camera's frame at the perch's depth, its feet on the ink (on the tip: on the
     tip), solved every frame from where the perch is drawn and its basis as drawn: a turn, a hop or a walk carries its
     body with its feet, nothing eased after them (its feet a point of its own form: no support found or lost) */
  function posePerch(b, C, s) {
    var P = b.P;
    perchFoot(P, PFD); if (!(PFD[0] === PFD[0])) return false;
    if (P.kind === 'pointer' && QB > 0) { PFD[0] -= (PW.fx - PW.qx) * QB; PFD[1] -= (PW.fy - PW.qy) * QB; }   // (on the pointer: its tip at the frame's time, back toward the last step's read; the step's alone stood still and jumped, 2.69x the body bound at 144 Hz)
    var wh = P.hop || 0;
    if (P.walk && TD >= P.walk.t0 && P.kind !== 'pointer') { walkAt(P, TD, WKA); var Lw = ledges()[P.li], yw = surfY(Lw.pts, WKA[0]); PFD[0] = WKA[0]; if (yw === yw) PFD[1] = yw; wh = WKA[1]; }   // (a walk's foot and hop at the frame's own time)
    perchPose(b, s); wingXF(b, s); s.flat = 0.9; s.roY = roNow(P, TD);   // (its roost's share now: 235 bodyNow)   // (held through the crouch: the perch's own flattening, eased out over the take-off's first LVT s (poseFly))
    var yawNow = P.yaw;
    if (P.yawTo !== undefined && TD - P.yawT < P.yawD) yawNow = P.yaw0 + (P.yawTo - P.yaw0) * ease((TD - P.yawT) / P.yawD);
    var turning = TD - P.yawT < P.yawD && TD >= P.yawT, hopL = Math.max(turning ? (P.hopTurn ? 0.16 : 0.035) * Math.sin(Math.PI * clamp((TD - P.yawT) / P.yawD, 0, 1)) : 0, wh * 0.05);   // (a turn in a walk: the walk's hop kept)
    var L = P.leaving;
    if (L && L.hop0 && !turning) hopL = L.hop0 * 0.05 * (1 - ease((TD - L.t0) / Math.max(L.tc, 1e-3)));   // (a hop it left in: its lift eased out with the crouch)
    var sw = (P.swing || 0) - ((P.swing || 0) - (P.swingP || 0)) * QB, pn = s.ptY = ptNow(P, TD), pt = (pn + 2 * wave(b.vK + 31, AD / 3.7) + sw * 20) * DEG, rl = sw * 0.8;   // (its lean at the frame's time, between the last two steps', as the tip it stands on)
    perchBasis(C, yawNow, pt, rl, PB9);
    basis(s, PB9);
    P.rest = restSolve(b, C, s, PFD[0], PFD[1], hopL); P.rx = RX;   // (and the step's place of it: 262 perchWorld, the leap's start)
    return true;
  }
  /* the perched attitude: its yaw about the camera's up (from facing the camera), its pitch and roll, the eye's tilt. Its up is
     the air's (the owner, 2026-12-25: "upright-ish"), never its ledge's: on a falling stroke it stands as on a level one, as a
     bird on a sagging wire (seated before, it was turned in the window's plane by the ledge's slope, up to 15 deg) */
  var PB9 = new Float64Array(9), BX9 = new Float64Array(9), LVT = 0.8;   // (LVT: a half turn to its heading eased over it turns at most 6 deg a 1/60 s frame)
  function perchBasis(C, yawNow, pt, rl, o) {
    var yw = yawNow * DEG, el = PERCH.el * DEG;
    var cy = Math.cos(yw), sy = Math.sin(yw), i;
    for (i = 0; i < 3; i++) { F0V[i] = C.f[i] * cy + C.r[i] * sy; L0V[i] = -(C.r[i] * cy - C.f[i] * sy); }
    U0V[0] = F0V[1] * L0V[2] - F0V[2] * L0V[1]; U0V[1] = F0V[2] * L0V[0] - F0V[0] * L0V[2]; U0V[2] = F0V[0] * L0V[1] - F0V[1] * L0V[0];
    var cp = Math.cos(pt), spt = Math.sin(pt), cr = Math.cos(rl), sr = Math.sin(rl);
    var fx = F0V[0] * cp + U0V[0] * spt, fy = F0V[1] * cp + U0V[1] * spt, fz = F0V[2] * cp + U0V[2] * spt;
    var ux = U0V[0] * cp - F0V[0] * spt, uy = U0V[1] * cp - F0V[1] * spt, uz = U0V[2] * cp - F0V[2] * spt;
    var lx = L0V[0] * cr + ux * sr, ly = L0V[1] * cr + uy * sr, lz = L0V[2] * cr + uz * sr, zx = ux * cr - L0V[0] * sr, zy = uy * cr - L0V[1] * sr, zz = uz * cr - L0V[2] * sr;
    TCE = Math.cos(el); TSE = Math.sin(el);
    tilt(C, fx, fy, fz, o, 0); tilt(C, lx, ly, lz, o, 3); tilt(C, zx, zy, zz, o, 6);
  }
  function projectBird(s, C, N) {
    var i, zc, X = s.X46, k = VW.outW / Math.max(1, W);
    for (i = 0; i < NV; i++) {   // every vertex, and its 1/depth for the pass's nearest facet
      zc = winAt(C, X[3 * i], X[3 * i + 1], X[3 * i + 2], s.D46, 2 * i);
      if (!(zc > 0.5)) return false;
      s.IZ[i] = 1 / zc;
    }
    var bz = s.body[0] * C.f[0] + s.body[1] * C.f[1] + s.body[2] * C.f[2];
    s.n = bz > 0.5 ? (W / 2) / VW.tanX * MPU / bz : 0;
    s.spanPx = s.d.span * s.n * k;                       // its ink span on the window, device px: the LOD, the pen floor, the filter
    s.floorPx = clamp(Math.round(4 * clamp(1.3 + 0.035 * s.spanPx / k, LINE[0], LINE[1])) / 4 * k, 1, 2.5 * k);   // the pen along its leading edge, at its width for this size
    s.filt = FILTER[0] + (FILTER[1] - FILTER[0]) * clamp((24 - s.spanPx) / 20, 0, 1);
    s.lod = FP.lodK(s.spanPx / k);                       // the facets' share by its ink span, CSS px
    s.halo = N;
    s.haloE = s.spanPx < SPECK_W ? 0 : Math.min((W < 600 ? HALO_E[1] : HALO_E[0]) * k, s.spanPx / 6);   // (and never wider than a sixth of its span: a gliding speck 2-3 CSS px across on a phone (3 device px a CSS px, over SPECK_W) wore a 2 px halo as wide as itself, a far speck flock read as glowing pills, B2 (c); from 12 CSS px on, as ever)   // (a speck has no halo, its own light alone: a skein's specks a few px apart summed theirs into one glowing streak, the hub, 2026-11-25)
    return true;
  }
  /* the world's light on the paper, by facetpose's own model ("white paper lit like cloud"), facet by facet: each
     facet's normal (area-weighted over its triangles, on the posed flexing form) turned toward the eye; its light (FE)
     for a near bird's planes, and the bird's ONE TONE (LT.ONE's constants over the same facets, area-weighted on the
     window: the bright white the true-size outline is tuned on), eased (TONE_T). The world is y up, facetpose z up: every vector handed to it has y and z swapped (a reflection:
     dot products kept; the normals' sign it turns toward the eye itself) */
  var SUNC0 = [1, 1, 1], AMBU0 = [0.3, 0.35, 0.45], AMBD0 = [0.25, 0.25, 0.3], CLLIT0 = [0.7, 0.65, 0.7];
  var LZ = { sunDir: [0, 0, 1], sunVis: 0, sunC: SUNC0, ambU: AMBU0, ambD: AMBD0, clLit: CLLIT0, seaLit: 0 }, EYEZ = [0, 0, 1];
  /* the frame's light, in facetpose's axes, once a frame (the same for every bird) */
  function lightFrame(L) {
    var sd = L && L.sunDir;
    if (sd) { LZ.sunDir[0] = sd[0]; LZ.sunDir[1] = sd[2]; LZ.sunDir[2] = sd[1]; } else { LZ.sunDir[0] = 0; LZ.sunDir[1] = 0; LZ.sunDir[2] = 1; }
    LZ.sunVis = L ? (L.sunVis === undefined ? 1 : L.sunVis) : 0;
    LZ.sunC = L && L.sunC ? L.sunC : SUNC0; LZ.ambU = L && L.ambU ? L.ambU : AMBU0; LZ.ambD = L && L.ambD ? L.ambD : AMBD0; LZ.clLit = L && L.clLit ? L.clLit : CLLIT0;
    var ad = LZ.ambD, cl = LZ.clLit;
    LZ.seaLit = Math.min(1, Math.max(0, (0.2126 * ad[0] + 0.7152 * ad[1] + 0.0722 * ad[2]) / Math.max(1e-4, 0.2126 * cl[0] + 0.7152 * cl[1] + 0.0722 * cl[2])));
  }
  /* the bird's one tone alone (facetpose.light's ONE: its lit1 with LT.ONE, area-weighted), for a bird whose planes do
     not show: the same sums, half the work */
  var ONE3 = new Float64Array(3);
  function oneTone(N, eye, L, area) {
    var LT = FP2.LT, C = LT.ONE, sd = L.sunDir, sv = L.sunVis === undefined ? 1 : L.sunVis, sc = L.sunC, au = L.ambU, ad = L.ambD, cl = L.clLit, f, k, ma = 0;
    var seaLit = LZ.seaLit, back = C.RIM ? Math.max(0, -(eye[0] * sd[0] + eye[1] * sd[1] + eye[2] * sd[2])) : 0;
    /* (the same products in the same order as per facet and channel) */
    ONE3[0] = ONE3[1] = ONE3[2] = 0;
    for (f = 0; f < NFAC; f++) {
      var nx = N[3 * f], ny = N[3 * f + 1], nz = N[3 * f + 2], ne = nx * eye[0] + ny * eye[1] + nz * eye[2];
      if (ne < 0) { nx = -nx; ny = -ny; nz = -nz; ne = -ne; }
      var dS = nx * sd[0] + ny * sd[1] + nz * sd[2];
      var direct = sv * Math.min(1, Math.max(0, (dS + C.WRAP) / (1 + C.WRAP))), through = sv * C.TRANS * Math.max(-dS, 0);
      var wsky = C.SKYT + (1 - C.SKYT) * (0.5 + 0.5 * nz), bnc = C.BOUNCE * Math.max(-nz, 0) * seaLit;
      var rim = C.RIM ? sv * C.RIM * Math.pow(1 - ne, LT.RIM_P) * (0.4 + 0.6 * back) : 0, a = area ? area[f] : 1, dtr = direct + through + rim;
      for (k = 0; k < 3; k++) ONE3[k] += a * LT.GAIN * LT.PAPER[k] * (C.SUN_K * sc[k] * dtr + ad[k] + (au[k] - ad[k]) * wsky + bnc * cl[k]);
      ma += a;
    }
    if (ma > 0) for (k = 0; k < 3; k++) ONE3[k] /= ma;
    return ONE3;
  }
  function lightBird(s, rest, dt) {
    var kind = s.kind, FK = LB.flexKind(kind), T = FK.tri, tf = FK.tf, X = s.X46, VZ = s.VZ, i, f;
    for (i = 0; i < NV; i++) { VZ[3 * i] = X[3 * i]; VZ[3 * i + 1] = X[3 * i + 2]; VZ[3 * i + 2] = X[3 * i + 1]; }
    FP2.facetNormals(kind, VZ, s.NZ);
    var ex = -s.body[0], ey = -s.body[1], ez = -s.body[2], el = Math.sqrt(ex * ex + ey * ey + ez * ez) || 1;
    EYEZ[0] = ex / el; EYEZ[1] = ez / el; EYEZ[2] = ey / el;
    s.FA.fill(1e-3);
    for (i = 0; i < tf.length; i++) s.FA[tf[i]] += Math.abs(triA(s.D46, T[3 * i], T[3 * i + 1], T[3 * i + 2]));   // (each facet's area on the window, device px)
    var one = s.lod > 0 && !FORCED && !(s.halo > 0) ? FP2.light(kind, s.NZ, EYEZ, LZ, s.FE, s.FA) : oneTone(s.NZ, EYEZ, LZ, s.FA);
    var e = rest || !s.eOk ? 1 : 1 - Math.exp(-dt / TONE_T);
    for (var k2 = 0; k2 < 3; k2++) s.E[k2] += (one[k2] - s.E[k2]) * e;
    s.eOk = true;
  }
  function triA(D, a, b, c) { return 0.5 * ((D[2 * b] - D[2 * a]) * (D[2 * c + 1] - D[2 * a + 1]) - (D[2 * c] - D[2 * a]) * (D[2 * b + 1] - D[2 * a + 1])); }
  /* how much of the cloud before it stands in front of it: at its left tip, its body and its right tip, the clouds'
     lobes between the camera and each (eased by CLOUD_IN m), at least the cover over the view; worked out every frame
     it is drawn (a bird goes into a cloud as the cloud's edge passes over it, never a step later) */
  var CWP = new Float64Array(9), CWL = new Float64Array(3);
  function cloudWeights(s, C) {
    if (FORCED) { s.cw[0] = s.cw[1] = s.cw[2] = 0; return; }
    var cov = HOST.cover(), X = s.X16, q;
    for (q = 0; q < 3; q++) { CWP[q] = X[q]; CWP[3 + q] = s.body[q]; CWP[6 + q] = X[18 + q]; }   // its left tip, its body, its right tip
    HOST.cloudBetween3(C.pos[0], C.pos[1], C.pos[2], CWP, CWL);
    for (q = 0; q < 3; q++) s.cw[q] = Math.max(ease(CWL[q] / CLOUD_IN), cov);
  }

