// test/unit/work.mjs: /work, on paper (2026-11-30, the owner: "create a /work page"). Its words are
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

// ------------------------------------------------------------------ /work's paragraphs (2026-12-02; 2026-12-12: tools/work.mjs)
// One source, src/work/projects.json; npm run work writes it into the page, the projects told as prose: every paragraph
// a plain <p>, in the source's order; a link marked in it ([words](https://...), 2026-12-13: "And hyperlink stuff too")
// a plain <a href>. The fixture's twelve are invented and never shipped (test/fixtures/work-projects.json): the budgets
// were sized on them.
import os from 'node:os';
import { validate, render, words, faces, load, bind, parts, plain, markup, TAIL, SOURCE, MAX } from '../../tools/work.mjs';
import { letters } from '../../tools/fontglyphs.mjs';
import { nextName } from '../../tools/fonts.mjs';

const PAGE = fs.readFileSync(path.join(ROOT, 'site', 'work.html'), 'utf8');
const FRAME = render(PAGE, []);   // (the page without its paragraphs)
const FIXTURE = JSON.parse(fs.readFileSync(path.join(ROOT, 'test', 'fixtures', 'work-projects.json'), 'utf8'));
const FACES = faces();
const unescape = (s) => s.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const shown = (html) => unescape(html.split('<body>')[1].replace(/<svg\b[\s\S]*?<\/svg>/g, '').replace(/<noscript>[\s\S]*?<\/noscript>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

test('work: the source is whole and the page\'s paragraphs are exactly its render', () => {
  const { data, errors } = load();
  assert.deepEqual(errors, [], SOURCE + ' is whole');
  assert.equal(render(PAGE, data.paragraphs), PAGE, 'site/work.html is ' + SOURCE + '\'s render: npm run work');
});

test('work: the page\'s frame: the h1 kept for readers, no Now, Home first in the footer, no prose without the source', () => {
  assert.ok(!/<div class="prose">|<!-- the projects:/.test(FRAME), 'no prose, no comment');
  assert.ok(FRAME.includes('<h1 class="visually-hidden">Work</h1>'));
  assert.ok(!/aria-labelledby="now"|Team&nbsp;Lead/.test(PAGE), 'no Now section (the home page\'s credit row says it)');
  assert.deepEqual([...PAGE.split('<footer>')[1].split('</footer>')[0].matchAll(/<a ([^>]*)>([^<]*)<\/a>/g)].map((m) => [m[2], /href="([^"]*)"/.exec(m[1])[1]]), [['Home', '/'], ['Email', '#'], ['LinkedIn', 'https://www.linkedin.com/in/derek-z']]);
  assert.equal(render(FRAME, []), FRAME);
  const full = render(FRAME, FIXTURE.paragraphs);
  assert.equal(render(full, []), FRAME, 'the paragraphs taken out, byte for byte');
  assert.equal(render(full, FIXTURE.paragraphs), full, 'the render is idempotent');
  assert.equal(render(render(full, FIXTURE.paragraphs.slice(0, 3)), FIXTURE.paragraphs), full, 'a shorter list, then the whole, is the whole');
});

test('work: the fixture\'s twelve are whole', () => {
  assert.equal(FIXTURE.paragraphs.length, 12);
  assert.deepEqual(validate(FIXTURE, FACES), []);
});

test('work: each paragraph a plain <p>, escaped, in order; nothing to press but a marked link, no list, no script', () => {
  const full = render(FRAME, FIXTURE.paragraphs), P = FIXTURE.paragraphs;
  assert.equal(full.match(/<div class="prose">/g).length, 1);
  assert.ok(full.indexOf('<div class="prose">') > full.indexOf('<h1 class="visually-hidden">Work</h1>') && full.indexOf('</div>') < full.indexOf('</main>'));
  const prose = full.split('<div class="prose">')[1].split('\n    </div>\n  </main>')[0];
  const html = (x) => esc(bind(x)).replace(/ /g, '&nbsp;');
  assert.deepEqual([...prose.matchAll(/<p>(.*?)<\/p>/g)].map((m) => m[1]), P.map(html));
  // (2026-12-13, the sweep's front: the first paragraph alone, the rest in one <div class="rest"> the sweep runs
  // through in order; docs/css.md) no word changes, and one paragraph has no <div class="rest">
  assert.equal(prose, `\n      <p>${html(P[0])}</p>\n      <div class="rest">\n` + P.slice(1).map((x) => `        <p>${html(x)}</p>`).join('\n') + '\n      </div>');
  assert.ok(!render(FRAME, P.slice(0, 1)).includes('class="rest"'), 'one paragraph: nothing to sweep, no <div class="rest">');
  const main = full.split('<main>')[1].split('</main>')[0];
  assert.ok(!/<button|popover|<a |<ul|<li|<script|\son[a-z]+=|style=|tabindex|class="(?:cards|fact|title)"/.test(main), 'nothing to press (the fixture marks no link), no list, no script, handler or style');
  const evil = render(FRAME, ['A <b>bold</b> "claim" & co']);
  assert.ok(evil.includes('<p>A&nbsp;&lt;b&gt;bold&lt;/b&gt; "claim" &amp;&nbsp;co</p>'));
});

test('work: no line ends on a one-letter word, and no paragraph on one word: no-break spaces where a line must hold', () => {
  const nb = (x) => x.replace(/~/g, ' ');   // (~ for a no-break space, here only)
  assert.equal(bind('I lead product teams at Accenture, building with agentic and generative AI.'), nb('I~lead product teams at Accenture, building with agentic and generative~AI.'));
  assert.equal(bind('at Norfolk Southern, I owned the backlog for an employee intranet'), nb('at Norfolk Southern, I~owned the backlog for an employee intranet'), 'a pair over 15 characters still wraps');
  assert.equal(bind('in Mexico, I designed a mobile-first B2B store where they pay and earn rewards.'), nb('in Mexico, I~designed a~mobile-first B2B store where they pay and earn~rewards.'));
  assert.equal(bind('a b c'), nb('a~b~c'), 'a run of one-letter words, each to the next');
  assert.equal(bind('(a note) and “I said” more words here'), nb('(a~note) and “I~said” more words~here'), 'after an opening bracket or quote');
  for (const t of ['I’m also building something unprecedented', 'For AT&T Marketing in the long run, internationalization', 'Alone']) assert.equal(bind(t), t, 'left as it is: ' + t);
  assert.equal(bind('and so am I'), nb('and so am~I'), 'a closing one-letter word kept by the last pair');
  assert.equal(bind('then the pair is exactly fifteen'), nb('then the pair is exactly~fifteen'), '15 characters bound');
  assert.equal(bind('then the pair is exactly sixteen!'), 'then the pair is exactly sixteen!', '16 not');
  assert.equal(TAIL, 15);
  // the page: every one-letter word followed by a word is bound, and every short last pair, in the owner's and the fixture's
  for (const [html, P] of [[PAGE, load().data.paragraphs], [render(FRAME, FIXTURE.paragraphs), FIXTURE.paragraphs]]) {
    const ps = [...html.split('<div class="prose">')[1].split('</div>')[0].matchAll(/<p>(.*?)<\/p>/g)].map((m) => m[1]);
    assert.deepEqual(ps, P.map(markup));
    for (const p of ps) {
      assert.ok(!/(?:^|[\s(“‘"])\p{L} \S/u.test(p), 'a one-letter word with a plain space after it: ' + p);
      const tail = p.split(' ').slice(-2).join(' ').replace(/&[a-z]+;/g, '.');
      assert.ok(p.split(' ').pop().includes('&nbsp;') || [...tail].length > TAIL, 'a short last pair left to break: ' + p);
    }
  }
  assert.ok(PAGE.includes('Previously, I&nbsp;led') && PAGE.includes('building a&nbsp;design system') && PAGE.includes('employees&nbsp;grow.</p>'));
  assert.ok(!/ |&nbsp;/.test(fs.readFileSync(path.join(ROOT, SOURCE), 'utf8')), 'the source keeps plain spaces');
});

test('work: a link is [words](https://...) in the source and a plain <a href> in the page: same tab, nothing else on it', () => {
  const u = 'https://example.com/a?b=1&c=2';
  assert.deepEqual(parts(`at [Accenture](${u}), where`), [{ text: 'at ' }, { text: 'Accenture', href: u }, { text: ', where' }]);
  assert.deepEqual(parts('no link here'), [{ text: 'no link here' }]);
  assert.deepEqual(parts('[One](https://example.com/)'), [{ text: 'One', href: 'https://example.com/' }]);
  assert.equal(plain(`at [Accenture](${u}) and [Norfolk Southern](https://example.com/).`), 'at Accenture and Norfolk Southern.');
  assert.equal(markup(`I lead at [Accenture](${u}), where we are.`), 'I&nbsp;lead at <a href="https://example.com/a?b=1&amp;c=2">Accenture</a>, where we&nbsp;are.', 'the address escaped, the words bound as ever');
  assert.equal(markup('building a [design system](https://example.com/) that'), 'building a&nbsp;<a href="https://example.com/">design system</a>&nbsp;that', 'the binding runs across a link\'s edges');
  assert.equal(markup('worked at [Norfolk Southern](https://example.com/).'), 'worked at <a href="https://example.com/">Norfolk Southern</a>.');
  assert.equal(markup('A <b> & [x &](https://example.com/) co'), 'A&nbsp;&lt;b&gt; &amp; <a href="https://example.com/">x&nbsp;&amp;</a>&nbsp;co', 'the words escaped inside a link too');
  // the owner's (2026-12-13): the four links, and nothing on any but its href
  const main = PAGE.split('<main>')[1].split('</main>')[0];
  assert.deepEqual([...main.matchAll(/<a ([^>]*)>(.*?)<\/a>/g)].map((m) => [m[2], m[1]]), [
    ['Accenture', 'href="https://newsroom.accenture.com/blogs/2026/accenture-launches-advanced-intelligence-group-to-help-clients-solve-their-most-complex-ai-challenges"'],
    ['AI agents', 'href="https://www.accenture.com/en/services/ai-data/ai-refinery"'],
    ['Allstate', 'href="https://myconnection2.allstate.com/"'],
    ['Norfolk Southern', 'href="https://www.norfolksouthern.com/en/employees"'],
  ]);
  assert.ok(!/target=|rel=|\son[a-z]+=|tabindex|style=/.test(main), 'same tab: no target, no rel, no handler, no tabindex, no style');
});

test('work: the page says the source\'s words, in its order', () => {
  const head = 'Derek Zhou Work', foot = 'Home Email LinkedIn', mine = words(load().data.paragraphs);
  assert.equal(shown(FRAME), head + ' ' + foot);
  assert.equal(shown(PAGE), head + (mine ? ' ' + mine : '') + ' ' + foot, 'the page says its source\'s paragraphs');
  assert.equal(words([]), '');
  assert.equal(words(['One.', 'Two.']), 'One. Two.');
  assert.equal(shown(render(FRAME, FIXTURE.paragraphs)), head + ' ' + words(FIXTURE.paragraphs) + ' ' + foot);
});

test('work: the paragraphs are set in Geist, and /work sets nothing in mono (the letters the fonts are cut to)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'work-'));
  try {
    for (const f of ['index.html', '404.html']) fs.copyFileSync(path.join(ROOT, 'site', f), path.join(dir, f));
    const before = letters('mono', dir);
    fs.writeFileSync(path.join(dir, 'work.html'), render(FRAME, FIXTURE.paragraphs));
    const sans = new Set(letters('sans', dir)), has = (s, set) => [...s].every((c) => set.has(c.codePointAt(0)));
    assert.deepEqual(letters('mono', dir), before, 'the paragraphs add no letter to mono\'s');
    assert.ok(has('Brûlerie Café (MVP) 30% 2014–2016 lawyer’s', sans), 'the paragraphs are Geist');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('work: a paragraph that is not whole is refused, and the refusal says why', () => {
  const ok = 'A paragraph about a project.';
  const cases = [
    [[], /must be an object with a "paragraphs" list/],
    [{ paragraphs: {} }, /"paragraphs" must be a list/],
    [{ paragraphs: [], extra: 1 }, /unknown key "extra"/],
    [{ projects: [] }, /unknown key "projects".*paragraphs of prose, not cards/],
    [{ paragraphs: [{ title: 'x' }] }, /each paragraph is text/],
    [{ paragraphs: [7] }, /each paragraph is text/],
    [{ paragraphs: [''] }, /an empty paragraph/],
    [{ paragraphs: ['   '] }, /an empty paragraph/],
    [{ paragraphs: [' ' + ok] }, /starts or ends with a space/],
    [{ paragraphs: ['A line\nbreak.'] }, /line break/],
    [{ paragraphs: ['A\ttab.'] }, /line break, a tab/],
    [{ paragraphs: ['An unusual space.'] }, /unusual space/],
    [{ paragraphs: ['A soft­hyphen.'] }, /unusual space/],
    [{ paragraphs: ['Two  spaces.'] }, /two spaces/],
    [{ paragraphs: ['R&amp;D'] }, /looks like HTML/],
    [{ paragraphs: ['For <a href="https://example.com/">a client</a>.'] }, /looks like HTML.*a link is \[words\]\(https:\/\/\.\.\.\), never <a>/],
    [{ paragraphs: ['For [a client](http://example.com/).'] }, /not a whole https:\/\/ address: \[a client\]\(http:\/\/example\.com\/\)/],
    [{ paragraphs: ['For [a client](example.com).'] }, /not a whole https:\/\/ address/],
    [{ paragraphs: ['For [a client](https://exa"mple.com/).'] }, /not a whole https:\/\/ address/],
    [{ paragraphs: ['For [a client](https://).'] }, /not a whole https:\/\/ address/],
    [{ paragraphs: ['For [](https://example.com/) a client.'] }, /a link with no words/],
    [{ paragraphs: ['For [ a client](https://example.com/).'] }, /a link's words start or end with a space/],
    [{ paragraphs: ['For [a client] (https://example.com/).'] }, /a \[ or \] that is not a link/],
    [{ paragraphs: ['For [a client](javascript:alert(1)).'] }, /a \[ or \] that is not a link/],
    [{ paragraphs: ['For [a client](https://example.com/a b).'] }, /a \[ or \] that is not a link/],
    [{ paragraphs: ['A stray ] bracket.'] }, /a \[ or \] that is not a link/],
    [{ paragraphs: ['For [a <b>client</b>](https://example.com/).'] }, /looks like HTML/],
    [{ paragraphs: ['From [A → B](https://example.com/).'] }, /an arrow/],
    [{ paragraphs: ['[A](https://example.com/) b.', 'A b.'] }, /the same words as paragraphs\[0\]/],
    [{ paragraphs: ['x'.repeat(MAX) + ' [y](https://example.com/)'] }, new RegExp('is ' + (MAX + 2) + ' characters, over ' + MAX)],
    [{ paragraphs: ['From A → B.'] }, /an arrow/],
    [{ paragraphs: ['A 中 project.'] }, /Geist does not have/],
    [{ paragraphs: ['x'.repeat(MAX + 1)] }, new RegExp('over ' + MAX)],
    [{ paragraphs: [ok, ok] }, /the same words as paragraphs\[0\]/],
  ];
  for (const [data, re] of cases) {
    const e = validate(data, FACES);
    assert.ok(e.some((m) => re.test(m)), `${JSON.stringify(data)}: wanted ${re}, got ${JSON.stringify(e)}`);
  }
  assert.deepEqual(validate({ _: 'notes', paragraphs: [ok, 'For AT&T Marketing in 2023, words and images, in minutes instead of days.', 'From 2022–2023 at Norfolk Southern, 21,000 people.', 'x'.repeat(MAX)] }, FACES), []);
  assert.deepEqual(validate({ paragraphs: [] }, FACES), [], 'none is whole: the page has no prose');
  assert.deepEqual(validate({ paragraphs: ['x'.repeat(MAX - 2) + ' [y](https://example.com/' + 'z'.repeat(300) + ')', 'At [Accenture](https://example.com/a-b/c?d=1&e=2#f), [two](https://example.com:8443/) links.'] }, FACES), [], 'a link\'s address is not counted in the 400');
});

test('work: a re-cut font takes the next name', () => {
  assert.equal(nextName('Face-400-500.sub4.woff2'), 'Face-400-500.sub5.woff2');   // (made-up names: a re-cut repoints every real one)
  assert.equal(nextName('FaceMono-Regular.sub9.woff2'), 'FaceMono-Regular.sub10.woff2');
  assert.throws(() => nextName('Face.woff2'));
});

// ------------------------------------------------------------------ /work's sweep (2026-12-13; docs/css.md, RULES.json no-fades)
// The owner: "a by-letter or whatever fade marquee type look and feel maxed out that goes across the copy as you
// scroll"; then, of a band that stood on the window, "But this just feels like a fade that's just staying in one place
// lol ?". CSS alone: the paragraphs after the first in one <div class="rest">, their letters drawn once in the ink, a
// mask over them: the ink's front runs through the lines in reading order, placed by the root's scroll progress. The
// stylesheet fades nothing else.
// plant: {"file": "site/style.css", "find": "        linear-gradient(#0000008f 0 0),", "with": "        linear-gradient(#0000004d 0 0),", "why": "the words ahead of the front too faint to read on the paper"}
// plant: {"file": "site/style.css", "find": "    .paper .rest {\n      --c:", "with": "    .paper .prose {\n      --c:", "why": "the first paragraph swept like the rest: it arrives faint"}
// plant: {"file": "site/style.css", "find": "  to { --work-p: 1; }", "with": "  to { --work-p: .9; }", "why": "the front short of the last line at the scroll's end"}
import { strip } from '../../tools/checks/nocomments.mjs';
import { fades, declarations, SWEEP } from '../../tools/checks/lib/fades.mjs';

const BARE = strip(CSS, true);
const IN_SWEEP = (d) => d.at.some((p) => /prefers-reduced-motion: no-preference/.test(p));
const SWEEPS = declarations(BARE).filter((d) => d.at[d.at.length - 1] === SWEEP && IN_SWEEP(d));
const sweep = (p) => (SWEEPS.filter((d) => d.prop === p).pop() || {}).value;
const frame = (at) => (/@keyframes work-front \{\s*from \{ --work-p: ([^;]+); \}\s*to \{ --work-p: ([^;]+); \}/.exec(BARE) || [])[at === 'from' ? 1 : 2];
const layers = () => { const out = []; let d = 0, cur = ''; for (const c of sweep('mask-image') || '') { if (c === '(') d++; if (c === ')') d--; if (c === ',' && !d) { out.push(cur.trim()); cur = ''; } else cur += c; } out.push(cur.trim()); return out; };

test('work: the stylesheet fades nothing but /work\'s sweep, and the sweep runs on the scroll alone', () => {
  assert.deepEqual(fades(BARE), [], 'the shipped stylesheet');
  const bad = (a, b, why) => { assert.equal(BARE.split(a).length, 2, 'once: ' + a); assert.ok(fades(BARE.replace(a, b)).length > 0, why); };
  const MEDIA = '@media screen and (prefers-reduced-motion: no-preference) and (forced-colors: none) {';
  bad('animation-timeline: scroll(root);', 'animation-timeline: auto;', 'a timeline of the clock: a fade in time');
  bad('animation-timeline: scroll(root);', 'animation-timeline: scroll(root), view();', 'a timeline with no name');
  bad(MEDIA, '@media screen and (forced-colors: none) {', 'the sweep under reduced motion');
  bad(MEDIA, '@media (prefers-reduced-motion: no-preference) and (forced-colors: none) {', 'the sweep in print');
  bad(MEDIA, '@media screen and (prefers-reduced-motion: no-preference) {', 'the sweep\'s mask over a forced palette');
  bad('from { --work-p: 0; }', 'from { --work-p: 0; opacity: 0; }', 'a keyframe that fades the element itself');
  bad('      animation-timing-function: linear;', '      animation-timing-function: linear;\n      animation: work-front 2s;', 'a shorthand, a duration');
  bad('      animation-timing-function: linear;', '      animation-timing-function: linear;\n      opacity: .5;', 'the whole prose dimmed');
  bad('      mask-composite: add, intersect, add;', '      mask-composite: add, intersect, add;\n      background: #fdfcf7;', 'a background under the mask: the paper would fade');
  bad('.paper .prose p + p,\n.paper .rest {\n  margin-top: 1em;\n}', '.paper .prose p + p,\n.paper .rest {\n  margin-top: 1em;\n  transition: color 1s;\n}', 'a transition');
  bad('.paper .prose p + p,\n.paper .rest {\n  margin-top: 1em;\n}', '.paper .prose p + p,\n.paper .rest {\n  margin-top: 1em;\n}\n.paper .prose {\n  animation-name: work-front;\n  animation-timeline: scroll();\n}', 'an animation outside the sweep\'s rule');
  bad(/\n      mask-image:[^;]*;/.exec(BARE)[0], '', 'nothing on the letters: the animation would move something else');
  assert.ok(fades(BARE + '\n@keyframes spin { from { --work-x: 0; } to { --work-x: 1; } }').length > 0, 'a keyframes no sweep runs');
  assert.deepEqual(fades('.home a { color: red; }'), [], 'a stylesheet with no animation');
});

test('work: the words ahead of the front read on the paper (>= 3, large text): the ink at the mask\'s least, and only there', () => {
  const L = layers();
  assert.equal(L.length, 4, 'four layers: ' + L.join(' | '));
  const least = /^linear-gradient\(#000000([0-9a-f]{2}) 0 0\)$/.exec(L[0]);
  assert.ok(least, 'the first, the same everywhere: ' + L[0]);
  const a = parseInt(least[1], 16) / 255, mix = (c, p) => Math.round(c * a + p * (1 - a));
  const ink = [0x17, 0x3a, 0x63], paper = [0xfd, 0xfc, 0xf7];
  const faint = '#' + ink.map((c, i) => mix(c, paper[i]).toString(16).padStart(2, '0')).join('');
  const r = ratio(faint, '#fdfcf7');
  assert.ok(r >= 3, `the ink at ${(a * 100).toFixed(1)} % on the paper, ${faint}: ${r.toFixed(2)} : 1 (the prose is 34 px and up: large text)`);
  assert.ok(r < ratio('#173a63', '#fdfcf7') / 2, 'and far enough from the ink to be seen: ' + r.toFixed(2));
  for (const l of L.slice(1)) assert.deepEqual([...new Set(l.match(/#[0-9a-f]+/g))].sort(), ['#000', '#0000'], 'the other layers whole or nothing: ' + l);
  assert.equal(sweep('mask-composite'), 'add, intersect, add', 'the least, over (above the line or left of the front) within the line\'s end');
  assert.equal(sweep('color'), undefined, 'the letters\' own colour is the paper\'s ink');
});

test('work: the front runs through the lines in reading order, a line whole before the next, on the scroll\'s progress', () => {
  // --work-p is the root's scroll progress; p x the lines' height (the box's, less its padding) is the front's place,
  // in lines (1 em each); the line bands (180deg) and the front (tilted 10deg, its length the box's width x cos 10deg +
  // its height x sin 10deg) both take the lines' height from their own 100 %, the same number
  assert.equal(frame('from'), '0'); assert.equal(frame('to'), '1');
  assert.equal(sweep('animation-timeline'), 'scroll(root)'); assert.equal(sweep('animation-timing-function'), 'linear');
  assert.match(BARE, /@property --work-p \{\s*syntax: '<number>';\s*inherits: false;\s*initial-value: 2;\s*\}/, 'no timeline (a page that does not scroll): the front past the last line');
  const pad = /^(\d+)px calc\(var\(--w\) - var\(--c\) - (\d+)px\) (\d+)px (\d+)px$/.exec(sweep('padding'));
  assert.ok(pad && new Set(pad.slice(1)).size === 1, 'the same room all round, in whole pixels, the column\'s fraction of a pixel on the right: ' + sweep('padding'));
  const P = +pad[1];
  assert.ok(P >= 5, 'room for a link\'s focus ring (2 px, 3 px out)');
  assert.equal(sweep('margin'), `calc(1em - ${P}px) -${P}px -${P}px`, 'the room given back: the blank line and the five under the last kept');
  assert.equal(sweep('--c'), 'min(17em, 100cqi)', 'the column as the prose has it (max-width 17em), so the lines break where they did');
  assert.equal(sweep('--w'), `calc(round(up, var(--c), 1px) + ${2 * P}px)`, 'the box a whole number of pixels: the column rounded up, and the room');
  assert.equal(sweep('width'), 'var(--w)');
  const lines = /round\(down, var\(--work-p\) \* \(100% - (\d+)px\), 1em\)/.exec(sweep('--a')), q = /^calc\(var\(--work-p\) \* \(\(100% - var\(--w\) \* ([\d.]+)\) \* ([\d.]+) - (\d+)px\)\)$/.exec(sweep('--q'));
  assert.ok(lines && q, 'the line under way and the front from the same progress: ' + sweep('--a') + ' | ' + sweep('--q'));
  assert.equal(lines[1], q[3], 'both from the same lines\' height');
  assert.ok(+lines[1] < 2 * P, 'at the scroll\'s end the front a little past the last line (the lines\' height over the text\'s)');
  const rad = (d) => d * Math.PI / 180;
  assert.match(layers()[3], /^linear-gradient\(100deg, /, 'the front\'s layer tilted 10 degrees');
  assert.ok(Math.abs(+q[1] - Math.cos(rad(10))) < 1e-5 && Math.abs(+q[2] - 1 / Math.sin(rad(10))) < 1e-4, 'cos 10deg and 1 / sin 10deg');
  assert.match(sweep('--x'), new RegExp(`\\* ${q[1].replace('.', '\\.')} \\+ \\(var\\(--q\\) \\+ ${P}px \\+ \\.574em\\) \\* \\.17365\\)$`), 'the front\'s place along its tilt (sin 10deg)');
  assert.match(sweep('--a'), new RegExp(`^calc\\(${P}px \\+ \\.074em \\+ `), 'line k\'s band from 0.074 em + k em under the text\'s top (its letters 0.129 to 1.019 em down)');
  assert.match(CSS, /\.paper \.prose \{[^}]*margin-bottom: 5em;/, 'five lines under the last, still');
  assert.equal(declarations(BARE).filter((d) => IN_SWEEP(d) && d.at[d.at.length - 1] === '.paper .prose').map((d) => d.prop + ': ' + d.value).join(), 'margin-bottom: max(5em, 70vh)', 'while it runs, 70 % of the window of paper after the last line');
});

test('work: the sweep needs no markup per letter: the prose is the source\'s words, no span or style', () => {
  const prose = PAGE.split('<div class="prose">')[1].split('\n    </div>\n  </main>')[0];
  assert.ok(!/<span|style=/.test(prose), 'no per-letter markup');
  assert.ok(!/<style|\sstyle=/.test(PAGE), 'no inline style (CSP style-src \'self\')');
});

test('work: the first thing a visitor reads is whole: the first paragraph is not swept', () => {
  // (the hub, 2026-12-13: "The first thing a visitor reads must be whole": at the top of the page, on every window from
  // 360x640 to 2560x1440, the first paragraph fully ink and the front after it.) The sweep's rule takes the <div
  // class="rest"> after the first paragraph, so the first is plain ink, painted once, and the front starts after it
  assert.equal(SWEEP, '.paper .rest');
  assert.ok(SWEEPS.some((d) => d.prop === 'mask-image'), 'the mask is the paragraphs\' after the first');
  const inBlock = declarations(BARE).filter(IN_SWEEP);
  assert.deepEqual([...new Set(inBlock.map((d) => d.at[d.at.length - 1]))].sort(), ['.paper .prose', '.paper .rest', '.paper main'], 'nothing else in the block: the first paragraph as it is');
  assert.equal(frame('from'), '0', 'the front at the second paragraph\'s start at the top of the page');
  const prose = PAGE.split('<div class="prose">')[1];
  assert.match(prose, /^\n {6}<p>[^\n]*<\/p>\n {6}<div class="rest">\n/, 'the prose\'s first paragraph, then the rest in one <div class="rest">');
});
