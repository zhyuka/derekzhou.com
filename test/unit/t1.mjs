import { test, assert, fs, path, ROOT, TMP } from '../unit-lib.mjs';
import { spawnSync } from 'node:child_process';

test('T1 DOM: a resource hint alone is not a visible change; a stylesheet, the title or the body is', async () => {
  const { dropHints } = await import(new URL('../../.github/ci/harness.mjs', import.meta.url));
  const X = 'xmlns="http://www.w3.org/1999/xhtml"';
  const page = (extra, text = 'Derek Zhou') => `lang=en\n#000\n<body ${X}><h1>${text}</h1>${extra}<div id="world-end" hidden=""></div></body>`;
  const base = page('');
  assert.equal(dropHints(page(`<link rel="preload" href="/plan.js" as="script" fetchpriority="low" />`)), base, 'preload');
  for (const rel of ['modulepreload', 'prefetch', 'preconnect', 'dns-prefetch', 'PRELOAD', 'preload prefetch'])
    assert.equal(dropHints(page(`<link rel="${rel}" href="/x.js"></link>`)), base, rel);
  assert.equal(dropHints(page(`<link href="/x.js" rel='preload' as=script>`)), base, 'any quoting, rel not first');
  assert.equal(dropHints(page(`\n  \n  <link rel="preload" href="/plan.js" />\n  `)), dropHints(page('\n  ')), 'the indent it leaves');
  assert.notEqual(dropHints(page('<span>a</span> <span>b</span>')), dropHints(page('<span>a</span><span>b</span>')), 'a space between two words');
  for (const t of ['<link rel="stylesheet" href="/style.css" />', '<link rel="preload stylesheet" href="/a.css" />', '<link rel="icon" href="/i.png" />', '<link href="/no-rel.css" />'])
    assert.notEqual(dropHints(page(t)), base, t);
  assert.notEqual(dropHints(page('', 'Derek')), base, 'the words');
  assert.notEqual(dropHints(base.replace('#000', '#111')), base, 'the theme colour');
  assert.notEqual(dropHints(base.replace('lang=en', 'lang=fr')), base, "the root's attributes");
});

test('T1 DOM: the title and the share card are visible; other head meta is not the DOM hash\'s', async () => {
  const { headShown } = await import(new URL('../../.github/ci/harness.mjs', import.meta.url));
  const META = [['viewport', 'width=device-width'], ['description', 'The line.'], ['theme-color', '#000'], ['og:type', 'website'], ['og:title', 'Derek Zhou — Technology Leader'],
    ['og:description', 'The line.'], ['og:url', 'https://derekzhou.com/'], ['twitter:card', 'summary'], ['twitter:title', 'Derek Zhou — Technology Leader'], ['twitter:description', 'The line.']];
  const TITLE = 'Derek Zhou — Technology Leader', base = headShown(TITLE, META);
  const set = (k, v) => META.map(([a, b]) => [a, a === k ? v : b]);
  assert.notEqual(headShown('Derek Zhou', META), base, 'the title (the tab)');
  for (const k of ['description', 'og:type', 'og:title', 'og:description', 'og:url', 'twitter:card', 'twitter:title', 'twitter:description'])
    assert.notEqual(headShown(TITLE, set(k, 'changed')), base, k);
  assert.notEqual(headShown(TITLE, META.concat([['og:image', 'https://derekzhou.com/card.png']])), base, 'a new share image');
  assert.notEqual(headShown(TITLE, META.filter(([k]) => k !== 'twitter:card')), base, 'a card field removed');
  assert.equal(headShown(TITLE, set('viewport', 'width=device-width, initial-scale=1')), base, 'viewport');
  assert.equal(headShown(TITLE, set('theme-color', '#111')), base, 'theme-color (hashed on its own)');
  assert.equal(headShown(TITLE, META.concat([['robots', 'noindex']])), base, 'robots');
});

test('T1: a shard with no case is refused, never "frames identical"; the gate runs each shard its command names', () => {
  const t1 = (...a) => spawnSync(process.execPath, [path.join(ROOT, '.github/ci/t1.mjs'), '--base', path.join(ROOT, 'site'), '--head', path.join(ROOT, 'site'), '--out', path.join(TMP, 't1'), ...a], { encoding: 'utf8', env: { ...process.env, GITHUB_OUTPUT: '', GITHUB_STEP_SUMMARY: '' } });
  for (const a of [['--only', 'laptop-nihgt'], ['--shard', '9', '--shards', '4']]) { const r = t1(...a); assert.equal(r.status, 2, a.join(' ') + ': ' + r.stdout); assert.match(r.stderr, /no case for/); assert.ok(!/frames_identical=true/.test(r.stdout)); }
  const g = fs.readFileSync(path.join(ROOT, '.github/workflows/gate.yml'), 'utf8'), job = g.slice(g.indexOf('\n  t1:\n'), g.indexOf('\n  looks:\n')), n = +/--shard \$S --shards (\d+)/.exec(job)[1];
  assert.deepEqual(/shard: \[([\d, ]+)\]/.exec(job)[1].split(',').map(Number), [...Array(n).keys()], 'one runner a shard');
  assert.match(g, new RegExp(`T1_SHARDS: '${n}'`), 'and the verdict waits for as many');
});
