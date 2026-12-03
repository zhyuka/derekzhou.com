// the flood's paper: each triangle its flat tone (vs-flood; a body's spindle and head their corners' tones between them), premultiplied; the outline's edges box-filtered, the edges
// the form shares inside the bird hard (a pixel 1 px or more inside a bird is exactly its tone, alpha 1)
flat in vec3 vE0, vE1, vE2, vCol;
flat in int vB, vSm;
in vec3 vColS;
out vec4 oC;
float side(vec3 e, int outline) {
  float d = dot(e.xy, gl_FragCoord.xy) + e.z;
  return outline != 0 ? clamp(d + 0.5, 0.0, 1.0) : step(0.0, d);
}
void main() {
  float a = side(vE0, vB & 1) * side(vE1, vB & 2) * side(vE2, vB & 4);
  if (a <= 0.0) discard;
  oC = vec4((vSm != 0 ? vColS : vCol) * a, a);   // (a smooth part, its corners' tones between them)
}
