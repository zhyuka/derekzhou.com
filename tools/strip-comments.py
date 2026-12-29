import ast
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import tokenize

PINS = {
    'tree-sitter': '0.27.0',
    'tree-sitter-javascript': '0.25.0',
    'tree-sitter-typescript': '0.23.2',
    'tree-sitter-bash': '0.25.1',
    'tree-sitter-yaml': '0.7.2',
    'tree-sitter-java': '0.23.5',
    'tree-sitter-swift': '0.7.6',
    'tree-sitter-xml': '0.7.0',
    'tree-sitter-groovy': '0.1.2',
}

USAGE = '''usage: python3 tools/strip-comments.py [--check | --list | --headers] [PATH ...]
       python3 tools/strip-comments.py --merge [MAIN]

Takes every comment out of the code in the repository's test/, tools/, .github/ and .claude/ folders and its root
files, or out of each PATH given. Each language is read by a real tokenizer:
  - tree-sitter for JavaScript, TypeScript, bash, YAML, Java, Swift, XML and Gradle;
  - Python's own tokenize, and its ast for docstrings;
  - the line forms of .properties, .gitignore, .gitattributes and the deploy inputs' list.
Code inside a YAML run block, or in a bash heredoc fed to node or python, is stripped in its own language.

A line that held only comments goes whole, and a trailing comment goes with the blanks before it. Each file is
checked before it is written: the same code tokens as before, in the same order, each on the same side of every
line break, and a Python file the same ast but for its docstrings. A file that fails the check is left as it was
and named.
  --check  change nothing: name each file that still holds a comment, and exit 1 if any does
  --list   the files it would read
  --headers  only move each check's header lines (tools/checks/NN-slug.sh: check, kind, parts, alone, apart, inputs,
           plants-also, enforces, and the absences' numbers) into the JSON beside it, NN-slug.json; a full run does
           this first
  --merge MAIN  merge MAIN (origin/main by default) into this branch, either side cut before or after the comments
           went: this branch's tree, MAIN's and the merge base's are each taken through what the strip does (their
           plants moved by MAIN's tools/plants.mjs, or this branch's if MAIN has none, the checks' headers moved,
           every comment out, src/ and site/ too by MAIN's tools/checks/nocomments.mjs --strip, or this branch's)
           in worktrees of their own, then each file merged three ways, so only the code's own changes meet (two
           merge bases, as when both sides merged main, merged into one first, as git's own merge does);
           committed when nothing conflicts, else the conflicts named and left to resolve
The tokenizers are installed once, at pinned versions, into $STRIP_COMMENTS_CACHE (default ~/.cache/strip-comments).'''

LANE = ('test/', 'tools/', '.github/', '.claude/')
EXT = {'.js': 'js', '.mjs': 'js', '.cjs': 'js', '.ts': 'ts', '.sh': 'bash', '.yml': 'yaml', '.yaml': 'yaml', '.py': 'py',
       '.java': 'java', '.swift': 'swift', '.xml': 'xml', '.plist': 'xml', '.gradle': 'groovy', '.properties': 'properties'}
COMMENT = {'comment', 'line_comment', 'block_comment', 'multiline_comment', 'Comment'}
STDIN_CODE = re.compile(rb'(?:^|[\s;&|(])(node|python3?)(?:\s+-[A-Za-z]+)*\s+-(?:\s|$)')
GHEXPR = re.compile(rb'\$\{\{[^\n]*?\}\}')
OPEN = re.compile(rb'(?:[{(\[:]|\bthen|\bdo|\belse|\bin)\s*$')
CLOSE = re.compile(rb'^\s*(?:[})\]]|;;|(?:fi|done|esac|else|elif|except|finally)\b)')
TS = LANGS = None
CHECK_SH = re.compile(r'tools/checks/\d\d-[\w-]+\.sh')
TEST = re.compile(r'tools/checks/\d\d-[\w-]+\.sh|test/unit/[\w-]+\.mjs')
HEADERS = (
    ('check', re.compile(r'^# check: (.*)$'), lambda m: m.group(1)),
    ('kind', re.compile(r'^# kind: (\w+)$'), lambda m: m.group(1)),
    ('parts', re.compile(r'^# parts: (\d+)$'), lambda m: int(m.group(1))),
    ('alone', re.compile(r'^# alone: '), lambda m: True),
    ('apart', re.compile(r'^# apart: ([\w -]+?)\s*(?:\(|$)'), lambda m: m.group(1).split()),
    ('inputs', re.compile(r'^# inputs: (.+)$'), lambda m: m.group(1).split()),
    ('plants-also', re.compile(r'^# plants-also: (\S+)$'), lambda m: m.group(1)),
    ('enforces', re.compile(r'^# enforces: (\S+)\s*$'), lambda m: m.group(1)),
)
ORDER = [k for k, _, _ in HEADERS] + ['absences']
ABSENCES = 'Absences are enforced'
ABSENCE = re.compile(r'^\s*#\s*\((\d+)\)', re.M)


def lang_of(path):
    base = os.path.basename(path)
    if base in ('.gitignore', '.gitattributes') or path == '.github/ci/deploy-inputs.txt':
        return 'hashline'
    return EXT.get(os.path.splitext(base)[1])


def tokenizers():
    cache = os.environ.get('STRIP_COMMENTS_CACHE') or os.path.join(os.path.expanduser('~'), '.cache', 'strip-comments')
    site = os.path.join(cache, '-'.join(v for v in PINS.values()))
    if not os.path.isfile(os.path.join(site, '.complete')):
        os.makedirs(site, exist_ok=True)
        r = subprocess.run([sys.executable, '-m', 'pip', 'install', '--quiet', '--disable-pip-version-check', '--no-deps',
                            '--only-binary', ':all:', '--upgrade', '--target', site] + [f'{k}=={v}' for k, v in PINS.items()])
        if r.returncode:
            sys.exit('strip-comments: pip could not install the pinned tokenizers: ' + ', '.join(f'{k}=={v}' for k, v in PINS.items()))
        open(os.path.join(site, '.complete'), 'w').close()
    sys.path.insert(0, site)
    import tree_sitter
    import tree_sitter_bash
    import tree_sitter_groovy
    import tree_sitter_java
    import tree_sitter_javascript
    import tree_sitter_swift
    import tree_sitter_typescript
    import tree_sitter_xml
    import tree_sitter_yaml
    L = tree_sitter.Language
    return tree_sitter, {
        'js': L(tree_sitter_javascript.language()), 'ts': L(tree_sitter_typescript.language_typescript()),
        'bash': L(tree_sitter_bash.language()), 'yaml': L(tree_sitter_yaml.language()),
        'java': L(tree_sitter_java.language()), 'swift': L(tree_sitter_swift.language()),
        'xml': L(tree_sitter_xml.language_xml()), 'groovy': L(tree_sitter_groovy.language()),
    }


def walk(n):
    st = [n]
    while st:
        x = st.pop()
        yield x
        st.extend(reversed(x.children))


def masked(lang, b):
    if lang != 'bash':
        return b
    return GHEXPR.sub(lambda m: b'_' * len(m.group(0)), b)


def tree(lang, b):
    return TS.Parser(LANGS[lang]).parse(masked(lang, b)).root_node


def parse_errors(lang, b):
    return sum(1 for n in walk(tree(lang, b)) if n.type == 'ERROR' or n.is_missing)


def heredoc_code(b, n):
    p = n.parent
    while p is not None and p.type != 'redirected_statement':
        p = p.parent
    if p is None:
        return None
    m = STDIN_CODE.search(b[p.start_byte:n.start_byte].split(b'<<')[0])
    return None if not m else ('js' if m.group(1) == b'node' else 'py')


def run_block(b, n):
    if n.type != 'block_scalar' or not b[n.start_byte:n.start_byte + 1] == b'|':
        return False
    pair = n.parent.parent if n.parent is not None else None
    if pair is None or pair.type != 'block_mapping_pair':
        return False
    key = pair.child_by_field_name('key')
    return key is not None and b[key.start_byte:key.end_byte] == b'run'


def block_text(b, n):
    raw = b[n.start_byte:n.end_byte]
    nl = raw.find(b'\n')
    body = raw[nl + 1:]
    lines = body.split(b'\n')
    ind = min((len(l) - len(l.lstrip(b' ')) for l in lines if l.strip()), default=0)
    return n.start_byte + nl + 1, ind, b'\n'.join(l[ind:] for l in lines)


def embedded(lang, b, root):
    if lang == 'bash':
        for n in walk(root):
            if n.type == 'heredoc_body':
                sub = heredoc_code(b, n)
                if sub:
                    yield n.start_byte, n.end_byte, sub, 0
    elif lang == 'yaml':
        for n in walk(root):
            if run_block(b, n):
                start, ind, _ = block_text(b, n)
                yield start, n.end_byte, 'bash', ind


def code_tokens(lang, b):
    if lang == 'py':
        t = ast.parse(b.decode('utf8'))
        for node in ast.walk(t):
            if isinstance(node, (ast.Module, ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)) and is_doc(node):
                node.body = node.body[1:] or [ast.Pass()]
        return [ast.dump(t)]
    if lang in ('hashline', 'properties'):
        return [l for l in b.split(b'\n') if l.strip() and not is_line_comment(lang, l)]
    root = tree(lang, b)
    emb = {a: (z, sub, ind) for a, z, sub, ind in embedded(lang, b, root)}
    out, last, skip_to = [], None, -1
    for n in walk(root):
        if n.start_byte < skip_to or n.type in COMMENT:
            continue
        if n.start_byte in emb and n.type in ('heredoc_body', 'block_scalar'):
            z, sub, ind = emb[n.start_byte]
            text = b[n.start_byte:z] if lang == 'bash' else block_text(b, n)[2]
            out.append((b'<' + sub.encode() + b'>', tuple(code_tokens(sub, text))))
            skip_to, last = n.end_byte, n.end_byte
            continue
        if n.child_count == 0 and n.end_byte > n.start_byte and (lang != 'xml' or b[n.start_byte:n.end_byte].strip()):
            out.append((b[n.start_byte:n.end_byte], last is not None and b'\n' in b[last:n.start_byte]))
            last = n.end_byte
    return out


def is_doc(node):
    d = node.body[0] if node.body else None
    return isinstance(d, ast.Expr) and isinstance(d.value, ast.Constant) and isinstance(d.value.value, str)


def is_line_comment(lang, line):
    return line.lstrip().startswith((b'#', b'!') if lang == 'properties' else (b'#',))


def py_spans(b):
    src = b.decode('utf8')
    lines = src.splitlines(keepends=True)
    offs = [0]
    for l in lines:
        offs.append(offs[-1] + len(l.encode('utf8')))
    at = lambda r, c: offs[r - 1] + len(lines[r - 1][:c].encode('utf8'))
    spans, passes = [], []
    for t in tokenize.generate_tokens(io.StringIO(src).readline):
        if t.type == tokenize.COMMENT and not (t.start == (1, 0) and t.string.startswith('#!')):
            spans.append((at(*t.start), at(*t.end)))
    if '__doc__' not in src:
        for node in ast.walk(ast.parse(src)):
            if isinstance(node, (ast.Module, ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)) and is_doc(node):
                d = node.body[0]
                (passes if len(node.body) == 1 else spans).append((at(d.lineno, d.col_offset), at(d.end_lineno, d.end_col_offset)))
    return spans, passes


def comment_spans(lang, b):
    if lang == 'py':
        return py_spans(b)[0]
    if lang in ('hashline', 'properties'):
        out, o = [], 0
        for l in b.split(b'\n'):
            if is_line_comment(lang, l):
                out.append((o + len(l) - len(l.lstrip()), o + len(l)))
            o += len(l) + 1
        return out
    spans = []
    for n in walk(tree(lang, b)):
        if n.type in COMMENT and not (lang == 'bash' and n.start_byte == 0 and b.startswith(b'#!')):
            spans.append((n.start_byte, n.end_byte))
    return sorted(spans)


def edits_for(b, spans):
    out = []
    for a, z in spans:
        ls = b.rfind(b'\n', 0, a) + 1
        le = b.find(b'\n', z)
        le = len(b) if le < 0 else le
        before, after = b[ls:a], b[z:le]
        if not before.strip() and not after.strip():
            out.append(('line', ls, min(le + 1, len(b)), b''))
        elif not after.strip():
            k = a
            while k > ls and b[k - 1] in b' \t':
                k -= 1
            out.append(('cut', k, z, b''))
        elif b'\n' in b[a:z]:
            out.append(('cut', a, z, b'\n'))
        elif not before.strip() or b[a - 1] in b' \t':
            k = z
            while k < le and b[k] in b' \t':
                k += 1
            out.append(('cut', a, k, b''))
        elif b[z] in b' \t':
            out.append(('cut', a, z, b''))
        else:
            out.append(('cut', a, z, b' '))
    return out


def tidy(b, points):
    lines = b.split(b'\n')
    starts, o = [], 0
    for l in lines:
        starts.append(o)
        o += len(l) + 1
    at = sorted({next(i for i in range(len(starts) - 1, -1, -1) if starts[i] <= p) for p in points})
    drop = set()
    blank = lambda i: i < len(lines) and lines[i].strip() == b''

    def prev(i):
        j = i - 1
        while j >= 0 and j in drop:
            j -= 1
        return j

    for i in at:
        j = prev(i)
        if blank(i) and i < len(lines) - 1:
            k = i + 1
            while blank(k) and k < len(lines) - 1:
                k += 1
            if j < 0 or blank(j) or (j == 0 and lines[0].startswith(b'#!')) or OPEN.search(lines[j]) or CLOSE.match(lines[k]) or k >= len(lines) - 1 and not lines[k].strip():
                drop.add(i)
        elif j >= 0 and blank(j) and (CLOSE.match(lines[i]) or (i >= len(lines) - 1 and not lines[i].strip())):
            drop.add(j)
    return b'\n'.join(l for i, l in enumerate(lines) if i not in drop)


def strip(lang, b):
    if lang == 'py':
        spans, passes = py_spans(b)
        edits = edits_for(b, spans) + [('cut', a, z, b'pass') for a, z in passes]
    else:
        edits = edits_for(b, comment_spans(lang, b))
        if lang in ('bash', 'yaml'):
            for a, z, sub, ind in embedded(lang, b, tree(lang, b)):
                text = b[a:z] if not ind else b'\n'.join(l[ind:] for l in b[a:z].split(b'\n'))
                new = strip(sub, text)
                if ind:
                    new = b'\n'.join((b' ' * ind + l) if l.strip() else l for l in new.split(b'\n'))
                if new != b[a:z]:
                    edits.append(('cut', a, z, new))
    edits.sort(key=lambda e: (e[1], e[2]))
    out, pos, points = [], 0, []
    for kind, a, z, text in edits:
        if a < pos:
            continue
        piece = b[pos:a]
        if text == b'\n':
            piece = piece.rstrip(b' \t')
        out.append(piece)
        out.append(text)
        pos = z
        if kind == 'line':
            points.append(sum(len(x) for x in out))
    out.append(b[pos:])
    return tidy(b''.join(out), points) if points else b''.join(out)


def move_headers(root, files):
    moved = []
    for f in files:
        if not CHECK_SH.fullmatch(f):
            continue
        p = os.path.join(root, f)
        t = open(p, encoding='utf-8').read()
        j = p[:-3] + '.json'
        old = json.load(open(j, encoding='utf-8')) if os.path.isfile(j) else {}
        d, keep, seen = dict(old), [], set()
        for line in t.split('\n'):
            for k, rx, val in HEADERS:
                m = rx.match(line)
                if m:
                    if k == 'enforces':
                        d[k] = d.get(k, []) + [val(m)] * (val(m) not in d.get(k, []))
                    elif k not in seen:
                        d[k] = val(m)
                        seen.add(k)
                    break
            else:
                keep.append(line)
        if d.get('check') == ABSENCES:
            d['absences'] = sorted(set(d.get('absences', [])) | {int(n) for n in ABSENCE.findall(t)})
        if d == old and len(keep) == len(t.split('\n')):
            continue
        text = json.dumps({k: d[k] for k in ORDER if k in d}, indent=2, ensure_ascii=False)
        text = re.sub(r'\[\n\s+(\d+(?:,\n\s+\d+)*)\n\s+\]', lambda m: '[' + re.sub(r',\n\s+', ', ', m.group(1)) + ']', text)
        open(j, 'w', encoding='utf-8').write(text + '\n')
        open(p, 'w', encoding='utf-8').write('\n'.join(keep))
        moved.append(f)
    return moved


def plant_lines(root, files):
    return [f for f in files if TEST.fullmatch(f) and os.path.isfile(os.path.join(root, f)) and any(
        line.lstrip().startswith(('# plant: ', '// plant: ')) for line in open(os.path.join(root, f), encoding='utf-8'))]


def lane_files(root):
    files = subprocess.run(['git', '-C', root, 'ls-files', '-z'], capture_output=True, text=True, check=True).stdout.split('\0')
    return [f for f in files if f and (f.startswith(LANE) or '/' not in f) and lang_of(f) and os.path.isfile(os.path.join(root, f))]


def count_comments(lang, b):
    n = len(comment_spans(lang, b))
    if lang in ('bash', 'yaml'):
        for a, z, sub, ind in embedded(lang, b, tree(lang, b)):
            n += len(comment_spans(sub, b[a:z] if not ind else b'\n'.join(l[ind:] for l in b[a:z].split(b'\n'))))
    return n


def strip_files(root, files):
    changed, bad = 0, []
    for f in files:
        lang, p = lang_of(f), os.path.join(root, f)
        if not lang or not os.path.isfile(p):
            continue
        b = open(p, 'rb').read()
        new = strip(lang, b)
        if new == b:
            continue
        if code_tokens(lang, new) != code_tokens(lang, b):
            bad.append(f + ': its code tokens would change: left as it was')
        elif lang not in ('py', 'hashline', 'properties') and parse_errors(lang, new) > parse_errors(lang, b):
            bad.append(f + ': it would parse worse: left as it was')
        elif any(l != l.rstrip() for l in new.split(b'\n')) and not any(l != l.rstrip() for l in b.split(b'\n')):
            bad.append(f + ': it would hold trailing blanks: left as it was')
        else:
            open(p, 'wb').write(new)
            changed += 1
    return changed, bad


def git(root, args, check=False):
    r = subprocess.run(['git', '-C', root] + args, capture_output=True)
    if check and r.returncode != 0:
        raise SystemExit('strip-comments: git ' + ' '.join(args) + ' failed:\n' + r.stderr.decode(errors='replace'))
    return r


def in_lane(f):
    return f.startswith(LANE) or '/' not in f


WIDE = ('src/', 'site/')
WIDE_FILE = re.compile(r'(\.(js|mjs|cjs|glsl|css|html|htm|svg)|/(_headers|_redirects|robots\.txt|security\.txt))$')
WIDE_TOOL = 'tools/checks/nocomments.mjs'


def wide_tool(root, revs):
    for rev in revs:
        r = git(root, ['show', rev + ':' + WIDE_TOOL])
        if r.returncode == 0 and b"'--strip'" in r.stdout:
            return r.stdout
    return None


def strip_wide(root, tool):
    tmp = os.path.join(root, os.path.dirname(WIDE_TOOL), '.strip-comments-wide.mjs')
    open(tmp, 'wb').write(tool)
    try:
        r = subprocess.run(['node', tmp, '--strip'], cwd=root, capture_output=True)
    finally:
        os.remove(tmp)
    if r.returncode != 0:
        raise SystemExit('strip-comments: src/ and site/ could not be stripped (npm ci first?):\n' + r.stderr.decode(errors='replace'))


def normalize(root, ref, wide=None):
    planted = plant_lines(root, lane_files(root))
    if planted:
        mjs = git(root, ['show', ref + ':tools/plants.mjs'])
        if mjs.returncode != 0:
            raise SystemExit('strip-comments: neither side has tools/plants.mjs to move the plants written as comments')
        fd, tmp = tempfile.mkstemp(suffix='.mjs')
        os.write(fd, mjs.stdout)
        os.close(fd)
        try:
            r = subprocess.run(['node', tmp, 'move'], cwd=root, capture_output=True)
        finally:
            os.remove(tmp)
        if r.returncode != 0 or plant_lines(root, lane_files(root)):
            raise SystemExit('strip-comments: the plants could not be moved:\n' + r.stderr.decode(errors='replace'))
    files = lane_files(root)
    move_headers(root, files)
    out = strip_files(root, files)
    if wide:
        strip_wide(root, wide)
    return out


def merge_base(root, a, b):
    bases = git(root, ['merge-base', '--all', a, b], True).stdout.decode().split()
    while len(bases) > 1:
        x, y = bases.pop(), bases.pop()
        r = git(root, ['merge-tree', '--write-tree', x, y])
        if r.returncode not in (0, 1):
            raise SystemExit('strip-comments: git merge-tree failed on the merge bases ' + x[:10] + ' and ' + y[:10])
        tree = r.stdout.decode().split('\n')[0]
        msg = 'strip-comments: the merge bases ' + x[:10] + ' and ' + y[:10] + ' merged'
        bases.append(git(root, ['commit-tree', tree, '-p', x, '-p', y, '-m', msg], True).stdout.decode().strip())
    return bases[0]


def merge(root, ref):
    if git(root, ['status', '--porcelain', '--untracked-files=no']).stdout.strip():
        print('strip-comments: commit or stash your changes first (--merge merges)', file=sys.stderr)
        return 1
    if git(root, ['rev-parse', '-q', '--verify', ref + '^{commit}']).returncode != 0:
        print('strip-comments: no ' + ref + ' (git fetch origin main first)', file=sys.stderr)
        return 1
    mb = merge_base(root, 'HEAD', ref)
    has = lambda rev: git(root, ['cat-file', '-e', rev + ':tools/plants.mjs']).returncode == 0
    head = git(root, ['rev-parse', 'HEAD'], True).stdout.decode().strip()
    movers = ref if has(ref) else head
    wide = wide_tool(root, (ref, head))
    scope = lambda f: in_lane(f) or (wide is not None and f.startswith(WIDE) and WIDE_FILE.search('/' + f) is not None)
    gitdir = os.path.join(root, git(root, ['rev-parse', '--git-dir'], True).stdout.decode().strip())
    tmp = tempfile.mkdtemp(prefix='strip-comments-', dir=os.path.realpath(gitdir))
    trees, bad = {}, []
    try:
        for name, rev in (('ours', 'HEAD'), ('base', mb), ('theirs', ref)):
            trees[name] = os.path.join(tmp, name)
            git(root, ['worktree', 'add', '-q', '--detach', trees[name], rev], True)
            bad += normalize(trees[name], movers, wide)[1]
        listed = lambda d: git(d, ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], True).stdout.decode().split('\0')
        paths = {f for d in trees.values() for f in listed(d) if f and scope(f)}
        git(root, ['merge', '--no-commit', '--no-ff', ref])
        if git(root, ['rev-parse', '-q', '--verify', 'MERGE_HEAD']).returncode != 0:
            print('strip-comments: the merge of ' + ref + ' did not start', file=sys.stderr)
            return 1
        read = lambda d, f: open(os.path.join(d, f), 'rb').read() if os.path.isfile(os.path.join(d, f)) else None
        left = []
        for f in sorted(paths):
            o, ba, t = read(trees['ours'], f), read(trees['base'], f), read(trees['theirs'], f)
            if o == t or ba == t:
                res, ok = o, True
            elif ba == o:
                res, ok = t, True
            elif None in (o, ba, t):
                left.append(f)
                continue
            else:
                three = []
                for n, x in (('ours', o), ('base', ba), ('theirs', t)):
                    three.append(os.path.join(tmp, n + '.file'))
                    open(three[-1], 'wb').write(x)
                m = git(root, ['merge-file', '-p', '-L', 'HEAD', '-L', 'merge base, comments out', '-L', ref] + three)
                if m.returncode < 0 or m.returncode > 127:
                    raise SystemExit('strip-comments: git merge-file failed on ' + f)
                res, ok = m.stdout, m.returncode == 0
            p = os.path.join(root, f)
            if res is None:
                if os.path.lexists(p):
                    os.remove(p)
                git(root, ['rm', '-q', '--cached', '--ignore-unmatch', '--', f])
                continue
            if read(root, f) != res:
                os.makedirs(os.path.dirname(p) or '.', exist_ok=True)
                open(p, 'wb').write(res)
            src = os.path.join(trees['ours' if o is not None else 'theirs'], f)
            if os.path.isfile(src) and os.access(src, os.X_OK):
                os.chmod(p, os.stat(p).st_mode | 0o111)
            if ok:
                git(root, ['add', '--', f], True)
            else:
                left.append(f)
    finally:
        for d in trees.values():
            git(root, ['worktree', 'remove', '--force', d])
        shutil.rmtree(tmp, ignore_errors=True)
    for x in bad:
        print('strip-comments: ' + x, file=sys.stderr)
    unmerged = sorted(set(left) | {l.split('\t')[1] for l in git(root, ['ls-files', '-u']).stdout.decode().split('\n') if '\t' in l})
    said = f'strip-comments: {ref} merged, it, this branch and their merge base each taken through the strip first'
    if unmerged:
        print(said + f'; it stopped on {len(unmerged)} conflict(s) of the code\'s own: ' + ', '.join(unmerged) + '. Resolve them and commit'
              + ' (or start over: git merge --abort && git checkout HEAD -- .)')
        return 1
    git(root, ['commit', '-q', '--no-edit'], True)
    print(said + ', committed')
    return 0


def main(argv):
    global TS, LANGS
    if '-h' in argv or '--help' in argv:
        print(USAGE)
        return 0
    root = subprocess.run(['git', 'rev-parse', '--show-toplevel'], capture_output=True, text=True, check=True).stdout.strip()
    if '--merge' in argv:
        k = argv.index('--merge')
        ref = argv[k + 1] if k + 1 < len(argv) and not argv[k + 1].startswith('--') else 'origin/main'
        TS, LANGS = tokenizers()
        return merge(root, ref)
    files = [a for a in argv if not a.startswith('--')] or lane_files(root)
    if '--list' in argv:
        print('\n'.join(files))
        return 0
    check = '--check' in argv
    if not check:
        planted = plant_lines(root, files)
        if planted:
            print('strip-comments: plants still written as comments in ' + ', '.join(planted) + ': move them first '
                  '(node tools/plants.mjs move, or carry), then run this again', file=sys.stderr)
            return 1
        moved = move_headers(root, files)
        if moved:
            print(f'strip-comments: {len(moved)} check(s) header moved into the JSON beside it')
        if '--headers' in argv:
            return 0
    TS, LANGS = tokenizers()
    if check:
        left = [(f, n) for f in files if lang_of(f) and os.path.isfile(os.path.join(root, f))
                for n in [count_comments(lang_of(f), open(os.path.join(root, f), 'rb').read())] if n]
        for f, n in left:
            print(f'{f}: {n} comment(s)')
        print(f'strip-comments: {len(left)} of {len(files)} file(s) hold a comment')
        return 1 if left else 0
    changed, bad = strip_files(root, files)
    for x in bad:
        print('strip-comments: ' + x, file=sys.stderr)
    print(f'strip-comments: {changed} of {len(files)} file(s) stripped' + (f'; {len(bad)} left as they were' if bad else ''))
    return 1 if bad else 0

if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
