
uniform sampler2D uScene, uCloud, uBloom, uShaft, uLinD, uDepth, uSceneH;
uniform mat4 uHVP; uniform vec4 uHC;
uniform float uStb;
uniform float uLay;
const float CLZ = 8000.0;
uniform vec4 uSc;
uniform vec4 uClS;
uniform vec4 uBlK;
uniform vec4 uShK;
uniform vec3 uShC; uniform vec3 uLift, uGain;
uniform vec2 uOut;
uniform vec4 uCeil;
uniform vec4 uMoon;
uniform vec4 uMi;
out vec4 oC;
vec3 shoulder(vec3 c) { float m = max(c.r, max(c.g, c.b)); const float K = 0.78; if (m <= K) return c;
  float mm = K + (1.0 - K) * (1.0 - exp(-(m - K) / (1.0 - K))); vec3 h = c * (mm / m); float over = clamp((m - 1.0) / 3.0, 0.0, 1.0); return mix(h, vec3(mm), over * 0.75); }
vec3 enc(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
float lumi(vec3 c) { return dot(c, LUMA); }
float lumaA(vec3 c) { float l = dot(c, LUMA); return l / (1.0 + l); }
vec2 SC0, SC1;
vec3 sc(vec2 q) { return texture(uScene, clamp(q, SC0, SC1)).rgb; }
vec3 fxaa(vec2 q) {
  vec2 rc = 1.0 / vec2(textureSize(uScene, 0));
  SC0 = rc * 0.5; SC1 = uSc.xy - rc * 0.5;
  vec3 cM = sc(q);
  float lNW = lumaA(sc(q + vec2(-0.5, -0.5) * rc)), lNE = lumaA(sc(q + vec2(0.5, -0.5) * rc));
  float lSW = lumaA(sc(q + vec2(-0.5, 0.5) * rc)), lSE = lumaA(sc(q + vec2(0.5, 0.5) * rc)), lM = lumaA(cM);
  float lo = min(lM, min(min(lNW, lNE), min(lSW, lSE))), hi = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
  if (hi - lo < max(0.02, hi * 0.12)) return cM;
  vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
  float red = max((lNW + lNE + lSW + lSE) * 0.03125, 1.0 / 128.0), rmin = 1.0 / (min(abs(dir.x), abs(dir.y)) + red);
  dir = clamp(dir * rmin, -6.0, 6.0) * rc;
  vec3 a = 0.5 * (sc(q - dir / 6.0) + sc(q + dir / 6.0));
  vec3 b = a * 0.5 + 0.25 * (sc(q - dir * 0.5) + sc(q + dir * 0.5));
  float lb = lumaA(b);
  return (lb < lo || lb > hi) ? a : b;
}
vec2 lim(sampler2D s, vec2 drawn) { return drawn - 0.5 / vec2(textureSize(s, 0)); }
float zc(float z) { return z >= 5.9e4 ? 1.0 : 0.5 + 0.5 * clamp(log2(max(z, 1.0)) / 16.0, 0.0, 1.0); }
void main() {
  vec2 px = gl_FragCoord.xy, uv = px / uOut;
  vec3 c = vec3(0.0); int n = int(uSc.z);
  if (n > 1) { for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) { if (i >= n || j >= n) continue; c += texelFetch(uScene, ivec2(floor(px) * uSc.z) + ivec2(i, j), 0).rgb; } c /= uSc.z * uSc.z; }
  else if (uSc.w > 0.5) c = fxaa(uv * uSc.xy);
  else c = texture(uScene, uv * uSc.xy).rgb;
  vec4 cl = vec4(0.0);
  bool lay = false; vec3 cLay = vec3(0.0);
  float dz = texelFetch(uDepth, min(ivec2(floor(uv * uSc.xy * vec2(textureSize(uDepth, 0)))), textureSize(uDepth, 0) - 1), 0).r;
  float zl = dz >= 1.0 ? 6.0e4 : 2.0 * uProj.z * uProj.w / (uProj.w + uProj.z - (dz * 2.0 - 1.0) * (uProj.w - uProj.z));
  vec3 cR = c;
  if (uStb > 0.5 && uHC.w > 0.5 && n <= 1) {
    ivec2 ssz0 = textureSize(uScene, 0), ip0 = min(ivec2(floor(uv * uSc.xy * vec2(ssz0))), ssz0 - 1);
    float A0 = texelFetch(uScene, ip0, 0).a;
    if (A0 >= 0.5) {
      vec3 mn = c, mx = c; float aLo3 = A0, aHi3 = A0;
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { if (i == 0 && j == 0) continue; vec4 q = texelFetch(uScene, clamp(ip0 + ivec2(i, j), ivec2(0), ssz0 - 1), 0); mn = min(mn, q.rgb); mx = max(mx, q.rgb); aLo3 = min(aLo3, q.a); aHi3 = max(aHi3, q.a); }
      bool rim = aLo3 >= 0.5 && aHi3 - aLo3 > 0.02;
      if ((A0 < 0.999 && zl < 5.0e4) || rim) {
        vec2 nd0 = px / uOut * 2.0 - 1.0; vec3 rv0 = uCamF + uCamR * nd0.x * uProj.x + uCamU * nd0.y * uProj.y;
        vec4 hq0 = uHVP * vec4(uCam - uHC.xyz + rv0 * zl, 1.0);
        if (hq0.w > 1.0 && abs(hq0.x) < hq0.w * 0.998 && abs(hq0.y) < hq0.w * 0.998) {
          vec4 hs0 = texture(uSceneH, (hq0.xy / hq0.w * 0.5 + 0.5) * uSc.xy);
          if ((A0 < 0.999 && abs(hs0.a - zc(hq0.w)) < 0.008) || (rim && hs0.a >= 0.5)) c = 0.5 * c + 0.5 * clamp(hs0.rgb, mn, mx);
        }
      }
    }
  }
  {
    vec2 hp = uv * uClS.zw - 0.5, f = fract(hp); ivec2 h0 = ivec2(floor(hp));
    vec2 tsz = vec2(textureSize(uCloud, 0)), b0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, b1 = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0, b3 = f * f * f / 6.0, b2 = 1.0 - b0 - b1 - b3;
    vec2 g0 = b0 + b1, g1 = b2 + b3, o0 = (vec2(h0) + 0.5 - 1.0 + b1 / g0) / tsz, o1 = (vec2(h0) + 0.5 + 1.0 + b3 / g1) / tsz, lm = lim(uCloud, uClS.xy);
    vec4 tA = texture(uCloud, min(o0, lm)), tB = texture(uCloud, min(vec2(o1.x, o0.y), lm)), tC = texture(uCloud, min(vec2(o0.x, o1.y), lm)), tD = texture(uCloud, min(o1, lm));
    vec4 cS; { vec2 w0c = f * (-0.5 + f * (1.0 - 0.5 * f)), w1c = 1.0 + f * f * (-2.5 + 1.5 * f), w2c = f * (0.5 + f * (2.0 - 1.5 * f)), w3c = f * f * (-0.5 + 0.5 * f);
      ivec2 qm = ivec2(uClS.zw) - 1;
      vec4 p11 = texelFetch(uCloud, clamp(h0, ivec2(0), qm), 0), p21 = texelFetch(uCloud, clamp(h0 + ivec2(1, 0), ivec2(0), qm), 0);
      vec4 p12 = texelFetch(uCloud, clamp(h0 + ivec2(0, 1), ivec2(0), qm), 0), p22 = texelFetch(uCloud, clamp(h0 + ivec2(1, 1), ivec2(0), qm), 0);
      vec4 mn4 = min(min(p11, p21), min(p12, p22)), mx4 = max(max(p11, p21), max(p12, p22));
      if (all(equal(mn4, mx4))) cS = p11;
      else { vec4 s4 = vec4(0.0);
        for (int j = 0; j < 4; j++) { float wy = j == 0 ? w0c.y : (j == 1 ? w1c.y : (j == 2 ? w2c.y : w3c.y));
          for (int i = 0; i < 4; i++) { float wx = i == 0 ? w0c.x : (i == 1 ? w1c.x : (i == 2 ? w2c.x : w3c.x));
            vec4 q4 = j == 1 && i == 1 ? p11 : j == 1 && i == 2 ? p21 : j == 2 && i == 1 ? p12 : j == 2 && i == 2 ? p22 : texelFetch(uCloud, clamp(h0 + ivec2(i - 1, j - 1), ivec2(0), qm), 0);
            s4 += q4 * (wx * wy); } }
        cS = clamp(s4, mn4, mx4); } }
    cl = cS;
    float km = 0.0;
    if (km < 0.999 && max(max(tA.a, tB.a), max(tC.a, tD.a)) > 0.002) {
      vec4 c2 = vec4(0.0); float ws = 0.0, zb = 0.0, zlc = min(zl, CLZ); float zq4[4];
      ivec2 qmax = ivec2(uClS.zw) - 1;
      for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) {
        ivec2 q = clamp(h0 + ivec2(i, j), ivec2(0), qmax);
        float zq = min(linFetch(uLinD, q), CLZ), bw = (i == 0 ? 1.0 - f.x : f.x) * (j == 0 ? 1.0 - f.y : f.y);
        vec4 cq = texelFetch(uCloud, q, 0);
        float w = bw * (1.0 / (1e-3 + abs(zq - zlc) / max(zlc, 1.0) * 40.0)) + 1e-5;
        c2 += cq * w; ws += w; zb += zq * bw; zq4[j * 2 + i] = zq;
      }
      float ev = abs(zb - zlc) / max(zlc, 1.0);
      if (ev < 0.2) {
        float gx = 0.5 * (zq4[1] - zq4[0] + zq4[3] - zq4[2]), gy = 0.5 * (zq4[2] - zq4[0] + zq4[3] - zq4[1]), zc = 0.25 * (zq4[0] + zq4[1] + zq4[2] + zq4[3]);
        for (int j = -1; j <= 2; j++) for (int i = -1; i <= 2; i++) {
          if (i >= 0 && i <= 1 && j >= 0 && j <= 1) continue;
          float zo = min(linFetch(uLinD, clamp(h0 + ivec2(i, j), ivec2(0), qmax)), CLZ), zp = zc + gx * (float(i) - 0.5) + gy * (float(j) - 0.5);
          ev = max(ev, abs(zo - zp) / max(min(zo, max(zp, 1.0)), 1.0));
        }
      }
      vec4 cW = c2 / ws;
      float zcp = zc(zl);
      if (zcp > zc(max(max(zq4[0], zq4[1]), max(zq4[2], zq4[3]))) + 0.02 && km < 0.001) {
        vec4 sO = vec4(0.0); float wO = 0.0;
        for (int j = -1; j <= 2; j++) for (int i = -1; i <= 2; i++) {
          ivec2 qo = clamp(h0 + ivec2(i, j), ivec2(0), qmax);
          if (abs(zc(linFetch(uLinD, qo)) - zcp) < 0.01) { vec2 dq = vec2(float(i), float(j)) - f; float wb = 1.0 / (0.25 + dot(dq, dq)); sO += texelFetch(uCloud, qo, 0) * wb; wO += wb; }
        }
        if (wO > 1e-6) cW = sO / wO;
      }
      cl = mix(cS, cW, smoothstep(0.05, 0.2, ev) * (1.0 - km));
    }
    if (uLay > 0.5 && uMi.w > 0.5 && n <= 1 && km < 0.001 && max(max(tA.a, tB.a), max(tC.a, tD.a)) > 0.002) {
      ivec2 ssz = textureSize(uScene, 0), ip = min(ivec2(floor(uv * uSc.xy * vec2(ssz))), ssz - 1);
      float A = texelFetch(uScene, ip, 0).a;
      if (A >= 0.5 && abs(A - zc(zl)) > 0.003) {
        ivec2 qmax = ivec2(uClS.zw) - 1; float cn = 2.0, cf = -1.0; float cq[16];
        for (int j = -1; j <= 2; j++) for (int i = -1; i <= 2; i++) { float k = zc(linFetch(uLinD, clamp(h0 + ivec2(i, j), ivec2(0), qmax))); cq[(j + 1) * 4 + i + 1] = k; cn = min(cn, k); }
        float zs = zc(zl), dbest = 1e9;
        if (zs > cn + 0.02) cf = zs;
        else for (int j = -1; j <= 2; j++) for (int i = -1; i <= 2; i++) { float k = cq[(j + 1) * 4 + i + 1]; vec2 dq = vec2(float(i), float(j)) - f; float dd = dot(dq, dq); if (k > cn + 0.02 && dd < dbest) { dbest = dd; cf = k; } }
        if (cf - cn > 0.02 && cn < zc(CLZ) && A > cn + 0.002 && A < cf + 0.002) {
          float cov = clamp((cf - A) / (cf - cn), 0.0, 1.0);
          vec4 sN = vec4(0.0), sF = vec4(0.0); float wN = 0.0, wF = 0.0;
          for (int j = -1; j <= 2; j++) for (int i = -1; i <= 2; i++) {
            float k = cq[(j + 1) * 4 + i + 1]; vec2 dq = vec2(float(i), float(j)) - f; float wb = 1.0 / (0.25 + dot(dq, dq));
            vec4 cv = texelFetch(uCloud, clamp(h0 + ivec2(i, j), ivec2(0), qmax), 0);
            if (k < cn + 0.01) { sN += cv * wb; wN += wb; }
            if (abs(k - cf) < 0.01) { sF += cv * wb; wF += wb; }
          }
          vec4 clN = sN / wN, clF = wF > 1e-6 ? sF / wF : cS;
          vec3 rE = cR, bE = cR; float aLo = 2.0, aHi = -1.0;
          for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
            vec4 sp = texelFetch(uScene, clamp(ip + ivec2(i, j), ivec2(0), ssz - 1), 0);
            if (sp.a >= 0.5 && sp.a < aLo) { aLo = sp.a; rE = sp.rgb; }
            if (sp.a > aHi) { aHi = sp.a; bE = sp.rgb; }
          }
          vec3 cc = cR;
          if (uHC.w > 0.5) {
            vec2 nd = px / uOut * 2.0 - 1.0; vec3 rv = uCamF + uCamR * nd.x * uProj.x + uCamU * nd.y * uProj.y;
            vec4 hq = uHVP * vec4(uCam - uHC.xyz + rv * exp2((cn - 0.5) * 32.0), 1.0);
            if (hq.w > 1e-3 && abs(hq.x) < hq.w && abs(hq.y) < hq.w) {
              vec4 hs = texelFetch(uSceneH, clamp(ivec2(floor((hq.xy / hq.w * 0.5 + 0.5) * uSc.xy * vec2(ssz))), ivec2(0), ssz - 1), 0);
              if (hs.a >= 0.5) { cov = 0.5 * cov + 0.5 * clamp((cf - hs.a) / (cf - cn), 0.0, 1.0); cc = 0.5 * cR + 0.5 * clamp(hs.rgb, min(rE, bE), max(rE, bE)); }
            }
          }
          vec3 dl = cc - (cov * rE + (1.0 - cov) * bE); rE = max(rE + dl, 0.0); bE = max(bE + dl, 0.0);
          cLay = cov * (min(rE, vec3(1.0 + 3.0 * (1.0 - clN.a))) * (1.0 - clN.a) + clN.rgb) + (1.0 - cov) * (min(bE, vec3(1.0 + 3.0 * (1.0 - clF.a))) * (1.0 - clF.a) + clF.rgb);
          cl = mix(clF, clN, cov); lay = true;
        }
      }
    }
  }
  c = lay ? cLay : min(c, vec3(1.0 + 3.0 * (1.0 - cl.a))) * (1.0 - cl.a) + cl.rgb;
  c += texture(uBloom, min(uv * uBlK.zw, lim(uBloom, uBlK.zw))).rgb * uBlK.x;
  c += texture(uShaft, min(uv * uShK.xy, lim(uShaft, uShK.xy))).rgb * uShC * uBlK.y * smoothstep(150.0, 2500.0, zl) * (1.0 - 0.7 * cl.a);
  c *= uShK.z;
  c = uLift + c * uGain;
  float y0 = lumi(c); c = max(mix(vec3(y0), c, uShK.w), 0.0);
  c = shoulder(c);
  if (uCeil.x < 1.5) {
    vec3 lms = pow(max(vec3(dot(c, vec3(0.4122214708, 0.5363325363, 0.0514459929)), dot(c, vec3(0.2119034982, 0.6806995451, 0.1073969566)), dot(c, vec3(0.0883024619, 0.2817188376, 0.6299787005))), vec3(0.0)), vec3(1.0 / 3.0));
    float cz = uCeil.x, mf = dot(uMoon.xyz, uCamF);
    if (uCeil.z > 0.0 && uMoon.w > 0.0 && mf > 0.1) {
      vec2 mq = (px / uOut * 2.0 - 1.0) * uProj.xy - vec2(dot(uMoon.xyz, uCamR), dot(uMoon.xyz, uCamU)) / mf;
      float e = max(1.6 * degrees(atan(uProj.y)) / uOut.y, 0.04);
      cz += uCeil.z * (1.0 - smoothstep(uCeil.w - e, uCeil.w + e, degrees(atan(length(mq))))) * (1.0 - cl.a) * step(5.9e4, zl);
    }
    float Lk = dot(lms, vec3(0.2104542553, 0.7936177850, -0.0040720468)), Kc = cz - uCeil.y;
    if (Lk > Kc) c *= pow((Kc + uCeil.y * (1.0 - exp(-(Lk - Kc) / uCeil.y))) / Lk, 3.0);
  }
  c = clamp(c, 0.0, 1.0);
  vec3 s = enc(clamp(c, 0.0, 1.0));
  s += (fract(dot(px, vec2(0.7548776662, 0.5698402910))) - 0.5) / 255.0;
  oC = vec4(s, 1.0);
}