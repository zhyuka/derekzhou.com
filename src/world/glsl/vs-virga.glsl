layout(location = 0) in vec2 aQ;
uniform vec3 uGA;
uniform vec3 uGP[17];
uniform vec2 uGW;
out vec3 vW; out vec2 vQ; out float vA;
void main() {
  float s = aQ.x * 16.0; int i0 = min(int(floor(s)), 15); float f = s - float(i0);
  vec3 p = mix(uGP[i0], uGP[i0 + 1], f), t = normalize(uGP[i0 + 1] - uGP[i0]);
  vec3 w = uGA + p, e = w - uCam, sd = cross(t, e); float sl = length(sd);
  sd = sl > 1e-3 ? sd / sl : uCamR;
  float d = max(dot(e, uCamF), 1.0), px = 2.0 * d * uProj.x / uRes.x;
  float hw = uGW.x * (1.0 - 0.55 * aQ.x), hx = max(hw, 3.0 * px);
  vA = uGW.y * hw / hx;
  w += sd * hx * aQ.y; vW = w; vQ = aQ;
  gl_Position = uVP * vec4(eyeRel(w), 1.0);
}
