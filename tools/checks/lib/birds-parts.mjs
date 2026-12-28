import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULT_S = 30;
export function testsOf(file) {
  return [...fs.readFileSync(file, 'utf8').matchAll(/^test\('((?:[^'\\]|\\.)*)'/gm)].map((m) => m[1].replace(/\\(.)/g, '$1'));
}
export function deal(tests, seconds, parts) {
  const s = (t) => (typeof seconds[t.name] === 'number' ? seconds[t.name] : DEFAULT_S);
  const order = tests.map((t, i) => i).sort((a, b) => s(tests[b]) - s(tests[a]) || (tests[a].name < tests[b].name ? -1 : tests[a].name > tests[b].name ? 1 : a - b));
  const load = Array(parts).fill(0), at = Array(tests.length);
  for (const i of order) { const k = load.indexOf(Math.min(...load)); at[i] = k; load[k] += s(tests[i]); }
  return at;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [part, parts, ...files] = process.argv.slice(2), ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../..');
  const seconds = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/checks/birds-seconds.json'), 'utf8')).seconds;
  const tests = files.flatMap((file) => testsOf(file).filter((name) => !/slow phone/.test(name)).map((name) => ({ file, name })));
  const at = deal(tests, seconds, +parts);
  for (let i = 0; i < tests.length; i++) if (at[i] === +part) console.log(tests[i].file + '\t' + tests[i].name);
}
