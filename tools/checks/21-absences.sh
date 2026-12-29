#!/usr/bin/env bash
node tools/checks/nocomments.mjs --self-test build/src/*.js build/site/*.js
node tools/checks/nocomments.mjs build/site "$RUNNER_TEMP/nc/site"
node tools/checks/nocomments.mjs build/src "$RUNNER_TEMP/nc/src"
cd "$RUNNER_TEMP/nc/site"
WORLD=../src/world.js; INK="../src/inkbirds.js"
REALMS=$(ls ../src/realm-*.js | tr '\n' ' '); HOUR=hour.js; CSS=style.css
WING=$(ls facetform.js facetpose.js wingmodel.js model.js labbird.js birdwing.js | tr '\n' ' ')
PLANW=$(ls plan.js 2>/dev/null | head -1)
SND="../src/sound.js ../src/score.js"
JS="site.js $HOUR $WORLD $REALMS $WING $INK $PLANW $SND"
for f in $JS $CSS index.html 404.html work.html _headers; do [ -f "$f" ] || { echo "::error::$f is not in the build: nothing here can be read for it"; exit 1; }; done
echo "checking $JS and $CSS"
fail=0
sed '/^    <div class="prose">$/,/^    <\/div>$/d' work.html > "$RUNNER_TEMP/work-frame.html"
if grep -nE '&rarr;|→|role="navigation"' index.html 404.html work.html \
  || grep -nE 'cookie|analytics|gtag|Loading' index.html 404.html "$RUNNER_TEMP/work-frame.html"; then
  echo "::error::internet body language found in the HTML"
  fail=1
fi
if grep -nE 'beforeunload|[^a-z]unload|visibilitychange|pagehide|mouseleave|mouseout|mouseover|mouseenter|pointerover|pointerenter|pointerleave|pointerout|onblur|\bblur\(|focusin|focusout|contextmenu|document\.title|rel="icon"|mousemove|keydown|keyup|keypress|IdleDetector|sessionStorage|localStorage|indexedDB|document\.cookie' $JS | grep -vE "addEventListener\('pointerout', onHoverOut, \{ capture: true, passive: true \}\)|removeEventListener\('pointerout', onHoverOut, \{ capture: true, passive: true \}\)"; then
  echo "::error::a needy behaviour (exit/idle/title/pointer handler or storage) was introduced"
  fail=1
fi
python3 - "$WORLD" $JS <<'PY' || fail=1
import re, sys
world, files = sys.argv[1], sys.argv[2:]
bad = 0
for f in files:
    s = open(f, encoding='utf-8').read()
    n = s.count('pointermove')
    want = {'site.js': {'error', 'scroll', 'sourceopen', 'updateend'}, 'sound.js': {'click'}, 'plan.js': {'message'}}.get(f.split('/')[-1], set())
    heard = [k for q, k in re.findall(r'addEventListener\(\s*(["\']?)([^"\',)]*)', s)]
    if f != world and set(heard) - want:
        print('::error::%s listens for %s (only %s; a new kind goes in this list deliberately)' % (f, sorted(set(heard) - want), sorted(want) or 'nothing')); bad = 1
    if f != world and re.search(r'\.on[a-z]+\s*=(?!=)', s):
        print('::error::%s sets an on* handler (listeners are added by name)' % f); bad = 1
    if f != world and n:
        print('::error::%s reads pointer moves' % f); bad = 1
    if f == world:
        def body(name):
            m = re.search(r'\n  function %s\(.*?\n  function ' % name, s, re.S)
            return m.group(0) if m else ''
        if n != 4 or "window.addEventListener('pointermove', onMove, true)" not in body('onDown') or "window.removeEventListener('pointermove', onMove, true)" not in body('endDrag'):
            print('::error::%s: pointer moves must be read only during a drag (added in onDown, removed in endDrag) and by the birds\' play (hoverSync)' % f); bad = 1
        hs = body('hoverSync'); o = "%sEventListener('%s', %s, { capture: true, passive: true })"
        if s.count('pointerout') != 2 or any((o % (a, e, h)) not in hs for a in ('window.add', 'window.remove') for e, h in (('pointermove', 'onHover'), ('pointerout', 'onHoverOut'))):
            print('::error::%s: the birds\' pointer play: onHover (pointermove) and onHoverOut (pointerout), passive, added and removed in hoverSync only' % f); bad = 1
sys.exit(bad)
PY
if grep -nE 'createElement|innerHTML|outerHTML|insertAdjacentHTML|appendChild|insertBefore|replaceChildren|replaceWith|cloneNode|importNode|insertNode|insertAdjacent|createContextualFragment|DOMParser|setHTMLUnsafe|attachShadow|textContent|innerText|\.(append|prepend|before)\(|document\.write' $JS; then
  echo "::error::DOM built in script — the canvas and every element live in index.html"
  fail=1
fi
for f in $WORLD; do
  if grep -n 'getRandomValues(' $f; then
    echo "::error::$f draws entropy: the visit's one draw is the hour's (data-seed)"
    fail=1
  fi
  if grep -nE 'Math\.random|\bDate\b|randomUUID' $f; then
    echo "::error::Math.random or a clock read in $f — the only randomness is the visit seed"
    fail=1
  fi
done
if [ "$(grep -o 'performance\.now()' $WORLD | wc -l)" != "1" ]; then
  echo "::error::$WORLD must call performance.now() exactly once (its clockNow)"
  fail=1
fi
if grep -nE 'getRandomValues|Math\.random|Date|randomUUID|performance\.now' $REALMS $WING $INK $PLANW $SND; then
  echo "::error::the realms, the wing model, the ink birds, and the sound icon's switch and score draw no entropy and read no clock (their clock is the audio context's own time; the score's seed is the world's, from WORLD.sky)"
  fail=1
fi
if [ "$(grep -o 'new Date(' $HOUR | wc -l)" != "1" ] || [ "$(grep -oE '\bDate\b' $HOUR | wc -l)" != "1" ] || [ "$(grep -o 'getRandomValues(' $HOUR | wc -l)" != "1" ] || grep -nE 'Math\.random|randomUUID|performance\.now' $HOUR; then
  echo "::error::$HOUR must read the clock exactly once (new Date), draw entropy exactly once (getRandomValues) and nothing else"
  fail=1
fi
HN=$(grep -oE 'var N = [0-9]+,' $HOUR | grep -oE '[0-9]+' || true); WN=$(grep -oE 'OPENN = [0-9]+,' $WORLD | grep -oE '[0-9]+' || true)
if [ -z "$HN" ] || [ "$HN" != "$WN" ]; then
  echo "::error::the openings' count: $HOUR's N ($HN) and the world's OPENN ($WN) must be one number"
  fail=1
fi
NOSND=$(echo "$JS" | tr ' ' '\n' | grep -vxF -e ../src/sound.js | tr '\n' ' ')
if grep -nE '\blocation\.|document\.URL|document\.referrer|URLSearchParams' $JS index.html 404.html "$RUNNER_TEMP/work-frame.html" \
  || grep -nE 'new Audio\(|AudioContext|<audio|speechSynthesis' $NOSND index.html 404.html work.html \
  || grep -nE 'new Audio\(|<audio|speechSynthesis|webkitAudioContext|OfflineAudioContext|AudioWorklet|audioWorklet|MediaElementAudioSource|getUserMedia' $SND; then
  echo "::error::a URL hook or sound was introduced (sound lives in sound.js only)"
  fail=1
fi
if [ "$(grep -o 'new AudioContext(' ../src/sound.js | wc -l)" != "1" ]; then
  echo "::error::the one audio context is the switch's (sound.js, once)"
  fail=1
fi
NW=$(cat $JS | grep -o 'new Worker(' | wc -l); NP=$(grep -oE "new Worker\(./plan\.js.\)" $WORLD | wc -l)
if [ "$NW" != "$NP" ] || [ "$NP" -gt 1 ]; then
  echo "::error::a worker other than the plan's (the world starts plan.js by name, once)"
  fail=1
fi
NOFETCH=$(echo "$NOSND" | tr ' ' '\n' | grep -vxF -e $WORLD -e site.js | tr '\n' ' ')
WF=$( (grep -o 'fetch(' $WORLD || true) | wc -l)
if [ "$WF" -gt 1 ] || { [ "$WF" = 1 ] && { [ "$(grep -o 'fetch(PRE_SIDE + ' $WORLD | wc -l)" != 1 ] \
     || [ "$(grep -cE "^  var PRE_SIDE = '/assets/still/';" $WORLD)" != 1 ] || [ "$(grep -o 'PRE_SIDE = ' $WORLD | wc -l)" != 1 ]; }; } \
  || grep -nE 'XMLHttpRequest|WebSocket|sendBeacon|EventSource|importScripts|\bimport\(|new Image\b|WebTransport|RTCPeerConnection|SharedWorker|serviceWorker|\beval\(|new Function' $WORLD; then
  echo "::error::the world fetches nothing but the opening still's sidecar (one fetch(PRE_SIDE + ...), PRE_SIDE the literal '/assets/still/')"
  fail=1
fi
SF=$( (grep -o 'fetch(' site.js || true) | wc -l)
if [ "$SF" -gt 1 ] || { [ "$SF" = 1 ] && { [ "$(grep -o 'fetch(url)' site.js | wc -l)" != 1 ] \
     || [ "$( (grep -oE '\burl *=[^=]' site.js || true) | wc -l)" != 1 ] || [ "$(grep -oF "var url = m[1] + '.mp4'," site.js | wc -l)" != 1 ] \
     || [ "$( (grep -oE '\bm *=[^=]' site.js || true) | wc -l)" != 1 ] \
     || [ "$(grep -oF 'var m = /"(\/assets\/clip\/(?:[0-9a-f]{8}\/)?[a-z]+-\d+-\d+x\d+)"/.exec(' site.js | wc -l)" != 1 ]; }; } \
  || grep -nE 'XMLHttpRequest|WebSocket|sendBeacon|EventSource|importScripts|\bimport\(|new Image\b|WebTransport|RTCPeerConnection|SharedWorker|serviceWorker|\beval\(|new Function' site.js; then
  echo "::error::site.js fetches nothing but the opening's clip (one fetch(url), url the literal /assets/clip/ path of --clip)"
  fail=1
fi
HREFS=$( (grep -oE '\.href *=[^=]' $HOUR || true) | wc -l)
if [ "$HREFS" != 2 ] || [ "$(grep -c 'pre.href = url;' $HOUR)" != 1 ] \
  || [ "$(grep -oF "side.href = url.replace(/\\.avif\$/, '.side.json');" $HOUR | wc -l)" != 1 ] \
  || [ "$(grep -o "querySelector('link.side')" $HOUR | wc -l)" != 1 ] \
  || [ "$(grep -c 'class="side"' index.html)" -gt 1 ] \
  || { grep -q 'class="side"' index.html && ! grep -qE '^  <link rel="preload" as="fetch" class="side" crossorigin="anonymous">$' index.html; }; then
  echo "::error::hour.js asks for nothing but the still and its sidecar (link.side's href, the still's path with .side.json, once; no href of its own in the page)"
  fail=1
fi
if grep -nE 'fetch\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource|importScripts|\bimport\(|new Image\b|WebTransport|RTCPeerConnection|SharedWorker|serviceWorker|\beval\(|new Function' $NOFETCH \
  || grep -nE 'XMLHttpRequest|WebSocket|sendBeacon|EventSource|importScripts|\bimport\(|new Image\b|WebTransport|RTCPeerConnection|SharedWorker|serviceWorker|\beval\(|new Function' $SND \
  || [ "$(grep -o 'fetch(' ../src/sound.js | wc -l)" != "1" ] || [ "$(grep -o 'fetch(SHEET)' ../src/sound.js | wc -l)" != "1" ] \
  || [ "$(grep -cE "^  var SHEET = '/assets/sound/[a-z0-9-]+\.mp3';" ../src/sound.js)" != "1" ]; then
  echo "::error::the scripts fetch nothing and run no code but their own (but the switch's one fetch, of its literal /assets/sound/ file)"
  fail=1
fi
if grep -nE 'cursor *:' $CSS; then
  echo "::error::a cursor rule in $CSS — OS cursors only"
  fail=1
fi
if grep -nE 'window\.__|window\.claude|\b(window|self|globalThis)\[|\bconsole\.' $JS; then
  echo "::error::a dev hook, a record or a console call in the shipped scripts"
  fail=1
fi
python3 - $JS <<'PY' || fail=1
import re, sys
ok = {'data-sky', 'data-sky-at', 'data-seed', 'data-look', 'src'}
bad = 0
for f in sys.argv[1:]:
    s = open(f, encoding='utf-8').read()
    for m in re.finditer(r'\b(attr|getAttribute|hasAttribute)\(\s*([^)]*?)\)', s):
        arg = m.group(2).strip()
        lit = re.fullmatch(r"'([^']*)'|\"([^\"]*)\"", arg)
        if lit:
            name = lit.group(1) or lit.group(2)
            if name not in ok:
                print('::error::%s reads the attribute %s' % (f, name)); bad = 1
        elif not (m.group(0) in ('attr(n)', 'getAttribute(n)') and 'function attr(n) { return root.getAttribute(n); }' in s):
            print('::error::%s reads an attribute by a computed name: %s' % (f, m.group(0))); bad = 1
    if re.search(r'\.dataset\b', s):
        print('::error::%s reads data attributes through dataset' % f); bad = 1
sys.exit(bad)
PY
if compgen -G 'birds.v*.js' > /dev/null || compgen -G '../src/birds.v*.js' > /dev/null \
  || grep -nE "class=[\"'][^\"']*\\bbird\\b|<polyline|(^|[^a-z-])birds\\.v[0-9]+\\.js" index.html 404.html work.html _headers \
  || grep -nE "\\.bird([^a-zA-Z0-9_-]|\$)|\\[class[~*^|\$]?=[\"']?bird\\b" $CSS \
  || grep -nE '\b(skyAir|SKYAIR|handTo|HASSVG|DISSOLVE_S|bootWaitWhy|handoverToldMs|handover)\b' $JS; then
  echo "::error::the old 2D birds are retired: their script, SVGs, CSS or hand-over came back"
  fail=1
fi
[ "$fail" -eq 0 ] && echo "All absences hold"
exit $fail
