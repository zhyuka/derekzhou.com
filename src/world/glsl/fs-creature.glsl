
uniform vec3 uCrL, uCrS, uCrE;
uniform float uCrA;
uniform float uCrF;
centroid in vec3 vW; centroid in vec3 vN; centroid in float vLit; centroid in float vGlow; out vec4 oC;
void main() {
  vec3 v = vW - uCam; float t = length(v); vec3 rd = v / t;
  vec3 n = normalize(vN); if (dot(n, rd) > 0.0) n = -n;
  float dif = clamp(dot(n, uSun) * 0.6 + 0.4, 0.0, 1.0);
  vec3 c = mix(uCrS, uCrL, dif) * (0.92 + 0.16 * vLit);
  c += uCrL * 0.35 * pow(max(dot(rd, uSun), 0.0), 12.0);
  if (uCrA > 0.5) {
    float rim = 1.0 - abs(dot(n, rd));
    oC = vec4(uCrE * vGlow * (0.35 + 0.9 * rim * rim) * (1.0 - fogAmt(rd, t)) * (1.0 - hazeAmt(rd, t)), 0.0);
    return;
  }
  c += uCrE * vGlow;
  oC = vec4(mix(atmos(c, rd, 1.0e5), atmos(c, rd, t), uCrF), zcode());
}