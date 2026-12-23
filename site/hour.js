/* The hour — which part of the day the sky opens on.

   The sky passes from sky to sky in an order of its own (the sky's
   script), but a visit opens on the visitor's own time of day: night
   21-05, dawn 05-08, day 08-13, rain 13-16, sunset 16-19, dusk 19-21.
   This reads the clock, once, here and nowhere else, and marks the page
   before its first paint: data-sky (which time of day: the stylesheet's
   still sky and its words' colours; the sky's script opens on one of its
   skies) and data-sky-at (how far through that time of day, 0-1: the
   first sky opens that far through its hold), and the browser's bars take
   the top of that still sky (theme-color). Without it the page is the
   still day sky. */
(function () {
  var d = new Date(), h = d.getHours() + d.getMinutes() / 60;
  var DAY = [['dawn', 5, 8, '#173a63'], ['day', 8, 13, '#173a63'], ['rain', 13, 16, '#5f3d62'], ['sunset', 16, 19, '#5f3d62'], ['dusk', 19, 21, '#38396a'], ['night', 21, 29, '#17234f']];
  var i, a, b, at, meta = document.querySelector('meta[name="theme-color"]');
  if (h < 5) h += 24;
  for (i = 0; i < DAY.length; i++) {
    a = DAY[i][1]; b = DAY[i][2];
    if (h >= a && h < b) break;
  }
  if (i === DAY.length) i = DAY.length - 1;
  i = 1;   // SCRATCH (clip preview only, never to land): the day sky, the one with a clip
  at = Math.min(0.999, Math.max(0, (h - DAY[i][1]) / (DAY[i][2] - DAY[i][1])));
  document.documentElement.setAttribute('data-sky', DAY[i][0]);
  document.documentElement.setAttribute('data-sky-at', at.toFixed(3));
  if (meta) meta.setAttribute('content', DAY[i][3]);      // (the browser's own bars, the top of that still sky)
  /* The opening (docs/world.md, THE OPENINGS): the visit's one entropy read, here so the page shows that opening's
     still at first paint. It picks opening k of N (the world's OPENN) and, whole as data-seed, seeds all after it.
     The still (tools/gpu/bake-stills.js): by the window's shape (the frustum's bands) and memory tier (lo: Android
     under 8 GB; coarse in landscape), the body's ::before, fetched at once by the head's preload. */
  var N = 16, e = new Uint32Array(1), k = 0, nav2 = navigator, mm = function (q) { return !!(window.matchMedia && window.matchMedia(q).matches); };
  try { crypto.getRandomValues(e); k = e[0] % N; } catch (x) { k = 0; }
  k = 3;   // SCRATCH (clip preview only, never to land): opening 3, the one with a clip
  document.documentElement.setAttribute('data-seed', String(e[0] >>> 0));
  var SHAPES = [['1000/2080', '393x861'], ['1000/1960', '393x817'], ['1000/1893', '393x770'], ['1000/1840', '393x724'], ['1000/1720', '393x676'], ['1000/1600', '393x629'], ['1000/1333', '393x524'],
    ['1249/1000', '1080x1080'], ['1599/1000', '1350x1080'], ['1777/1000', '1728x1080'], ['2099/1000', '1920x1080']], shape = '2268x1080', j;
  var sw = screen.width || 1, sh = screen.height || 1, sized = innerWidth > 0 && innerHeight > 0, ab;   // (a tab not yet sized: the screen's shape)
  for (j = 0; j < SHAPES.length; j++) { ab = SHAPES[j][0].split('/'); if (sized ? mm('(max-aspect-ratio: ' + SHAPES[j][0] + ')') : sw * ab[1] <= sh * ab[0]) { shape = SHAPES[j][1]; break; } }
  var crs = mm('(pointer: coarse)'), touch = crs || nav2.maxTouchPoints > 1;
  var tier = touch && !/iPhone|iPad|Macintosh/.test(nav2.userAgent || '') && (nav2.deviceMemory || 0) < 8 ? 'lo' : 'hi';
  var q = shape.split('x'), dk = +q[0] >= +q[1];
  if (dk && crs) tier = 'lo';
  document.documentElement.setAttribute('data-look', tier == 'hi' && dk ? 'desk' : 'touch');
  var still = mm('(prefers-reduced-motion: reduce)') || mm('(forced-colors: active)'), side = /** @type {HTMLLinkElement | null} */ (document.querySelector('link.side'));
  /* (SPEED, 2026-12-23: "Ok go instant everywhere pls") the clip: the world's own first seconds (world.js starts it and
     cuts to the world, 456), for an opening the build baked one for (CLIPS), where motion is wanted and
     data is not saved, on the high tier: each phone band its own clip on its own still; 1080x1080; and one landscape
     master (1350x1080) for every wider window, cropped as the still is, its still the master's own, so the clip's first
     frame sits on it (the frustum is the same at every width from 1.2:1: no move at the cut). Dawn's first frames are day's and rain's sunset's, so their clips are too. CLIPS: the openings with
     clips; the clip's address goes to world.js as --clip (the video is not yet parsed here) */
  var CLIPS = ' 3 ', cn = /** @type {any} */ (nav2).connection;
  if (document.querySelector('link.still') && !still && !(cn && cn.saveData) && tier == 'hi' && CLIPS.indexOf(' ' + k + ' ') >= 0) {
    if (+q[0] > +q[1] && shape != '1080x1080') shape = '1350x1080';   // (every window 1.2:1 or wider: the same framing, 72 deg across: a crop of this master is its own view)
    document.documentElement.style.setProperty('--clip', '"/assets/clip/' + ({ dawn: 'day', rain: 'sunset' }[DAY[i][0]] || DAY[i][0]) + '-' + k + '-' + shape + '"');
  }
  var url = '/assets/still/' + DAY[i][0] + '-' + k + '-' + tier + '-' + shape + '.avif', pre = document.querySelector('link.still');
  if (pre) { document.documentElement.style.setProperty('--still', 'url("' + url + '")'); pre.href = url; }   // (no preload: a build with no stills)
  if (pre && side && !still) side.href = url.replace(/\.avif$/, '.side.json');   // (its sidecar: the world's one fetch takes it)
  /* (first-paint preview) the hold: the page's first paint waits for the world's first frame (the link rel=expect in
     the head). Where the odds are low it is taken out here, before the body, so the words paint as soon as they can:
     reduced motion (one still frame, today's path), forced colours, no WebGL2, 4 or fewer cores, under 8 GB where the
     browser says (deviceMemory), a hidden tab, and by the browser: Firefox, every Android, iOS/iPadOS (an iPad as a
     Mac by its touch points) and every WebKit but Safari on a Mac (its film: docs/world.md). The world checks the
     rest once it has its context, and holds only where it foretells the world within about a second (the owner's
     rule). */
  var hold = document.querySelector('link[rel="expect"][blocking="render"]');
  if (hold) {
    var nav = navigator, ua = nav.userAgent || '';
    if (still || typeof WebGL2RenderingContext === 'undefined' ||
      (nav.hardwareConcurrency || 0) <= 4 || (nav.deviceMemory && nav.deviceMemory < 8) || document.visibilityState === 'hidden' ||
      /Firefox\/|Android|iPhone|iPad|iPod/.test(ua) || (/AppleWebKit/.test(ua) && !/Chrome|Chromium|Edg|OPR/.test(ua) && !(/Macintosh/.test(ua) && (nav.maxTouchPoints || 0) <= 1))) hold.remove();
  }
})();
