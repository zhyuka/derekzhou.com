  var MIST_OPAQUE = 1.5;
  var MISTU = new Float32Array(4);
  function mistStep(L) { L.mist = SKY.seq.length > 1 ? airWx(SIM.t).mist : 0; }
  function mistU(u, L) { MISTU[0] = L.mist || 0; MISTU[1] = MIST_OPAQUE; gl.uniform4fv(u.uMist, MISTU); }
