  /* ================= PERCHES: the letters' ink and the pointer's tip (docs/birds-design.md) =================
     A perch is a place on the window (a ledge of a letter's ink, or the pointer's tip) seen at a depth: a point in the
     world in front of the camera that moves as the camera and the pointer move, like a ferry's rail. Any bird of a
     perching kind (a lone bird, or one to three of a passing flock) may come down to it: the same bird, its wings and
     its size its own throughout. It first matches the perch's motion, then closes on it: down a little (its low point
     PDIP of the way in, 3 % of the way below), then up into it, its closing held at a constant tau-dot (PTAU), its feet
     out at the end, and from the touch its feet are the perch's (worked out every frame from where the perch is drawn:
     no easing). If the perch gets away from it, it goes round once (far out) and tries again, or flies on. On the perch
     it lives: it turns by steps, hops round, raises its wings, rouses, walks along a stroke, makes room for a newcomer,
     the end bird looks out; it leaves by its own wish, when a flock of its kind passes (to join it), or startled by a
     jab (the startle running down the row bird to bird). It leaves as a bird does: a crouch, a leap, a few
     strong beats, and on in the world on a goal any bird may fly. */
  var PERCH = (function () {   /* the perched shape (the owner, 2026-12-25, with a photo of blackbirds on wires: "the birds should be more like this with part of body below where they land and in an upright-ish position (not horizontally flat...) and they should face in random directions"; 2026-12-01: no body, no head bump): a bird on a wire, upright-ish, its body pitched up 71 deg (the photo's median, the hub's next review of #727; with its sway, 2 deg), the arms short and swept down its sides, the hands folded down its back to the tail, the pleats closed: side on a slanted body, the breast and crown at the top and the tail hanging down behind; from before or behind an upright body tapering to the tail; for any perching kind its long axis 60-90 deg from level at every yaw, no dot of sky enclosed. It stands on its feet (FOOT_K of the way from its shoulder to its tail: 230 restSolve), so two fifths of its height hangs below where it lands, the belly and the tail, behind the letter's stroke as a wire passes before a bird. Found by search on its silhouette at 24 yaws against a headless blackbird's (an upright body and a tail), at the three perched sizes, for the four perching kinds. It folds its wings over the flare's last 0.15 s and touches down already perched (230 poseFly; the hub, 2026-12-10 19:58Z); it leaves from it through the take-off's crossfade (230 wingXF). Its stretch lets its wings hang loose from its sides, low, never up. (Before, 2026-12-10 to 12-25: seated near level, pitch 18, the wrists along its back and the hands crossed low behind, from behind a soft M: the flat seat the owner sent the photo against) */
    function side(a) { var p = FP.pose(); for (var i = 0; i < 11; i++) { p[i] = a[i]; p[11 + i] = a[i]; } return p; }
    var fold = side([-20, -88, 45.82, 0.29, 18.4, 19.5, 11.59, -1.82, -4.76, -8.37, -6.06]);
    var P = { flare: side([20, 15, 30, 1, -8, 12, 25, 10, 0, 0, 25]), raise: side([55, 26, 26, 1, -16, 6, 10, 14, 0, 0, 12]) /* (the first arrival's raised glide, 230: the flare before #650; mixed toward today's flare, its arms 20 deg up, the entry drew flat, 100 % of its frames on a flying laptop) */, fold: fold,
      stretch: side([-40, -88, 45.82, 0.42, 18.4, 19.5, 11.59, -1.82, -4.76, -8.37, -6.06]) /* (its arms alone: 230 perchPose) */ };
    var K = { crow: side([-29.44, -88, 43.17, 0.29, 15.59, 16.42, 4.02, -7.36, -3.55, -8.7, -49.47]), swallow: side([-23.71, -88, 45.82, 0.29, 18.4, 19.5, 12.81, -1.82, -1.98, -8.37, -10.36]) };   /* (a kind's own fold, where its feathers need one: the crow's long fingers stood apart as slots of sky in the gull's, so its pleats close further and its hands lie lower; the swallow's narrow hands and its fork met down its middle in a seam, so its arms lie in a little tighter. Each found by search near the gull's (measured on its drawn silhouette: every 2 deg of yaw, 52-120 px, its own rest's pleats, pitch 63-67): the gull's and finch's no sky enclosed anywhere, folded or stretched; the swallow's 1 px in 0.2 % of those cases, the crow's at most 3 device px in 1.3 %, from 2,806 px with the gull's) */
    return { poses: P, folds: K, scale: 4.2, el: 4, pitch: 71 };
  })();
  function foldOf(kind) { return PERCH.folds[kind] || PERCH.poses.fold; }   // (a kind's own fold, where its feathers need one: PERCH)
  var FOOT_K = 0.6;   // its feet, this share of the way from its shoulder (the wings' root) to its tail's end (the two tips): two fifths of its height below them at every yaw
  var P_LINK_K = 0.75, P_PTR_K = 0.75;   // a perched bird's size on a link or the credit, and on the pointer, against the name's
  var PMAX = 8;                // birds on the letters at once, at most (six at dusk and night)
  var PDIP = 0.61, PDIP_Y = 0.032;   // the approach's low point: this share of the way in, this share of the way below
  var PTAU = 0.75;             // the closing's tau-dot
  var PDAMP = 0.8;             // the share of its drift across the line to the perch it takes out each step of the last leg
  var PQUICK = 6;              // m/s: the closing a bird already in view needs to come straight in (else by the gate)
  var PGATE = 30;              // m: the gate's depth past the perch (the last leg's length: the research's last 30 m, in view)
  var PLAND = 1.2, PLAND_D = 10;   // the last of a landing (a curve to rest: landStep) from this tau (s) or this range (m)
  var PFLARE = 0.6;            // s of tau: the flare (the feet out from 0.15)
  var PFOLD = 0.5;             // the flare's share from which its wings fold (its last 0.3 s: the hub's 2026-12-26 review, the bird's own wings closing round its breast slow enough to follow; 0.75 before)
  var PNOTICE = 9;             // s: the mean wait between the letters' turns to have a bird, memoryless (an exponential: arrivals at random, never a metronome) ...
  var PROOST = [3, 8];          // ... at afterglow and blue hour, when crows come in to roost on the name (delight-life 1: roost flights peak 15-30 min after sunset)
  var PFAR = 900, PFAR_K = 2.75;   // m and x PREACH: by day a bird this far off, this long coming, may be the letters' (the eye moves on: one ahead closes slowly)
  var PSEEK = 20;              // ... each turn looking this long (every PLOOK s) for a bird that can be there soon (PREACH s): the perch moves
  var PLOOK = 0.5, PREACH = 20;   // with the camera, so only a bird near it or beside its way can come down in a believable time
  var PDWELL = 8;              // s down before a passing flock may take it (just landed, it settles first)
  var PSTAY = [25, 90];        // s on a perch, by its own wish
  var PFIRST = 6;              // s: the first noticing
  var PTR_W = 30;   // (1/s: how fast the perch on the pointer follows its tip, critically damped: 2/PTR_W s behind a moving one)
  var PJ_SLOW = 40, PJ_SETOUT = 1.0, PJ_FIRST = 3, PJ_GAP = [12, 22], PJ_JERK = 900, PJ_JAB = 300;   // the pointer: px/s it rests under, s resting before a bird may come, s to the first, s between birds, px/s it shakes one off, px/s a jab
  var PERCHED = [], PW = { k: 0, nextT: PFIRST, appr: null, ptrNext: PJ_FIRST, ptrStill: 0, pvx: 0, pvy: 0, pax: 0, pay: 0, psx: 0, qx: 0, qy: 0, fx: 0, fy: 0, fvx: 0, fvy: 0, ledges: null, jabT: -1e9, seekEnd: 0, call: 0 };
  var PTR = { x: 0, y: 0, n: 0, gone: true, down: false, steer: false, touch: false };

  /* ---------------- the ledges (the words' ink, on this window) ---------------- */
  var NAME_INK = null;
  function nameInk() {   // (each column's numbers are differences from the column before's, an empty one the same: 255, make.mjs)
    if (!NAME_INK) { var p = []; NAME_INK = PERCH_INK.name.split('|').map(function (c) { if (c) p = c.split(',').map(function (d, i) { return (p[i] || 0) + +d; }); var o = []; for (var i = 0; i < p.length; i += 2) o.push([p[i], p[i + 1]]); return o; }); }
    return NAME_INK;
  }
  function inkTops(c) { var I = nameInk()[c], o = []; if (!I) return o; for (var i = 0; i < I.length; i++) if (I[i][1] < PERCH_INK.h && (I[i][1] - I[i][0] >= PERCH_INK.room || I[i][0] <= 0)) o.push(I[i][1] - 1); return o; }   // (sky from the name box's top is open sky, however near: the D's swash, clipped by the box (the hub, 2026-12-11 00:10Z))
  /* the name's ledges, chosen fresh on every letter they can be (the owner, 2026-11-06: "it shouldnt be any set value"):
     each column's ink tops (sky over them, PERCH_INK.room), chained column to column (NEAR units at most between
     neighbours), 3 columns either side, wherever a perched gull's feet stand on the ink and it stands before the strokes.
     The letters are drawn over the birds, so a wingtip or tail tip behind a stroke shows as behind it (the hub, 2026-12-10
     11:20Z, 12:00Z): its body never behind the ink and at most 15 % of it (birds-motion's behindInk, on every ledge). Read
     here from the ink a perched gull can reach (REACH units each side of its feet, up to its height, 0.42 of its span: a
     gull spans about 285 of the name's units on every window): REACH_INK of it or less ink, and the ledge no steeper than
     SLOPE (a gull stands level: on the tails' and curves' slopes, 24-33 deg, its folded wings hung below the ink under it,
     and the perched birds' spacing, turns and roost all moved). Measured on every candidate (a gull seated 15-20 s, both
     sizes, the eye flying and held): those cut had 10.7 % of ink in reach and up (a wing 15-52 % behind the strokes); the
     o's first ledge, 1.7 %, hung a folded wing 8.6 px into the join of the h and the o, so the line is drawn under it. So
     read: 13 ledges on 5 letters (the second e, the k's ascender, the Z's top, the h's ascender, the o), the most of a
     gull behind the ink 7.0 %, and with the box's top read as sky (2026-12-11) 5 more on the D's swash; the first e (14.7 %
     of ink in reach: the D's loop and its own), the r (its shoulder sharp, 17-23 units a column; its flanks 42-45 deg) and
     the u (its tail 21-33 deg, and where it is under 22 deg 13.4 % of ink in reach: its own arm) hold none */
  var NEAR = 12, REACH = [72, 120], REACH_INK = 0.015, SLOPE = 15, LETTER_GAP = 18, NAME_LEDGES = null;
  function nameLedges() {
    if (NAME_LEDGES) return NAME_LEDGES;
    var out = [], sp = PERCH_INK.span, col = PERCH_INK.col, nc = nameInk().length, c, i, k;
    for (c = sp; c < nc - sp; c += 2) {
      var T = inkTops(c);
      for (i = 0; i < T.length; i++) {
        var U = [], ok = true, y, d;
        for (d = -1; d <= 1 && ok; d += 2) for (y = T[i], k = 1; k <= sp && ok; k++) { y = nearTop(inkTops(c + d * k), y, NEAR); ok = y === y; U[sp + d * k] = y; }
        if (!ok || Math.abs(U[2 * sp] - U[0]) > Math.tan(SLOPE * DEG) * 2 * sp * col || inkIn((c + 0.5) * col, T[i]) > REACH_INK) continue;
        U[sp] = T[i]; var V = [];
        for (k = 0; k <= 2 * sp; k++) V.push((c - sp + k) * col + col / 2, U[k]);
        out.push(V);
      }
    }
    return (NAME_LEDGES = out);
  }
  /* the share of ink a perched gull can reach from feet at (x, y) (name units; sampled every 3) */
  function inkIn(x, y) {
    var I = nameInk(), n = 0, m = 0;
    for (var dx = -REACH[0]; dx <= REACH[0]; dx += 3) for (var dy = 2; dy <= REACH[1]; dy += 3) {
      var R = I[Math.floor((x + dx) / PERCH_INK.col)], yy = y - dy, sky = !R || yy < 0 || yy >= PERCH_INK.h; n++;
      for (var j = 0; !sky && j < R.length; j++) if (yy >= R[j][0] && yy < R[j][1]) sky = true;
      if (!sky) m++;
    }
    return m / n;
  }
  function cssK() { return 1 / (VW.bdpr || VW.dpr || 1); }   // (CSS px a device px of the words' boxes)
  function wBoxes() { var b = HOST.words().boxes, k = cssK(), o = []; for (var i = 0; i < 6; i++) o.push([b[4 * i] * k, b[4 * i + 1] * k, b[4 * i + 2] * k, b[4 * i + 3] * k]); return o; }
  function nameMap() { var nv = HOST.words().nvb; if (!nv) return null; var k = cssK(); return [nv[0] * k, nv[1] * k, nv[2] * k]; }
  /* every ledge: its surface (CSS px, along x), where its middle is, its slope; the name's from its ink (every column's
     tops, so a curve's and a slope's too), each link's glyph tops and the credit's (made at build time: PERCH_INK) */
  function ledges() {
    if (PW.ledges) return PW.ledges;   // (made again when the words move: relayout)
    var B = wBoxes(), nm = nameMap();
    var out = [], c, i, k, sp = PERCH_INK.span;
    if (nm) { var NL = nameLedges(); PW.nameG = [];
      for (c = 0; c < NL.length; c++) {
        var U = NL[c], pts = [], Up = c ? NL[c - 1] : null;
        if (!Up || Math.abs(U[2 * sp] - Up[2 * sp]) > LETTER_GAP || Math.abs(U[2 * sp + 1] - Up[2 * sp + 1]) > LETTER_GAP) PW.nameG.push([]);   // (a run of ledges side by side along one stroke: one letter's)
        PW.nameG[PW.nameG.length - 1].push(out.length);
        for (k = 0; k < U.length; k += 2) pts.push([nm[0] + U[k] * nm[2], nm[1] + U[k + 1] * nm[2]]);
        out.push({ kind: 'name', pts: pts, x: pts[sp][0], y: pts[sp][1], slope: (pts[2 * sp][1] - pts[0][1]) / Math.max(1e-6, pts[2 * sp][0] - pts[0][0]), k: 1, top: U[2 * sp + 1] + 1 < PERCH_INK.room });   // (top: under the box's top, less than PERCH_INK.room of sky in it: held by inkTops' open sky alone, the D's swash; 264's first arrival takes none)
      }
    }
    for (var L = 0; L < PERCH_INK.links.length; L++) {
      var b = B[3 + L]; if (!(b[2] > b[0])) continue;
      var em = (b[3] - b[1]) / 1.5, base = b[3] - 0.4286 * em, G2 = PERCH_INK.links[L], w = b[2] - b[0];
      for (i = 0; i < G2.length; i++) { var x0 = b[0] + G2[i][0] * w, x1 = b[0] + Math.min(G2[i][1], 1) * w, yl = base - 1.5 - (G2[i][2] - 0.035) * em; flatLedge(out, x0, x1, yl); }
    }
    var bc = B[2];
    if (bc[2] > bc[0]) {
      var ce = (bc[3] - bc[1]) / 1.55, cb = bc[1] + (bc[3] - bc[1] - 1.3 * ce) / 2 + 1.005 * ce, CR = PERCH_INK.credit;
      for (i = 0; i < CR.length; i++) {
        var cl = CR[i]; if (!cl) continue;
        var cx0 = bc[0] + (i + 0.18) * 0.6 * ce, cx1 = bc[0] + (i + 0.82) * 0.6 * ce, yc = cb - 1 - cl * ce;
        if (cx1 < bc[2]) flatLedge(out, cx0, cx1, yc);
      }
    }
    PW.ledges = out;
    return out;
  }
  function flatLedge(out, x0, x1, y) { out.push({ kind: 'link', pts: [[x0, y], [x1, y]], x: 0.5 * (x0 + x1), y: y, slope: 0, k: P_LINK_K }); }   // (a link's glyph top, or the credit's)
  function nearTop(T, y, m) { var b = NaN; for (var i = 0; i < T.length; i++) if (Math.abs(T[i] - y) <= m && !(Math.abs(b - y) <= Math.abs(T[i] - y))) b = T[i]; return b; }
  function surfY(pts, x) { if (x < pts[0][0] || x > pts[pts.length - 1][0]) return NaN; for (var i = 1; i < pts.length; i++) if (x <= pts[i][0]) { var w = (x - pts[i - 1][0]) / Math.max(1e-6, pts[i][0] - pts[i - 1][0]); return pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * w; } return NaN; }
  function len3(x, y, z) { return Math.sqrt(x * x + y * y + z * z); }   // (a 2D length as len3(x, 0, z): the same bits)
  /* a perched bird's span on the window (CSS px) and so its depth (m) */
  function perchSpan(b, k) { return SPAN * view * b.S.size * PERCH.scale * (k || 1); }
  function perchDepth(b, k) { return (b.sz / MODEL_K) * (W / 2) / (VW.tanX * perchSpan(b, k)); }
  /* a window point at a depth, through camera C: the world point */
  function rayAt(C, x, y, D, o) {
    var nx = (2 * x / W - 1) * VW.tanX, ny = (1 - 2 * y / H) * VW.tanY;
    o[0] = C.pos[0] + D * (C.f[0] + C.r[0] * nx + C.u[0] * ny); o[1] = C.pos[1] + D * (C.f[1] + C.r[1] * nx + C.u[1] * ny); o[2] = C.pos[2] + D * (C.f[2] + C.r[2] * nx + C.u[2] * ny);
    return o;
  }
  /* where a perch is now (its foot point on the window, CSS px): a letter's ledge where the bird stands on it, or the tip */
  function perchFoot(P, o) {
    if (P.li < 0) { o[0] = PW.fx; o[1] = PW.fy; return o; }   // (the pointer's perch: its tip as followed, pointerStep)
    var L = ledges(), Lg = L[P.li]; if (!Lg || Lg.kind !== P.lk) { o[0] = NaN; return o; }
    var y = surfY(Lg.pts, P.x); o[0] = P.x; o[1] = y === y ? y : Lg.y;
    return o;
  }

  /* ---------------- choosing a perch ---------------- */
  /* (the by-eye review, 3b) its yaw on the perch a little its own: a neighbour within two spans facing within YAW_APART of
     it and it stands turned YAW_TURN off it, so no two side by side are drawn as one stamp. Any facing is a rest: upright,
     side on is its profile, the breast and the tail (2026-12-25; the band about side on it kept off went with the flat
     seat, whose side on was a sliver) */
  var YAW_APART = 12, YAW_TURN = 14, YAW_TURN1 = 24;
  function yawN(y) { return ((y % 360) + 540) % 360 - 180; }   // (a facing as -180 to 180 deg)
  function apartYaw(b, y) {
    var P = b.P, w = 2 * perchSpan(b, P.k), k, i, q, e, hit, y0 = y;
    for (k = 0; k < 6; k++) {
      for (hit = false, i = 0; i < PERCHED.length; i++) { q = PERCHED[i]; if (q === b || !q.P || q.st !== 'perch') continue;
        if (Math.abs(q.P.x - P.x) >= w || Math.abs(q.P.fy - P.fy) >= w) continue;
        for (var j = 0; j < 2; j++) { var qy = j ? q.P.yawTo : q.P.yaw; if (qy === undefined || qy === null) continue; e = ((y - qy) % 360 + 540) % 360 - 180;   // (where it faces, and where it is turning to)
          if (Math.abs(e) < YAW_APART) { y = qy + (e >= 0 ? 1 : -1) * mix(b.r(), YAW_TURN, YAW_TURN1); hit = true; } } }
      if (!hit) break;
    }
    return y0 + yawN(y - y0);   // (within half a turn of the facing asked: a neighbour's yaw may be a whole turn or more round, and a turn to it the long way round spun the bird)
  }
  function perchTaken(x, y, w) { for (var i = 0; i < PERCHED.length; i++) { var q = PERCHED[i].P; if (!q) continue; var wq = Math.max(w, 0.7 * perchSpan(PERCHED[i], q.k)); if (Math.abs(q.x - x) < wq && Math.abs(q.fy - y) < 2 * wq) return true; } return false; }   // (the larger bird's distance: a crow came down 0.55 of a gull's span from it, by its own smaller one)
  /* (BACKLOG row 31, the hub, 2026-12-11 06:16Z; every ledge, row 29, 07:55Z) a ledge on the half of the window a bird is leaving by: its own way, as the
     moving and turning eye will see it (262 aheadOnWindow), takes it out past the window's margin within EDGE_LOOK s on that
     side. Sent there, its gated last leg ran out past that edge and came back into view in its landing (perch 960x600 seed
     15, the eye turning 2.9 deg/s, its gull drifting left 2.9 m/s off a link 40 px from the left edge: back in view 5 m from
     its perch; 32 of that scene's 45 links under the 25 m rule). A gate on the window's open side, or a look further ahead,
     kept it in view only by a long absence (down 14 s later, out of view 12 s) or not at all.
     Only a bird beyond the perch's depth: one nearer the eye than the perch goes round it, out of view whatever it picks (a
     clicked gull 30 m off the eye, its link 34 m out: declined, it went round for the name, down 46 s after the click
     against 26). And only within the last leg's length of the link (PGATE): seed 15's gull, 22-29 m from its links, gated
     at 0.55 s. One farther off has its gate planned as ever, in view (perch 960x600 seed 3: 37 m from link 19, gated at
     4.25 s, in view from 34 m), and so does one already beyond the edge (declined for its way out alone, the natural
     scenes' edge links lost half their landings, none of them a fault: perch 390x844 seed 8's gull, 58 m off). Every ledge,
     the name's too (row 29): picked on the name instead, a clicked gull ran the same last leg out past the edge (click
     960x600 seed 59: in view from 17.6 m), and so did the perch scenes' one landing under 25 m (seed 15, the name, 24.2 m)
     and click 390x844 seed 8's (picked 19.9 m off, 3.3 s out of view: now under 3) */
  var EDGE_LOOK = 1, EDGE_MARG = 0.05, EDQ = { x: 0, y: 0, z: 0 }, EDA = [0, 0, 0];
  function edgeAway(b, Lg) {
    var C = camStep(); if (!C || !aheadOnWindow(b, b.v, C, EDGE_LOOK)) return false;
    var side = AHQ.x < EDGE_MARG * W ? -1 : AHQ.x > (1 - EDGE_MARG) * W ? 1 : 0;
    if (side === 0 || (Lg.x - W / 2) * side <= 0) return false;
    var D = perchDepth(b, Lg.k); if (!(projReal(b.p[0], b.p[1], b.p[2], C, EDQ).z > D)) return false;   // (beyond the perch, so straight into its last leg; one nearer the eye goes round it, out of view whatever it picks)
    return dist3(b.p, rayAt(C, Lg.x, Lg.y, D, EDA)) < PGATE;   // (and within the last leg's length of it: in its last leg already. Farther, its gate is planned as ever)
  }
  function pickLedge(b, r, kind) {   // (kind: only that kind of ledge; else any, draw for draw as ever)
    var L = ledges(), n = L.length, i, k, I = null;
    if (kind) { I = []; for (i = 0; i < n; i++) if (L[i].kind === kind) I.push(i); n = I.length; }
    if (!n) return null;
    for (k = 0; k < 24; k++) {
      i = Math.floor(r() * n); if (I) i = I[i]; var Lg = L[i];
      /* (the hub, 2026-12-10 13:08Z) on the name, the letter first, each letter that holds a ledge alike, then a ledge on it:
         by ledge alone the Z's top (9 of its 13) took most landings, a mark the owner never asked for */
      var G = PW.nameG; if (Lg.kind === 'name' && G && G.length > 1) { var Gl = G[Math.floor(r() * G.length)]; i = Gl[Math.floor(r() * Gl.length)]; Lg = L[i]; }
      var w = 0.5 * perchSpan(b, Lg.k);
      if (edgeAway(b, Lg)) continue;   // (not a ledge on the side of the window the bird is leaving by: rows 31, 29)
      if (Math.abs(Lg.slope) > 0.7) continue;   // (too steep to stand on)
      if (!PTR.gone && Math.abs(PTR.x - Lg.x) < 1.5 * w && Math.abs(PTR.y - Lg.y) < 2 * w) continue;   // (not under the pointer)
      if (perchTaken(Lg.x, Lg.y, 1.4 * w)) continue;   // (0.7 of a perched span from any other, the settled M's own width: a bird keeps an individual distance, about 0.75 of a body length: https://sora.unm.edu/sites/default/files/journals/condor/v054n04/p0177-p0199.pdf)
      return perchRec(Lg.kind, i, Lg.x, Lg.y, Lg.k);
    }
    return null;
  }
  /* a perch: a ledge's place (kind, its index, x and its foot's y, CSS px) or the tip's (index -1: li < 0 is the pointer), and every field a landing and
     a perched life set (one shape for every perch, so their steps stay optimised) */
  function perchRec(kind, li, x, fy, k) {
    return { kind: kind, lk: kind, li: li, x: x, fy: fy, k: k, foot: new Float64Array(2), at: new Float64Array(3), af: new Float64Array(3), v: new Float64Array(3), ok: false,
      t0: 0, tries: 0, hold: 0, turned: false, viaGate: false, d0: 0, tau0: 0, go: 0, still: false, D: 0, rest: null, gate: null, gated: false, gT: 0, gb: 0, gbT: 0, roundT: 0, tAt: undefined, tl: 0, r0: null, u0: null, T: 0,
      tt: 0, yaw: 0, yaw0: 0, yawT: 0, yawTo: undefined, yawD: 0, hopTurn: false, pt0: 0, pt1: 0, ptT: 0, ptD: 0, ptN: 0, ptK: 0, ptB: null, ptNext: 0, ro0: 0, ro1: 0, roT: 0, roD: 0, roAt: 0, roOn: false, stay: 0, wake: 0, wakeNew: false, nextAct: 0, act: null, rz: 0, sw: 0, walk: null,
      swing: 0, swingV: 0, swingP: 0, hop: 0, leaving: null, startleT: undefined, landYaw: false, rx: 0, hd0: 0, hd1: 0, hdT: 0, hdD: 0, hdN: 0, hdNext: 0 };
  }
  function perchCount() { var n = 0; for (var i = 0; i < PERCHED.length; i++) if (PERCHED[i].P && PERCHED[i].P.li >= 0) n++; return n; }
  var VPN = [0, 0, 0];
  function camV(o) { o[0] = LVC.vx; o[1] = LVC.vy; o[2] = LVC.vz; }   // (the camera's velocity, into o)
  /* how soon a bird could be on a perch near the eye (s; Infinity: not in front, too near or far, or unable to keep its
     pace): the perch moves as the camera does (VPN) */
  function reachT(b, C, dmax) {
    var dx = b.p[0] - C.pos[0], dy = b.p[1] - C.pos[1], dz = b.p[2] - C.pos[2], d = len3(dx, dy, dz), fwd = (dx * C.f[0] + dy * C.f[1] + dz * C.f[2]) / (d || 1);
    if (d < 40 || d > dmax || fwd < 0.2 || !canHold(b, VPN)) return Infinity;
    var lx = -VPN[2], lz = VPN[0], ll = len3(lx, 0, lz) || 1;   // (it comes in from the side, by its gate: in a head wind that is the quick way)
    return 3 + d / Math.max(closeMax(b, VPN, -dx / d, -dy / d, -dz / d, d), closeMax(b, VPN, lx / ll, 0, lz / ll, d));
  }
  function notice(C) {   // (VPN: the camera's velocity, set by perchesStep for this and noticePointer)
    var cl = skyCls(), dusk = cl === 'glow' || cl === 'blue', dark = dusk || cl === 'moon', cap = dark ? 6 : PMAX;
    if ((dark && PW.appr) || t < PW.nextT || perchCount() >= cap) return;   // (reduced motion: perchesStep never calls it) (by day turns overlap: a bird far off is a while coming; the roost and the night one at a time)
    if (!(PW.seekEnd > t)) { PW.seekEnd = t + PSEEK; PW.call = 1; }   // (this turn's look begins)
    PW.nextT = t + PLOOK;
    if (t >= PW.seekEnd) { nextTurn(dusk); return; }
    var best = null, bs = 0, i, j;
    for (i = 0; i < FLOCKS.length; i++) {
      var F = FLOCKS[i]; if (F.far || !KINDS[F.kind].perch || F.crossA) continue;   // (a crossing passes: straight across and on, never down; nor are the sky's draws spent on it)
      for (j = 0; j < F.m.length; j++) {
        var b = F.m[j]; if (b.st !== 'fly' || b.offT > t) continue;
        var ro = dusk && F.kind === 'crow', T = reachT(b, C, dark ? (ro ? 400 : 200) : PFAR);
        if (T > (dark ? (ro ? 2 : 1) : PFAR_K) * PREACH) continue;   // (a crow coming in to roost comes from farther; by day one far off may come)
        var sc = (0.5 + POP.r()) / T * (ro ? 20 : 1);   // (at dusk the crows come to roost)
        if (sc > bs) { bs = sc; best = b; }
      }
    }
    if (!best) { if (PW.call && !dark) { PW.call = 0; recruit(1); } return; }   // (none in reach: one that perches is sent by)
    nextTurn(dusk);
    /* from a flock: one to three of it come down, the rest fly on */
    var F0 = best.F, nd = F0.m.length > 2 ? 1 + Math.floor(POP.r() * Math.min(3, F0.m.length - 1)) : 1, list = [best];
    for (j = 0; j < F0.m.length && list.length < nd; j++) if (F0.m[j] !== best && F0.m[j].st === 'fly') list.push(F0.m[j]);
    for (j = 0; j < list.length && perchCount() + j < cap; j++) {
      var P = pickLedge(list[j], list[j].r); if (!P) break;
      startApproach(list[j], P, j * pick(list[j].r, [0.6, 1.4]));
    }
  }
  function nextTurn(dusk) { PW.seekEnd = 0; PW.nextT = t + (dusk ? pick(POP.r, PROOST) : -PNOTICE * Math.log(1 - POP.r())); }   // (this turn done: the next one's wait)
  /* the pointer resting (slow, in open sky) long enough: a bird of the sky may come to its tip (never under reduced motion: perchesStep) */
  function ptrEdge(m) { return PTR.x < m || PTR.y < m || PTR.x > W - m || PTR.y > H - m; }   // (the tip within m px of the window's edge)
  function noticePointer(C) {
    if (PTR.gone || PTR.down || PTR.steer || PW.appr || t < PW.ptrNext || PW.ptrStill < PJ_SETOUT) return;
    if (ptrEdge(40)) return;
    for (var q = 0; q < PERCHED.length; q++) if (PERCHED[q].P.li < 0) return;
    PW.ptrNext = t + PLOOK;   // (looked for again soon while it rests; the gap only once a bird comes)
    var best = null, bd = 1e9;
    for (var i = 0; i < BIRDS.length; i++) {
      var b = BIRDS[i]; if (b.st !== 'fly' || !b.K.perch || (b.F && b.F.far)) continue;
      var T = reachT(b, C, 300);
      if (T < bd && T <= PREACH) { bd = T; best = b; }
    }
    if (best) PW.ptrNext = t + pick(POP.r, PJ_GAP);
    if (best) startApproach(best, perchRec('pointer', -1, PTR.x, PTR.y, P_PTR_K), 0);
  }

