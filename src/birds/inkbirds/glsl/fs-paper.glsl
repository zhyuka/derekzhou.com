
const vec3 LUM = vec3(0.2126, 0.7152, 0.0722);
uniform sampler2D uDepth, uCloud, uHz, uBloom;
uniform highp sampler2D uPts;
uniform vec2 uOut;
uniform vec4 uSc;
uniform vec2 uCl;
uniform vec3 uLand;
uniform vec4 uBl;
uniform vec4 uGl;
uniform vec4 uMode;
uniform vec4 uGr; uniform vec3 uLift, uGain;
flat in vec4 vK1, vCol, vZ, vC, vW, vAir, vL;
out vec4 oC;
