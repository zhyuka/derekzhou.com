'use strict';
// twin.js (tools/gpu): a build's SETTLED TWIN, for T2 only (never deployed).
//   node tools/gpu/twin.js REPO BUILD OUT
// REPO: the commit's checkout (its src/, tools/ and node_modules: npm ci done); BUILD: its plain build (tools/build.mjs
// --plain, as .github/ci/served.sh makes); OUT (new): BUILD copied, then its world script made again from the settled
// source: REPO's src assembled as shipped (tools/parts.mjs assemble --ship), the world settled (settle.js), minified with
// REPO's own minify (tools/minify.mjs --build), the same way the build makes it, and copied over OUT's.
// The twin is inert without window.__SETTLE, so only gstep --settle sees a difference.
//   node tools/gpu/twin.js --dev REPO BUILD OUT   (SPEED, 2026-12-09) the same twin of the DEV build: src assembled with
// its dev parts (no --ship) and left unminified; the stills job's --side pass reads its window.__stillSide (the first frame's
// camera and land). Never a picture: the stills come from the shipped twin.
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const DEV = process.argv.includes('--dev');
const [repo, build, out] = process.argv.slice(2).filter((a) => a !== '--dev').map((p) => p && path.resolve(p));
if (!repo || !build || !out) { console.error('usage: twin.js REPO BUILD OUT'); process.exit(2); }
if (fs.existsSync(out)) { console.error('twin: ' + out + ' exists (give a new folder)'); process.exit(2); }
fs.cpSync(build, out, { recursive: true });
const tmp = fs.mkdtempSync(path.join(process.env.RUNNER_TEMP || os.tmpdir(), 'twin-')), ship = path.join(tmp, 'ship');
const node = (args) => execFileSync(process.execPath, args, { cwd: repo, stdio: ['ignore', 'pipe', 'inherit'] }).toString();
node([path.join(repo, 'tools', 'parts.mjs'), 'assemble'].concat(DEV ? ['--min-glsl'] : ['--ship']).concat([path.join(repo, 'src'), ship]));
const worlds = fs.readdirSync(ship).filter((f) => /^world(\.v\d+)?\.js$/.test(f));
if (worlds.length !== 1) { console.error('twin: want one world script in the shipped build, found ' + worlds.join(', ')); process.exit(1); }
console.log(node([path.join(__dirname, 'settle.js'), path.join(ship, worlds[0])]).trim());
// minified into an empty folder then only the world script copied over the twin
const min = path.join(tmp, 'min'); fs.mkdirSync(min);
if (DEV) fs.copyFileSync(path.join(ship, worlds[0]), path.join(out, worlds[0]));   // (--dev: unminified, as the dev build serves it)
else { node([path.join(repo, 'tools', 'minify.mjs'), '--build', ship, min]); fs.copyFileSync(path.join(min, worlds[0]), path.join(out, worlds[0])); }
const a = fs.readFileSync(path.join(build, worlds[0])), b = fs.readFileSync(path.join(out, worlds[0]));
if (a.equals(b)) { console.error('twin: the twin\'s ' + worlds[0] + ' is the build\'s own (the settle edit did not reach it)'); process.exit(1); }
console.log('twin: ' + out + ' (' + worlds[0] + ' ' + a.length + ' -> ' + b.length + ' B)');
