  var WORLD_GLSL_HEAD = `
uniform int uZ;
#ifdef PLAIN_LOOPS
#define UZ 0
#else
#define UZ uZ
#endif
vec3 dNg(vec3 n, mat2 M) { return vec3(n.x, transpose(M) * n.yz); }
uniform highp sampler2D uKW; uniform vec4 uKWc, uKFc;
vec3 gKD = vec3(1.0, 0.0, 0.0);
vec3 gSK = vec3(0.0);
vec2 gMB = vec2(-1e4, 0.0);
vec2 gMS = vec2(1.0, 0.0);
vec4 gS1 = vec4(0.0), gS1D = vec4(0.0); float gS1F = 0.5, gS1W = 1.0;
#define HAS_GTX
float gTX = 1e4; vec3 gLV = vec3(0.0), gWC = vec3(0.0);
vec4 kwT(ivec2 i) { uint m = uint(uKWc.w) - 1u; return texelFetch(uKW, ivec2(uvec2(i) & uvec2(m)), 0); }
vec4 kfT(ivec2 i) { uint m = uint(uKFc.w) - 1u, W = uint(uKWc.w); uvec2 u = uvec2(i) & uvec2(m); uint L = u.y * uint(uKFc.w) + u.x; return texelFetch(uKW, ivec2(int(L % W), int(W + L / W)), 0); }
void bsW(float f, out vec4 w, out vec4 d) {
  float f2 = f * f, f3 = f2 * f;
  w = vec4(1.0 - 3.0 * f + 3.0 * f2 - f3, 4.0 - 6.0 * f2 + 3.0 * f3, 1.0 + 3.0 * f + 3.0 * f2 - 3.0 * f3, f3) / 6.0;
  d = vec4(-3.0 + 6.0 * f - 3.0 * f2, -12.0 * f + 9.0 * f2, 3.0 + 6.0 * f - 9.0 * f2, 3.0 * f2) / 6.0;
}
void bsGrid(bool isF, vec2 p, out vec4 v, out vec4 gx, out vec4 gz) {
  vec4 c = isF ? uKFc : uKWc; float hw = (isF ? ${FSH}.0 : ${KSH}.0) * c.z;
  vec2 q = clamp(p, c.xy - hw, c.xy + hw), t = q / c.z - 0.5, f = fract(t); ivec2 i0 = ivec2(floor(t)) - 1;
  vec4 wx, dx, wz, dz; bsW(f.x, wx, dx); bsW(f.y, wz, dz);
  v = vec4(0.0); gx = vec4(0.0); gz = vec4(0.0);
  for (int b = 0; b < 4; b++) {
    for (int a = 0; a < 4; a++) {
      vec4 s = isF ? kfT(i0 + ivec2(a, b)) : kwT(i0 + ivec2(a, b));
      v += wx.x * wz.x * s; gx += dx.x * wz.x * s; gz += wx.x * dz.x * s;
      wx = wx.yzwx; dx = dx.yzwx;
    }
    wz = wz.yzwx; dz = dz.yzwx;
  }
  gx /= c.z; gz /= c.z;
}
float sstepD(float a, float b, float x) { float t = (x - a) / (b - a); return (t <= 0.0 || t >= 1.0) ? 0.0 : 6.0 * t * (1.0 - t) / (b - a); }
const vec4 KW_FAR = vec4(${KW_FAR[0]}, ${KW_FAR[1]}, ${KW_FAR[2]}.0, ${KW_FAR[3]}.0);
void kitW4(vec2 p, out vec3 wD, out vec3 wC, out vec3 lv, out vec3 sk) {
  vec2 e = p - uCam.xz; float dc = length(e); vec2 u = dc > 1e-3 ? e / dc : vec2(0.0);
  float kn = 1.0 - smoothstep(${KN0}.0, ${KN1}.0, dc), kf = 1.0 - smoothstep(${KF0}.0, ${KF1}.0, dc), dkn = -sstepD(${KN0}.0, ${KN1}.0, dc), dkf = -sstepD(${KF0}.0, ${KF1}.0, dc);
  vec4 v, gx, gz;
  vec4 vF = KW_FAR, xF = vec4(0.0), zF = vec4(0.0), vN, xN, zN;
  if (kn < 1.0 && kf > 0.0) bsGrid(true, p, vF, xF, zF);
  vN = vF; xN = xF; zN = zF;
  if (kn > 0.0) bsGrid(false, p, vN, xN, zN);
  if (kn >= 1.0) { v = vN; gx = xN; gz = zN; }
  else {
    vec4 vM = mix(vF, vN, kn), xM = mix(xF, xN, kn) + (vN - vF) * dkn * u.x, zM = mix(zF, zN, kn) + (vN - vF) * dkn * u.y;
    v = mix(KW_FAR, vM, kf); gx = xM * kf + (vM - KW_FAR) * dkf * u.x; gz = zM * kf + (vM - KW_FAR) * dkf * u.y;
  }
  wD = vec3(v.x, gx.x, gz.x); wC = vec3(v.y, gx.y, gz.y); lv = vec3(v.z, gx.z, gz.z); sk = vec3(v.w, gx.w, gz.w);
}
void kitW(vec2 p, out vec3 wD, out vec3 wC) { vec3 a, b; kitW4(p, wD, wC, a, b); }
`;
  var WORLD_GLSL = `@glsl world-glsl`;
  function densD(x, z) { return 1 - smooth(0.6, 0.95, kitAt(x, z).wC); }
  function densA(x, z) { return smooth(0.6, 0.9, kitAt(x, z).wC); }
  var GATE = { kept: 0, dropped: 0 };
  var HEAP_MAX = 55, FLY_TOP = 55, BAND_M = 90, FORM_ALLOW = 130, BAND = { lifted: 0, liftM: 0, isles: 0 };
  var BQ = [[0, 0], [700, 0], [-700, 0], [0, 700], [0, -700]];
  function bandTopAt(x, z, land) {
    var wc = kitAt(x, z).wC, fd = 0;
    for (var i = 0; i < BQ.length; i++) fd = Math.max(fd, densD(x + BQ[i][0], z + BQ[i][1]));
    return Math.max(SEA_LO + RISE * wc + HEAP_MAX * (0.4 + 0.6 * wc), (land === undefined || land !== land ? -1e9 : land) + FORM_ALLOW * fd) + FLY_TOP + BAND_M;
  }
  function aboveKeep(o, ox, oz) {
    ox = ox || 0; oz = oz || 0; var wc = kitAt(o.x - ox, o.z - oz).wC, d = smooth(-10, 25, SEA_LO + RISE * wc + 18 * (0.4 + 0.6 * wc) - o.landMax) * densA(o.x - ox, o.z - oz), k = pickOf(o, 0x5bd1e995, ox, oz) < d;
    if (k) GATE.kept++; else GATE.dropped++;
    return k;
  }
  var KWP = [0, 0];
  var WORLD_FLYERS = false;
  function pickOf(o, salt, ox, oz) { return hfl(ihash(((Math.round((o.x - (ox || 0)) * 8) * 0x9e3779b1) ^ (Math.round((o.z - (oz || 0)) * 8) * 0x85ebca6b) ^ salt) >>> 0)); }
  function kitApi(C, kit, dens, lift) {
    var A = {}, k;
    for (k in C) A[k] = C[k];
    var ox = C.dL ? C.dL[0] : 0, oz = C.dL ? C.dL[1] : 0;
    function keep(o) { return pickOf(o, kit === 'above' ? 0x5bd1e995 : 0x27d4eb2d, ox, oz) < dens(o.x - ox, o.z - oz); }
    function seat(o) { if (lift && o.y !== undefined) o.y += seaBaseAt(o.x, o.z); }
    A.add = function (it) { it.kit = kit; if (!keep(it)) { it._drop = true; return it; } seat(it); if (lift) it.landQ = it.r || 50; return C.add(it); };
    A.cloud = function (cl) { cl.kit = kit; if (!keep(cl)) { cl._drop = true; return cl; } seat(cl); if (lift) cl.landQ = (cl.w || cl.thick || 300) * 0.5; return C.cloud(cl); };
    A.flock = function (f) { if (!WORLD_FLYERS && f.kind === 'ray') return f;
      if ((f.ref && f.ref._drop) || !keep(f)) return f; seat(f); return C.flock(f); };
    A.poi = function (p) { if ((p.ref && p.ref._drop) || !keep(p)) return p; seat(p); return C.poi(p); };
    A.weights = function (x, z) { var k = kwAt(x, z); KWP[0] = k[0]; KWP[1] = k[3]; return KWP; };
    return A;
  }
  var YB = (function () {
    var NB = 1, wid = function (lo, hi) { return [lo - 10 - 0.02 * Math.abs(lo), hi + 10 + 0.02 * Math.abs(hi)]; };
    var du = 55 * NB + 36, dl = -55 * NB - 20, top = 55 * NB + 8 + 60, base = -55 * NB + 8, h = du;
    for (var k = 0; k < 9; k++) h = Math.max(h, top + 0.16 * Math.max(0, h - base)) + 5 / 4;
    var ridge = 9 * 60 * (1.195 + 0.05 * NB), dome = function (a, e) { return a * Math.sqrt(NB * NB + e * e); };
    var aU = 42 * NB + dome(28, 0.04) + dome(12, 0.05) + dome(4, 0.07) + dome(9, 0.08) + dome(3.5, 0.1) + 5, aL = -42 * NB - 5;
    return { land: wid(dl - SINK, h + ridge), sea: wid(SEA_LO + aL, aU) };
  })();
  function worldDef(KD, KA) {
    return {
      id: 'world', still: KD.still,
      speed: KD.speed || 12, clear: [7, 14, 45], frame: [0.55, 0.58], cruise: AIR_CRUISE, marginB: KA.margin,
       look: KD.look, pitchFollow: 0, margin: KD.margin,
      glsl: WORLD_GLSL_HEAD + (KD.glsl || '') + (KA.glsl || '') + WORLD_GLSL,
      surfaces: [{ height: 'Hd', shade: 'shadeLand', gap: 'HdGap', g0: 0.35, levels: 10, split: true, yb: YB.land }, { height: 'HdSea', shade: 'shadeSea', g0: 2, levels: 10, yb: YB.sea }],
      camGround: 'HdCam', probeHgt: 'HdProbe', landmarkShade: 'shadeStone',
      layout: { scales: [KD.layout.scales[0], KD.layout.scales[1], KA.layout.scales[0], { size: KD.layout.scales[0].size, radius: KD.layout.scales[0].radius, air: 'dunes' }, { size: KA.layout.scales[0].size, radius: KA.layout.scales[0].radius, air: 'above' }, { size: 16000, radius: 12000, one: true }], volRes: 44 },
      field: function (R, V) {
        var fd = KD.field(R, V), fa = KA.field(RNG(subseed(V.seed, 23)), V), P = fd.params.slice(0, 12);
        while (P.length < 12) P.push([0, 0, 0, 0]);
        return { params: P.concat(fa.params) };
      },
      light: function (R, V) { return KD.light(R, V); },
      lightB: function (R, V) { return KA.light(R, V); },
      cell: function (C, R, K2) {
        if (C.scale === 5) { var DK = destKind(destOf()).kind === 'isle' && KA.dest ? KA : KD, kn = DK === KA ? 'above' : 'dunes', A5 = kitApi(C, kn, DK === KA ? densA : densD, DK === KA); A5.add = function (it) { it.kit = kn; return C.add(it); }; A5.poi = C.poi; if (DK.dest) DK.dest(A5, R, K2); }
        else if (C.scale === 3) { if (KD.air) KD.air(kitApi(C, 'dunes', densD, false), R, K2); }
        else if (C.scale === 4) { if (KA.air) KA.air(kitApi(C, 'above', densA, true), R, K2); }
        else if (C.scale < 2) KD.cell(kitApi(C, 'dunes', densD, false), R, K2);
        else KA.cell(kitApi(C, 'above', densA, true), R, K2);
      },
      build: function (it, B, R, K2) { return (it.kit === 'above' ? KA : KD).build(it, B, R, K2); },
      cloud: function (cl, PF, R, K2) { return (cl.kit === 'above' ? KA : KD).cloud(cl, PF, R, K2); },
      scatter: KD.scatter, particles: KD.particles, ribbons: KD.ribbons, sandFx: true, cloudShadow: true,
    };
  }
  function worldLights(V) {
    var raw = V.lightRaw, rawB = V.def.lightB(RNG(subseed(V.seed, 21)), V);
    var LB = prepOne(Object.assign({}, rawB)); LB.sunDir = keyAt(V);
    V.LA = [V.light, LB]; V.areaNames = ['dunes', 'cloud sea'];
    var live = prepOne(Object.assign({}, raw)); live.sunDir = keyAt(V); V.L = live;
    V.aw = new Float32Array(2); V.aw[0] = 1;
    V.lightRawB = rawB; V.paramsBase = new Float32Array(V.paramsFlat);
  }
  function climateLight(V) {
    if (!V.LA || !KW.ok) return;
    var w = lightWeight(CS.x, CS.z);
    V.aw[0] = 1 - w; V.aw[1] = w; V.lw = w;
    skyStep(V, w);
  }

