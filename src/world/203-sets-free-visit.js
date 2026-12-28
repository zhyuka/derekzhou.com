  function freeVisit(V) {
    if (!V) return;
    if (V.cells) { V.cells.forEach(function (C) { freeCell(C); }); V.cells = null; V.cellList = null; }
    var G = V.G;
    if (G && !LOST) {
      G.bufs.forEach(function (b) { glFree('Buffer', b); });
      G.vaos.forEach(function (v) { glFree('VertexArray', v); });
      G.texs.forEach(function (t) { glFree('Texture', t); });
    }
    V.G = null; V.st = 0; V.ribbons = null; V.scB = null;
    V.pois = null; V.oq = null; V.rng = null; V.rng2 = null; V.ready = false; V.field = null;
  }
  function forgetVisit(V) {
    if (V.cells) V.cells.forEach(function (C) { C.gone = true; }); V.cells = null; V.cellList = null;
    V.G = null; V.st = 0; V.ribbons = null; V.ready = false; V.scB = null;
  }
