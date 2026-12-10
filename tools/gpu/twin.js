'use strict';
// twin.js (tools/gpu): a build's SETTLED TWIN, for T2 only (never deployed).
//   node tools/gpu/twin.js REPO BUILD OUT
// REPO: the commit's checkout (its src/, tools/ and node_modules: npm ci done); BUILD: its plain build (tools/build.mjs
// --plain, as .github/ci/served.sh makes); OUT (new): BUILD copied, then its world script made again from the settled
// source: REPO's src assembled as shipped (tools/parts.mjs assemble --ship), the world settled (settle.js), minified with
// REPO's own minify (tools/minify.mjs --build), the same way the build makes it, and copied over OUT's.
// The twin is inert without window.__SETTLE, so only gstep --settle sees a difference.
//   node tools/gpu/twin.js --side REPO BUILD OUT   (SPEED, 2026-12-09: the ink birds over the still) the same twin, and
// at its show it also hands out window.__stillSide: the first shown frame's camera (CAM) and its half-resolution linear
// depth (TG.lind, floats; the sky is the far value). One counted edit, here only: the shipped and dev scripts keep no
// hook (21-absences). The stills job's --side pass reads it and writes each still's sidecar.
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const SIDE = process.argv.includes('--side');
const [repo, build, out] = process.argv.slice(2).filter((a) => a !== '--side').map((p) => p && path.resolve(p));
if (!repo || !build || !out) { console.error('usage: twin.js REPO BUILD OUT'); process.exit(2); }
if (fs.existsSync(out)) { console.error('twin: ' + out + ' exists (give a new folder)'); process.exit(2); }
fs.cpSync(build, out, { recursive: true });
const tmp = fs.mkdtempSync(path.join(process.env.RUNNER_TEMP || os.tmpdir(), 'twin-')), ship = path.join(tmp, 'ship');
const node = (args) => execFileSync(process.execPath, args, { cwd: repo, stdio: ['ignore', 'pipe', 'inherit'] }).toString();
node([path.join(repo, 'tools', 'parts.mjs'), 'assemble', '--ship', path.join(repo, 'src'), ship]);
const worlds = fs.readdirSync(ship).filter((f) => /^world(\.v\d+)?\.js$/.test(f));
if (worlds.length !== 1) { console.error('twin: want one world script in the shipped build, found ' + worlds.join(', ')); process.exit(1); }
console.log(node([path.join(__dirname, 'settle.js'), path.join(ship, worlds[0])]).trim());
if (SIDE) {   // (--side: the show's line in 450 hands out the camera and the land, before the minify names them)
  const wf = path.join(ship, worlds[0]), w = fs.readFileSync(wf, 'utf8'), A = 'SHOWNT = SIM.t; recShown();';
  if (w.split(A).length !== 2) { console.error('twin --side: the show\'s anchor found ' + (w.split(A).length - 1) + ' times (want 1)'); process.exit(1); }
  const X = A + ' try { if (TG && TG.lind && FLOAT_RT && DFR.w2) { var sw2 = DFR.w2, sh2 = DFR.h2, spx = new Float32Array(sw2 * sh2 * 4), sd = []; ' +
    'gl.bindFramebuffer(gl.FRAMEBUFFER, TG.lind.f); gl.readPixels(0, 0, sw2, sh2, gl.RGBA, gl.FLOAT, spx); gl.bindFramebuffer(gl.FRAMEBUFFER, null); ' +
    'for (var si = 0; si < sw2 * sh2; si++) sd.push(spx[si * 4]); ' +
    'window.__stillSide = { cam: { pos: CAM.pos.slice(), f: CAM.f.slice(), r: CAM.r.slice(), u: CAM.u.slice(), roll: CAM.roll, pitch: CAM.pitch }, w: sw2, h: sh2, depth: sd }; } } ' +
    'catch (se) { window.__stillSide = { err: String(se) }; }';
  fs.writeFileSync(wf, w.replace(A, X)); console.log('twin --side: the show hands out the camera and the land');
}
// minified into an empty folder then only the world script copied over the twin
const min = path.join(tmp, 'min'); fs.mkdirSync(min);
node([path.join(repo, 'tools', 'minify.mjs'), '--build', ship, min]);
fs.copyFileSync(path.join(min, worlds[0]), path.join(out, worlds[0]));
const a = fs.readFileSync(path.join(build, worlds[0])), b = fs.readFileSync(path.join(out, worlds[0]));
if (a.equals(b)) { console.error('twin: the twin\'s ' + worlds[0] + ' is the build\'s own (the settle edit did not reach it)'); process.exit(1); }
console.log('twin: ' + out + ' (' + worlds[0] + ' ' + a.length + ' -> ' + b.length + ' B)');
