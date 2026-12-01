
// the flood: one gull of the flock, a closed-form path over the frame's time (ms since the click), its pose from the
// table (46 points x 66 rows: 64 beat phases, the glide, the flare), its triangle's three corners posed here so the
// fragment's three edge equations come flat; the corner pushed out 1 device px for the outline's filter
layout(location = 0) in vec4 aA;   // the centre at the start, at the end (device px, y down)
layout(location = 1) in vec4 aB;   // the span at the start, at the end (device px); t0, t1 (ms)
layout(location = 2) in vec4 aC;   // the heading at the start, at the end (rad, 0 head up); the pitch at the start, flared (rad)
layout(location = 3) in vec4 aD;   // the beat (Hz), its phase at 0; the glide from (ms); the flare from (ms). A beat < 0: the
                                   // front's (a settled bird): its way e = aD.y C + aD.z (1 - (1 - C)^4), gliding, flared home
uniform vec2 uOut;                 // the canvas (device px)
uniform float uT;                  // ms since the click
uniform vec3 uEbb;                 // the ebb (Back): the name's centre (device px, y down), every bird pushed out from it by z
uniform highp sampler2D uPose;
flat out vec3 vE0, vE1, vE2;
flat out int vB;

vec2 corner(int vi, float r0, float r1, float w, float P, float h, vec2 c, float s) {
  vec3 v = mix(texelFetch(uPose, ivec2(vi, int(r0)), 0).xyz, texelFetch(uPose, ivec2(vi, int(r1)), 0).xyz, w);
  vec2 q = vec2(-v.y, v.x * sin(P) + v.z * cos(P));
  float ch = cos(h), sh = sin(h);
  return c + s * vec2(q.x * ch - q.y * sh, q.x * sh + q.y * ch);
}
// the cover curve, a cubic through (0.825, 0.12) and (0.575, 1): the share of the window that is paper at x of the cover's time
float bez(float x) {
  if (x <= 0.0) return 0.0;
  if (x >= 1.0) return 1.0;
  float a = 0.0, b = 1.0, u = x;
  for (int i = 0; i < 20; i++) {
    u = 0.5 * (a + b);
    float bx = 3.0 * (1.0 - u) * (1.0 - u) * u * 0.825 + 3.0 * (1.0 - u) * u * u * 0.575 + u * u * u;
    if (bx < x) a = u; else b = u;
  }
  return 3.0 * (1.0 - u) * (1.0 - u) * u * 0.12 + 3.0 * (1.0 - u) * u * u + u * u * u;
}
vec3 edge(vec2 a, vec2 b, float sg) {
  vec2 n = sg * vec2(a.y - b.y, b.x - a.x);
  float l = length(n);
  n = l > 1e-6 ? n / l : vec2(0.0);
  return vec3(n, -dot(n, a));
}
void main() {
  int t = gl_VertexID / 3, k = gl_VertexID - 3 * t;
  float T = uT;
  vB = FL_BND[t];
  if (T < aB.z) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vE0 = vE1 = vE2 = vec3(0.0); return; }
  bool front = aD.x < 0.0;
  float u = clamp((T - aB.z) / max(aB.w - aB.z, 1.0), 0.0, 1.0), C = bez(T / aB.w), e = front ? clamp(aD.y * C + aD.z * (1.0 - pow(1.0 - C, 4.0)), 0.0, 1.0) : 1.0 - (1.0 - u) * (1.0 - u);
  vec2 c = mix(aA.xy, aA.zw, e);
  c.y = uOut.y - c.y;   // (y up, as gl_FragCoord)
  if (uEbb.z > 0.0) { vec2 d = c - vec2(uEbb.x, uOut.y - uEbb.y); float l = length(d); c += (l > 1e-3 ? d / l : vec2(0.0, 1.0)) * uEbb.z; }   // (the hole from the name, by geometry)
  float s = aB.x * pow(aB.y / aB.x, e);
  float fl = front ? smoothstep(0.7, 1.0, e) : smoothstep(aD.w, aD.w + 260.0, T);
  float h = mix(aC.x, aC.y, fl), P = mix(aC.z, aC.w, fl);
  float r0, r1, w;
  if (front || T >= aD.z || aD.x == 0.0) { r0 = 64.0; r1 = 65.0; w = fl; }   // (gliding, then the flare)
  else { float f = fract(aD.y + aD.x * T / 1000.0) * 64.0; r0 = floor(f); r1 = mod(r0 + 1.0, 64.0); w = f - r0; }
  vec2 p0 = corner(FL_TRI[3 * t], r0, r1, w, P, h, c, s);
  vec2 p1 = corner(FL_TRI[3 * t + 1], r0, r1, w, P, h, c, s);
  vec2 p2 = corner(FL_TRI[3 * t + 2], r0, r1, w, P, h, c, s);
  float A = (p1.x - p0.x) * (p2.y - p0.y) - (p1.y - p0.y) * (p2.x - p0.x), sg = A < 0.0 ? -1.0 : 1.0;
  vE0 = edge(p0, p1, sg); vE1 = edge(p1, p2, sg); vE2 = edge(p2, p0, sg);
  if (abs(A) < 1e-4) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  // this corner pushed out so both its edges move 1 px outward: n1.o = n2.o = -1
  vec2 p = k == 0 ? p0 : k == 1 ? p1 : p2;
  vec3 ea = k == 0 ? vE2 : k == 1 ? vE0 : vE1, eb = k == 0 ? vE0 : k == 1 ? vE1 : vE2;
  float det = ea.x * eb.y - ea.y * eb.x;
  vec2 o = abs(det) > 1e-3 ? vec2(-eb.y + ea.y, eb.x - ea.x) / det : -(ea.xy + eb.xy) * 0.5;
  float ol = length(o);
  if (ol > 4.0) o *= 4.0 / ol;
  p += o;
  gl_Position = vec4(p / uOut * 2.0 - 1.0, 0.0, 1.0);
}
