// work.mjs: /work's projects, from one source (2026-12-02, the owner: "Will have Projects I'll send"; of client names,
// "Client names ok pls remove that assumption from root completely"). src/work/projects.json holds them; this writes
// them into site/work.html as plain HTML (no script makes them: absence-js-dom), and the checks read the same source.
//   npm run work                       check the source, write its projects into site/work.html, and when the page
//                                      now shows a letter a served font lacks, re-cut the fonts (tools/fonts.mjs)
//   node tools/work.mjs --check [DIR]  exit 1 unless the source is whole and DIR/work.html (default site; CI reads the
//                                      plain build, build/site) is exactly its render (tools/checks/53-work.sh)
//   node tools/work.mjs --source FILE --out FILE   render another source's projects (a test fixture's) into a copy of
//                                      site/work.html written to FILE: never into site/
// With no projects the page is exactly as it was: no section, no comment (the render of [] is site/work.html itself).
// Each project: year (four digits), title, line (one sentence), and optionally client (a client or company) and link
// (https only). Plain text: the page escapes it; every letter must be in its face (title and line Geist, the year and
// client Geist Mono), so nothing draws in another font.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { FONTS, letters, cmap } from './fontglyphs.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SOURCE = 'src/work/projects.json';
export const PAGE = 'site/work.html';
export const FIELDS = { year: true, title: true, line: true, client: false, link: false };   // (true: required)
export const MAX = { title: 80, line: 200, client: 60, link: 300 };   // characters (budgets: tools/checks/36-load-budget.sh)
export const HEADING = 'Projects';
const NOTE = '    <!-- the projects: src/work/projects.json, written here by npm run work (tools/work.mjs); never edited by hand -->';
const END = '\n  </main>';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const attr = (s) => esc(s).replace(/"/g, '&quot;');
const hex = (c) => 'U+' + c.toString(16).toUpperCase().padStart(4, '0');

// the faces' letters, for the check that every letter of a project is in its face
export function faces(site = path.join(ROOT, 'site')) {
  const by = (role) => cmap(path.join(site, FONTS.find((f) => f.role === role).full));
  return { sans: by('sans'), mono: by('mono') };
}

// every problem with the source, as sentences (empty: it is whole). data: the parsed JSON; face: faces() or none
export function validate(data, face) {
  const err = [];
  if (!data || typeof data !== 'object' || Array.isArray(data)) return [`${SOURCE} must be an object with a "projects" list`];
  for (const k of Object.keys(data)) if (k !== '_' && k !== 'projects') err.push(`${SOURCE}: an unknown key "${k}" (only "projects", and "_" for notes)`);
  if (!Array.isArray(data.projects)) return err.concat([`${SOURCE}: "projects" must be a list ([] for none)`]);
  const seen = new Map();
  data.projects.forEach((p, i) => {
    const at = `projects[${i}]` + (p && typeof p.title === 'string' && p.title ? ` ("${p.title}")` : '');
    if (!p || typeof p !== 'object' || Array.isArray(p)) { err.push(`${at}: each project is an object ({"year": ..., "title": ..., "line": ...})`); return; }
    for (const k of Object.keys(p)) if (!(k in FIELDS)) err.push(`${at}: an unknown field "${k}" (the fields: ${Object.keys(FIELDS).join(', ')})`);
    for (const [k, need] of Object.entries(FIELDS)) {
      if (!(k in p)) { if (need) err.push(`${at}: "${k}" is required`); continue; }
      let v = p[k];
      if (k === 'year') {
        if (!(Number.isInteger(v) || typeof v === 'string') || !/^[1-9]\d{3}$/.test(String(v))) { err.push(`${at}: the year must be four digits (2025), not ${JSON.stringify(v)}`); continue; }
        v = String(v);
      } else if (typeof v !== 'string') { err.push(`${at}: "${k}" must be text`); continue; }
      if (!v.trim()) { err.push(`${at}: "${k}" is empty (leave an optional field out instead)`); continue; }
      if (v !== v.trim()) err.push(`${at}: "${k}" starts or ends with a space`);
      if (/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]|[^\S ]/u.test(v)) err.push(`${at}: "${k}" holds a line break, a tab or an unusual space (one line, plain spaces)`);
      if (/ {2}/.test(v)) err.push(`${at}: "${k}" has two spaces in a row`);
      if (k in MAX && [...v].length > MAX[k]) err.push(`${at}: "${k}" is ${[...v].length} characters, over ${MAX[k]}`);
      if (k === 'link') {
        let u = null; try { u = new URL(v); } catch { /* not a URL */ }
        if (!u || u.protocol !== 'https:' || !u.hostname.includes('.') || u.username || u.password || /[\s"<>\\]/.test(v)) err.push(`${at}: the link must be a whole https:// address, not ${JSON.stringify(v)}`);
        continue;
      }
      if (/&#?[a-z0-9]+;|<\/?[a-z!]/i.test(v)) err.push(`${at}: "${k}" looks like HTML; write plain text (the page escapes it: & is &, not &amp;)`);
      if (/[\u2190-\u21ff\u2794-\u27bf\u27f0-\u27ff\u2900-\u297f\u2b00-\u2bff]/u.test(v)) err.push(`${at}: "${k}" holds an arrow; the page has none (RULES.json absence-chrome): write it in words`);
      if (face) {
        const f = k === 'title' || k === 'line' ? face.sans : face.mono, name = f === face.sans ? 'Geist' : 'Geist Mono';
        const out = [...new Set([...v].map((c) => c.codePointAt(0)))].filter((c) => c !== 32 && !f.has(c));
        if (out.length) err.push(`${at}: "${k}" holds ${out.map((c) => `${hex(c)} ${JSON.stringify(String.fromCodePoint(c))}`).join(', ')}, which ${name} does not have (it would draw in another font): use another character`);
      }
    }
    if (typeof p.title === 'string' && /^[1-9]\d{3}$/.test(String(p.year))) {
      const key = String(p.year) + '\0' + p.title.trim().toLowerCase();
      if (seen.has(key)) err.push(`${at}: the same year and title as projects[${seen.get(key)}]`); else seen.set(key, i);
    }
  });
  return err;
}

// one project's article (the look: docs/css.md, the paper's projects)
function article(p) {
  const y = String(p.year);
  const title = p.link ? `<a href="${attr(p.link)}">${esc(p.title)}</a>` : esc(p.title);
  return [
    '      <article class="project">',
    `        <p class="fact"><time datetime="${y}">${y}</time>${p.client ? ' &middot; ' + esc(p.client) : ''}</p>`,
    `        <h3 class="entry">${title}</h3>`,
    `        <p class="entry">${esc(p.line).replace(/ (?=\S+$)/, '&nbsp;')}</p>`,   // (its last two words kept together: no line ends on one word)
    '      </article>',
  ].join('\n');
}

// html (work.html) with its projects section made from projects: put in before </main>, or taken out for none
export function render(html, projects) {
  if (html.split(END).length !== 2) throw new Error(`${PAGE}: "${END.trim()}" is not there exactly once (the page's frame changed: tools/work.mjs follows it)`);
  const at = html.search(/\n(?: {4}<!-- the projects: [^\n]*-->\n)? {4}<section aria-labelledby="projects">/);
  const frame = at < 0 ? html : html.slice(0, at) + html.slice(html.indexOf(END));
  if (!projects.length) return frame;
  const block = [NOTE, '    <section aria-labelledby="projects">', `      <h2 id="projects" class="fact">${HEADING}</h2>`, ...projects.map(article), '    </section>'].join('\n');
  return frame.replace(END, '\n' + block + END);
}

// the words the projects add to the page, in its order (what "The page says what it says" reads)
export function words(projects) {
  return projects.length ? [HEADING, ...projects.flatMap((p) => [String(p.year) + (p.client ? ' · ' + p.client : ''), p.title, p.line])].join(' ') : '';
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
    const have = fs.readFileSync(path.join(dir, 'work.html'), 'utf8'), want = render(have, data.projects);
    if (have !== want) {
      let i = 0; while (i < want.length && want[i] === have[i]) i++;
      const line = want.slice(0, i).split('\n').length;
      fail([`${path.relative(ROOT, dir) || '.'}/work.html differs from the render of ${SOURCE} at line ${line}: run npm run work (never edit the projects in the page by hand)`], 'work: the page is not its source\'s render');
    }
    console.log(`work: ${data.projects.length} project(s), whole; ${path.relative(ROOT, dir)}/work.html is their render`);
    process.exit(0);
  }
  const page = fs.readFileSync(path.join(ROOT, PAGE), 'utf8'), want = render(page, data.projects);
  if (opt('--out')) {
    const out = path.resolve(opt('--out'));
    if (out === path.join(ROOT, PAGE)) fail(['--out names site/work.html: npm run work writes the page from src/work/projects.json'], 'work: refused');
    fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, want);
    console.log(`work: ${data.projects.length} project(s) from ${path.relative(ROOT, src)} rendered into ${path.relative(ROOT, out)}`);
    process.exit(0);
  }
  if (opt('--source')) fail(['--source needs --out FILE (a copy of the page; site/work.html is only ever src/work/projects.json\'s)'], 'work: refused');
  if (want !== page) fs.writeFileSync(path.join(ROOT, PAGE), want);
  console.log(`work: ${data.projects.length} project(s) whole; ${PAGE} ${want !== page ? 'written' : 'already their render'}`);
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
