  var FCAM = { pos: [0, 0, 0], f: [0, 0, 1], r: [-1, 0, 0], u: [0, 1, 0], pitch: 0, roll: 0, inCloud: 0, cover: 0 };
  function forcedCam() {
    var f = (W / 2) / Math.max(VW.tanX || 1, 1e-3), p = clamp(Math.atan((0.3 * H) / f), 0, 0.6), cp = Math.cos(p), sp = Math.sin(p);
    FCAM.f[1] = sp; FCAM.f[2] = cp; FCAM.u[1] = cp; FCAM.u[2] = -sp; FCAM.pitch = p;
    return FCAM;
  }
  function camStep() { return FORCED ? FCAM : SEEDS.on ? SEEDC : HOST.cameraStep(); }
  function camDrawn() { return FORCED ? FCAM : HOST.camera(); }
  function projReal(x, y, z, C, o) {
    var dx = x - C.pos[0], dy = y - C.pos[1], dz = z - C.pos[2];
    var zc = dx * C.f[0] + dy * C.f[1] + dz * C.f[2];
    o.z = zc;
    if (!(zc > 0.5)) { o.x = o.y = NaN; o.n = 0; return o; }
    var xc = dx * C.r[0] + dy * C.r[1] + dz * C.r[2], yc = dx * C.u[0] + dy * C.u[1] + dz * C.u[2];
    o.x = W / 2 * (1 + xc / zc / VW.tanX); o.y = H / 2 * (1 - yc / zc / VW.tanY);
    o.n = (W / 2) / VW.tanX * MPU / zc;
    return o;
  }

