  /* ---------------------------------------------------------------- cloud volumes: drift (physics: clouds/drift) */
  /* Free clouds move with the wind at their level; only terrain-held cloud (the cloud sea, cap and lee clouds) stays
     put. A body's place is a pure function of the one clock: cloudPos(o, t) = o.c0 + W(layer) x t, in doubles, so the
     baked opening still matches the cut and reduced motion (SIM.t held) holds every cloud still.
     The wind at a cloud's level is the air's (215-air.js): the day's wind (airBase: the sky's share 1, so a cloud's drift
     never changes with the sky over a visit, its place a pure function of t) at the layer's declared height (AIR_H.clouds, the low
     layer's free clouds; AIR_H.deck, the cirrus deck 7 km up, in the winds aloft; AIR_H.sea, the cloud sea's top: physics: clouds/sea). The profile is the air's to give
     (physics: air/wind-profile); nothing here holds a wind of its own. */
  function cloudWind(V, layer, out) {
    var o = out || new Float64Array(2);
    if (!V || !V.wind) { o[0] = 0; o[1] = 0; return o; }
    var a = airBase(0, 0, layer === 'deck' ? AIR_H.deck : layer === 'sea' ? AIR_H.sea : AIR_H.clouds, V); o[0] = a.x; o[1] = a.z; return o;
  }
  /* (physics: clouds/sea) the cloud sea's top moves on the air's one wind: its heaps and billows carried at the wind at
     AIR_H.sea (D = W_sea t, in doubles: the shader reads the pattern at p - D), and two long low waves on its top, as a
     marine stratocumulus deck's top undulates on its inversion: 2.8 km and 4.3 km long, 3 and 2 m high (before the
     sea's own amplitude by the cloud weight, 0.4-1), periods of 14 and 22 minutes, running in the air's frame. A pure
     function of the one clock (the draw's moment, cloudT), so reduced motion (the clock held) holds the sea still and
     nothing steps: the sea's clipmap computes its heights every frame. The phases are wrapped in doubles here. Only
     the shape moves: no colour, no light term changes (nothing darkens). uSeaD: [D.x, D.z, phase 1, phase 2] */
  var SEA_T = [840, 1320], SEAU = new Float32Array(4), SEAW = new Float64Array(2);
  function seaUniform(V, t) {
    if (!V || !V.wind) { SEAU[0] = SEAU[1] = SEAU[2] = SEAU[3] = 0; return SEAU; }
    var w = V.seaW || (V.seaW = cloudWind(V, 'sea', SEAW).slice());
    SEAU[0] = w[0] * t; SEAU[1] = w[1] * t;
    for (var i = 0; i < 2; i++) { var ph = 2 * PI * t / SEA_T[i]; SEAU[2 + i] = ph - Math.floor(ph / (2 * PI)) * 2 * PI; }
    return SEAU;
  }
  /* the wind at h m over the surface: the air's */
  function cloudWindAt(V, h, out) { var o = out || new Float64Array(2), a = airBase(0, 0, h, V); o[0] = a.x; o[1] = a.z; return o; }
  /* a tower's lean downwind (physics: clouds/drift): the shear across it, du = W(top) - W(base), over twice its updraft
     (w, about 1.5 m/s), at most 0.15 (m across a metre up); [x, z] */
  var CLOUD_UP = 1.5, CLOUD_LEAN = 0.15, LEANA = new Float64Array(2), LEANB = new Float64Array(2);
  function cloudLean(V, hBase, hTop) {
    var a = cloudWindAt(V, hBase, LEANA), b = cloudWindAt(V, hTop, LEANB), dx = b[0] - a[0], dz = b[1] - a[1], du = Math.sqrt(dx * dx + dz * dz);
    if (du < 1e-9) return [0, 0];
    var k = Math.min(du / (2 * CLOUD_UP), CLOUD_LEAN) / du; return [dx * k, dz * k];
  }
  /* a free cumulus' life (physics: clouds/life): fair-weather cumulus live on a time scale of tens of minutes (about
     250,000 tracked trade-wind cumuli: https://doi.org/10.1029/2021JD035577), so each one's tops swell and settle on its
     own period (LIFE_T, 12-30 min) and phase, a raised cosine of the one clock: seamless, held still when the clock is
     held (reduced motion). Its height 1 .. 1 + LIFE_A of the baked body, never below it: no cloud forms or dissolves in
     view (no-fades), and a stretched distance field only under-reads, so the march never oversteps. [scale] */
  var LIFE_A = 0.2, LIFE_T = [720, 1800];
  function cloudLife(o, t) { var l = o.life; if (!l) return 1; return 1 + LIFE_A * (0.5 - 0.5 * Math.cos(2 * PI * t / l[0] + l[1])); }
  /* the draw's own moment (between the last two steps, as the camera is drawn) */
  function cloudT() { return SIM.t - (1 - SIM.alpha) * SIM_DT; }
  /* a body's centre at t: its laid-out centre c0 carried by its layer's wind (o.w: [x, z] m/s, set when it is made) */
  function cloudPos(o, t, out) {
    var r = out || new Float64Array(3), w = o.w;
    r[0] = o.c0[0] + (w ? w[0] * t : 0); r[1] = o.c0[1] + (o.cell && o.cell.lift ? cellLift(o.cell, t) : 0); r[2] = o.c0[2] + (w ? w[1] * t : 0); return r;
  }
  /* the air frame: the low layer's clouds, with their points of interest and flocks, live in air cells (a grid keyed by
     x - W t, streamed about the camera's place in it); D(t) = W_low t is how far the air has carried them by t. An air
     cell is laid out at tL where its ground is then (its seats, gates and the band's lift read there, out of view), so
     what it holds is stored as it stood at tL, and at t it stands D(t) - D(tL) further on: cellOff. A world cell's offset
     is none. */
  function airW(V) { return V.airW || (V.airW = cloudWind(V, 'low')); }
  function airD(V, t, out) { var w = airW(V), o = out || new Float64Array(2); o[0] = w[0] * t; o[1] = w[1] * t; return o; }
  function cellOff(C, t, out) {   // [x, z, y]: the carry, and the lift over the band
    var o = out || new Float64Array(3);
    if (!C.air) { o[0] = 0; o[1] = 0; o[2] = 0; return o; }
    var w = airW(C.V); o[0] = w[0] * t - C.dL[0]; o[1] = w[1] * t - C.dL[1]; o[2] = cellLift(C, t); return o;
  }
  /* the lift (physics: clouds/drift, the band): as the air carries a cell over higher ground or a higher sea, its bodies
     rise so their lowest billow stays over the flight band's top, and come down after, never faster than LIFT_V: one
     lift a cell, the most any of its bodies needs, y(t) = max over tau of (need(tau) - LIFT_V |t - tau|), a pure
     function of t. need: the band's top where the body stands at tau (bandTopAt, the maps' own, over the land it was
     seated on) less its lowest billow as laid out, sampled every LIFT_DT s along its straight way (cached; LIFT_M m for
     what falls between two samples) over LIFT_T s each side: a rise LIFT_V x LIFT_T (140 m) high is met in time */
  var LIFT_DT = 2, LIFT_T = 280, LIFT_V = 0.5, LIFT_M = 8;   // (LIFT_T: a rise of 140 m met in time at LIFT_V; the band's rises reach 123-130 m)
  /* the most bandTopAt can be over a land, anywhere (the sea at its highest with its heaps, or the land with the tallest
     formation's allowance): a body over it never meets the band */
  function bandTopMost(land) { return Math.max(SEA_LO + RISE + HEAP_MAX, (land === undefined || land !== land ? -1e9 : land) + FORM_ALLOW) + FLY_TOP + BAND_M; }
  /* (flight lane) the samples visited nearest t first, each side outward, and a side left once no sample further out
     can raise the lift: a sample's need is never over its body's at bandTopMost (the sea and its heaps at their most,
     the land's whole allowance: U, over the cell's bodies), so one whose U - LIFT_V |t - tau| is not over the lift
     found so far changes nothing, nor does any beyond it. The same y as the whole window's scan; a cell seated where the
     band's top is its most (the dunes, U met at once) makes one or two samples, not 281 (a resolve's slice of up to 70 ms) */
  function liftNeed(C, N, k, w) {
    var q = k - C.liftK, n = N[q];
    if (n === undefined) {   // the most any body needs at the k-th sample, once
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
    else if (k0 - C.liftK > 512) { N = C.liftN = N.slice(k0 - C.liftK); C.liftK = k0; }   // (the samples behind the window dropped)
    if (C.liftUL !== L || C.liftUn !== L.length) {   // (U: the most any sample can need; a micrometre over, for its rounding)
      var u = 0; for (k = 0; k < L.length; k++) u = Math.max(u, bandTopMost(L[k].land) + LIFT_M - L[k].low);
      C.liftU = u + 1e-6; C.liftUL = L; C.liftUn = L.length;
    }
    var U = C.liftU, kc = Math.min(k1, Math.max(k0, Math.round(t / LIFT_DT)));
    for (k = kc; k <= k1; k++) { d = LIFT_V * Math.abs(t - k * LIFT_DT); if (U - d <= y) break; e = liftNeed(C, N, k, w) - d; if (e > y) y = e; }
    for (k = kc - 1; k >= k0; k--) { d = LIFT_V * Math.abs(t - k * LIFT_DT); if (U - d <= y) break; e = liftNeed(C, N, k, w) - d; if (e > y) y = e; }
    C.liftT = t; C.liftY = y; return y;
  }
