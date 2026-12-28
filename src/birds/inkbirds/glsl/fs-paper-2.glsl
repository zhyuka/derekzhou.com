
float ed(vec2 q, vec2 a, vec2 b) { vec2 e = b - a; float l = length(e); return l < 1e-5 ? -1e4 : dot(q - a, vec2(e.y, -e.x)) / l; }
float sdSeg(vec2 q, vec2 a, vec2 b) { vec2 pa = q - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-9), 0.0, 1.0); return length(pa - ba * h); }
/* the hull of two discs on the window (a, b: centre xy, radius z): its signed distance, the share along from a to b, and
   the point's offset across the axis (right of it, from a toward b) over the radius there */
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
/* the points are read from the row where each is used, never held in a local array: 46 points indexed by the mesh's
   tables stood in memory on a tiler's GPU (a Mali spilled 432 bytes a fragment) and in FXC's indexable temporaries;
   the same texel, so the same value. uZ (never set: 0) keeps FXC from unrolling the triangle and outline loops; on WebKit (PLAIN_LOOPS) the bounds are plain constants, as in the world's shaders (WebKit boot) */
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
/* one edge's share of a triangle's coverage: hard where the mesh goes on across it, else the box filter */
void edgeCov(float dk, bool inner, float w, float gw, inout float s, inout float n, inout float hard) {
  if (inner) hard *= dk <= 1e-3 ? 1.0 : 0.0;
  else { s += clamp(0.5 - (dk + gw) / w, 0.0, 1.0); n += 1.0; }
}
/* the seal (a perched bird's: vL.y 1; 2026-12-10): two edges of one bird the mesh goes on across, nearly coinciding on
   the window (the arm tubes end-on, a folded wing's pleats), left a crack between them under a pixel wide, the sky
   through it at every pixel centre it held (perch 960x600 seed 2, the visit's first arrival at yaw 112 in a stretch: a
   centre 0.03 px from edge 1-5 and 0.63 px from 0-17). A pixel no triangle covers is the bird's where two such edges lie
   on opposite sides of it (the ways to their nearest points opposed) and the gap between them through it is SEAL device
   px or less: between two parts of the bird under a pixel apart. One edge alone never seals, nor two meeting at a tip,
   so no outline grows (a fold's contour, a corner, a pleat's point; past one edge's line, a triangle at an acute corner
   reached out as a spike, 12 CSS px). sealHit: the way to the nearest point of the one edge the point lies past (xy) and
   how far (z), if the mesh goes on across it within seal; else none (z 0) */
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
  /* the light wrap: in the sun's own glare (its bloom strong under the bird) the light eats into the paper (thinner,
     lifted toward the light), as into every silhouette the bloom touches; added light only */
  float g = 0.0;
  if (uBl.w > 0.5) g = smoothstep(uGl.x, uGl.y, dot(texture(uBloom, uv * uBl.xy).rgb, LUM) * uBl.z);
  float w = max(vK1.w * uLand.z, 0.5), cov = 0.0, fz = -1.0, seal = SEAL * vL.y;
  int ff = -1, fc = -1, fs = -1;
  vec3 n1 = vec3(0.0); bool sealed = false;
  /* a perched bird's folded wings (vL.z: its body drawn) turn away from the eye across edges the mesh goes on across: where
     the triangle across one lies on the same side of it on the window, that edge is the fold's contour, its outline, and
     drawn hard it stepped down the bird's sides (the hub, 2026-12-26: "small stair nicks along both edges", the bird on
     the Z at 3x); so a contour is filtered as the outline is, and a pixel inside one is let through only where nothing of
     the bird lies half a pixel past it (pc, pn: the nearest such contour, probed below: a pleat's two folds, a wing over
     its body, stay solid) */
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
    /* its nearness here: 1/depth, barycentric on the window (exact for a plane seen in perspective) */
    float la = clamp(((b.x - q.x) * (c.y - q.y) - (b.y - q.y) * (c.x - q.x)) / ar, 0.0, 1.0), lb = clamp(((c.x - q.x) * (a.y - q.y) - (c.y - q.y) * (a.x - q.x)) / ar, 0.0, 1.0), lc = max(0.0, 1.0 - la - lb);
    float iz = la * ptZ(T.x, row) + lb * ptZ(T.y, row) + lc * ptZ(T.z, row);
    if (ci >= 0.5 && iz > fz) { fz = iz; ff = T.w & 255; }
    if (ci > cov) { cov = ci; fc = T.w & 255; }
  }
  /* the perched body (vL.z: which way its sides turn across its axis on the window, +-1; 0 none: every bird in the air,
     whose pixels are as before): the hull of its nine spheres' discs (its head first), its breast's root (three stations
     narrowing down under its hands, its half width between them as 235 tailHw; their w a corner and a notch, 0: no tail of
     its own, its wings' hands are its tail), filtered as the wings' outline; drawn under its folded wings' facets on the eye's side of it and over those past it (each facet's flag, its light's alpha: 235 wingNear), its light
     blended round it between its six sides' middles (their angle about the axis from the eye's, vL.w, and the point's
     offset across the axis: 235) */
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
  bool wo = facet >= 0 && cov >= 0.5 && texelFetch(uPts, ivec2(46 + facet, row), 0).a > 0.5;   // (a facet of its folded wings on the eye's side of its body: over it)
  bool bpx = cb > 0.0 && !wo && (cb >= 0.5 || cb >= cov);   // (its body's pixel: its own tone, under the wings' near side, over their far side)
  if (bpx) { cov = max(cov, cb); facet = -1; } else if (pz) cov = max(cov, cb);   // (its body under a near facet: as solid as itself)
  /* the pen floor along the leading edge's M: a wing seen edge-on is still the tattoo's line (in the one tone) */
  float hw = 0.5 * vK1.z * (1.0 - uGl.z * g);
  float ds = 1e9;
  for (int i = 0; i < 6; i++) ds = min(ds, sdSeg(q, ptXY(CH[i], row), ptXY(CH[i + 1], row)));
  float gfill = 1.0;
  if (vW.z >= 0.0 && uMode.x < 0.5) {
    /* the gift (S5, SIMULATED): the leading edge's M written from the back tip to the front tip, then the paper filled.
       Added light only. */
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
  /* the night's halo: the distance to the outline (the mesh's own edges: the leading edge's M, the trailing edge, the
     fingers) and to the pen floor */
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
  /* hidden by the land in front (the scene's depth, the four texels about the pixel weighted as the composite's
     bilinear put the land up: the bird's edge against a ridge is the ridge's own) */
  float vis = 1.0;
  if (uLand.x > 0.5) {
    ivec2 dsz = textureSize(uDepth, 0); vec2 dp = uv * uSc.xy * vec2(dsz) - 0.5, f = fract(dp); ivec2 d0 = ivec2(floor(dp));
    float v00 = smoothstep(-vZ.y, 0.0, linZ(texelFetch(uDepth, clamp(d0, ivec2(0), dsz - 1), 0).r) - vZ.x + 0.5 * vZ.y);
    float v10 = smoothstep(-vZ.y, 0.0, linZ(texelFetch(uDepth, clamp(d0 + ivec2(1, 0), ivec2(0), dsz - 1), 0).r) - vZ.x + 0.5 * vZ.y);
    float v01 = smoothstep(-vZ.y, 0.0, linZ(texelFetch(uDepth, clamp(d0 + ivec2(0, 1), ivec2(0), dsz - 1), 0).r) - vZ.x + 0.5 * vZ.y);
    float v11 = smoothstep(-vZ.y, 0.0, linZ(texelFetch(uDepth, clamp(d0 + ivec2(1, 1), ivec2(0), dsz - 1), 0).r) - vZ.x + 0.5 * vZ.y);
    vis = mix(mix(v00, v10, f.x), mix(v01, v11, f.x), f.y);
  }
  /* hidden by the cloud before it: the cloud's cover here, times how much of it stands in front of the bird: an opaque
     core here says so by its depth (the half-resolution depth holds the land's nearest and the cores'); without a core
     (a soft edge, a thin veil) the lobes' weight along the bird's span (from its left tip to its right tip) */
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
  /* (the owner, 2026-11-05: "pls remove the masking boxes from behind the text completely. it's completely fine if the
     birds fly behind/in front of it") nothing about the words hides a bird: the canvas lies behind them, and a bird
     crossing them is drawn whole, under the letters */
  vec3 col = vCol.rgb;
  if (uMode.x < 0.5) {
    /* the near bird's planes: its facet's own light, through the same air, hold and grade, mixed in by lodK */
    if (vL.x > 0.0 && (facet >= 0 || bpx)) { vec3 fe = facet >= 0 ? texelFetch(uPts, ivec2(46 + facet, row), 0).rgb : bfe; if (facet >= 0 && qf > 0.0) fe = mix(fe, bfe, qf); col = mix(col, gradeOut(vAir.a * fe * vW.y + vAir.rgb), vL.x); }
    col = birdTone(col, uMode.y * vC.w, facet, 1.0 - qf);   // (the night's floor and each facet's own step: grade-glsl)
    col = mix(col, vec3(1.0), uGl.w * g);        // (the light wrap: lifted toward the glare)
  }
  float a = cov * vCol.w * vis;
  vec3 hc = uMode.x > 0.5 ? vec3(0.0) : vec3(0.92, 0.94, 1.0) * halo * vCol.w * vis;
  oC = vec4(col * a + hc, a);
}