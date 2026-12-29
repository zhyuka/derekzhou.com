#!/usr/bin/env python3
import fnmatch, hashlib, json, os, re, shlex, signal, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SEP = {'&&', '||', ';', '|', '&', '(', ')', '\n', ';;', '|&'}
WRAP = {'sudo', 'env', 'command', 'time', 'nice', 'nohup', 'exec', 'xargs', 'timeout', 'stdbuf', 'setsid', 'ionice', 'doas'}
WORDS = {'if', 'then', 'elif', 'else', 'while', 'until', 'do', '!', '{'}
SHELLS = {'bash', 'sh', 'zsh', 'dash'}
JUDGED = SHELLS | {'git', 'gh', 'curl', 'eval'}


class Block(Exception):
    pass


_names = None
def names():
    global _names
    if _names is None:
        try:
            d = json.load(open(os.path.join(HERE, 'names.json'), encoding='utf-8'))
            _names = (d['salt'], set(d.get('hashes') or ()), max(1, int(d.get('max_words') or 1)))
        except Exception:
            _names = ('', set(), 1)
    return _names

def words(text):
    return re.findall(r'[^\W_]+', text.lower())

def norm(name):
    return ' '.join(words(name))

def digest(salt, phrase):
    return hashlib.sha256((salt + phrase).encode('utf-8')).hexdigest()

def banned_in(text):
    salt, hashes, n = names()
    if not hashes or not text:
        return None
    w = words(text)
    seen = set()
    for k in range(1, n + 1):
        for i in range(len(w) - k + 1):
            p = ' '.join(w[i:i + k])
            if p in seen:
                continue
            seen.add(p)
            h = digest(salt, p)
            if h in hashes:
                return h[:12]
    return None

def check_text(text, where):
    h = banned_in(text)
    if h:
        raise Block(f'a banned name (names.json {h}...) is in {where}. RULES.json "naming": it never goes into the repo, '
                    'a commit or a PR. Reword it; the hash is shown, not the name, on purpose.')

def added_lines(diff):
    out, f = [], '?'
    for l in diff.splitlines():
        if l.startswith('+++ '):
            f = l[6:] if l.startswith('+++ b/') else l[4:]
        elif l.startswith('+') and not l.startswith('+++'):
            out.append((f, l[1:]))
    return out

def check_diff(diff, where):
    if not names()[1]:
        return
    by = {}
    for f, l in added_lines(diff):
        by.setdefault(f, []).append(l)
    for f, ls in by.items():
        check_text('\n'.join(ls), f'{where}, {f}')


def git(cwd, *args, timeout=6):
    try:
        r = subprocess.run(['git', '-C', cwd, *args], capture_output=True, text=True, errors='replace', timeout=timeout)
    except (subprocess.TimeoutExpired, OSError):
        return ''
    return r.stdout if r.returncode == 0 else ''

def git_parts(toks):
    i, cdir = 0, None
    while i < len(toks) and toks[i].startswith('-'):
        t = toks[i]
        if t in ('-C', '-c', '--git-dir', '--work-tree', '--namespace'):
            if t == '-C' and i + 1 < len(toks):
                cdir = toks[i + 1]
            i += 2
        else:
            i += 1
    if i >= len(toks):
        return cdir, None, []
    return cdir, toks[i], toks[i + 1:]

PUSH_VAL = {'-o', '--push-option', '--repo', '--receive-pack', '--exec'}
MAIN = {'main', 'refs/heads/main', 'heads/main'}

def check_push(args, cwd):
    pos, i = [], 0
    while i < len(args):
        a = args[i]
        if a in PUSH_VAL:
            i += 2
            continue
        if a.startswith('--'):
            o = a.split('=', 1)[0]
            if o.startswith(('--for', '--m')):
                raise Block(f'`git push {o}`: no force pushes (RULES.json "git-safety"). Push a new commit instead.')
            if o.startswith(('--de', '--pru')):
                raise Block(f'`git push {o}`: never delete remote branches (RULES.json "git-safety").')
            if o.startswith(('--al', '--b')):
                raise Block(f'`git push {o}` would push main (RULES.json "merge-rights"). Push your branch by name.')
        elif a.startswith('-') and len(a) > 1:
            if 'f' in a[1:]:
                raise Block('`git push -f`: no force pushes (RULES.json "git-safety"). Push a new commit instead.')
            if 'd' in a[1:]:
                raise Block('`git push -d`: never delete remote branches (RULES.json "git-safety").')
        else:
            pos.append(a)
        i += 1
    refs = pos[1:]
    for r in refs:
        if r.startswith('+'):
            raise Block(f'`git push {r}`: a + refspec is a force push (RULES.json "git-safety").')
        if r.startswith(':'):
            raise Block(f'`git push {r}` deletes a remote branch (RULES.json "git-safety").')
        dst = r.split(':', 1)[1] if ':' in r else r
        if '*' in dst and any(fnmatch.fnmatchcase(m, dst) for m in MAIN):
            raise Block(f'`git push {r}` takes main with it (RULES.json "merge-rights"). Push your branch by name.')
        if dst in MAIN or (dst in ('HEAD', '@') and git(cwd, 'rev-parse', '--abbrev-ref', 'HEAD').strip() == 'main'):
            raise Block('a push to main: changes reach main only through a PR, merged by the owner or the merge bot '
                        '(RULES.json "merge-rights"). Push a claude/* branch and open a PR.')
    if not refs and git(cwd, 'rev-parse', '--abbrev-ref', 'HEAD').strip() == 'main':
        raise Block('`git push` from main pushes main (RULES.json "merge-rights"). Make a branch, push that.')
    if names()[1]:
        check_text(' '.join(refs + [git(cwd, 'rev-parse', '--abbrev-ref', 'HEAD')]), 'the name of the branch this push sends')
        base = git(cwd, 'merge-base', 'origin/main', 'HEAD').strip()
        if base:
            check_text(git(cwd, 'log', '--format=%B', f'{base}..HEAD'), 'a commit message this push sends')
            check_diff(git(cwd, 'diff', '-U0', '--no-color', '--no-ext-diff', base, 'HEAD'), 'what this push sends')

def added_files(args, cwd):
    if any(re.fullmatch(r'-[a-zA-Z]*[pie][a-zA-Z]*|--(patch|interactive|edit)', a) for a in args):
        return []
    return [os.path.join(cwd, m) for m in re.findall(r"^add '(.+)'$", git(cwd, 'add', '-n', *args, timeout=2), re.M)]

def check_files(paths, what):
    for f in paths:
        try:
            if os.path.getsize(f) <= 1_000_000:
                check_text(open(f, encoding='utf-8', errors='replace').read(), f'{what} {f}')
        except (OSError, ValueError):
            pass

def check_commit(args, cwd, adds_first, added):
    if not names()[1]:
        return
    for i, a in enumerate(args):
        f = None
        if a in ('-F', '--file') and i + 1 < len(args):
            f = args[i + 1]
        elif a.startswith('--file='):
            f = a[7:]
        elif re.match(r'-F.', a):
            f = a[2:]
        if f and f != '-':
            try:
                check_text(open(os.path.join(cwd, f), encoding='utf-8', errors='replace').read(), f'the message file {f}')
            except (OSError, ValueError):
                pass
    every = adds_first or any(a in ('-a', '--all') or (re.fullmatch(r'-[a-zA-Z]*a[a-zA-Z]*', a) and not a.startswith('--')) for a in args)
    check_diff(git(cwd, 'diff', '--cached', '-U0', '--no-color', '--no-ext-diff'), 'the staged diff')
    if every:
        check_diff(git(cwd, 'diff', 'HEAD', '-U0', '--no-color', '--no-ext-diff'), 'the changes this commit takes')
    check_files(added, 'the file this command adds,')


HEREDOC = re.compile(r'<<-?[ \t]*([\'"]?)([A-Za-z_][A-Za-z0-9_]*)\1')

def flatten(cmd):
    out, i, q, n, ends = [], 0, None, len(cmd), []
    while i < n:
        c = cmd[i]
        if q:
            if c == '\\' and q == '"' and i + 1 < n:
                out.append(cmd[i:i + 2]); i += 2; continue
            if c == q:
                q = None
            out.append(c); i += 1; continue
        if c == '\\' and i + 1 < n:
            out.append(cmd[i:i + 2]); i += 2; continue
        if c in '\'"':
            q = c; out.append(c); i += 1; continue
        m = HEREDOC.match(cmd, i) if c == '<' else None
        if m:
            ends.append(m.group(2)); out.append(' '); i = m.end(); continue
        if c == '\n':
            out.append(' ; '); i += 1
            while ends:
                end = ends.pop(0)
                m = re.compile(r'^[ \t]*' + re.escape(end) + r'[ \t]*$', re.M).search(cmd, i)
                i = m.end() if m else n
            continue
        out.append(c); i += 1
    return ''.join(out)

def segments(cmd):
    lx = shlex.shlex(flatten(cmd), posix=True, punctuation_chars=True)
    lx.whitespace_split = True
    lx.commenters = ''
    seg, out = [], []
    for t in lx:
        if t in SEP or set(t) <= set('&|;()'):
            if seg:
                out.append(seg)
            seg = []
        else:
            seg.append(t)
    if seg:
        out.append(seg)
    return out

def strip_wrappers(toks):
    i, wrapped = 0, False
    while i < len(toks):
        t = toks[i]
        if re.fullmatch(r'[A-Za-z_][A-Za-z0-9_]*=.*', t, re.S) or t in WORDS:
            i += 1
        elif os.path.basename(t) in WRAP:
            i += 1; wrapped = True
        else:
            break
    if wrapped and i < len(toks) and os.path.basename(toks[i]) not in JUDGED:
        i = next((k for k in range(i, len(toks)) if os.path.basename(toks[k]) in JUDGED), i)
    return toks[i:]

def substitutions(cmd):
    out, i, q, n = [], 0, None, len(cmd)
    while i < n:
        c = cmd[i]
        if c == '\\' and q != "'":
            i += 2; continue
        if q == "'":
            if c == "'":
                q = None
            i += 1; continue
        if c == "'" and q is None:
            q = c; i += 1; continue
        if c == '"':
            q = None if q else c; i += 1; continue
        if c == '`':
            j = cmd.find('`', i + 1); j = n if j < 0 else j
            out.append(cmd[i + 1:j]); i = j + 1; continue
        if cmd.startswith('$(', i):
            j = closing(cmd, i + 2)
            out.append(cmd[i + 2:j]); i = j + 1; continue
        i += 1
    return out

def closing(cmd, i):
    deep, q, n, ends = 0, None, len(cmd), []
    while i < n:
        c = cmd[i]
        if c == '\\' and q != "'":
            i += 2; continue
        if q:
            if c == q:
                q = None
            i += 1; continue
        if c in '\'"':
            q = c; i += 1; continue
        m = HEREDOC.match(cmd, i) if c == '<' else None
        if m:
            ends.append(m.group(2)); i = m.end(); continue
        if c == '\n' and ends:
            i += 1
            while ends:
                m = re.compile(r'^[ \t]*' + re.escape(ends.pop(0)) + r'[ \t]*$', re.M).search(cmd, i)
                i = m.end() if m else n
            continue
        if c == '(':
            deep += 1
        elif c == ')':
            if not deep:
                return i
            deep -= 1
        i += 1
    return n

GH_VAL = {'-R', '--repo', '-X', '--method', '-f', '--raw-field', '-F', '--field', '-H', '--header', '-q', '--jq', '-t', '--template', '--input',
          '-p', '--preview', '--cache', '--hostname'}
API_NO = {'mergePullRequest': 'a merge', 'enablePullRequestAutoMerge': 'an auto-merge', 'enqueuePullRequest': 'a merge', 'deleteRef': 'the deletion of a branch'}

def check_api(method, path, data, how):
    branch = re.search(r'\bbranch["\']?\s*[=:]\s*["\']?([^\s"\',}]+)', data)
    base = re.search(r'\bbase["\']?\s*[=:]\s*["\']?([^\s"\',}]+)', data)
    ref = re.search(r'\bgit/refs/heads/([^\s?]+)', path)
    if re.search(r'pulls/\d+/merge\b', path) or (method != 'GET' and re.search(r'/merges/?$', path) and (not base or base.group(1) in MAIN)):
        raise Block(f'a merge through {how}: only the owner or the merge bot merges (RULES.json "merge-rights").')
    if method not in ('GET', 'DELETE') and re.search(r'pulls/\d+/ccr/auto_merge\b', path):
        raise Block(f'an auto-merge through {how}: it is the owner\'s own "land it when green", never an agent\'s (RULES.json "merge-rights").')
    if ref and method == 'DELETE':
        raise Block(f'the deletion of a remote branch through {how} (RULES.json "git-safety").')
    if ref and method != 'GET' and (ref.group(1) == 'main' or re.search(r'\bforce["\']?\s*[=:]\s*["\']?true', data)):
        raise Block(f'a push to main, or a forced one, through {how} (RULES.json "merge-rights", "git-safety").')
    if method != 'GET' and re.search(r'/contents/', path) and '@file' not in data and (not branch or branch.group(1) in MAIN):
        raise Block(f'a commit to main through {how}: name your own branch, branch=claude/... (RULES.json "merge-rights").')

def check_gh(toks, cwd, whole):
    pos, opt, i = [], [], 0
    api = 'api' in toks[:4]
    while i < len(toks):
        t = toks[i]
        if t in ('-R', '--repo', '--hostname') or (api and t in GH_VAL):
            opt.append((t, toks[i + 1] if i + 1 < len(toks) else '')); i += 2; continue
        m = re.fullmatch(r'(--[a-z-]+)=(.*)', t, re.S) or (re.fullmatch(r'(-[XfFHR])(.+)', t, re.S) if api else None)
        if m:
            opt.append((m.group(1), m.group(2)))
        elif t.startswith('-'):
            opt.append((t, ''))
        else:
            pos.append(t)
        i += 1
    if pos[:2] == ['pr', 'merge']:
        raise Block('`gh pr merge`: only the owner, or the merge bot when nothing visible changes, merges '
                    '(RULES.json "merge-rights").')
    if pos[:2] == ['pr', 'close'] and any(o in ('-d', '--delete-branch') for o, v in opt) or pos[:2] == ['repo', 'delete']:
        raise Block(f'`gh {" ".join(pos[:2])}` that deletes a remote branch (RULES.json "git-safety").')
    writes = pos[:1] in (['pr'], ['issue'], ['release'], ['gist']) and pos[1:2] and pos[1] in ('create', 'new', 'edit', 'comment', 'review', 'close', 'reopen')
    files = []
    if pos[:1] == ['api']:
        fields = [v for o, v in opt if o in ('-f', '--raw-field', '-F', '--field')]
        bodies = [v for o, v in opt if o == '--input']
        method = next((v.upper() for o, v in opt if o in ('-X', '--method')), 'POST' if fields or bodies else 'GET')
        path = pos[1] if len(pos) > 1 else ''
        for t in toks:
            if re.search(r'pulls/\d+/merge\b', t):
                raise Block('a merge through `gh api`: only the owner or the merge bot merges (RULES.json "merge-rights").')
            for k, what in API_NO.items():
                if re.search(r'\b' + k + r'\b', t):
                    raise Block(f'{what} through `gh api graphql`: never an agent\'s (RULES.json "merge-rights", "git-safety").')
        check_api(method, path, '\n'.join(fields + (['@file'] if bodies else [])), '`gh api`')
        writes = method != 'GET'
        files = bodies + [v.split('=@', 1)[1] for v in fields if '=@' in v]
    elif writes:
        files = [toks[k + 1] for k, t in enumerate(toks[:-1]) if t in ('-F', '--body-file', '--notes-file')] + [v for o, v in opt if o in ('--body-file', '--notes-file') and v]
    if writes and names()[1]:
        check_text(whole, 'the gh command (what it posts)')
        check_files([os.path.join(cwd, f) for f in files if f != '-'], 'what this command posts, the file')

def check_curl(toks):
    url = next((t for t in toks if 'api.github.com/' in t), None)
    if not url:
        return
    method = next((toks[k + 1].upper() for k, t in enumerate(toks[:-1]) if t in ('-X', '--request')), None) \
        or next((t[2:].upper() for t in toks if re.fullmatch(r'-X\w+', t)), None) or next((t[10:].upper() for t in toks if t.startswith('--request=')), None)
    data = '\n'.join(toks[k + 1] for k, t in enumerate(toks[:-1]) if t in ('-d', '--data', '--data-raw', '--data-binary', '--json'))
    check_api(method or ('POST' if data else 'GET'), url, data, '`curl`')

def check_bash(cmd, cwd, depth=0, whole=None):
    whole = cmd if whole is None else whole
    if depth == 0 and names()[1] and re.search(r'\bgit\b[\s\S]*\bcommit\b', cmd):
        check_text(cmd, 'the commit command (its message)')
    try:
        segs = segments(cmd)
    except ValueError:
        return check_raw(cmd, cwd)
    if depth < 4:
        for inner in substitutions(flatten(cmd)):
            check_bash(inner, cwd, depth + 1, whole)
    adds, added = False, []
    for seg in segs:
        toks = strip_wrappers(seg)
        if not toks:
            continue
        prog = os.path.basename(toks[0])
        if prog in SHELLS and depth < 4:
            j = next((k for k in range(1, len(toks)) if re.fullmatch(r'-[a-zA-Z]*c[a-zA-Z]*', toks[k])), None)
            j = None if j is None else next((k for k in range(j + 1, len(toks)) if not toks[k].startswith('-')), None)
            if j is not None:
                check_bash(toks[j], cwd, depth + 1, whole)
            continue
        if prog == 'eval' and depth < 4:
            check_bash(' '.join(toks[1:]), cwd, depth + 1, whole)
            continue
        if prog == 'cd' and len(toks) > 1:
            cwd = os.path.join(cwd, os.path.expanduser(toks[1]))
            continue
        if prog == 'gh':
            check_gh(toks[1:], cwd, whole)
            continue
        if prog == 'curl':
            check_curl(toks[1:])
            continue
        if prog != 'git':
            continue
        cdir, sub, args = git_parts(toks[1:])
        here = os.path.join(cwd, cdir) if cdir else cwd
        if sub == 'push':
            check_push(args, here)
        elif sub == 'add':
            adds = True
            if names()[1]:
                added += added_files(args, here)
        elif sub == 'commit':
            check_commit(args, here, adds, added)
        elif sub in ('tag', 'notes', 'merge'):
            check_text(' '.join(args), f'the git {sub} command')

def check_raw(cmd, cwd):
    for part in re.split(r'&&|\|\||[;|\n]', cmd):
        if re.search(r'\bgit\b.*\bpush\b', part):
            if re.search(r'--force|--mirror|--delete|\s-[a-zA-Z]*[fd]\b|\s\+\S|\bmain\b', part):
                raise Block('a push to main, a force push or a branch deletion (RULES.json "git-safety", "merge-rights").')
        if re.search(r'\bgh\b.*\bpr\s+merge\b', part):
            raise Block('`gh pr merge`: only the owner or the merge bot merges (RULES.json "merge-rights").')


def strings(v):
    if isinstance(v, str):
        yield v
    elif isinstance(v, dict):
        for x in v.values():
            yield from strings(x)
    elif isinstance(v, list):
        for x in v:
            yield from strings(x)

def check_tool(name, inp):
    op = name.rsplit('__', 1)[-1]
    if op in ('merge_pull_request', 'enable_pr_auto_merge'):
        raise Block(f'{op}: only the owner, or the merge bot when nothing visible changes, merges (RULES.json "merge-rights").')
    if op in ('push_files', 'create_or_update_file', 'delete_file') and str(inp.get('branch', '')) in MAIN:
        raise Block(f'{op} on main: changes reach main only through a PR (RULES.json "merge-rights").')
    check_text('\n'.join(strings(inp)), f'what {op} would post')


def main():
    try:
        signal.signal(signal.SIGALRM, lambda *a: (_ for _ in ()).throw(TimeoutError()))
        signal.alarm(8)
    except Exception:
        pass
    try:
        ev = json.load(sys.stdin)
        name = ev.get('tool_name') or ''
        inp = ev.get('tool_input') or {}
        cwd = ev.get('cwd') or os.getcwd()
        if name == 'Bash':
            check_bash(str(inp.get('command') or ''), cwd)
        elif name.startswith('mcp__'):
            check_tool(name, inp)
    except Block as b:
        print(f'Blocked by .claude/hooks/guard.py: {b}', file=sys.stderr)
        sys.exit(2)
    except BaseException as e:
        if isinstance(e, SystemExit):
            raise
        print(f'guard.py: skipped its checks ({type(e).__name__}: {e}); the call goes ahead', file=sys.stderr)
    sys.exit(0)


def unread():
    salt, hashes, _ = names()
    if salt and hashes:
        return False
    print('::error::.claude/hooks/names.json cannot be read, or holds no salt or no hash: nothing would be looked for')
    return True


def scan(root='.'):
    if unread():
        return 1
    files = subprocess.run(['git', '-C', root, 'ls-files', '-z'], capture_output=True, text=True, check=True).stdout.split('\0')
    bad = 0
    for f in filter(None, files):
        p = os.path.join(root, f)
        if f.endswith('.claude/hooks/names.json') or not os.path.isfile(p):
            continue
        b = open(p, 'rb').read() if os.path.getsize(p) <= 4_000_000 else b''
        h = banned_in(f if b'\0' in b[:8192] else f + '\n' + b.decode('utf-8', 'replace'))
        if h:
            print(f'::error::{f}: a banned name (names.json {h}...). RULES.json "naming"')
            bad = 1
    print('names: no tracked file holds a banned name' if not bad else 'names: banned names found')
    return bad


def messages(root='.', base=None, event=None):
    if unread():
        return 1
    g = lambda *a: subprocess.run(['git', '-C', root, *a], capture_output=True, text=True)
    if base is None:
        r = g('merge-base', 'HEAD', 'origin/main')
        base = r.stdout.strip() if r.returncode == 0 else ''
        if not base and os.environ.get('GITHUB_ACTIONS'):
            print('::error::messages: no merge base with origin/main (the checkout needs fetch-depth 0 and origin/main)')
            return 1
    texts = []
    if base:
        log = g('log', '--format=%H%x00%B%x01', f'{base}..HEAD').stdout
        for rec in filter(None, (x.strip() for x in log.split('\x01'))):
            sha, _, body = rec.partition('\0')
            texts.append((f'commit {sha[:10]}\'s message', body))
    ev = event if event is not None else os.environ.get('GITHUB_EVENT_PATH')
    if ev and os.path.isfile(ev):
        pr = (json.load(open(ev, encoding='utf-8')) or {}).get('pull_request')
        if pr:
            texts += [(f'the PR\'s {k}', pr.get(k)) for k in ('title', 'body') if pr.get(k)]
        else:
            print('messages: no pull_request in this event (a push): the PR\'s title and body are the merge bot\'s to check, with guard.py --text')
    bad = 0
    for where, text in texts:
        h = banned_in(text)
        if h:
            print(f'::error::{where}: a banned name (names.json {h}...). RULES.json "naming": reword it (a commit: a new '
                  'commit cannot fix it; the branch is cut again without it)')
            bad = 1
    print(f'messages: {len(texts)} checked ({"from " + base[:10] if base else "no range"}), '
          + ('banned names found' if bad else 'no banned name'))
    return bad


def text_check(stream=None):
    if unread():
        return 1
    h = banned_in((stream or sys.stdin).read())
    if h:
        print(f'::error::a banned name (names.json {h}...) in the text. RULES.json "naming"')
        return 1
    print('text: no banned name')
    return 0


def selftest_messages():
    global _names
    import tempfile
    keep, salt = _names, 'selftest'
    _names = (salt, {digest(salt, 'zqplanted')}, 1)
    fails = []
    with tempfile.TemporaryDirectory() as d:
        g = lambda *a: subprocess.run(['git', '-C', d, '-c', 'user.name=t', '-c', 'user.email=t@t', *a], capture_output=True, text=True, check=True)
        g('init', '-q', '-b', 'main'); open(os.path.join(d, 'a'), 'w').write('a'); g('add', 'a'); g('commit', '-qm', 'base')
        base = g('rev-parse', 'HEAD').stdout.strip()
        open(os.path.join(d, 'a'), 'w').write('b'); g('commit', '-qam', 'a clean change')
        ev = os.path.join(d, 'event.json')
        def event(title='a title', body='a body'):
            json.dump({'pull_request': {'title': title, 'body': body}}, open(ev, 'w'))
            return ev
        cases = [('a clean range', 0, lambda: messages(d, base, event()))]
        def planted():
            open(os.path.join(d, 'a'), 'w').write('c'); g('commit', '-qam', 'after Zqplanted\'s idea')
            return messages(d, base, event())
        def push_event():
            json.dump({'ref': 'refs/heads/claude/x', 'head_commit': {'message': 'a clean change'}}, open(ev, 'w'))
            return ev
        def no_range():
            os.environ['GITHUB_ACTIONS'] = 'true'
            try: return messages(d, None, event())
            finally: os.environ.pop('GITHUB_ACTIONS', None)
        import io as _io
        cases += [('a push payload, a clean range', 0, lambda: messages(d, base, push_event())),
                  ('no merge base under GitHub Actions', 1, no_range),
                  ('--text, a clean title', 0, lambda: text_check(_io.StringIO('a clean title\na body'))),
                  ('--text, a planted title', 1, lambda: text_check(_io.StringIO('Zqplanted\'s law\n'))),
                  ('the PR title', 1, lambda: messages(d, base, event(title='Zqplanted\'s law'))),
                  ('the PR body', 1, lambda: messages(d, base, event(body='see ZQPLANTED, 1901'))),
                  ('a commit message', 1, planted)]
        import contextlib, io
        for what, want, fn in cases:
            with contextlib.redirect_stdout(io.StringIO()):
                got = fn()
            if got != want: fails.append(f'{what}: exit {got}, want {want}')
    _names = keep
    for f in fails: print('::error::--selftest-messages: ' + f)
    print('selftest: ' + ('FAILED' if fails else 'a planted name is caught in a commit message, the PR title and body and --text; a clean range and a push payload pass; no range fails under Actions'))
    return 1 if fails else 0


if __name__ == '__main__':
    if '--scan' in sys.argv:
        sys.exit(scan())
    if '--selftest-messages' in sys.argv:
        sys.exit(selftest_messages())
    if '--messages' in sys.argv:
        sys.exit(messages())
    if '--text' in sys.argv:
        sys.exit(text_check())
    main()
