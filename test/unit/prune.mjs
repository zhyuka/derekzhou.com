// test/unit/prune.mjs: the shaders' text without the functions their main never reaches (071-glsl-prune.js; load-perf,
// 2026-11-15: the serial-GPU boot). Only dead top-level definitions go; everything kept is the text byte for byte
// plant: {"file": "src/world/071-glsl-prune.js", "find": "var seen = pruneIds(rest + '\\n' + (extra || ''), {})", "with": "var seen = pruneIds(rest, {})", "why": "a function named only in the defines given before the text cut"}
import { test, assert, vm, WORLD, cut } from '../unit-lib.mjs';

const PRUNE = cut(WORLD, '  var PRUNE_ID = ', '  /* (fast500 step 9, the owner');
const P = vm.runInThisContext('(function () {\n  \'use strict\';\n' + PRUNE + '\n  return { prune: glslPrune, defs: pruneDefs };\n})')();
const names = (src) => P.defs(src).map((d) => d.name);

const SRC = [
  '#version 300 es',
  'precision highp float;',
  'uniform float uK;',
  'out vec4 o;',
  'float used(float x) { return x * 2.0; }',
  'float dead(float x) { return x + uK; }',
  'float deeper(float x) { return used(x) + 1.0; }',
  'vec3 deadToo(vec3 p) { if (p.x > 0.0) { return p; } return -p; }',
  'void main() { o = vec4(deeper(uK)); }',
  '',
].join('\n');

test('prune: a dead function goes, a live chain from main stays, the rest byte for byte', () => {
  const out = P.prune(SRC, '');
  assert.deepEqual(names(out), ['used', 'deeper', 'main']);
  assert.ok(!out.includes('dead(') && !out.includes('deadToo('));
  // what is kept is the input with whole definitions cut out, nothing else
  const kept = SRC.replace('float dead(float x) { return x + uK; }', '').replace('vec3 deadToo(vec3 p) { if (p.x > 0.0) { return p; } return -p; }', '');
  assert.equal(out, kept);
});
test('prune: every overload of a live name stays; a struct-returning function is a function', () => {
  const src = 'struct H { float t; };\nH hit(float a) { return H(a); }\nH hit(vec2 a) { return H(a.x); }\nH miss(float a) { return H(0.0); }\nvoid main() { H h = hit(1.0); }\n';
  assert.deepEqual(names(P.prune(src, '')), ['hit', 'hit', 'main']);
});
test('prune: a name in a #define body, a global initialiser or the defines given before keeps its function', () => {
  const src = '#define SHADE(x) tone(x)\nfloat tone(float x) { return x; }\nfloat g0() { return 1.0; }\nconst float K = 2.0;\nfloat bySeed() { return 0.0; }\nfloat gone() { return 3.0; }\nvoid main() { float a = SHADE(K); }\n';
  const out = P.prune(src, '#define EXTRA bySeed()\n');
  assert.deepEqual(names(out), ['tone', 'bySeed', 'main']);
});
test('prune: a definition holding an unbalanced #if/#endif is kept; balanced preprocessor inside a dead one goes with it', () => {
  const src = 'float a() {\n#ifdef X\n  return 1.0;\n#else\n  return 2.0;\n#endif\n}\n#ifdef Y\nfloat b() { return 1.0;\n#endif\n}\nvoid main() { }\n';
  const out = P.prune(src, '');
  assert.ok(!out.includes('float a()'), 'the balanced dead one goes');
  assert.ok(out.includes('float b()'), 'the unbalanced one is kept');
});
test('prune: no main at the top level, or nothing to cut: the text as it was; pruning twice changes nothing more', () => {
  const noMain = 'float f() { return 1.0; }\n';
  assert.equal(P.prune(noMain, ''), noMain);
  assert.equal(P.prune('void main() { }\n', ''), 'void main() { }\n');
  const once = P.prune(SRC, '');
  assert.equal(P.prune(once, ''), once);
});
test('prune: comments and preprocessor lines are boundaries, not headers', () => {
  const src = '// float fake() {\n/* float alsoFake() { } */\n#define M 1\nfloat real() { return 1.0; }\nvoid main() { }\n';
  assert.deepEqual(names(src), ['real', 'main']);
  assert.ok(!P.prune(src, '').includes('float real()'));
});
// (SPEED, 2026-12-23) the declarations nothing live reads: forward declarations of dead functions, uniforms, constants
test('prune: a dead function goes with its forward declaration; a live one keeps both', () => {
  const src = 'vec3 sea(vec3 p);\nvec3 land(vec3 p);\nvec3 land(vec3 p) { return p; }\nvec3 sea(vec3 p) { return -p; }\nout vec4 o;\nvoid main() { o = vec4(land(vec3(1.0)), 1.0); }\n';
  const out = P.prune(src, '');
  assert.ok(!out.includes('sea('), 'the dead one and its declaration go');
  assert.ok(out.includes('vec3 land(vec3 p);') && out.includes('vec3 land(vec3 p) {'), 'the live one and its declaration stay');
});
test('prune: a uniform or const nothing live reads goes; one read by a live function, a live const or a global stays', () => {
  const src = [
    'uniform float uDead;', 'uniform vec3 uLive;', 'uniform highp sampler2D uTex;', 'uniform vec4 uA, uB;',
    'const float K_DEAD = 2.0;', 'const float K_BASE = 3.0;', 'const float K_LIVE = K_BASE * 2.0;', 'const vec2 K_ARR[2] = vec2[2](vec2(1.0), vec2(2.0));',
    'float gSeed = 1.0;', 'uniform float uByGlobal;', 'float gG = uByGlobal;',
    'float f(float x) { return x * K_LIVE + texture(uTex, vec2(0.0)).r; }', 'float g() { return uDead + K_DEAD; }',
    'out vec4 o;', 'void main() { o = vec4(uLive * f(gSeed), uB.x); }', '',
  ].join('\n');
  const out = P.prune(src, '');
  for (const gone of ['uDead', 'K_DEAD', 'K_ARR', 'float g()']) assert.ok(!out.includes(gone), gone + ' goes');
  for (const kept of ['uniform vec3 uLive;', 'uniform highp sampler2D uTex;', 'uniform vec4 uA, uB;', 'const float K_BASE', 'const float K_LIVE', 'uniform float uByGlobal;']) assert.ok(out.includes(kept), kept + ' stays');
  assert.equal(P.prune(out, ''), out, 'pruning again changes nothing');
});
test('prune: a uniform block, in/out and precision lines are never units; a name in the defines keeps a uniform', () => {
  const src = 'precision highp float;\nlayout(std140) uniform B { vec4 x; };\nin vec3 vN;\nout vec4 o;\nuniform float uDef;\nvoid main() { o = vec4(0.0); }\n';
  const out = P.prune(src, '#define D uDef\n');
  assert.ok(out.includes('uniform B {') && out.includes('in vec3 vN;') && out.includes('uniform float uDef;'));
});
