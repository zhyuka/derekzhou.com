  /* ---------------- the flood's handle (work-flood: the flood is its own script, flood.js) ---------------- */

  /* flood.js makes its module through this one handle (the hub, 2026-12-02: the birds start sooner, the flood parses
     later): what it uses of the ink birds, and nothing else. FM, its module, null until flood.js has run (a Work click
     is then a plain cut) */
  var FM = null;
  var FLH = { HOST: HOST, gl: gl, LB: LB, SORTS: SORTS, B_SPAN: B_SPAN, MODEL_K: MODEL_K, SIZE_VAR: SIZE_VAR, GRADE: GRADE_GLSL, LZ: LZ, GLOW_ENC: GLOW_ENC, VW: VW,
    W: function () { return W; }, forced: function () { return FORCED; }, sky: skyCls, call: function (lk, key, C, psiB) { floodCall(lk, key, C, psiB); }, extra: extra };
  function floodWith(mk) { if (!FM) FM = mk(FLH); }
