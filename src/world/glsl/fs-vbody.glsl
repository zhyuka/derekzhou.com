
uniform sampler3D uVol; uniform sampler2D uLinD; uniform vec3 uVC, uVH; uniform vec2 uVY;
uniform vec4 uVR;
uniform vec4 uVS;
uniform vec3 uKey;
uniform vec4 uVR2;
uniform float uVVox;
uniform vec3 uVO;
uniform vec2 uVK;
float segRamp(float s0, float s1, float bE) {
  float G0 = s0 >= 0.0 ? 0.0 : (s0 > -bE ? s0 * s0 / (2.0 * bE) : -s0 - 0.5 * bE), G1 = s1 >= 0.0 ? 0.0 : (s1 > -bE ? s1 * s1 / (2.0 * bE) : -s1 - 0.5 * bE), ds = s1 - s0;
  return abs(ds) < 1e-3 * bE ? clamp(-0.5 * (s0 + s1) / bE, 0.0, 1.0) : (G0 - G1) / ds;
}
in vec3 vW; out vec4 oC;
void main() {
  vec3 rd = normalize(vW - uCam), d0 = uCam - uVC;
  vec3 ro = vec3(uVY.x * d0.x - uVY.y * d0.z, d0.y, uVY.y * d0.x + uVY.x * d0.z), rl = vec3(uVY.x * rd.x - uVY.y * rd.z, rd.y, uVY.y * rd.x + uVY.x * rd.z);
  vec3 inv = 1.0 / rl, ta = (-uVH - ro) * inv, tb = (uVH - ro) * inv, t0 = min(ta, tb), t1 = max(ta, tb);
  float tn = max(max(max(t0.x, t0.y), t0.z), 0.0), tf = min(min(t1.x, t1.y), t1.z);
  float zs = linFetch(uLinD, ivec2(gl_FragCoord.xy)) / max(dot(rd, uCamF), 1e-3);
  tf = min(tf, zs);
  if (tf <= tn) discard;
  float cs = dot(rd, uKey), g = uClK.z;
  float P0 = mix(hgN(cs, g), hgN(cs, -0.25), 0.22), P1 = hgN(cs, g * 0.6), P2 = hgN(cs, g * 0.36);
  float vox = uVVox, band = uVS.y, amp = uVR.w;
  float dIn = max(vox * 0.75, band * 1.2), dEdge = max(band * 0.6, 1.0);
  float t = tn, pxA = 2.0 * uProj.y / uRes.y;
  vec3 acc = vec3(0.0); float T = 1.0, taken = 0.0, leaps = 0.0;
  vec3 sunL = vec3(uVY.x * uKey.x - uVY.y * uKey.z, uKey.y, uVY.y * uKey.x + uVY.x * uKey.z), nrm = vec3(0.0, 1.0, 0.0);
  float wrapL = 1.0, facing = 1.0; bool hit = false;
  float sP = 0.0, sBP = 0.0, ybP = -1e5, tP = -1.0, gP = 0.0, bP = 0.0, dP = 0.0, fP = 1.0; bool last = false;
  vec3 nOff = uVO; float texel = uVR.z / 32.0;
  for (int i = 0; i < 96; i++) {
    if (t > tf || last || taken >= uVR.y) break;
    if (t >= tf) { t = tf; last = true; }
    vec3 p = ro + rl * t;
    vec4 v = texture(uVol, p / (2.0 * uVH) + 0.5);
    float dE = max(dEdge, t * 0.012);
    float yb = uVR2.w - p.y - uVC.y;
    float s = max(max((0.5 - v.r) * uVS.x, p.y + uVC.y - uVS.z), yb);
    float sl = max(max((0.5 - v.a) * uVS.x * 2.0 - uVR2.x, p.y + uVC.y - uVS.z), yb) - amp;
    if ((sl > band || s > band + amp) && leaps < 32.0) {
      leaps += 1.0;
      vec3 fqL = (uVH - abs(p)) / uVH; float fzL = smoothstep(0.0, 0.07, min(min(fqL.x, fqL.y), fqL.z));
      if (uVS.w > 0.0) fzL *= smoothstep(uVS.w * 0.2, uVS.w, t);
      sP = s; sBP = s; ybP = yb; tP = t; gP = v.g; bP = v.b; dP = 0.0; fP = fzL;
      t += sl > band ? max(sl * 0.9, dE) : max((s - amp) * 0.6, dE); continue;
    }
    taken += 1.0;
    float mS = (tf - t) / max(uVR.y - taken + 1.0, 1.0);
    float sB = s;
    if (!hit) {
      hit = true;
      float tc = tP >= 0.0 && sBP > sB ? mix(tP, t, clamp((sBP - band - amp) / (sBP - sB), 0.0, 1.0)) : t;
      vec3 uv0 = (ro + rl * tc) / (2.0 * uVH) + 0.5, e = 1.2 / vec3(textureSize(uVol, 0)); vec2 kk = vec2(1.0, -1.0);
      vec3 gg = kk.xyy * texture(uVol, uv0 + kk.xyy * e).r + kk.yyx * texture(uVol, uv0 + kk.yyx * e).r + kk.yxy * texture(uVol, uv0 + kk.yxy * e).r + kk.xxx * texture(uVol, uv0 + kk.xxx * e).r;
      nrm = normalize(-gg / (2.0 * uVH) + vec3(0.0, 1e-6, 0.0));
      wrapL = clamp((dot(nrm, sunL) + 0.35) / 1.35, 0.0, 1.0); facing = 0.5 + 0.5 * nrm.y;
    }
    float lod = clamp(log2(max(max(2.0 * t * pxA, 0.5 * dE) * 32.0 / uVR.z, 1e-4)), 0.0, 5.0);
    float dn = textureLod(uN3, p / uVR.z + nOff, lod).g;
    s = max(s - (dn - 0.5) * amp * 2.0, yb);
    float dt = max(s > 0.0 ? max(dE, s * 0.5) : (s > -band ? dE : max(dIn, dE)), mS);
    vec3 fq = (uVH - abs(p)) / uVH; float fz = smoothstep(0.0, 0.07, min(min(fq.x, fq.y), fq.z));
    if (uVS.w > 0.0) fz *= smoothstep(uVS.w * 0.2, uVS.w, t);
    float cw = uVK.y > 0.5 ? smoothstep(150.0, 350.0, t) : 1.0, pf = uVK.y > 0.5 ? 0.0625 : 0.5;
    float bE = max(band * cw, mix(1.25, 2.0, cw) * t * pxA);
    if (tP >= 0.0) {
      float K = min(sBP, sB) - amp < 0.5 * bE && max(sBP, sB) + amp > -bE ? clamp(ceil((t - tP) / (pf * texel * exp2(lod))), 1.0, uVK.x) : 1.0;
      float dsum = 0.0, sa = sP;
      for (int k = 1; k < 48; k++) {
        if (float(k) >= K) break;
        float u = float(k) / K, sk = max(mix(sBP, sB, u) - (textureLod(uN3, (ro + rl * mix(tP, t, u)) / uVR.z + nOff, lod).g - 0.5) * amp * 2.0, mix(ybP, yb, u));
        dsum += segRamp(sa, sk, bE); sa = sk;
      }
      dsum += segRamp(sa, s, bE);
      float d = dsum / K * 0.5 * (fP + fz);
      float a = 1.0 - exp(-d * uVR.x * (t - tP));
      if (a > 0.0005) {
        float tl = (gP + v.g) * 12.0, sky = exp(-(bP + v.b) * 0.5 * 12.0 * 0.85), tM = 0.5 * (tP + t);
        float ms = exp(-tl) * P0 + 0.5 * exp(-tl * 0.45) * P1 + 0.25 * exp(-tl * 0.2) * P2;
        vec3 amb = mix(uClDeep, uClShade, sky * (0.7 + 0.3 * facing));
        amb = mix(amb, uClLit * 0.9, 0.38 * facing * facing * sky);
        float fk = 0.7 * (1.0 - smoothstep(0.35, 0.92, cs) * exp(-tl * 0.5));
        vec3 c = mix(amb, uClLit, (1.0 - exp(-ms * uClK2.y)) * (0.5 + 0.5 * sky) * mix(1.0, wrapL, fk)) + uClRim * exp(-tl * 1.5) * max(P0 - 1.2, 0.0) * 0.045 * uClK.w * (1.0 - dP);
        float nearK = max(uVS.w > 0.0 ? 0.55 * (1.0 - smoothstep(uVS.w * 0.3, uVS.w * 1.8, tM)) : 0.0, uVR2.z * 0.6 * (1.0 - smoothstep(30.0, 260.0, tM)));
        c = mix(c, uClLit, nearK);
        acc += T * a * c; T *= 1.0 - a;
        if (T < 0.015) { T = 0.0; break; }
      }
    }
    sP = s; sBP = sB; ybP = yb; tP = t; gP = v.g; bP = v.b; dP = clamp(-s / bE, 0.0, 1.0) * fz; fP = fz;
    t = min(t + dt, tf);
  }
  if (T > 0.996) discard;
  float al = 1.0 - T;
  float tB = tn + (tf - tn) * 0.25;
  vec3 c0 = acc / al, fl = atmos(0.5 * (uP[2].rgb + uP[0].rgb), normalize(vec3(rd.x, min(rd.y, 0.0), rd.z)), tB);
  vec3 col = atmos(c0, rd, tB); float lC = dot(col, vec3(0.2126, 0.7152, 0.0722)), lF = dot(fl, vec3(0.2126, 0.7152, 0.0722));
  col *= max(lF / max(lC, 1e-5), 1.0);
  oC = vec4(col * al, al) * smoothstep(0.0, 0.25, uVR2.y);
  if (oC.a < 0.0005) discard;
}