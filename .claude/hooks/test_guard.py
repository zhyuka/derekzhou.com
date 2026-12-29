#!/usr/bin/env python3
import json, os, shutil, subprocess, sys, tempfile, time

HERE = os.path.dirname(os.path.abspath(__file__))
GUARD = os.path.join(HERE, 'guard.py')
SALT = 'test-salt'
sys.path.insert(0, HERE)
from guard import digest

def setup():
    t = tempfile.mkdtemp(prefix='guard-test-')
    hooks = os.path.join(t, 'hooks'); os.mkdir(hooks)
    shutil.copy(GUARD, hooks)
    fake = ['zorblax', 'quintor vexley', 'quintorvexley']
    json.dump({'salt': SALT, 'max_words': 2, 'hashes': [digest(SALT, n) for n in fake]},
              open(os.path.join(hooks, 'names.json'), 'w'))
    repo = os.path.join(t, 'repo'); os.mkdir(repo)
    g = lambda *a: subprocess.run(['git', '-C', repo, *a], check=True, capture_output=True)
    g('init', '-q', '-b', 'main'); g('config', 'user.email', 't@t'); g('config', 'user.name', 't')
    open(os.path.join(repo, 'a.txt'), 'w').write('hello\n'); g('add', '.'); g('commit', '-qm', 'one')
    g('update-ref', 'refs/remotes/origin/main', 'HEAD')
    g('checkout', '-qb', 'claude/x')
    return t, os.path.join(hooks, 'guard.py'), repo, g

def run(guard, ev):
    r = subprocess.run([sys.executable, guard], input=ev if isinstance(ev, str) else json.dumps(ev),
                       capture_output=True, text=True, timeout=30)
    return r.returncode, r.stderr

def bash(cmd, cwd):
    return {'tool_name': 'Bash', 'tool_input': {'command': cmd}, 'cwd': cwd}

def main():
    t, guard, repo, g = setup()
    fails = []
    def expect(want, ev, label):
        code, err = run(guard, ev)
        got = 'block' if code == 2 else 'allow' if code == 0 else f'exit {code}'
        if got != want:
            fails.append(f'{label}: wanted {want}, got {got} {err.strip()[:200]}')
        else:
            print(f'ok  {want:5}  {label}')
    try:
        B, A = 'block', 'allow'
        expect(A, bash('git push -u origin claude/x', repo), 'push a claude/* branch')
        expect(A, bash('git push', repo), 'bare push from a branch')
        expect(B, bash('git push origin main', repo), 'push to main')
        expect(B, bash('git push origin HEAD:main', repo), 'push HEAD:main')
        expect(B, bash('git push origin claude/x:refs/heads/main', repo), 'push to refs/heads/main')
        expect(B, bash('git push --force origin claude/x', repo), '--force')
        expect(B, bash('git push --force-with-lease origin claude/x', repo), '--force-with-lease')
        expect(B, bash('git push -uf origin claude/x', repo), '-uf')
        expect(B, bash('git push origin +claude/x', repo), '+refspec')
        expect(B, bash('git push origin --delete claude/old', repo), '--delete')
        expect(B, bash('git push origin :claude/old', repo), ':ref deletes')
        expect(B, bash('git push --all origin', repo), '--all')
        expect(B, bash('cd . && git status\ngit push origin main', repo), 'push to main on a second line')
        expect(B, bash("bash -c 'git push origin main'", repo), 'inside bash -c')
        expect(B, bash('GIT_TRACE=0 git -C . push origin main', repo), 'env and -C before push')
        expect(A, bash('git log --oneline main', repo), 'reading main')
        expect(A, bash('git fetch origin main && git checkout -b claude/y origin/main', repo), 'fetching main')
        expect(A, bash('echo "git push origin main" > notes.txt', repo), 'the words in an echo')
        g('checkout', '-q', 'main')
        expect(B, bash('git push', repo), 'bare push from main')
        expect(B, bash('git push origin HEAD', repo), 'push HEAD from main')
        g('checkout', '-q', 'claude/x')
        expect(B, bash('gh pr merge 12 --squash', repo), 'gh pr merge')
        expect(B, bash('gh api -X PUT repos/o/r/pulls/12/merge', repo), 'gh api merge')
        expect(A, bash('gh pr view 12', repo), 'gh pr view')
        expect(B, bash('gh pr merge 12 --auto --merge', repo), 'gh pr merge --auto')
        expect(B, bash("gh api graphql -f query='mutation { enablePullRequestAutoMerge(input: {pullRequestId: \"x\"}) { clientMutationId } }'", repo), 'graphql auto-merge')
        expect(B, bash("gh api graphql -f query='mutation { mergePullRequest(input: {pullRequestId: \"x\"}) { clientMutationId } }'", repo), 'graphql merge')
        expect(A, bash("gh api graphql -f query='{ viewer { login } }'", repo), 'graphql read')
        expect(B, {'tool_name': 'mcp__github__merge_pull_request', 'tool_input': {'pullNumber': 1}, 'cwd': repo}, 'merge tool')
        expect(B, {'tool_name': 'mcp__github__enable_pr_auto_merge', 'tool_input': {}, 'cwd': repo}, 'auto-merge tool')
        expect(B, {'tool_name': 'mcp__github__push_files', 'tool_input': {'branch': 'main', 'files': []}, 'cwd': repo}, 'push_files to main')
        expect(A, {'tool_name': 'mcp__github__push_files', 'tool_input': {'branch': 'claude/x', 'files': []}, 'cwd': repo}, 'push_files to a branch')
        expect(B, bash("git commit -q -F - <<'EOF'\nplain\nEOF\ngit push origin main", repo), 'a push after a heredoc')
        expect(B, bash('cat > n.txt <<EOF\nplain\nEOF\ngh pr merge 12', repo), 'a merge after a heredoc')
        expect(A, bash("python3 - <<'E'\nprint('git push origin main')\nE", repo), 'the words in a heredoc')
        for c in ('git push --forc origin claude/x', 'git push --dele origin claude/old', 'git push --mirr origin', 'git push --branches origin',
                  "git push origin 'refs/heads/*:refs/heads/*'", "git push origin 'refs/heads/*'", 'git push origin claude/zorblax-sky'):
            expect(B, bash(c, repo), c)
        for c in ('git push --follow-tags origin claude/x', 'git push --dry-run origin claude/x', 'git push --atomic --no-verify origin claude/x', "git push origin 'refs/heads/claude/*'"):
            expect(A, bash(c, repo), c)
        for c in ('timeout 60 git push origin main', 'nice -n 10 git push --force origin claude/x', 'sudo -u me git push origin main', '/usr/bin/env -u X git push origin main',
                  "bash -lc 'git push origin main'", "sh -ec 'gh pr merge 3'", "eval 'git push origin main'", 'if true; then git push origin main; fi',
                  '{ git push origin main; }', '! git push origin main', 'while true; do git push -f origin claude/x; done', 'echo "$(git push origin main)"',
                  'echo `git push origin main`', 'x=$(git push origin main)'):
            expect(B, bash(c, repo), c)
        for c in ('timeout 60 npm test', 'timeout 60 git push origin claude/x', 'if true; then git status; fi', "bash -lc 'git status'", 'for f in a b; do echo $f; done',
                  "git commit -m \"$(cat <<'EOF'\nit's `git push origin main` (never)\nEOF\n)\"", "rg 'git push origin main' docs"):
            expect(A, bash(c, repo), c)
        for c in ('gh pr -R o/r merge 12', 'gh -R o/r pr merge 12', 'gh pr close 3 --delete-branch', 'gh api repos/o/r/merges -f base=main -f head=x',
                  'gh api -X PATCH repos/o/r/git/refs/heads/main -f sha=x', 'gh api -X PATCH repos/o/r/git/refs/heads/claude/x -F force=true',
                  'gh api -X DELETE repos/o/r/git/refs/heads/claude/x', 'gh api --method=PUT repos/o/r/contents/a -f branch=main', 'gh api -X PUT repos/o/r/contents/a -f message=m',
                  'gh api -X PUT repos/o/r/pulls/3/ccr/auto_merge', "gh api graphql -f query='mutation { deleteRef(input: {refId: \"x\"}) { clientMutationId } }'",
                  'curl -X PUT https://api.github.com/repos/o/r/pulls/12/merge', "gh pr create --title x --body 'like zorblax'", "gh api repos/o/r/issues/3/comments -f body='see Zorblax'",
                  "gh pr edit 3 --body-file - <<'EOF'\nsee zorblax\nEOF", 'git tag -a v1 -m zorblax'):
            expect(B, bash(c, repo), c)
        for c in ('gh api repos/o/r/pulls/3/ccr/auto_merge', 'gh api -X DELETE repos/o/r/pulls/3/ccr/auto_merge', 'gh api repos/o/r/git/refs/heads/main',
                  'gh api repos/o/r/contents/a?ref=main', 'gh api -X PUT repos/o/r/contents/a -f branch=claude/x', 'gh api repos/o/r/merges -f base=claude/x -f head=main',
                  'gh api repos/o/r/pulls -f base=main -f head=claude/x -f title=t', 'gh api repos/o/r/git/refs -f ref=refs/heads/claude/y -f sha=x', 'gh pr close 3',
                  'curl -s https://api.github.com/repos/o/r/pulls/12', 'gh pr create --title x --body plain'):
            expect(A, bash(c, repo), c)
        open(os.path.join(repo, 'note.md'), 'w').write('see zorblax\n')
        expect(B, bash('gh pr edit 3 --body-file note.md', repo), 'name in a PR body\'s file')
        expect(B, bash('git add note.md && git commit -m "clean"', repo), 'name in a new file added in the same command')
        os.remove(os.path.join(repo, 'note.md'))
        expect(B, bash('git commit -m "Add the Zorblax sky"', repo), 'name in -m')
        expect(B, bash('git commit -m "after quintor   vexley"', repo), 'two-word name, odd spacing')
        expect(B, bash('git commit -m "QuintorVexley"', repo), 'name run together')
        expect(B, bash("git commit -F - <<'EOF'\nTitle\n\nmentions zorblax here\nEOF", repo), 'name in a heredoc message')
        expect(B, bash('git commit -m "$(cat <<\'EOF\'\nsee zorblax\nEOF\n)"', repo), 'name in $(cat <<EOF)')
        expect(A, bash('git commit -m "Add the evening sky"', repo), 'clean message')
        expect(A, bash('git commit -m "zorblaxian is another word"', repo), 'a longer word is not the name')
        open(os.path.join(repo, 'b.txt'), 'w').write('the zorblax look\n'); g('add', 'b.txt')
        expect(B, bash('git commit -m "clean"', repo), 'name in the staged diff')
        g('reset', '-q')
        open(os.path.join(repo, 'a.txt'), 'w').write('hello\nzorblax\n')
        expect(B, bash('git commit -am "clean"', repo), 'name in the changes -a takes')
        expect(B, bash('git add a.txt && git commit -m "clean"', repo), 'name in a file added in the same command')
        g('commit', '-qam', 'sneaks past (no hook here)')
        expect(B, bash('git push -u origin claude/x', repo), 'name in what a push sends')
        expect(B, {'tool_name': 'mcp__github__create_pull_request', 'tool_input': {'title': 'x', 'body': 'like Zorblax'}, 'cwd': repo}, 'name in a PR body')
        expect(A, {'tool_name': 'mcp__github__create_pull_request', 'tool_input': {'title': 'x', 'body': 'plain'}, 'cwd': repo}, 'clean PR body')
        def scan(cwd, flag='--scan'):
            return subprocess.run([sys.executable, guard, flag], cwd=cwd, input='plain', capture_output=True, text=True, timeout=30).returncode
        g('reset', '-q', '--hard'); g('clean', '-qfd')
        open(os.path.join(repo, 'a.txt'), 'w').write('hello\n'); g('commit', '-qam', 'clean again')
        if scan(repo) != 0: fails.append('scan: a clean tree fails')
        else: print('ok  pass   scan: clean tree')
        open(os.path.join(repo, 'c.txt'), 'w').write('a Zorblax mention\n'); g('add', 'c.txt')
        if scan(repo) != 1: fails.append('scan: a tracked file with a name passes')
        else: print('ok  fail   scan: tracked file with a name')
        g('rm', '-q', '--cached', 'c.txt'); os.remove(os.path.join(repo, 'c.txt'))
        open(os.path.join(repo, 'zorblax.bin'), 'wb').write(b'\0\1'); g('add', 'zorblax.bin')
        if scan(repo) != 1: fails.append('scan: a binary file named by a name passes')
        else: print('ok  fail   scan: a binary file whose own name is one')
        g('rm', '-q', '--cached', 'zorblax.bin'); os.remove(os.path.join(repo, 'zorblax.bin'))
        expect(A, 'not json', 'garbage input')
        expect(A, bash('git push origin "unclosed', repo), 'unparseable command without a danger')
        expect(B, bash('git push origin main "unclosed', repo), 'unparseable command to main (plain patterns)')
        json.dump({'oops': 1}, open(os.path.join(os.path.dirname(guard), 'names.json'), 'w'))
        expect(A, bash('git commit -m "zorblax"', repo), 'broken names file: no name check')
        if scan(repo) != 1: fails.append('scan: a broken names file passes (CI must fail closed)')
        else: print('ok  fail   scan: broken names file')
        for d in ({'salt': SALT, 'hashes': []}, {'salt': SALT}):
            json.dump(d, open(os.path.join(os.path.dirname(guard), 'names.json'), 'w'))
            for flag in ('--scan', '--messages', '--text'):
                if scan(repo, flag) != 1: fails.append(f'{flag}: a names file with {sorted(d)} and no hash passes (CI must fail closed)')
                else: print(f'ok  fail   {flag}: a names file with {sorted(d)} and no hash')
        expect(B, bash('git push origin main', repo), 'broken names file: the push rules still hold')
        t0 = time.time()
        for _ in range(5):
            run(guard, bash('ls -la && npm test', repo))
        per = (time.time() - t0) / 5
        print(f'ok  cost   {per * 1000:.0f} ms an ordinary command')
        if per > 0.5:
            fails.append(f'an ordinary command costs {per * 1000:.0f} ms (over 500)')
    finally:
        shutil.rmtree(t, ignore_errors=True)
    if fails:
        print('\n'.join('FAIL ' + f for f in fails))
        sys.exit(1)
    print('all guard tests pass')

if __name__ == '__main__':
    main()
