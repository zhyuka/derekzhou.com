#!/usr/bin/env python3
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from guard import digest, norm, words

p = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'names.json')
d = json.load(open(p, encoding='utf-8'))
have = set(d['hashes'])
new = set()
for line in sys.stdin:
    n = norm(line)
    if not n:
        continue
    for form in {n, n.replace(' ', '')}:
        new.add(digest(d['salt'], form))
    d['max_words'] = max(int(d.get('max_words') or 1), len(words(line)))
added = new - have
d['hashes'] = sorted(have | new)
with open(p, 'w', encoding='utf-8') as f:
    json.dump(d, f, indent=2)
    f.write('\n')
print(f'{len(added)} new hashes, {len(d["hashes"])} in all; max_words {d["max_words"]}')
