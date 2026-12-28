
uniform vec4 uSunD;
uniform int uZs;
#ifdef PLAIN_LOOPS
#define UZS 0
#else
#define UZS uZs
#endif
uniform vec4 uHi;
uniform vec3 uHiC;
uniform vec4 uHiP;
uniform vec4 uDeck;
uniform vec4 uMoon;
uniform vec4 uAnvF;
uniform vec4 uAnv;
uniform vec4 uHalo;
uniform vec3 uMoonC, uMoonG;
uniform vec4 uNight;
uniform vec4 uPurp;
uniform vec4 uSunB;
uniform vec4 uGal, uGalC;
uniform mat3 uSkyF;
uniform vec4 uVen;
uniform vec4 uJup;
uniform vec4 uCom, uComT;
uniform vec4 uStarM;
uniform vec4 uMetH, uMetT;
uniform vec3 uMetC;
uniform vec4 uAur;
uniform vec4 uAurB;
out vec4 oC;
const float SKYTAU = 6.2831853;
const float HI_H = 7000.0, HIF_W = 12000.0;
const float AIRGLOW_Y = 0.004;
const float STC = 0.04;
const float MOON_PHASE = 15.0;
const float ANV_FK = 0.02 / 0.8966;
const float ANV_K = 0.05;
vec3 anvilAt(vec3 rd) {
  float D = uAnv.y, phi = atan(rd.x, rd.z) - uAnv.x;
  phi = atan(sin(phi), cos(phi));
  if (abs(phi) > 0.7 || rd.y < -0.01) return vec3(0.0);
  float x = D * tan(phi), z = D * rd.y / max(sqrt(1.0 - rd.y * rd.y), 1e-3) + D * D / 14866.0;
  float lump = (textureLod(uN3, vec3(z / 36.0, x / 68.0, 0.43), 0.0).a - 0.5) * 2.4;
  float wc = 3.2 + 0.18 * z + lump, col = (1.0 - smoothstep(wc - 0.7, wc + 0.7, abs(x - 0.35 * z))) * smoothstep(0.5, 1.5, z) * (1.0 - smoothstep(10.2, 11.2, z));
  float ta = clamp((z - 9.4) / 2.6, 0.0, 1.0), sa = ta * ta * (3.0 - 2.0 * ta), sl = 26.0 * 6.0 * ta * (1.0 - ta) / 2.6;
  float wa = 5.0 + 19.0 * sa + lump, anv = (1.0 - smoothstep(-0.6, 0.6, (abs(x - 4.0 - 7.0 * sa) - wa) / sqrt(1.0 + sl * sl))) * smoothstep(9.2, 10.2, z) * (1.0 - smoothstep(12.0, 12.7, z - 0.9 * exp(-pow((x - 3.5) / 4.0, 2.0))));
  float m = max(col, anv);
  float ps = uAnv.x - uAnv.w, dc = radians(-uAnv.z) - D / 6371.0 * cos(ps), hs = dc > 0.0 ? 6371.0 * (1.0 / cos(dc) - 1.0) : 0.0;
  float lit = smoothstep(hs - 0.5, hs + 0.5, z);
  float fl = uAnvF.x > 0.0 ? exp(-((x - uAnvF.y) * (x - uAnvF.y) + (z - uAnvF.z) * (z - uAnvF.z)) / (uAnvF.w * uAnvF.w)) * uAnvF.x : 0.0;
  return vec3(m, m * lit, m * fl);
}
const float HALO_N = 1.31;
float haloDev(float n) { return degrees(2.0 * asin(clamp(n * 0.5, -1.0, 1.0))) - 60.0; }
vec3 haloAt(vec3 rd) {
  float th = degrees(acos(clamp(dot(rd, uMoon.xyz), -1.0, 1.0))), r0 = haloDev(HALO_N);
  if (th > 40.0) return vec3(0.0);
  float ring = smoothstep(r0 - 0.35, r0 + 0.25, th) * exp(-max(th - r0 - 0.25, 0.0) / 2.6);
  float me = asin(clamp(uMoon.y, -1.0, 1.0)), se = sin(me), np = sqrt(HALO_N * HALO_N - se * se) / max(cos(me), 0.2), dp = radians(haloDev(np));
  float ea = asin(clamp(rd.y, -1.0, 1.0)), da = atan(rd.x, rd.z) - atan(uMoon.x, uMoon.z);
  da = atan(sin(da), cos(da));
  float off = abs(da) - dp, dog = smoothstep(-radians(0.5), radians(0.15), off) * exp(-max(off, 0.0) / radians(1.6)) * exp(-pow((ea - me) / radians(0.9), 2.0));
  vec3 warm = mix(vec3(1.0, 0.8, 0.66), vec3(1.0), smoothstep(r0, r0 + 1.4, th));
  vec3 warmD = mix(vec3(1.0, 0.8, 0.66), vec3(1.0), smoothstep(-radians(0.2), radians(1.2), off));
  return (warm * ring + warmD * dog * 1.6) * uHalo.y;
}
const float PURP_KC = 0.45;
float purpL(vec3 c) {
  vec3 m = pow(max(vec3(dot(c, vec3(0.4122214708, 0.5363325363, 0.0514459929)), dot(c, vec3(0.2119034982, 0.6806995451, 0.1073969566)), dot(c, vec3(0.0883024619, 0.2817188376, 0.6299787005))), vec3(0.0)), vec3(1.0 / 3.0));
  return dot(m, vec3(0.2104542553, 0.7936177850, -0.0040720468));
}
const float PURP_K = 0.03;
const float GAL_E = 24.0;
float galVis(vec3 d) {
  if (uGalC.w <= 0.0) return 0.0;
  float lat = abs(degrees(asin(clamp(dot(d, uGal.xyz), -1.0, 1.0)))), e = mix(-1.5, GAL_E, uGalC.w);
  return 1.0 - smoothstep(e - 1.5, e + 1.5, lat);
}
#ifdef SKY_PH2
float galAlong(float ld) { return 0.25 + 0.28 * (1.0 + cos(radians(ld))) + 0.27 * exp(-pow((ld + 40.0) / 35.0, 2.0)); }
float galBand(float ld, float bd) { float w = 4.5 + 1.5 * cos(radians(ld)); return exp(-bd * bd / (2.0 * w * w)) * galAlong(ld); }
float galCore(float ld, float bd) { return exp(-ld * ld / 1181.0) * exp(-bd * bd / 164.0) * (1.0 - 0.75 * exp(-bd * bd / 2.88)); }
float galRift(float ld, float bd) { return smoothstep(-55.0, -45.0, ld) * (1.0 - smoothstep(75.0, 85.0, ld)) * exp(-pow((bd - 1.2 * sin(radians(ld * 2.5)) - 0.6 * sin(radians(ld * 6.1) + 1.0)) / 2.2, 2.0)); }
float galCoal(float ld, float bd) { return exp(-pow((ld + 57.2) / 3.5, 2.0) - pow((bd - 0.4) / 2.5, 2.0)); }
float galLMC(float ld, float bd) { float x = (ld + 79.5) * 0.8396, y = bd + 32.9; return 0.3 * exp(-0.5 * (x * x / 7.29 + y * y / 5.29)) + 0.2 * exp(-0.5 * (x * x / 9.0 + y * y / 0.81)); }
float galSMC(float ld, float bd) { float x = (ld + 57.2) * 0.7157, y = bd + 44.3; return 0.18 * exp(-0.5 * (x * x / 1.69 + y * y / 0.64)) + 0.08 * exp(-0.5 * (x * x / 4.84 + y * y / 1.96)); }
float galM31(float ld, float bd) { float x = (ld - 121.2) * 0.9298, y = bd + 21.6; return 0.2 * exp(-0.5 * (x * x / 0.64 + y * y / 0.0625)); }
vec3 galaxyAt(vec3 rd, float e) {
  vec3 P = uGal.xyz, C = uGalC.xyz;
  float b = dot(rd, P), l = atan(dot(rd, cross(P, C)), dot(rd, C)), u = l / SKYTAU, ld = degrees(l), bd = degrees(asin(clamp(b, -1.0, 1.0)));
  float n = n3v(vec3(u * 7.0, b * 3.15, 0.13)).b * 0.45 + n3v(vec3(u * 21.0, b * 9.9, 0.71)).a * 0.35 + n3v(vec3(u * 62.0, b * 29.7, 0.29)).a * 0.2;
  vec4 nr = n3v(vec3(u * 13.0, b * 5.6, 0.37)), nw = n3v(vec3(u * 31.0, b * 14.0, 0.61));
  float brk = 0.45 + 0.55 * smoothstep(0.3, 0.7, nr.b * 0.6 + nw.a * 0.4), bo = 3.0 * (nr.a - 0.5) + 1.2 * (nw.b - 0.5);
  float dark = (1.0 - 0.8 * galRift(ld, bd - bo) * brk) * (1.0 - 0.85 * galCoal(ld, bd)), clouds = (galLMC(ld, bd) + galSMC(ld, bd) + galM31(ld, bd)) * (0.7 + 0.6 * n);
  return (vec3(0.9, 0.86, 0.8) * (galBand(ld, bd) * (0.25 + 1.1 * n * n) + clouds) + vec3(1.0, 0.85, 0.65) * galCore(ld, bd) * 1.3) * dark * uGal.w * 0.075 * smoothstep(1.0, 12.0, e) * galVis(rd);
}
vec3 auroraSheet(float el, float cp, float sp, float D, float f0, float bk, float rk, float pa) {
  float rho = D / cp, y = 0.0, yd = 0.0, ys = 0.0, b = 0.0;
  for (int i = 0; i < 3; i++) {
    float s = rho * sp, w = SKYTAU * s / 170.0 + f0 * 3.0;
    b = bk * smoothstep(uAurB.y - 15.0, uAurB.y + 15.0, s);
    float cw = abs(cos(el) * (cp - ys * sp)) / sqrt(1.0 + ys * ys), fa = min(mix(3.0, 9.0, b) * smoothstep(8.0, 16.0, 40.0 * cw / max(rho * pa, 1e-4)), 2.0 * cp / max(abs(sp), 1e-3));
    float a1 = SKYTAU * s / 500.0 + 0.0038 * uT + f0 * 7.0, a2 = SKYTAU * s / 40.0 - 0.157 * uT + f0 * 13.0 + 1.3 * sin(w);
    y = 15.0 * sin(a1) + fa * sin(a2);
    ys = 15.0 * SKYTAU / 500.0 * cos(a1);
    yd = ys + fa * (SKYTAU / 40.0 + 1.3 * SKYTAU / 170.0 * cos(w)) * cos(a2);
    rho = (D + y) / cp;
  }
  float ee = el + rho / 6371.0;
  if (ee >= 1.5) return vec3(0.0);
  float h = 6371.0 * (cos(el) / cos(ee) - 1.0), s = rho * sp;
  float cps = abs(cos(el) * (cp - yd * sp)) / sqrt(1.0 + yd * yd), cpr = abs(cos(el) * (cp - ys * sp)) / sqrt(1.0 + ys * ys);
  float ry = mix(0.12, smoothstep(0.45, 0.9, textureLod(uN3, vec3(s / 48.0 + uT / 48.0, 0.5 + s / 113.0, 0.19 + f0 + s / 271.0), 0.0).a), smoothstep(3.0, 6.0, 6.0 * cpr / max(rho * pa, 1e-4)));
  float g = smoothstep(103.0, 109.0, h) * exp(-max(h - 109.0, 0.0) / mix(15.0, mix(35.0, 70.0, b), ry)) * (0.75 + 0.5 * ry) * (1.0 + 0.5 * b);
  float r = rk * smoothstep(180.0, 230.0, h) * exp(-max(h - 230.0, 0.0) / 60.0) * 0.2 * (1.0 + 1.5 * bk * smoothstep(uAurB.y + 0.18 * D - 15.0, uAurB.y + 0.18 * D + 15.0, s));
  float pk = b * smoothstep(95.0, 100.0, h) * (1.0 - smoothstep(104.0, 110.0, h)) * 0.7;
  float eo = inversesqrt(cps * cps + 0.11);
  return (vec3(0.225, 1.5, 0.18) * g * eo + vec3(0.9, 0.1, 0.06) * r * min(1.0 / max(cpr, 1e-3), 1.2) + vec3(0.9, 0.2, 0.45) * pk * eo) * 0.08;
}
vec3 auroraAt(vec3 rd, float e) {
  if (uAur.x <= 0.0) return vec3(0.0);
  float eb = radians(mix(-5.735, mix(6.17, 9.51, uAurB.x), uAur.x));
  float D = 6371.0 * (acos(cos(eb) / (1.0 + 105.0 / 6371.0)) - eb);
  float phi = atan(rd.x, rd.z) - uAur.y, cp = cos(phi), sp = sin(phi);
  if (cp < 0.05) return vec3(0.0);
  float el = asin(clamp(rd.y, -1.0, 1.0)), pa = 2.0 * atan(uProj.y) / uRes.y;
  vec3 c = auroraSheet(el, cp, sp, D, uAur.z, uAurB.w, 1.0, pa);
  if (uAurB.z > 0.0) c += 0.6 * auroraSheet(el, cp, sp, D + uAurB.z, uAur.z + 0.37, 0.0, 0.0, pa);
  float yl = dot(c, LUMA);
  c *= yl > 1e-6 ? 0.10 * (1.0 - exp(-yl / 0.10)) / yl : 1.0;
  return c * uAur.w * smoothstep(0.5, 2.5, e);
}
#endif
const float STF = 1.1083;
float starErf(float x) { float x2 = x * x; return sign(x) * sqrt(1.0 - exp(-x2 * (1.2732395 + 0.147 * x2) / (1.0 + 0.147 * x2))); }
float starBox(float d, float sg) { float k = 0.70710678 / sg; return 0.5 * (starErf((d + 0.5) * k) - starErf((d - 0.5) * k)); }
vec3 sd0(float jb, float ib, float n) { float se = (jb + 0.5) * STC, sa = (ib + 0.5) / n * SKYTAU - PI; return vec3(sin(sa) * cos(se), sin(se), cos(sa) * cos(se)); }
float starMag(float b) { return 6.2 - 4.0 * log(b / 0.07) / log(10.0); }
const float EXT_V = 0.15; const vec3 EXT_K = EXT_V * vec3(0.07, 0.11, 0.20) / 0.11;
float airmass(float y) { float h = max(degrees(asin(clamp(y, 0.0, 1.0))), 0.0); return 1.0 / (sin(radians(h)) + 0.50572 * pow(h + 6.07995, -1.6364)); }
vec3 extTint(vec3 col, float X) { vec3 e = col * exp2(-0.4 * 3.3219281 * (EXT_K - EXT_V) * max(X - 1.0, 0.0)); return e * (dot(col, LUMA) / max(dot(e, LUMA), 1e-6)); }
float nightLim(vec3 c) { float y = max(dot(c, LUMA), 1e-4); return min(uStarM.x - uStarM.w * 2.5 * log(max(y / max(uStarM.y, 1e-4), 1.0)) / log(10.0), 7.9 - uStarM.w * 2.5 * log(max(y / 0.016, 1.0)) / log(10.0)); }
float nightShow(float m, float ml) { return clamp((ml - m) / 0.5, 0.0, 1.0); }
const float MLIM_K = 0.3834, SKY_DARK_V = 21.8;
float moonLim(vec3 rd) {
  if (uMoon.w <= 0.0) return 0.0;
  float m = -12.73 + 0.026 * MOON_PHASE + 4e-9 * pow(MOON_PHASE, 4.0), I = pow(10.0, -0.4 * (m + 16.57));
  float cr = clamp(dot(rd, uMoon.xyz), -1.0, 1.0), rho = degrees(acos(cr));
  float f = pow(10.0, 5.36) * (1.06 + cr * cr) + pow(10.0, 6.15 - rho / 40.0);
  float zo = clamp(rd.y, 0.0, 1.0), zm = clamp(uMoon.y, 0.0, 1.0), Xo = inversesqrt(1.0 - 0.96 * (1.0 - zo * zo)), Xm = inversesqrt(1.0 - 0.96 * (1.0 - zm * zm));
  float Bm = f * I * pow(10.0, -0.4 * EXT_V * Xm) * (1.0 - pow(10.0, -0.4 * EXT_V * Xo));
  float B0 = 34.08 * exp(20.7233 - 0.92104 * SKY_DARK_V) * pow(10.0, -0.4 * EXT_V * (Xo - 1.0)) * Xo;
  return -MLIM_K * 2.5 * log(1.0 + uMoon.w * Bm / B0) / log(10.0);
}
vec3 starTint(float b, float u) {
  vec3 t = u < 0.36 ? vec3(0.868, 1.0161, 1.2295) : (u < 0.62 ? vec3(1.0552, 1.0025, 0.8129) : (u < 0.9 ? vec3(1.2240, 0.9621, 0.7145) : vec3(1.3002, 0.9344, 0.7663)));
  return mix(vec3(0.92, 0.94, 1.0) / 0.94, t, smoothstep(0.35, 0.8, b));
}
float starAt(vec3 rd, float el, float az, float pa, float cap, float ml, int dj, int di, out vec3 tc) {
  tc = vec3(0.0);
  float jb = floor(el / STC) + float(dj), elc = (jb + 0.5) * STC;
  if (abs(elc) > 1.56) return 0.0;
  float n = max(1.0, floor(SKYTAU * cos(elc) / STC));
  float ib = floor((az + PI) / SKYTAU * n) + float(di);
  ib = mod(ib, n);
  uint h = ih(ih(uint(int(jb) + 4096) * 0x9e3779b1u) ^ uint(int(ib)) * 0x85ebca6bu);
  float hx = hf(h), hy = hf(ih(h + 1u)), hz = hf(ih(h + 2u)), hw = hf(ih(h + 3u));
  float dens = 1.0 + (uGal.w > 0.0 && uGalC.w > 0.0 ? 1.5 * uGal.w * galVis(sd0(jb, ib, n)) * exp(-pow(dot(sd0(jb, ib, n), uGal.xyz), 2.0) / 0.03) : 0.0);
  if (hx > 0.42 * dens) return 0.0;
  float se = (jb + 0.2 + 0.6 * hy) * STC, sa = (ib + 0.2 + 0.6 * hz) / n * SKYTAU - PI;
  vec3 sd = vec3(sin(sa) * cos(se), sin(se), cos(sa) * cos(se));
  float b = pow(fract(hx * 7.31 + hy * 3.17), 6.0) * 0.95 + 0.07;
  vec3 sw = sd * uSkyF;
  float sX = airmass(sw.y), sx = EXT_V * max(sX - 1.0, 0.0);
  tc = extTint(starTint(b, fract(hw * 5.13 + hz * 2.71)), sX);
  float bk = nightShow(starMag(b) + sx, ml);
  if (bk <= 0.0) return 0.0;
  b *= exp2(-0.4 * 3.3219281 * sx);
  b *= bk;
  float F = b * STF, cp = SKYTAU * max(cap, 1e-5), sg = clamp(sqrt(F / cp), 0.5, 0.7);
  F = min(F, cp * sg * sg);
  float zf = max(dot(sw, uCamF), 1e-4);
  vec2 d = gl_FragCoord.xy - (vec2(dot(sw, uCamR) / (zf * uProj.x), dot(sw, uCamU) / (zf * uProj.y)) * 0.5 + 0.5) * uRes;
  return F * starBox(d.x, sg) * starBox(d.y, sg);
}
const float MOON_DARK = 0.32, MOON_EW = 1.0;
const uint MOONA[128] = uint[128](0x8b755555u, 0xfffefddeu, 0xfffedeefu, 0x9999999au, 0x8b755555u, 0xdbbbdeeeu, 0xfffdbbccu, 0x9999999au, 0x8b755555u, 0x5656779bu, 0xefb76766u, 0x9999999au, 0x45755555u, 0x95757884u, 0xba556668u, 0xbbbbbbbbu, 0x43355555u, 0x53322368u, 0x98678788u, 0xbbbbba8au, 0x52125555u, 0x42211125u, 0x76568986u, 0xccccc999u, 0x32112888u, 0x42211112u, 0x44453675u, 0xdddaaaa9u, 0x22211333u, 0x42111112u, 0x75212246u, 0xccc9bab9u, 0x22311355u, 0x44221112u, 0x61211245u, 0xeecaacbbu, 0x12630144u, 0x54212212u, 0x41121045u, 0x9d8688a9u, 0x2222013bu, 0x62222223u, 0x31121136u, 0x99238975u, 0x23210029u, 0x55344454u, 0x11142322u, 0x6612c812u, 0x23210028u, 0x11356865u, 0x00033311u, 0x6814a400u, 0x3730013bu, 0x42245b64u, 0x00036225u, 0x87695200u, 0x3631005bu, 0x62023464u, 0x00148876u, 0x86844210u, 0x2210006bu, 0x32223643u, 0x1127bc96u, 0x65312223u, 0x2100006au, 0x57544322u, 0x269a9aa7u, 0x65211477u, 0x2100115au, 0x98935413u, 0x46ecaba8u, 0x76311587u, 0x2111149au, 0x68425214u, 0x69dbab98u, 0x898238a7u, 0x1232399au, 0x86343222u, 0x9fdca998u, 0x97645954u, 0x2454699bu, 0x96222252u, 0x9fc9ab99u, 0xa7557864u, 0x11678cbcu, 0x99212445u, 0xacaaa898u, 0xb9785765u, 0x1159efccu, 0x97212333u, 0xaea9bb9bu, 0x998aaa9au, 0x238bcbeeu, 0xda533545u, 0xcbcbacceu, 0xcc9dedaau, 0x67ca9bbbu, 0xffd9c646u, 0x9abdcbdfu, 0x999cffbcu, 0x679aadddu, 0xffffba78u, 0xaaabbdefu, 0x4449bfcbu, 0x879baaaau, 0xffffcaaau, 0xcabcdcffu, 0x444689bdu, 0x89acaaaau, 0xffffcaa8u, 0xedcbabffu, 0x4446789bu, 0x9abbaaaau, 0xfffeba87u, 0xaccbccefu, 0x4444447au, 0xb9999999u, 0xfffeccbcu, 0xbcccddeeu, 0x33333339u, 0xb9999999u, 0xfffefffeu, 0xddfeeeffu, 0x33333339u, 0xb9999999u, 0xffeefeeeu, 0xddeeefffu, 0x33333339u);
float moonCell(int i, int j) { int k = clamp(j, 0, 31) * 32 + clamp(i, 0, 31); return float((MOONA[k >> 3] >> uint((k & 7) * 4)) & 15u) / 15.0; }
float moonFace(vec3 n, vec3 m) {
  vec3 p = vec3(0.0, 0.0, 1.0) * uSkyF, N = normalize(p - dot(p, m) * m + vec3(0.0, 1e-5, 0.0)), E = cross(m, N) * MOON_EW;
  vec2 g = vec2(dot(n, E) * 16.0 + 15.5, 15.5 - dot(n, N) * 16.0), f = fract(g); ivec2 c = ivec2(floor(g));
  float a = mix(mix(moonCell(c.x, c.y), moonCell(c.x + 1, c.y), f.x), mix(moonCell(c.x, c.y + 1), moonCell(c.x + 1, c.y + 1), f.x), f.y);
  return mix(MOON_DARK, 1.0, a);
}
const float PL_SIRIUS = 0.07 * 82.22 * STF;
float planetE(float m, float y) { return PL_SIRIUS * exp2(-0.4 * 3.3219281 * (m + 1.46 + EXT_V * max(airmass(y) - 1.0, 0.0))); }
vec3 planetAt(vec3 rd, vec3 c, vec3 sd, float top, float m, vec3 col) {
  float zf = dot(sd, uCamF);
  if (zf <= 0.01) return vec3(0.0);
  vec2 d = gl_FragCoord.xy - (vec2(dot(sd, uCamR) / (zf * uProj.x), dot(sd, uCamU) / (zf * uProj.y)) * 0.5 + 0.5) * uRes;
  if (dot(d, d) > 400.0) return vec3(0.0);
  float hv = max(top - dot(c, LUMA), 0.0), E = planetE(m, sd.y), sg = clamp(sqrt(E / max(1.1 * SKYTAU * hv, 1e-6)), 0.85, 1.4), F = min(E, 1.1 * SKYTAU * hv * sg * sg);
  float v = F * starBox(d.x, sg) * starBox(d.y, sg) + 0.13 * hv * exp(-length(d) / 3.6);
  return extTint(col, airmass(sd.y)) * min(v, hv) * (1.0 - hazeSky(rd));
}
float veilMean(float x) { return smoothstep(0.55 - x, 0.95 - x, 0.692); }
float hiCov(vec2 P, vec2 dD) { return uHiP.w > 0.0 ? mix(uHiP.x, uHiP.y, clamp((uHiP.z - dot(P - uCam.xz, dD)) / HIF_W + 0.5, 0.0, 1.0)) : uHi.x; }
const float MET_TOP = 0.118;
vec3 cometAt(vec3 rd, vec3 c) {
  float z = dot(rd, uCom.xyz);
  if (z < 0.85) return vec3(0.0);
  vec3 p = rd / z - uCom.xyz;
  float x = dot(p, uComT.xyz), y = dot(p, cross(uCom.xyz, uComT.xyz)), pa = 2.0 * atan(uProj.y) / uRes.y;
  float hv = max(uCom.w - dot(c, LUMA), 0.0), w0 = 1.2 * pa, xf = smoothstep(0.0, 0.01, x) * (1.0 - smoothstep(0.34, 0.4, x));
  float hd = exp(-(x * x + y * y) / (2.0 * pow(max(w0, 0.0015), 2.0)));
  float wi = max(0.0025 + 0.012 * x, w0), wd = max(0.004 + 0.09 * x, w0), yd = y - uComT.w * 0.35 * x * x;
  float io = xf * exp(-x / 0.25 - y * y / (wi * wi)), du = xf * exp(-x / 0.3 - yd * yd / (wd * wd));
  vec3 v = vec3(1.0) * hd + vec3(0.62, 0.86, 1.32) * 0.35 * io + vec3(1.08, 1.0, 0.8) * 0.5 * du;
  float X = airmass(rd.y);
  return extTint(min(v, vec3(1.0)) * hv, X) * exp2(-0.4 * 3.3219281 * EXT_V * max(X - 1.0, 0.0)) * (1.0 - hazeSky(rd));
}
vec3 meteorAt(vec3 c) {
  float zh = dot(uMetH.xyz, uCamF), zt = dot(uMetT.xyz, uCamF);
  if (zh <= 1e-3 && zt <= 1e-3) return vec3(0.0);
  vec3 th = zt > 1e-3 ? uMetT.xyz : uMetH.xyz, hh = zh > 1e-3 ? uMetH.xyz : uMetT.xyz;
  vec2 A = (vec2(dot(th, uCamR) / (max(dot(th, uCamF), 1e-3) * uProj.x), dot(th, uCamU) / (max(dot(th, uCamF), 1e-3) * uProj.y)) * 0.5 + 0.5) * uRes;
  vec2 B = (vec2(dot(hh, uCamR) / (max(dot(hh, uCamF), 1e-3) * uProj.x), dot(hh, uCamU) / (max(dot(hh, uCamF), 1e-3) * uProj.y)) * 0.5 + 0.5) * uRes;
  vec2 ab = B - A; float L = max(length(ab), 1e-3); vec2 ax = ab / L, f = gl_FragCoord.xy - A;
  float s = dot(f, ax), d = abs(f.x * ax.y - f.y * ax.x), sg = uMetT.w, k = 0.70710678 / sg;
  float along = 0.5 * (starErf(s * k) - starErf((s - L) * k)), tap = mix(0.2, 1.0, clamp(s / L, 0.0, 1.0));
  vec2 dh = gl_FragCoord.xy - B;
  float v = uMetH.w * (starBox(d, sg) * along * tap + SKYTAU * sg * sg * starBox(dh.x, sg) * starBox(dh.y, sg));
  float mX = airmass(uMetH.y);
  return extTint(uMetC, mX) * min(v * exp2(-0.4 * 3.3219281 * EXT_V * max(mX - 1.0, 0.0)), max(MET_TOP - dot(c, LUMA), 0.0));
}
void main() {
  vec2 ndc = gl_FragCoord.xy / uRes * 2.0 - 1.0;
  vec3 rd = normalize(uCamF + uCamR * ndc.x * uProj.x + uCamU * ndc.y * uProj.y);
  vec3 c = rd.y < 0.0 ? fogCol(rd) : skyCol(rd);
  c = mix(c, hazeCol(rd), hazeSky(rd));
  float cs = dot(rd, uSkyS);
  {
    float kd = clamp(uSunD.w, 0.0, 1.0);
    float ang = degrees(acos(clamp(cs, -1.0, 1.0))), R = degrees(acos(uSunD.x)), px = 2.0 * degrees(atan(uProj.y)) / uRes.y;
    float disc = (1.0 - smoothstep(R - px * 1.2, R + px * 1.2, ang)) * uSunVis;
    vec3 dc = uSunC * uSunD.y * (0.94 + 0.06 * smoothstep(R * 0.6, R, ang));
    vec3 cA = mix(c, max(c, dc), disc);
    float zr = (ang - R * 1.55) / (R * 0.22);
    cA += uSunC * uSunD.y * 0.05 * exp(-zr * zr) * (1.0 - disc) * uSunVis;
    float discB = smoothstep(uSunD.x - (1.0 - uSunD.x) * 0.35, uSunD.x + (1.0 - uSunD.x) * 0.2, cs);
    float angB = acos(clamp(cs, -1.0, 1.0)), RB = acos(uSunD.x);
    float z9 = (angB - RB * 9.0) / (RB * 1.4);
    vec3 cB = c + uSunC * discB * uSunD.y * uSunVis;
    cB += uSunC * (0.32 * exp(-angB / (RB * 1.6)) + 0.05 * exp(-z9 * z9)) * uSunVis;
    vec3 dv = rd - uSkyS; float sx = dot(dv, uCamR), sy = dot(dv, uCamU);
    cB += uSunC * 0.1 * exp(-abs(sy) / (RB * 0.35)) * exp(-abs(sx) / (RB * 16.0)) * step(0.0, cs) * uSunVis;
    c = mix(cB, cA, kd);
  }
  if (uPurp.w > 0.0 && rd.y > -0.02) {
    float pa = degrees(acos(clamp(dot(rd, uPurp.xyz), -1.0, 1.0)));
    vec3 pA = vec3(1.0, 0.56, 0.92) * PURP_K * uPurp.w * exp(-pa * pa / 392.0) * (1.0 - hazeSky(rd));
    float yP = dot(pA, LUMA), roomP = max(0.118 - dot(c, LUMA), 0.0);
    pA *= yP > 1e-6 ? roomP * (1.0 - exp(-yP / max(roomP, 1e-6))) / yP : 1.0;
    if (purpL(c + pA) > PURP_KC) {
      float lo = 0.0, hi = purpL(c) >= PURP_KC ? 0.0 : 1.0;
      for (int i = 0; i < 10; i++) { float m = 0.5 * (lo + hi); if (purpL(c + pA * m) > PURP_KC) hi = m; else lo = m; }
      pA *= lo;
    }
    c += pA;
  }
  float anvCov = 0.0;
  if (uAnv.y > 0.0) {
    vec3 aM = anvilAt(rd);
    anvCov = aM.x;
    if (aM.x > 0.0) {
      c = mix(c, atmos(uClShade, rd, 1000.0 * uAnv.y / max(length(rd.xz), 1e-3)), aM.x);
      vec3 aA = (vec3(1.0, 0.6, 0.46) * aM.y * ANV_K + vec3(0.85, 0.9, 1.0) * aM.z * ANV_FK) * (1.0 - hazeSky(rd));
      float yA = dot(aA, LUMA), room = max(0.1175 - dot(c, LUMA), 0.0);
      c += aA * (yA > 1e-6 ? room * (1.0 - exp(-yA / max(room, 1e-6))) / yA : 1.0);
    }
  }
  float hiCv = 0.0;
  if (uHi.x > 0.0 && rd.y > 0.01) {
    vec2 P = uCam.xz + rd.xz / rd.y * (HI_H - uCam.y);
    vec2 dD = dot(uDeck.xy, uDeck.xy) > 0.25 ? uDeck.xy : vec2(1.0, 0.0);
    vec2 qs = (vec2(dot(P, dD), dot(P, vec2(-dD.y, dD.x))) - vec2(uDeck.z, 0.0)) * vec2(1.0 / 204800.0, 1.0 / 51200.0);
    float hx = hiCov(P, dD);
    float n = n3v(vec3(qs, 0.37)).a * 0.66 + n3v(vec3(qs * 1.8 + 0.31, 0.71)).a * 0.34 - 0.5;
    float cov = smoothstep(0.55 - hx, 0.95 - hx, n * 1.6 + 0.5) * smoothstep(0.105, 0.44, rd.y);
    vec3 hc = uHiC * (1.0 + 1.5 * pow(max(cs, 0.0), 6.0));
    float vm = veilMean(hx), vk = smoothstep(0.0, 0.05, hx);
    c = mix(c, hc, vm * uHi.y * vk * smoothstep(0.01, 0.12, rd.y));
    c = mix(c, hc, max(cov - vm, 0.0) / max(1.0 - vm, 0.05) * uHi.y * vk);
    hiCv = max(hiCv, clamp(max(cov - vm, 0.0) / max(1.0 - vm, 0.05) * vk, 0.0, 1.0) * smoothstep(0.0, 0.05, uHi.y));
  }
  if (uSkyN.w > 0.0 && uHi.x > 0.0 && rd.y > 0.01) {
    vec2 P = uCam.xz + rd.xz / rd.y * (HI_H - uCam.y);
    vec2 dD = dot(uDeck.xy, uDeck.xy) > 0.25 ? uDeck.xy : vec2(1.0, 0.0);
    vec2 qs = (vec2(dot(P, dD), dot(P, vec2(-dD.y, dD.x))) - vec2(uDeck.z, 0.0)) * vec2(1.0 / 204800.0, 1.0 / 51200.0);
    float hx = hiCov(P, dD);
    float n = n3v(vec3(qs, 0.37)).a * 0.66 + n3v(vec3(qs * 1.8 + 0.31, 0.71)).a * 0.34 - 0.5;
    float cov = smoothstep(0.55 - hx, 0.95 - hx, n * 1.6 + 0.5) * smoothstep(0.105, 0.44, rd.y);
    vec3 hc = uHiC * (1.0 + 1.5 * (pow(max(cs, 0.0), 6.0) * uSunK.y + pow(max(dot(rd, uSkyN.xyz), 0.0), 6.0) * uSunK.z));
    float vm = veilMean(hx), vk = smoothstep(0.0, 0.05, hx);
    c = mix(c, hc, vm * uSunB.y * vk * smoothstep(0.01, 0.12, rd.y));
    c = mix(c, hc, max(cov - vm, 0.0) / max(1.0 - vm, 0.05) * uSunB.y * vk);
    hiCv = max(hiCv, clamp(max(cov - vm, 0.0) / max(1.0 - vm, 0.05) * vk, 0.0, 1.0) * smoothstep(0.0, 0.05, uSunB.y));
  }
  float eS = degrees(asin(clamp(rd.y, -1.0, 1.0)));
  if (uNight.x > 0.0 && eS > -1.0) {
    float se = degrees(asin(clamp(uSkyS.y, -1.0, 1.0))), sideS = pow(clamp(0.5 + 0.5 * dot(normalize(rd.xz + 1e-5), normalize(-uSkyS.xz + 1e-5)), 0.0, 1.0), 2.0) * smoothstep(-1.0, 0.0, eS), side = sideS * uNight.x;
    float hs = 1.0 + max(-se, 0.0) * 1.1;
    float sh = 1.0 - smoothstep(hs - 0.8, hs + 1.2, eS), bl = smoothstep(hs - 0.4, hs + 2.0, eS) * (1.0 - smoothstep(hs + 5.0, hs + 13.0, eS));
    c = mix(c, dot(c, LUMA) * vec3(0.861, 1.04, 1.68), sh * sideS * min(uNight.x / 0.4, 1.0));
    c += vec3(0.95, 0.6, 0.66) * bl * side * dot(c, LUMA) * 0.35;
  }
  vec3 cBA = c;
  if (uNight.y > 0.0 && eS > 0.5 && eS < 18.0) {
    float side = pow(clamp(0.5 + 0.5 * dot(normalize(rd.xz + 1e-5), normalize(uSkyS.xz + 1e-5)), 0.0, 1.0), 1.5);
    vec2 q = vec2(atan(rd.x, rd.z) / SKYTAU * 16.0, eS * 0.09);
    float n = textureLod(uN3, vec3(q.x, q.y * 4.0, 0.21) * 0.25, 0.0).a * 0.55 + textureLod(uN3, vec3(q.x * 3.0, q.y * 11.0, 0.53) * 0.25, 0.0).b * 0.45;
    c += vec3(0.55, 0.8, 1.0) * smoothstep(0.52, 0.78, n) * smoothstep(1.0, 4.0, eS) * (1.0 - smoothstep(9.0, 17.0, eS)) * side * uNight.y * 0.05;
  }
  if (uSkyN.w > 0.0 && uSunB.x > 0.0 && eS > 0.5 && eS < 18.0) {
    float side = pow(clamp(0.5 + 0.5 * dot(normalize(rd.xz + 1e-5), normalize(uSkyS.xz + 1e-5)), 0.0, 1.0), 1.5);
    vec2 q = vec2(atan(rd.x, rd.z) / SKYTAU * 16.0, eS * 0.09);
    float n = textureLod(uN3, vec3(q.x, q.y * 4.0, 0.21) * 0.25, 0.0).a * 0.55 + textureLod(uN3, vec3(q.x * 3.0, q.y * 11.0, 0.53) * 0.25, 0.0).b * 0.45;
    c += vec3(0.55, 0.8, 1.0) * smoothstep(0.52, 0.78, n) * smoothstep(1.0, 4.0, eS) * (1.0 - smoothstep(9.0, 17.0, eS)) * side * uSunB.x * 0.05 * smoothstep(uSunK.w - 0.8, uSunK.w + 1.2, eS);
  }
  vec3 gL = vec3(0.0);
#ifdef SKY_PH2
  float hzS = 1.0 - hazeSky(rd); vec3 hzT = hzS * mix(vec3(1.0, 0.84, 0.68), vec3(1.0), hzS);
  if (uGal.w > 0.0 && uGalC.w > 0.0 && eS > 0.0) { gL = galaxyAt(uSkyF * rd, eS) * hzT; c += gL; }
  if (uAur.w > 0.0 && eS > 0.5) c += auroraAt(rd, eS) * hzT;
  if (uSunD.z > 0.0 && eS > 0.0) { vec3 aG = vec3(0.795, 1.0835, 0.775) * (AIRGLOW_Y * (1.0 - uStarM.w) * smoothstep(0.0, 6.0, eS) * exp(-eS / 14.0)) * hzT; gL += aG; c += aG; }
#endif
  if (uMoon.w > 0.0) {
    vec3 c0 = c;
    float ma = degrees(acos(clamp(dot(rd, uMoon.xyz), -1.0, 1.0))), mr = 1.8, mpx = 2.0 * degrees(atan(uProj.y)) / uRes.y;
    float out1 = max(ma - mr, 0.0);
    float gk = clamp(exp(-out1 / 2.2) * 0.9 + 0.08 * exp(-ma / 14.0) * uMoon.w, 0.0, 1.0), gy = dot(uMoonG, LUMA);
    c += uMoonG / max(gy, 1e-5) * max(gy - dot(c, LUMA), 0.0) * gk;
    if (ma < 7.0 && hiCv > 0.0) c += hiCv * uMoonG * 0.15 * (vec3(0.95, 0.62, 0.42) * exp(-pow((ma - 2.6) / 0.3, 2.0)) * 0.5 + vec3(0.4, 0.75, 1.0) * exp(-pow((ma - 3.4) / 0.35, 2.0)) * 0.3
      + vec3(0.5, 1.0, 0.6) * exp(-pow((ma - 4.1) / 0.4, 2.0)) * 0.2 + vec3(1.0, 0.55, 0.6) * exp(-pow((ma - 4.9) / 0.45, 2.0)) * 0.22);
    vec3 mt1 = normalize(cross(vec3(0.0, 1.0, 0.0), uMoon.xyz) + vec3(1e-5, 0.0, 0.0)), mt2 = cross(uMoon.xyz, mt1);
    vec2 mo = vec2(dot(rd, mt1), dot(rd, mt2)) / tan(radians(mr));
    float mz = sqrt(max(1.0 - dot(mo, mo), 0.0)), mse = -asin(clamp(uMoon.y, -1.0, 1.0)) - radians(MOON_PHASE);
    vec3 msun = normalize(vec3(-uMoon.x, 0.0, -uMoon.z) + vec3(1e-5, 0.0, 0.0)) * cos(mse) + vec3(0.0, sin(mse), 0.0);
    vec3 mn = mo.x * mt1 + mo.y * mt2 - mz * uMoon.xyz;
    float mlit = smoothstep(-0.06, 0.06, dot(mn, msun));
    float mX = airmass(uMoon.y); vec3 mC = extTint(uMoonC, mX) * exp2(-0.4 * 3.3219281 * EXT_V * max(mX - 1.0, 0.0));
    c = mix(c, mix(c, mC * (ma < mr + 0.1 ? moonFace(mn, uMoon.xyz) : 1.0), mlit), 1.0 - smoothstep(mr - max(mpx * 0.8, 0.04), mr + max(mpx * 0.8, 0.04), ma));
    if (uHalo.x > 0.0) c += haloAt(rd) * uMoon.w;
    c = c0 + (c - c0) * (1.0 - hazeSky(rd));
  }
  if (uMetH.w > 0.0) c += meteorAt(c) * (1.0 - hazeSky(rd));
  if (uSunD.z > 0.0 && rd.y > 0.0) {
    vec3 rs = uSkyF * rd;
    float el = asin(clamp(rs.y, -1.0, 1.0)), az = atan(rs.x, rs.z), pa = 2.0 * atan(uProj.y) / uRes.y;
    float head = max(uNight.w - dot(c, LUMA), 0.0), sk = uSunD.z * smoothstep(0.0, 0.2, rd.y) * 0.94;
    float ml = nightLim(c - gL) + moonLim(rd);
    float s = 0.0; vec3 sc = vec3(0.0), tc;
    for (int c = 0; c < 5 + UZS; c++) { int dj = c == 3 ? -1 : (c == 4 ? 1 : 0), di = c == 1 ? -1 : (c == 2 ? 1 : 0); float v = starAt(rs, el, az, pa, head / max(sk, 1e-5), ml, dj, di, tc); s += v; sc += tc * v; }
    c += sc / max(s, 1e-12) * min(s * sk, head);
  }
  if (uVen.w > 0.0 && rd.y > 0.0) c += planetAt(rd, c, uVen.xyz, uStarM.z, -4.4, vec3(1.0583, 0.9954, 0.8738));
  if (uJup.w > 0.0 && rd.y > 0.0) c += planetAt(rd, c, uJup.xyz, uJup.w, -2.4, vec3(1.0409, 0.9959, 0.9208));
  if (uCom.w > 0.0 && rd.y > 0.0) c += cometAt(rd, c);
  if (anvCov > 0.0) c = mix(c, cBA, anvCov);
#ifdef SKY_HOOK
  c = skyHook(rd, c);
#endif
  oC = vec4(c, 1.0);
}