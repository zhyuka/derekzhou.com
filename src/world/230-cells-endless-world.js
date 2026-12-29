  var VERT_BUDGET = 2500, LAYOUT_BUDGET = 2, RESOLVE_BUDGET = 2, CELLS_MAX = 220, VOL_BYTES_MAX = 24e6;
  var LOD_FAR = 1800, LOD_NEAR = 1500;
  function lodDist(C, x, z) { var it = C.sc === 5 && C.items[0]; return it ? Math.max(Math.hypot(it.x - x, it.z - z) - 800, 0) : nearDist(C, x, z); }
  function nearDist(C, x, z) { var dx = Math.max(Math.abs(x - C.cx) - C.size / 2, 0), dz = Math.max(Math.abs(z - C.cz) - C.size / 2, 0); return Math.sqrt(dx * dx + dz * dz); }
  function cellKey(sc, ix, iz) { return (sc * 65536 + (ix + 32768)) * 65536 + (iz + 32768); }
  function Cell(V, sc, ix, iz) {
    var L = V.def.layout.scales[sc];
    this.V = V; this.sc = sc; this.ix = ix; this.iz = iz; this.size = L.size; this.x0 = ix * L.size; this.z0 = iz * L.size;
    this.cx = this.x0 + L.size / 2; this.cz = this.z0 + L.size / 2; this.key = cellKey(sc, ix, iz);
    this.st = 0; this.items = []; this.clouds = []; this.flocks = []; this.pois = []; this.obst = []; this.vols = []; this.mesh = null; this.occ = null;
    this.bound = new Float32Array([this.cx, 0, this.cz, L.size]); this.soft = null; this.softB = null; this.born = -1; this.prio = 0; this.job = null; this.bi = 0; this.B = null; this.gone = false;
    this.lod = 0; this.RB = null; this.rbi = 0; this.gen = null; this.rgen = null;
    this.air = !!L.air; this.dL = null;
  }
  function cellApi(C) {
    var V = C.V, ox = C.air ? C.dL[0] : 0, oz = C.air ? C.dL[1] : 0;
    return {
      V: V, scale: C.sc, ix: C.ix, iz: C.iz, x0: C.x0 + ox, z0: C.z0 + oz, size: C.size, salt: V.salt, air: C.air, hash: cellHash(C.ix, C.iz, ((C.air ? subseed(V.seed, 47) : V.salt) ^ (C.sc * 0x9e3779b9)) >>> 0),
      field: V.field, sun: keyAt(V), dL: C.air ? C.dL : null,
      inside: function (x, z) { return x >= C.x0 + ox && x < C.x0 + ox + C.size && z >= C.z0 + oz && z < C.z0 + oz + C.size; },
      add: function (it) { C.items.push(it); return it; },
      cloud: function (cl) { C.clouds.push(cl); return cl; },
      flock: function (f) { C.flocks.push(f); if ((FKIND[f.kind] || 1) !== 1 || WORLD_FLYERS) LATEK.creature = 1; return f; },
      poi: function (p) { C.pois.push(p); return p; },
    };
  }
  function anchorsOf(C) {
    var list = [], n = 0, i;
    function want(o, k) {
      if (o.landQ) { o.ai = n; o.an = 9; o.lq = true; list.push(o); n += 9; return; }
      if (o.air || o.y !== undefined || o.ref) return; o.ai = n; o.an = k; list.push(o); n += k;
    }
    for (i = 0; i < C.items.length; i++) want(C.items[i], 9);
    for (i = 0; i < C.clouds.length; i++) want(C.clouds[i], 9);
    for (i = 0; i < C.flocks.length; i++) want(C.flocks[i], 9);
    for (i = 0; i < C.pois.length; i++) want(C.pois[i], 9);
    var pts = new Float32Array(n * 2), q = 0;
    for (i = 0; i < list.length; i++) {
      var o = list[i];
      var r = o.lq ? o.landQ : (o.foot || 0); pts[q++] = o.x; pts[q++] = o.z;
      if (o.an === 9) for (var j = 0; j < 8; j++) { var a = j / 8 * 2 * PI; pts[q++] = o.x + Math.cos(a) * r; pts[q++] = o.z + Math.sin(a) * r; }
    }
    C.alist = list;
    return pts;
  }
  function cellLayout(C, sync) {
    var V = C.V;
    if (C.air) { C.dL = airD(V, SIM.t); C.bound[0] += C.dL[0]; C.bound[2] += C.dL[1]; }
    var api = cellApi(C);
    V.def.cell(api, RNG(api.hash), KITAPI);
    var pts = anchorsOf(C);
    C.job = pts.length ? probeJob(V, pts, pts.length / 2, 0, sync) : { done: true, h: new Float32Array(0) };
    C.st = 1;
  }
