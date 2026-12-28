  var ZCODE = `
float zcode() {
  float d = gl_FragCoord.z; if (d >= 0.999999) return 1.0;
  float n = uProj.z, f = uProj.w, z = d * 2.0 - 1.0, lz = 2.0 * n * f / (f + n - z * (f - n));
  return lz >= 5.9e4 ? 1.0 : 0.5 + 0.5 * clamp(log2(max(lz, 1.0)) / 16.0, 0.0, 1.0);
}
float sceneA() { return zcode(); }
`;
  var S1_OUT = `
centroid out vec4 vS1; centroid out vec3 vS1g; centroid out vec4 vS1d; centroid out vec2 vMB; centroid out vec2 vSG;
void s1Out(vec4 s, float fl, float sw, vec4 dH) {
  vS1 = vec4(s.xyz, s.w * sw); vS1d = dH * sw;
  vS1g = vec3(fl, s1Slope(fract(s.x), s.yz, vS1.w, fl, s1Rb(vS1.w, length(s.yz), fl), max(0.15 * vS1.w, 0.05), vS1d));
}`;
  function VS_TERRAIN(H, G) {
    return `
layout(location = 0) in vec2 aG;
uniform vec4 uLev;
centroid out vec3 vW; centroid out vec3 vN; centroid out float vX;${H === 'Hd' ? S1_OUT : ''}
void main() {
  vec2 c = uLev.xy + aG, w = c * uLev.z;
  float d = max(abs(w.x - uCam.x), abs(w.y - uCam.z));
  float m = clamp((d - (uLev.w - 11.0) * uLev.z) / (8.5 * uLev.z), 0.0, 1.0);
  w = (c + mod(c, 2.0) * (mod(c, 4.0) - 2.0) * m) * uLev.z;
  gLodD = length(w - uCam.xz);
  vec3 hd = ${H}(w);
  vX = ${G ? G + '(w, hd.x)' : '1e4'};
  vW = vec3(w.x, hd.x, w.y); vN = vec3(-hd.y, 1.0, -hd.z);${H === 'Hd' ? '\n  s1Out(gS1, gS1F, gS1W, gS1D); vMB = gMB; vSG = swellG(w);' : ''}
  gl_Position = uVP * vec4(eyeRel(vW), 1.0);
}`;
  }
  function HP_DEV(r) { return /^ANGLE \(/.test(r || '') && /Direct3D11/.test(r || ''); }
  var HP_GRIDW = `@glsl hp-gridw`;
  var HP_MAIN = {
    kit: 'void main() { gridW(); vec3 wD, wC, lv, sk; kitW4(gw, wD, wC, lv, sk); o0 = vec4(wD, lv.x); o1 = vec4(sk, wC.x); }',
    dunes: 'void main() { gridW(); gKD = texelFetch(uHP0, gq, 0).xyz; gSK = texelFetch(uHP1, gq, 0).xyz; o0 = vec4(dunes(gw), gS1.x); o1 = vec4(gS1.yzw, gS1F); o2 = gS1D; }',
    sites: 'void main() { gridW(); o0 = vec4(D_HdSites(gw, texelFetch(uHP2, gq, 0).xyz), gS1W); o1 = vec4(gMS, 0.0, 0.0); }',
    ridges: 'void main() { gridW(); o0 = vec4(ridges(gw), A_Hd(gw).x); o1 = vec4(0.0); }',
    sitesX: 'void main() { gridW(); o0 = vec4(D_HdSites(gw, texelFetch(uHP2, gq, 0).xyz).x, 0.0, 0.0, 0.0); o1 = vec4(0.0); }',
    ridgesX: 'void main() { gridW(); o0 = vec4(ridges(gw).x, 0.0, 0.0, A_Hd(gw).x); o1 = vec4(0.0); }'
  };
  var HP_LAND = true;
  var HP_PROGS = HP_LAND ? ['kit', 'dunes', 'sites', 'ridges', 'sitesX', 'ridgesX'] : ['kit', 'dunes', 'sitesX', 'ridgesX'];
  var HP_PORD = HP_LAND ? [0, 1, 4, 5] : [0, 1, 2, 3];
  function HP_SITES_FN(g) {
    var a = g.indexOf('vec3 D_Hd(vec2 p) {'); if (a < 0 || g.indexOf('vec3 D_Hd(vec2 p) {', a + 1) >= 0) return null;
    var e = g.indexOf('\n}', a); if (e < 0) return null;
    var body = g.slice(a + 'vec3 D_Hd(vec2 p) {'.length, e), A = '\n  vec3 h = dunes(p);\n', Z = '\n  return h + ridges(p);';
    if (body.indexOf(A) !== 0 || body.lastIndexOf(Z) !== body.length - Z.length || body.split(A).length !== 2 || body.split(Z).length !== 2) return null;
    return '\nvec3 D_HdSites(vec2 p, vec3 h) {\n' + body.slice(A.length, body.length - Z.length) + '\n  return h;\n}\n';
  }
  function VS_TERRAIN_SPLIT(G) {
    return `
layout(location = 0) in vec2 aG;
uniform vec4 uLev;
uniform int uLvl;
uniform highp sampler2D uHP0, uHP1, uHP2, uHP3, uHP4, uHP5, uHP6, uHP7;
centroid out vec3 vW; centroid out vec3 vN; centroid out float vX;${S1_OUT}
void main() {
  vec2 c = uLev.xy + aG, w = c * uLev.z;
  float d = max(abs(w.x - uCam.x), abs(w.y - uCam.z));
  float m = clamp((d - (uLev.w - 11.0) * uLev.z) / (8.5 * uLev.z), 0.0, 1.0);
  w = (c + mod(c, 2.0) * (mod(c, 4.0) - 2.0) * m) * uLev.z;
  ivec2 q = ivec2(aG) + ivec2(0, uLvl * 97);
  vec4 k0 = texelFetch(uHP0, q, 0), k1 = texelFetch(uHP1, q, 0), s = texelFetch(uHP3, q, 0), r = texelFetch(uHP4, q, 0);
  vec3 hd = (s.xyz + r.xyz) - k1.xyz;
  vX = ${G ? 'hd.x - k0.w > 140.0 ? 1e4 : hd.x - (k0.w + r.w * (0.4 + 0.6 * k1.w))' : '1e4'};
  vW = vec3(w.x, hd.x, w.y); vN = vec3(-hd.y, 1.0, -hd.z);
  vec4 p5 = texelFetch(uHP5, q, 0); s1Out(vec4(texelFetch(uHP2, q, 0).w, p5.xyz), p5.w, s.w, texelFetch(uHP6, q, 0));
  vec4 p7 = texelFetch(uHP7, q, 0); vMB = vec2(swell(w) * p7.x + p7.y - k1.x, k0.x); vSG = swellG(w);
  gl_Position = uVP * vec4(eyeRel(vW), 1.0);
}`;
  }
  var FS_PROBE_SPLIT = `@glsl fs-probe-split`;
  var S1_IN = `
centroid in vec4 vS1; centroid in vec3 vS1g; centroid in vec4 vS1d; centroid in vec2 vMB; centroid in vec2 vSG;`;
  var S1_FS = `
  if (vS1.w > 0.01) {
    vec2 g = vS1.yz; float k = length(g), fl = clamp(vS1g.x, 0.04, 0.6), H = vS1.w, L = 1.0 - fl;
    vec2 rh = normalize(rd.xz + vec2(1e-6, 0.0)), s0 = s1Slope(fract(vS1.x), g, H, fl, s1Rb(H, k, fl), max(0.15 * H, 0.05), vS1d);
    vec3 nc = normalize(vN - vec3(s0.x - vS1g.y, 0.0, s0.y - vS1g.z));
    float cp = fp * length(vec2(dot(g, rh) / max(abs(dot(nc, rd)), 0.02), dot(g, vec2(-rh.y, rh.x))));
    float B = 1.0 - smoothstep(0.25, 0.5, cp);
    if (B > 0.0) {
      float wpx = 1.5 * cp / k, sB = H * k * (0.5 / L + 1.0 / fl);
      vec2 s = s1Slope(fract(vS1.x), g, H, fl, max(1.0, 0.5 * wpx) * sB, max(max(0.15 * H, 0.05), 0.5 * wpx * sB), vS1d);
      vec2 dg = B * (s - vS1g.yz);
      n = normalize(vN - vec3(dg.x, 0.0, dg.y));
    }
    vec2 sh = normalize(uSun.xz + vec2(1e-6, 0.0)); float r = dot(g, sh);
    if (r < -1e-4 && uSun.y > 0.0 && B > 0.0 && dot(n, uSun) > -0.08) gCS = B * castShade(fract(vS1.x), L, fl, H, k, r, dot(vSG, sh), uSun.y / max(length(uSun.xz), 1e-3), fp);
  }`;
  var MIST_FS = `
  c = mistOver(c, max(mistTop(vMB), fogTopAt(vW.xz)) - vW.y, n, rd, fp);`;
  function FS_TERRAIN(H, S) {
    return ZCODE + `
centroid in vec3 vW; centroid in vec3 vN; centroid in float vX; out vec4 oC;${H === 'Hd' ? S1_IN : ''}
void main() {
#ifdef HAS_GTX
  gTX = vX;
#endif
  vec3 v = vW - uCam;
  float t = length(v); vec3 rd = v / t;
  float fp = t * 2.0 * uProj.y / uRes.y;
  vec3 n = normalize(vN);${H === 'Hd' ? S1_FS : ''}
  ${H === 'Hd' ? 'gAF = vW.y - vMB.x;   // (the ripples: the interdune floors, shadeSand)\n  ' : ''}vec3 c = ${S}(vW, n, rd, t, fp);${H === 'Hd' ? MIST_FS : ''}
  if (uDbg == 2) { oC = vec4(vec3(clamp(dot(n, uSun), 0.0, 1.0)), 1.0); return; }
  if (uDbg == 3) { oC = vec4(n * 0.5 + 0.5, 1.0); return; }
  oC = vec4(uDbg == 1 ? c : atmos(c, rd, t), sceneA());
}`;
  }
