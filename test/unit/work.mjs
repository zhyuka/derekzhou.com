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
