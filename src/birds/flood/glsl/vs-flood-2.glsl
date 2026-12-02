// the flood's vertex shader, its second half (after grade-glsl: the grade and the birds' last tone): its sums and main
const vec3 PAPER = vec3(253.0, 252.0, 247.0) / 255.0;
const float ZN = 0.06, FAR = 1.0e8, BH = 0.15, G = 9.81, TAU = 6.2831853, DEG = 0.017453293;
vec4 B[12];

void path(float t, out vec3 p, out vec3 v) {
  float t0 = B[0].w, t1 = B[1].w, t2 = B[2].w, t3 = B[3].w;
  if (t < t0 || (t >= t1 && t < t2) || t >= t3) {
    int b0, b1, bs; float tr, D;
    if (t < t0) { bs = 0; b0 = 0; b1 = 1; tr = t0; D = t1 - t0; }
    else if (t < t2) { bs = 3; b0 = 2; b1 = 3; tr = t1; D = t1 - t0; }
    else { bs = 7; b0 = 6; b1 = 7; tr = t3; D = t3 - t2; }
    v = 3.0 * (B[b1].xyz - B[b0].xyz) / D; p = B[bs].xyz + v * (t - tr);
    return;
  }
  int c = t < t1 ? 0 : 4; float D = t < t1 ? t1 - t0 : t3 - t2, u = (t - (t < t1 ? t0 : t2)) / D, w = 1.0 - u;
  vec3 p0 = B[c].xyz, p1 = B[c + 1].xyz, p2 = B[c + 2].xyz, p3 = B[c + 3].xyz;
  p = w * w * w * p0 + 3.0 * w * w * u * p1 + 3.0 * w * u * u * p2 + u * u * u * p3;
  v = (3.0 * w * w * (p1 - p0) + 6.0 * w * u * (p2 - p1) + 3.0 * u * u * (p3 - p2)) / D;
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
vec3 lin(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 edge(vec2 a, vec2 b, float sg) {
  vec2 n = sg * vec2(a.y - b.y, b.x - a.x);
  float l = length(n);
  n = l > 1e-6 ? n / l : vec2(0.0);
  return vec3(n, -dot(n, a));
}
void none() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vE0 = vE1 = vE2 = vCol = vec3(0.0); vB = 0; }
void main() {
  int id = int(aId);
  for (int k = 0; k < 12; k++) B[k] = texelFetch(uBird, ivec2(k, id), 0);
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
  float re = rollEnv(B[10].x, t); phi = phi * (1.0 - re) + B[10].y * re;
  if (!hero && B[10].z < FAR && t > B[10].z) { float uw = min(1.0, (t - B[10].z) / 0.7); phi += 160.0 * DEG * 0.5 * (1.0 - cos(TAU * uw)); }
  float pk = B[9].y * sm(B[9].z, B[9].w, t) * (hero ? 1.0 - sm(B[10].z, B[10].z + 0.15, t) : 1.0);
  if (hero) phi *= 1.0 - sm(B[9].z, B[9].w, t) * (1.0 - sm(B[10].z, B[10].z + 0.15, t));   // (its flare level: no bank in the hold)
  vec3 f = normalize(v), l = vec3(-f.z, 0.0, f.x); l /= max(length(l), 1e-6);
  vec3 u = cross(l, f);
  float cp = cos(pk), spk = sin(pk), cb = cos(phi), sb = sin(phi);
  vec3 f2 = f * cp + u * spk, u2 = u * cp - f * spk, L2 = l * cb + u2 * sb, U2 = u2 * cb - l * sb;
  if (B[7].w <= 1.0) p += sp * vec3(0.3 * sin(TAU * (0.13 * t + seed)), 0.15 * sin(TAU * (0.17 * t + 2.0 * seed)), 0.3 * sin(TAU * (0.11 * t + 3.0 * seed)));   // (a flock bird's slow wander)
  /* its wing: the beat (wall time), the glide's share, the arm's trim, the flare */
  float ph = fract(B[8].y + B[8].x * tw), g = 0.0, bp = B[8].z;
  if (bp > 0.0) { float ub = fract(tw / bp + seed * 7.1), fs = B[8].w, rr = min(0.3, 0.15 / bp); g = sm(fs, fs + rr, ub) * (1.0 - sm(1.0 - rr, 1.0, ub)); }
  g = max(g, sm(B[9].x, B[9].x + 0.15, t));
  if (B[10].x < FAR) g = max(g, sm(B[10].x - 0.15, B[10].x, t) * (1.0 - sm(B[10].x + 0.7, B[10].x + 0.85, t)));
  float tr = B[11].y * trim(seed, tw, 0.53, 0.19), fl = B[11].w * sm(B[9].z, B[9].w, t) * (hero ? 1.0 - sm(B[10].z, B[10].z + 0.15, t) : 1.0);
  float fr = ph * 64.0, r0f = floor(fr), w = fr - r0f; int kr = kind * 66, r0 = kr + int(r0f), r1 = kr + int(mod(r0f + 1.0, 64.0)), rt = kr + (tr >= 0.0 ? 0 : 32); float at = abs(tr);
  /* the three corners (topology by kind), seen */
  int vi[3];
  for (int k = 0; k < 3; k++) vi[k] = slot ? FL_TRI1[3 * tri + k] : FL_TRI0[3 * tri + k];
  vec3 q[3]; vec2 s[3];
  for (int k = 0; k < 3; k++) {
    vec3 bt = mix(pt(vi[k], r0), pt(vi[k], r1), w), gt = mix(pt(vi[k], kr + 64), pt(vi[k], rt), at), o = mix(bt, gt, g);
    o = mix(o, pt(vi[k], kr + 65), fl);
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
  int facet = slot ? FL_TF1[tri] : FL_TF0[tri];
  vec3 col = birdTone(gradeOut(A0 * uLt.rgb + B0), uLt.w, facet);
  float Gp = (0.36 / (d * d)) * fc;
  vCol = min(enc(lin(col) + Gp * lin(PAPER)), PAPER * (1.0 - 0.06 * fract(float(facet) * 0.618034) * sm(0.45, 0.9, d)));   // (a near wing keeps its folds, darker only; none in the hold: distance alone)
  vB = slot ? FL_BND1[tri] : FL_BND0[tri];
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
