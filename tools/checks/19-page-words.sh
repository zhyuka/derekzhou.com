#!/usr/bin/env bash
cd build/site
python3 - <<'PY'
import html as H, json, re, sys
src = open('index.html', encoding='utf-8').read()
LINE = 'Hands-on technology leader in Agentic and Generative AI, Platform Engineering, and Product Development.'
def text(s): return re.sub(r'\s+', ' ', H.unescape(re.sub(r'<[^>]+>', '', s)).replace(' ', ' ').replace('⁠', '')).strip()
fail = 0
def need(ok, what):
    global fail
    if not ok: print('::error::' + what); fail = 1
m = re.search(r'<p class="words"><span>(.*?)</span></p>', src, re.S)
need(m and text(m.group(1)) == LINE, 'the line under the name must read "%s" in <p class="words"><span>' % LINE)
m = re.search(r'<p class="credit">(.*?)</p>', src, re.S)
need(m and text(m.group(1)) == 'Team Lead · Accenture Song · 2022 – Now', 'the credit must read "Team Lead · Accenture Song · 2022 – Now"')
need('<a href="/work" id="work-link" aria-label="Derek Zhou\'s work">Work</a>' in src, 'the Work link changed')
need('<a href="#" id="email-link" aria-label="Send email to Derek Zhou">Email</a>' in src, 'the Email link changed')
foot = re.search(r'<footer>(.*?)</footer>', src, re.S)
need(foot and [text(a) for a in re.findall(r'<a [^>]*>(.*?)</a>', foot.group(1))] == ['Work', 'Email', 'LinkedIn'], 'the footer\'s links must be Work, Email, LinkedIn, in that order')
need('<a href="https://www.linkedin.com/in/derek-z" rel="me" aria-label="Derek Zhou on LinkedIn">LinkedIn</a>' in src, 'the LinkedIn link changed')
need('<noscript><p class="noscript-email">hello&#64;derekzhou&#46;com</p></noscript>' in src, 'the noscript address changed')
need('<title>Derek Zhou &mdash; Technology Leader</title>' in src, 'the title changed')
need('<meta name="description" content="Derek Zhou is a hands-on technology leader in Agentic and Generative AI, Platform Engineering, and Product Development.">' in src, 'the meta description changed')
def body_text(s):
    b = re.sub(r'<svg\b.*?</svg>', '', s.split('<body>', 1)[1], flags=re.S)
    return text(re.sub(r'<(noscript|script)\b.*?</\1>', '', re.sub(r'<!--.*?-->', '', b, flags=re.S), flags=re.S))
HOME = ' '.join(['Derek Zhou', LINE, 'Team Lead · Accenture Song · 2022 – Now', 'Work Email LinkedIn'])
need(body_text(src) == HOME, 'the page must say exactly its words, "%s", not "%s"' % (HOME, body_text(src)))
E404 = body_text(open('404.html', encoding='utf-8').read())
need(E404 == '404 Back to derekzhou.com', '404.html must say exactly "404 Back to derekzhou.com", not "%s"' % E404)
for p in ['og:title', 'twitter:title']:
    need(re.findall(r'<meta (?:property|name)="%s" content="([^"]*)">' % p, src) == ['Derek Zhou — Technology Leader'], p + ' must be the title, once')
for p in ['og:description', 'twitter:description']:
    need(re.search(r'<meta (?:property|name)="%s" content="%s">' % (p, re.escape(LINE)), src), p + ' must be the line')
ld = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', src, re.S).group(1))
need(ld.get('jobTitle') == 'Team Lead' and ld.get('sameAs') == ['https://www.linkedin.com/in/derek-z'], 'the JSON-LD role or sameAs changed')
w = open('work.html', encoding='utf-8').read()
P = [re.sub(r'\[([^\[\]]*)\]\(([^()\s]*)\)', r'\1', p) for p in json.load(open('../../src/work/projects.json', encoding='utf-8'))['paragraphs']]
WORDS = re.sub(r'\s+', ' ', ' '.join(['Derek Zhou Work'] + P + ['Home Email LinkedIn']))
need(body_text(w) == WORDS, '/work must say exactly its words (its paragraphs: src/work/projects.json, npm run work), "%s", not "%s"' % (WORDS, body_text(w)))
need([text(x) for x in re.findall(r'<p>(.*?)</p>', w)] == P, '/work: each paragraph of src/work/projects.json its own <p>, in order (npm run work)')
need('<a class="home" href="/"><span class="visually-hidden">Derek Zhou</span><svg' in w, '/work: the lettered name is its home link')
wf = re.search(r'<footer>(.*?)</footer>', w, re.S)
need(wf and [text(a) for a in re.findall(r'<a [^>]*>(.*?)</a>', wf.group(1))] == ['Home', 'Email', 'LinkedIn'], '/work\'s footer: Home, Email, LinkedIn')
need('<footer>\n    <a href="/">Home</a>\n' in w, '/work: Home, the footer\'s first link, goes home (2026-12-11: "the work button in bottom left should turn to Home")')
need('<h1 class="visually-hidden">Work</h1>' in w, '/work: its h1, Work, kept for readers and drawn for no one')
need('<noscript><p class="noscript-email">hello&#64;derekzhou&#46;com</p></noscript>' in w, '/work: the noscript address changed')
need('<title>Work &mdash; Derek Zhou</title>' in w, '/work: the title changed')
WD = 'Selected work by Derek Zhou, a hands-on technology leader in Agentic and Generative AI, Platform Engineering, and Product Development.'
for p in ['og:title', 'twitter:title']:
    need(re.findall(r'<meta (?:property|name)="%s" content="([^"]*)">' % p, w) == ['Work — Derek Zhou'], '/work: %s must be the title, once' % p)
for p in ['name="description"', 'property="og:description"', 'name="twitter:description"']:
    need('<meta %s content="%s">' % (p, WD) in w, '/work: %s changed' % p)
print('the words are the page\'s own' if not fail else 'FAILED'); sys.exit(fail)
PY
