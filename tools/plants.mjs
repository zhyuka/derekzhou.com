// plants.mjs: the checks' planted failures are data, each test's in the JSON beside it (tools/checks/NN-slug.plants.json
// beside tools/checks/NN-slug.sh, test/unit/<area>.plants.json beside test/unit/<area>.mjs): one object keyed by the
// test the plants prove, its plants one a line (tools/check.mjs --prove reads them). Until 2026-12-28 they were comment
// lines in the tests themselves (`# plant: {json}`, `// plant: {json}`); this carries such lines over.
//   node tools/plants.mjs carry [MAIN]   on a branch cut before the move (MAIN: default origin/main; the tree clean):
//                                        MAIN merged in, each test merged against a base with its plant lines out too
//                                        (no conflict on a plant line), and what the branch changed in its plants since
//                                        the merge base (added, re-aimed, dropped) applied to MAIN's JSON, in the merge
//                                        commit; a conflict of the code's own is left to resolve and commit, the plants
//                                        carried already. On a branch past the move: any plant comment line still in a
//                                        test moved into its JSON, left for you to commit.
//   node tools/plants.mjs move           every plant comment line in the work tree moved into its JSON (carry, past the move)
//   node tools/plants.mjs list [REV]      every plant, one a line: the test it proves, then the plant (REV: from git, in
//                                        either form; the proof that the move kept every plant and its test)
// Node's own modules alone, so a branch without this file runs main's copy:
//   git fetch origin main && git show FETCH_HEAD:tools/plants.mjs > "${TMPDIR:-/tmp}/plants.mjs" && node "${TMPDIR:-/tmp}/plants.mjs" carry FETCH_HEAD
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';

const ROOT = (() => { const r = spawnSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }); if (r.status !== 0) { console.error('plants: not in a git repository'); process.exit(2); } return r.stdout.trim(); })();
const git = (args, opts = {}) => spawnSync('git', args, Object.assign({ cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 }, opts));
const must = (args) => { const r = git(args); if (r.status !== 0) { console.error(`plants: git ${args.join(' ')} failed:\n${r.stderr || r.stdout}`); process.exit(1); } return r.stdout; };
const MARK = { '.sh': '# plant: ', '.mjs': '// plant: ' };
const isTest = (f) => /^tools\/checks\/\d\d-[\w-]+\.sh$/.test(f) || /^test\/unit\/[\w-]+\.mjs$/.test(f);
const jsonOf = (t) => t.replace(/\.[^./]+$/, '') + '.plants.json';
const testOf = (j) => { const b = j.replace(/\.plants\.json$/, ''); return b + (b.startsWith('tools/checks/') ? '.sh' : '.mjs'); };
const isJson = (f) => /^tools\/checks\/\d\d-[\w-]+\.plants\.json$/.test(f) || /^test\/unit\/[\w-]+\.plants\.json$/.test(f);

// a plants file's text: one key, the test, its plants one a line as written (a plant's text is kept byte for byte: the
// secrets check's plant spells its token with a \u escape, which a parse and a write would undo)
function render(test, lines) {
  if (!lines.length) return null;
  return '{\n  ' + JSON.stringify(test) + ': [\n' + lines.map((l, i) => '    ' + l + (i < lines.length - 1 ? ',' : '')).join('\n') + '\n  ]\n}\n';
}
// its plants' lines back, as written; and each checked against the parse of the whole
function linesOf(text, where) {
  const d = JSON.parse(text), keys = Object.keys(d);
  if (keys.length !== 1 || !Array.isArray(d[keys[0]])) throw new Error(where + ': not one key and its list of plants');
  const ls = text.split('\n').filter((l) => /^ {4}\{/.test(l)).map((l) => l.slice(4).replace(/,$/, ''));
  if (ls.length !== d[keys[0]].length || ls.some((l, i) => JSON.stringify(JSON.parse(l)) !== JSON.stringify(d[keys[0]][i]))) throw new Error(where + ': not one plant a line (as tools/plants.mjs writes it)');
  return { test: keys[0], lines: ls };
}
const commentLines = (f, text) => { const m = MARK[path.extname(f)]; return text.split('\n').filter((l) => l.startsWith(m)).map((l) => l.slice(m.length).replace(/\s+$/, '')); };
const strip = (f, text) => { const m = MARK[path.extname(f)]; return text.split('\n').filter((l) => !l.startsWith(m)).join('\n'); };

// every test's plants at a tree, in either form: Map test -> [line] (the comment lines first, then the JSON's)
function plantsAt(rev) {
  const files = rev ? must(['ls-tree', '-r', '--name-only', rev]).split('\n').filter(Boolean) : must(['ls-files', '--cached', '--others', '--exclude-standard']).split('\n').filter(Boolean).filter((f) => fs.existsSync(path.join(ROOT, f)));
  const read = (f) => (rev ? must(['show', `${rev}:${f}`]) : fs.readFileSync(path.join(ROOT, f), 'utf8'));
  const out = new Map(), add = (t, ls) => { if (ls.length) out.set(t, (out.get(t) || []).concat(ls)); };
  for (const f of files.filter(isTest).sort()) add(f, commentLines(f, read(f)));
  for (const j of files.filter(isJson).sort()) { const { test, lines } = linesOf(read(j), j); if (test !== testOf(j)) throw new Error(j + ': keyed by ' + test + ', not the test beside it'); add(test, lines); }
  return out;
}
const id = (l) => JSON.stringify(JSON.parse(l));

// a branch's change to its plants since the merge base, applied to another tree's: dropped ones out, added ones in after
// the plant before them on the branch (else before the one after them, else at the end)
function delta(base, head) {
  const out = [];
  for (const t of new Set([...base.keys(), ...head.keys()])) {
    const b = (base.get(t) || []).map(id), h = head.get(t) || [], hid = h.map(id);
    const dropped = b.filter((x) => !hid.includes(x)), added = h.map((l, i) => ({ l, prev: i ? hid[i - 1] : null, next: i < h.length - 1 ? hid[i + 1] : null })).filter((x) => !b.includes(id(x.l)));
    if (dropped.length || added.length) out.push({ test: t, dropped, added });
  }
  return out;
}
function apply(d) {
  let n = 0;
  for (const { test, dropped, added } of d) {
    const j = jsonOf(test), file = path.join(ROOT, j);
    let lines = fs.existsSync(file) ? linesOf(fs.readFileSync(file, 'utf8'), j).lines : [];
    lines = lines.filter((l) => !dropped.includes(id(l)));
    for (const a of added) {
      if (lines.some((l) => id(l) === id(a.l))) continue;
      let k = a.prev ? lines.findIndex((l) => id(l) === a.prev) + 1 : 0;
      if (a.prev && k === 0) { const nx = a.next ? lines.findIndex((l) => id(l) === a.next) : -1; k = nx >= 0 ? nx : lines.length; }
      lines.splice(k, 0, a.l); n++;
    }
    const text = render(test, lines);
    if (text) fs.writeFileSync(file, text); else if (fs.existsSync(file)) fs.rmSync(file);
  }
  return n;
}
// every plant comment line in the work tree moved into the JSON beside its test (appended, in order)
function moveComments() {
  let n = 0;
  for (const f of must(['ls-files', '--cached', '--others', '--exclude-standard']).split('\n').filter(isTest).sort()) {
    const file = path.join(ROOT, f); if (!fs.existsSync(file)) continue;
    const text = fs.readFileSync(file, 'utf8'), ls = commentLines(f, text); if (!ls.length) continue;
    for (const l of ls) JSON.parse(l);   // (a line that is not JSON stops here, nothing written)
    const j = jsonOf(f), had = fs.existsSync(path.join(ROOT, j)) ? linesOf(fs.readFileSync(path.join(ROOT, j), 'utf8'), j).lines : [];
    const ids = new Set(had.map(id));
    fs.writeFileSync(path.join(ROOT, j), render(f, had.concat(ls.filter((l) => !ids.has(id(l))))));
    fs.writeFileSync(file, strip(f, text)); n += ls.length;
  }
  return n;
}

const [cmd, ...args] = process.argv.slice(2);
if (cmd === 'list') {
  const m = plantsAt(args[0] || null); let n = 0;
  for (const [t, ls] of [...m].sort((a, b) => (a[0] < b[0] ? -1 : 1))) for (const l of ls) { console.log(t + '\t' + id(l)); n++; }
  console.error(`plants: ${n} plants in ${m.size} tests`);
} else if (cmd === 'move') {
  const n = moveComments();
  console.log(n ? `plants: ${n} plant comment line(s) moved into the JSON beside their tests: commit them` : 'plants: no plant comment line left: nothing to move');
} else if (cmd === 'carry') {
  const main = args[0] || 'origin/main';
  if (git(['status', '--porcelain', '--untracked-files=no']).stdout.trim()) { console.error('plants: commit or stash your changes first (carry merges)'); process.exit(1); }
  if (must(['ls-tree', '-r', '--name-only', 'HEAD']).split('\n').some(isJson)) {   // (past the move: only comment lines left behind, by habit or a merge)
    const n = moveComments();
    console.log(n ? `plants: ${n} plant comment line(s) moved into the JSON beside their tests: commit them` : 'plants: no plant comment line left: nothing to carry');
    process.exit(0);
  }
  if (git(['rev-parse', '-q', '--verify', main + '^{commit}']).status !== 0) { console.error('plants: no ' + main + ' (git fetch origin main first)'); process.exit(1); }
  if (!must(['ls-tree', '-r', '--name-only', main]).split('\n').some(isJson)) { console.error('plants: ' + main + ' has no plants as data yet: nothing to carry'); process.exit(1); }
  const mb = must(['merge-base', 'HEAD', main]).trim(), d = delta(plantsAt(mb), plantsAt('HEAD'));
  const tree = (rev) => new Set(must(['ls-tree', '-r', '--name-only', rev]).split('\n').filter(isTest));
  const inMb = tree(mb), inHead = tree('HEAD'), inMain = tree(main);
  git(['merge', '--no-commit', '--no-ff', main], { stdio: ['ignore', 'ignore', 'inherit'] });
  if (git(['rev-parse', '-q', '--verify', 'MERGE_HEAD']).status !== 0) { console.error('plants: the merge of ' + main + ' did not start'); process.exit(1); }
  // each test both sides kept, merged again against its merge base with the plant lines out of it too: main took them
  // out, the branch's are carried by the delta, so only the code's own changes meet (git's merge saw main's removal
  // beside main's new code as one change, and the branch's removal as another)
  const tmp = fs.mkdtempSync(path.join(fs.realpathSync(path.join(ROOT, must(['rev-parse', '--git-dir']).trim())), 'plants-'));
  const left = [];
  for (const f of [...inHead].filter((x) => inMb.has(x) && inMain.has(x)).sort()) {
    const w = (n, t) => { const q = path.join(tmp, n); fs.writeFileSync(q, t); return q; };
    const o = w('ours', strip(f, must(['show', `HEAD:${f}`]))), b = w('base', strip(f, must(['show', `${mb}:${f}`]))), t = w('theirs', must(['show', `${main}:${f}`]));
    const r = git(['merge-file', '-p', '-L', 'HEAD', '-L', 'merge base', '-L', main, o, b, t]);
    if (r.status < 0 || r.status > 127) { console.error(`plants: git merge-file failed on ${f}`); process.exit(1); }
    fs.writeFileSync(path.join(ROOT, f), r.stdout);
    if (r.status === 0) must(['add', '--', f]); else left.push(f);
  }
  for (const f of [...inHead].filter((x) => !inMb.has(x) || !inMain.has(x))) {   // (a test only the branch has, or one main dropped: its lines out)
    const file = path.join(ROOT, f); if (fs.existsSync(file)) { const x = fs.readFileSync(file, 'utf8'); if (commentLines(f, x).length) { fs.writeFileSync(file, strip(f, x)); if (!git(['ls-files', '-u', '--', f]).stdout.trim()) must(['add', '--', f]); } }
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  const k = apply(d);
  for (const j of new Set(d.map((x) => jsonOf(x.test)))) if (fs.existsSync(path.join(ROOT, j)) || git(['ls-files', '--error-unmatch', '--', j]).status === 0) must(['add', '-A', '--', j]);
  const unmerged = [...new Set(must(['ls-files', '-u']).split('\n').filter(Boolean).map((l) => l.split('\t')[1]))];
  const said = `plants: ${main} merged; ${k} of the branch's plants carried into its JSON (${d.length} test(s) whose plants the branch changed since ${mb.slice(0, 10)})`;
  if (unmerged.length) { console.log(said + `; the merge stopped on ${unmerged.length} conflict(s) of the code's own: ${unmerged.join(', ')}. Resolve them and commit: the plants are carried already`); process.exit(1); }
  must(['commit', '-q', '--no-edit']);
  console.log(said + ', committed');
} else {
  console.error('usage: node tools/plants.mjs carry [MAIN] | move | list [REV]');
  process.exit(2);
}
