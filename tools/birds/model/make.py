#!/usr/bin/env python3
"""make.py: makes the ink birds' measured wingbeat, src/birds/model/model.js, from the data in tools/birds/model/data/.

  python3 -I tools/birds/model/make.py           write src/birds/model/model.js and tools/birds/model/model_full.json
  python3 -I tools/birds/model/make.py --check   write nothing; exit 1 unless both files are what this makes, byte for byte

Three steps: build_model.py turns the measured data into a per-kind model (harmonic channels, with the settings in
settings.json); solve.js solves the rig's angles on the faceted M (src/birds/model/facetform.js, facetpose.js and
wingmodel.js) so the posed form shows the measured observables; then the served copy is written.

The full model, every number with its source, basis, licence and notes, is model_full.json, kept here and never
served. The served copy keeps every number exactly as the full model has it and drops every note (each string
property, and the text label at the end of a list of numbers), with one credits comment at its top
(the owner's choice, 2026-11-06: "Strip notes, keep 1 credit line"). Needs numpy (BSD) and node.
"""
import json, os, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
REPO = os.path.dirname(REPO)   # (tools/birds/model/ -> the repository)
FORM = os.path.join(REPO, 'src', 'birds', 'model')
SERVED = os.path.join(FORM, 'model.js')
FULL = os.path.join(HERE, 'model_full.json')


def run(cmd, env=None):
    e = dict(os.environ); e.update(env or {})
    r = subprocess.run(cmd, env=e, capture_output=True, text=True)
    if r.returncode:
        sys.stderr.write(r.stdout[-2000:] + r.stderr[-2000:])
        raise SystemExit('make.py: failed: ' + ' '.join(cmd))


def strip(o):
    """the served copy: every number kept, every note dropped"""
    if isinstance(o, dict):
        return {k: strip(v) for k, v in o.items() if not isinstance(v, str)}
    if isinstance(o, list):
        if any(isinstance(x, str) for x in o) and any(not isinstance(x, str) for x in o):
            return [strip(x) for x in o if not isinstance(x, str)]   # (numbers with a text label: the label dropped)
        return [strip(x) for x in o]   # (a list of names, such as a rig's solved channels, is data: kept)
    return o


def make(tmp):
    S = json.load(open(os.path.join(HERE, 'settings.json')))
    ss = os.path.join(tmp, 'stroke_scale.json'); json.dump(S['stroke_scale'], open(ss, 'w'))
    raw, solved = os.path.join(tmp, 'raw.json'), os.path.join(tmp, 'solved.json')
    run([sys.executable, '-I', os.path.join(HERE, 'build_model.py'), os.path.join(HERE, 'data'), raw],
        {'STROKE_SCALE': ss, 'HERON': json.dumps(S['heron'])})
    run(['node', os.path.join(HERE, 'solve.js'), FORM, raw, solved])
    full = open(solved).read()
    served = 'self.WINGMODEL_DATA = ' + json.dumps(strip(json.loads(full)), separators=(',', ':')) + ';\n'
    return full, served


def main():
    check = sys.argv[1:] == ['--check']
    with tempfile.TemporaryDirectory() as tmp:
        full, served = make(tmp)
    if check:
        bad = 0
        for p, t in ((FULL, full), (SERVED, served)):
            if not os.path.exists(p) or open(p, encoding='utf-8').read() != t:
                print('::error::' + os.path.relpath(p, REPO) + ' is not what tools/birds/model/make.py makes (run it and commit the result)'); bad = 1
        if bad: sys.exit(1)
        print('make.py: model.js and model_full.json are what the data and the settings make (%d bytes served)' % len(served.encode()))
        return
    open(FULL, 'w').write(full); open(SERVED, 'w').write(served)
    print('make.py: wrote %s (%d bytes) and %s' % (os.path.relpath(SERVED, REPO), len(served.encode()), os.path.relpath(FULL, REPO)))


if __name__ == '__main__':
    main()
