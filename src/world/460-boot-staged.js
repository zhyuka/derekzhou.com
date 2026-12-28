  function stageH() {
    if (BOOT.hOk) return true;
    var V = SIM.V; if (!V || !TG) return false;
    if (V.LA && !SKY.e) return false;
    if (!hTrial()) return false;
    var ur = SIM.u - (1 - SIM.alpha) * SIM_DT;
    drawFrame(V, ur);
    if (!BOOT.thumb) BOOT.thumb = target(16, 16, 'rgba8');
    var T = BOOT.thumb, px = new Uint8Array(16 * 16 * 4);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, DIRECT ? null : TG.win.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.f);
    gl.blitFramebuffer(0, 0, OUT.w, OUT.h, 0, 0, 16, 16, gl.COLOR_BUFFER_BIT, gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.f); gl.readPixels(0, 0, 16, 16, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (DEVMODE && SW.hblack) px.fill(0);
    var sum = 0, same = true, i, lo = 255, hi = 0;
    for (i = 0; i < 256; i++) { var y = 0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2]; sum += y; if (y < lo) lo = y; if (y > hi) hi = y; if (px[i * 4] !== px[0] || px[i * 4 + 1] !== px[1] || px[i * 4 + 2] !== px[2]) same = false; }
    var mean = sum / 256, doubt = mean < 3 || mean > 252 || same;
    BOOT.thumbStat = { mean: +mean.toFixed(1), lo: +lo.toFixed(1), hi: +hi.toFixed(1), same: same };
    if (!doubt) { BOOT.hOk = true; bootMark('H first frame looks like a sky (mean ' + mean.toFixed(1) + ')'); return true; }
    BOOT.hFails++; bootMark('H first frame doubted (' + BOOT.hFails + ': mean ' + mean.toFixed(1) + (same ? ', blank' : '') + ')');
    if (BOOT.hFails >= 2) decline('the first frame doubted twice');
    return false;
  }
  var DOMQ = { hide: false, fc: false, words: false, touch: false, steer: -1, unsel: false }, DOMRAF = 0;
  function domNext() { if (!DOMRAF) DOMRAF = requestAnimationFrame(function () { DOMRAF = 0; domFlush(); }); }
  function domFlush() {
    if (DOMQ.hide) { DOMQ.hide = false; if (!shown) { canvas.classList.remove('on'); markStill(); clearWords(); } }
    if (DOMQ.fc) { DOMQ.fc = false; if (forced() && !LOST && !DEAD) fstart(); }
    if (DOMQ.steer >= 0) { if (DOMQ.steer) root.setAttribute('data-steer', ''); else root.removeAttribute('data-steer'); DOMQ.steer = -1; }
    if (DOMQ.unsel) { DOMQ.unsel = false; var sel = window.getSelection ? window.getSelection() : null; if (sel && sel.removeAllRanges) sel.removeAllRanges(); }
    if (DOMQ.touch) { DOMQ.touch = false; touchMode(); }
    if (DOMQ.words) {
      DOMQ.words = false; measureWords(); touchMode();
      if (!running && !LOST && shown && READY && !forced()) { resize(); render(); }
    }
  }
  function frame(ts) {
    if (!running) return;
    rafId = requestAnimationFrame(frame);
    domFlush();
    if (REC) recStart(ts);
    if (BIRDF && !BIRDS && !LATEB.dead) birdsLate();
    frameBody(ts);
    if (CLIP.on && reduced()) clipEnd();
    if (!CLIP.on && (!shown || PRE.side)) preFrame(ts);
    if (REC) recEnd(ts);
  }
  function fenceDue() { var f = SW.fence; return f === 1 || f === 3 ? true : f === 2 ? FRAMEN % 2 === 0 : FRAMEN % 8 === 0; }
  function bootTail() {
    if (!WARM.done) { warmStep(false, clockNow() + BOOT_MS); if (WARM.done) bootMark('F warmed (after the still)'); if (!represent()) render(); return false; }
    if (!GS.done) { var ok = stageG(); if (!represent()) render(); return ok; }
    return true;
  }
  function afterCut() {
    AFTER = true;
    if (SKY.seq && SKY.seq.length && SKY.i >= 0) skyReseed(SEEDR);
    if (BIRDS && BIRDS.after) BIRDS.after(subseed(SEEDR, 0xB1D5));
  }
  function frameBody(ts) {
    var dt = CLK[1] === -2 ? HOLD_P : CLK[1] < 0 ? 0 : ts - CLK[1]; CLK[1] = ts; FRAMEN++;
    var dtRaw = dt;
    if (dt > 1000) dt = 0;
    if (TSCALE !== 1) dt *= TSCALE;
    if (SUPPRESS && FRAMEN > SUPPRESS_F + 3) SUPPRESS = false;
    if (gl.isContextLost()) return;
    if (shown && !AFTER) afterCut();
    prof('frame');
    if (!READY && !TG) resize();
    if (!READY) { if (REC && REC.bootStartAt < 0) { REC.bootStartAt = clockNow(); recMark('boot: first frame'); } bootFrame(ts); prof('boot'); if (!READY || reduced()) return; }
    if (dt0) { dt0 = false; dt = 0; }
    if (reduced() && !STILLMODE) {
      var fresh = false; if (NEEDSIZE) { NEEDSIZE = false; resize(); fresh = true; if (REC) recResized(); } if (!SIM.V) simAdvance(SIM_DT);
      if (STILLTS < 0 && BIRDS && BIRDS.prepare) {
        BIRDB.spent = BIRDB.ms - BIRDB.prep; BIRDB.at = clockNow(); var prepared = BIRDS.prepare(); BIRDB.at = 0; BIRDB.spent = 0;
        if (!prepared && FRAMEN - PREP0 < 120) return;
      }
      if (!shown && !stageH()) return;
      if (STILLTS < 0 || fresh || !represent()) { if (!render()) return; }
      if (STILLTS < 0) STILLTS = ts;
      if (ts - STILLTS >= 100) { STILLTS = -1; stop(); }
      return;
    }
    STILLTS = -1;
    if (HELD) {
      if (!shown && !BOOT.hOk) { stageH(); return; }
      var hf = HDRAW; HDRAW = false;
      if (NEEDSIZE) { NEEDSIZE = false; resize(); hf = true; if (REC) recResized(); }
      if (shown && BIRDS && SW.birds && !SW.noanim && lateBirds()) {
        HACC += Math.min(dt, 100) / 1000; var hn = 0; BIRDB.spent = 0;
        while (HACC >= SIM_DT && hn < NMAX) { BIRDB.at = clockNow(); BIRDS.step(SIM_DT); BIRDB.spent += clockNow() - BIRDB.at; BIRDB.at = 0; HACC -= SIM_DT; hn++; }
        if (hn >= NMAX) HACC = 0;
        HALPHA = clamp(HACC / SIM_DT, 0, 1);
      }
      if (!shown || hf) heldDraw(); else { lateStep(); lateWarmProgs(); if (!represent()) heldDraw(); }
      gl.flush();
      return;
    }
    if (shown && (!WARM.done || !GS.done)) { bootTail(); return; }
    var fd = fenceDue();
    if (fd) rbPoll();
    if (shown) bakeLearn(fd, dtRaw);
    if (fd && SW.fence !== 3) rbFence();
    prof('poll');
    if (!shown && !BOOT.hOk) { if (stageH()) recMark('H passed (the world shows next frame)'); return; }
    if (!shown && CLIP.on) { if (!clipCatch()) return; dt = 0; }
    governor(dt);
    if (NEEDSIZE) { NEEDSIZE = false; resize(); if (REC) recResized(); }
    easeFrustum(Math.min(dt, 100) / 1000);
    moonEase(Math.min(dt, 100) / 1000);
    WORK.verts = WORK.layers = WORK.layouts = WORK.uploads = WORK.resolves = 0;
    BIRDB.spent = 0;
    SIM.fdt = Math.min(dt / 1000, DTMAX);
    if (SW.order === 0) { gpuJobs(); prof('jobs'); }
    simAdvance(dt / 1000); prof('sim');
    CLK[0] = SIM.t;
    render(); prof('end');
    gl.flush();
    if (SW.order === 1) { gpuJobs(); gl.flush(); prof('jobs'); }
    if (fd && SW.fence === 3) rbFence();
    cpuSlice(); prof('slice');
  }
  function start() {
    if (running || LOST || DEAD || forced()) return;
    running = true; CLK[1] = -1; rafId = requestAnimationFrame(frame);
  }
  function stop() { running = false; if (rafId) cancelAnimationFrame(rafId); rafId = 0; }
  var STILLRAF = 0;
  function stillNext() {
    if (STILLRAF) return;
    STILLRAF = requestAnimationFrame(function () { STILLRAF = 0; if (running || LOST || DEAD || !READY || forced()) return; if (NEEDSIZE || !TG) { NEEDSIZE = false; resize(); } render(); });
  }
  var SUPPRESS_F = 0;
  function hoverSync() {
    var want = !inert() && !forced() && !!window.matchMedia && window.matchMedia('(any-hover: hover)').matches;
    if (want && !HOVERON) { HOVERON = true; window.addEventListener('pointermove', onHover, { capture: true, passive: true }); window.addEventListener('pointerout', onHoverOut, { capture: true, passive: true }); }
    else if (!want && HOVERON) { HOVERON = false; window.removeEventListener('pointermove', onHover, { capture: true, passive: true }); window.removeEventListener('pointerout', onHoverOut, { capture: true, passive: true }); }
    if (!want) HOVER.gone = true;
  }

