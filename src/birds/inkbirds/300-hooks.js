  /* ---------------- the hooks ---------------- */

  weather();
  window.WORLD.birds.feed = feed;   // (the score's read of the birds: 266, read only)
  window.WORLD.birds.call = function (B, ox, oy, speed) { birdsCall(+B, +ox, +oy, +speed); };   // (the flood's call, as FLOOD2's 346 reaches it: 212 birdsCall)
  makeProgram();   // (asked for now: the engine links it while its still sky shows)
  floodProgram();   // (the flood's too: linked after the show on every visit, never in the click's frame)
  return {
    step: step,
    /* reduced motion: the still sky planned a share a call while the engine's still sky shows; true once done */
    prepare: function () { forcedCheck(); if (!HOST.reduced()) return true; return stillStep(STILL_Q); },
    draw: function () {
      forcedCheck();
      if (!ready()) return;
      if (!FORCED && !HOST.bindTextures()) return;
      if (HOST.reduced()) stillSky();
      if (FORCED) { HOST.view(VW); forcedCam(); }
      drawPaper();
      if (FLD.on) floodDraw(HOST.floodT());   // (the Work link's flood, over every bird: 245)
      else if (!FLD.posed && !FLD.broken) floodReady();   // (its pose table baked once its program is linked, after the show)
    },
    visit: function () { clearAll(); },
    /* the flood's call (212 birdsCall): heading B (radians, as psi), the tap in CSS px, the front's speed in CSS px/s */
    call: function (B, ox, oy, speed) { birdsCall(+B, +ox, +oy, +speed); },
    after: function (s) { afterCut(s >>> 0); },   // (the host, the frame after the cut: the visit's own read)
    lost: function () { PROG = null; VAO = null; VBO = null; RING = null; BT = null; BROKEN = false; SAMPLERS = false; makeProgram(); floodLost(); },
    boot: function () { makeProgram(); bootRing(); prebuild(); floodProgram(); floodBoot(); },   // the boot's stage B: the instance ring, its warm entry, the tables a landing needs (and the flood's)
    /* the Work link's flood (245): ready (linked and warmed), started at the click (the plan, its upload) */
    flood: { ready: function () { return floodReady(); }, start: function (seed, nm, lk) { return floodStart(seed, nm, lk); }, end: function () { FLD.on = false; } }
  };
  });
})();
