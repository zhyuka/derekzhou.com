// flood-paper.mjs: the flood's paper, and the one bound flood.mjs counts a canvas pixel as paper by (the hub's ruling,
// 2026-12-09 19:38Z): within one step per channel of #fdfcf7, on every renderer. A GPU's blend can round a step either
// way (Mesa's llvmpipe left 279-281 of the cover's 329,160 pixels a step off, along the one seam where overlapping wing
// pieces meet; SwiftShader none), and at the cover the canvas is already hidden under the page's own paper. Two steps
// off, or a hole, is not paper. Used for the cover and Back's two counts; the no-darkening comparison against the
// bird-less twin is not this bound and stays exact. In the page the same test is written out (flood.mjs's near(), handed
// PAPER and PAPER_STEP: the site's CSP runs no eval); test/unit/flood-ci.mjs proves the bound and pins both copies.
export const PAPER = [253, 252, 247], PAPER_STEP = 1;
export function isPaper(r, g, b) {
  return Math.abs(r - PAPER[0]) <= PAPER_STEP && Math.abs(g - PAPER[1]) <= PAPER_STEP && Math.abs(b - PAPER[2]) <= PAPER_STEP;
}
