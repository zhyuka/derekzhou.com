import glob, json, os, re, sys

fails = []
def fail(m): fails.append(m)
try:
    data = json.load(open('RULES.json', encoding='utf-8'))
except Exception as e:
    print(f'::error::RULES.json does not parse: {e}'); sys.exit(1)

steps = set()
absences = set()
for y in glob.glob('.github/workflows/*.yml'):
    t = open(y, encoding='utf-8').read()
    steps |= {m.strip().strip('"\'') for m in re.findall(r'^\s*-\s+name:\s*(.+?)\s*$', t, re.M)}
headers = {}
SHAPE = {'check': str, 'kind': str, 'alone': bool, 'parts': int, 'apart': list, 'inputs': list, 'enforces': list, 'absences': list, 'plants-also': str}
slugs = {os.path.basename(c)[:-3] for c in glob.glob('tools/checks/*.sh')}
for j in sorted(glob.glob('tools/checks/[0-9]*.json')):
    if os.path.basename(j).removesuffix('.json').removesuffix('.plants') not in slugs: fail(f'{j}: no check beside it ({j.removesuffix(".json").removesuffix(".plants")}.sh)')
for c in sorted(glob.glob('tools/checks/*.sh')):
    j = c[:-3] + '.json'
    if not re.fullmatch(r'\d\d-[\w-]+\.sh', os.path.basename(c)): fail(f'{c}: not named NN-slug.sh: tools/check.mjs never runs it')
    try: h = json.load(open(j, encoding='utf-8'))
    except (OSError, ValueError) as e: fail(f'{j}: the header of {c} cannot be read ({e})'); continue
    if not h.get('check'): fail(f'{j}: no "check", its name'); continue
    for k, v in h.items():
        if k not in SHAPE: fail(f'{j}: {k!r} is no key of a header ({", ".join(SHAPE)})')
        elif not isinstance(v, SHAPE[k]): fail(f'{j}: "{k}" is not a {SHAPE[k].__name__}')
    if h.get('kind', 'fast') not in ('build', 'fast', 'schedule'): fail(f'{j}: kind {h["kind"]!r} is none of build, fast, schedule')
    for a in h.get('apart', []):
        if a not in slugs: fail(f'{j}: apart from {a!r}, which is no check')
    if h['check'] in steps: fail(f'{j}: the name {h["check"]!r} is another check\'s or step\'s')
    steps.add(h['check'])
    for rid in h.get('enforces', []): headers.setdefault(rid, []).append(h['check'])
    if h['check'] == 'Absences are enforced':
        absences |= set(h.get('absences', []))
wr = open('tools/checks/lib/world_rules.py', encoding='utf-8').read()
world = set(re.findall(r"fail\('([^']+)'", wr))
try:
    settings = open('.claude/settings.json', encoding='utf-8').read()
    deny = set(json.loads(settings).get('permissions', {}).get('deny', []))
except Exception as e:
    settings, deny = '', set(); fail(f'.claude/settings.json does not parse: {e}')

rules = data.get('rules')
if not isinstance(rules, list) or not rules:
    fail('RULES.json has no rules list')
    rules = []
seen = set()
for i, r in enumerate(rules):
    rid = r.get('id') if isinstance(r, dict) else None
    at = f'rule {rid or "#" + str(i)}'
    if not isinstance(rid, str) or not re.fullmatch(r'[a-z0-9]+(-[a-z0-9]+)*', rid):
        fail(f'{at}: id must be kebab-case'); continue
    if rid in seen: fail(f'{at}: id used twice')
    seen.add(rid)
    for k in ('area', 'rule'):
        if not isinstance(r.get(k), str) or not r[k].strip(): fail(f'{at}: no {k}')
    src = r.get('source')
    if not isinstance(src, list) or not src or not all(isinstance(s, dict) and set(s) <= {'quote', 'date', 'via', 'doc'} and s for s in src):
        fail(f'{at}: source must be a list of {{quote, date, via, doc}}, each with at least one')
    else:
        for s in src:
            if 'date' in s and not re.fullmatch(r'\d{4}-\d{2}-\d{2}', s['date']): fail(f'{at}: date {s["date"]!r} is not YYYY-MM-DD')
    enf = r.get('enforced_by')
    if not isinstance(enf, list) or not (enf or headers.get(rid)):
        fail(at + ': enforced_by must be a list, and the rule enforced by it or by a check’s "enforces" (tools/checks/NN-slug.json)'); continue
    for e in enf:
        k = e.get('kind') if isinstance(e, dict) else None
        if k == 'ci-step':
            if e.get('name') not in steps: fail(f'{at}: no CI step is named {e.get("name")!r}')
        elif k == 'world-rule':
            if e.get('id') not in world: fail(f'{at}: world_rules.py has no rule {e.get("id")!r}')
        elif k == 'absence':
            if e.get('number') not in absences: fail(f'{at}: "Absences are enforced" has no block ({e.get("number")})')
        elif k == 'hook':
            f = e.get('file', '')
            if not os.path.isfile(f): fail(f'{at}: hook file {f!r} is missing')
            else:
                if os.path.basename(f) not in settings: fail(f'{at}: .claude/settings.json does not run {f}')
                if f'RULES.json "{rid}"' not in open(f, encoding='utf-8').read(): fail(f'{at}: {f} does not cite RULES.json "{rid}"')
        elif k == 'permission-deny':
            if e.get('rule') not in deny: fail(f'{at}: .claude/settings.json does not deny {e.get("rule")!r}')
        elif k == 'prose':
            pass
        else:
            fail(f'{at}: unknown enforcement kind {k!r}')

for rid in sorted(set(headers) - seen): fail(', '.join(headers[rid]) + ': "enforces": ' + rid + ', but RULES.json has no rule ' + repr(rid))
for m in fails: print(f'::error::{m}')
if fails: sys.exit(1)
print('RULES.json: %d rules, every enforcement found (%d by the checks’ own headers)' % (len(rules), sum(len(v) for v in headers.values())))
