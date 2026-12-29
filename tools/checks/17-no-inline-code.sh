#!/usr/bin/env bash
cd build/site
python3 - <<'PY'
import glob, sys
from html.parser import HTMLParser

bad = []
class Page(HTMLParser):
    def __init__(self, name):
        super().__init__(convert_charrefs=True); self.name = name; self.n = 0
    def err(self, what): bad.append(f'{self.name}:{self.getpos()[0]}: {what}')
    def handle_starttag(self, tag, attrs):
        self.n += 1; a = dict(attrs)
        if tag == 'style': self.err('a <style>')
        for k, v in attrs:
            if k == 'style': self.err(f'an inline style on <{tag}>')
            if k.startswith('on'): self.err(f'an inline handler, {k}, on <{tag}>')
            if v and v.strip().lower().startswith('javascript:'): self.err(f'a javascript: address on <{tag}>')
        src = a.get('src') or ''
        if tag == 'script' and a.get('type') != 'application/ld+json' and (not src.startswith('/') or src.startswith('//')): self.err('an inline <script>, or one from another origin')
pages = sorted(glob.glob('**/*.html', recursive=True))
for want in ('index.html', '404.html', 'work.html'):
    if want not in pages: bad.append(f'{want}: not in the build')
for f in pages:
    p = Page(f); p.feed(open(f, encoding='utf-8').read()); p.close()
    if not p.n: bad.append(f'{f}: no tag read')
for b in bad: print('::error::' + b + ' (blocked by the CSP)')
print(f'No inline code in {len(pages)} pages' if not bad else 'FAILED'); sys.exit(1 if bad else 0)
PY
