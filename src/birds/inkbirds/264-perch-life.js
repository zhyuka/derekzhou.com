  /* ---------------- life on the perch ---------------- */
  /* its head's turn (the hub's next review of #727, 2026-12-26: "In the photo nearly every bird looks to one side, so the
     beak shows from behind and from before too"): its beak's way off its body's (deg, left of it positive; 235 headAt
     draws it), each bird's own, within HEAD_MAX either way, never within HEAD_OFF of straight at the eye or away from it
     (its facing on the perch is the eye's: 230 perchBasis; its beak's is its facing less its head's turn), so its beak
     shows (the hub's "about 30 deg": at 30-37 deg off the eye's line its tip stays inside the head's outline, 40 shows
     it). It looks round now and then: a quick turn (HEAD_D s), then still for some seconds, each its own; it turns with
     its body when its body turns. From the visit's noise table by its own key and its count of turns, so it draws nothing
     from its stream */
  var HEAD_MAX = 75, HEAD_OFF = 40, HEAD_D = 0.15;
  function headPick(b, yaw) {
    var P = b.P, n = ++P.hdN, k, th, h;
    for (k = 0; k < 8; k++) { th = HEAD_MAX * nz(b.vK + 1201 + 13 * n + 7 * k); h = ((yaw - th) % 180 + 180) % 180; if (h >= HEAD_OFF && h <= 180 - HEAD_OFF) return th; }
    return clamp(((yaw - 90) % 180 + 270) % 180 - 90, -HEAD_MAX, HEAD_MAX);   // (square across the eye's line, the nearest to its body's way)
  }
  function headStill(b) { return 2.5 + 2.5 * (1 + nz(b.vK + 1301 + 17 * b.P.hdN)); }   // s: still between its looks, 2.5-7.5
  function headNow(P, T) { return P.hd0 + (P.hd1 - P.hd0) * ease(P.hdD > 0 ? (T - P.hdT) / P.hdD : 1); }
  /* (the hub, 2026-12-26 21:33Z, on the owner's photos of pigeons and blackbirds on wires: "no two stand alike: most
     upright (70 to 88 deg), some leaning (45 to 55, tail out behind), a few hunched") each perched bird its own pitch (deg
     from level, 230 perchBasis: its long axis's), its band picked at the landing (PT_UP about two in three, PT_LEAN one in
     four, the rest PT_MID between) and its pitch within it; now and then a shift of its weight to another in its band,
     eased over PT_D s, PT_GAP s apart (never in a turn, a walk, a stretch or a leave). Its feet stay its feet: its rest is
     solved under them every frame (230 posePerch). From the visit's noise table by its own key, the perch's time and its
     count of picks, so it draws nothing from its stream */
  var PT_UP = [68, 85], PT_LEAN = [45, 60], PT_MID = [60, 68], PT_D = [0.3, 0.6], PT_GAP = [6, 20];
  function ptInit(b) {
    var P = b.P; P.ptK = b.vK + 1501 + 31 * Math.floor(t * 61); var u = 0.5 + 0.5 * nz(P.ptK);   // (its key for this perch: the landing's time)
    P.ptB = P.up || u < 2 / 3 ? PT_UP : u < 11 / 12 ? PT_LEAN : PT_MID;   // (on the small text upright: 260 ledges)
    if (P.pmin > P.ptB[0]) P.ptB = P.pmin > P.ptB[1] ? [Math.max(PT_UP[0], P.pmin), Math.max(PT_UP[1], P.pmin)] : [P.pmin, P.ptB[1]];   // (no more leaning than its ledge has room for: 260 pmin)
    P.ptN = 0; P.pt0 = P.pt1 = ptPick(b); P.ptD = 0; P.ptT = t;
  }
  function ptPick(b) { var P = b.P, n = ++P.ptN; return mix(0.5 + 0.5 * nz(P.ptK + 7 + 13 * n), P.ptB[0], P.ptB[1]); }
  function ptNow(P, T) { return P.ptB ? P.pt0 + (P.pt1 - P.pt0) * ease(P.ptD > 0 ? (T - P.ptT) / P.ptD : 1) : PERCH.pitch; }
  function ptGap(b) { return mix(0.5 + 0.5 * nz(b.P.ptK + 5 + 13 * b.P.ptN), PT_GAP[0], PT_GAP[1]); }
  /* (the hub, 2026-12-26 21:33Z: "ROOSTING. A bird down for a while draws its neck in, fluffs up and sits still, its beak
     tucked ... One number from 0 (awake) to 1 (roosting) blends the two bodies over about 1.5 s; about .3 s to wake; awake
     before any turn, walk or leave, and on a startle at once. By day about one perched bird in four roosts after 15 to 40 s
     down; at afterglow, blue hour and moon most do, any perching kind, and they stay longer. No looks round while
     roosting") its roost picked at the touch (RO_DAY of them by day, RO_DARK at dusk and night, every crow on the name
     then; RO_AFTER s down) and its stay made long enough to hold it (RO_STAY s roosting, RO_STAY_D at dusk and night).
     Roosting it sits still: no look, no shift of weight, no turn, walk, rouse or stretch, no flock taking it; a bird leaning
     stands up into its upright band as it draws in (the hub's shape, tried at pitch 78). It wakes over RO_OUT s (of its
     share) before it leaves or steps aside for a newcomer, and in its crouch when startled (0.7 of it: awake before the leap). From the visit's noise
     table by its perch's key (ptInit), so it draws nothing from its stream; 235 bodyNow draws its body by roNow */
  var RO_DAY = 0.25, RO_DARK = 0.8, RO_AFTER = [15, 40], RO_STAY = [20, 50], RO_STAY_D = [60, 150], RO_IN = 1.5, RO_OUT = 0.3;
  function roNow(P, T) { return P.roD > 0 ? P.ro0 + (P.ro1 - P.ro0) * ease((T - P.roT) / P.roD) : P.ro1; }
  function roTo(P, v, D) { P.ro0 = roNow(P, t); P.ro1 = v; P.roT = t; P.roD = D; }
  function roDark() { var cl = skyCls(); return cl === 'glow' || cl === 'blue' || cl === 'moon'; }
  function roPlan(b) {   // (at the touch)
    var P = b.P, dark = roDark(); P.ro0 = P.ro1 = P.roD = P.roAt = 0; P.roT = t; P.roOn = false;
    if (P.li < 0 || (!(dark && b.kind === 'crow' && P.kind === 'name') && 0.5 + 0.5 * nz(P.ptK + 41) >= (dark ? RO_DARK : RO_DAY))) return;
    P.roAt = t + mix(0.5 + 0.5 * nz(P.ptK + 43), RO_AFTER[0], RO_AFTER[1]);
    P.stay = Math.max(P.stay, P.roAt + RO_IN + mix(0.5 + 0.5 * nz(P.ptK + 47), dark ? RO_STAY_D[0] : RO_STAY[0], dark ? RO_STAY_D[1] : RO_STAY[1]));
  }
  /* it wakes, if it roosts: over D s, or RO_OUT s of its share; the time until it is awake */
  function roWake(P, D) { var r = roNow(P, t); P.roOn = false; P.roAt = 0; if (!(r > 0)) return 0; var w = D === undefined ? RO_OUT * r : D; roTo(P, 0, w); return w; }
  /* its head turned from where it is now to a new look for a facing (yaw), over D s */
  function headTo(b, yaw, D) { var P = b.P; P.hd0 = headNow(P, t); P.hd1 = headPick(b, yaw); P.hdT = t; P.hdD = D; }
  /* a walk's foot and hop at time T (the step's, or the frame's own): a hop of a step, then a pause; o[2] 1 once done */
  var WKA = [0, 0, 0];
  function walkAt(P, T, o) {
    var wk = P.walk, k = Math.floor((T - wk.t0) / 0.45), f = ((T - wk.t0) % 0.45) / 0.22;
    if (k >= wk.n) { o[0] = wk.x0 + wk.dir * wk.step * wk.n; o[1] = 0; o[2] = 1; }
    else { o[0] = wk.x0 + wk.dir * wk.step * (k + ease(Math.min(1, f))); o[1] = f < 1 ? Math.sin(Math.PI * f) : 0; o[2] = 0; }
    return o;
  }
  /* a walk planned to stay on the stroke: no more steps than the flat ledge middles reach that way (the ledges along
     the stroke, each handing on to the next), so it never stops past a stroke's end and snaps back; none if no room */
  var WALK_DY = 2;   // px: the most its feet's height may change over a walk (the stroke's level: the planned-walk test's own 2)
  function newWalk(P, dir, n, step, t0, gap) {
    var L = ledges(), li = P.li, x = P.x, g, e, m, i, o;
    for (g = 0; li >= 0 && g < 64; g++) {   // (each ledge's flat middle: the point either side of its own; a link's, its ends)
      m = L[li].pts; e = m[m.length > 2 ? (m.length >> 1) + dir : dir > 0 ? 1 : 0][0];
      if (g && (e - x) * dir <= 0) break;   // (a ledge that takes it no farther: the stroke ends here)
      var ye = surfY(m, e); if (ye === ye && Math.abs(ye - P.fy) > WALK_DY) break;   // (2026-12-10) nor one where the stroke has fallen or risen from its own height: a walk is a few steps along the level (ledge 6's ran on to where the stroke curls down 2.2 px, past the planned-walk test's 2)
      x = e; li = nearLedge(x + dir / 2, P.fy, li);
    }
    for (i = 0; gap && i < PERCHED.length; i++) {   // (it stops gap short of a neighbour ahead on its row, where it stands or is walking to)
      o = PERCHED[i].P; if (!o || o === P || o.li < 0 || Math.abs(o.fy - P.fy) > 1.2 * gap) continue;
      e = o.walk ? o.walk.x0 + o.walk.dir * o.walk.n * o.walk.step : o.x; if ((e - P.x) * dir > 0 && (x - e) * dir > -gap) x = e - dir * gap;
    }
    n = Math.min(n, Math.floor(Math.max(0, (x - P.x) * dir) / step));
    return n > 0 ? { dir: dir, n: n, step: step, t0: t0, x0: P.x } : null;
  }
  function perchedStep(b, dt, C) {
    var P = b.P, r = b.r, cl = skyCls(), roost = b.kind === 'crow' && P.li >= 0 && (cl === 'moon' || cl === 'glow' || cl === 'blue');   // (a crow on the name from dusk to dawn roosts: it stays, tucked, still but for a rare rouse)
    if (P.wake && t >= P.wake) { P.wake = 0; if (P.wakeNew) RO.F = null; leave(b, 'roost'); return; }   // (a new group: its first up leads it)
    if (P.li < 0) {   /* on the tip: the feet the tip's, the body a pendulum to its motion; off when it moves fast, steers, goes or nears the edge */
      /* it leans to the tip's pull as a bird on a moving perch does, atan(a / g) of it (a at the perch's depth, m/s2; up
         to 60 deg), beats its wings to keep its balance past 1 g and lets go past 2 g (the hub's audit, 2026-11-30: a
         200 px/s sweep pulled 4 g and it leaned 0.5 deg: https://pmc.ncbi.nlm.nih.gov/articles/PMC4831827) */
      P.swingP = P.swing; var aw = PW.psx * P.D * VW.tanX / (W / 2), ag = Math.abs(aw) / G, w0 = TAU * 2.5;
      P.swingV += (w0 * w0 * (-Math.atan(aw / G) / 0.8 - P.swing) - 1.4 * w0 * P.swingV) * dt; P.swing += P.swingV * dt; P.swing = clamp(P.swing, -1.3, 1.3);
      if (ag > 1 && !P.act) P.act = { k: 'wings', t0: t, T: 0.6 };
      var sp = len3(PW.pvx, PW.pvy, 0);
      if (PTR.gone || PTR.steer || sp > PJ_JERK || ag > 2 || ptrEdge(20)) { leave(b, 'tip'); return; }
    }
    if (P.walk && t >= P.walk.t0) {   /* a side-step (or a walk along the stroke): a hop of a step, pausing between */
      walkAt(P, t, WKA); P.x = WKA[0]; P.hop = WKA[1]; if (WKA[2]) P.walk = null;
      var Lg = ledges()[P.li]; if (Lg) { var Q = Lg.pts, e0 = Q[0][0], e1 = Q[Q.length - 1][0]; if (P.x < e0 || P.x > e1) { var L2 = nearLedge(P.x, P.fy, P.li); if (L2 >= 0) P.li = L2; else { P.x = clamp(P.x, e0, e1); P.walk = null; } } }
    } else P.hop = 0;
    /* its body over its feet where they are this step (after any step it takes) */
    if (!perchWorld(b, C, dt)) { leave(b, 'lost'); return; }
    cp3(b.p, P.at); cp3(b.v, P.v);
    /* its turns: by steps, never a rotation in place; now and then a hop round */
    if (P.yawTo !== P.yaw && t - P.yawT >= P.yawD) P.yaw = P.yawTo;
    if (P.roAt && t >= P.roAt && !P.act && !P.walk && t - P.yawT >= P.yawD && t - P.ptT >= P.ptD && P.li >= 0) {   /* it roosts: drawn in over RO_IN s, standing up into its upright band if it leans */
      P.roAt = 0; P.roOn = true; roTo(P, 1, RO_IN);
      if (P.pt1 < PT_UP[0]) { P.pt0 = ptNow(P, t); P.ptB = PT_UP; P.pt1 = mix(0.5 + 0.5 * nz(P.ptK + 49), PT_UP[0], PT_UP[1]); P.ptT = t; P.ptD = RO_IN; }   // (upright from then: its band too)
    }
    if (t >= P.hdNext && t - P.yawT >= P.yawD && !P.roOn) { headTo(b, P.yaw, HEAD_D); P.hdNext = t + HEAD_D + headStill(b); }   // (a look round, between its turns)
    if (t >= P.ptNext && t - P.yawT >= P.yawD && !P.act && !P.walk && !P.roOn) { P.pt0 = ptNow(P, t); P.pt1 = ptPick(b); P.ptT = t; P.ptD = mix(0.5 + 0.5 * nz(P.ptK + 3 + 13 * P.ptN), PT_D[0], PT_D[1]); P.ptNext = t + P.ptD + ptGap(b); }   // (a shift of its weight)
    /* (comfort moves, the hub's pick: idle motion for a perched guest) a rouse once soon after it lands, and once it has
       stayed 20 s one wing-stretch: both of perch A's chevron, slow (230: the rouse at 1.5 Hz, drawn under 4 Hz), its feet on the ink:
       https://doi.org/10.1111/j.1749-6632.1988.tb38594.x */
    if (!P.act && !P.walk && t - P.yawT >= P.yawD && !P.roOn) {
      if (P.rz && t >= P.rz) { if (P.kind !== 'name' && P.kind !== 'line' && P.kind !== 'credit') P.act = { k: 'rouse', t0: t, T: 0.8 }; P.rz = 0; }   // (never on the name, nor on the line or the credit (its wings raised there stand in the line above), nor a stretch: raised or shaken out there its wings stand in the letters' strokes, the hub, 2026-12-10 09:44Z, 13:08Z)
      else if (!P.sw && !roost && t - P.tt > 20 && P.kind !== 'name' && P.kind !== 'line' && P.kind !== 'credit') { P.act = { k: 'wings', t0: t, T: pick(r, [1.2, 1.6]) }; P.sw = 1; }   // (facing any way: standing up, its wings let down beside its tail stand up with it, from behind or before as from the side (260 PERCH: the stretch); seated, end-on they stood as an upright Y, and it waited until it had turned)
    }
    if (t >= P.nextAct && !P.act && !P.walk && !P.roOn) {
      var u = r(), to = null;
      /* its turns, through any angle and at random (the owner, 2026-11-30: "Shouldn't they be 360°"; 2026-12-25: "they
         should face in random directions": the wind's pull on them gone): now and then a hop round, or a step either way */
      if (u < 0.15 && t - P.tt > 2) { to = P.yaw + (r() < 0.5 ? -1 : 1) * pick(r, [90, 180]); P.yawD = pick(r, P.up ? [0.35, 0.6] : [0.2, 0.4]); P.hopTurn = !P.up; }   // (never in its first 2 s down) (on the small text round on its feet, no hop: a hop lifts it a sixth of its height, into the line above, and off a glyph a few px wide)
      else if (u < 0.7) { to = P.yaw + (r() < 0.5 ? -1 : 1) * pick(r, [10, 40]); P.yawD = pick(r, [0.12, 0.2]); P.hopTurn = false; }
      if (to !== null) { to = apartYaw(b, to); if (P.kind !== 'name' || inkPts(b, C, to) <= inkPts(b, C, P.yaw)) { var wn = to - yawN(to); P.yaw0 = P.yaw - wn; P.yawTo = to - wn; P.yawT = t; headTo(b, P.yawTo, P.yawD); P.hdNext = Math.max(P.hdNext, t + P.yawD + headStill(b)); } }   // (on the name, never a turn into the strokes beside it: 230 inkPts)   // (each turn counted from where it ends, as -180 to 180 deg: whole turns taken off the turn's two ends, which draw the same, its yaw stepping to the end at the turn's end as ever (taken off its yaw at the start, it stepped mid-turn: 21 sweeps in the life test); its turns at random, never drawn back toward a facing, wound it on, -565 to 565 deg in one turn of a test's)
      else if (u < 0.82 && P.kind === 'name' && !roost) { var ps = perchSpan(b, P.k), nw = Math.min(3, Math.floor((P.rw - REACH[0]) / (0.08 * ps / nameMap()[2]))); if (nw >= 1) P.walk = newWalk(P, r() < 0.5 ? -1 : 1, 1 + Math.floor(r() * nw), 0.08 * ps, t, 0.7 * ps); }   // (as far as its ledge's reach clear of ink allows: 260 rw)
      P.nextAct = t + pick(r, roost ? [12, 30] : [4, 12]);
    }
    if (P.act && t - P.act.t0 > P.act.T) P.act = null;
    /* it leaves: by its own wish, or to a flock of its kind passing */
    if (roost || P.wake) return;   // (a roosting crow, or one waiting its turn in the morning's departure)
    if (P.goT !== undefined && t >= P.goT && !P.roOn && !(t - P.yawT < P.yawD)) { leave(b, 'pair'); return; }   // (with a neighbour that went: pairGo)
    if (t >= P.stay) { leave(b, 'wish'); return; }
    if (P.li >= 0 && t - P.tt > PDWELL && STEPS % 20 === b.id % 20 && !(t - P.yawT < P.yawD) && !P.roOn) { var J = passingFlock(b, C); if (J && t - PW.jn[0] >= JOIN_W) { leave(b, 'join', J); return; } }   // (two leaves at most in any JOIN_W s before it, any but a startle (leave keeps their times: with groups of up to 8, a pair's follower and two joins went within 1.05 s, 390x844 seed 4): the hub, 2026-12-26 21:33Z, "They leave in ones and twos, or together when startled"; a flock passing took three at once)   // (never in the middle of a turn: a join waits for its end, as a startle cannot; a hop-turn stopped in a frame to leave jumped 1.1x the 240 Hz bound, PR C)
  }
  var JOIN_W = 1.5;
  function nearLedge(x, y, not) { var L = ledges(), best = -1, bd = 12; for (var i = 0; i < L.length; i++) { if (i === not) continue; var d = Math.abs(surfY(L[i].pts, x) - y); if (d < bd) { bd = d; best = i; } } return best; }   // (surfY NaN off a ledge: never under bd)
  function passingFlock(b, C) {
    for (var i = 0; i < FLOCKS.length; i++) {
      var F = FLOCKS[i]; if (F.far || F.kind !== b.kind || !F.lead || F.lead.st !== 'fly' || F === b.F || F === RO.F || F.m.length < 2 || F.crossA || (F.goal && F.goal.k === 'sink')) continue;   // (a bold one stays: it never follows the morning's flock; nor does any bird join a crossing, which passes straight on)   // (nor a flock going down into the sea of cloud: not passing, and in it unseen; the clicked gull of click 12 left its letter for one 197 m off and 30 m inside it, and kept it from being taken out, the hub's 2026-12-09)
      var dx = F.lead.p[0] - b.p[0], dy = F.lead.p[1] - b.p[1], dz = F.lead.p[2] - b.p[2];
      if (dx * dx + dy * dy + dz * dz < 200 * 200) return F;
    }
    return null;
  }

  /* ---------------- leaving ---------------- */
  /* the crouch and the lean (0.12-0.3 s; 0.05-0.12 s startled), the leap, the strong beats; then a bird of the air on a goal (to the flock
     that passes, or one any bird may draw: out into the distance, by the eye, down into the cloud, on) */
  function leave(b, why, J) {
    var P = b.P; if (!P || P.leaving) return;
    if (b.st !== 'perch') { toAir(b, J); return; }
    if (why !== 'startle') { PW.jn[0] = PW.jn[1]; PW.jn[1] = t; }   // (the last two calm leaves' times: a join waits for JOIN_W after the first of them)
    var h0 = P.hop || 0; if (P.walk && t >= P.walk.t0) { walkAt(P, t, WKA); P.x = WKA[0]; h0 = WKA[1]; }   // (a walk ends where it is: the take-off from there)
    P.walk = null; P.hop = 0;
    if (P.yawTo !== undefined && t - P.yawT < P.yawD && t >= P.yawT) {   /* a turn it left in: held where it is, its hop's lift handed to the leave (the turn's pose ignores the crouch: at its end the crouch and lift came in at once, 2.6 px in a 144 Hz frame) */
      var tu = (Math.min(t, Math.max(TD, P.yawT)) - P.yawT) / P.yawD;   // (held where it was last drawn, at the frame's time a step behind the step's: at the step's time a hop-turn of 160 deg in 0.26 s jumped on by a step's share of it, 1.48x the 144 Hz bound, PR C)
      h0 = Math.max(h0, (P.hopTurn ? 3.2 : 0.7) * Math.sin(Math.PI * tu));   // (the turn's lift, 0.16 or 0.035 of the span, as a hop's share of 0.05)
      P.yaw = P.yaw0 + (P.yawTo - P.yaw0) * ease(tu); P.yawD = 0;
      P.hd0 = P.hd1 = headNow(P, Math.min(t, Math.max(TD, P.hdT))); P.hdD = 0;   // (its head held where it was drawn, too)
    }
    var tc = why === 'startle' ? pick(b.r, [0.05, 0.12]) : pick(b.r, [0.12, 0.3]), wk = roWake(P, why === 'startle' ? 0.7 * tc : undefined);   // (roosting, it wakes first: startled, in its crouch, awake before its leap)
    if (why === 'wish') pairGo(b);
    P.act = null; P.leaving = { t0: why === 'startle' ? t : t + wk, why: why, J: J, tc: tc, hop0: h0 };   // (a hop in the air at the leave eased down over the crouch, never dropped: the hub's review 3)
  }
  /* they leave in ones and twos (the hub, 2026-12-26 21:33Z: "They leave in ones and twos, or together when startled"): one
     going of its own wish takes one in PAIR_P of those that came down with it (its group), awake, perched and not on its
     way already, PAIR_T s after it; the startle (jab) is the row together, as ever */
  var PAIR_P = 0.4, PAIR_T = [0.3, 1.2];
  function pairGo(b) {
    var P = b.P; if (!P.grp || b.r() >= PAIR_P) return;
    for (var i = 0; i < PERCHED.length; i++) { var o = PERCHED[i]; if (o === b || o.st !== 'perch' || !o.P || o.P.grp !== P.grp || o.P.leaving || o.P.goT !== undefined || o.P.roOn || o.P.wake) continue; o.P.goT = t + pick(o.r, PAIR_T); return; }
  }
  function leavingStep(b, dt, C) {
    var P = b.P, L = P.leaving, u = t - L.t0;
    if (!perchWorld(b, C, dt)) { toAir(b, L.J); return; }
    if (u < L.tc) { cp3(b.p, P.at); cp3(b.v, P.v); return; }
    /* the leap: off the perch at its own push, the way it faces and up (toward the eye, half as much: never at it) */
    var hs = Math.sin(P.yaw * DEG) * 0.65, hc = Math.cos(P.yaw * DEG) * 0.65, up = 0.75; if (hc < 0) hc *= 0.5;
    var ax = C.r[0] * hs + C.f[0] * hc + C.u[0] * up, ay = C.r[1] * hs + C.f[1] * hc + C.u[1] * up, az = C.r[2] * hs + C.f[2] * hc + C.u[2] * up, al = len3(ax, ay, az) || 1, push = pick(b.r, [3, 4.2]);
    b.v[0] = P.v[0] + ax / al * push; b.v[1] = P.v[1] + ay / al * push; b.v[2] = P.v[2] + az / al * push;
    cp3(b.p, P.at);
    toAir(b, L.J, true);
  }
  /* back in the air: its flight state from its motion now; a few strong beats; a goal */
  function toAir(b, J, leapt) {
    var P = b.P, ro = P && P.leaving && P.leaving.why === 'roost';
    if (ro && RO.F && RO.F.lead && FLOCKS.indexOf(RO.F) >= 0) J = RO.F;   // (the morning's departure: one loose flock, each joining the first up)
    if (ro) b.offT = t + 120;   // (off to feed: not down on the words again for two minutes; PC GPU's dusk-to-dawn frames: one came back 2.8 s after the roost left)
    perchFree(b); b.fa = false;   // (the visit's first arrival an ordinary gull once off its perch: counted in the sky's flocks again, 212 disperse)
    var st = b.st; b.st = 'fly'; b.vLo = b.vHi = 0;
    var ax = b.v[0] - WINDV[0], az = b.v[2] - WINDV[2], hz = Math.sqrt(ax * ax + az * az);
    b.psi = Math.atan2(ax, az);
    if (P && st === 'perch') { b.lvY = P.yaw; b.lvP = ptNow(P, t); b.lvT = t; }   // (its attitude eased out of the perched one: 230 poseFly)
    b.V = Math.max(0.75 * b.K.v, Math.sqrt(ax * ax + b.v[1] * b.v[1] + az * az)); b.gam = clamp(Math.atan2(b.v[1], Math.max(hz, 0.5)), -b.K.dive * DEG, b.K.climb * DEG); b.phi = 0;
    b.burst = leapt ? { t0: t, n: 3 + Math.floor(b.r() * 3) } : null;
    if (J && J.lead) {   /* to the flock: a place at its end, flown into */
      if (b.F && b.F !== J) { var F0 = leaveFlock(b); if (!F0.m.length) dropFlock(F0); }
      var q = endPlace(J); q[2] = 0.3; b.F = J; b.slot = q; catchUp(J); J.m.push(b); J.off = false; J.lk = true;   // (a bird joining: the flock is judged again with it, from this frame)
    } else {
      if (!b.F) soloFlock(b);
      var r = b.r, g = ro ? 'commute' : weighted(r, [['out', 30], ['commute', 35], ['sink', 15], ['pass', 20]]);
      if (g === 'pass' && t < POP.passT) g = 'commute';
      if (!NIGHT_K[b.kind] && skyCls() === 'moon') g = 'sink';   // (night: a crow, swallow or finch off the words goes down to roost, physics: birds/day)
      if (g === 'pass') passTaken(r);
      newGoal(b.F, g, r, skyCls());
      if (ro) RO.F = b.F;
    }
  }
  /* first light after the night: the roost on the name leaves as one, the crouch running down the row in 0.25-0.7 s
     (jackdaws' mass departures last seconds; a startled rook flock is up in 0.7 s: delight-life 1), one bold bird now
     and then staying; some mornings in pairs over 10-30 s instead. On the sky's state, never a timer */
  var RO = { cls: '', F: null, row: [], r: null, pairs: false, elig: false };   // (r: the morning's own stream, the roost's draws apart from the sky's other ones: PR C's crossings moved them)
  function onLetters(o) { return o.st === 'perch' && o.P && o.P.li >= 0; }   // (perched on the words, not the pointer)
  function byX(a, c) { return a.P.x - c.P.x; }
  var RO_PAIRS = 0.25;   // (a row of more than 3: the share of mornings it leaves in pairs instead, test/unit/roost.mjs)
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
    if (bold >= 0) row[bold].P.stay = t + pick(r, PSTAY);   // (the bold one stays on a while)
    for (i = 0; i < n; i++) { if (i === bold) continue; var g = pairs ? k >> 1 : k; row[i].P.wake = t + 0.02 + g * T / Math.max(1, m - 1); row[i].P.wakeNew = pairs ? !(k & 1) : !k; k++; }
  }

  /* ---------------- the pointer, a jab, a click ---------------- */
  var CLKQ = [];
  function pointerStep(dt, C) {
    var was = !PTR.gone, ox = PTR.x, oy = PTR.y;
    PW.qx = PW.fx; PW.qy = PW.fy;   // (the perch on the pointer as the last step had it: a bird riding it is posed at the frame's time, between the two)
    if (HOST.pointer) HOST.pointer(PTR); else PTR.gone = true;
    if (PTR.gone || !was) { PW.pvx = PW.pvy = PW.pax = PW.pay = PW.psx = PW.ptrStill = PW.fvx = PW.fvy = 0; PW.fx = PW.qx = PTR.x; PW.fy = PW.qy = PTR.y; }
    else {
      var fe = Math.exp(-PTR_W * dt), fqx = PW.fx - PTR.x, fqy = PW.fy - PTR.y, fcx = PW.fvx + PTR_W * fqx, fcy = PW.fvy + PTR_W * fqy;   // (exact over the step, at any step's length)
      PW.fx = PTR.x + (fqx + fcx * dt) * fe; PW.fy = PTR.y + (fqy + fcy * dt) * fe; PW.fvx = (PW.fvx - PTR_W * fcx * dt) * fe; PW.fvy = (PW.fvy - PTR_W * fcy * dt) * fe;   // (the perch on the pointer follows its tip critically damped: a pointer that stops dead (a hand, a window's edge) is never a perch that does, which a bird coming down onto it followed in a step, 1.84x the form bound at 240 Hz)
      var vx = (PTR.x - ox) / dt, vy = (PTR.y - oy) / dt, k = Math.min(1, dt / 0.05);
      var nvx = PW.pvx + (vx - PW.pvx) * k, nvy = PW.pvy + (vy - PW.pvy) * k;
      PW.pax = (nvx - PW.pvx) / dt; PW.pay = (nvy - PW.pvy) / dt; PW.pvx = nvx; PW.pvy = nvy; PW.psx += (PW.pax - PW.psx) * Math.min(1, dt / 0.1);   // (psx: its pull as the bird on it feels it, over 0.1 s)
      var sp = len3(nvx, nvy, 0);
      PW.ptrStill = sp < PJ_SLOW ? PW.ptrStill + dt : 0;
      if (sp > PJ_JAB) jab(PTR.x, PTR.y, sp);
    }
    if (HOST.clicks) { HOST.clicks(CLKQ); for (var i = 0; i + 1 < CLKQ.length; i += 2) clickBird(CLKQ[i], CLKQ[i + 1], C); }
  }
  /* a jab (the pointer quick, near a perched bird): it startles, and the startle runs down the row, each bird a beat
     after the one before it (120-250 ms), a bold one or two staying */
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
  /* a click: a bird of the sky where it was clicked, in the world (at a gull's distance there), off on its way */
  var CQ = [0, 0, 0];
  function clickBird(x, y, C) {
    if (HOST.reduced() || FORCED) return null;
    var r = vstream(8000 + (++PW.k)), kind = weighted(r, [['gull', 70], ['crow', 20], ['swallow', 10]]);
    if (skyCls() === 'moon') kind = 'gull';   // (at night a gull: crows and swallows roost, physics: birds/day; drawn first all the same, the click's stream unchanged)
    var b0 = { S: SORTS[kind], sz: B_SPAN * SORTS[kind].size * MODEL_K }, D = perchDepth(b0, 0.55);   // (a little beyond the perches: its span about 2.3 a mid bird's there, so it can come down soon)
    rayAt(C, x, y, D, CQ);
    var F = newFlock(CQ[0], CQ[1], CQ[2], Math.atan2(C.f[0], C.f[2]) + (x < W / 2 ? -0.9 : 0.9), skyCls(), ['single', kind, 1], 1), b = F.lead;
    b.v[0] = LVC.vx + C.u[0] * 3; b.v[1] = LVC.vy + C.u[1] * 3; b.v[2] = LVC.vz + C.u[2] * 3;
    var ax = b.v[0] - WINDV[0], az = b.v[2] - WINDV[2]; b.psi = Math.atan2(ax, az); b.V = Math.max(b.K.v, len3(ax, 0, az)); b.gam = 10 * DEG;
    b.burst = { t0: t, n: 4 + Math.floor(r() * 2) };
    return b;
  }

  /* (the hub, 2026-12-09: "make it instant") the visit's first arrival on the name, placed at the cut: one gull, now and
     then two, just beyond the window's edge (in a side wind its downwind one, else the one nearer its letter), a little
     over the letter and 12 m behind its perch, closing on it with the eye's way; its last leg begun at once (from just
     over the edge the line to the perch lies in view, 262's reason for the gate): in view within a fraction of a second,
     down by 3-4 s at the perched gull's size. Its own stream and flock keys, so the sky's other draws are as they were;
     after it the arrivals are the memoryless turns (PNOTICE) as ever. Never under reduced motion or forced colours, nor
     for a still view (the step returns before the seed) */
  var FA_OX = [0, 0.15, 0.3, 0.5], FA_PAIR = 0.25, FA_OUT = 0.03, FA_UP = 0.06, FA_VC = 1.4;   // (a pair's share; out past the edge, a share of the width; over the letter, of the height; its pace as it enters, against its last leg's opening pace (262 closeOn): a bird already on its way in, eased to the leg's pace in its first half second)
  /* (the hub, 2026-12-10 09:28Z and 09:48Z: readable from its first frame) its way in at FA_ANG to the eye's ray, held
     there by a spiral about the eye (down the ray, a sickle; a straight way in from the edge, as the ray swings across the
     window, began down it or ended side-on), never under FA_RAY; gliding (262: a beat seen side-on stands upright), its bank
     capped at FA_BANK (210); its wings' line, square to its way through the air (the wind's crab in it), FA_WR off the ray
     (measured on the drawn gulls: within 10 deg of it the M stands upright, a bar (the band kept 6 deg clear of that: the way planned and the way flown differ by up to 5); 30 deg or more off it, across the view,
     it draws flat, a share); raised by FA_UPW where they lie across the view, by FA_UPF on a flying eye (its way through the air mostly
     the eye's); in from deeper, or (to keep its wings off the ray in a wind toward the eye) out from nearer, at the perch's
     height, FA_OUTP the worse; eased into the line to its perch over FA_BL m before its landing (PLAND_D), which takes at
     most FA_LT s (on its spiral it comes in across its line, slower closing: else down by 4.5 s, not 3.8) */
  var FA_ANG = 60 * DEG, FA_RAY = 60 * DEG, FA_BANK = 10, FA_WR = [16 * DEG, 28 * DEG], FA_UPW = 0.3, FA_UPF = 0.6, FA_UPA = 7 * DEG, FA_OUTP = 8 * DEG, FA_FLY = 3, FA_TRIES = 6, FA_BL = 8, FA_LT = 1.8, FA_CL = 0.5, FA_LEN = 46;
  /* the spiral about the eye from where a bird is (Q) to a perch (A): its way at an angle B to the inward ray (horizontal),
     tan B = the turn about the eye left over the log of the range's ratio left (a log spiral: B held all the way) */
  var FAU = [0, 0, 0], P0FA = { at: null };
  function spiralB(Q, A, C) {
    var qx = Q[0] - C.pos[0], qz = Q[2] - C.pos[2], ax = A[0] - C.pos[0], az = A[2] - C.pos[2];
    return Math.atan2(Math.abs(angDiff(Math.atan2(ax, az), Math.atan2(qx, qz))), Math.log(len3(qx, 0, qz) / (len3(ax, 0, az) || 1)));
  }
  /* the way along it (unit, o), down to the perch's height evenly over the way left, eased into the line to the perch
     from PLAND_D + FA_BL m to PLAND_D; false inside that (262: straight in). 262 closes along it at the tau-dot law's pace,
     quicker along it as it comes in across its line (never more than 1 / FA_CL) */
  function faAim(b, P, C, o) {
    var A = P.at, qx = b.p[0] - C.pos[0], qz = b.p[2] - C.pos[2], ax = A[0] - C.pos[0], az = A[2] - C.pos[2], rq = len3(qx, 0, qz) || 1, ra = len3(ax, 0, az) || 1;
    var dA = len3(b.p[0] - A[0], b.p[1] - A[1], b.p[2] - A[2]), wS = smoothK(PLAND_D, PLAND_D + FA_BL, dA); if (!(wS > 0)) return false;   // (eased into the straight line to the perch before its landing: in at it, closing)
    var th = Math.atan2(qx, qz), dth = angDiff(Math.atan2(ax, az), th), L = Math.log(rq / ra), B = Math.atan2(Math.abs(dth), L), sg = dth < 0 ? -1 : 1;
    var hx = Math.cos(B) * -qx / rq + Math.sin(B) * sg * Math.cos(th), hz = Math.cos(B) * -qz / rq - Math.sin(B) * sg * Math.sin(th);
    var sh = Math.max(Math.abs(L) * 0.5 * (rq + ra) / Math.max(Math.abs(Math.cos(B)), 0.2), len3(b.p[0] - A[0], 0, b.p[2] - A[2]), 1), vy = (A[1] - b.p[1]) / sh, n = len3(hx, vy, hz) || 1;
    o[0] = hx / n; o[1] = vy / n; o[2] = hz / n;
    if (wS < 1) {   // (never nearer the eye's ray than FA_RAY: an entry begun this near its perch eases only so far)
      var lx = (A[0] - b.p[0]) / dA, ly = (A[1] - b.p[1]) / dA, lz = (A[2] - b.p[2]) / dA, sx = o[0], sy = o[1], sz = o[2];
      for (var w = wS; w <= 1.001; w += 0.1) { o[0] = lx + (sx - lx) * w; o[1] = ly + (sy - ly) * w; o[2] = lz + (sz - lz) * w; n = len3(o[0], o[1], o[2]) || 1; o[0] /= n; o[1] /= n; o[2] /= n; if (Math.abs(o[0] * qx + o[2] * qz) <= Math.cos(FA_RAY) * rq * len3(o[0], 0, o[2])) break; }
    }
    return true;
  }
  var FAHI = 0, FAQ = [0, 0, 0], FB = { at: null }, FBB = { p: FAQ };
  /* its wings' line off the eye's ray on the spiral from the edge point (x, y) at depth D, where it enters and where it eases
     into its line, at its entry's pace and the leg's: 0 inside FA_WR, else how far out (under it, by 10 more: never while
     another way keeps off it); FAHI, the most */
  function faWing(b, P, C, x, y, D, A, vx, vz) {
    rayAt(C, x, y, D, FAQ); FB.at = A; var lo = 9, hi = -9;
    for (var e = 0; e < 2; e++) {
      if (!faAim(FBB, FB, C, FAU)) break; var d = len3(A[0] - FAQ[0], A[1] - FAQ[1], A[2] - FAQ[2]);
      var v1 = closeOn(b, P, FAQ[0] - A[0], FAQ[1] - A[1], FAQ[2] - A[2], d, Math.max(d, 8));
      for (var q = 0; q < 3; q++) {   // (at its pace as it enters, at the leg's (262 closeOn) it is eased to, and between)
        var vc = v1 * (1 + (FA_VC - 1) * q / 2), hx = vx + FAU[0] * vc - WINDV[0], hz = vz + FAU[2] * vc - WINDV[2], rx = FAQ[0] - C.pos[0], rz = FAQ[2] - C.pos[2];
        var wr = Math.PI / 2 - Math.acos(Math.min(1, Math.abs(hx * rx + hz * rz) / ((len3(hx, 0, hz) * len3(rx, 0, rz)) || 1)));   // (its wings' line off the eye's ray: square to its heading through the air)
        lo = Math.min(lo, wr); hi = Math.max(hi, wr);
      }
      for (var k = 0; k < 3; k++) FAQ[k] = A[k] + (FAQ[k] - A[k]) * (PLAND_D + FA_BL) / (d || 1);   // (then where it eases into the line to the perch)
    }
    FAHI = hi; return lo < FA_WR[0] ? lo - FA_WR[0] - 10 : -Math.max(hi - FA_WR[1], 0);   // (too near the ray it stands upright, a bar: never while another way keeps off it; too far off, it draws flat, a share)
  }
  /* the window height at the edge x, depth D, of the world height y (above the window: its top edge) */
  function edgeY(C, x, D, y) { var nx = (2 * x / W - 1) * VW.tanX, ny = ((y - C.pos[1]) / D - C.f[1] - C.r[1] * nx) / (C.u[1] || 1); return Math.max(H / 2 * (1 - ny / VW.tanY), -FA_OUT * H); }
  function perchPxM(D) { return (W / 2) / (VW.tanX * D); }   // (window px a metre at depth D)
  /* the spiral's way in to perch P from its edge (sd, then the other), its depth and height: the score (faWing's, 0 inside
     FA_WR) and, into FS2B, the depth, height, edge x, the raise and the perch's point */
  var FS2B = new Float64Array(7), FB2 = new Float64Array(7), FBA = new Float64Array(7), FAA = [0, 0, 0], FAQ2 = [0, 0, 0], FT2 = [0, 0], FZD = [], FZY = [], FZB = [];
  function faSolve(b, P, C, i, sd, vx, vz, ox) {
    var A = FAA, Q = FAQ2, ft = FT2; perchFoot(P, ft);
    var D0 = perchDepth(b, P.k), D = D0, ex0 = sd < 0 ? -(ox || FA_OUT) * W : (1 + (ox || FA_OUT)) * W, ey0 = ft[1] - FA_UP * H - 0.04 * H * i;
    rayAt(C, ft[0], ft[1], D0, A);
    /* the spiral: in from deeper at FA_ANG to the ray or up to 30 deg more, then out from nearer (its edge point at the
       perch's height over the letter), the first that keeps its wings' line inside FA_WR, else the nearest to it */
    var bw = -Infinity, up = 0, yA = A[1] + FA_UP * H / perchPxM(D0), ey = ey0, exB = ex0, ex1 = ex0;   // (its true best returned, even where every way lies near the ray: firstArrival's fallback)
    for (var si = 0; si < 2 && bw < 0; si++) for (var o = 0; o < 2 && bw < 0; o++) {   // (from its downwind edge; from the other only where no way from it keeps its wings off the ray)
      ex0 = si ? W - ex1 : ex1;
      var nz = 0;
      for (var dz = o ? -0.45 * D0 : 0; dz <= (o ? 0 : 60); dz += 0.25) { var yy = o ? edgeY(C, ex0, D0 + dz, yA) - 0.04 * H * i : ey0; rayAt(C, ex0, yy, D0 + dz, Q); if (len3(Q[0] - A[0], Q[1] - A[1], Q[2] - A[2]) < PLAND_D + FA_BL) continue; /* (begun far enough out to fly its way in before its landing: on a phone the edge lies within PLAND_D of a letter at its own depth) */ var B = spiralB(Q, A, C); FZD[nz] = dz; FZY[nz] = yy; FZB[nz] = o ? Math.PI - B : B; nz++; }
      for (var g = 0; g <= 30 && bw < 0; g += 5) {
        var eg = 9, dg = 0, yg = ey0;
        for (var q = 0; q < nz; q++) { var e = Math.abs(FZB[q] - FA_ANG - g * DEG); if (e < eg) { eg = e; dg = FZD[q]; yg = FZY[q]; } }
        if (eg > 5 * DEG) continue;
        var wg = faWing(b, P, C, ex0, yg, D0 + dg, A, vx, vz) - (o ? FA_OUTP : 0);   // (out from nearer only to keep its wings off the ray: in from deeper is the shorter way, and lands sooner)
        if (wg > bw + 1e-9) { bw = wg; D = D0 + dg; ey = yg; exB = ex0; up = FAHI > FA_WR[1] + FA_UPA ? FA_UPW : 0; }
      }
    }
    FS2B[0] = D; FS2B[1] = ey; FS2B[2] = exB; FS2B[3] = up; FS2B[4] = A[0]; FS2B[5] = A[1]; FS2B[6] = A[2];
    return bw;
  }
  function firstArrival(C) {
    if (HOST.reduced() || FORCED || !ledges().length) return;
    var r = vstream(8900), n = r() < FA_PAIR ? 2 : 1, k0 = POP.k, bk0 = BK, ap = PW.appr; POP.k = 60000; BK = 900000;   // (its own flock and bird numbers: the sky's other birds keep theirs)
    var cl = skyCls(), kd = cl === 'glow' || cl === 'blue' ? 'crow' : 'gull', F = newFlock(C.pos[0], C.pos[1], C.pos[2], 0, cl, [n > 1 ? 'pair' : 'single', kd, n], 1);   // (the hub, 2026-12-11 00:10Z: at afterglow and blue hour a crow coming in to roost, the roost's own story; a gull there took the dusk roost's places and sent the visit's draws another way: 3 crows on the name by dusk in 2 of 12, from 6) if (!F) { POP.k = k0; BK = bk0; return; }
    var fl = HOST.flight(PASSF), vx = LVC.vx, vz = LVC.vz, Q = [0, 0, 0], A = [0, 0, 0], ft = [0, 0], sd = 0, M = F.m.slice();   // (M: a copy, each split off its flock by its approach)
    if (fl.ok) { vx = fl.speed * Math.sin(fl.psi); vz = fl.speed * Math.cos(fl.psi); }   // (the eye's way: its measured velocity is none at a cut)
    for (var i = 0; i < M.length; i++) {
      /* (the hub, 2026-12-10 13:08Z: a ledge chosen fresh, the letter first) up to FA_TRIES draws, the first with a way in
         that keeps its wings off the ray (on a narrow phone, or in a wind toward the eye, a letter may have none from either
         edge: then the next draw's), else the best of them. (the hub, 2026-12-11 02:01Z) Any letter but the D: its ledges
         lie under the name box's top (260 top), and its way in is drawn upright on a held eye. On 960x600 (seed 1) a pair's
         second crossed the name to it with its bank held to FA_BANK, flew straighter than its spiral, and came square to the
         ray: 0.8 deg off it 13 m from its perch, drawn 17 px upright. On 390x844 (seeds 1, 5 and 6) the D lies by the edge it
         comes in from, and its short way dives 17-18 deg to the swash, drawn 42-46 px upright from its first frame. Without
         it: 42/42 down by 4 s on every window, the eye flying and held, no upright line, least angle to the ray 48-57 deg. The
         D's ledges stay for every later landing (18-21 % of them) */
      var b = M[i], P = null, bw = -9, aw = -Infinity, aP = null;
      /* (the hub, 2026-12-10 23:13Z) where no draw has a way in from just past the edge, from farther out (FA_OX, of the
         width): a wind toward the eye on a phone held still turned every usual way's heading through the air across the
         view, its wings' line down the ray, and the narrow window left no room for the way out from nearer (seeds 4 and 6:
         no first arrival on any sky); from farther out that way has its room, its wings off the ray, readable as any */
      /* (the hub, 2026-12-26 21:33Z: ledges on every letter that holds the upright bird) a way in longer than FA_LEN m is
         taken only where no draw has another with its wings off the ray: it comes after all of those and before any whose
         wings are not (ranked below all, a long way gave way to a short one's upright wings: 960x600 held seed 12, 20 px).
         At its pace a longer way is down after the hub's bars (by 4 s up to 1920 wide, 4.7 s at 2560): 2560x1440 held seed
         1 drew the first e, new with the upright bird's reach, whose way in began 49.1 m out, down at 5.10 s; the base's
         ways in at most 44.5 m, down by 4.55 s. (Since the last leg near the eye, 262 NEARER, seed 1 comes so with any length
         allowed, and this changes seed 2 there: down at 3.95 s against 4.65; test/birds.mjs FA_FAR counts the long ways) */
      for (var go = 0; go < FA_OX.length && !P; go++) for (var tr = 0; tr < FA_TRIES && bw < 0; tr++) {
        var Pt = pickLedge(b, r, 'name'); if (!Pt || ledges()[Pt.li].top || !(perchFoot(Pt, ft)[0] === ft[0])) continue;   // (a ledge of the name, chosen fresh as any bird's: 260)
        if (!sd) { var wr = windOn(C.r); sd = Math.abs(wr) > 1 ? Math.sign(wr) : Pt.x < W / 2 ? -1 : 1; }   // (in a side wind from its downwind side: the last leg into the wind, 262; else the edge nearer its letter; a pair from one side)
        var w = faSolve(b, Pt, C, i, sd, vx, vz, FA_OX[go]); rayAt(C, FS2B[2], FS2B[1], FS2B[0], Q); if (w >= 0 && len3(Q[0] - FS2B[4], Q[1] - FS2B[5], Q[2] - FS2B[6]) > FA_LEN) w = -1e-6;   // (a way in over FA_LEN, its wings off the ray: the next draw's, unless none is shorter; still before any whose wings are not)
        if (w > bw) { bw = w; P = Pt; FB2.set(FS2B); } else if (!P && w > aw) { aw = w; aP = Pt; FBA.set(FS2B); }
      }
      /* (the hub, 2026-12-11 14:17Z) else the best of them: where no draw's way keeps its wings off the ray, the first gull flies
         the best draw seen (360x640 seed 12, and seed 4 held: every way's wings within 16 deg of the ray, none passed and the
         visit had no first arrival); a pair's second is let go as before (flown so, 22-24 px upright on 360x640 held seed 9) */
      if (!P && aP && !i) { P = aP; FB2.set(FBA); }
      if (!P) { dropBird(b); continue; }
      var D = FB2[0], ey = FB2[1], exB = FB2[2], up = FB2[3]; A[0] = FB2[4]; A[1] = FB2[5]; A[2] = FB2[6];
      rayAt(C, exB, ey, D, Q);   // (a pair's second apart by its height on the window, 0.04 of it: deeper, its spiral's angle would not be its own)
      b.p[0] = Q[0]; b.p[1] = Q[1]; b.p[2] = Q[2]; b.pp[0] = Q[0]; b.pp[1] = Q[1]; b.pp[2] = Q[2]; var d = len3(A[0] - Q[0], A[1] - Q[1], A[2] - Q[2]) || 1, vc = FA_VC * closeOn(b, P, Q[0] - A[0], Q[1] - A[1], Q[2] - A[2], d, Math.max(d, 8));
      P0FA.at = A; faAim(b, P0FA, C, FAU); b.v[0] = vx + FAU[0] * vc; b.v[1] = FAU[1] * vc; b.v[2] = vz + FAU[2] * vc; b.v0[0] = b.v[0]; b.v0[1] = b.v[1]; b.v0[2] = b.v[2];
      var ax = b.v[0] - WINDV[0], az = b.v[2] - WINDV[2]; b.psi = Math.atan2(ax, az); b.V = Math.max(b.K.v, len3(ax, 0, az)); b.gam = Math.atan2(b.v[1], Math.max(len3(ax, 0, az), 0.5)); b.phi = b.phi0 = 0;
      startApproach(b, P, 0); P.gated = true; P.still = true; b.fa = true;   // (its last leg at once: from just over the edge the line to the perch lies in view, 262's own reason for the gate)
      b.faUp = len3(vx, 0, vz) > FA_FLY ? FA_UPF : up; b.flapA = b.flap = 0;   // (its wings raised through the glide where they will lie across the view (on a flying eye always), else spread level: chosen as it enters, held; gliding from its first frame)
    }
    POP.k = k0; BK = bk0; PW.appr = ap;   // (its keys its own, a pair's split included: the sky's other flocks keep theirs; and the one approach the roost and the pointer wait on left as it was: it does not hold it)
    PW.nextT = Math.max(PW.nextT, t + PFIRST);   // (the memoryless turns begin after it, as they would have)
  }

  /* ---------------- each step, and the state machine ---------------- */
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
