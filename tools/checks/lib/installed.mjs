import fs from 'node:fs';
import path from 'node:path';

const read = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')).packages; } catch { return null; } };
const want = read('package-lock.json'), have = read('node_modules/.package-lock.json');
const names = Object.keys(want || {}).filter((k) => k && !want[k].optional);
const same = (k) => {
  let v = null; try { v = JSON.parse(fs.readFileSync(path.join(k, 'package.json'), 'utf8')).version; } catch { return false; }
  return !!have[k] && have[k].integrity === want[k].integrity && v === want[k].version;
};
process.exit(have && names.length && Object.keys(have).every((k) => want[k]) && names.every(same) ? 0 : 1);
