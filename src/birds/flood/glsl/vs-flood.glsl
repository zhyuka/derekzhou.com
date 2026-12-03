// the flood: one corner of one triangle of one bird (245-flood.js: floodAt is this shader's CPU mirror, line for line).
// The bird's row of the table (12 texels: its two cubics in time, kind, span, birth, group, beat, glide, pitch, roll,
// trims, retirement), its way at story time uFT.x (s) in the flood's level frame L (m), its attitude along its way
// through the air (banked by its turn read over +-0.15 s, the wave's roll, the trims; pitched by its climb and its
// flare), its wing from the kinds' pose table (64 beat phases, the glide, the flare: 46 points a row, spans), seen
// from the eye (uEye, its basis uCr, uCu, uCf in L) through the world's frustum. Its triangle's three corners are posed
// here, so the fragment's edge equations and the facet's tone come flat; a corner nearer than 6 cm is seen as if 6 cm
// off along its own offset (no cut at a near plane: nothing pops), a triangle all nearer is none; the corner pushed out 1 device px for the outline's filter
const vec3 LUM = vec3(0.2126, 0.7152, 0.0722);
layout(location = 0) in uint aId;   // the bird's row of the table
uniform highp sampler2D uPose;      // the kinds' pose table: 46 points x (5 kinds x 67 rows)
uniform highp sampler2D uBird;      // the plan: 12 texels a bird
uniform vec3 uCr, uCu, uCf, uEye;   // the eye: its right, up and forward and its place, in L
uniform mat3 uLW;                   // L to the world's axes (the air's ray)
uniform vec2 uOut, uTan;            // the canvas (device px); the frustum's tangents
uniform vec2 uFT;                   // story s, wall s (the beat)
uniform vec4 uGr;                   // the composite's exposure, saturation; -; the air (1 on)
uniform vec3 uLift, uGain;
uniform vec2 uFold;                 // the folds: exact paper from x in, each facet its own step from y in (m)
uniform vec4 uLt;                   // the paper's light (linear); the night's floor (as encoded)
flat out vec3 vE0, vE1, vE2, vCol;
flat out int vB, vSm;
out vec3 vColS;   // (a smooth part's tone at this corner: the near bodies, shaded smooth)
