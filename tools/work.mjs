// work.mjs: /work's words, from one source. src/work/projects.json holds them; this writes them into site/work.html as
// plain HTML (no script makes them: absence-js-dom), and the checks read the same source. Its history, the owner's:
// "Will have Projects I'll send" and "Client names ok pls remove that assumption from root completely" (2026-12-02); cards
// (2026-12-11), their popovers gone ("Remove all the popover crap"), their titles renamed twice; then (2026-12-12): "No
// cards. Research what these projects are/could be and make like this", a page of large prose. So /work is now
// paragraphs: one column of plain <p>, the projects told in sentences (no list). (2026-12-13, the owner: "And hyperlink
// stuff too") A paragraph may link words to a page about the work: [words](https://...) in the source, a plain
// <a href> in the page (same tab, no target, no script).
//   npm run work                       check the source, write its paragraphs into site/work.html, and when the page
//                                      now shows a letter a served font lacks, re-cut the fonts (tools/fonts.mjs)
//   node tools/work.mjs --check [DIR]  exit 1 unless the source is whole and DIR/work.html (default site; CI reads the
//                                      plain build, build/site) is exactly its render (tools/checks/53-work.sh)
//   node tools/work.mjs --source FILE --out FILE   render another source's paragraphs (a test fixture's) into a copy of
//                                      site/work.html written to FILE: never into site/
// The source: {"paragraphs": ["...", ...]}, each one paragraph of plain text (the page escapes it), in the page's order;
// a link is marked in it as [words](https://...), the words the page shows and the https address they go to.
// With none the page has no prose and no comment (the render of [] is site/work.html's frame). Every letter must be in
// Geist, the paragraphs' face, so nothing draws in another font. The render keeps a one-letter word (I, a) on the line
// of the word after it, and a paragraph's last two words on one line when they are short, by no-break spaces (the hub,
// 2026-12-12: no line ends on "I", and no paragraph on one word); the source keeps plain spaces.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { FONTS, letters, cmap } from './fontglyphs.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SOURCE = 'src/work/projects.json';
export const PAGE = 'site/work.html';
export const MAX = 400;   // characters a paragraph (budgets: tools/checks/36-load-budget.sh)
const NOTE = '    <!-- the projects: src/work/projects.json, written here by npm run work (tools/work.mjs); never edited by hand -->';
const END = '\n  </main>';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// a paragraph's text with no-break spaces (U+00A0) where a line must not break: after each one-letter word (a letter
// alone: I, a), so no line ends on one; and between its last two words when together they are at most TAIL characters,
// so its last line is never one word (text-wrap: pretty alone left "rewards." alone at 2560 wide), while a long pair
// still wraps on the narrowest phone (15 characters of the prose at 28 px are about 230 px; its column is 272 at 320)
export const TAIL = 15;
const NB = ' ';
export function bind(s) {
  const t = s.replace(/(?<=^|[\s(“‘"])(\p{L}) (?=\S)/gu, '$1' + NB), u = t.split(' ');
  if (u.length > 1 && [...u.slice(-2).join(' ')].length <= TAIL) return u.slice(0, -2).concat(u.slice(-2).join(NB)).join(' ');
  return t;
}
const hex = (c) => 'U+' + c.toString(16).toUpperCase().padStart(4, '0');

// a link in a paragraph (2026-12-13, the owner: "And hyperlink stuff too"): [words](address), the words as the page
// shows them; validate() holds the address to https and the words to plain text. parts() is the paragraph in runs,
// {text} or {text, href}; plain() its words alone, as the page says them (what every check of the words reads)
const LINK = /\[([^[\]]*)\]\(([^()\s]*)\)/g;
export const URL_OK = /^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+(?::\d+)?(?:[/?#][^\s"'<>\\`^{}|]*)?$/i;
export function parts(s) {
  const out = [];
  let at = 0;
  for (const m of s.matchAll(LINK)) {
    if (m.index > at) out.push({ text: s.slice(at, m.index) });
    out.push({ text: m[1], href: m[2] });
    at = m.index + m[0].length;
  }
  if (at < s.length) out.push({ text: s.slice(at) });
  return out;
}
export const plain = (s) => s.replace(LINK, '$1');

// one paragraph as the page's HTML: bound (bind() swaps a space for a no-break space, one for one, so the runs keep
// their places), escaped, each link a plain <a href>
// (2026-12-23) a hyphenated word stands whole on its line, in a bare <span> (style.css: white-space: nowrap): "AI-powered"
// broke after its hyphen on a phone, "high-performing" on a laptop too. The word itself is unchanged, for find and copy
const HYPHENED = /[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)+/gu;
export function markup(s) {
  const runs = parts(s), b = bind(runs.map((r) => r.text).join(''));
  let i = 0;
  return runs.map(({ text, href }) => {
    const t = esc(b.slice(i, (i += text.length))).replace(/ /g, '&nbsp;').replace(HYPHENED, '<span>$&</span>');
    return href ? `<a href="${esc(href)}">${t}</a>` : t;
  }).join('');
}

// the paragraphs' face's letters, for the check that every letter is in it
export function faces(site = path.join(ROOT, 'site')) {
  const by = (role) => cmap(path.join(site, FONTS.find((f) => f.role === role).full));
  return { sans: by('sans'), mono: by('mono') };
}

// every problem with the source, as sentences (empty: it is whole). data: the parsed JSON; face: faces() or none
export function validate(data, face) {
  const err = [];
  if (!data || typeof data !== 'object' || Array.isArray(data)) return [`${SOURCE} must be an object with a "paragraphs" list`];
  for (const k of Object.keys(data)) {
    if (k === '_' || k === 'paragraphs') continue;
    err.push(`${SOURCE}: an unknown key "${k}" (only "paragraphs", and "_" for notes)` + (k === 'projects' ? '; since 2026-12-12 /work is paragraphs of prose, not cards: {"paragraphs": ["...", ...]}' : ''));
  }
  if (!Array.isArray(data.paragraphs)) return err.concat([`${SOURCE}: "paragraphs" must be a list of strings ([] for none)`]);
  const seen = new Map();
  data.paragraphs.forEach((v, i) => {
    const at = `paragraphs[${i}]`;
    if (typeof v !== 'string') { err.push(`${at}: each paragraph is text, in quotes`); return; }
    if (!v.trim()) { err.push(`${at}: an empty paragraph`); return; }
    if (v !== v.trim()) err.push(`${at}: starts or ends with a space`);
    if (/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]|[^\S ]/u.test(v)) err.push(`${at}: holds a line break, a tab or an unusual space (one paragraph is one string, plain spaces)`);
    if (/ {2}/.test(v)) err.push(`${at}: has two spaces in a row`);
    // the links: each [words](https://...), its words plain and trimmed; no other [ or ]; then the words alone are read
    for (const { text, href } of parts(v).filter((r) => r.href !== undefined)) {
      const l = `[${text}](${href})`;
      if (!text.trim()) err.push(`${at}: a link with no words: ${l}`);
      else if (text !== text.trim()) err.push(`${at}: a link's words start or end with a space: ${l}`);
      if (!URL_OK.test(href)) err.push(`${at}: a link's address is not a whole https:// address: ${l}`);
    }
    const w = plain(v);
    if (/[[\]]/.test(w)) err.push(`${at}: holds a [ or ] that is not a link (a link is [words](https://...), the words in brackets, then the address)`);
    if ([...w].length > MAX) err.push(`${at}: is ${[...w].length} characters, over ${MAX} (its words; a link's address is not counted)`);
    if (/&#?[a-z0-9]+;|<\/?[a-z!]/i.test(w)) err.push(`${at}: looks like HTML; write plain text (the page escapes it: & is &, not &amp;; a link is [words](https://...), never <a>)`);
    if (/[←-⇿➔-➿⟰-⟿⤀-⥿⬀-⯿]/u.test(w)) err.push(`${at}: holds an arrow; the page has none (RULES.json absence-chrome): write it in words`);
    if (face) {
      const out = [...new Set([...w].map((c) => c.codePointAt(0)))].filter((c) => c !== 32 && !face.sans.has(c));
      if (out.length) err.push(`${at}: holds ${out.map((c) => `${hex(c)} ${JSON.stringify(String.fromCodePoint(c))}`).join(', ')}, which Geist does not have (it would draw in another font): use another character`);
    }
    if (seen.has(w)) err.push(`${at}: the same words as paragraphs[${seen.get(w)}]`); else seen.set(w, i);
  });
  return err;
}

// html (work.html) with its prose made from the paragraphs: put in before </main>, or taken out for none
export function render(html, paragraphs) {
  if (html.split(END).length !== 2) throw new Error(`${PAGE}: "${END.trim()}" is not there exactly once (the page's frame changed: tools/work.mjs follows it)`);
  const at = html.search(/\n(?: {4}<!-- the projects: [^\n]*-->\n)? {4}<div class="prose">/);
  const frame = at < 0 ? html : html.slice(0, at) + html.slice(html.indexOf(END));
  if (!paragraphs.length) return frame;
  // the first paragraph alone, then the rest in one <div class="rest"> (2026-12-13, the sweep's front: one mask runs
  // through every paragraph after the first, in order, and the first is never swept; docs/css.md). No words change.
  const p = (x, i) => `${i ? '        ' : '      '}<p>${markup(x)}</p>`, rest = paragraphs.slice(1).map((x) => p(x, 1));
  const block = [NOTE, '    <div class="prose">', p(paragraphs[0], 0), ...(rest.length ? ['      <div class="rest">', ...rest, '      </div>'] : []), '    </div>'].join('\n');
  return frame.replace(END, '\n' + block + END);
}

// the words the paragraphs add to the page, in its order (what "The page says what it says" reads)
export function words(paragraphs) {
  return paragraphs.map(plain).join(' ');
}

export function load(file = path.join(ROOT, SOURCE)) {
  const rel = path.relative(ROOT, file).split(path.sep).join('/');
  let data;
  try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return { data: null, errors: [`${rel} is not valid JSON: ${e.message}`] }; }
  return { data, errors: validate(data, faces()).map((s) => s.replace(SOURCE, rel)) };
}

function fail(errors, head) {
  console.error(head);
  for (const e of errors) console.error('  - ' + e);
  process.exit(1);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), opt = (f) => { const i = a.indexOf(f); return i >= 0 ? a[i + 1] : null; };
  const src = opt('--source') ? path.resolve(opt('--source')) : path.join(ROOT, SOURCE);
  const { data, errors } = load(src);
  if (errors.length) fail(errors, `work: ${path.relative(ROOT, src)} has ${errors.length} problem(s):`);
  if (a.includes('--check')) {
    const d = a[a.indexOf('--check') + 1], dir = path.resolve(ROOT, d && !d.startsWith('--') ? d : 'site');
    const have = fs.readFileSync(path.join(dir, 'work.html'), 'utf8'), want = render(have, data.paragraphs);
    if (have !== want) {
      let i = 0; while (i < want.length && want[i] === have[i]) i++;
      const line = want.slice(0, i).split('\n').length;
      fail([`${path.relative(ROOT, dir) || '.'}/work.html differs from the render of ${SOURCE} at line ${line}: run npm run work (never edit the paragraphs in the page by hand)`], 'work: the page is not its source\'s render');
    }
    console.log(`work: ${data.paragraphs.length} paragraph(s), whole; ${path.relative(ROOT, dir)}/work.html is their render`);
    process.exit(0);
  }
  const page = fs.readFileSync(path.join(ROOT, PAGE), 'utf8'), want = render(page, data.paragraphs);
  if (opt('--out')) {
    const out = path.resolve(opt('--out'));
    if (out === path.join(ROOT, PAGE)) fail(['--out names site/work.html: npm run work writes the page from src/work/projects.json'], 'work: refused');
    fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, want);
    console.log(`work: ${data.paragraphs.length} paragraph(s) from ${path.relative(ROOT, src)} rendered into ${path.relative(ROOT, out)}`);
    process.exit(0);
  }
  if (opt('--source')) fail(['--source needs --out FILE (a copy of the page; site/work.html is only ever src/work/projects.json\'s)'], 'work: refused');
  if (want !== page) fs.writeFileSync(path.join(ROOT, PAGE), want);
  console.log(`work: ${data.paragraphs.length} paragraph(s) whole; ${PAGE} ${want !== page ? 'written' : 'already their render'}`);
  // the fonts: a letter the page now shows that its cut font lacks (and its full face has) needs a re-cut and a new name
  const lack = FONTS.map((f) => {
    const full = cmap(path.join(ROOT, 'site', f.full)), cut = cmap(path.join(ROOT, 'site', f.cut));
    return [f, letters(f.role).filter((c) => full.has(c) && !cut.has(c))];
  }).filter(([, m]) => m.length);
  if (lack.length) {
    for (const [f, m] of lack) console.log(`work: ${f.cut} lacks ${m.map((c) => JSON.stringify(String.fromCodePoint(c))).join(' ')}: re-cutting the fonts (npm run fonts)`);
    const r = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'fonts.mjs')], { cwd: ROOT, stdio: 'inherit' });
    if (r.status !== 0) process.exit(r.status || 1);
  } else console.log('work: every letter the pages show is in its font');
  console.log('work: next, npm run check (every static check; about a minute), then commit src/work/projects.json, site/work.html and anything the fonts\' re-cut renamed');
}
