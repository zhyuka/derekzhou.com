#!/usr/bin/env bash
cd build/site
python3 - <<'PY'
import re, sys
src = open('index.html', encoding='utf-8').read()
head, body = src.split('<body>', 1)
tags = lambda s: re.findall(r'<script\b([^>]*)\bsrc="/([^"]+)"([^>]*)></script>', s)
want_head = [('hour', False)]
want_body = [('site', False), ('sound', False), ('world', False), ('realm-kit', False), ('realm-dunes', False), ('realm-above', False), ('facetform', True), ('facetpose', True), ('wingmodel', True), ('model', True), ('labbird', True), ('birdwing', True), ('inkbirds', True), ('score', True)]
pri = {'sound': None, 'world': 'high', 'realm-kit': 'high', 'realm-dunes': 'high', 'realm-above': 'high', 'facetform': 'low', 'facetpose': 'low', 'wingmodel': 'low', 'model': 'low', 'labbird': 'low', 'birdwing': 'low', 'inkbirds': 'low', 'score': 'low'}
fail = 0
asyn = [g for g in tags(src) if 'async' in (g[0] + g[2]).split()]
if asyn:
    print('::error::no script is async: got %s' % [g[1] for g in asyn]); fail = 1
for part, want in [(head, want_head), (body, want_body)]:
    got = tags(part)
    names = [(re.sub(r'(\.v\d+)?\.js$', '', g[1]), 'defer' in (g[0] + g[2]).split()) for g in got]
    if names != want:
        print('::error::scripts out of order: got %s, want %s' % (names, want)); fail = 1
    for g in got:
        if 'data-cfasync="false"' not in g[0] + g[2]:
            print('::error::%s lacks data-cfasync="false"' % g[1]); fail = 1
        st = re.sub(r'(\.v\d+)?\.js$', '', g[1])
        if part is body and st in pri and re.findall(r'\bfetchpriority="(\w+)"', g[0] + g[2]) != ([pri[st]] if pri[st] else []):
            print('::error::%s wants fetchpriority="%s"' % (g[1], pri[st])); fail = 1
if head.count('<link rel="expect" href="#world-end" blocking="render">') != 1 or src.count('id="world-end"') != 1 or not re.search(r'src="/realm-above(?:\.v\d+)?\.js"[^>]*></script>\s*<div id="world-end" hidden></div>', body):
    print('::error::the hold: the head wants one <link rel="expect" href="#world-end" blocking="render">, and the body one empty <div id="world-end" hidden></div> right after the last realm'); fail = 1
wi = body.find('src="/world.js"'); fi = body.find('</footer>')
if wi < 0 or fi < 0 or wi < fi:
    print('::error::the world, the kit and the realms come after the footer (the world measures the words)'); fail = 1
if body.count('<canvas class="sky" aria-hidden="true"></canvas>') != 1:
    print('::error::the page needs its one canvas.sky'); fail = 1
if re.search(r"""class=["'][^"']*\bbird\b|<polyline""", src):
    print('::error::the old 2D birds are retired: no bird SVG in the page'); fail = 1
print('in order' if not fail else 'FAILED'); sys.exit(fail)
PY
