  var FULL_DPR = 2, FULL_PX = 2.5e6, DIRECT = false;
  var QDPR = { desktop: [2, 6e6], full: [2, 1.4e6], low: [1.5, 1.6e6], lowA: [1.25, 1.3e6] }, QK = 1, QRUNGS = [1, 0.85, 0.72, 0.6, 0.5], QTOP = [1, 0.85, 0.72, 0.6];
  function baseDpr(cw, ch) { var a = Math.max(cw * ch, 1); return Math.min(window.devicePixelRatio || 1, SW.dpr1 ? 1 : 1.25, Math.sqrt(1.3e6 / a)); }
  function worldDpr(cw, ch) { var a = Math.max(cw * ch, 1), T = QDPR[memTier()] || QDPR.lowA; return SW.dpr1 ? baseDpr(cw, ch) : Math.min(window.devicePixelRatio || 1, T[0], Math.sqrt(T[1] / a)); }
  function qLadder(k) {
    var R = [], i;
    for (i = 0; i < QTOP.length; i++) if (QTOP[i] > k * 1.08) R.push(QTOP[i]);
    for (i = 0; i < QRUNGS.length; i++) R.push(+(k * QRUNGS[i]).toFixed(4));
    return R;
  }
  function gsScales(k) {
    GS.sc = (k < 0.98 ? [0.35 * k, 0.5 * k, 0.7 * k, k, 1] : [0.35, 0.5, 0.7, 1]).map(function (v) { return +v.toFixed(4); });
    GS.i = GS.sc.length - 1; GS.tr = GS.sc.map(function () { return []; }); GS.med = GS.sc.map(function () { return null; });
  }
  var MEMGIVE = 0.15, MEMP = null, TWIN0 = false, MEMALL = { full: 1, desktop: 1 };
  var MEMN = { lost: 0, restored: 0, msFail: 0 };
  var MEMTIERS = { full: [115, 76], low: [80, 35], lowA: [64, 35], desktop: [160, 104] };
  function memTier() {
    if (SW.memtier && MEMTIERS[SW.memtier]) return SW.memtier;
    var nav = navigator, dpr = window.devicePixelRatio || 1, sw = Math.min(screen.width || 0, screen.height || 0), coarse = false;
    try { coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); } catch (e) { coarse = false; }
    var apple = /Apple/i.test(EXT.renderer || '') || /iPhone|iPad|Macintosh/.test(nav.userAgent || '');
    if (!coarse && !(nav.maxTouchPoints > 1)) return 'desktop';
    if (apple) return sw >= 390 && sw < 600 && dpr >= 2.9 ? 'full' : 'low';
    return (nav.deviceMemory || 0) >= 8 ? 'full' : 'lowA';
  }
  function memWorld(cw, ch) {
    var dpr0 = window.devicePixelRatio || 1, area = Math.max(cw * ch, 1), d = worldDpr(cw, ch);
    var W = Math.max(1, Math.round(cw * d)), H = Math.max(1, Math.round(ch * d)), fd = Math.max(d, Math.min(dpr0, SW.dpr1 ? 1 : FULL_DPR, Math.sqrt(FULL_PX / area)));
    return [W, H, Math.max(W, Math.round(cw * fd)), Math.max(H, Math.round(ch * fd))];
  }
  function memTargets(W, H) {
    var cb = FLOAT_RT ? 8 : 4, w2 = Math.ceil(W / 2), h2 = Math.ceil(H / 2), b = W * H * (cb + 4) + w2 * h2 * ((FLOAT_RT ? 2 : 4) + cb + 4 + 2 * cb), bw = w2, bh = h2;
    for (var i = 0; i < 5; i++) { b += Math.max(1, bw) * Math.max(1, bh) * cb * (i < 4 ? 2 : 1); bw = Math.ceil(bw / 2); bh = Math.ceil(bh / 2); }
    return b + Math.ceil(W / 4) * Math.ceil(H / 4) * (cb * 2 + 4) + W * H * 4;
  }
  function memPlanAA() {
    var MB = 1048576, tier = memTier(), T = MEMTIERS[tier], sw = Math.max(screen.width || 0, 1), sh = Math.max(screen.height || 0, 1);
    var r = canvas.getBoundingClientRect(), cw = Math.max(r.width || 0, sw > sh === (r.width > r.height) ? sw : sh), ch = Math.max(r.height || 0, sw > sh === (r.width > r.height) ? sh : sw);
    var wd = memWorld(cw, ch), W = wd[0], H = wd[1], base = memTargets(W, H) + wd[2] * wd[3] * 12, n = 0, rows = {};
    var cands = AASUP.slice().sort(function (a, b) { return b - a; });
    for (var i = 0; i < cands.length; i++) {
      var k = cands[i], extra = W * H * k * ((FLOAT_RT ? 8 : 4) + 4) + W * H * (FLOAT_RT ? 8 : 4), pools = T[0] - (base + extra) / MB;
      rows[k] = { totalMB: +((base + extra) / MB + T[1]).toFixed(1), poolsMB: +pools.toFixed(1) };
      if (!n && (MEMALL[tier] || pools >= T[1] * (1 - MEMGIVE))) n = k;
    }
    var tw0 = W * H * (FLOAT_RT ? 8 : 4), poolsT = T[0] - (base + tw0) / MB;
    var aaUse = n;
    TWIN0 = !aaUse && poolsT >= T[1] * (1 - MEMGIVE);
    MEMP = { tier: tier, capMB: T[0], otherMB: T[1], give: MEMGIVE, screen: [sw, sh], planned: [W, H, wd[2], wd[3]], targetsMB: +(memTargets(W, H) / MB).toFixed(1), canvasMB: +(wd[2] * wd[3] * 12 / MB).toFixed(1),
      noneMB: +(base / MB + T[1]).toFixed(1), twin0MB: +((base + tw0) / MB + T[1]).toFixed(1), twin0: TWIN0, offered: AASUP.slice(), options: rows, planned_aa: n, rule: MEMALL[tier] ? 'largest offered' : 'MEMGIVE', aa: aaUse,
      aaMB: aaUse ? rows[aaUse].totalMB : (TWIN0 ? +((base + tw0) / MB + T[1]).toFixed(1) : +(base / MB + T[1]).toFixed(1)) };
    return MEMP.aa;
  }
