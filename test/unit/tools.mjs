import { test } from 'node:test';
import assert from 'node:assert/strict';
import { render } from '../../tools/work.mjs';

test('tools: a paragraph with a dollar sign is rendered as written (no replacement pattern read in it)', () => {
  const out = render('<main>\n  </main>\n', ['It saved $$5, $& and $` and $\'.']);
  assert.ok(out.includes('<p>It saved $$5, $&amp; and $` and&nbsp;$\'.</p>'), out);
  assert.equal(out.split('</main>').length, 2, 'one end of the page');
});
