// the flood's vertex shader, its second half (after grade-glsl: the grade and the birds' last tone): its sums and main
const float ZN = 0.06, FAR = 1.0e8, BH = 0.15, G = 9.81, TAU = 6.2831853, DEG = 0.017453293;
vec4 B[17];
int gR0, gR1, gKr, gRt; float gW, gG, gAt;   // (the pose's rows and weights, set once a corner)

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
  return mix(bt, gt, gG);
}
vec3 edge(vec2 a, vec2 b, float sg) {
  vec2 n = sg * vec2(a.y - b.y, b.x - a.x);
  float l = length(n);
  n = l > 1e-6 ? n / l : vec2(0.0);
  return vec3(n, -dot(n, a));
}
void none() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vE0 = vE1 = vE2 = vCol = vec3(0.0); vB = 0; }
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
  float seed = B[10].w, sp = B[5].w;
  float phi = clamp(atan(sqrt(vh2) * psiDot / G), -70.0 * DEG, 70.0 * DEG) + B[11].x * trim(seed, tw, 0.31, 0.77);
  float re = rollEnv(B[10].x, t); phi = (phi + B[16].w) * (1.0 - re) + B[10].y * re;   // (its steady bank; the wave's roll in its place)
  if (B[10].z < FAR && t > B[10].z) { float uw = min(1.0, (t - B[10].z) / 0.7); phi += 160.0 * DEG * 0.5 * (1.0 - cos(TAU * uw)); }
  float pk = B[9].y * sm(B[9].z, B[9].w, t);
  vec3 f = normalize(v);
  vec3 l = vec3(-f.z, 0.0, f.x); l /= max(length(l), 1e-6);
  vec3 u = cross(l, f);
  float cp = cos(pk), spk = sin(pk), cb = cos(phi), sb = sin(phi);
  vec3 f2 = f * cp + u * spk, u2 = u * cp - f * spk, L2 = l * cb + u2 * sb, U2 = u2 * cb - l * sb;
  if (B[7].w <= 1.0) p += sp * vec3(0.3 * sin(TAU * (0.13 * t + seed)), 0.15 * sin(TAU * (0.17 * t + 2.0 * seed)), 0.3 * sin(TAU * (0.11 * t + 3.0 * seed)));   // (a flock bird's slow wander)
  /* its wing: the beat (wall time), the glide's share, the arm's trim */
  float ph = fract(B[8].y + B[8].x * tw), g = 0.0, bp = B[8].z;
  if (bp > 0.0) { float ub = fract(tw / bp + seed * 7.1), fs = B[8].w, rr = min(0.3, 0.15 / bp); g = sm(fs, fs + rr, ub) * (1.0 - sm(1.0 - rr, 1.0, ub)); }
  g = max(g, sm(B[9].x, B[9].x + 0.15, t));
  if (B[10].x < FAR) g = max(g, sm(B[10].x - 0.15, B[10].x, t) * (1.0 - sm(B[10].x + 0.7, B[10].x + 0.85, t)));
  float tr = B[11].y * trim(seed, tw, 0.53, 0.19);
  float fr = ph * 64.0, r0f = floor(fr); gW = fr - r0f; gKr = kind * 67; gR0 = gKr + int(r0f); gR1 = gKr + int(mod(r0f + 1.0, 64.0)); gRt = gKr + (tr >= 0.0 ? 0 : 32); gAt = abs(tr); gG = g;
  /* the three corners (topology by kind: the ink birds' M), seen */
  vec3 oc[3]; int facet, bnd;
  for (int k = 0; k < 3; k++) oc[k] = posed(slot ? FL_TRI1[3 * tri + k] : FL_TRI0[3 * tri + k]);
  facet = slot ? FL_TF1[tri] : FL_TF0[tri]; bnd = slot ? FL_BND1[tri] : FL_BND0[tri];
  vec3 q[3]; vec2 s[3];
  for (int k = 0; k < 3; k++) {
    vec3 o = oc[k];
    vec3 X = p + sp * (o.x * f2 + o.y * L2 + o.z * U2) - uEye;
    q[k] = vec3(dot(X, uCr), dot(X, uCu), dot(X, uCf));
    s[k] = uOut * 0.5 + uOut * 0.5 * q[k].xy / (max(q[k].z, ZN) * uTan);   // (a corner nearer than ZN seen as if ZN off along its own offset: no cut, no pop)
  }
  if (max(q[0].z, max(q[1].z, q[2].z)) < ZN) { none(); return; }
  /* its tone, flat: the ink birds' path (the air, the grade, the night's floor, the facet's step), at its nearest corner */
  vec3 c = q[0]; if (length(q[1]) < length(c)) c = q[1]; if (length(q[2]) < length(c)) c = q[2];
  float d = length(c);
  vec3 B0 = vec3(0.0); float A0 = 1.0;
  if (uGr.w > 0.0) { vec3 rd = uLW * (c.x * uCr + c.y * uCu + c.z * uCf) / d; B0 = atmos(vec3(0.0), rd, d); A0 = atmos(vec3(1.0), rd, d).g - B0.g; }
  vCol = birdTone(gradeOut(A0 * uLt.rgb + B0), uLt.w, facet);
  vB = bnd;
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
