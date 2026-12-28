  function realmHooks(def) {
    var g = def.glsl || '', h = '';
    if (/\bskyHook\s*\(/.test(g)) h += '#define SKY_HOOK\n';
    if (/\bemitMod\s*\(/.test(g)) h += '#define EMIT_HOOK\n';
    return h;
  }
  function realmProgs(def) {
    if (def.P) return def.P;
    var hk = realmHooks(def);
    var pre = HEAD + hk + FRAME_U + LIB + (def.glsl || '') + '\n', preG = HEAD + hk + FRAME_U + LIB + GROUND_LIB + (def.glsl || '') + '\n', i;
    var surfs = def.surfaces, P = { list: [], k: 0, st: 1, surf: [] };
    function C(vs, fs, name) { var p = compile(vs, fs, def.id + '.' + name); P.list.push(p); return p; }
    var HPS = surfs[0] && surfs[0].split ? HP_SITES_FN(def.glsl || '') : null;
    if (surfs[0] && surfs[0].split && !HPS) fail('split height: D_Hd is not of the split shape (the programs as today)');
    var HSH = !!(HPS && surfs[0].height === 'Hd' && surfs[0].levels === 10 && GN === 96), HSP = HSH && EXT.hp;
    for (i = 0; i < surfs.length; i++) P.surf.push({ P: C(pre + (HSH && HP_LAND && i === 0 ? '\n#ifdef HPSPLIT\n' + VS_TERRAIN_SPLIT(surfs[i].gap) + '\n#else\n' + VS_TERRAIN(surfs[i].height, surfs[i].gap) + '\n#endif\n' : VS_TERRAIN(surfs[i].height, surfs[i].gap)), pre + FS_TERRAIN(surfs[i].height, surfs[i].shade), 'surface' + i), g0: surfs[i].g0 || 0.5, levels: surfs[i].levels || 10, split: HSP && HP_LAND && i === 0, yb: surfs[i].yb || null });
    P.hp = HSP ? HP_PROGS.map(function (n) { return C(VS_FULL, pre + (n === 'sites' || n === 'sitesX' ? HPS : '') + HP_GRIDW + HP_MAIN[n], 'hp.' + n); }) : null;
    var LMSC = !!(def.scatter && def.scatter.length) && (def.scatterShade || def.landmarkShade || 'shadeStone') === (def.landmarkShade || 'shadeStone');
    P.lm = C(LMSC ? preG + VS_LMSC : pre + VS_LANDMARK, pre + FS_LANDMARK(def.landmarkShade || 'shadeStone'), 'landmark');
    P.pr = C(VS_FULL, pre + (HSH ? '\n#ifdef HPSPLIT\n' + FS_PROBE_SPLIT + '\n#else\n' + FS_PROBE(surfs[0].height, def.camGround || null, def.probeHgt || null) + '\n#endif\n' : FS_PROBE(surfs[0].height, def.camGround || null, def.probeHgt || null)), 'probe');
    P.sc = LMSC ? P.lm : def.scatter && def.scatter.length ? C(preG + VS_SCATTER, pre + FS_LANDMARK(def.scatterShade || def.landmarkShade || 'shadeStone'), 'scatter') : null;
    P.rb = def.ribbons ? C(preG + airGustGlsl() + VS_RIBBON, preG + FS_RIBBON, 'ribbon') : null;
    P.sky = /SKY_HOOK/.test(hk) ? C(VS_FAR, pre + SKY_BODY, 'sky') : null;
    def.P = P;
    return P;
  }
  function linkStep(def) {
    var P = realmProgs(def);
    if (P.st === 2 || P.st === -1) return P.st === 2;
    for (var i = 0; i < P.list.length; i++) { var Q = P.list[i]; if (Q.late && Q.st !== 3) continue; if (Q.st !== 3) return false; if (!Q.ok) { P.st = -1; return false; } }
    P.st = 2;
    return true;
  }
  function setAside(V) {
    V.def.bad = true; freeVisit(V);
    DEAD = true; stop(); shown = false; canvas.classList.remove('on'); clearWords();
  }

  var PW_V = '';
  var PW = { w: null, st: 0, seed: 0, t0: 0, msg: null, ms: -1, rest: 0, restMs: -1, restN: 0 }, PW_WAIT = 8000;
  function planWorker() {
    if (PW.st || typeof Worker !== 'function') return;
    try {
      PW.seed = J.seed >>> 0; PW.t0 = clockNow(); PW.st = 1;
      PW.w = new Worker('/plan.js');
      PW.w.addEventListener('message', function (e) {
        var m = e.data;
        if (!m || m.v !== PW_V || m.seed !== PW.seed) { planWorkerOff(); return; }
        if (m.part === 2) { if (PW.rest === 1) planRestAdopt(m); PW.w = null; return; }
        if (PW.st !== 1) return;
        PW.msg = m; PW.st = 2; PW.ms = clockNow() - PW.t0; PW.rest = 1;
      });
      PW.w.addEventListener('error', function () { planWorkerOff(); });
      PW.w.postMessage({ v: PW_V, seed: PW.seed, yaw: firstYaw(), half: Math.atan(Math.tan(FOV_LONG * DEG / 2)) + KW_MARGIN });
    } catch (e) { planWorkerOff(); }
  }
  function planWorkerOff() { if (PW.w) { try { PW.w.terminate(); } catch (e) { } } PW.w = null; PW.msg = null; PW.st = 3; PW.rest = 0; }
  function planWaitOff() { if (PW.st === 1) { PW.st = 3; PW.rest = PW.w ? 1 : 0; } }
  function planAdopt() {
    var m = PW.st === 2 ? PW.msg : null; PW.msg = null; if (PW.st === 2) PW.st = 3;
    if (!m) return false;
    if (m.seed !== (J.seed >>> 0) || CS.x !== 0 || CS.z !== 0 || KW.ok || KW.part || KF.ok) { planWorkerOff(); return false; }
    mapsInit(J.seed, m.inj);
    KW.data = m.kw.data; KW.ix = m.kw.ix; KW.dx = m.kw.dx; KW.baked = m.kw.baked; KW.derived = m.kw.derived; KW.dirty = m.kw.dirty;
    KG.v = m.kg.v; KG.ix = m.kg.ix;
    KF.data = m.kf.data; KF.ix = m.kf.ix; KF.dx = m.kf.dx; KF.baked = m.kf.baked; KF.derived = m.kf.derived; KF.dirty = m.kf.dirty;
    kwAdoptFirst(m.first, m.kwr); if (!KW.part) PW.rest = 0;
    BOOT.planW = +PW.ms.toFixed(1);
    return true;
  }
  function planRestAdopt(m) { PW.rest = 2; PW.restMs = clockNow() - PW.t0; PW.restN = kwAdoptRest(m); }
  KWDUE = function () { return PW.rest === 1 && !!PW.w && clockNow() - PW.t0 < 2 * PW_WAIT; };
