
// the flood: one gull of the flock, a closed-form path over the frame's time (ms since the click), its pose from the
// table (46 points x 66 rows: 64 beat phases, the glide, the flare), seen from above or below (pitched 90 degrees: its M
// always read); its triangle's three corners posed here so the fragment's three edge equations come flat; the corner
// pushed out 1 device px for the outline's filter
layout(location = 0) in vec4 aA;   // the start, its place (device px, y down)
layout(location = 1) in vec4 aB;   // sMin, sLat (device px); t0 (ms); the glide from (ms)
layout(location = 2) in vec4 aC;   // the heading in flight, home (rad, 0 head up); the beat (Hz), its phase at 0
layout(location = 3) in vec4 aD;   // behind its place by (x, y) device px until the last HOME ms; its flight (ms); -
uniform vec2 uOut;                 // the canvas (device px)
uniform float uT;                  // ms since the click
uniform vec3 uEbb;                 // the ebb (Back): the name's centre (device px, y down), every bird pushed out from it by z
uniform highp sampler2D uPose;
flat out vec3 vE0, vE1, vE2;
flat out int vB;
const float COVER = 1400.0, TAU = 200.0, TURN = 400.0, HOME = 250.0, EASE = 0.3, PEAK = 1.0 / (1.0 - 0.5 * EASE);

vec2 corner(int vi, float r0, float r1, float w, float g, float h, vec2 c, float s) {
  vec3 v = mix(mix(texelFetch(uPose, ivec2(vi, int(r0)), 0).xyz, texelFetch(uPose, ivec2(vi, int(r1)), 0).xyz, w), texelFetch(uPose, ivec2(vi, 64), 0).xyz, g);
  vec2 q = vec2(-v.y, v.x);   // (seen from above: the span across, the body along)
  float ch = cos(h), sh = sin(h);
  return c + s * vec2(q.x * ch - q.y * sh, q.x * sh + q.y * ch);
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
  float u = clamp((T - aB.z) / max(aD.z, 1.0), 0.0, 1.0), x = (u - (1.0 - EASE)) / EASE;   // (its flight: aD.z ms)
  float e = x <= 0.0 ? PEAK * u : PEAK * (1.0 - EASE + EASE * (x - 0.5 * x * x));   // (even, then slowing over the last EASE)
  vec2 c = mix(aA.xy, aA.zw, e) + aD.xy * e * (1.0 - smoothstep(COVER - HOME, COVER, T));   // (off its place until the last HOME ms)
  c.y = uOut.y - c.y;   // (y up, as gl_FragCoord)
  if (uEbb.z > 0.0) { vec2 d = c - vec2(uEbb.x, uOut.y - uEbb.y); float l = length(d); c += (l > 1e-3 ? d / l : vec2(0.0, 1.0)) * uEbb.z; }   // (the hole from the name, by geometry)
  float s = max(aB.x, aB.y * exp2(-max(COVER - T, 0.0) / TAU));   // (nearer the eye: doubling no faster than every TAU ms)
  float h = mix(aC.x, aC.y, smoothstep(COVER - TURN, COVER, T)), g = smoothstep(aB.w, aB.w + 150.0, T);
  float f = fract(aC.w + aC.z * T / 1000.0) * 64.0, r0 = floor(f), r1 = mod(r0 + 1.0, 64.0), w = f - r0;
  vec2 p0 = corner(FL_TRI[3 * t], r0, r1, w, g, h, c, s);
  vec2 p1 = corner(FL_TRI[3 * t + 1], r0, r1, w, g, h, c, s);
  vec2 p2 = corner(FL_TRI[3 * t + 2], r0, r1, w, g, h, c, s);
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
