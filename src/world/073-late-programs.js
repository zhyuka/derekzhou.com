  var LATEP = { on: false, decided: false, sand: -1, R: 0, names: [], done: [], warmed: [], miss: 0, misses: [], birdWait: 0, birdsAt: -1, ready: -1 };
  var LATE_T = 30, LATE_SAND = 0.0005, LATE_ALWAYS = ['birds:ink', 'birds:paper', 'engine.creature', 'engine.virga'];
  function lateWhere() { return !!EXT.parAll && !STILLMODE && !FRUN; }
  function lateCan() { return lateWhere() && !BOOT.restore; }
  function lateSand(V) {
    var R = 1.5 * Math.max(V.speed, 32) * LATE_T + 2 * KSTEP, st = KSTEP / 2, m = 0, x, z, k, s;
    LATEP.R = R;
    for (z = -R; z <= R; z += st) for (x = -R; x <= R; x += st) {
      if (x * x + z * z > R * R) continue;
      k = kwAt(x, z); s = clamp(k[0], 0, 1) * (1 - smooth(0.2, 0.6, k[3])); if (s > m) m = s;
    }
    return m;
  }
  function lateDecide() {
    var i, P, n, V = J.V;
    if (!lateCan()) { if (LATEP.on) for (i = 0; i < PROGS.length; i++) PROGS[i].late = false; LATEP.on = false; return; }
    if (!LATEP.on) { LATEP.on = true; }
    if (!LATEP.decided && V && V.def && V.speed) {
      if (!V.def.sandFx) { LATEP.sand = 1; LATEP.decided = true; }
      else if (KW.ok) { LATEP.sand = lateSand(V); LATEP.decided = true; }
    }
    for (i = 0; i < PROGS.length; i++) {
      P = PROGS[i]; n = P.name;
      if (P.late) continue;
      if (LATE_ALWAYS.indexOf(n) >= 0 || (LATEP.decided && LATEP.sand <= LATE_SAND && n === V.def.id + '.ribbon')) { P.late = true; LATEP.names.push(n); }
    }
  }
  function lateCore() {
    var n = [];
    for (var i = 0; i < PROGS.length; i++) if (PROGS[i].st !== 3) { if (!PROGS[i].late) return false; n.push(PROGS[i].name); }
    if (!LATEP.ready || LATEP.ready < 0) { LATEP.ready = FRAMEN; bootMark('C show-ready (' + n.length + ' late pending' + (n.length ? ': ' + n.join(', ') : '') + ')'); }
    return true;
  }
  function lateReady(P) { return !P || !P.late || (P.st === 3 && P.ok && (!!P.warmed || !WARM.list)); }
  function lateMissIf(P, would) {
    if (!would) return false;
    LATEP.miss++; if (LATEP.misses.length < 20) LATEP.misses.push([P.name, FRAMEN, +SIM.t.toFixed(3)]);
    if (LATEP.miss === 1) fail('late program ' + P.name + ' needed before it was ready (step 9)');
    return false;
  }
  var LATE_HELD = ['engine.creature', 'engine.virga'];
  function lateSeen(n) { return LATE_HELD.indexOf(n) >= 0 && n.indexOf('engine.') === 0 && !!LATEK[n.slice(7)]; }
  function lateHeld(P) { return !shown && LATE_HELD.indexOf(P.name) >= 0 && lateCan() && !lateSeen(P.name); }
  function lateSeenReady() {
    for (var i = 0; i < PROGS.length; i++) { var P = PROGS[i]; if (lateSeen(P.name) && !lateReady(P)) { lateStep(); lateWarmProgs(); return false; } }
    return true;
  }
  function lateStep() {
    if (!LATEP.on || !BOOT.cDone || gl.isContextLost()) return;
    { var iss = false; for (var h = 0; h < PROGS.length; h++) { var Q = PROGS[h]; if (Q.st === 0 && Q.late && (shown || lateSeen(Q.name))) { var c0 = PROGX.compiled, l0 = PROGX.linked; progIssue(Q); PROGX.compiled = c0; PROGX.linked = l0; iss = true; } } if (iss) gl.flush(); }
    for (var i = 0; i < PROGS.length; i++) {
      var P = PROGS[i]; if (!P.late || P.st !== 2) continue;
      var tq = clockNow(), dn = gl.getProgramParameter(P.p, EXT.par.COMPLETION_STATUS_KHR);
      P.polls++; P.qms = +(P.qms + clockNow() - tq).toFixed(2);
      if (gl.isContextLost()) return;
      if (!dn) continue;
      if (progDone(P) === LOSTP) return;
      LATEP.done.push([P.name, P.doneAt, FRAMEN, shown ? 1 : 0]); bootMark('late: ' + P.name + (P.ok ? ' done' : ' broken'));
      if (!P.ok) fail('late program ' + P.name + ' will not link (step 9: never drawn)');
    }
  }
  function lateWarmProgs() {
    if (!LATEP.on || !WARM.done || !WARM.list || TRIAL || gl.isContextLost()) return;
    var L = WARM.list, T = WARM.tg, any = false, q, x, i, P;
    for (q = 0; q < L.length; q++) {
      x = L[q]; if (x.done || !x.p || !x.p.late || x.p.st !== 3) continue;
      x.done = true; if (!x.p.ok) continue;
      if (!any) { any = true; gl.activeTexture(gl.TEXTURE0); }
      warmDraw(x, T);
    }
    if (any) warmReset();
    for (i = 0; i < PROGS.length; i++) {
      P = PROGS[i]; if (!P.late || P.st !== 3 || !P.ok || P.lateW) continue;
      if (!P.warmed) { for (q = 0; q < L.length; q++) if (L[q].p === P && !L[q].done) break; if (q < L.length) continue; P.warmed = true; }
      P.lateW = true; LATEP.warmed.push([P.name, FRAMEN, shown ? 1 : 0]); bootMark('late: ' + P.name + ' warmed');
    }
  }
  function lateBirds() {
    if (LATEP.birdsAt >= 0 || !LATEP.on) return true;
    var ok = true;
    for (var i = 0; ok && i < BIRDPL.length; i++) { var P = BIRDPL[i]; if (P.late && !lateReady(P) && !(P.st === 3 && !P.ok)) ok = false; }
    if (!ok) { LATEP.birdWait++; return false; }
    LATEP.birdsAt = SIM.t; return true;
  }
