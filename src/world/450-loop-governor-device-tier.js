  var PREP0 = 0;
  var STILLTS = -1;
  var SHOWNT = -1;
  var TIER = 1, CLK = new Float64Array([0, -1]), running = false, rafId = 0, shown = false, NEEDSIZE = false, SKYMARK = null, DEAD = false, GAVEUP = false, READY = false, FRAMEN = 0;
  var GOVD = new Float32Array(120), GOVS = new Float32Array(120), GOVN = new Float64Array(18), FRAME60 = 1000 / 60;
  var QUP = new Float64Array([0, 1]), QUP_S = 20, QUP_EASE = 3;
  function govReset() { GOVN.fill(0); GOVN[10] = 60; GOVN[11] = 20; GOVN[12] = 1e9; GOVN[13] = FRAME60; QUP[0] = 0; QUP[1] = 1; }
  govReset();
  function governor(dtMs, force) {
    if ((STILLMODE || OPT.nogov) && !force) return;
    if (!(dtMs > 0) || dtMs > 1000) return;
    GOVD[GOVN[1]] = dtMs; GOVN[1] = (GOVN[1] + 1) % 120; GOVN[0] = Math.min(GOVN[0] + 1, 120);
    GOVN[5] += dtMs;
    if (GOVN[5] < 1000 || GOVN[0] < 20) return;
    GOVN[5] = 0;
    var n = GOVN[0], i;
    for (i = 0; i < 120; i++) GOVS[i] = i < n ? GOVD[(GOVN[1] - 1 - i + 240) % 120] : 1e9;
    GOVS.sort();
    var p50 = GOVS[Math.floor(n * 0.5)], p10 = GOVS[Math.floor(n * 0.1)]; GOVN[2] = p50;
    GOVN[8] += 1; GOVN[12] += 1; if (GOVN[6] > 0) GOVN[6] -= 1; QUP[0] += 1;
    if (GOVN[13] > FRAME60 && p10 < GOVN[13] * 0.8) { GOVN[15] += 1; if (GOVN[15] >= 5) { GOVN[13] = Math.max(FRAME60, p50); GOVN[15] = 0; } } else GOVN[15] = 0;
    var PER = GOVN[13];
    var stuck = (RUNG === RUNGS.length - 1 && p50 > 2 * PER) || (PER >= 49.9 && p50 > 1.3 * PER);
    if (stuck) { GOVN[14] += 1; if (GOVN[14] >= 10) { GOVN[14] = force ? -1e9 : 0; if (!force) giveUp(); return; } } else if (GOVN[14] > 0) GOVN[14] = 0;
    if (GOVN[9] === 1 && GOVN[8] >= 3) {
      GOVN[9] = 0;
      if (p50 > GOVN[7] * 0.85 && RUNG > 0) {
        if ((GOVN[16] < 1 || (GOVN[16] < 2 && p10 < GOVN[7] * 0.85)) && RUNG < RUNGS.length - 1) { GOVN[16] += 1; RUNG++; GOVN[3] = 0; GOVN[8] = 0; GOVN[9] = 1; GOVN[0] = 0; return; }
        RUNG = Math.max(RUNG - 1 - GOVN[16], 0); GOVN[16] = 0;
        GOVN[6] = GOVN[10]; GOVN[10] = Math.min(GOVN[10] * 2, 960); GOVN[13] = clamp(Math.max(GOVN[7], p50), FRAME60, 50); GOVN[0] = 0; return;
      }
      GOVN[16] = 0; GOVN[10] = 60;
    }
    if (p50 > PER * 1.08) {
      GOVN[3] += 1; GOVN[4] = 0;
      if (GOVN[3] >= 3 && GOVN[6] <= 0 && GOVN[9] === 0 && RUNG < RUNGS.length - 1) {
        if (GOVN[12] < 10) GOVN[11] = Math.min(GOVN[11] * 2, 160);
        GOVN[7] = p50; RUNG++; GOVN[3] = 0; GOVN[8] = 0; GOVN[9] = 1; GOVN[0] = 0; GOVN[16] = 0; QUP[1] = 0;
      }
    } else {
      GOVN[3] = 0;
      if (p50 < PER * 1.04) { GOVN[4] += 1; if (GOVN[4] >= (QUP[1] && QUP[0] <= QUP_S ? QUP_EASE : GOVN[11]) && RUNG > 0 && GOVN[6] <= 0) { RUNG--; GOVN[4] = 0; GOVN[0] = 0; GOVN[12] = 0; } } else GOVN[4] = 0;
    }
  }
  function markStill() { if (SKYMARK && root.getAttribute('data-sky') !== SKYMARK) root.setAttribute('data-sky', SKYMARK); skyThemeStill(SKYMARK || root.getAttribute('data-sky')); }
  var HELD = false, HDRAW = false, HACC = 0, HALPHA = 1;
  function hold(why) { if (!HELD) { HELD = true; HDRAW = true; HACC = 0; BOOT.held = why; bootMark('held: ' + why); recMark('held: ' + why); } }
  function heldFree() {
    if (DIRECT || !TG || TG.held) return;
    TG.held = true;
    freeMS(TG.ms); TG.ms = null;
    gl.deleteTexture(TG.scene.t); if (TG.sceneH) gl.deleteTexture(TG.sceneH.t);
    TG.ch.forEach(function (T) { if (T !== CLT) freeTarget(T); });
    gl.deleteTexture(TG.lind.t); TG.bd.forEach(freeTarget); TG.bu.forEach(function (T, i) { if (i) freeTarget(T); }); freeTarget(TG.sb);
    bootMark('held: targets freed');
  }
  function heldDraw() { if (TG && TG.held) allocTargets(); if (render()) heldFree(); }
  function giveUp() { if (shown && !LOST) { RUNG = 0; hold('the governor gave up'); return; } DEAD = true; GAVEUP = true; stop(); shown = false; canvas.classList.remove('on'); markStill(); clearWords(); recMark('gave up'); }
  function decline(why) { canvas.classList.remove('pre'); DEAD = true; GAVEUP = true; BOOT.declined = why; stop(); shown = false; canvas.classList.remove('on'); markStill(); clearWords(); recMark('declined: ' + why); fail('declined: ' + why); }
  function render() {
    if (LOST || DEAD || gl.isContextLost() || !TG) return false;
    var V = SIM.V; if (!V || !visitBuilt(V) || !V.def.P || V.def.P.st !== 2) return false;
    TIER = RUNGS[RUNG] < 0.65 * QK ? 0.6 : 1;
    var ur = SIM.u - (1 - SIM.alpha) * SIM_DT;
    setWords(INK);
    lateStep(); lateWarmProgs();
    drawFrame(V, ur);
    SKYMARK = SKYI.group || V.def.still;
    skyTheme(false);
    if (!shown) { shown = true; canvas.classList.add('on'); clipEnd(); root.style.setProperty('--still', 'none'); SHOWNT = SIM.t; recShown(); BOOT.shownAt = clockNow(); }
    return true;
  }
