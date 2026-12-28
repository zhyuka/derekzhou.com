  var KITAPI = {
    box: KIT.box, prism: KIT.prism, lathe: KIT.lathe, rock: KIT.rock, cumulus: cumulus, range: range, lens: lens, wall: wall,
    lch: lch, norm: norm, cross: cross, sub: sub3, mul: mul, smooth: smooth, RNG: RNG,
    cellHash: cellHash, ihash: ihash, hfl: hfl, hk: hk
  };
  window.WORLD = { realm: registerRealm, kit: KITAPI, air: AIRAPI, events: EVAPI, dest: function () { return destKind(destOf()); }, first: firstOf, birds: registerBirds, sky: skyFeed, stamp: function (name) { if (REC) REC.regs.push([String(name), +clockNow().toFixed(1)]); } };
