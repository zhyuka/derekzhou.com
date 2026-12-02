
vec3 shoulder(vec3 c) { float m = max(c.r, max(c.g, c.b)); const float K = 0.78; if (m <= K) return c;
  float mm = K + (1.0 - K) * (1.0 - exp(-(m - K) / (1.0 - K))); vec3 h = c * (mm / m); float over = clamp((m - 1.0) / 3.0, 0.0, 1.0); return mix(h, vec3(mm), over * 0.75); }
vec3 enc(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
vec3 gradeOut(vec3 c) { c *= uGr.x; c = uLift + c * uGain; float y = dot(c, LUM); c = max(mix(vec3(y), c, uGr.y), 0.0); return enc(clamp(shoulder(c), 0.0, 1.0)); }
/* the birds' last tone (the ink birds' and the flood's, one function): at night the paper keeps a light of its own, a
   floor (the glow's grey as encoded); each facet a fixed step of its own about it, +-6 % (the folded planes read as
   planes, not one flat grey; the hub's audit, 2026-11-30) */
vec3 birdTone(vec3 c, float floorEnc, int facet) {
  c = max(c, vec3(floorEnc));
  if (facet >= 0) c *= 1.0 + 0.06 * (2.0 * fract(float(facet) * 0.618034) - 1.0);
  return c;
}
