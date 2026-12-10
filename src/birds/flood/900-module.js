
  /* ---------------- the module, made through the ink birds' handle ---------------- */

  return {
    on: function () { return FLD.on; },
    birds: floodBirds, draw: function () {}, bake: function () {},   // (its birds handed to the ink birds' pass before it draws: 300; nothing drawn or baked of its own)
    ready: floodReady, start: floodStart, ebb: floodEbb, done: floodDone, end: floodEnd, lost: floodLost, boot: function () {}
  };
  }
  var B = window.WORLD.birds;
  if (B.floodWith) B.floodWith(make); else B.floodMake = make;
})();
