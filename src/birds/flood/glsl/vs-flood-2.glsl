// the flood's vertex shader, its second half (after grade-glsl: the grade and the birds' last tone): its sums and main
const vec3 PAPER = vec3(253.0, 252.0, 247.0) / 255.0;
const float ZN = 0.06, FAR = 1.0e8, BH = 0.15, G = 9.81, TAU = 6.2831853, DEG = 0.017453293;
vec4 B[17];
int gR0, gR1, gKr, gRt; float gW, gG, gAt, gFl, gBk, gTw; bool gHe;   // (the pose's rows and weights, set once a corner)
vec3 gN[4]; bool gSm;   // (a body quad's corner normals, in the model's frame; gSm: shaded smooth, the spindle and the head)

void path(float t, out vec3 p, out vec3 v) {   // (flPath's: a line, P, a line, Q, a line, R, a line)
  float T[6] = float[6](B[0].w, B[1].w, B[2].w, B[3].w, B[12].w, B[13].w); int last = -1;
  for (int j = 0; j < 3; j++) {
    if (T[2 * j] >= FAR) break;
    int c = j == 0 ? 0 : j == 1 ? 4 : 12;
    if (t >= T[2 * j] && t < T[2 * j + 1]) {
      float D = T[2 * j + 1] - T[2 * j], u = (t - T[2 * j]) / D, w = 1.0 - u;
      vec3 p0 = B[c].xyz, p1 = B[c + 1].xyz, p2 = B[c + 2].xyz, p3 = B[c + 3].xyz;
      p = w * w * w * p0 + 3.0 * w * w * u * p1 + 3.0 * w * u * u * p2 + u * u * u * p3;
      v = (3.0 * w * w * (p1 - p0) + 6.0 * w * u * (p2 - p1) + 3.0 * u * u * (p3 - p2)) / D;
      return;
    }
    if (t >= T[2 * j + 1]) last = j;
  }
  if (last < 0) { v = 3.0 * (B[1].xyz - B[0].xyz) / (T[1] - T[0]); p = B[0].xyz + v * (t - T[0]); return; }
  int e = last == 0 ? 0 : last == 1 ? 4 : 12; float D = T[2 * last + 1] - T[2 * last];
  v = 3.0 * (B[e + 3].xyz - B[e + 2].xyz) / D; p = B[e + 3].xyz + v * (t - T[2 * last + 1]);
}
float sm(float a, float b, float x) { float u = clamp((x - a) / (b - a), 0.0, 1.0); return u * u * (3.0 - 2.0 * u); }
float trim(float seed, float t, float a, float b) {
  float f1 = 0.35 + 0.55 * fract(seed * a), f2 = 0.35 + 0.55 * fract(seed * b + 0.5), s1 = fract(seed * 13.7), s2 = fract(seed * 29.3);
  return 0.6 * sin(TAU * (f1 * t + s1 + a)) + 0.8 * sin(TAU * (f2 * t + s2 + b));
}
float rollEnv(float T, float t) {
  if (t < T || T >= FAR) return 0.0;
  float u = t - T;
  return u < 0.25 ? sm(0.0, 0.25, u) : u < 0.4 ? 1.0 : 1.0 - sm(0.4, 0.7, u);
}
vec3 pt(int i, int r) { return texelFetch(uPose, ivec2(i, r), 0).xyz; }
/* point i of the bird's 46, posed (its frame: forward, left, up; spans) */
vec3 posed(int i) {
  vec3 bt = mix(pt(i, gR0), pt(i, gR1), gW), gt = mix(pt(i, gKr + 64), pt(i, gRt), gAt);
  return mix(mix(mix(bt, gt, gG), pt(i, gKr + 65), gFl), pt(i, gKr + 66), gBk);
}
/* the near wing's feathers (010-plan.js's flFeather, line for line, in the bird's own frame): the arm's surface at s
   (root 0 .. the hand's ring 1), chord c (leading 0 .. trailing 1), h of the ring's thickness */
vec3 armAt(int sd, float sv, float c, float h) {
  float qq = clamp(sv * 2.0, 0.0, 1.999), kk = floor(qq), u = qq - kk; int a = 12 * sd + 4 * int(kk), b = a + 4;
  vec3 L = mix(posed(FL_RING[a]), posed(FL_RING[b]), u), T = mix(posed(FL_RING[a + 2]), posed(FL_RING[b + 2]), u);
  vec3 U = mix(posed(FL_RING[a + 1]), posed(FL_RING[b + 1]), u), D = mix(posed(FL_RING[a + 3]), posed(FL_RING[b + 3]), u);
  return L + (T - L) * c + h * (U - D);
}
/* the body (010-plan.js's flBody, line for line): part b as 4 corners in root chords from the root's leading point */
vec3 bpt(float x, float rr, float ph) { return vec3(x, rr * cos(ph), rr * sin(ph)); }
void bodyPart(int b, float fl, out vec3 P[4]) {
  const float BA[4] = float[4](0.0, 0.35, 0.75, 1.0), BR[4] = float[4](0.7, 1.0, 0.8, 0.35), R = 0.9, PI3 = 1.0471976, PI6 = 0.5235988;
  if (b < 18) { int sg = b / 6, k = b - 6 * sg; P[0] = bpt(1.5 - 5.5 * BA[sg], R * BR[sg], float(k) * PI3 + PI6); P[1] = bpt(1.5 - 5.5 * BA[sg], R * BR[sg], float(k + 1) * PI3 + PI6);
    P[2] = bpt(1.5 - 5.5 * BA[sg + 1], R * BR[sg + 1], float(k + 1) * PI3 + PI6); P[3] = bpt(1.5 - 5.5 * BA[sg + 1], R * BR[sg + 1], float(k) * PI3 + PI6); }
  else if (b < 24) { int kh = b - 18; P[0] = bpt(1.5, R * 0.7, float(kh) * PI3 + PI6); P[1] = bpt(1.5, R * 0.7, float(kh + 1) * PI3 + PI6); P[2] = bpt(2.5, R * 0.25, float(kh + 1) * PI3 + PI6); P[3] = bpt(2.5, R * 0.25, float(kh) * PI3 + PI6); }
  else if (b < 34) {
    float th = (4.0 + 56.0 * fl) * DEG, ps = -th + 2.0 * th * (float(b - 24) + 0.5) / 10.0, wb = 0.2 + 0.08 * fl, wt = 0.3 + 0.1 * fl;
    vec3 d = vec3(-cos(ps), sin(ps), -0.17), pp = vec3(sin(ps), cos(ps), 0.0), B0 = vec3(-4.0, 0.25 * ps, -0.1 * R), T = B0 + 3.2 * d;
    P[0] = B0 - wb * pp; P[1] = B0 + wb * pp; P[2] = T + wt * pp; P[3] = T - wt * pp;
    float ct = cos(gTw), stw = sin(gTw); for (int j = 0; j < 4; j++) P[j] = vec3(P[j].x, P[j].y * ct - P[j].z * stw, P[j].y * stw + P[j].z * ct);   // (twisted with the turn)
  } else { float sgn = b == 34 ? 1.0 : -1.0, zt = -0.3 * R, zb = zt - 1.7 * fl; P[0] = vec3(-2.0, sgn * 0.5 - 0.17, zt); P[1] = vec3(-2.0, sgn * 0.5 + 0.17, zt); P[2] = vec3(-2.0, sgn * 0.5 + 0.17, zb); P[3] = vec3(-2.0, sgn * 0.5 - 0.17, zb); }
}
void feather(int q, out vec3 c[4]) {
  gSm = false;
  if (q >= 2 * FL_QW) {   // (the body: its frame from the root ring's points)
    vec3 P0 = posed(0), fw = P0 - posed(2), up = posed(1) - posed(3); float cr = max(length(fw), 1e-9); fw /= cr; up /= max(length(up), 1e-9);
    vec3 lf = cross(up, fw), BP[4]; int bq = q - 2 * FL_QW; bodyPart(bq, gHe ? gFl : 0.0, BP);   // (the tail's fan and the feet: the hero's flare alone)
    for (int j = 0; j < 4; j++) c[j] = P0 + cr * (BP[j].x * fw + BP[j].y * lf + BP[j].z * up);
    gSm = bq < 24;   // (the spindle and the head: each corner's normal its own radial, so the body is shaded smooth, never a column of facets)
    if (gSm) for (int j = 0; j < 4; j++) { float rr = length(BP[j].yz); vec3 nb = rr > 1e-6 ? vec3(0.0, BP[j].yz / rr) : vec3(1.0, 0.0, 0.0); gN[j] = nb.y * lf + nb.z * up; }
    return;
  }
  int sd = q >= FL_QW ? 1 : 0, f = q - sd * FL_QW, row = 0, base = 0;
  while (row < 4 && f >= base + int(FL_ARM[9 * row]) * int(FL_ARM[9 * row + 8])) { base += int(FL_ARM[9 * row]) * int(FL_ARM[9 * row + 8]); row++; }
  if (row < 4) {
    int o = 9 * row, np = int(FL_ARM[o + 8]), ip = f - base, pg = ip % np, i = ip / np; float n = FL_ARM[o], off = FL_ARM[o + 7], gj1 = fract(float(i) * 0.6180339), gj2 = fract(float(i) * 0.7548777 + 0.3);
    float s0 = (float(i) + 0.5 + off + (row > 0 ? 0.0 : 0.6 * (gj1 - 0.5))) / (n + off), hw = FL_ARM[o + 3] / (n + off);   // (the secondaries spaced irregularly, each its own length, the tips rounded)
    float tp = 0.02, ce = FL_ARM[o + 2] + (row > 0 ? 0.0 : 0.1 * (gj2 - 0.5) + 0.1 * float((i & 1) * 2 - 1));
    float cl = FL_ARM[o + 1] - (row == 3 ? 0.16 * sin(3.14159265 * min(1.0, s0)) + 0.05 * float(i & 1) : 0.0);   // (the lesser coverts bowed forward, scalloped)
    float A0 = float(pg) / float(np), A1 = float(pg + 1) / float(np), bn = row == 0 && np > 1 ? 0.4 * hw : 0.0;
    A0 = 1.0 - (1.0 - A0) * (1.0 - A0); A1 = 1.0 - (1.0 - A1) * (1.0 - A1);   // (short pieces toward the tip: the end rounded off to a point)
    float ch0 = cl + (ce - cl) * A0, ch1 = cl + (ce - cl) * A1, sw0 = FL_ARM[o + 6] * A0 + bn * A0 * A0, sw1 = FL_ARM[o + 6] * A1 + bn * A1 * A1;
    float h0 = FL_ARM[o + 4] + FL_ARM[o + 5] * A0, h1 = FL_ARM[o + 4] + FL_ARM[o + 5] * A1, wd0 = hw * (tp + (1.0 - tp) * sqrt(1.0 - A0 * A0 * A0 * A0)), wd1 = hw * (tp + (1.0 - tp) * sqrt(1.0 - A1 * A1 * A1 * A1));
    c[0] = armAt(sd, s0 - wd0 + sw0, ch0, h0); c[1] = armAt(sd, s0 + wd0 + sw0, ch0, h0); c[2] = armAt(sd, s0 + wd1 + sw1, ch1, h1); c[3] = armAt(sd, s0 - wd1 + sw1, ch1, h1);
    return;
  }
  f -= base;
  int r2 = 12 * sd + 8, ol = 5 * sd;
  vec3 L2 = posed(FL_RING[r2]), T2 = posed(FL_RING[r2 + 2]), lf = posed(FL_RING[r2 + 1]) - posed(FL_RING[r2 + 3]);
  if (f < FL_NPRI * FL_PSEG) {   // a primary, in FL_PSEG pieces, curled back toward its tip
    int pg = f % FL_PSEG; f = f / FL_PSEG;
    float ff = float(f), qo = 0.95 * ff / float(FL_NPRI - 1) * 4.0, cb = 0.08 + 0.75 * ff / float(FL_NPRI - 1), hp = 0.55 - 0.04 * ff, tw = 0.12 + 0.2 * gFl, A0 = float(pg) / float(FL_PSEG), A1 = float(pg + 1) / float(FL_PSEG);
    int jj = min(3, int(floor(qo))); float u2 = qo - float(jj);
    vec3 o0 = posed(FL_OL[ol + jj]), o1 = posed(FL_OL[ol + jj + 1]), tp = mix(o0, o1, u2), tg = o1 - o0, bs = L2 + (T2 - L2) * cb, ex = tp + (0.08 + 0.07 * (fract(ff * 0.7548777) - 0.5)) * (tp - bs);   // (graded)
    vec3 c0 = bs + (ex - bs) * A0 + 0.25 * (T2 - L2) * A0 * A0 + (hp + 0.2 * A0) * lf, c1 = bs + (ex - bs) * A1 + 0.25 * (T2 - L2) * A1 * A1 + (hp + 0.2 * A1) * lf;
    vec3 w0 = (0.05 * (T2 - L2) * (1.0 - A0) + tw * tg * A0) * (pg == 2 ? 0.6 : 1.0), w1 = (0.05 * (T2 - L2) * (1.0 - A1) + tw * tg * A1) * (pg == 1 ? 0.6 : pg == FL_PSEG - 1 ? 0.03 : 1.0);   // (emarginated; the tip a point)
    c[0] = c0 - w0; c[1] = c0 + w0; c[2] = c1 + w1; c[3] = c1 - w1;
    return;
  }
  f -= FL_NPRI * FL_PSEG;   // a primary covert
  float a0 = float(f) / float(FL_NPC), a1 = (float(f) + 1.2) / float(FL_NPC), hc = 0.9 - 0.05 * float(f);
  vec3 tip = posed(FL_OL[ol]), o2 = posed(FL_OL[ol + 2]);
  for (int j = 0; j < 4; j++) {
    float aa = j == 0 ? a0 : j == 1 ? a1 : 0.5 * (a0 + a1) + (j == 2 ? 0.004 : -0.004), cc = j < 2 ? -0.05 - 0.14 * sin(3.14159265 * min(1.0, aa)) - 0.04 * float(f & 1) : 0.45, hh = j < 2 ? hc : hc + 0.1;   // (bowed forward, scalloped)
    vec3 Lc = L2 + (T2 - L2) * cc;
    c[j] = Lc + ((tip + (o2 - tip) * cc) - Lc) * aa + hh * lf;
  }
}
vec3 lin(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 edge(vec2 a, vec2 b, float sg) {
  vec2 n = sg * vec2(a.y - b.y, b.x - a.x);
  float l = length(n);
  n = l > 1e-6 ? n / l : vec2(0.0);
  return vec3(n, -dot(n, a));
}
void none() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vE0 = vE1 = vE2 = vCol = vColS = vec3(0.0); vB = 0; vSm = 0; }
void main() {
  int id = int(aId);
  for (int k = 0; k < 17; k++) B[k] = texelFetch(uBird, ivec2(k, id), 0);
  float t = uFT.x, tw = uFT.y;
  int tri = gl_VertexID / 3, kc = gl_VertexID - 3 * tri;
  if (t < B[6].w || t > B[11].z) { none(); return; }
  int kind = int(B[4].w + 0.5); bool slot = kind != 0;
  /* its way, its attitude */
  vec3 p, v, pa, va, pb, vb; path(t, p, v); path(t + BH, pa, va); path(t - BH, pb, vb);
  vec3 ac = (va - vb) / (2.0 * BH);
  float vh2 = v.x * v.x + v.z * v.z, psiDot = vh2 > 1e-6 ? (v.z * ac.x - v.x * ac.z) / vh2 : 0.0;
  float seed = B[10].w, sp = B[5].w; bool hero = B[11].w >= 1.0;
  float phi = clamp(atan(sqrt(vh2) * psiDot / G), -70.0 * DEG, 70.0 * DEG) + B[11].x * trim(seed, tw, 0.31, 0.77);
  float re = rollEnv(B[10].x, t); phi = (phi + (hero ? 0.0 : B[16].w)) * (1.0 - re) + B[10].y * re;   // (its steady bank; the wave's roll in its place)
  if (!hero && B[10].z < FAR && t > B[10].z) { float uw = min(1.0, (t - B[10].z) / 0.7); phi += 160.0 * DEG * 0.5 * (1.0 - cos(TAU * uw)); }
  float pk = B[9].y * sm(B[9].z, B[9].w, t) * (hero ? 1.0 - sm(B[10].z, B[10].z + 0.15, t) : 1.0);
  if (hero) pk += B[16].w * (1.0 - sm(B[9].z, B[9].w, t));   // (the hero's glide in: nose down till the flare)
  if (hero) phi *= 1.0 - sm(B[9].z, B[9].w, t) * (1.0 - sm(B[10].z, B[10].z + 0.15, t));   // (its flare level: no bank in the hold)
  vec3 vf = v;
  if (hero) { float hw = sm(B[9].z, B[9].w, t) * (1.0 - sm(B[10].z, B[10].z + 0.15, t)); if (hw > 0.0) { vec3 ph0, vh0; path(B[3].w, ph0, vh0); vf = mix(v, vh0, hw); } }   // (flared: held to its hold's heading)
  float bkw = B[15].w > 0.0 ? sm(B[9].z, B[9].w, t) * (1.0 - sm(B[14].w, B[15].w, t)) : 0.0;   // (the brake's weight)
  vec3 f = normalize(vf);
  if (bkw > 0.0) { float ya = B[16].x * bkw; f = vec3(f.x * cos(ya) + f.z * sin(ya), f.y, -f.x * sin(ya) + f.z * cos(ya)); }   // (braking: yawed off the view)
  gTw = B[16].z * bkw;
  vec3 l = vec3(-f.z, 0.0, f.x); l /= max(length(l), 1e-6);
  vec3 u = cross(l, f);
  float cp = cos(pk), spk = sin(pk), cb = cos(phi), sb = sin(phi);
  vec3 f2 = f * cp + u * spk, u2 = u * cp - f * spk, L2 = l * cb + u2 * sb, U2 = u2 * cb - l * sb;
  float tb = B[16].y * bkw;
  if (tb != 0.0) { float ct = cos(tb), st = sin(tb);   // (the bank of the brake: rolled about its level heading, the nose-up body leaning)
    f2 = f2 * ct + cross(f, f2) * st + f * dot(f, f2) * (1.0 - ct); L2 = L2 * ct + cross(f, L2) * st + f * dot(f, L2) * (1.0 - ct); U2 = U2 * ct + cross(f, U2) * st + f * dot(f, U2) * (1.0 - ct); }
  if (B[7].w <= 1.0) p += sp * vec3(0.3 * sin(TAU * (0.13 * t + seed)), 0.15 * sin(TAU * (0.17 * t + 2.0 * seed)), 0.3 * sin(TAU * (0.11 * t + 3.0 * seed)));   // (a flock bird's slow wander)
  /* its wing: the beat (wall time), the glide's share, the arm's trim, the flare */
  float ph = fract(B[8].y + B[8].x * tw), g = 0.0, bp = B[8].z;
  if (bp > 0.0) { float ub = fract(tw / bp + seed * 7.1), fs = B[8].w, rr = min(0.3, 0.15 / bp); g = sm(fs, fs + rr, ub) * (1.0 - sm(1.0 - rr, 1.0, ub)); }
  g = max(g, sm(B[9].x, B[9].x + 0.15, t));
  if (B[10].x < FAR) g = max(g, sm(B[10].x - 0.15, B[10].x, t) * (1.0 - sm(B[10].x + 0.7, B[10].x + 0.85, t)));
  float tr = B[11].y * trim(seed, tw, 0.53, 0.19), fl = B[11].w * sm(B[9].z, B[9].w, t) * (hero ? 1.0 - sm(B[10].z, B[10].z + 0.15, t) : 1.0);
  float fr = ph * 64.0, r0f = floor(fr); gW = fr - r0f; gKr = kind * 67; gR0 = gKr + int(r0f); gR1 = gKr + int(mod(r0f + 1.0, 64.0)); gRt = gKr + (tr >= 0.0 ? 0 : 32); gAt = abs(tr); gG = g; gFl = fl; gBk = bkw; gHe = hero;
  /* the three corners (topology by kind; past its 58, a near bird's feathers: 4 a feather, its two vanes; any other's
     body, 2 a quad), seen */
  vec3 oc[3], on[3]; int facet, bnd; gSm = false;
  if (tri < FL_NT) {
    for (int k = 0; k < 3; k++) oc[k] = posed(slot ? FL_TRI1[3 * tri + k] : FL_TRI0[3 * tri + k]);
    facet = slot ? FL_TF1[tri] : FL_TF0[tri]; bnd = slot ? FL_BND1[tri] : FL_BND0[tri];
  } else if (B[7].w < 3.5 || tri - FL_NT >= 8 * FL_QW) {   // (the body, 2 triangles a quad (a feathered bird's: 4 slots a quad, the last 2 none); a bare wing at a distance draws as a glyph)
    int ft = tri - FL_NT, fq, h2;
    if (B[7].w < 3.5) { fq = 2 * FL_QW + ft / 2; h2 = ft - 2 * (ft / 2); } else { fq = ft / 4; h2 = ft - 4 * fq; if (h2 > 1) { none(); return; } }
    vec3 c4[4]; feather(fq, c4);
    oc[0] = c4[0]; oc[1] = h2 == 0 ? c4[1] : c4[2]; oc[2] = h2 == 0 ? c4[2] : c4[3];
    if (gSm) { on[0] = gN[0]; on[1] = h2 == 0 ? gN[1] : gN[2]; on[2] = h2 == 0 ? gN[2] : gN[3]; }
    facet = gSm ? 30 + 4 * FL_QW : 30 + 2 * fq + h2; bnd = h2 == 0 ? 3 : 6;   // (smooth: one facet, one tone step, the body's)
  } else {
    int ft = tri - FL_NT, fq = ft / 4, fv = ft - 4 * fq; vec3 c4[4]; feather(fq, c4);
    vec3 nf = cross(c4[2] - c4[0], c4[3] - c4[1]); nf /= max(length(nf), 1e-9);
    vec3 e = 0.5 * (c4[0] + c4[1]) + 0.12 * length(c4[1] - c4[0]) * nf, h = 0.5 * (c4[3] + c4[2]) + 0.12 * length(c4[2] - c4[3]) * nf;   // (its shaft's ends, raised: the vanes at their own angles)
    if (fv == 0) { oc[0] = c4[0]; oc[1] = e; oc[2] = h; } else if (fv == 1) { oc[0] = c4[0]; oc[1] = h; oc[2] = c4[3]; }
    else if (fv == 2) { oc[0] = e; oc[1] = c4[1]; oc[2] = c4[2]; } else { oc[0] = e; oc[1] = c4[2]; oc[2] = h; }
    facet = 30 + 2 * fq + (fv < 2 ? 0 : 1); bnd = fv == 0 ? 1 : fv == 1 ? 6 : fv == 2 ? 3 : 2;
  }
  vec3 q[3]; vec2 s[3];
  for (int k = 0; k < 3; k++) {
    vec3 o = oc[k];
    vec3 X = p + sp * (o.x * f2 + o.y * L2 + o.z * U2) - uEye;
    q[k] = vec3(dot(X, uCr), dot(X, uCu), dot(X, uCf));
    s[k] = uOut * 0.5 + uOut * 0.5 * q[k].xy / (max(q[k].z, ZN) * uTan);   // (a corner nearer than ZN seen as if ZN off along its own offset: no cut, no pop)
  }
  if (max(q[0].z, max(q[1].z, q[2].z)) < ZN) { none(); return; }
  /* its tone, flat: the ink birds' path (the air, the grade, the night's floor, the facet's step), then the page's
     light by its distance (0.6 m / d)^2 on the side facing the eye, clamped at the paper */
  vec3 n = cross(q[1] - q[0], q[2] - q[0]), c = q[0]; if (length(q[1]) < length(c)) c = q[1]; if (length(q[2]) < length(c)) c = q[2];   // (its nearest corner: a long triangle's tone where it is near the eye)
  float d = length(c), fc = abs(dot(n, c)) / max(length(n) * d, 1e-9);
  vec3 B0 = vec3(0.0); float A0 = 1.0;
  if (uGr.w > 0.0) { vec3 rd = uLW * (c.x * uCr + c.y * uCu + c.z * uCf) / d; B0 = atmos(vec3(0.0), rd, d); A0 = atmos(vec3(1.0), rd, d).g - B0.g; }
  vec3 col = birdTone(gradeOut(A0 * uLt.rgb + B0), uLt.w, facet);
  float Gp = (0.36 / (d * d)) * fc;
  vCol = min(enc(lin(col) + Gp * lin(PAPER)), PAPER * (1.0 - 0.1 * (0.2 + 0.5 * fract(float(facet) * 0.618034) + 0.3 * (1.0 - fc)) * sm(uFold.x, uFold.y, min(q[0].z, min(q[1].z, q[2].z))) * (1.0 - sm(1.5, 3.0, d))));   // (a near wing keeps its folds, darker only, from 3 m in; none in the hold: by its least depth)
  vB = bnd; vSm = gSm ? 1 : 0; vColS = vCol;
  if (gSm) {   // (this corner's own facing and distance, its normal turned as the bird is: the light at the eye shades the body smooth)
    vec3 nW = on[kc].x * f2 + on[kc].y * L2 + on[kc].z * U2, nq = vec3(dot(nW, uCr), dot(nW, uCu), dot(nW, uCf));
    float dk = max(length(q[kc]), 1e-6), fk = abs(dot(nq, q[kc])) / (max(length(nq), 1e-9) * dk), Gk = (0.36 / (dk * dk)) * fk;
    vColS = min(enc(lin(col) + Gk * lin(PAPER)), PAPER * (1.0 - 0.1 * (0.2 + 0.5 * fract(float(facet) * 0.618034) + 0.3 * (1.0 - fk)) * sm(uFold.x, uFold.y, min(q[0].z, min(q[1].z, q[2].z))) * (1.0 - sm(1.5, 3.0, dk))));
  }
  float A = (s[1].x - s[0].x) * (s[2].y - s[0].y) - (s[1].y - s[0].y) * (s[2].x - s[0].x), sg = A < 0.0 ? -1.0 : 1.0;
  vE0 = edge(s[0], s[1], sg); vE1 = edge(s[1], s[2], sg); vE2 = edge(s[2], s[0], sg);
  if (abs(A) < 1e-4) { none(); return; }
  /* this corner pushed out so both its edges move 1 px outward: n1.o = n2.o = -1 */
  vec2 P = s[kc];
  vec3 ea = kc == 0 ? vE2 : kc == 1 ? vE0 : vE1, eb = kc == 0 ? vE0 : kc == 1 ? vE1 : vE2;
  float det = ea.x * eb.y - ea.y * eb.x;
  vec2 o = abs(det) > 1e-3 ? vec2(-eb.y + ea.y, eb.x - ea.x) / det : -(ea.xy + eb.xy) * 0.5;
  float ol = length(o);
  if (ol > 4.0) o *= 4.0 / ol;
  P += o;
  gl_Position = vec4(P / uOut * 2.0 - 1.0, 0.0, 1.0);
}
