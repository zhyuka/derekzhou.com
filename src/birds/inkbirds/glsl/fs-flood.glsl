
// the flood's paper: flat #fdfcf7, premultiplied; the outline's edges box-filtered, the edges the form shares inside the
// bird hard (a pixel 1 px or more inside a bird is exactly the paper, alpha 1)
flat in vec3 vE0, vE1, vE2;
flat in int vB;
out vec4 oC;
const vec3 PAPER = vec3(253.0, 252.0, 247.0) / 255.0;
float side(vec3 e, int outline) {
  float d = dot(e.xy, gl_FragCoord.xy) + e.z;
  return outline != 0 ? clamp(d + 0.5, 0.0, 1.0) : step(0.0, d);
}
void main() {
  float a = side(vE0, vB & 1) * side(vE1, vB & 2) * side(vE2, vB & 4);
  if (a <= 0.0) discard;
  oC = vec4(PAPER * a, a);
}
