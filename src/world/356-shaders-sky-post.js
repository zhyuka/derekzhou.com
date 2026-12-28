  var SKY_BODY = (SKY_PHASE >= 2 ? '\n#define SKY_PH2\n' : '') + `@glsl sky-body`;
  var FS_SKY = HEAD + FRAME_U + LIB + SKY_BODY;
  var FS_DEPTHDOWN = HEAD + FRAME_U + `@glsl fs-depthdown`;
  var LIB_LIND = `@glsl lib-lind`;
  var FS_VDENS = HEAD + FRAME_U + LIB + `@glsl fs-vdens`;
  var FS_VLIGHT = HEAD + FRAME_U + `@glsl fs-vlight`;
  var VS_OCC = HEAD + FRAME_U + `@glsl vs-occ`;
  var FS_OCC = HEAD + `@glsl fs-occ`;
  var VS_VBODY = HEAD + FRAME_U + `@glsl vs-vbody`;
  var FS_VBODY = HEAD + FRAME_U + LIB + LIB_LIND + `@glsl fs-vbody`;
  var VS_VIRGA = HEAD + FRAME_U + `@glsl vs-virga`;
  var FS_VIRGA = HEAD + FRAME_U + LIB + LIB_LIND + `@glsl fs-virga`;
  var FS_PRE = HEAD + FRAME_U + `@glsl fs-pre`;
  var FS_DOWN = HEAD + `@glsl fs-down`;
  var FS_UP = HEAD + `@glsl fs-up`;
  var FS_CACC = HEAD + LIB_LIND + `@glsl fs-cacc`;
  var FS_BLIT = HEAD + `@glsl fs-blit`;
  var FS_COMP = HEAD + FRAME_U + LIB + LIB_LIND + `@glsl fs-comp`;

