  var CBS = new Float64Array(7), CBH = new Int32Array(256), CBO = new Float64Array(3);
  function cbSet(ax, ay, az, bx, by, bz) {
    var dx = bx - ax, dy = by - ay, dz = bz - az, len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
    CBS[0] = ax; CBS[1] = ay; CBS[2] = az; CBS[3] = dx / len; CBS[4] = dy / len; CBS[5] = dz / len; CBS[6] = len;
  }
  function cbChord(cx, cy, cz, r) {
    var ox = cx - CBS[0], oy = cy - CBS[1], oz = cz - CBS[2], tc = ox * CBS[3] + oy * CBS[4] + oz * CBS[5], d2 = ox * ox + oy * oy + oz * oz - tc * tc;
    if (d2 >= r * r) return 0;
    var h = Math.sqrt(r * r - d2), t0 = Math.max(tc - h, 0), t1 = Math.min(tc + h, CBS[6]);
    return t1 > t0 ? t1 - t0 : 0;
  }
  var BIRDF = null;
  function registerBirds(factory) {
    if (REC) REC.regs.push(['inkbirds', +clockNow().toFixed(1)]);
    HW.boxes = WORDS; HW.lines = WLINES;
    if (BIRDS || BIRDF || typeof factory !== 'function') return;
    BIRDF = factory;
    if (gl && STILLMODE) makeBirds();
    bootSoon();
    if (booted && !FRUN && forced()) { DOMQ.fc = true; domNext(); }
  }
  function makeBirds() {
    if (BIRDS || BIRDL || !BIRDF || !gl || LATEB.dead) return;
    HOST.gl = gl;
    var late = BOOT.st === 'C' && !STILLMODE, M = null;
    LATEB.on = late; LATEB.P.length = 0; LATEB.W.length = 0;
    try { M = BIRDF(HOST) || null; if (M && late && M.boot) M.boot(); } catch (e) { M = null; fail('birds: ' + (e && e.message)); }
    LATEB.on = false;
    if (!M) { LATEB.dead = true; INKWAIT = false; return; }
    if (late) { BIRDL = M; LATEB.gen = MEMN.restored; recMark('ink birds: made late (' + (shown ? 'after the show' : 'in the boot') + ')'); }
    else BIRDS = M;
  }
  var BIRDL = (null), LATEB = { on: false, P: [], W: [], dead: false, gen: 0, fin: -1, wf: -1 }, INKWAIT = true, LATE_WAIT = 30;
  function inkAside(f) { if (BIRDS) return true; if (BIRDL || INKWAIT) { f.ia = 1; return true; } return f.ia === 1; }
  function lateProg(vs, fs, name) {
    var P = { p: null, name: name, u: null, ok: false, vs: vs, fs: fs, v: null, f: null, st: 0, late: true };
    LATEB.P.push(P); return P;
  }
  function birdsLate() {
    if (!BIRDL) { makeBirds(); if (!BIRDL) return; }
    if (LOST || gl.isContextLost()) return;
    if (LATEB.gen !== MEMN.restored) { var M = BIRDL; BIRDL = null; BIRDS = M; BIRDPL.length = 0; if (M.lost) M.lost(); recMark('ink birds: the boot\'s after a restore'); return; }
    var i, P, n = LATEB.P.length, done = 0;
    for (i = 0; i < n; i++) {
      P = LATEB.P[i];
      if (P.st === 0) { if (STILLHOLD) continue; var c0 = PROGX.compiled, l0 = PROGX.linked; progIssue(P); PROGX.compiled = c0; PROGX.linked = l0; progFence(); gl.flush(); continue; }
      if (P.st === 2) {
        if (!progFenced()) continue;
        if (EXT.par) { var tq = clockNow(), dn = gl.getProgramParameter(P.p, EXT.par.COMPLETION_STATUS_KHR); P.polls++; P.qms = +(P.qms + clockNow() - tq).toFixed(2); if (gl.isContextLost()) return; if (!dn) continue; }
        else if (FRAMEN - P.issF < LATE_WAIT) continue;
        var tf = clockNow(), r = finish(P);
        if (r === LOSTP) return;
        P.fms = +(clockNow() - tf).toFixed(2); P.doneAt = +clockNow().toFixed(1); P.doneF = FRAMEN; LATEB.fin = FRAMEN;
        if (!r) { LATEB.dead = true; BIRDL = null; INKWAIT = false; recMark('ink birds: ' + P.name + ' will not link here'); return; }
        continue;
      }
      if (P.st === 3) done++;
    }
    if (done < n) return;
    if (LATEB.wf < 0) { if (FRAMEN > LATEB.fin) { lateWarm(); LATEB.wf = FRAMEN; } return; }
    if (FRAMEN <= LATEB.wf || reduced()) return;
    BIRDS = BIRDL; BIRDL = null; recMark('ink birds: linked late, warmed, flying');
  }
  function lateWarm() {
    var T = WARM.tg && WARM.tg.rgba8, i, e, t0;
    if (!T) return;
    for (i = 0; i < LATEB.W.length; i++) {
      e = LATEB.W[i]; if (!e.p || e.p.st !== 3 || !e.p.ok) continue;
      t0 = clockNow();
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.f); gl.viewport(0, 0, 1, 1); gl.colorMask(true, true, true, true);
      if (e.bl) { gl.enable(gl.BLEND); gl.blendFuncSeparate(e.bl[0], e.bl[1], e.bl[2], e.bl[3]); } else gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.CULL_FACE);
      gl.useProgram(e.p.p); gl.bindVertexArray(e.vao);
      if (e.inst) gl.drawArraysInstanced(e.mode, 0, e.cnt, 1); else gl.drawArrays(e.mode, 0, e.cnt);
      if (!e.p.warmed) { e.p.warmed = true; e.p.firstMs = +(clockNow() - t0).toFixed(2); e.p.firstF = FRAMEN; e.p.firstAt = +clockNow().toFixed(1); }
    }
    warmReset();
  }
