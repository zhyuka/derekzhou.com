  var W = 0, H = 0, dirty = true, view = 1, VW = {};
  var MPU = 0.13;
  function measure() {
    HOST.view(VW);
    W = VW.cssW; H = VW.cssH;
    view = clamp(Math.pow(Math.min(W, 1.6 * H) / 1100, 0.4), 0.72, 1.12);
    MPU = B_SPAN / (SPAN * view);
    dirty = false;
  }
  var WK = new Float64Array(26);
  function changed() {
    HOST.view(VW);
    var b = HOST.words().boxes, ch = WK[24] !== VW.cssW || WK[25] !== VW.cssH, i, v;
    for (i = 0; i < 24; i++) { v = Math.round(b[i]); if (WK[i] !== v) { WK[i] = v; ch = true; } }
    WK[24] = VW.cssW; WK[25] = VW.cssH;
    return ch;
  }

  function inView(x, y, hw, hh) { return x + hw > 0 && x - hw < W && y + hh > 0 && y - hh < H; }

