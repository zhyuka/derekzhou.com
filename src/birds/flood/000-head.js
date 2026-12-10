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
  var HOST = H.HOST, LB = H.LB, SORTS = H.SORTS, B_SPAN = H.B_SPAN, MODEL_K = H.MODEL_K, SIZE_VAR = H.SIZE_VAR, VW = H.VW, skyCls = H.sky;
  var DEG = Math.PI / 180, TAU = 2 * Math.PI, G = 9.81;

