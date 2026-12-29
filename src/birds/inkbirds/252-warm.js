  var WRM = { i: 0, g: 0, K: null, VW: {}, b: null, s: null, I: null, X: null }, WRM_G = 10, WRM_D = 30, WRM_KEY = 9700;
  function warmKinds() { if (!WRM.K) { WRM.K = []; for (var k in KINDS) if (FP.kinds[k] && KMD[k]) WRM.K.push(k); } return WRM.K; }
  function warmDone() { return WRM.i >= warmKinds().length; }
  function warmStep() {
    if (warmDone()) return;
    var kind = WRM.K[WRM.i], g = WRM.g, b = WRM.b, s = WRM.s, C = HOST.camera();
    var vw = VW, w0 = W, h0 = H, v0 = view, m0 = MPU, d0 = dirty, bk = BK, nb = BIRDS.length;
    VW = WRM.VW; measure();
    if (g === 0) b = WRM.b = newBird(kind, vstream(WRM_KEY + WRM.i), C.pos[0] + WRM_D * C.f[0], C.pos[1] + WRM_D * C.f[1], C.pos[2] + WRM_D * C.f[2], 0, 0, null);
    else if (g === 1) { s = WRM.s = b.s = drawRec(b); s.kind = kind; s.d.span = b.sz / MODEL_K / MPU; s.d.model = b.sz / MPU; wingState(b); }
    else if (g === 2) { AD = b.age; QB = 0; wingsAir(b, s, false); wingXF(b, s); }
    else if (g === 3) LB.flexOf(s.kind, s.P22, s.F46);
    else if (g === 4) { s.V46.set(s.F46); LB.bodyOn(NV, s.B3, s.V46); }
    else if (g === 5) { AD = b.age; QB = 0; poseFly(b, C, s, false, 0); }
    else if (g === 6) { projectBird(s, C, 0); bodyAt(s, C, s.HB); lightBird(s, false, 0); }
    else if (g === 7) s.bodyOk = bodyDraw(b, s, C);
    else if (g === 8) { if (s.bodyOk && s.lod > 0) bodyLight(s); cloudWeights(s, C); }
    else {
      if (!WRM.I) { WRM.I = new Float32Array(NF); WRM.X = new Float32Array(PTW * 4); }
      WRM.I.set(INST.subarray(0, NF)); WRM.X.set(BTX.subarray(0, PTW * 4));
      packBird(0, s, NEARMOST * b.sz + 2, 0, s.haloE, -1, 1, s.floorPx);
      INST.set(WRM.I); BTX.set(WRM.X);
    }
    VW = vw; W = w0; H = h0; view = v0; MPU = m0; dirty = d0; BIRDS.length = nb; BK = bk;
    if (++WRM.g === WRM_G) { WRM.g = 0; WRM.i++; WRM.b = WRM.s = null; }
  }
