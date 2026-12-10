"""workflows_yaml.py: every workflow and action of .github parses, and has its shape (the hub, 2026-12-10: #612's
b7fae5a put a colon in a plain step name, gate.yml no longer parsed, and GitHub ran it as a file with no jobs: no
check run, and nothing said why). Each .github/workflows/*.yml (or .yaml) and .github/actions/*/action.yml is read
as YAML by PyYAML, its duplicate keys refused (GitHub refuses them); a workflow must be a mapping with its triggers
(on) and a mapping of jobs, each job a mapping; an action a mapping with its runs. Prints FILE:LINE:COL: the
parser's message for each that fails, and exits 1; else how many it read. Run from the repository root
(tools/checks/55-workflows-yaml.sh, tools/check-quick.mjs).
"""
import glob
import sys

import yaml


class Strict(yaml.SafeLoader):
    pass


def mapping(loader, node, deep=False):
    seen = {}
    for k, _ in node.value:
        key = loader.construct_object(k, deep=deep)
        if key in seen:
            raise yaml.constructor.ConstructorError('while reading a mapping', node.start_mark,
                                                    f'the key {key!r} twice (first at line {seen[key] + 1})', k.start_mark)
        seen[key] = k.start_mark.line
    return yaml.SafeLoader.construct_mapping(loader, node, deep)


Strict.add_constructor(yaml.resolver.BaseResolver.DEFAULT_MAPPING_TAG, mapping)

files = sorted(set(glob.glob('.github/workflows/*.yml') + glob.glob('.github/workflows/*.yaml')
                   + glob.glob('.github/actions/*/action.yml') + glob.glob('.github/actions/*/action.yaml')))
bad = []
for f in files:
    try:
        with open(f, encoding='utf-8') as h:
            d = yaml.load(h, Loader=Strict)
    except yaml.YAMLError as e:
        m = getattr(e, 'problem_mark', None) or getattr(e, 'context_mark', None)
        where = f'{f}:{m.line + 1}:{m.column + 1}' if m else f
        what = '; '.join(x for x in (getattr(e, 'context', None), getattr(e, 'problem', None)) if x) or str(e)
        bad.append(f'{where}: {what}')
        continue
    if f.startswith('.github/workflows/'):
        on = d.get('on', d.get(True)) if isinstance(d, dict) else None   # (PyYAML reads a bare on as YAML 1.1's true)
        jobs = d.get('jobs') if isinstance(d, dict) else None
        if on is None:
            bad.append(f'{f}:1:1: a workflow with no triggers (on)')
        if not isinstance(jobs, dict) or not jobs:
            bad.append(f'{f}:1:1: a workflow with no jobs')
        else:
            bad += [f'{f}:1:1: the job {j!r} is not a mapping' for j, v in jobs.items() if not isinstance(v, dict)]
    elif not isinstance(d, dict) or 'runs' not in d:
        bad.append(f'{f}:1:1: an action with no runs')
for b in bad:
    print('::error::' + b)
if bad:
    sys.exit(1)
print(f'workflows-yaml: {len(files)} workflow and action files parse, each with its shape')
