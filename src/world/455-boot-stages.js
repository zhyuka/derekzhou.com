  var BOOT_MS = 8;
  var BOOT_D_MS = 40, BOOT_BAKE0 = 1024, BOOT_BAKE_MAX = 8192, BOOT_ROUNDS = 64, BOOT_NEED = 19.999, BOOT_M = 30, GUARD_M = 30, BOOTVF = false;
  var BOOT = { st: 'A', marks: [], frames: 0, slices: [], sliceMax: 0, sliceOver: 0, ts: [], cDone: false, cDoneF: -1, world: false, bake: 1024, dBaked: 0, dr: 0, guarded: 0, gq: [], g0: false, hOk: false, hFails: 0, thumb: null, declined: null, restore: false, shownAt: -1, startAt: -1,
    fts: [] };
  var CORE_LATE = ['birds:ink', 'birds:paper', 'engine.creature'];
  function bootMark(name) { BOOT.marks.push([name, +clockNow().toFixed(1), FRAMEN]); recMark('boot ' + name); }
  function bootReset(restore) {
    BOOT.st = 'B'; BOOT.cDone = false; BOOT.cDoneF = -1; BOOT.wkFast = false; BOOT.world = false; BOOT.bake = BOOT_BAKE0; BOOT.dBaked = 0; BOOT.gq = []; BOOT.g0 = false; BOOT.hOk = false; BOOT.hFails = 0; BOOT.restore = !!restore;
    PROGX.compiled = PROGX.linked = PROGX.finished = PROGX.broken = 0; PROGX.cur = null; PORDER = null;
  }
  function bootSlice(t0, label) {
    var ms = clockNow() - t0;
    if (ms > BOOT.sliceMax) BOOT.sliceMax = ms;
    if (ms > BOOT_MS) BOOT.sliceOver++;
    if (BOOT.slices.length < 400) BOOT.slices.push([FRAMEN, +ms.toFixed(2), label]);
  }
  function bootFrame(ts) {
    var t0 = clockNow(), dl = t0 + BOOT_MS, label = BOOT.st;
    if (BOOT.fts.length < 4000) BOOT.fts.push(FRAMEN, +ts.toFixed(2));
    BOOT.frames++; if (BOOT.ts.length < 400) BOOT.ts.push(ts);
    WORK.verts = WORK.layers = WORK.layouts = WORK.uploads = WORK.resolves = 0;
    var wkWait = wkHold(t0); if (!wkWait) wkMeasure();
    if (BOOT.st === 'B') {
      bootMark('B objects'); bootObjects(); if (BIRDS && BIRDS.boot) BIRDS.boot();
      BOOT.st = 'C'; bootMark('C programs');
      if (STILLHOLD) progPrepSlice(dl);
      var r0 = STILLHOLD ? false : progStep(false, dl); if (r0 === LOSTP) return;
      bootSlice(t0, 'B C' + (PROGX.cur ? ':' + PROGX.cur.name : '')); return;
    }
    var afterC = BOOT.cDone && BOOT.cDoneF < FRAMEN;
    if (afterC && !wkWait) { rbPoll(); if (RB.lagged) BOOT.bake = Math.max(6, BOOT.bake >> 1); else if (BOOT.dBaked >= BOOT.bake) BOOT.bake = Math.min(BOOT_BAKE_MAX, BOOT.bake * 2); BOOT.dBaked = 0; }
    if (!BOOT.cDone && !wkWait) {
      if (STILLHOLD) progPrepSlice(dl);
      var pd = PROGX.cur, r = STILLHOLD ? false : progStep(false, dl);
      label += r === true ? ' C-done' + (pd ? '<' + pd.name : '') : (PROGX.cur && PROGX.cur !== pd ? ' C:' + PROGX.cur.name : PROGX.cur ? ' C?' + PROGX.cur.name : pd ? ' C<' + pd.name : ' C');
      if (r === LOSTP) return;
      if (!BOOT.coreM) { var cn = 0, cm = 0; for (var ci = 0; ci < PROGS.length; ci++) { if (CORE_LATE.indexOf(PROGS[ci].name) >= 0) continue; cm++; if (PROGS[ci].st === 3) cn++; } if (cm && cn === cm) { BOOT.coreM = true; bootMark('C core done (' + cm + ' of ' + PROGS.length + ' programs)'); } }
      if (r === true) {
        BOOT.cDone = true; BOOT.cDoneF = FRAMEN; bootMark('C done (' + PROGS.length + ' programs, ' + PROGX.broken + ' broken)');
        if (!engineOk()) { decline('an engine program will not link here'); return; }
        var Vw = theWorld(); if (Vw && (linkStep(Vw.def) || realmProgs(Vw.def).st !== -1)) { } else if (Vw) { setAside(Vw); recMark('the world will not link here'); }
        if (!ORDER.some(function (x) { return !REALMS[x].bad; })) { decline('no realm will link here'); return; }
      }
    }
    if (!NOISE.done) { var nk = afterC || (BOOT.cDone && !wkFast()), noised = EXT.parWK ? (nk || NOISE.z < NOISE_N - 1) && noiseStep(false, nk ? dl : 0) : noiseStep(afterC); label += ' noise' + NOISE.z; if (noised) bootMark('E noise baked'); }
    if (PFW && (BOOT.cDone || wkFast()) && !wkWait && !noised && probeOwed()) label += ' probe';
    var gpuFree = afterC && !wkWait && NOISE.done && (WARM.done || reduced()) && !PFW;
    if ((EXT.parAll || (EXT.parWK && (BOOT.cDone || wkFast()) && !noised && !wkWait && !PFW)) && WARM.tg && !WARM.done && !reduced()) {
      var wj = WARM.ms.length; if (EXT.parWK) wkPrior(); warmStep(false, dl); label += ' F' + (WARM.ms.length - wj);
      if (WARM.done) bootMark('F warmed (' + WARM.list.length + ' keys)');
    } else if (!EXT.parAll && !EXT.parWK && afterC && NOISE.done && !WARM.done && !reduced() && !noised) {
      var wi = WARM.ms.length; warmStep(false, dl); label += ' F';
      for (var wk = wi; wk < WARM.ms.length; wk++) label += (wk === wi ? ':' : ',') + WARM.ms[wk][0];
      if (WARM.done) bootMark('F warmed (' + WARM.list.length + ' keys)');
    }
    var V = SIM.V || worldAt(SIM.t).V;
    if (V && !BOOT.world) {
      var dlD = gpuFree ? t0 + BOOT_D_MS : dl, rd = 0, ready = false, flew = false, idle = gpuFree && bootIdle();
      budgets(true); BAKE.left = BUD.bake; WDL = dlD;
      var h = SIM.V ? CS.psi : airHeading0(), cx = SIM.V ? CS.x : 0, cz = SIM.V ? CS.z : 0;
      do {
        WORK.verts = WORK.layers = WORK.layouts = WORK.uploads = WORK.resolves = 0;
        var p0 = bootSig(V);
        if (gpuFree) {
          freeDrain();
          visitRun(V, 'gpu');
          if (idle) { probeSync(); probeFlush(PROBE_BOOT); groundRest(); groundCache(V, cx, cz, true); }
          else { groundRead(); groundCache(V, cx, cz, false); probeFlush(PROBE_BOOT); }
          if (V.cellList && !bootProbing(V)) cellWork(V, false, BOOT_NEED, 4, 'gpu');
        }
        if (clockNow() < dlD) { if (gpuFree) visitRun(V, 'cpu'); else visitStep(V, false, 'cpu'); }
        if (V.st >= 1 && clockNow() < dlD) {
          streamCells(V, cx, cz, Math.sin(h), Math.cos(h), false); cellWork(V, false, 0, 2, 'cpu');
          if (visitBuilt(V) && clockNow() < dlD) { BOOTVF = true; streamCells(V, cx, cz, Math.sin(h), Math.cos(h), false); BOOTVF = false; cellWork(V, false, BOOT_NEED, 4, 'cpu'); }
        }
        ready = BOOT.cDone && NOISE.done && visitBuilt(V) && bootReady(V, cx, cz);
        flew = ready && (!!SIM.V || flightIn(V));
        if (flew) break;
      } while (gpuFree && idle && ++rd < BOOT_ROUNDS && clockNow() < dlD && bootSig(V) !== p0);
      WDL = 0; BOOT.dBaked = BUD.bake - BAKE.left; BOOT.dr += rd + 1; if (BOOT.cDone) bootFence();
      label += ' D' + V.st + (rd ? ' x' + (rd + 1) : '') + (gpuFree && !idle ? ' busy' : '');
      if (ready) { if (flew) { BOOT.world = true; bootFenceDrop(); bootMark('D world ready'); } else BOOT.fwait = (BOOT.fwait || 0) + 1; }
    }
    if (afterC) rbFence();
    if (BOOT.world && (WARM.done || reduced()) && lateSeenReady()) {
      if (!SIM.V) { for (var pr = 0; pr < PREROLL; pr++) simAdvance(SIM_DT); CLK[0] = SIM.t; bootMark('flight: pre-roll done (' + SIM.steps + ' steps; the inputs in ' + (BOOT.fwait || 0) + ' frames after D)'); }
      if (SIM.V && (reduced() || BOOT.restore || stageG())) {
        READY = true; dt0 = true; PREP0 = FRAMEN; bootMark('G done: ready'); budgets(false);
        if (REC) REC.readyAt = clockNow();
      } else label += ' G';
    }
    bootSlice(t0, label);
  }
  var dt0 = false;
