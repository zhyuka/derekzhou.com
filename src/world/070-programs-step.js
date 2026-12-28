  function progStep(sync, deadline) {
    var i, P;
    if (gl.isContextLost()) return LOSTP;
    if (sync) {
      for (i = 0; i < PROGS.length; i++) if (PROGS[i].st === 0) progIssue(PROGS[i]);
      gl.flush();
      for (i = 0; i < PROGS.length; i++) { P = PROGS[i]; if (P.st === 2 && progDone(P) === LOSTP) return LOSTP; }
      return true;
    }
    if (!PORDER || PORDER.length !== PROGS.length) PORDER = progOrder();
    if (EXT.parWK) return progStepWK(deadline);
    if (EXT.parAll) {
      var issued = false;
      for (i = 0; i < PORDER.length; i++) if (PORDER[i].st === 0 && !lateHeld(PORDER[i])) { progIssue(PORDER[i]); issued = true; }
      if (issued) { progFence(); gl.flush(); if (!BOOT.issuedM) { BOOT.issuedM = true; bootMark('start: issued (' + PROGS.length + ' programs)'); } return false; }
      if (!progFenced()) return false;
      var all = true; lateDecide();
      for (i = 0; i < PORDER.length; i++) {
        P = PORDER[i]; if (P.st === 3) continue;
        if (P.st !== 2) { if (!(P.st === 0 && P.late)) all = false; continue; }
        var tq2 = clockNow(), dn = gl.getProgramParameter(P.p, EXT.par.COMPLETION_STATUS_KHR);
        P.polls++; P.qms = +(P.qms + clockNow() - tq2).toFixed(2);
        if (gl.isContextLost()) return LOSTP;
        if (!dn) { if (!P.late) all = false; continue; }
        if (progDone(P) === LOSTP) return LOSTP;
      }
      return all && (progsDone() || lateCore());
    }
    if (EXT.issueAll) {
      var iss = false;
      for (i = 0; i < PORDER.length; i++) if (PORDER[i].st === 0) { progIssue(PORDER[i]); iss = true; }
      if (iss) { progFence(); gl.flush(); if (!BOOT.issuedM) { BOOT.issuedM = true; bootMark('start: issued (' + PROGS.length + ' programs)'); } return false; }
      if (!progFenced()) return false;
      for (i = 0; i < PORDER.length; i++) if (PORDER[i].st === 2) return progDone(PORDER[i]) === LOSTP ? LOSTP : false;
      return progsDone();
    }
    P = PROGX.cur;
    if (P) {
      if (EXT.par) {
        var tq = clockNow(), done = gl.getProgramParameter(P.p, EXT.par.COMPLETION_STATUS_KHR);
        P.polls++; P.qms = +(P.qms + clockNow() - tq).toFixed(2);
        if (gl.isContextLost()) return LOSTP;
        if (!done) return false;
      }
      if (progDone(P) === LOSTP) return LOSTP;
      PROGX.cur = null;
      for (i = 0; i < PORDER.length; i++) if (PORDER[i].st === 0) return false;
      for (i = 0; i < PROGS.length; i++) if (PROGS[i].st !== 3) return false;
      return true;
    }
    for (i = 0; i < PORDER.length; i++) if (PORDER[i].st === 0) break;
    if (i >= PORDER.length) { for (i = 0; i < PROGS.length; i++) if (PROGS[i].st !== 3) return false; return true; }
    P = PORDER[i]; progIssue(P); gl.flush(); PROGX.cur = P;
    if (!BOOT.issuedM) { for (i = 0; i < PORDER.length && PORDER[i].st !== 0; i++) { } if (i >= PORDER.length) { BOOT.issuedM = true; bootMark('start: issued (' + PROGS.length + ' programs)'); } }
    return false;
  }
  var WK_FLY = 0;
  function progStepWK(deadline) {
    var i, P, fly = 0, issued = false, all = true, read = 0;
    PROGX.q0 = -1;
    for (i = 0; i < PORDER.length; i++) {
      P = PORDER[i]; if (P.st !== 2) continue;
      var tq = clockNow(), dn = gl.getProgramParameter(P.p, EXT.parWK.COMPLETION_STATUS_KHR), qm = clockNow() - tq;
      P.polls++; P.qms = +(P.qms + qm).toFixed(2); if (PROGX.q0 < 0) { PROGX.q0 = qm; PROGX.q0F = FRAMEN; }
      if (gl.isContextLost()) return LOSTP;
      if (!dn || (read > 0 && clockNow() > deadline)) { fly++; continue; }
      if (progDone(P) === LOSTP) return LOSTP;
      read++;
    }
    for (i = 0; i < PORDER.length; i++) {
      P = PORDER[i]; if (P.st !== 0) continue;
      if (WK_FLY > 0 && fly >= WK_FLY) break;
      progIssue(P); fly++; issued = true;
    }
    if (issued) {
      gl.flush();
      if (!BOOT.issuedM) { for (i = 0; i < PORDER.length && PORDER[i].st !== 0; i++) { } if (i >= PORDER.length) { BOOT.issuedM = true; bootMark('start: issued (' + PROGS.length + ' programs)'); } }
    }
    for (i = 0; i < PROGS.length; i++) if (PROGS[i].st !== 3) { all = false; break; }
    return all;
  }
  function progsDone() { for (var i = 0; i < PROGS.length; i++) if (PROGS[i].st !== 3) return false; return true; }

