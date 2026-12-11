#!/usr/bin/env bash
# check: The page says what it says
# enforces: page-words
# (moved verbatim from validate.yml; run from the repository root by tools/check.mjs, in bash -eo pipefail)
# plant: {"file": "build/site/index.html", "find": "Product&nbsp;Development.", "with": "Product&nbsp;Development!", "why": "the line under the name changed"}
# plant: {"file": "src/work/projects.json", "find": "\"title\": \"B2B Commerce\"", "with": "\"title\": \"B2B Commerce Platform\"", "why": "a title the source has and the page does not say"}
cd build/site
# The words on the page and in its search and share text, exactly:
# the line under the name (in its own span), the credit,
# the three links (Work, Email, LinkedIn, in that order) and the noscript address; the JSON-LD's role. /work (2026-11-30)
# says exactly its words: the lettered name (its home link), Work (its h1, for readers), its cards and the footer's three
# links. (2026-12-11) The cards are the projects of src/work/projects.json, in the source's order: each its title and its
# fact (the detail, and the years after a middle dot), then its popover's title, fact and "Please contact me to learn
# more." (tools/work.mjs writes them; the words come from the source, not here). The footer: Home, Email, LinkedIn.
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
for p in ['og:description', 'twitter:description']:
    need(re.search(r'<meta (?:property|name)="%s" content="%s">' % (p, re.escape(LINE)), src), p + ' must be the line')
ld = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', src, re.S).group(1))
need(ld.get('jobTitle') == 'Team Lead' and ld.get('sameAs') == ['https://www.linkedin.com/in/derek-z'], 'the JSON-LD role or sameAs changed')
# /work: the lettered name (the home link), the h1, its cards and their popovers, the footer's three links; nothing else
w = open('work.html', encoding='utf-8').read()
body = re.sub(r'<svg\b.*?</svg>', '', w.split('<body>', 1)[1], flags=re.S)
body = re.sub(r'<noscript>.*?</noscript>', '', re.sub(r'<!--.*?-->', '', body, flags=re.S), flags=re.S)
P = json.load(open('../../src/work/projects.json', encoding='utf-8'))['projects']
FACT = lambda p: p['detail'] + (' · ' + p['years'] if p.get('years') else '')
PROJ = ''.join(' %s %s %s %s Please contact me to learn more.' % (p['title'], FACT(p), p['title'], FACT(p)) for p in P)
WORDS = re.sub(r'\s+', ' ', 'Derek Zhou Work' + PROJ + ' Home Email LinkedIn')
need(text(body) == WORDS, '/work must say exactly its words (its projects: src/work/projects.json, npm run work), "%s", not "%s"' % (WORDS, text(body)))
need('<a class="home" href="/"><span class="visually-hidden">Derek Zhou</span><svg' in w, '/work: the lettered name is its home link')
wf = re.search(r'<footer>(.*?)</footer>', w, re.S)
need(wf and [text(a) for a in re.findall(r'<a [^>]*>(.*?)</a>', wf.group(1))] == ['Home', 'Email', 'LinkedIn'], '/work\'s footer: Home, Email, LinkedIn')
need('<footer>\n    <a href="/">Home</a>\n' in w, '/work: Home, the footer\'s first link, goes home (2026-12-11: "the work button in bottom left should turn to Home")')
need('<h1 class="visually-hidden">Work</h1>' in w, '/work: its h1, Work, kept for readers and drawn for no one')
need('<noscript><p class="noscript-email">hello&#64;derekzhou&#46;com</p></noscript>' in w, '/work: the noscript address changed')
need('<title>Work &mdash; Derek Zhou</title>' in w, '/work: the title changed')
WD = 'Selected work by Derek Zhou, a hands-on technology leader in Agentic and Generative AI, Platform Engineering, and Product Development.'
for p in ['name="description"', 'property="og:description"', 'name="twitter:description"']:
    need('<meta %s content="%s">' % (p, WD) in w, '/work: %s changed' % p)
print('the words are the page\'s own' if not fail else 'FAILED'); sys.exit(fail)
PY
