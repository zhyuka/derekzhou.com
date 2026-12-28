layout(location = 0) in vec4 aL;
uniform vec3 uSun;
uniform vec4 uCShP;
uniform vec2 uCShK;
out vec2 vP; flat out vec4 vL;
void main() {
  float sy = max(uSun.y, 0.02);
  vec2 c = aL.xz - uSun.xz * aL.y / sy;
  vec2 u = length(uSun.xz) > 1e-4 ? normalize(uSun.xz) : vec2(1.0, 0.0), v = vec2(-u.y, u.x);
  float pen = uCShK.y * (aL.y + aL.w) / (sy - uCShK.y), tx = 2.0 * uCShP.z / 1024.0;
  float a = (aL.w + pen) / sy + tx, b = aL.w + pen + tx;
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  vP = c + u * q.x * a + v * q.y * b;
  vL = aL;
  gl_Position = vec4(vP / uCShP.z, 0.0, 1.0);
}
