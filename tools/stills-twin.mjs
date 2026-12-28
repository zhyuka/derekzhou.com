import fs from 'fs';
import path from 'path';
import { withPreload } from './stills.mjs';

const [src, twin] = process.argv.slice(2);
if (!src || !twin) { console.error('usage: stills-twin.mjs SITE_INDEX TWIN_DIR'); process.exitCode = 2; }
else {
  const ix = path.join(twin, 'index.html'), built = fs.readFileSync(ix, 'utf8'), out = withPreload(fs.readFileSync(src, 'utf8'), built);
  if (out !== built) fs.writeFileSync(ix, out);
  console.log('stills-twin: ' + (out === built ? 'the preload is there already' : 'the still preload put back in ' + ix));
}
