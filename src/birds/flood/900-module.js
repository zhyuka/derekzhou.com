
  /* ---------------- the module, made through the ink birds' handle ---------------- */

  floodProgram();   // (asked for now: linked after the show, never in the click's frame: LATE_ALWAYS)
  return {
    on: function () { return FLD.on; },
    draw: floodDraw,
    bake: function () { if (FLD.posed < FL_KINDS.length * FL_ROWS && !FLD.broken) floodReady(); },   // (the pose table, 8 rows a frame once linked)
    ready: floodReady, start: floodStart, ebb: floodEbb, done: floodDone, end: floodEnd, lost: floodLost, boot: function () { floodProgram(); floodBoot(); }
  };
  }
  var B = window.WORLD.birds;
  if (B.floodWith) B.floodWith(make); else B.floodMake = make;
})();
