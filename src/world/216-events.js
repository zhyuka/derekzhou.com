  var EV_TIERS = [{ name: 'common', D: 8000, kinds: ['fogpool'] }, { name: 'uncommon', D: 19000, kinds: ['murmuration'] }, { name: 'rare', D: 43000, kinds: [] }];
  var EV_POOL = { r: [500, 900], catch: 2, top: 145 };
  var EV_JIT = 0.24, EV_REACH = 4000, EV_CLEAR = 6000, EV_SALT = 0xE7, EV_S3 = Math.sqrt(3);
  function evSeed() { return AFTER ? subseed(SEEDR, EV_SALT) >>> 0 : null; }
  function evAxial(x, z, D) {
    var sz = D / EV_S3, cx = (x * EV_S3 / 3 - z / 3) / sz, cz = (z * 2 / 3) / sz, cy = -cx - cz, rx = Math.round(cx), rz = Math.round(cz), ry = Math.round(cy);
    var dx = Math.abs(rx - cx), dy = Math.abs(ry - cy), dz = Math.abs(rz - cz);
    if (dx > dy && dx > dz) rx = -ry - rz; else if (dy <= dz) rz = -rx - ry;
    return [rx, rz];
  }
  function evCentre(q, r, D) { var s = D / EV_S3; return [s * EV_S3 * (q + r / 2), s * 1.5 * r]; }
  function evSite(seed, ti, q, r) {
    var T = EV_TIERS[ti]; if (!T.kinds.length) return null;
    var h = ihash2((q + 0x8000) ^ (ti << 20), (r + 0x8000) ^ ihash(seed)), a = hfl(h) * 2 * PI, k = Math.sqrt(hfl(ihash(h + 1))) * EV_JIT * T.D, c = evCentre(q, r, T.D);
    var x = c[0] + Math.cos(a) * k, z = c[1] + Math.sin(a) * k;
    if (x * x + z * z < EV_CLEAR * EV_CLEAR) return null;
    var s = { tier: ti, kind: T.kinds[Math.floor(hfl(ihash(h + 2)) * T.kinds.length)], x: x, z: z, id: ti + ':' + q + ':' + r };
    if (s.kind === 'fogpool') s.r = EV_POOL.r[0] + (EV_POOL.r[1] - EV_POOL.r[0]) * hfl(ihash(h + 3));
    return s;
  }
  function evTier(seed, ti, x, z, R, out) {
    var D = EV_TIERS[ti].D, c = evAxial(x, z, D), n = Math.ceil(R / D) + 1, i, j, s, dx, dz;
    for (i = -n; i <= n; i++) for (j = -n; j <= n; j++) {
      s = evSite(seed, ti, c[0] + i, c[1] + j); if (!s) continue;
      dx = s.x - x; dz = s.z - z; s.d = Math.sqrt(dx * dx + dz * dz); if (s.d <= R) out.push(s);
    }
    return out;
  }
  function evYields(seed, s) {
    for (var ti = s.tier + 1; ti < EV_TIERS.length; ti++) if (evTier(seed, ti, s.x, s.z, 2 * EV_REACH, []).length) return true;
    return false;
  }
  function eventsNear(x, z, r) {
    var seed = evSeed(), out = [], ti, all; if (seed === null) return out;
    for (ti = 0; ti < EV_TIERS.length; ti++) { all = evTier(seed, ti, x, z, r, []); for (var i = 0; i < all.length; i++) if (ti === 0 || !evYields(seed, all[i])) out.push(all[i]); }
    out.sort(function (a, b) { return a.d - b.d || a.tier - b.tier; });
    return out;
  }
  function evPoolDepth(s, mist) {
    return s && s.kind === 'fogpool' && mist > 0 ? Math.min(EV_POOL.top, mist * EV_POOL.catch * EV_POOL.catch) : 0;
  }
  var EVAPI = { near: eventsNear, poolDepth: evPoolDepth, POOL: { r: EV_POOL.r.slice(), catch: EV_POOL.catch, top: EV_POOL.top }, REACH: EV_REACH, TIERS: EV_TIERS.map(function (T) { return { name: T.name, D: T.D, kinds: T.kinds.slice() }; }) };
