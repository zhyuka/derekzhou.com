  var VIRGA_SHARE = { afterglow: 0.3, bluehour: 0.2 }, VIRGA_W = [1, 4], VIRGA_SLOW = 0.4, VIRGA_END = [0.4, 0.7], VIRGA_N = 16;
  function virgaOn(seed, sky) {
    var s = VIRGA_SHARE[sky]; return !!s && hfl(hk(seed >>> 0, 0x76a1)) < s;
  }
  function virgaSky(V) {
    if (SKY.seed !== J.seed || SKY.hour !== HOUR || SKY.V !== V) skyInit(V);
    skyAt(SIM.t + SKY.dt); return SKY.A ? SKY.A.id : null;
  }
  function virgaPath(V, seed, base) {
    var h = seed >>> 0, w0 = VIRGA_W[0] + (VIRGA_W[1] - VIRGA_W[0]) * hfl(hk(h, 0x76a2));
    var end = base * (VIRGA_END[0] + (VIRGA_END[1] - VIRGA_END[0]) * hfl(hk(h, 0x76a3)));
    var B = airBase(0, 0, AIR_H.clouds, V), bx = B.x, bz = B.z, P = [0, 0, 0], W = [w0], x = 0, z = 0, i, s, y, w, a, dz = (base - end) / VIRGA_N;
    for (i = 0; i < VIRGA_N; i++) {
      s = (i + 0.5) / VIRGA_N; y = base - (i + 0.5) * dz; w = w0 * (1 - (1 - VIRGA_SLOW) * s);
      a = airBase(0, 0, y, V); x += (a.x - bx) / w * dz; z += (a.z - bz) / w * dz;
      P.push(x, -(i + 1) * dz, z); W.push(w0 * (1 - (1 - VIRGA_SLOW) * (i + 1) / VIRGA_N));
    }
    return { p: P, w: W, end: end, w0: w0 };
  }
  var VIRGA_HW = [20, 60], VIRGA_A = 0.62, VIRGA_LONG = 3;
  function virgaBody(V, seed, baseAG, dx, dy, dz, h) {
    if (!(baseAG > 50)) return null;
    var P = virgaPath(V, seed, baseAG), hw = Math.max(VIRGA_HW[0], Math.min(VIRGA_HW[1], Math.min(h[0], h[2]) / 8));
    if (baseAG - P.end < VIRGA_LONG * 2 * hw) return null;
    return { dx: dx, dy: dy, dz: dz, p: new Float32Array(P.p), hw: hw, a: VIRGA_A };
  }
  function virgaAspect(B, g, cam, tanX, resX) {
    var n = g.p.length, vx = g.p[n - 3], vy = g.p[n - 2], vz = g.p[n - 1];
    var mx = B.c[0] + g.dx + vx / 2 - cam[0], my = B.c[1] + g.dy + vy / 2 - cam[1], mz = B.c[2] + g.dz + vz / 2 - cam[2], d = Math.sqrt(mx * mx + my * my + mz * mz) || 1;
    var vd = (vx * mx + vy * my + vz * mz) / d, lx = vx - vd * mx / d, ly = vy - vd * my / d, lz = vz - vd * mz / d;
    return Math.sqrt(lx * lx + ly * ly + lz * lz) / (2 * Math.max(g.hw, 3 * 2 * d * tanX / Math.max(resX, 1)));
  }
  function drawVirga(B, P, V) {
    var g = B.vg, k = smooth(VIRGA_LONG, VIRGA_LONG + 1, virgaAspect(B, g, CAM.pos, FR.tanX, RES[0]));
    if (k <= 0) return;
    gl.useProgram(P.p); setFrameUniforms(P, V);
    gl.uniform3f(P.u.uGA, B.c[0] + g.dx, B.c[1] + g.dy, B.c[2] + g.dz); gl.uniform3fv(P.u.uGP, g.p); gl.uniform2f(P.u.uGW, g.hw, g.a * B.fade * k);
    gl.disable(gl.CULL_FACE); gl.bindVertexArray(STRIP.vaoR); dc(gl.TRIANGLE_STRIP, STRIP.n);
  }

