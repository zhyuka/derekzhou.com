  /* ---------------- a bird's drawing record (its own for life, made at its first draw) ---------------- */

  /* what a drawn bird keeps between frames: its pose and basis, its points in the world and on the window, its light,
     its eased tone and the cloud before it */
  function drawRec(b) {
    return { kind: 'gull', st: b.st, seenF: -1, pk: -1, d: { span: 0, model: 0 }, P22: FP.pose(), B3: new Float64Array(3), G22: new Float64Array(22), gKind: '', F46: new Float64Array(3 * NV), B: new Float64Array(9), bT0: -1, bFrom: null, bTT: 0,
      V46: new Float64Array(3 * NV), X46: new Float64Array(3 * NV), D46: new Float32Array(2 * NV), IZ: new Float32Array(NV), X16: new Float64Array(48), body: new Float64Array(3),
      NZ: new Float64Array(3 * NFAC), FE: new Float64Array(3 * NFAC), FA: new Float64Array(NFAC), VZ: new Float64Array(3 * NV), E: new Float64Array(3), eOk: false,
      cw: new Float64Array(3), lyW: 0, lyOn: false, lyK: 0, WSD: { flap: 0, ph: 0, k: 1, D: 0, a: 0, e: 0, beat: -1, pause: 0, tuck: 0, psi: 0, lock: 0, bank: 0, trim: 0 }, XF22: new Float64Array(22), LP22: new Float64Array(22), xT0: -1, xTq: -1, xKey: -1, XB3: new Float64Array(3), XV22: new Float64Array(22), LV22: new Float64Array(22), lT: -1, xT1: 0, LB3: new Float64Array(3), xFW: 0, lFW: 0, buE: -1, lod: 0, n: 1, spanPx: 0, floorPx: 1, filt: 1, halo: 0, haloE: 3, flapW: 0, hold: false, ldt: 0,
      V0: new Float64Array(3), bodyG: 0, bodyOk: false, BT: new Float32Array(56), BFE: new Float64Array(18), bodyPhi: 0, bodySgn: 1, wOut: 0, headY: 0, ptY: 71, roY: 0, BDF: null, foldL: 0, SV: new Float64Array(46), NEAR: new Float32Array(30), HB: new Float64Array(3), flat: 0 };
  }
