  weather();
  window.WORLD.birds.feed = feed;
  makeProgram();
  return {
    step: step,
    prepare: function () { forcedCheck(); if (!HOST.reduced()) return true; return stillStep(STILL_Q); },
    draw: function () {
      forcedCheck();
      if (!ready()) return;
      if (!FORCED && !HOST.bindTextures()) return;
      if (HOST.reduced()) stillSky();
      if (FORCED) { HOST.view(VW); forcedCam(); }
      drawPaper();
    },
    visit: clearAll,
    after: function (s) { afterCut(s >>> 0); },
    lost: function () { PROG = VAO = VBO = RING = BT = null; BROKEN = SAMPLERS = false; makeProgram(); },
    boot: function () { makeProgram(); bootRing(); prebuild(); },
    ahead: ahead
  };
  });
})();
