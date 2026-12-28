
const vec3 LUM = vec3(0.2126, 0.7152, 0.0722);
layout(location = 0) in vec4 aBox;
layout(location = 1) in vec4 aK1;
layout(location = 2) in vec4 aE;
layout(location = 3) in vec4 aB;
layout(location = 4) in vec4 aC;
layout(location = 5) in vec4 aM;
layout(location = 6) in vec4 aL;
uniform vec2 uOut;
uniform vec4 uGr;
uniform vec3 uLift, uGain;
uniform vec4 uMode;
uniform vec3 uInkF;
flat out vec4 vK1, vCol, vZ, vC, vW, vAir, vL;
