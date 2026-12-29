import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as acorn from 'acorn';

const USAGE = `usage:
  node tools/checks/nocomments.mjs --strip [PATH ...]    take every comment out of the tracked code files under each PATH
                                                       (default: src site), in place, with the lines they leave
  node tools/checks/nocomments.mjs --check [PATH ...]    exit 1 naming every comment left in them (default: src site)
  node tools/checks/nocomments.mjs --merge REF [PATH ...]
                                                       REF (origin/main) merged into the branch, every comment out of
                                                       the branch (committed first), of REF's side and of their merge
                                                       base, so only the code itself can conflict
  node tools/checks/nocomments.mjs FROM TO               a copy of FROM at TO, each .js, .mjs and .css comment blanked
                                                       (its characters spaces, its line breaks kept)
  node tools/checks/nocomments.mjs --self-test FILE ...  a blanked script must print as the original (terser)
Each language is read by its own tokenizer: acorn for JavaScript (the world's and the ink birds' parts read whole, as
assembled), and GLSL, CSS, HTML and the # lines of _headers, _redirects, robots.txt and security.txt each by a scanner
of its own grammar. GLSL in a JavaScript template literal is read as GLSL. A shebang line is not a comment.`;

const DEFAULT_PATHS = ['src', 'site'];
const NAMES = new Set(['_headers', '_redirects', 'robots.txt', 'security.txt']);

class Refusal extends Error {}
const refuse = (where, msg) => { throw new Refusal(where + ': ' + msg); };

export function kindOf(file) {
  const b = path.basename(file);
  if (/\.(js|mjs|cjs)$/.test(b)) return 'js';
  if (b.endsWith('.glsl')) return 'glsl';
  if (b.endsWith('.css')) return 'css';
  if (/\.(html|htm|svg)$/.test(b)) return 'html';
  if (NAMES.has(b)) return b === 'robots.txt' ? 'robots' : 'hash';
  return null;
}

function walk(node, fn) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) { for (const x of node) walk(x, fn); return; }
  if (typeof node.type === 'string') fn(node);
  for (const k of Object.keys(node)) if (k !== 'loc' && node[k] && typeof node[k] === 'object') walk(node[k], fn);
}

const GLSL_WORDS = /#version|\bvoid main\b|\bvec[234]\b|\buniform\b|\bprecision\s+(high|medium|low)p\b|\bgl_FragColor\b|\bsampler2D\b/;

function parseJs(text, where, module) {
  const ranges = [], ast = [];
  const opts = (sourceType) => ({ ecmaVersion: 'latest', sourceType, allowHashBang: true, allowReturnOutsideFunction: true, allowAwaitOutsideFunction: true, allowImportExportEverywhere: true,
    onComment: (block, t, a, b) => { if (!(a === 0 && text.startsWith('#!'))) ranges.push([a, b]); } });
  const order = module ? ['module', 'script'] : ['script', 'module'];
  let first = null;
  for (const st of order) {
    ranges.length = 0;
    try { ast.push(acorn.parse(text, opts(st))); break; } catch (e) { first = first || e; }
  }
  if (!ast.length) refuse(where, 'does not parse as JavaScript (' + first.message + ')');
  return { ranges, ast: ast[0] };
}

function glslScan(text, a, b, where, mask) {
  const out = [];
  let i = a;
  while (i < b) {
    if (mask && mask[i - a]) { i++; continue; }
    const c = text[i], d = text[i + 1];
    if (c === '/' && d === '/') {
      let j = i + 2;
      while (j < b && text[j] !== '\n') { if (mask && mask[j - a]) refuse(where, 'a GLSL // comment holds a ${} substitution'); j++; }
      if (text[j - 1] === '\\') refuse(where, 'a GLSL // comment ends in a line continuation');
      out.push([i, j]); i = j; continue;
    }
    if (c === '/' && d === '*') {
      let j = i + 2;
      while (j < b && !(text[j] === '*' && text[j + 1] === '/')) { if (mask && mask[j - a]) refuse(where, 'a GLSL /* */ comment holds a ${} substitution'); j++; }
      if (j >= b) refuse(where, 'a GLSL /* comment never closes');
      out.push([i, j + 2]); i = j + 2; continue;
    }
    i++;
  }
  return out;
}

function jsRanges(text, where, module) {
  const { ranges, ast } = parseJs(text, where, module);
  const glsl = [], loose = [];
  walk(ast, (n) => {
    if (n.type === 'TemplateLiteral' && n.quasis.length) {
      const a = n.quasis[0].start, b = n.quasis[n.quasis.length - 1].end, mask = new Uint8Array(b - a);
      for (let k = 0; k + 1 < n.quasis.length; k++) for (let x = n.quasis[k].end; x < n.quasis[k + 1].start; x++) mask[x - a] = 1;
      const body = n.quasis.map((q) => text.slice(q.start, q.end)).join(' ');
      if (!/\/\/|\/\*/.test(body)) return;
      if (GLSL_WORDS.test(body) || /^\s*@glsl /.test(body)) glsl.push(...glslScan(text, a, b, where + ':' + lineOf(text, a), mask));
      else loose.push(where + ':' + lineOf(text, a) + ' a template literal with // or /* that is not GLSL');
    }
    if (n.type === 'Literal' && typeof n.value === 'string' && /\/\/|\/\*/.test(n.value) && GLSL_WORDS.test(n.value)) loose.push(where + ':' + lineOf(text, n.start) + ' a string literal of GLSL with // or /*');
  });
  return { ranges: ranges.concat(glsl).sort((x, y) => x[0] - y[0]), loose };
}

function cssRanges(text, where, from = 0, to = text.length) {
  const out = []; let i = from;
  const name = (c) => c !== undefined && /[A-Za-z0-9_\-\u0080-\uffff]/.test(c);
  while (i < to) {
    const c = text[i];
    if (c === '/' && text[i + 1] === '*') {
      let j = i + 2;
      while (j < to && !(text[j] === '*' && text[j + 1] === '/')) j++;
      if (j >= to) refuse(where, 'a CSS comment never closes');
      out.push([i, j + 2]); i = j + 2; continue;
    }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < to && text[j] !== c && text[j] !== '\n') { if (text[j] === '\\') j++; j++; }
      i = j + 1; continue;
    }
    if (c === '\\') { i += 2; continue; }
    if ((c === 'u' || c === 'U') && text.slice(i, i + 4).toLowerCase() === 'url(' && !name(text[i - 1])) {
      let j = i + 4;
      while (j < to && /\s/.test(text[j])) j++;
      if (text[j] === '"' || text[j] === "'") { i = j; continue; }
      while (j < to && text[j] !== ')') { if (text[j] === '\\') j++; j++; }
      i = j + 1; continue;
    }
    i++;
  }
  return out;
}

function htmlRanges(text, where) {
  const out = [], loose = []; let i = 0; const n = text.length;
  const lower = text.toLowerCase();
  while (i < n) {
    if (text[i] !== '<') { i++; continue; }
    if (text.startsWith('<!--', i)) {
      const e = text.indexOf('-->', i + 4);
      if (e < 0) refuse(where, 'an HTML comment never closes');
      out.push([i, e + 3]); i = e + 3; continue;
    }
    if (text.startsWith('<![CDATA[', i)) { const e = text.indexOf(']]>', i); i = e < 0 ? n : e + 3; continue; }
    if (text[i + 1] === '!' || text[i + 1] === '?') { const e = text.indexOf('>', i); i = e < 0 ? n : e + 1; continue; }
    const m = /^<\/?([A-Za-z][A-Za-z0-9-]*)/.exec(text.slice(i, i + 64));
    if (!m) { i++; continue; }
    const closing = text[i + 1] === '/', tag = m[1].toLowerCase();
    let j = i + m[0].length, q = null;
    const attrsAt = j;
    while (j < n) {
      const c = text[j];
      if (q) { if (c === q) q = null; }
      else if (c === '"' || c === "'") q = c;
      else if (c === '>') break;
      j++;
    }
    const attrs = text.slice(attrsAt, j);
    i = j + 1;
    if (closing || !['script', 'style', 'textarea', 'title'].includes(tag) || /\/\s*$/.test(attrs)) continue;
    const e = lower.indexOf('</' + tag, i);
    if (e < 0) refuse(where, 'a <' + tag + '> never closes');
    if (tag === 'style') out.push(...cssRanges(text, where, i, e));
    if (tag === 'script') {
      const type = (/\btype\s*=\s*["']?([^"'\s>]+)/i.exec(attrs) || [])[1] || '';
      const body = text.slice(i, e);
      if (!type || /javascript|module|ecmascript/i.test(type)) {
        const r = jsRanges(body, where + ':' + lineOf(text, i), /module/i.test(type));
        out.push(...r.ranges.map(([a, b]) => [a + i, b + i])); loose.push(...r.loose);
      } else if (/json/i.test(type)) { try { JSON.parse(body); } catch (x) { refuse(where, 'a <script type="' + type + '"> that is not JSON'); } }
      else refuse(where, 'a <script type="' + type + '"> of no language this reads');
    }
    i = e;
  }
  return { ranges: out, loose };
}

function hashRanges(text, anywhere) {
  const out = []; let i = 0;
  while (i < text.length) {
    let e = text.indexOf('\n', i); if (e < 0) e = text.length;
    let k = i; while (k < e && (text[k] === ' ' || text[k] === '\t')) k++;
    if (text[k] === '#') out.push([k, e]);
    else if (anywhere) { const h = text.indexOf('#', i); if (h >= 0 && h < e) out.push([h, e]); }
    i = e + 1;
  }
  return out;
}

function lineOf(text, at) { let n = 1; for (let k = 0; k < at; k++) if (text.charCodeAt(k) === 10) n++; return n; }

export function rangesOf(text, kind, where) {
  if (text.includes('\r')) refuse(where, 'a CR in it (LF only)');
  if (kind === 'js') return jsRanges(text, where, where.endsWith('.mjs'));
  if (kind === 'glsl') return { ranges: glslScan(text, 0, text.length, where, null), loose: [] };
  if (kind === 'css') return { ranges: cssRanges(text, where), loose: [] };
  if (kind === 'html') return htmlRanges(text, where);
  if (kind === 'hash') return { ranges: hashRanges(text, false), loose: [] };
  if (kind === 'robots') return { ranges: hashRanges(text, true), loose: [] };
  refuse(where, 'no tokenizer for this kind of file');
}

const OPEN = /[{([]\s*$/, CLOSE = /^\s*[})\]]/;

export function remove(text, ranges, where, edge = { start: true, end: true }) {
  if (!ranges.length) return text;
  const mask = new Uint8Array(text.length);
  for (const [a, b] of ranges) mask.fill(1, a, b);
  const lines = []; let at = 0;
  for (const raw of text.split('\n')) { lines.push({ a: at, b: at + raw.length, raw }); at += raw.length + 1; }
  const isWs = (c) => c === ' ' || c === '\t';
  const blockStartIndent = new Map();
  for (const [a, b] of ranges) {
    const la = text.lastIndexOf('\n', a - 1) + 1, before = text.slice(la, a);
    if (text.slice(a, b).includes('\n')) {
      const le = text.indexOf('\n', b), after = text.slice(b, le < 0 ? text.length : le);
      const codeBefore = /\S/.test(before.replace(/[\s\S]/g, (ch, k) => (mask[la + k] ? ' ' : ch)));
      if (codeBefore && /\S/.test(after.split('').map((ch, k) => (mask[b + k] ? ' ' : ch)).join(''))) refuse(where + ':' + lineOf(text, a), 'a comment across lines with code on both sides (take it out by hand)');
      if (!codeBefore) blockStartIndent.set(b, before.match(/^[ \t]*/)[0]);
    }
  }
  const out = [];
  for (const L of lines) {
    let hasC = false, hasCode = false;
    for (let k = L.a; k < L.b; k++) { if (mask[k]) hasC = true; else if (!isWs(text[k])) hasCode = true; }
    if (!hasC) { out.push({ t: L.raw, kind: /\S/.test(L.raw) ? 'code' : 'blank' }); continue; }
    if (!hasCode) { out.push({ t: '', kind: 'gone' }); continue; }
    const segs = []; let k = L.a;
    while (k < L.b) { const c = mask[k]; let e = k; while (e < L.b && mask[e] === c) e++; segs.push({ c: !!c, s: text.slice(k, e), a: k, b: e }); k = e; }
    let t = '';
    for (let s = 0; s < segs.length; s++) {
      const g = segs[s];
      if (!g.c) { t += g.s; continue; }
      const next = segs[s + 1];
      const restBlank = !next || (!next.c && !/\S/.test(next.s) && s + 2 >= segs.length);
      if (!/\S/.test(t)) {
        if (g.a === L.a && blockStartIndent.has(g.b)) t = blockStartIndent.get(g.b);
        if (next && !next.c) next.s = next.s.replace(/^[ \t]+/, '');
        continue;
      }
      if (restBlank) { t = t.replace(/[ \t]+$/, ''); if (next) next.s = ''; continue; }
      const wl = /[ \t]$/.test(t), wr = next && !next.c && /^[ \t]/.test(next.s);
      if (wl && wr) { t = t.replace(/[ \t]+$/, ' '); next.s = next.s.replace(/^[ \t]+/, ''); }
      else if (wr && /[([{]$/.test(t)) next.s = next.s.replace(/^[ \t]+/, '');
      else if (wl && next && !next.c && /^[)\]};,]/.test(next.s)) t = t.replace(/[ \t]+$/, '');
      else if (!wl && !wr && next && !next.c && !/[([{]$/.test(t) && !/^[)\]};,.]/.test(next.s)) t += ' ';
    }
    out.push({ t: t.replace(/[ \t]+$/, ''), kind: 'code' });
  }
  const res = [];
  for (let i = 0; i < out.length;) {
    if (out[i].kind === 'code') { res.push(out[i].t); i++; continue; }
    let j = i, blanks = 0, gone = 0;
    while (j < out.length && out[j].kind !== 'code') { if (out[j].kind === 'blank') blanks++; else gone++; j++; }
    if (!gone) { for (let k = i; k < j; k++) res.push(out[k].t); i = j; continue; }
    const atStart = i === 0, atEnd = j === out.length;
    const prev = res.length ? res[res.length - 1] : '', nextLine = atEnd ? '' : out[j].t;
    let keep = Math.min(1, blanks);
    if ((atStart && edge.start === true) || (atEnd && edge.end)) keep = 0;
    if (atStart && edge.start === 'lead') keep = out[0].kind === 'blank' ? 1 : 0;
    if (!atStart && OPEN.test(prev)) keep = 0;
    if (!atEnd && CLOSE.test(nextLine)) keep = 0;
    for (let k = 0; k < keep; k++) res.push('');
    i = j;
  }
  let s = res.join('\n');
  if (text.endsWith('\n') && !s.endsWith('\n') && s.length) s += '\n';
  if (!text.endsWith('\n') && out.length && out[out.length - 1].kind === 'gone' && s.endsWith('\n')) s = s.replace(/\n+$/, '');
  if (edge.end && text.endsWith('\n')) s = s.replace(/\n{2,}$/, '\n');
  if (!s.trim()) s = '';
  return s;
}

function tracked(paths) {
  let files;
  try { files = execFileSync('git', ['ls-files', '-z', '--', ...paths], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\0').filter(Boolean); }
  catch (e) { files = []; for (const p of paths) (function go(d) { if (!fs.existsSync(d)) return; if (fs.statSync(d).isFile()) { files.push(d); return; } for (const x of fs.readdirSync(d)) if (x !== 'node_modules' && x !== '.git') go(path.join(d, x)); })(p); }
  return files.filter((f) => fs.existsSync(f) && fs.statSync(f).isFile() && kindOf(f));
}

function partGroups(files) {
  const groups = new Map();
  for (const f of files) {
    if (kindOf(f) !== 'js') continue;
    const parts = f.split('/'), dir = path.dirname(f);
    const own = fs.existsSync(path.join(dir, 'parts.json')) ? dir : null;
    const dev = parts[0] === 'src' && parts[1] === 'dev' ? path.join('src', ...parts.slice(2, -1)) : null;
    const home = own || (dev && fs.existsSync(path.join(dev, 'parts.json')) ? dev : null);
    if (!home || !/^\d{3}-[a-z0-9-]+(\.ship)?\.js$/.test(path.basename(f))) continue;
    if (!groups.has(home)) groups.set(home, []);
    groups.get(home).push(f);
  }
  return groups;
}

function assembleRanges(home) {
  const devDir = path.join('src', 'dev', path.relative('src', home));
  const list = (d, re) => (fs.existsSync(d) ? fs.readdirSync(d).filter((x) => re.test(x)).map((x) => path.join(d, x)) : []);
  const plain = list(home, /^\d{3}-[a-z0-9-]+\.js$/).filter((x) => !x.endsWith('.ship.js')), stubs = list(home, /\.ship\.js$/), dev = list(devDir, /^\d{3}-[a-z0-9-]+\.js$/);
  const per = new Map(), loose = [];
  const byName = (x, y) => (path.basename(x) < path.basename(y) ? -1 : 1);
  for (const pick of [plain.concat(stubs).sort(byName), plain.concat(dev).sort(byName)]) {
    let text = ''; const at = [];
    for (const f of pick) { const t = fs.readFileSync(f, 'utf8'); if (t.includes('\r')) refuse(f, 'a CR in it'); at.push([f, text.length, text.length + t.length]); text += t; }
    const r = jsRanges(text, home + ' (assembled)', false);
    loose.push(...r.loose);
    for (const [a, b] of r.ranges) {
      const own = at.find(([, s, e]) => a >= s && a < e);
      if (b > own[2]) refuse(own[0], 'a comment runs on into the next part');
      if (!per.has(own[0])) per.set(own[0], new Map());
      per.get(own[0]).set(a - own[1] + ':' + (b - own[1]), [a - own[1], b - own[1]]);
    }
    for (const [f] of at) if (!per.has(f)) per.set(f, new Map());
  }
  const first = plain.slice().sort(byName)[0], all = plain.concat(stubs, dev).sort(byName), last = all[all.length - 1];
  return { per, loose, first, last };
}

export function scan(paths) {
  const files = tracked(paths.length ? paths : DEFAULT_PATHS), groups = partGroups(files), inGroup = new Set([].concat(...groups.values()));
  const jobs = [], loose = [];
  for (const [home] of groups) {
    const g = assembleRanges(home);
    loose.push(...g.loose);
    for (const [f, m] of g.per) if (files.includes(f)) jobs.push({ f, ranges: [...m.values()].sort((x, y) => x[0] - y[0]), edge: { start: f === g.first, end: f === g.last } });
  }
  for (const f of files) {
    if (inGroup.has(f)) continue;
    const r = rangesOf(fs.readFileSync(f, 'utf8'), kindOf(f), f);
    loose.push(...r.loose);
    jobs.push({ f, ranges: r.ranges, edge: { start: kindOf(f) === 'glsl' ? 'lead' : true, end: true } });
  }
  return { jobs: jobs.sort((x, y) => (x.f < y.f ? -1 : 1)), loose };
}

function settle(out, paths) {
  const groups = partGroups(tracked(paths.length ? paths : DEFAULT_PATHS));
  for (const [home, fs0] of groups) {
    const plain = fs0.filter((f) => path.dirname(f) === home).sort((x, y) => (path.basename(x) < path.basename(y) ? -1 : 1));
    for (const f of plain) if (out.get(f)) out.set(f, out.get(f).replace(/\n{3,}$/, '\n\n'));
    for (let i = 1; i < plain.length; i++) {
      const f = plain[i], t = out.has(f) ? out.get(f) : null;
      if (!t || !t.startsWith('\n')) continue;
      out.set(f, t.replace(/^\n+/, ''));
      const text = (g) => (out.has(g) ? out.get(g) : fs.readFileSync(g, 'utf8'));
      let k = i - 1; while (k > 0 && !text(plain[k])) k--;
      const p = plain[k], u = text(p);
      if (u && !u.endsWith('\n\n')) out.set(p, u + '\n');
    }
  }
}

export function strip(s, css, where = css ? 'css' : 'js') {
  const r = css ? cssRanges(s, where) : jsRanges(s, where, false).ranges;
  let o = '', at = 0;
  for (const [a, b] of r) { o += s.slice(at, a) + s.slice(a, b).replace(/[^\n\r]/g, ' '); at = b; }
  return o + s.slice(at);
}

function copy(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) { if (e.name !== '.check' && e.name !== 'node_modules') copy(a, b); continue; }
    if (/\.(js|mjs|css)$/.test(e.name)) fs.writeFileSync(b, strip(fs.readFileSync(a, 'utf8'), e.name.endsWith('.css'), path.relative(process.cwd(), a)));
    else fs.copyFileSync(a, b);
  }
}

function stripInPlace(paths) {
  const { jobs, loose } = scan(paths);
  let files = 0, comments = 0;
  const out = new Map();
  for (const j of jobs) {
    if (!j.ranges.length) continue;
    files++; comments += j.ranges.length;
    out.set(j.f, remove(fs.readFileSync(j.f, 'utf8'), j.ranges, j.f, j.edge));
  }
  settle(out, paths);
  for (const [f, t] of out) { if (t) fs.writeFileSync(f, t); else fs.rmSync(f); }
  return { files, comments, total: jobs.length, loose };
}

const git = (args, cwd) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

function strippedCommit(commit, ps, what) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nocomments-')), wt = path.join(tmp, 'tree');
  git(['worktree', 'add', '-q', '--detach', wt, commit]);
  try {
    const here = process.cwd();
    process.chdir(wt);
    let r;
    try { r = stripInPlace(ps); } finally { process.chdir(here); }
    if (!r.files) return commit;
    git(['add', '-A', '--', ...ps], wt);
    return git(['commit-tree', git(['write-tree'], wt), '-p', commit, '-m', what + ', every comment out'], wt);
  } finally { git(['worktree', 'remove', '--force', wt]); fs.rmSync(tmp, { recursive: true, force: true }); }
}

function mergeStripped(ref, paths) {
  const ps = paths.length ? paths : DEFAULT_PATHS;
  if (git(['status', '--porcelain', '--untracked-files=no'])) refuse('the working tree', 'changes not committed (commit them first)');
  const theirs = git(['rev-parse', '--verify', ref + '^{commit}']), base = git(['merge-base', 'HEAD', theirs]);
  const own = stripInPlace(ps);
  if (git(['status', '--porcelain', '--untracked-files=no', '--', ...ps])) {
    git(['add', '-A', '--', ...ps]);
    git(['commit', '-q', '-m', 'Take every comment out of ' + ps.join(' and ') + ' (node tools/checks/nocomments.mjs --merge)']);
    console.log('nocomments: ' + own.comments + ' comment(s) of this branch taken out of ' + own.files + ' file(s), committed');
  }
  const sBase = strippedCommit(base, ps, 'the merge base'), sTheirs = strippedCommit(theirs, ps, ref);
  const r = spawnSync('git', ['merge-tree', '--write-tree', '--merge-base=' + sBase, 'HEAD', sTheirs], { encoding: 'utf8' });
  const [tree, ...rest] = r.stdout.split('\n');
  if (r.status === 0) {
    git(['merge', '--ff-only', '-q', git(['commit-tree', tree, '-p', 'HEAD', '-p', theirs, '-m', 'Merge ' + ref + ' (node tools/checks/nocomments.mjs --merge: every comment out of both sides and their merge base)'])]);
    console.log('nocomments: ' + ref + ' merged, no conflict');
    return 0;
  }
  if (r.status !== 1) throw new Error('git merge-tree failed: ' + r.stderr);
  const stages = rest.slice(0, rest.indexOf('')).filter(Boolean).map((l) => l.match(/^(\d+) ([0-9a-f]+) ([123])\t(.+)$/)).filter(Boolean);
  const conflicted = [...new Set(stages.map((m) => m[4]))];
  git(['read-tree', '--reset', '-u', tree]);
  spawnSync('git', ['update-index', '--index-info'], { input: conflicted.map((f) => '0 ' + '0'.repeat(theirs.length) + '\t' + f + '\n').join('') + stages.map((m) => m[1] + ' ' + m[2] + ' ' + m[3] + '\t' + m[4] + '\n').join('') });
  fs.writeFileSync(git(['rev-parse', '--git-path', 'MERGE_HEAD']), theirs + '\n');
  fs.writeFileSync(git(['rev-parse', '--git-path', 'MERGE_MSG']), 'Merge ' + ref + ' (node tools/checks/nocomments.mjs --merge: every comment out of both sides and their merge base)\n');
  console.log('nocomments: ' + ref + ' merged but for ' + conflicted.length + ' conflict(s) of the code itself: resolve the markers in ' + conflicted.join(', ') + ', then git add and git commit');
  return 1;
}

const MAIN = !!process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
if (MAIN) {
  const [mode, ...rest] = process.argv.slice(2);
  try {
    if (mode === '--merge' && rest[0]) process.exit(mergeStripped(rest[0], rest.slice(1)));
    if (mode === '--strip') {
      const r = stripInPlace(rest);
      for (const l of r.loose) console.log('look: ' + l);
      console.log('nocomments: ' + r.comments + ' comment(s) taken out of ' + r.files + ' of ' + r.total + ' code files');
    } else if (mode === '--check') {
      const { jobs, loose } = scan(rest);
      if (!jobs.length) refuse((rest.length ? rest : DEFAULT_PATHS).join(' '), 'no code file found there (run it at the repository\'s root)');
      let files = 0, comments = 0;
      for (const j of jobs) {
        if (!j.ranges.length) continue;
        files++; comments += j.ranges.length;
        const text = fs.readFileSync(j.f, 'utf8');
        for (const [a, b] of j.ranges.slice(0, 3)) console.log('::error file=' + j.f + ',line=' + lineOf(text, a) + '::a comment: ' + JSON.stringify(text.slice(a, Math.min(b, a + 60))));
      }
      for (const l of loose) console.log('::error::' + l);
      const bad = files || (loose.length ? 1 : 0);
      console.log(bad ? 'nocomments: ' + comments + ' comment(s) in ' + files + ' file(s)' + (loose.length ? ', ' + loose.length + ' literal(s) to read' : '') + ' (node tools/checks/nocomments.mjs --strip)' : 'nocomments: no comment in ' + jobs.length + ' code files');
      process.exit(bad ? 1 : 0);
    } else if (mode === '--self-test') {
      const { minify } = await import('terser');
      let bad = 0, same = 0;
      for (const f of rest) {
        const s = fs.readFileSync(f, 'utf8'), t = strip(s, false, f);
        if (t === s) { same++; continue; }
        const o = { compress: false, mangle: false, format: { comments: false } };
        const [a, b] = [(await minify(s, o)).code, (await minify(t, o)).code];
        if (a !== b || t.length !== s.length || t.split('\n').length !== s.split('\n').length) { console.log('::error::nocomments changed the program of ' + f); bad = 1; }
      }
      console.log(bad ? 'nocomments: FAILED' : 'nocomments: ' + rest.length + ' scripts keep their programs, lines and columns (' + same + ' without a comment, the same text)');
      process.exit(bad);
    } else if (mode && rest[0] && !mode.startsWith('--')) copy(path.resolve(mode), path.resolve(rest[0]));
    else { console.error(USAGE); process.exit(2); }
  } catch (e) {
    if (e instanceof Refusal) { console.error('::error::nocomments: ' + e.message); process.exit(1); }
    throw e;
  }
}
