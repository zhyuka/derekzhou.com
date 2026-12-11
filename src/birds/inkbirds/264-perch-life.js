  /* ---------------- life on the perch ---------------- */
  /* its wanted facing (deg about the camera's up, 0 away from the eye), a bias and never a rule: into the wind (from where
     it blows), else as it stands */
  function wantYaw(b) {
    var wr = windOn(LVC_R), wf = windOn(LVC_F);
    return wr * wr + wf * wf > 1 ? Math.atan2(-wr, -wf) / DEG : b.P.yaw;
  }
  /* its head's turn (deg, about its neck) at time T */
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
    var P = b.P, r = b.r, cl = skyCls(), roost = b.kind === 'crow' && P.li >= 0 && (cl === 'moon' || cl === 'glow' || cl === 'blue');   // (a crow on the name from dusk to dawn roosts: it stays, tucked, still but for a rare rouse; the end birds face out, wantYaw)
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
    /* (comfort moves, the hub's pick: idle motion for a perched guest) a rouse once soon after it lands, and once it has
       stayed 20 s one wing-stretch: both of perch A's chevron, slow (230: the rouse at 1.5 Hz, drawn under 4 Hz), its feet on the ink:
       https://doi.org/10.1111/j.1749-6632.1988.tb38594.x */
    if (!P.act && !P.walk && t - P.yawT >= P.yawD) {
      if (P.rz && t >= P.rz) { if (P.kind !== 'name') P.act = { k: 'rouse', t0: t, T: 0.8 }; P.rz = 0; }   // (never on the name, nor a stretch: raised or shaken out there its wings stand in the letters' strokes, the hub, 2026-12-10 09:44Z, 13:08Z)
      else if (!endOn(P.yaw) && !P.sw && !roost && t - P.tt > 20 && P.kind !== 'name') { P.act = { k: 'wings', t0: t, T: pick(r, [1.2, 1.6]) }; P.sw = 1; }   // (nor while it faces within STRETCH_END of end-on: it stretches once it has turned, or not that stay)
    }
    if (t >= P.nextAct && !P.act && !P.walk) {
      var off = angDiff(wantYaw(b) * DEG, P.yaw * DEG) / DEG, u = r(), to = null;
      /* its turns, through any angle (the owner, 2026-11-30: "Shouldn't they be 360°"): now and then a hop round, a step
         toward its wanted facing, or a step of its own either way */
      if (u < 0.15 && t - P.tt > 2) { to = P.yaw + (r() < 0.5 ? -1 : 1) * pick(r, [90, 180]); P.yawD = pick(r, [0.2, 0.4]); P.hopTurn = true; }   // (never in its first 2 s down)
      else if (u < 0.7) { to = P.yaw + (u < 0.4 && Math.abs(off) > 30 ? (off > 0 ? 1 : -1) : r() < 0.5 ? -1 : 1) * pick(r, [10, 40]); P.yawD = pick(r, [0.12, 0.2]); P.hopTurn = false; }
      if (to !== null) { to = apartYaw(b, restYaw(to, to - P.yaw)); if (P.kind !== 'name' || inkPts(b, C, to) <= inkPts(b, C, P.yaw)) { P.yaw0 = P.yaw; P.yawTo = to; P.yawT = t; } }   // (on the name, never a turn into the strokes beside it: 230 inkPts)
      else if (u < 0.82 && P.kind === 'name' && !roost) { var ps = perchSpan(b, P.k); P.walk = newWalk(P, r() < 0.5 ? -1 : 1, 1 + Math.floor(r() * 3), 0.08 * ps, t, 0.7 * ps); }
      P.nextAct = t + pick(r, roost ? [12, 30] : [4, 12]);
    }
    if (P.act && t - P.act.t0 > P.act.T) P.act = null;
    /* it leaves: by its own wish, or to a flock of its kind passing */
    if (roost || P.wake) return;   // (a roosting crow, or one waiting its turn in the morning's departure)
    if (t >= P.stay) { leave(b, 'wish'); return; }
    if (P.li >= 0 && t - P.tt > PDWELL && STEPS % 20 === b.id % 20 && !(t - P.yawT < P.yawD)) { var J = passingFlock(b, C); if (J) { leave(b, 'join', J); return; } }   // (never in the middle of a turn: a join waits for its end, as a startle cannot; a hop-turn stopped in a frame to leave jumped 1.1x the 240 Hz bound, PR C)
  }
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
    var h0 = P.hop || 0; if (P.walk && t >= P.walk.t0) { walkAt(P, t, WKA); P.x = WKA[0]; h0 = WKA[1]; }   // (a walk ends where it is: the take-off from there)
    P.walk = null; P.hop = 0;
    if (P.yawTo !== undefined && t - P.yawT < P.yawD && t >= P.yawT) {   /* a turn it left in: held where it is, its hop's lift and its rest handed to the leave (the turn's pose ignores the crouch: at its end the crouch and lift came in at once, 2.6 px in a 144 Hz frame) */
      var tu = (Math.min(t, Math.max(TD, P.yawT)) - P.yawT) / P.yawD;   // (held where it was last drawn, at the frame's time a step behind the step's: at the step's time a hop-turn of 160 deg in 0.26 s jumped on by a step's share of it, 1.48x the 144 Hz bound, PR C)
      h0 = Math.max(h0, (P.hopTurn ? 3.2 : 0.7) * Math.sin(Math.PI * tu));   // (the turn's lift, 0.16 or 0.035 of the span, as a hop's share of 0.05)
      if (P.rT === P.yawT) P.rest = P.rA + (P.rB - P.rA) * ease(tu);
      P.yaw = P.yaw0 + (P.yawTo - P.yaw0) * ease(tu); P.yawD = 0;
    }
    P.act = null; P.leaving = { t0: t, why: why, J: J, tc: why === 'startle' ? pick(b.r, [0.05, 0.12]) : why === 'press' ? 1 / 60 : why === 'call' ? pick(b.r, [0.04, 0.08]) : pick(b.r, [0.12, 0.3]), hop0: h0 };   // (a hop in the air at the leave eased down over the crouch, never dropped: the hub's review 3)
  }
  function leavingStep(b, dt, C) {
    var P = b.P, L = P.leaving, u = t - L.t0;
    if (!perchWorld(b, C, dt)) { toAir(b, L.J); return; }
    if (u < L.tc) { cp3(b.p, P.at); cp3(b.v, P.v); return; }
    /* the leap: off the perch at its own push, the way it faces and up (toward the eye, half as much: never at it) */
    var hs = Math.sin(P.yaw * DEG) * 0.65, hc = Math.cos(P.yaw * DEG) * 0.65, up = 0.75; if (hc < 0) hc *= 0.5;
    if (L.why === 'press') { hs *= 0.4; hc *= 0.4; up = 1; }   // (the Work click's bird: a spring straight up off the word, clear of the fingertip in 100 ms: the hub, 2026-12-02)
    var ax = C.r[0] * hs + C.f[0] * hc + C.u[0] * up, ay = C.r[1] * hs + C.f[1] * hc + C.u[1] * up, az = C.r[2] * hs + C.f[2] * hc + C.u[2] * up, al = len3(ax, ay, az) || 1, push = L.why === 'press' ? pick(b.r, [8, 9.5]) : pick(b.r, [3, 4.2]);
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
    if (P && st === 'perch') { b.lvY = P.yaw; b.lvT = t; b.lvL = ledgeTilt(P, P.x); }   // (its attitude eased out of the perched one: 230 poseFly)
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
  function clickBird(x, y, C, k) {   // (k: its size against a perched bird's, 0.55 by default; the Work link's leap 1.2)
    if (HOST.reduced() || FORCED) return null;
    var r = vstream(8000 + (++PW.k)), kind = weighted(r, [['gull', 70], ['crow', 20], ['swallow', 10]]);
    if (skyCls() === 'moon') kind = 'gull';   // (at night a gull: crows and swallows roost, physics: birds/day; drawn first all the same, the click's stream unchanged)
    var b0 = { S: SORTS[kind], sz: B_SPAN * SORTS[kind].size * MODEL_K }, D = perchDepth(b0, k || 0.55);   // (a little beyond the perches: its span about 2.3 a mid bird's there, so it can come down soon)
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
  var FA_ANG = 60 * DEG, FA_RAY = 60 * DEG, FA_BANK = 10, FA_WR = [16 * DEG, 28 * DEG], FA_UPW = 0.3, FA_UPF = 0.6, FA_UPA = 7 * DEG, FA_OUTP = 8 * DEG, FA_FLY = 3, FA_TRIES = 6, FA_BL = 8, FA_LT = 1.8, FA_CL = 0.5;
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
    if (lo < 9) lo = Math.min(lo, faFly(b, P, C, x, y, D, A, vx, vz));   // (and as it will fly it, its turn held by its bank)
    FAHI = hi; return lo < FA_WR[0] ? lo - FA_WR[0] - 10 : -Math.max(hi - FA_WR[1], 0);   // (too near the ray it stands upright, a bar: never while another way keeps off it; too far off, it draws flat, a share)
  }
  /* the least of its wings' line off the eye's ray as it will fly its way in: from the edge point, its heading through the
     air turning toward faAim's at the rate its bank allows (210: under FA_BANK on its way in, G tan(bank) / V), on to where
     its landing takes over (PLAND_D). The spiral's heading alone, at the two points faWing reads, does not see the leg that
     a bank held to 10 deg flies straighter, its range all but held, its heading crossing square to the ray, its wings along
     it (#654: the second of a pair in from the right over the name to the D's swash, 960x600, the eye held, seed 1: 22.8 deg
     off the ray where it entered and where it began to ease in as faWing read them, 0.8 deg 13 m from its perch as flown,
     drawn upright, 17 px) */
  var FFQ = [0, 0, 0], FFB = { p: FFQ, fa: true }, FA_FDT = 0.1;
  function faFly(b, P, C, x, y, D, A, vx, vz) {
    rayAt(C, x, y, D, FFQ); FB.at = A; if (!faAim(FFB, FB, C, FAU)) return 9;
    var d = len3(A[0] - FFQ[0], A[1] - FFQ[1], A[2] - FFQ[2]), vc = FA_VC * closeOn(b, P, FFQ[0] - A[0], FFQ[1] - A[1], FFQ[2] - A[2], d, Math.max(d, 8));
    var ax = vx + FAU[0] * vc - WINDV[0], az = vz + FAU[2] * vc - WINDV[2], psi = Math.atan2(ax, az), lo = 9;
    for (var k = 0; k < 60 && d > PLAND_D + 0.05; k++) {
      if (!faAim(FFB, FB, C, FAU)) break;
      var v1 = closeOn(b, P, FFQ[0] - A[0], FFQ[1] - A[1], FFQ[2] - A[2], d, Math.max(d, 8)), vu = v1 * (1 + (FA_VC - 1) * Math.max(0, 1 - k * FA_FDT));   // (its entry's pace eased to the leg's over a second)
      var dx = vx + FAU[0] * vu - WINDV[0], dz = vz + FAU[2] * vu - WINDV[2], sp = len3(dx, 0, dz) || 1, w = G * Math.tan(FA_BANK * DEG) / Math.max(sp, 3);
      psi = angDiff(psi + clamp(angDiff(Math.atan2(dx, dz), psi), -w * FA_FDT, w * FA_FDT), 0);
      var hx = Math.sin(psi), hz = Math.cos(psi), rx = FFQ[0] - C.pos[0], rz = FFQ[2] - C.pos[2];
      lo = Math.min(lo, Math.PI / 2 - Math.acos(Math.min(1, Math.abs(hx * rx + hz * rz) / (len3(rx, 0, rz) || 1))));
      FFQ[0] += (hx * sp + WINDV[0] - vx) * FA_FDT; FFQ[1] += FAU[1] * vu * FA_FDT; FFQ[2] += (hz * sp + WINDV[2] - vz) * FA_FDT;   // (as the eye sees it: the perch moves with the eye)
      d = len3(A[0] - FFQ[0], A[1] - FFQ[1], A[2] - FFQ[2]);
    }
    return lo;
  }
  /* the window height at the edge x, depth D, of the world height y (above the window: its top edge) */
  function edgeY(C, x, D, y) { var nx = (2 * x / W - 1) * VW.tanX, ny = ((y - C.pos[1]) / D - C.f[1] - C.r[1] * nx) / (C.u[1] || 1); return Math.max(H / 2 * (1 - ny / VW.tanY), -FA_OUT * H); }
  function perchPxM(D) { return (W / 2) / (VW.tanX * D); }   // (window px a metre at depth D)
  /* the spiral's way in to perch P from its edge (sd, then the other), its depth and height: the score (faWing's, 0 inside
     FA_WR) and, into FS2B, the depth, height, edge x, the raise and the perch's point */
  var FS2B = new Float64Array(7), FB2 = new Float64Array(7), FAA = [0, 0, 0], FAQ2 = [0, 0, 0], FT2 = [0, 0];
  function faSolve(b, P, C, i, sd, vx, vz, ox) {
    var A = FAA, Q = FAQ2, ft = FT2; perchFoot(P, ft);
    var D0 = perchDepth(b, P.k), D = D0, ex0 = sd < 0 ? -(ox || FA_OUT) * W : (1 + (ox || FA_OUT)) * W, ey0 = ft[1] - FA_UP * H - 0.04 * H * i;
    rayAt(C, ft[0], ft[1], D0, A);
    /* the spiral: in from deeper at FA_ANG to the ray or up to 30 deg more, then out from nearer (its edge point at the
       perch's height over the letter), the first that keeps its wings' line inside FA_WR, else the nearest to it */
    var bw = -9, up = 0, yA = A[1] + FA_UP * H / perchPxM(D0), ey = ey0, exB = ex0, ex1 = ex0;
    for (var si = 0; si < 2 && bw < 0; si++) for (var o = 0; o < 2 && bw < 0; o++) for (var g = 0; g <= 30 && bw < 0; g += 5) {   // (from its downwind edge; from the other only where no way from it keeps its wings off the ray)
      ex0 = si ? W - ex1 : ex1;
      var eg = 9, dg = 0, yg = ey0;
      for (var dz = o ? -0.45 * D0 : 0; dz <= (o ? 0 : 60); dz += 0.25) { var yy = o ? edgeY(C, ex0, D0 + dz, yA) - 0.04 * H * i : ey0; rayAt(C, ex0, yy, D0 + dz, Q); if (len3(Q[0] - A[0], Q[1] - A[1], Q[2] - A[2]) < PLAND_D + FA_BL) continue; /* (begun far enough out to fly its way in before its landing: on a phone the edge lies within PLAND_D of a letter at its own depth) */ var B = spiralB(Q, A, C), e = Math.abs((o ? Math.PI - B : B) - FA_ANG - g * DEG); if (e < eg) { eg = e; dg = dz; yg = yy; } }
      if (eg > 5 * DEG) continue;
      var wg = faWing(b, P, C, ex0, yg, D0 + dg, A, vx, vz) - (o ? FA_OUTP : 0);   // (out from nearer only to keep its wings off the ray: in from deeper is the shorter way, and lands sooner)
      if (wg > bw + 1e-9) { bw = wg; D = D0 + dg; ey = yg; exB = ex0; up = FAHI > FA_WR[1] + FA_UPA ? FA_UPW : 0; }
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
         edge: then the next draw's), else the best of them */
      var b = M[i], P = null, bw = -9;
      /* (the hub, 2026-12-10 23:13Z) where no draw has a way in from just past the edge, from farther out (FA_OX, of the
         width): a wind toward the eye on a phone held still turned every usual way's heading through the air across the
         view, its wings' line down the ray, and the narrow window left no room for the way out from nearer (seeds 4 and 6:
         no first arrival on any sky); from farther out that way has its room, its wings off the ray, readable as any */
      for (var go = 0; go < FA_OX.length && !P; go++) for (var tr = 0; tr < FA_TRIES && bw < 0; tr++) {
        var Pt = pickLedge(b, r, 'name'); if (!Pt || !(perchFoot(Pt, ft)[0] === ft[0])) continue;   // (a ledge of the name, chosen fresh as any bird's: 260)
        if (!sd) { var wr = windOn(C.r); sd = Math.abs(wr) > 1 ? Math.sign(wr) : Pt.x < W / 2 ? -1 : 1; }   // (in a side wind from its downwind side: the last leg into the wind, 262; else the edge nearer its letter; a pair from one side)
        var w = faSolve(b, Pt, C, i, sd, vx, vz, FA_OX[go]); if (w > bw) { bw = w; P = Pt; FB2.set(FS2B); }
      }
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
    for (var i = PERCHED.length - 1; i >= 0; i--) { var b = PERCHED[i]; if (b.P && b.P.startleT !== undefined && t >= b.P.startleT && b.st === 'perch') { var why = b.P.callW || 'startle'; b.P.startleT = undefined; b.P.callW = undefined; leave(b, why); } }
    for (i = 0; i < PERCHED.length; i++) { var Pp = PERCHED[i].P; if (!Pp || Pp.pressT === undefined || Pp.leaving) continue; var u = t - Pp.pressT; Pp.crouch = u < 0.4 ? 0.45 * smoothK(0, 0.09, u) : 0.45 * (1 - smoothK(0.4, 0.6, u)); if (u >= 0.6) { Pp.pressT = undefined; Pp.crouch = 0; } }   // (the press's crouch, let go by its own idle when no click comes)
  }
  /* the Work link's flood (245, 346): the press and the call. lk: the link's box (CSS px: its centre x, y and w, h) */
  function onWork(o, lk) { return o.st === 'perch' && o.P && o.P.kind !== 'pointer' && Math.abs(o.P.foot[0] - lk.x) <= lk.w / 2 + 4 && Math.abs(o.P.foot[1] - lk.y) <= lk.h / 2 + 14; }
  /* a press on the link: the birds on it crouch (at most 0.45 of a leave's crouch: a few px), nothing committed */
  function floodPress(lk) { if (FORCED || HOST.reduced()) return; for (var i = 0; i < PERCHED.length; i++) if (onWork(PERCHED[i], lk)) PERCHED[i].P.pressT = t; }
  /* the click: the bird on "Work" lets go (crouched by the press, it leaps at once; from a key, the startled crouch
     first); with none there, one ordinary bird from the link (the click-spawn rule on this one link). Then the call: a
     front from the link at 2,000 px/s (+-20 %), each perched bird lifting with its own take-off as it reaches it, 45-75 ms
     a hop at least, nearest first ("a call, never a flush") */
  function floodCall(lk, key, C, psiB) {
    if (FORCED || HOST.reduced()) return;
    var r = vstream(8000 + (++PW.k)), v = 2000 * (0.8 + 0.4 * r()), row = [], n = 0, i;
    for (i = 0; i < PERCHED.length; i++) { var o = PERCHED[i]; if (onWork(o, lk)) { leave(o, key ? 'startle' : 'press'); n++; } else if (o.st === 'perch' && o.P && o.P.kind !== 'pointer') row.push(o); }
    if (!n) { var cb = clickBird(lk.x, lk.y, C, 1); if (cb) { cb.gam = 60 * DEG; cb.V = 1.45 * cb.K.v; } }   // (the click-spawn bird from the link: a leap at the fingertip, at a perched bird's size (never larger than the world's own birds: the hub, 2026-12-09), its top edge 10 px over the link's centre by 50 ms and 24 px by 150 ms, F2 (the hub, 2026-12-03 08:36Z; .github/ci/flood.mjs measures it); its way is its speed and climb, 210: a push to its velocity is gone the next step)
    row.sort(function (a, c) { return Math.hypot(a.P.foot[0] - lk.x, a.P.foot[1] - lk.y) - Math.hypot(c.P.foot[0] - lk.x, c.P.foot[1] - lk.y); });
    var at = 0.03;
    for (i = 0; i < row.length; i++) { var b = row[i], d = Math.hypot(b.P.foot[0] - lk.x, b.P.foot[1] - lk.y) / v; at = Math.max(at + pick(b.r, [0.045, 0.075]), 0.06 + d); b.P.startleT = t + at; b.P.callW = 'call'; }
    /* the sky's flying birds turn onto the flood's bearing (psiB, the world's) as the same front reaches their images:
       B, BIRDS' own (BIRDS.call: 212's birdsCall, #584); the link's centre and the front's speed in CSS px */
    if (psiB !== undefined) birdsCall(psiB, lk.x, lk.y, v);
  }
  /* (the hub, 2026-12-10 23:13Z) no stretch facing end-on: from behind or before, within this of the eye's line through it,
     the stretched wings stand as an upright Y (a stretch forced at every 10 deg: the long axis up to 90 deg off its ledge,
     a thin part up to 9.3 px on a phone's link, against the three bars' 25 deg and 4 px), and so it waits until it has turned */
  var STRETCH_END = 35;
  function endOn(y) { var e = ((y % 180) + 180) % 180; return Math.min(e, 180 - e) < STRETCH_END; }
  function perchStep(b, dt, C) {
    if (b.st === 'appr') approachStep(b, dt, C);
    else if (b.st === 'round') roundStep(b, dt, C);
    else if (b.st === 'land') landStep(b, dt, C);
    else if (b.st === 'perch') { if (b.P.leaving) leavingStep(b, dt, C); else perchedStep(b, dt, C); }
  }
  function perchFree(b) { var i = PERCHED.indexOf(b); if (i >= 0) PERCHED.splice(i, 1); if (PW.appr === b) PW.appr = null; b.P = null; }
  function perchReset() { PERCHED.length = 0; PW.appr = null; PW.nextT = t + PFIRST; PW.ptrNext = t + PJ_FIRST; PW.ledges = null; PW.jabT = -1e9; PW.seekEnd = 0; }
