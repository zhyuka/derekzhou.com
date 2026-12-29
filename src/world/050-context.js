  var gl = null, EXT = ({}), FLOAT_RT = false, FLOAT32_RT = false, HALF = 0, LOST = false, DEFS = '', AAS = 0, AASUP = [];
  var STILLMODE = false;
  var DEVMODE = false;
  function getGL() {
    gl = canvas.getContext('webgl2', { antialias: false, alpha: PRE.want,
      depth: false, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'default' });
    if (!gl) return false;
    initExtensions();
    return true;
  }
  function initExtensions() {
    EXT.cbf = gl.getExtension('EXT_color_buffer_float');
    EXT.cbh = EXT.cbf ? null : gl.getExtension('EXT_color_buffer_half_float');
    EXT.par = gl.getExtension('KHR_parallel_shader_compile');
    FLOAT_RT = !!(EXT.cbf || EXT.cbh); FLOAT32_RT = !!EXT.cbf;
    HALF = FLOAT_RT ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
    var dbg = gl.getExtension('WEBGL_debug_renderer_info');
    EXT.renderer = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER) || '');
    var wkUA = navigator.userAgent || '', wkIs = /iPhone|iPad|iPod/.test(wkUA) || (/Macintosh/.test(wkUA) && navigator.maxTouchPoints > 1) || (/AppleWebKit/.test(wkUA) && !/Chrome|Chromium|Edg|OPR|Firefox/.test(wkUA));
    EXT.parAll = EXT.par && !wkIs ? EXT.par : null;
    EXT.wkMac = wkIs && /Macintosh/.test(wkUA) && !(navigator.maxTouchPoints > 1);
    EXT.issueAll = !EXT.par && !wkIs;
    bootMark('ext: KHR_parallel ' + (EXT.par ? 'yes' : 'no') + ', ' + (EXT.par && !wkIs ? 'parAll' : EXT.issueAll ? 'issueAll' : 'WebKit') + ', ' + EXT.renderer);   // (BENCH)
    EXT.parWK = EXT.par && wkIs ? EXT.par : null;
    DEFS = (FLOAT_RT ? '' : '#define LIND_PACKED\n') + (FLOAT32_RT ? '' : '#define GC_PACKED\n');
    if (wkIs) DEFS += '#define PLAIN_LOOPS\n';
    EXT.hp = !!(EXT.cbf && EXT.parAll && HP_DEV(EXT.renderer)); if (EXT.hp) DEFS += '#define HPSPLIT\n';
    AAS = 0; AASUP = [];
    try {
      var sc = gl.getInternalformatParameter(gl.RENDERBUFFER, FLOAT_RT ? gl.RGBA16F : gl.RGBA8, gl.SAMPLES), sd = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, gl.SAMPLES);
      for (var i = 0; sc && i < sc.length; i++) if (sc[i] <= 4 && sd && Array.prototype.indexOf.call(sd, sc[i]) >= 0) AASUP.push(sc[i]);
    } catch (e) { AASUP = []; }
    AAS = memPlanAA();
  }

  function fail(m) {}
  var LOSTP = 'lost';

