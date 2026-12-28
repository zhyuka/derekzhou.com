
float ed(vec2 q, vec2 a, vec2 b) { vec2 e = b - a; float l = length(e); return l < 1e-5 ? -1e4 : dot(q - a, vec2(e.y, -e.x)) / l; }
float sdSeg(vec2 q, vec2 a, vec2 b) { vec2 pa = q - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-9), 0.0, 1.0); return length(pa - ba * h); }
vec3 roundCone(vec2 p, vec4 a, vec4 b) {
  vec2 e = b.xy - a.xy; float h = length(e);
  if (h <= abs(a.z - b.z) + 1e-4) { float da = length(p - a.xy) - a.z, db = length(p - b.xy) - b.z; return da < db ? vec3(da, 0.0, 0.0) : vec3(db, 1.0, 0.0); }
  vec2 ay = e / h; float sx = dot(p - a.xy, vec2(-ay.y, ay.x)), qy = dot(p - a.xy, ay), qx = abs(sx);
  float bb = (a.z - b.z) / h, aa = sqrt(1.0 - bb * bb), k = -bb * qx + aa * qy, t = clamp(qy / h, 0.0, 1.0);
  float d = k < 0.0 ? length(vec2(qx, qy)) - a.z : (k > aa * h ? length(vec2(qx, qy - h)) - b.z : aa * qx + bb * qy - a.z);
  return vec3(d, t, sx / max(mix(a.z, b.z, t), 1e-3));
}
float herm(float a, float b, float ma, float mb, float t) { float t2 = t * t, t3 = t2 * t; return (2.0 * t3 - 3.0 * t2 + 1.0) * a + (t3 - 2.0 * t2 + t) * ma + (3.0 * t2 - 2.0 * t3) * b + (t3 - t2) * mb; }
vec4 bodyPt(int i, int r) { return texelFetch(uPts, ivec2(BODY0 + i, r), 0); }
uniform int uZ;
#ifndef UZ
#ifdef PLAIN_LOOPS
#define UZ 0
#else
#define UZ uZ
#endif
#endif
vec2 ptXY(int i, int r) { return texelFetch(uPts, ivec2(i, r), 0).xy; }
float ptZ(int i, int r) { return texelFetch(uPts, ivec2(i, r), 0).z; }
void edgeCov(float dk, bool inner, float w, float gw, inout float s, inout float n, inout float hard) {
  if (inner) hard *= dk <= 1e-3 ? 1.0 : 0.0;
  else { s += clamp(0.5 - (dk + gw) / w, 0.0, 1.0); n += 1.0; }
}
const float SEAL = 1.0;
vec3 sealHit(vec2 q, vec2 a, vec2 b, vec2 c, float sg, int inn, float seal) {
  vec3 h = vec3(0.0);
  for (int j = 0; j < 3; j++) {
    vec2 p0 = j == 0 ? a : (j == 1 ? b : c), p1 = j == 0 ? b : (j == 1 ? c : a), e = p1 - p0;
    float l = length(e), dk = l < 1e-5 ? -1e4 : sg * dot(q - p0, vec2(e.y, -e.x)) / l;
    if (dk <= 0.0) continue;
    vec2 m = p0 + e * clamp(dot(q - p0, e) / max(dot(e, e), 1e-9), 0.0, 1.0) - q; float d = length(m);
    if (((inn >> j) & 1) == 0 || dk > seal || h.z > 0.0 || d > seal) return vec3(0.0);
    h = vec3(m / max(d, 1e-6), max(d, 1e-6));
  }
  return h;
}
float linZ(float d) { return d >= 1.0 ? 6.0e4 : 2.0 * uProj.z * uProj.w / (uProj.w + uProj.z - (d * 2.0 - 1.0) * (uProj.w - uProj.z)); }
void main() {
  vec2 q = gl_FragCoord.xy, uv = q / uOut;
  int row = int(vK1.x + 0.5); bool sl = vK1.y > 0.5;
  float g = 0.0;
  if (uBl.w > 0.5) g = smoothstep(uGl.x, uGl.y, dot(texture(uBloom, uv * uBl.xy).rgb, LUM) * uBl.z);
  float w = max(vK1.w * uLand.z, 0.5), cov = 0.0, fz = -1.0, seal = SEAL * vL.y;
  int ff = -1, fc = -1, fs = -1;
  vec3 n1 = vec3(0.0); bool sealed = false;
  bool pz = vL.z != 0.0; float pc = 1e9; vec2 pn = vec2(0.0);
  for (int i = 0; i < NTRI + UZ; i++) {
    ivec4 T = sl ? TRI1[i] : TRI0[i];
    vec2 a = ptXY(T.x, row), b = ptXY(T.y, row), c = ptXY(T.z, row);
    float ar = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    if (abs(ar) < 1e-4) continue;
    vec2 lo3 = min(a, min(b, c)) - w, hi3 = max(a, max(b, c)) + w;
    if (q.x < lo3.x || q.y < lo3.y || q.x > hi3.x || q.y > hi3.y) continue;
    float sg = ar > 0.0 ? 1.0 : -1.0, gw = uGl.z * g;
    float s = 0.0, n = 0.0, hard = 1.0; int inn = (T.w >> 8) & 7, op = T.w >> 11;
    float d0 = sg * ed(q, a, b), d1 = sg * ed(q, b, c), d2 = sg * ed(q, c, a);
    bool k0 = pz && (inn & 1) == 1 && sg * ed(ptXY(op & 63, row), a, b) < 0.0;
    bool k1 = pz && ((inn >> 1) & 1) == 1 && sg * ed(ptXY((op >> 6) & 63, row), b, c) < 0.0;
    bool k2 = pz && ((inn >> 2) & 1) == 1 && sg * ed(ptXY((op >> 12) & 63, row), c, a) < 0.0;
    edgeCov(d0, (inn & 1) == 1 && !k0, w, gw, s, n, hard);
    edgeCov(d1, ((inn >> 1) & 1) == 1 && !k1, w, gw, s, n, hard);
    edgeCov(d2, ((inn >> 2) & 1) == 1 && !k2, w, gw, s, n, hard);
    if (d0 <= 0.0 && d1 <= 0.0 && d2 <= 0.0) {
      if (k0 && -d0 < pc) { pc = -d0; vec2 e = b - a; pn = sg * vec2(e.y, -e.x) / max(length(e), 1e-5); }
      if (k1 && -d1 < pc) { pc = -d1; vec2 e = c - b; pn = sg * vec2(e.y, -e.x) / max(length(e), 1e-5); }
      if (k2 && -d2 < pc) { pc = -d2; vec2 e = a - c; pn = sg * vec2(e.y, -e.x) / max(length(e), 1e-5); }
    } else if (seal > 0.0 && !sealed) { vec3 h = sealHit(q, a, b, c, sg, inn, seal); if (h.z > 0.0) { if (fs < 0) { n1 = h; fs = T.w & 255; } else if (dot(n1.xy, h.xy) < -0.5 && n1.z + h.z <= seal) sealed = true; } }
    float ci = (n > 0.0 ? clamp(s - (n - 1.0), 0.0, 1.0) : 1.0) * hard;
    if (ci <= 0.0) continue;
    float la = clamp(((b.x - q.x) * (c.y - q.y) - (b.y - q.y) * (c.x - q.x)) / ar, 0.0, 1.0), lb = clamp(((c.x - q.x) * (a.y - q.y) - (c.y - q.y) * (a.x - q.x)) / ar, 0.0, 1.0), lc = max(0.0, 1.0 - la - lb);
    float iz = la * ptZ(T.x, row) + lb * ptZ(T.y, row) + lc * ptZ(T.z, row);
    if (ci >= 0.5 && iz > fz) { fz = iz; ff = T.w & 255; }
    if (ci > cov) { cov = ci; fc = T.w & 255; }
  }
  float bd = 1e9, cb = 0.0, qf = 0.0; vec3 bfe = vec3(0.0);
  if (vL.z != 0.0) {
    float bu = 0.0;
    for (int i = 0; i < 8 + UZ; i++) { vec3 rc = roundCone(q, bodyPt(i, row), bodyPt(i + 1, row)); if (rc.x < bd) { bd = rc.x; bu = rc.z; } }
    vec4 T0 = bodyPt(9, row), T1 = bodyPt(10, row), T2 = bodyPt(11, row);
    vec2 ta = T2.xy - T0.xy; float tl = max(length(ta), 1e-3); ta /= tl;
    float tu = dot(q - T0.xy, ta), tv = dot(q - T0.xy, vec2(-ta.y, ta.x)), u1 = clamp(dot(T1.xy - T0.xy, ta), 1e-3, tl - 1e-3), tc = clamp(tu, 0.0, tl);
    float l2 = tl - u1, s0 = (T1.z - T0.z) / u1, s1 = (T2.z - T1.z) / l2, mh = 0.5 * (s0 + s1), hh = tc < u1 ? herm(T0.z, T1.z, s0 * u1, mh * u1, tc / u1) : herm(T1.z, T2.z, mh * l2, s1 * l2, (tc - u1) / l2);
    float rcn = min(T0.w, 0.5 * hh); vec2 cq = vec2(tu - (tl - rcn), abs(tv) - (hh - rcn));
    float dtl = max(length(max(cq, 0.0)) + min(max(cq.x, cq.y), 0.0) - rcn, -tu);
    if (T1.w > 0.0) { float nw = 0.6 * T2.z, nk = T1.w / max(nw, 1e-3); dtl = max(dtl, -((tl - tu) - T1.w + abs(tv) * nk) / sqrt(1.0 + nk * nk)); }
    float kf = 0.25 * T0.z, hm = max(kf - abs(dtl - bd), 0.0) / max(kf, 1e-3);
    if (dtl < bd) bu = clamp(tv / max(hh, 1e-3), -1.0, 1.0);
    bd = min(bd, dtl) - 0.25 * kf * hm * hm;
    cb = clamp(0.5 - (bd + uGl.z * g) / w, 0.0, 1.0); qf = texelFetch(uPts, ivec2(76, row), 0).a;
    if ((cb > 0.0 || qf > 0.0) && vL.x > 0.0) {
      float su = fract((vL.w + vL.z * asin(clamp(bu, -1.0, 1.0)) - 1.5707963) / 6.2831853) * 6.0; int i0 = int(floor(su)) % 6;
      bfe = mix(texelFetch(uPts, ivec2(76 + i0, row), 0).rgb, texelFetch(uPts, ivec2(76 + (i0 + 1) % 6, row), 0).rgb, fract(su));
    }
  }
  if (sealed) { cov = 1.0; if (ff < 0) ff = fs; }
  if (pz && cov < 1.0 && cb < 1.0 && pc < 0.5 * w) {
    vec2 qp = q + pn * (pc + 0.5 * w);
    for (int i = 0; i < NTRI + UZ; i++) {
      ivec4 T = sl ? TRI1[i] : TRI0[i];
      vec2 a = ptXY(T.x, row), b = ptXY(T.y, row), c = ptXY(T.z, row);
      float ar = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
      if (abs(ar) < 1e-4) continue;
      float sg = ar > 0.0 ? 1.0 : -1.0;
      if (sg * ed(qp, a, b) <= 0.0 && sg * ed(qp, b, c) <= 0.0 && sg * ed(qp, c, a) <= 0.0) { cov = 1.0; break; }
    }
  }
  int facet = ff >= 0 ? ff : fc;
  bool wo = facet >= 0 && cov >= 0.5 && texelFetch(uPts, ivec2(46 + facet, row), 0).a > 0.5;
  bool bpx = cb > 0.0 && !wo && (cb >= 0.5 || cb >= cov);
  if (bpx) { cov = max(cov, cb); facet = -1; } else if (pz) cov = max(cov, cb);
  float hw = 0.5 * vK1.z * (1.0 - uGl.z * g);
  float ds = 1e9;
  for (int i = 0; i < 6; i++) ds = min(ds, sdSeg(q, ptXY(CH[i], row), ptXY(CH[i + 1], row)));
  float gfill = 1.0;
  if (vW.z >= 0.0 && uMode.x < 0.5) {
    float gE = vW.z, wr = clamp(gE / 0.7, 0.0, 1.0); gfill = clamp((gE - 0.7) / 0.3, 0.0, 1.0);
    float Lt = 0.0; for (int i = 0; i < 6; i++) Lt += length(ptXY(CH[i + 1], row) - ptXY(CH[i], row));
    float acc = 0.0, best = 1e9, tq = 0.0;
    for (int i = 0; i < 6; i++) {
      vec2 a = ptXY(CH[i], row), ba = ptXY(CH[i + 1], row) - a; float sl2 = length(ba), h = clamp(dot(q - a, ba) / max(dot(ba, ba), 1e-9), 0.0, 1.0), dd = length(q - a - ba * h);
      if (dd < best) { best = dd; tq = acc + h * sl2; }
      acc += sl2;
    }
    if (vW.w < 0.0) tq = Lt - tq;
    float head = wr * Lt, written = clamp((head - tq) / w + 0.5, 0.0, 1.0);
    float lh = max(hw, 0.7 * w), cl = (clamp(0.5 + (lh - best) / w, 0.0, 1.0) + clamp(0.5 + (lh + best) / w, 0.0, 1.0) - 1.0) * written;
    float cpaper = cov * gfill;
    cov = max(cpaper, cl); if (cl > cpaper) { facet = -1; bpx = false; }
  } else if (hw > 0.0) {
    float cs = clamp(0.5 + (hw - ds) / w, 0.0, 1.0) + clamp(0.5 + (hw + ds) / w, 0.0, 1.0) - 1.0;
    if (cs > cov) { cov = cs; facet = -1; bpx = false; }
  }
  float halo = 0.0;
  if (vZ.w > 0.0 && cov < 1.0) {
    float dt = 1e9;
    if (sl) { for (int i = 0; i < NBE1 + UZ; i++) dt = min(dt, sdSeg(q, ptXY(BE1[i].x, row), ptXY(BE1[i].y, row))); }
    else { for (int i = 0; i < NBE0 + UZ; i++) dt = min(dt, sdSeg(q, ptXY(BE0[i].x, row), ptXY(BE0[i].y, row))); }
    if (vL.z != 0.0) dt = min(dt, max(bd, 0.0));
    float e = max(vZ.z, 0.5), dd = max(min(dt, ds) - hw, 0.0);
    halo = vZ.w * exp(-dd / e) * (1.0 - smoothstep(2.5 * e, 4.0 * e, dd)) * (1.0 - cov);
    if (vW.z >= 0.0) halo *= max(gfill, 0.5 * clamp(vW.z / 0.7, 0.0, 1.0));
  }
  if (cov <= 0.0 && halo < 1.0 / 512.0) discard;
  float vis = 1.0;
  if (uLand.x > 0.5) {
    ivec2 dsz = textureSize(uDepth, 0); vec2 dp = uv * uSc.xy * vec2(dsz) - 0.5, f = fract(dp); ivec2 d0 = ivec2(floor(dp));
    float v00 = smoothstep(-vZ.y, 0.0, linZ(texelFetch(uDepth, clamp(d0, ivec2(0), dsz - 1), 0).r) - vZ.x + 0.5 * vZ.y);
    float v10 = smoothstep(-vZ.y, 0.0, linZ(texelFetch(uDepth, clamp(d0 + ivec2(1, 0), ivec2(0), dsz - 1), 0).r) - vZ.x + 0.5 * vZ.y);
    float v01 = smoothstep(-vZ.y, 0.0, linZ(texelFetch(uDepth, clamp(d0 + ivec2(0, 1), ivec2(0), dsz - 1), 0).r) - vZ.x + 0.5 * vZ.y);
    float v11 = smoothstep(-vZ.y, 0.0, linZ(texelFetch(uDepth, clamp(d0 + ivec2(1, 1), ivec2(0), dsz - 1), 0).r) - vZ.x + 0.5 * vZ.y);
    vis = mix(mix(v00, v10, f.x), mix(v01, v11, f.x), f.y);
  }
  if (uLand.y > 0.5) {
    float ca = texture(uCloud, min(uv * uSc.zw, uCl)).a;
    if (ca > 0.002) {
      ivec2 hsz = textureSize(uHz, 0), hp = clamp(ivec2(uv * uSc.zw * vec2(hsz)), ivec2(0), hsz - 1);
      float zh = linZ(texelFetch(uHz, hp, 0).r);
      ivec2 dsz2 = textureSize(uDepth, 0);
      float zl = linZ(texelFetch(uDepth, clamp(ivec2(uv * uSc.xy * vec2(dsz2)), ivec2(0), dsz2 - 1), 0).r);
      vec2 t0 = ptXY(CH[0], row), ax = ptXY(CH[6], row) - t0; float sAlong = clamp(dot(q - t0, ax) / max(dot(ax, ax), 1e-6), 0.0, 1.0);
      float wl = sAlong < 0.5 ? mix(vC.x, vC.y, sAlong * 2.0) : mix(vC.y, vC.z, sAlong * 2.0 - 1.0);
      float front = zh < zl - 2.0 ? (zh < vZ.x - 0.5 * vZ.y ? 1.0 : 0.0) : wl;
      vis *= 1.0 - ca * front;
    }
  }
  vec3 col = vCol.rgb;
  if (uMode.x < 0.5) {
    if (vL.x > 0.0 && (facet >= 0 || bpx)) { vec3 fe = facet >= 0 ? texelFetch(uPts, ivec2(46 + facet, row), 0).rgb : bfe; if (facet >= 0 && qf > 0.0) fe = mix(fe, bfe, qf); col = mix(col, gradeOut(vAir.a * fe * vW.y + vAir.rgb), vL.x); }
    col = birdTone(col, uMode.y * vC.w, facet, 1.0 - qf);
    col = mix(col, vec3(1.0), uGl.w * g);
  }
  float a = cov * vCol.w * vis;
  vec3 hc = uMode.x > 0.5 ? vec3(0.0) : vec3(0.92, 0.94, 1.0) * halo * vCol.w * vis;
  oC = vec4(col * a + hc, a);
}