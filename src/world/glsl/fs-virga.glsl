uniform sampler2D uLinD;
in vec3 vW; in vec2 vQ; in float vA; out vec4 oC;
void main() {
  if (dot(vW - uCam, uCamF) > linFetch(uLinD, ivec2(gl_FragCoord.xy))) discard;
  float a = vA * exp(-2.2 * vQ.y * vQ.y) * smoothstep(0.0, 0.05, vQ.x) * (1.0 - smoothstep(0.45, 1.0, vQ.x));
  vec3 c = min(uClDeep, uClShade);
  oC = vec4(c * a, a);
}
