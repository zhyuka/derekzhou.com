  /* ---------------------------------------------------------------- the loop, the governor, the device tier */
  var PREP0 = 0;   // (the frame the reduced motion's still sky began planning on)
  var STILLTS = -1;   // (the rAF time the reduced motion's still was first drawn; it is drawn again for a tenth of a second: WebKit's unpreserved buffer)
  var SHOWNT = -1;
  var TIER = 1, CLK = new Float64Array([0, -1]), running = false, rafId = 0, shown = false, NEEDSIZE = false, SKYMARK = null, DEAD = false, GAVEUP = false, READY = false, FRAMEN = 0;
  /* the governor: every frame's time in a ring (two seconds); each second, the median. Never asked to beat 60 Hz,
     never content under it (the owner, 2026-11-15: "Smooth, >=60 fps"): three slow seconds in a row (median over 1.08
     frames of the period: under about 55 fps) step the render scale down a rung. 1.08, not the 1.35 a 60 Hz display
     alone would allow: a display's sync quantises a frame to its own period, and over 60 Hz the multiple after one 60 Hz
     frame lands under 1.35 of it (90 Hz: 22.2 ms, 45 fps; 100 Hz: 20, 50; 144 Hz: 20.8, 48; 165 Hz: 18.2, 55), so a
     governor at 1.35 kept those at 45-55 fps at the top rung; at 1.08 it steps down until they run at their next
     multiple over 60 (90, 100, 72, 82 fps). Three seconds later, if the step did not help, one more rung is tried, and
     then one more (a cost quantised by the display's sync needs steps to show its knee: two at 60 Hz, three at 75 Hz,
     whose 26.7 ms two rungs could not cross: the third only when the quickest tenth of the frames already beat the old
     median by 15%, the sign of a cost near a sync's knee; a cost the scale cannot touch, a 30 fps cap, a CPU-bound
     phone, a 50 Hz display, sees two trials as before); if none helped, all are undone and the frame time they could not beat is
     learnt as the period (a 30 fps cap is then simply the pace). No step is taken while one is on trial. Twenty seconds at ease
     (median under 1.04 periods) step back up. The floor: ten seconds at under half the pace at the last rung, or under 15 fps with the period
     learnt at its 50 ms ceiling (a cost the scale cannot touch: vertex work, the CPU, the driver) at any rung, give
     up: the world is held (hold, giveUp). */
  var GOVD = new Float32Array(120), GOVS = new Float32Array(120), GOVN = new Float64Array(18), FRAME60 = 1000 / 60;
  /* the first ascent: QUP[0] the governor's seconds since the world showed, QUP[1] 1 until its first
     step down; while both hold (the first QUP_S s), QUP_EASE s at ease step up a rung (else GOVN[11], 20 s) */
  var QUP = new Float64Array([0, 1]), QUP_S = 20, QUP_EASE = 3;
  function govReset() { GOVN.fill(0); GOVN[10] = 60; GOVN[11] = 20; GOVN[12] = 1e9; GOVN[13] = FRAME60; QUP[0] = 0; QUP[1] = 1; }
  govReset();
  function governor(dtMs, force) {
    if ((STILLMODE || OPT.nogov) && !force) return;
    if (!(dtMs > 0) || dtMs > 1000) return;   // (a hidden tab's gap)
    GOVD[GOVN[1]] = dtMs; GOVN[1] = (GOVN[1] + 1) % 120; GOVN[0] = Math.min(GOVN[0] + 1, 120);
    GOVN[5] += dtMs;
    if (GOVN[5] < 1000 || GOVN[0] < 20) return;
    GOVN[5] = 0;
    var n = GOVN[0], i;
    for (i = 0; i < 120; i++) GOVS[i] = i < n ? GOVD[(GOVN[1] - 1 - i + 240) % 120] : 1e9;   // the last n samples
    GOVS.sort();
    var p50 = GOVS[Math.floor(n * 0.5)], p10 = GOVS[Math.floor(n * 0.1)]; GOVN[2] = p50;
    GOVN[8] += 1; GOVN[12] += 1; if (GOVN[6] > 0) GOVN[6] -= 1; QUP[0] += 1;
    if (GOVN[13] > FRAME60 && p10 < GOVN[13] * 0.8) { GOVN[15] += 1; if (GOVN[15] >= 5) { GOVN[13] = Math.max(FRAME60, p50); GOVN[15] = 0; } } else GOVN[15] = 0;
    var PER = GOVN[13];
    var stuck = (RUNG === RUNGS.length - 1 && p50 > 2 * PER) || (PER >= 49.9 && p50 > 1.3 * PER);   // (under 15 fps that the scale cannot help)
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
      if (GOVN[3] >= 3 && GOVN[6] <= 0 && GOVN[9] === 0 && RUNG < RUNGS.length - 1) {   // (never while a step is on trial)
        if (GOVN[12] < 10) GOVN[11] = Math.min(GOVN[11] * 2, 160);
        GOVN[7] = p50; RUNG++; GOVN[3] = 0; GOVN[8] = 0; GOVN[9] = 1; GOVN[0] = 0; GOVN[16] = 0; QUP[1] = 0;
      }
    } else {
      GOVN[3] = 0;
      if (p50 < PER * 1.04) { GOVN[4] += 1; if (GOVN[4] >= (QUP[1] && QUP[0] <= QUP_S ? QUP_EASE : GOVN[11]) && RUNG > 0 && GOVN[6] <= 0) { RUNG--; GOVN[4] = 0; GOVN[0] = 0; GOVN[12] = 0; } } else GOVN[4] = 0;
    }
  }
  /* too slow even so: the world steps aside for the stylesheet's still sky (the words to its colours) */
  /* the still sky under the canvas is the hour's until the canvas hides: data-sky is never written while the canvas
     shows (nor at boot: the hour's still sky would snap to the realm's in one frame, rain's grey-green to ABOVE's
     blue); when it hides (a lost context, the world giving up,
     forced colours, the record's quiet tail) the realm it was drawing is marked, once, so the words the stylesheet then
     gives (the realm's, dark) are the words that were showing */
  function markStill() { if (SKYMARK && root.getAttribute('data-sky') !== SKYMARK) root.setAttribute('data-sky', SKYMARK); skyThemeStill(SKYMARK || root.getAttribute('data-sky')); }   // (the browser's bar takes the still's top; never shown, the hour's group's still)
  /* (the owner, 2026-11-12: "a, the still world") too slow to move the world: it is HELD. Drawn whole once at the tier's
     top, however slow, then put up again each frame (represent) with the ink birds flying over it: no flight, no sky
     cycle, no drag. A boot whose 0.35 trial misses the floor, a GPU named too slow (SLOW_GPU) and the governor's give-up
     all hold; reduced motion keeps its own still (the birds still too). HDRAW: the next held frame drawn whole; HACC,
     HALPHA: the ink birds' own clock while held (fixed steps, as the flight's) */
  var HELD = false, HDRAW = false, HACC = 0, HALPHA = 1;
  function hold(why) { if (!HELD) { HELD = true; HDRAW = true; HACC = 0; BOOT.held = why; bootMark('held: ' + why); recMark('held: ' + why); } }
  /* (held, its memory) once the held frame is drawn and the frame lives in TG.win (the world under the canvas's size: not
     DIRECT; every phone of the held tier), the targets that neither represent's blit nor the ink birds read are freed:
     the scene's samples and colours, the clouds' accumulation but the one shown (CLT), the land's half-resolution
     colour, the bloom's chain but its first, the shafts'. Kept: TG.win, the scene's depth, the clouds', the bloom's
     first and the half-resolution depth (HOST.bindTextures). A resize or a restore makes them all again (allocTargets) */
  function heldFree() {
    if (DIRECT || !TG || TG.held) return;
    TG.held = true;
    freeMS(TG.ms); TG.ms = null;
    gl.deleteTexture(TG.scene.t); if (TG.sceneH) gl.deleteTexture(TG.sceneH.t);
    TG.ch.forEach(function (T) { if (T !== CLT) freeTarget(T); });
    gl.deleteTexture(TG.lind.t); TG.bd.forEach(freeTarget); TG.bu.forEach(function (T, i) { if (i) freeTarget(T); }); freeTarget(TG.sb);
    bootMark('held: targets freed');
  }
  function heldDraw() { if (TG && TG.held) allocTargets(); if (render()) heldFree(); }   // (drawn whole: never on freed targets)
  function giveUp() { if (shown && !LOST) { RUNG = 0; hold('the governor gave up'); return; } DEAD = true; GAVEUP = true; stop(); shown = false; canvas.classList.remove('on'); markStill(); clearWords(); recMark('gave up'); }
  /* the boot declines (a first frame doubted twice, a broken engine program; stage G's floor now holds): the canvas never
     shows; the hour's still sky stays */
  function decline(why) { canvas.classList.remove('pre'); DEAD = true; GAVEUP = true; BOOT.declined = why; stop(); shown = false; canvas.classList.remove('on'); markStill(); clearWords(); recMark('declined: ' + why); fail('declined: ' + why); }
  function render() {
    if (LOST || DEAD || gl.isContextLost() || !TG) return false;
    var V = SIM.V; if (!V || !visitBuilt(V) || !V.def.P || V.def.P.st !== 2) return false;
    TIER = RUNGS[RUNG] < 0.65 * QK ? 0.6 : 1;   // (keyed on today's size, QK; the rungs are rounded to 4 places)
    var ur = SIM.u - (1 - SIM.alpha) * SIM_DT;   // (between the last two steps at the junction too)
    setWords(INK);   // (the words are always light: the root's text and selection)
    lateStep(); lateWarmProgs();   // (before the frame, so its composite covers the canvas's warm corner)
    drawFrame(V, ur);
    SKYMARK = SKYI.group || V.def.still;   // (the current sky's time of day, the world's still sky for it, marked only when the canvas hides: markStill)
    skyTheme(false);   // (the browser's bars follow the drawn sky)
    if (!shown) { shown = true; canvas.classList.add('on'); clipEnd(); root.style.setProperty('--still', 'none'); SHOWNT = SIM.t; recShown(); BOOT.shownAt = clockNow(); }   // (no fades: the canvas shows at once, a cut, this frame drawn whole)
    return true;
  }
  /* at the start the engine, the first visit and its cells about the origin are built a step a frame while the
     stylesheet's still sky shows; the journey's clock starts with the first frame drawn */

