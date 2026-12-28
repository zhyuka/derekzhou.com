  var NOISE = { t: null, z: 0, K: 0, done: false, fixed: 0, data: null, d64: null, vol: null, ax: null };
  var NOISE_N = 32;
  function noiseData() {
    var r = RNG(0x5eed1234), a = new Float32Array(256 * 73);
    for (var i = 0; i < 18688; i++) a[i] = r.f();
    return a;
  }
  function noiseAxis(n) {
    var N = NOISE_N, p = new Float64Array(N), ix = new Int32Array(N), sm = new Float64Array(N), c = new Float64Array(N * 3), w = new Int32Array(N * 3), x, d;
    for (x = 0; x < N; x++) { p[x] = ((x + 0.5) / N) * n; ix[x] = Math.floor(p[x]); var f = p[x] - ix[x]; sm[x] = f * f * (3 - 2 * f); }
    for (x = 0; x < N; x++) for (d = 0; d < 3; d++) { c[x * 3 + d] = ix[x] + d - 1; w[x * 3 + d] = (((ix[x] + d - 1) % n) + n) % n; }
    return { p: p, ix: ix, sm: sm, c: c, w: w };
  }
  function noiseCells(D, n, base, A, x, y, z) {
    var px = A.p[x], py = A.p[y], pz = A.p[z], C = A.c, W = A.w, best = 9, n2 = n * n, dz, dy, dx;
    for (dz = 0; dz < 3; dz++) {
      var cz = C[z * 3 + dz], wz = W[z * 3 + dz] * n2;
      for (dy = 0; dy < 3; dy++) {
        var cy = C[y * 3 + dy], wzy = wz + W[y * 3 + dy] * n;
        for (dx = 0; dx < 3; dx++) {
          var cx = C[x * 3 + dx], k = base + (wzy + W[x * 3 + dx]) * 3;
          var fx = cx + D[k] - px, fy = cy + D[k + 1] - py, fz = cz + D[k + 2] - pz, d = fx * fx + fy * fy + fz * fz;
          if (d < best) best = d;
        }
      }
    }
    return Math.sqrt(best);
  }
  function noiseValue(D, n, base, A, x, y, z) {
    var ix = A.ix[x], iy = A.ix[y], iz = A.ix[z], fx = A.sm[x], fy = A.sm[y], fz = A.sm[z], n2 = n * n, a, b;
    var x0 = ((ix % n) + n) % n, x1 = (((ix + 1) % n) + n) % n, y0 = (((iy % n) + n) % n) * n, y1 = ((((iy + 1) % n) + n) % n) * n;
    var z0 = base + (((iz % n) + n) % n) * n2, z1 = base + ((((iz + 1) % n) + n) % n) * n2;
    a = D[z0 + y0 + x0]; b = D[z0 + y0 + x1]; var x00 = a + (b - a) * fx;
    a = D[z0 + y1 + x0]; b = D[z0 + y1 + x1]; var x10 = a + (b - a) * fx;
    a = D[z1 + y0 + x0]; b = D[z1 + y0 + x1]; var x01 = a + (b - a) * fx;
    a = D[z1 + y1 + x0]; b = D[z1 + y1 + x1]; var x11 = a + (b - a) * fx;
    var l0 = x00 + (x10 - x00) * fy, l1 = x01 + (x11 - x01) * fy;
    return l0 + (l1 - l0) * fz;
  }
  function noiseLayer(z) {
    var N = NOISE_N, D = NOISE.d64, A = NOISE.ax || (NOISE.ax = [noiseAxis(4), noiseAxis(8), noiseAxis(16)]), A4 = A[0], A8 = A[1], A16 = A[2], out = NOISE.vol, o = z * N * N * 4, x, y;
    for (y = 0; y < N; y++) for (x = 0; x < N; x++, o += 4) {
      var vn = noiseValue(D, 4, 14016, A4, x, y, z) * 0.55 + noiseValue(D, 8, 14080, A8, x, y, z) * 0.3 + noiseValue(D, 16, 14592, A16, x, y, z) * 0.15;
      var w4 = 1 - noiseCells(D, 4, 0, A4, x, y, z), w8 = 1 - noiseCells(D, 8, 192, A8, x, y, z), w16 = 1 - noiseCells(D, 16, 1728, A16, x, y, z);
      var pw = clamp(vn * 0.55 + (w4 * 0.625 + w8 * 0.25 + w16 * 0.125) * 0.6, 0, 1);
      out[o] = Math.round(pw * 255); out[o + 1] = Math.round(clamp(w8 * 0.7 + w16 * 0.3, 0, 1) * 255); out[o + 2] = Math.round(clamp(w16, 0, 1) * 255); out[o + 3] = Math.round(clamp(vn, 0, 1) * 255);
    }
  }
  function noiseInit() {
    var N = NOISE_N;
    NOISE.done = false;
    NOISE.t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, NOISE.t);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, N, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.REPEAT); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.REPEAT);
    gl.bindTexture(gl.TEXTURE_3D, null);
    if (!NOISE.vol) { NOISE.data = noiseData(); NOISE.d64 = new Float64Array(NOISE.data); NOISE.vol = new Uint8Array(N * N * N * 4); NOISE.z = 0; }
    NOISE3 = NOISE.t;
  }
  function noiseStep(sync, deadline) {
    if (NOISE.done) return true;
    if (!NOISE.vol || !NOISE.t) return false;
    var N = NOISE_N;
    while (NOISE.z < N) { noiseLayer(NOISE.z); NOISE.z++; if (!sync && !(deadline && clockNow() < deadline)) break; }
    if (NOISE.z < N) return false;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, NOISE.t);
    gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, N, N, N, gl.RGBA, gl.UNSIGNED_BYTE, NOISE.vol);
    gl.generateMipmap(gl.TEXTURE_3D);
    gl.bindTexture(gl.TEXTURE_3D, null);
    NOISE.done = true;
    return true;
  }

