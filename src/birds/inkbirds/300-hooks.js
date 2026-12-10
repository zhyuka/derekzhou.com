  /* ---------------- the hooks ---------------- */

  weather();
  window.WORLD.birds.feed = feed;   // (the score's read of the birds: 266, read only)
  makeProgram();   // (asked for now: the engine links it while its still sky shows)
  /* the flood (flood.js, its own late script): made now if it ran first, else when it runs */
  window.WORLD.birds.floodWith = floodWith; if (window.WORLD.birds.floodMake) floodWith(window.WORLD.birds.floodMake);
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
      if (FM && FM.on() && FM.birds) FM.birds();   // (the flood's birds for this frame, FLH.extra (246): before the pass, so they are drawn in it)
      drawPaper();
      if (FM) { if (FM.on()) FM.draw(); else FM.bake(); }   // (the Work link's flood, over every bird; else its pose table baked 8 rows a frame once linked, after the show: flood.js)
    },
    visit: clearAll,
    /* the flood's call (212 birdsCall): heading B (radians, as psi), the tap in CSS px, the front's speed in CSS px/s; 346 calls it as
       BIRDS.call, as it calls BIRDS.flood (one way in: no window surface) */
    call: function (B, ox, oy, speed) { birdsCall(+B, +ox, +oy, +speed); },
    after: function (s) { afterCut(s >>> 0); },   // (the host, the frame after the cut: the visit's own read)
    lost: function () { PROG = VAO = VBO = RING = BT = null; BROKEN = SAMPLERS = false; makeProgram(); if (FM) FM.lost(); },
    boot: function () { makeProgram(); bootRing(); prebuild(); if (FM) FM.boot(); },   // the boot's stage B: the instance ring, its warm entry, the tables a landing needs (and the flood's)
    /* the Work link's flood (245): ready (linked and warmed), started at the click (the plan, its upload) */
    flood: { ready: function () { return !!FM && FM.ready(); }, start: function (seed, lk, key) { return FM ? FM.start(seed, lk, key) : null; },
      ebb: function (si, T) { if (FM) FM.ebb(si, T); }, done: function (si, T) { return !FM || FM.done(si, T); }, end: function (si) { if (FM) FM.end(si); }, press: floodPress }
  };
  });
})();
