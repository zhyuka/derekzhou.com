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

// ------------------------------------------------------------------ /work's cards (2026-12-02, 2026-12-11: tools/work.mjs)
// One source, src/work/projects.json; npm run work writes it into the page, each project a card (a button) and its
// popover (the browser's own). The fixture's twelve are invented and never shipped (test/fixtures/work-projects.json): the
// budgets were sized on them.
import os from 'node:os';
import { validate, render, words, fact, faces, load, SOURCE, CONTACT } from '../../tools/work.mjs';
import { letters } from '../../tools/fontglyphs.mjs';
import { nextName } from '../../tools/fonts.mjs';

const PAGE = fs.readFileSync(path.join(ROOT, 'site', 'work.html'), 'utf8');
const FRAME = render(PAGE, []);   // (the page without its cards)
const FIXTURE = JSON.parse(fs.readFileSync(path.join(ROOT, 'test', 'fixtures', 'work-projects.json'), 'utf8'));
const FACES = faces();
const unescape = (s) => s.replace(/&nbsp;/g, ' ').replace(/&middot;/g, '·').replace(/&ndash;/g, '–').replace(/&#8288;/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const shown = (html) => unescape(html.split('<body>')[1].replace(/<svg\b[\s\S]*?<\/svg>/g, '').replace(/<noscript>[\s\S]*?<\/noscript>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();

test('work: the source is whole and the page\'s cards are exactly its render', () => {
  const { data, errors } = load();
  assert.deepEqual(errors, [], SOURCE + ' is whole');
  assert.equal(render(PAGE, data.projects), PAGE, 'site/work.html is ' + SOURCE + '\'s render: npm run work');
});

test('work: the page\'s frame: the h1 kept for readers, no Now, Home first in the footer, no cards without the source', () => {
  assert.ok(!/<ul class="cards">|<!-- the projects:|popover/.test(FRAME), 'no cards, no comment, no popover');
  assert.ok(FRAME.includes('<h1 class="visually-hidden">Work</h1>'));
  assert.ok(!/aria-labelledby="now"|Team&nbsp;Lead/.test(PAGE), 'no Now section (the home page\'s credit row says it)');
  assert.deepEqual([...PAGE.split('<footer>')[1].split('</footer>')[0].matchAll(/<a ([^>]*)>([^<]*)<\/a>/g)].map((m) => [m[2], /href="([^"]*)"/.exec(m[1])[1]]), [['Home', '/'], ['Email', '#'], ['LinkedIn', 'https://www.linkedin.com/in/derek-z']]);
  assert.equal(render(FRAME, []), FRAME);
  const full = render(FRAME, FIXTURE.projects);
  assert.equal(render(full, []), FRAME, 'the cards taken out, byte for byte');
  assert.equal(render(full, FIXTURE.projects), full, 'the render is idempotent');
  assert.equal(render(render(full, FIXTURE.projects.slice(0, 3)), FIXTURE.projects), full, 'a smaller list, then the whole, is the whole');
});

test('work: the fixture\'s twelve are whole', () => {
  assert.equal(FIXTURE.projects.length, 12);
  assert.deepEqual(validate(FIXTURE, FACES), []);
});

test('work: each card a button naming its popover, each popover after it, escaped; no script, no handler', () => {
  const full = render(FRAME, FIXTURE.projects), P = FIXTURE.projects;
  assert.equal(full.match(/<ul class="cards">/g).length, 1);
  assert.ok(full.indexOf('<ul class="cards">') > full.indexOf('<h1 class="visually-hidden">Work</h1>') && full.indexOf('</ul>') < full.indexOf('</main>'));
  const items = full.split('<ul class="cards">')[1].split('</ul>')[0].split('<li>').slice(1).map((a) => a.split('</li>')[0]);
  assert.equal(items.length, P.length);
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  P.forEach((p, i) => {
    const a = items[i], id = 'p-' + (i + 1), f = esc(p.detail) + (p.years ? ' &middot; ' + esc(p.years) : '');
    assert.ok(a.includes(`<button type="button" popovertarget="${id}"><span class="title">${esc(p.title)}</span> <span class="fact">${f}</span></button>`), 'the card: ' + p.title);
    assert.ok(a.includes(`<div id="${id}" popover>`) && a.indexOf('<button') < a.indexOf(`<div id="${id}"`), 'its popover follows it');
    assert.ok(a.includes(`<h2>${esc(p.title)}</h2>`) && a.includes(`<p class="fact">${f}</p>`) && a.includes(`<p>${CONTACT}</p>`), 'the popover: the title, the fact, the contact line');
  });
  assert.equal(CONTACT, 'Please contact me to learn more.');
  assert.ok(!/<script|\son[a-z]+=|style=/.test(full.split('<main>')[1].split('</main>')[0]), 'no script, handler or style in main');
  assert.equal(new Set([...full.matchAll(/ id="(p-\d+)"/g)].map((m) => m[1])).size, P.length, 'every popover id once');
  const evil = render(FRAME, [{ title: 'A <b>bold</b> "title" & co', detail: 'X <i>', years: '2024' }]);
  assert.ok(evil.includes('A &lt;b&gt;bold&lt;/b&gt; "title" &amp; co') && evil.includes('X &lt;i&gt; &middot; 2024'));
});

test('work: the page says the source\'s words, in its order (what "The page says what it says" reads)', () => {
  const head = 'Derek Zhou Work', foot = 'Home Email LinkedIn', mine = words(load().data.projects);
  assert.equal(shown(FRAME), head + ' ' + foot);
  assert.equal(shown(PAGE), head + (mine ? ' ' + mine : '') + ' ' + foot, 'the page says its source\'s cards');
  assert.equal(words([]), '');
  assert.equal(shown(render(FRAME, FIXTURE.projects)), head + ' ' + words(FIXTURE.projects) + ' ' + foot);
  assert.equal(fact({ detail: 'AT&T Marketing', years: '2023' }), 'AT&T Marketing · 2023');
  assert.equal(fact({ detail: 'Token Efficiency Coach' }), 'Token Efficiency Coach');
});

test('work: the facts are set in mono and the titles in Geist (the letters the fonts are cut to)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'work-'));
  try {
    for (const f of ['index.html', '404.html']) fs.copyFileSync(path.join(ROOT, 'site', f), path.join(dir, f));
    fs.writeFileSync(path.join(dir, 'work.html'), render(FRAME, FIXTURE.projects));
    const mono = new Set(letters('mono', dir)), sans = new Set(letters('sans', dir)), has = (s, set) => [...s].every((c) => set.has(c.codePointAt(0)));
    assert.ok(has('Brûlerie Juniper Oxbow Credit Union 2014–2016 ·', mono), 'the details and years are mono');
    assert.ok(!has('(', mono), 'a title\'s letters are not mono\'s (the parenthesis is in no fact)');
    assert.ok(has('Quarry Café (MVP) Please contact me to learn more.', sans), 'the titles and the contact line are Geist');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('work: a project that is not whole is refused, and the refusal says why', () => {
  const ok = { title: 'A project', detail: 'Its client' };
  const cases = [
    [{ projects: {} }, /"projects" must be a list/],
    [{ projects: [], extra: 1 }, /unknown key "extra"/],
    [{ projects: ['x'] }, /each project is an object/],
    [{ projects: [{ detail: 'B' }] }, /"title" is required/],
    [{ projects: [{ title: 'A' }] }, /"detail" is required/],
    [{ projects: [{ ...ok, years: '25' }] }, /four digits/],
    [{ projects: [{ ...ok, years: 2025 }] }, /"years" must be text \("2025", in quotes\)/],
    [{ projects: [{ ...ok, years: '2022-2023' }] }, /en dash/],
    [{ projects: [{ ...ok, years: '2023–2022' }] }, /must run forward/],
    [{ projects: [{ ...ok, years: '2023–2023' }] }, /must run forward/],
    [{ projects: [{ ...ok, years: '2022 – 2023' }] }, /four digits/],
    [{ projects: [{ ...ok, detail: '' }] }, /"detail" is empty/],
    [{ projects: [{ ...ok, years: '   ' }] }, /"years" is empty/],
    [{ projects: [{ ...ok, title: '' }] }, /"title" is empty/],
    [{ projects: [{ ...ok, detail: 7 }] }, /"detail" must be text/],
    [{ projects: [{ ...ok, url: 'https://example.com/' }] }, /unknown field "url"/],
    [{ projects: [{ ...ok, line: 'Its line.' }] }, /unknown field "line".*goes in "detail"/],
    [{ projects: [{ ...ok, year: 2025 }] }, /unknown field "year".*goes in "years"/],
    [{ projects: [{ ...ok, link: 'https://example.com/' }] }, /unknown field "link".*a card has no link/],
    [{ projects: [{ ...ok, title: ' A project' }] }, /starts or ends with a space/],
    [{ projects: [{ ...ok, detail: 'Its\nclient' }] }, /line break/],
    [{ projects: [{ ...ok, detail: 'Its client' }] }, /unusual space/],
    [{ projects: [{ ...ok, detail: 'Its  client' }] }, /two spaces/],
    [{ projects: [{ ...ok, title: 'R&amp;D' }] }, /looks like HTML/],
    [{ projects: [{ ...ok, detail: 'Its <b>client</b>' }] }, /looks like HTML/],
    [{ projects: [{ ...ok, detail: 'From A → B' }] }, /an arrow/],
    [{ projects: [{ ...ok, title: 'A 中 project' }] }, /Geist does not have/],
    [{ projects: [{ ...ok, detail: 'Café 中' }] }, /Geist Mono does not have/],
    [{ projects: [{ ...ok, title: 'x'.repeat(61) }] }, /over 60/],
    [{ projects: [{ ...ok, detail: 'x'.repeat(81) }] }, /over 80/],
    [{ projects: [ok, { ...ok, title: 'a PROJECT', detail: 'Another' }] }, /the same title/],
  ];
  for (const [data, re] of cases) {
    const e = validate(data, FACES);
    assert.ok(e.some((m) => re.test(m)), `${JSON.stringify(data)}: wanted ${re}, got ${JSON.stringify(e)}`);
  }
  assert.deepEqual(validate({ _: 'notes', projects: [ok, { title: 'AI Usage & Cost', detail: 'AT&T Marketing', years: '2022–2023' }, { title: 'B2B Commerce', detail: 'ExxonMobil Mexico', years: '2022' }] }, FACES), []);
});

test('work: a re-cut font takes the next name', () => {
  assert.equal(nextName('Face-400-500.sub4.woff2'), 'Face-400-500.sub5.woff2');   // (made-up names: a re-cut repoints every real one)
  assert.equal(nextName('FaceMono-Regular.sub9.woff2'), 'FaceMono-Regular.sub10.woff2');
  assert.throws(() => nextName('Face.woff2'));
});
