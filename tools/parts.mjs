import fs from 'fs';
import path from 'path';
import { minGlsl, checkGlsl, shipGlsl, protectedNames } from './glslmin.mjs';
import { fillStamp } from './plan.mjs';

function die(msg) { console.error('parts: FAIL: ' + msg); process.exit(1); }
function readText(f) {
  const t = fs.readFileSync(f, 'utf8');
  if (t.indexOf('\r') >= 0) die(f + ' has a CR');
  return t;
}
let PROT = null, SRC_ROOT = 'src'; const protect = () => PROT || (PROT = protectedNames(SRC_ROOT));
const MARK = /`@glsl ([a-z0-9-]+)`/g, USED = new Map(), MIN = process.argv.includes('--min-glsl');
function expand(text, gdir, where) {
  return text.replace(MARK, (m, name) => {
    const f = path.join(gdir, name + '.glsl');
    if (!fs.existsSync(f)) die(where + ': ' + m + ' but no ' + f);
    const t = readText(f);
    if (t.includes('`') || t.includes('${')) die(f + ': a backtick or ${ in it (a .glsl file is a plain literal\'s text)');
    if (!USED.has(gdir)) USED.set(gdir, new Set());
    USED.get(gdir).add(name + '.glsl');
    if (!MIN) return '`' + t + '`';
    let mm; try { mm = shipGlsl(name, t, protect()); } catch (x) { die(f + ': ' + x.message); }
    return '`' + mm + '`';
  });
}
function readPart(f, gdir) { const t = readText(f); return expand(MIN ? minInline(t, f) : t, gdir, f); }
function inlineLiterals(s) {
  const out = []; let i = 0, inS = null, inC = null;
  while (i < s.length) {
    const c = s[i], d = s[i + 1];
    if (inC === '//') { if (c === '\n') inC = null; i++; continue; }
    if (inC === '/*') { if (c === '*' && d === '/') { inC = null; i += 2; continue; } i++; continue; }
    if (inS) { if (c === '\\') { i += 2; continue; } if (c === inS || c === '\n') inS = null; i++; continue; }
    if (c === '/' && d === '/') { inC = '//'; i += 2; continue; }
    if (c === '/' && d === '*') { inC = '/*'; i += 2; continue; }
    if (c === '"' || c === "'") { inS = c; i++; continue; }
    if (c === '`') {
      let j = i + 1; const subs = [];
      for (; j < s.length; j++) {
        if (s[j] === '\\') { j++; continue; }
        if (s[j] === '$' && s[j + 1] === '{') { const a = j; let depth = 1; j += 2; while (j < s.length && depth) { if (s[j] === '{') depth++; else if (s[j] === '}') depth--; else if (s[j] === '`') return null; j++; } subs.push([a, j]); j--; continue; }
        if (s[j] === '`') break;
      }
      out.push([i, j + 1, subs]);
      i = j + 1; continue;
    }
    i++;
  }
  return out;
}
const INLINE = { minified: 0, kept: 0 };
function minInline(s, where) {
  const lits = inlineLiterals(s);
  if (!lits) return s;
  let out = '', at = 0;
  for (const [a, b, subs] of lits) {
    const runs = [], exprs = []; let k = a + 1;
    for (const [x, y] of subs) { runs.push(s.slice(k, x)); exprs.push(s.slice(x, y)); k = y; }
    runs.push(s.slice(k, b - 1));
    const whole = runs.join('');
    if (whole.startsWith('@glsl ') || !/#version|void main|\bvec[234]\b|\buniform\b|\bfloat \w+\(\) \{/.test(whole) || !/;\n/.test(whole) || runs.some((r) => r.includes('\\'))) continue;
    let mins; try { mins = runs.map((r) => minGlsl(r)); } catch (e) { INLINE.kept++; continue; }
    const ph = (rs) => rs.map((r, n) => r + (n < exprs.length ? ' __SUB' + n + '__ ' : '')).join('');
    if (checkGlsl(ph(runs), ph(mins))) { INLINE.kept++; continue; }
    out += s.slice(at, a + 1) + mins.map((r, n) => r + (n < exprs.length ? exprs[n] : '')).join('');
    at = b - 1; INLINE.minified++;
  }
  return out + s.slice(at);
}
const PART = /^(\d{3})-[a-z0-9-]+\.js$/;
function listParts(d, re) { return fs.existsSync(d) ? fs.readdirSync(d).filter((n) => re.test(n)) : []; }
function join(dir) {
  const meta = JSON.parse(readText(path.join(dir, 'parts.json')));
  const plain = listParts(dir, PART);
  const strays = fs.readdirSync(dir).filter((n) => n !== 'parts.json' && n !== 'glsl' && !plain.includes(n));
  if (strays.length) die(dir + ': files that are not parts: ' + strays.join(', ') + ' (a part is NNN-slug.js)');
  const N = (n) => n.slice(0, 3), seen = new Map();
  for (const n of plain) { if (seen.has(N(n))) die(dir + ': two parts numbered ' + N(n)); seen.set(N(n), 'plain'); }
  const pick = plain.map((n) => path.join(dir, n));
  pick.sort((x, y) => (path.basename(x) < path.basename(y) ? -1 : 1));
  if (!pick.length) die(dir + ': no parts');
  let text = '';
  pick.forEach((f, k) => {
    const t = readPart(f, path.join(dir, 'glsl'));
    if (k + 1 < pick.length && t && !t.endsWith('\n')) die(f + ' does not end with a newline');
    text += t;
  });
  return { out: meta.out, text };
}
function assemble(src) {
  SRC_ROOT = src; PROT = null;
  const out = new Map();
  const put = (n, t) => { if (out.has(n)) die(n + ' made twice (a whole file beside its parts?)'); out.set(n, t); };
  const walk = (d, top) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const p = path.join(d, e.name);
      if (top && e.name === 'glsl') continue;
      if (e.isDirectory()) { if (fs.existsSync(path.join(p, 'parts.json'))) { const j = join(p); put(j.out, j.text); } else walk(p, false); }
      else if (top && e.isFile() && e.name.endsWith('.js')) put(e.name, readPart(p, path.join(src, 'glsl')));
    }
  };
  walk(src, true);
  for (const g of [path.join(src, 'glsl')].concat(partDirs(src).map((d) => path.join(d, 'glsl')))) {
    if (!fs.existsSync(g)) continue;
    const unused = fs.readdirSync(g).filter((n) => !(USED.get(g) || new Set()).has(n));
    if (unused.length) die(g + ': not used by any part (or not a .glsl file): ' + unused.join(', '));
  }
  return [...out.entries()].map(([n, t]) => { try { return [n, fillStamp(t)]; } catch (e) { die(n + ': ' + e.message); } }).sort((x, y) => (x[0] < y[0] ? -1 : 1));
}
function partDirs(src) {
  const out = [];
  (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (!e.isDirectory()) continue; if (fs.existsSync(path.join(p, 'parts.json'))) out.push(p); else walk(p); } })(src);
  return out.sort();
}
function glslLiterals(s) {
  const out = []; let i = 0, inS = null, inC = null;
  while (i < s.length) {
    const c = s[i], d = s[i + 1];
    if (inC === '//') { if (c === '\n') inC = null; i++; continue; }
    if (inC === '/*') { if (c === '*' && d === '/') { inC = null; i += 2; continue; } i++; continue; }
    if (inS) { if (c === '\\') { i += 2; continue; } if (c === inS || c === '\n') inS = null; i++; continue; }
    if (c === '/' && d === '/') { inC = '//'; i += 2; continue; }
    if (c === '/' && d === '*') { inC = '/*'; i += 2; continue; }
    if (c === '"' || c === "'") { inS = c; i++; continue; }
    if (c === '`') {
      let j = i + 1, sub = false;
      for (; j < s.length; j++) {
        if (s[j] === '\\') { j++; continue; }
        if (s[j] === '$' && s[j + 1] === '{') { sub = true; let depth = 1; j += 2; while (j < s.length && depth) { if (s[j] === '{') depth++; else if (s[j] === '}') depth--; j++; } j--; continue; }
        if (s[j] === '`') break;
      }
      const body = s.slice(i + 1, j);
      if (!sub && /#version|void main|\bvec[234]\b|\buniform\b/.test(body)) out.push([i, j + 1]);
      i = j + 1; continue;
    }
    i++;
  }
  return out;
}
function glslName(s, at, taken) {
  const before = s.slice(Math.max(0, at - 3000), at), re = /(?:var|let|const)\s+([A-Za-z_$][\w$]*)\s*=|function\s+([A-Za-z_$][\w$]*)\s*\(/g;
  let m, name = 'glsl';
  while ((m = re.exec(before))) name = m[1] || m[2];
  name = name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'glsl';
  let n = name, k = 2;
  while (taken.has(n)) n = name + '-' + k++;
  taken.add(n);
  return n;
}
function moveGlsl(src) {
  const before = JSON.stringify(assemble(src));
  USED.clear();
  const writes = [], taken = new Map(), files = [];
  for (const e of fs.readdirSync(src, { withFileTypes: true })) if (e.isFile() && e.name.endsWith('.js')) files.push([path.join(src, e.name), path.join(src, 'glsl')]);
  for (const d of partDirs(src)) for (const n of fs.readdirSync(d)) if (n.endsWith('.js')) files.push([path.join(d, n), path.join(d, 'glsl')]);
  files.sort((x, y) => (x[0] < y[0] ? -1 : 1));
  for (const [, g] of files) if (!taken.has(g)) taken.set(g, new Set(fs.existsSync(g) ? fs.readdirSync(g).map((n) => n.replace(/\.glsl$/, '')) : []));
  let moved = 0;
  for (const [f, g] of files) {
    let s = readText(f);
    const lits = glslLiterals(s).filter(([a, b]) => !s.slice(a, b).startsWith('`@glsl '));
    if (!lits.length) continue;
    const names = lits.map(([a]) => glslName(s, a, taken.get(g)));
    for (let k = lits.length - 1; k >= 0; k--) {
      const [a, b] = lits[k];
      writes.push([path.join(g, names[k] + '.glsl'), s.slice(a + 1, b - 1)]);
      s = s.slice(0, a) + '`@glsl ' + names[k] + '`' + s.slice(b);
      moved++;
    }
    writes.push([f, s]);
  }
  for (const [f, t] of writes) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); }
  USED.clear();
  if (JSON.stringify(assemble(src)) !== before) die('the moved shaders do not assemble back to what they were (files written: git checkout -- src and git clean src to undo)');
  console.log(`moved ${moved} GLSL literals into glsl/ folders; src/ assembles as before`);
}

const argv = process.argv.slice(2), [cmd, a, b] = argv.filter((x) => x !== '--min-glsl');
const odd = argv.filter((x) => x.startsWith('--') && x !== '--min-glsl');
if (odd.length) die('no such option: ' + odd.join(' ') + ' (src/ assembles one way: --min-glsl is the only option)');
if (cmd === 'glsl' && a) moveGlsl(a);
else if ((cmd === 'assemble' || cmd === 'check') && a && b) {
  const files = assemble(a), what = MIN ? 'the shaders minified' : 'the shaders as written';
  if (cmd === 'assemble') {
    fs.mkdirSync(b, { recursive: true });
    for (const [n, t] of files) fs.writeFileSync(path.join(b, n), t);
    console.log(`assembled ${files.length} scripts from ${a} into ${b} (${what})`);
  } else {
    let bad = 0;
    for (const [n, t] of files) {
      const f = path.join(b, n);
      if (!fs.existsSync(f) || !fs.readFileSync(f).equals(Buffer.from(t, 'utf8'))) { console.error(`differs: ${f}`); bad++; }
    }
    if (bad) process.exit(1);
    console.log(`ok   ${files.length} scripts in ${b} are what ${a} assembles to (${what})`);
  }
} else { console.error('usage: node tools/parts.mjs glsl SRC | assemble [--min-glsl] SRC OUT | check [--min-glsl] SRC OUT'); process.exit(2); }
