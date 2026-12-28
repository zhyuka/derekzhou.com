
vec3 Hd(vec2 p) {
  vec3 wD, wC, lv, sk; kitW4(p, wD, wC, lv, sk);
  gKD = wD; gLV = lv; gWC = wC; gSK = sk; gMS = vec2(1.0, 0.0);
  vec3 h = D_Hd(p) - sk;
  gKD = vec3(1.0, 0.0, 0.0); gSK = vec3(0.0);
  gMB.x = gMB.x * gMS.x + gMS.y - sk.x;
  return h;
}
vec3 HdSea(vec2 p) {
  vec3 wD, wC, lv, sk; kitW4(p, wD, wC, lv, sk);
  vec3 amp = vec3(0.4, 0.0, 0.0) + 0.6 * wC;
  return lv + dMul(A_Hd(p), amp);
}
const float COAST_H = 14.0;
float HdGap(vec2 p, float h) { if (h - gLV.x > 140.0) return 1e4; return h - (gLV.x + A_Hd(p).x * (0.4 + 0.6 * gWC.x)); }
vec3 shadeSea(vec3 p, vec3 n, vec3 rd, float t, float fp);
vec3 shadeLand(vec3 p, vec3 n, vec3 rd, float t, float fp) {
  vec3 c = shadeSand(p, n, rd, t, fp);
  if (gTX < COAST_H) { float k = 1.0 - smoothstep(0.0, COAST_H, gTX); c = mix(c, shadeSea(vec3(p.x, p.y - max(gTX, 0.0), p.z), vec3(0.0, 1.0, 0.0), rd, t, fp), k * k); }
  return c;
}
float mistTop(vec2 mb) { return uMist.x > 0.0 ? mb.x + uMist.x * mb.y : -1e4; }
float fogTopAt(vec2 p) { vec2 d = p - uFogP.xy; return dot(d, d) < uFogP.z * uFogP.z ? uFogP.w : -1e4; }
float mistTopAt(vec2 p) {
  if (uMist.x <= 0.0) return -1e4;
  vec3 wD, wC, lv, sk; kitW4(p, wD, wC, lv, sk);
  gMS = vec2(1.0, 0.0);
  ivec2 c0 = ivec2(floor(p / DS));
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { Site S = siteOf(c0 + ivec2(i, j)); if (S.kind == 1 || S.kind == 2) basinOf(p, vec3(0.0), S); }
  return max(mistTop(vec2(swell(p) * gMS.x + gMS.y - sk.x, wD.x)), fogTopAt(p));
}
vec3 mistOver(vec3 c, float d, vec3 n, vec3 rd, float fp) {
  if (uMist.x <= 0.0 || d < -12.0) return c;
  float px = fp * length(n.xz) / max(abs(dot(n, rd)), 0.05);
  float a = clamp((d - 0.5 * uMist.y) / max(uMist.y, 2.0 * px) + 0.5, 0.0, 1.0);
  return mix(c, cloudLight(vec3(0.0, 1.0, 0.0), rd, 1.4, 0.9, 0.35, 0.0), a * a * (3.0 - 2.0 * a));
}
float HdCam(vec2 p) { return max(Hd(p).x, HdSea(p).x); }
float HdProbe(vec2 p, bool cam) {
  vec3 wD, wC, lv, sk; kitW4(p, wD, wC, lv, sk);
  gKD = wD; gLV = lv; gWC = wC; gSK = sk;
  vec3 h = D_Hd(p) - sk;
  gKD = vec3(1.0, 0.0, 0.0); gSK = vec3(0.0);
  if (!cam) return h.x;
  vec3 amp = vec3(0.4, 0.0, 0.0) + 0.6 * wC;
  return max(h.x, (lv + dMul(A_Hd(p), amp)).x);
}
vec3 shadeSea(vec3 p, vec3 n, vec3 rd, float t, float fp) {
  vec3 wD, wC, lv, sk; kitW4(p.xz, wD, wC, lv, sk);
  return A_shadeSea(vec3(p.x, p.y - lv.x, p.z), n, rd, t, fp) * cloudShadow(p, uSun.y);
}
vec3 shadeStone(vec3 p, vec3 n, vec3 rd, float t, float fp, vec4 col, float yAbove) {
  float m = col.a;
  if (m > 3.5) return A_shadeStone(p, n, rd, t, fp, vec4(col.rgb, m > 5.5 ? 2.0 : (m > 4.5 ? 1.0 : 4.0)), yAbove);
  return D_shadeStone(p, n, rd, t, fp, col, yAbove);
}
float scatterDensity(vec2 p, int layer) { vec3 wD, wC; kitW(p, wD, wC); return D_scatterDensity(p, layer) * (1.0 - smoothstep(0.4, 0.8, wC.x)); }
