// test/unit/work.mjs: /work, the paper the flood leaves (2026-11-30, the owner: "create a /work page"). Its words are
// ink on #fdfcf7, one fixed set (light-words-only: the one page with no sky); site.js runs there with none of the home
// page's elements but the Email link, and does nothing where an element is absent.
import { test, assert, fs, path, ROOT } from '../unit-lib.mjs';
import vm from 'node:vm';

const CSS = fs.readFileSync(path.join(ROOT, 'site', 'style.css'), 'utf8');
const lum = (hex) => { const v = hex.match(/[0-9a-f]{2}/gi).map((h) => parseInt(h, 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

test('work: the paper\'s ink reads (text >= 7, dimmed >= 4.5, ring >= 3), the set as the stylesheet has it', () => {
  const root = /:root\.paper \{([^}]*)\}/.exec(CSS), bg = /:root\.paper body \{[^}]*background: (#[0-9a-f]{6});/.exec(CSS);
  assert.ok(root && bg, 'the stylesheet has :root.paper and the paper\'s ground');
  const tok = (n) => new RegExp('--color-' + n + ': (#[0-9a-f]{6});').exec(root[1])[1];
  assert.equal(bg[1], '#fdfcf7');
  assert.deepEqual([tok('text'), tok('dimmed'), tok('focus'), tok('selection')], ['#173a63', '#544460', '#173a63', '#173a63']);
  assert.ok(ratio(tok('text'), bg[1]) >= 7, 'text ' + ratio(tok('text'), bg[1]).toFixed(2));
  assert.ok(ratio(tok('dimmed'), bg[1]) >= 4.5, 'dimmed ' + ratio(tok('dimmed'), bg[1]).toFixed(2));
  assert.ok(ratio(tok('focus'), bg[1]) >= 3, 'ring ' + ratio(tok('focus'), bg[1]).toFixed(2));
  assert.ok(ratio('#fdfcf7', tok('selection')) >= 7, 'selection');
});

test('work: site.js does nothing where the home page\'s elements are absent, and sets the Email link where it is', () => {
  const src = fs.readFileSync(path.join(ROOT, 'site', 'site.js'), 'utf8');
  vm.runInNewContext(src, { document: { getElementById: () => null, querySelector: () => null } });
  const link = { href: '#' };
  vm.runInNewContext(src, { document: { getElementById: (i) => (i === 'email-link' ? link : null), querySelector: () => null } });
  assert.equal(link.href, 'mailto:hello@derekzhou.com');
});

test('work: the page has no sky, no world, no hour and no entropy: site.js alone, deferred', () => {
  const h = fs.readFileSync(path.join(ROOT, 'site', 'work.html'), 'utf8');
  const srcs = [...h.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*>/g)].map((m) => m[0]);
  assert.deepEqual(srcs, ['<script data-cfasync="false" src="/site.js" defer>']);
  assert.ok(!/canvas|hour\.js|world\.js|getRandomValues|class="still"/.test(h));
  assert.match(h, /<html lang="en" class="paper">/);
});

// ------------------------------------------------------------------ /work's projects (2026-12-02: tools/work.mjs)
// One source, src/work/projects.json; npm run work writes it into the page. The fixture's twelve are invented and never
// shipped (test/fixtures/work-projects.json): the look and the budgets were sized on them.
import os from 'node:os';
import { validate, render, words, faces, load, SOURCE } from '../../tools/work.mjs';
import { letters } from '../../tools/fontglyphs.mjs';
import { nextName } from '../../tools/fonts.mjs';

const PAGE = fs.readFileSync(path.join(ROOT, 'site', 'work.html'), 'utf8');
const FRAME = render(PAGE, []);   // (the page without its projects: today's page, while the source has none)
const FIXTURE = JSON.parse(fs.readFileSync(path.join(ROOT, 'test', 'fixtures', 'work-projects.json'), 'utf8'));
const FACES = faces();
const unescape = (s) => s.replace(/&nbsp;/g, ' ').replace(/&middot;/g, '·').replace(/&ndash;/g, '–').replace(/&#8288;/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const shown = (html) => unescape(html.split('<body>')[1].replace(/<svg\b[\s\S]*?<\/svg>/g, '').replace(/<noscript>[\s\S]*?<\/noscript>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();

test('work: the source is whole and the page\'s projects are exactly its render', () => {
  const { data, errors } = load();
  assert.deepEqual(errors, [], SOURCE + ' is whole');
  assert.equal(render(PAGE, data.projects), PAGE, 'site/work.html is ' + SOURCE + '\'s render: npm run work');
});

test('work: no projects leave the page exactly as it was, and taking them out gives it back', () => {
  assert.ok(!/aria-labelledby="projects"|<!-- the projects:|class="project"/.test(FRAME), 'no section, no comment, no project');
  assert.equal(render(FRAME, []), FRAME);
  if (!load().data.projects.length) assert.equal(FRAME, PAGE, 'with none in the source, the page is its frame');
  const full = render(FRAME, FIXTURE.projects);
  assert.notEqual(full, FRAME);
  assert.equal(render(full, []), FRAME, 'the projects taken out, byte for byte');
  assert.equal(render(full, FIXTURE.projects), full, 'the render is idempotent');
  assert.equal(render(render(full, FIXTURE.projects.slice(0, 3)), FIXTURE.projects), full, 'a smaller list, then the whole, is the whole');
});

test('work: the fixture\'s twelve are whole', () => {
  assert.equal(FIXTURE.projects.length, 12);
  assert.deepEqual(validate(FIXTURE, FACES), []);
});

test('work: each project\'s markup, after Now and before </main>, escaped, the link its title', () => {
  const full = render(PAGE, FIXTURE.projects), P = FIXTURE.projects;
  const at = full.indexOf('<section aria-labelledby="projects">');
  assert.ok(at > full.indexOf('<section aria-labelledby="now">') && at < full.indexOf('</main>'));
  assert.equal(full.match(/<section aria-labelledby="projects">/g).length, 1);
  assert.equal(full.match(/<article class="project">/g).length, P.length);
  assert.match(full, /<h2 id="projects" class="fact">Projects<\/h2>/);
  const arts = full.split('<article class="project">').slice(1).map((a) => a.split('</article>')[0]);
  P.forEach((p, i) => {
    const a = arts[i];
    assert.match(a, new RegExp(`<p class="fact"><time datetime="${p.year}">${p.year}</time>${p.client ? ' &middot; ' : '</p>'}`));
    assert.equal(/<a href="https:\/\/[^"]+">/.test(a), !!p.link, 'the title links only where the project has a link');
    if (p.link) assert.ok(a.includes(`<h3 class="entry"><a href="${p.link}">`));
    assert.equal(a.match(/&nbsp;/g).length, 1, 'the line\'s last two words kept together');
  });
  assert.ok(full.includes('Harbor &amp; Pine') && !full.includes('Harbor & Pine'), '& escaped');
  const evil = render(PAGE, [{ year: 2025, title: 'A <b>bold</b> "title"', line: 'It & that.', client: 'X <i>', link: 'https://example.com/?a=1&b="2"' }]);
  assert.ok(evil.includes('A &lt;b&gt;bold&lt;/b&gt; "title"') && evil.includes('href="https://example.com/?a=1&amp;b=&quot;2&quot;"') && evil.includes('X &lt;i&gt;'));
});

test('work: the page says the source\'s words, in its order (what "The page says what it says" reads)', () => {
  const head = 'Derek Zhou Work Now Team Lead · Accenture Song · 2022 – Now', foot = 'Email LinkedIn', mine = words(load().data.projects);
  assert.equal(shown(FRAME), head + ' ' + foot);
  assert.equal(shown(PAGE), head + (mine ? ' ' + mine : '') + ' ' + foot, 'the page says its source\'s projects');
  assert.equal(words([]), '');
  assert.equal(shown(render(FRAME, FIXTURE.projects)), head + ' ' + words(FIXTURE.projects) + ' ' + foot);
  assert.ok(words(FIXTURE.projects).startsWith('Projects 2026 · Northbeam Insurance Agent console for claims review A supervised agent'));
});

test('work: the fixture\'s facts are set in mono and its words in Geist (the letters the fonts are cut to)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'work-'));
  try {
    for (const f of ['index.html', '404.html']) fs.copyFileSync(path.join(ROOT, 'site', f), path.join(dir, f));
    fs.writeFileSync(path.join(dir, 'work.html'), render(PAGE, FIXTURE.projects));
    const mono = new Set(letters('mono', dir)), sans = new Set(letters('sans', dir)), has = (s, set) => [...s].every((c) => set.has(c.codePointAt(0)));
    assert.ok(has('Projects 2017 Oxbow Credit Union Brûlerie', mono), 'the label, the years and the clients are mono');
    assert.ok(!has('MVP', mono), 'a title\'s letters are not mono\'s (MVP is in no fact)');
    assert.ok(has('Mobile banking (MVP) café’s – 8,000', sans), 'the titles and lines are Geist');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('work: a project that is not whole is refused, and the refusal says why', () => {
  const ok = { year: 2025, title: 'A project', line: 'Its line.' };
  const cases = [
    [{ projects: {} }, /"projects" must be a list/],
    [{ projects: [], extra: 1 }, /unknown key "extra"/],
    [{ projects: ['x'] }, /each project is an object/],
    [{ projects: [{ title: 'A', line: 'B.' }] }, /"year" is required/],
    [{ projects: [{ year: 2025, line: 'B.' }] }, /"title" is required/],
    [{ projects: [{ year: 2025, title: 'A' }] }, /"line" is required/],
    [{ projects: [{ ...ok, year: 25 }] }, /four digits/],
    [{ projects: [{ ...ok, year: '2025a' }] }, /four digits/],
    [{ projects: [{ ...ok, year: 2025.5 }] }, /four digits/],
    [{ projects: [{ ...ok, link: 'http://example.com/' }] }, /whole https:\/\/ address/],
    [{ projects: [{ ...ok, link: 'https://localhost' }] }, /whole https:\/\/ address/],
    [{ projects: [{ ...ok, link: 'example.com' }] }, /whole https:\/\/ address/],
    [{ projects: [{ ...ok, link: 'javascript:alert(1)' }] }, /whole https:\/\/ address/],
    [{ projects: [{ ...ok, client: '' }] }, /"client" is empty/],
    [{ projects: [{ ...ok, client: '   ' }] }, /"client" is empty/],
    [{ projects: [{ ...ok, title: '' }] }, /"title" is empty/],
    [{ projects: [{ ...ok, client: 7 }] }, /"client" must be text/],
    [{ projects: [{ ...ok, url: 'https://example.com/' }] }, /unknown field "url"/],
    [{ projects: [{ ...ok, title: ' A project' }] }, /starts or ends with a space/],
    [{ projects: [{ ...ok, line: 'Its\nline.' }] }, /line break/],
    [{ projects: [{ ...ok, line: 'Its\u00a0line.' }] }, /unusual space/],
    [{ projects: [{ ...ok, line: 'Its  line.' }] }, /two spaces/],
    [{ projects: [{ ...ok, title: 'R&amp;D' }] }, /looks like HTML/],
    [{ projects: [{ ...ok, line: 'Its <b>line</b>.' }] }, /looks like HTML/],
    [{ projects: [{ ...ok, line: 'From A \u2192 B.' }] }, /an arrow/],
    [{ projects: [{ ...ok, title: 'A \u4e2d project' }] }, /Geist does not have/],
    [{ projects: [{ ...ok, client: 'Café \u4e2d' }] }, /Geist Mono does not have/],
    [{ projects: [{ ...ok, title: 'x'.repeat(81) }] }, /over 80/],
    [{ projects: [{ ...ok, line: 'x'.repeat(201) }] }, /over 200/],
    [{ projects: [{ ...ok, client: 'x'.repeat(61) }] }, /over 60/],
    [{ projects: [ok, { ...ok, title: 'a PROJECT' }] }, /the same year and title/],
  ];
  for (const [data, re] of cases) {
    const e = validate(data, FACES);
    assert.ok(e.some((m) => re.test(m)), `${JSON.stringify(data)}: wanted ${re}, got ${JSON.stringify(e)}`);
  }
  assert.deepEqual(validate({ _: 'notes', projects: [ok, { ...ok, year: '2024', client: 'Harbor & Pine', link: 'https://example.com/a?b=c' }] }, FACES), []);
});

test('work: a re-cut font takes the next name', () => {
  assert.equal(nextName('Face-400-500.sub4.woff2'), 'Face-400-500.sub5.woff2');   // (made-up names: a re-cut repoints every real one)
  assert.equal(nextName('FaceMono-Regular.sub9.woff2'), 'FaceMono-Regular.sub10.woff2');
  assert.throws(() => nextName('Face.woff2'));
});
