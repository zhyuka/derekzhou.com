  var PREROLL = 1, FLIGHT_REACH_T = 30;
  function flightIn(V) {
    var g0 = -GCN / 2 * GCCELL;
    if (!GROUND.ok || GROUND.V !== V || GROUND.x0 !== g0 || GROUND.z0 !== g0) return false;
    var L = V.cellList; if (!L) return false;
    var R = Math.max(SOL_R, Math.max(V.speed * SLIP_T, SLIP_REACH) + 320) + V.speed * FLIGHT_REACH_T;
    for (var i = 0; i < L.length; i++) { var C = L[i]; if (C.st >= 2) continue; var r = R + C.bound[3]; if (C.bound[0] * C.bound[0] + C.bound[2] * C.bound[2] <= r * r) return false; }
    return true;
  }
  function visitRun(V, kind) {
    var s0 = -1;
    while (V.st < VSTAGES.length && V.st !== s0 && VKIND[V.st] === kind) { s0 = V.st; visitStep(V, false, kind); }
  }
  function probeSync() {
    for (var g = 0; g < 64; g++) {
      var V = null, mode = 0, jobs = [], n = 0, i, J;
      for (i = 0; i < PJOBS.length; i++) { J = PJOBS[i]; if (J.cancel || J.sent > 0 || J.n > PROBE_CAP) continue; if (!V) { V = J.V; mode = J.mode; } if (J.V !== V || J.mode !== mode) continue; if (n + J.n > PROBE_CAP) break; jobs.push(J); n += J.n; }
      if (!jobs.length || !V.def.P || V.def.P.st !== 2 || !NOISE.done || !V.paramsFlat || !KW.tex) return;
      probeRun(jobs, true);
      for (i = PJOBS.length - 1; i >= 0; i--) if (PJOBS[i].done || PJOBS[i].cancel) PJOBS.splice(i, 1);
      PSTAT.batches++; PSTAT.points += n; if (n > PSTAT.maxPts) PSTAT.maxPts = n;
    }
  }
  function bootFence() { if (HOLD.on) return; var f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (f) BOOT.gq.push(f); }
  function bootIdle() {
    if (HOLD.on) return true;
    var q = BOOT.gq;
    while (q.length && gl.getSyncParameter(q[0], gl.SYNC_STATUS) === gl.SIGNALED) { gl.deleteSync(q.shift()); BOOT.g0 = true; }
    return BOOT.g0 && q.length <= 1;
  }
  function bootFenceDrop() { while (BOOT.gq.length) gl.deleteSync(BOOT.gq.shift()); }
  function groundRest() {
    if (GROUND.rd <= 0 || !GCCT) return;
    var px = new Uint8Array(GCN * GCN * 4), P = GROUND.P;
    gl.bindFramebuffer(gl.FRAMEBUFFER, GCCT.f); gl.readPixels(0, 0, GCN, GCN, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    GROUND.rd = 0; GROUND.got = 0; GROUND.gen++; P.gen = GROUND.gen;
    groundLand(px, P.V, P.x0, P.z0);
  }
  function bootProbing(V) {
    var L = V.cellList; if (!L) return true;
    for (var i = 0; i < L.length; i++) { var C = L[i]; if (C.st === 0) return true; if (C.st === 1 && C.job && !C.job.done && !C.job.cancel && !C.job.sent && C.job.n <= PROBE_CAP) return true; }
    return false;
  }
  function bootSig(V) {
    var L = V.cellList || [], a = 0, b = 0, c = 0;
    for (var i = 0; i < L.length; i++) { a += L[i].st; b += L[i].bi; c += L[i].vi || 0; }
    return [V.st, L.length, a, b, c, PJOBS.length, GROUND.gen2 || 0, WORK.layouts + WORK.resolves + WORK.verts + WORK.uploads + WORK.layers].join(',');
  }
  var BOOTP = new Float64Array(3), BOOTO = new Float64Array(2);
  function bootNeed(V, C, cx, cz, m) {
    var air = C.air ? airD(V, SIM.t, BOOTO) : null;
    if (distFadeAt(V, C.sc, Math.max(nearDist(C, air ? cx - air[0] : cx, air ? cz - air[1] : cz) - m, 0)) > 0) return true;
    for (var k = 0; k < C.vols.length; k++) { var o = C.vols[k].out, pc = o.c0 ? cloudPos(o, SIM.t, BOOTP) : o.c, dx = pc[0] - cx, dz = pc[2] - cz; if (distFadeAt(V, C.sc, Math.max(Math.sqrt(dx * dx + dz * dz) - o.r - m, 0)) > 0) return true; }
    return false;
  }
  function bootReady(V, cx, cz) {
    var L = V.cellList; if (!L || !L.length) return false;
    for (var i = 0; i < L.length; i++) { var C = L[i]; if (C.st < 2) return false; if ((C.st < 4 || C.RB) && bootNeed(V, C, cx, cz, BOOT_M)) return false; }
    return true;
  }
  function cellNow(C) {
    if (C.st === 0) cellLayout(C, true);
    if (C.st === 1 && C.job && !C.job.done) { var J = C.job; J.cancel = true; C.job = probeJob(C.V, J.pts, J.n, J.mode, true); }
    if (C.st === 1) cellResolve(C);
    if (C.st === 2) { if (C.B && C.bi < C.items.length) cellMesh(C, 1e9); cellUpload(C); }
    if (C.st === 3) cellBake(C, 1e9);
  }
  function cellGuard(V) {
    var L = V.cellList; if (!L) return;
    for (var i = 0; i < L.length; i++) {
      var C = L[i]; if (C.st >= 4) continue;
      if (C.st >= 2 && C.bound[3] <= 0) continue;
      if (!inView(C.bound[0], C.bound[1], C.bound[2], C.bound[3] > 0 ? C.bound[3] : C.size)) continue;
      if (!bootNeed(V, C, CAM.pos[0], CAM.pos[2], GUARD_M)) continue;
      cellNow(C); BOOT.guarded++;
    }
  }
