// The comments in this file keep the tags and file names of the world's development record (design-v5, its rounds,
// fixes and judges; notes.md and the like), which lives outside this repository (CLAUDE.md).
/* flood.js: the Work link's flood (work-flood; docs/birds.md, THE FLOOD), its own late script (the hub, 2026-12-02: the
   birds start sooner, the flood parses later). It loads after inkbirds.js and makes its module through the ink birds'
   one handle (WORLD.birds.floodWith; or, when it runs first, it leaves its maker as WORLD.birds.floodMake for the ink
   birds to call): no global of its own. Until it is made, a Work click is a plain cut to /work. What it uses of the ink
   birds' module comes in that handle, H: no DOM, no clock, no entropy of its own (the flood's stream is on the visit's
   seed, handed in at the click), no storage, no network. */
(function () {
  'use strict';
  if (!window.WORLD || !window.WORLD.birds) return;
  function make(H) {
  var HOST = H.HOST, gl = H.gl, LB = H.LB, SORTS = H.SORTS, B_SPAN = H.B_SPAN, MODEL_K = H.MODEL_K, SIZE_VAR = H.SIZE_VAR, GRADE_GLSL = H.GRADE, LZ = H.LZ, GLOW_ENC = H.GLOW_ENC, VW = H.VW, skyCls = H.sky;
  var DEG = Math.PI / 180, TAU = 2 * Math.PI, G = 9.81, LIFT0 = new Float32Array(3), GAIN0 = new Float32Array([1, 1, 1]);
  var GL_ARRAY_BUFFER = 34962, GL_BLEND = 3042, GL_CLAMP_TO_EDGE = 33071, GL_CULL_FACE = 2884, GL_DEPTH_TEST = 2929, GL_DYNAMIC_DRAW = 35048, GL_FLOAT = 5126, GL_NEAREST = 9728, GL_ONE = 1, GL_ONE_MINUS_SRC_ALPHA = 771, GL_RGBA = 6408, GL_RGBA32F = 34836, GL_TEXTURE0 = 33984, GL_TEXTURE_2D = 3553, GL_TEXTURE_MAG_FILTER = 10240, GL_TEXTURE_MIN_FILTER = 10241, GL_TEXTURE_WRAP_S = 10242, GL_TEXTURE_WRAP_T = 10243, GL_ZERO = 0;

