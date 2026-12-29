uniform vec3 uSun; uniform vec2 uCShK;
in vec2 vP; flat in vec4 vL;
out vec4 o;
void main() {
  vec3 d = vec3(vL.x - vP.x, vL.y, vL.z - vP.y);
  float tc = dot(d, uSun);
  if (tc <= 0.0) { o = vec4(1.0); return; }
  float r = sqrt(max(dot(d, d) - tc * tc, 0.0)), R = vL.w, pen = tc * uCShK.y;
  float rr = max(r - pen, 0.0), ch = 2.0 * sqrt(max(R * R - rr * rr, 0.0)) * (1.0 - smoothstep(R - pen, R + pen, r));
  o = vec4(vec3(exp(-uCShK.x * ch / 32.0)), 1.0);
}
