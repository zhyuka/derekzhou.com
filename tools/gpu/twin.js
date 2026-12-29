'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const SIDE = process.argv.includes('--side');
const [repo, build, out] = process.argv.slice(2).filter((a) => a !== '--side').map((p) => p && path.resolve(p));
if (!repo || !build || !out) { console.error('usage: twin.js REPO BUILD OUT'); process.exit(2); }
if (fs.existsSync(out)) { console.error('twin: ' + out + ' exists (give a new folder)'); process.exit(2); }
const tmp = fs.mkdtempSync(path.join(process.env.RUNNER_TEMP || os.tmpdir(), 'twin-')), ship = path.join(tmp, 'ship');
let made = false;
process.on('exit', () => { fs.rmSync(tmp, { recursive: true, force: true }); if (!made) fs.rmSync(out, { recursive: true, force: true }); });
fs.cpSync(build, out, { recursive: true });
const node = (args) => execFileSync(process.execPath, args, { cwd: repo, stdio: ['ignore', 'pipe', 'inherit'] }).toString();
node([path.join(repo, 'tools', 'parts.mjs'), 'assemble', '--ship', path.join(repo, 'src'), ship]);
const worlds = fs.readdirSync(ship).filter((f) => /^world(\.v\d+)?\.js$/.test(f));
if (worlds.length !== 1) { console.error('twin: want one world script in the shipped build, found ' + worlds.join(', ')); process.exit(1); }
console.log(node([path.join(__dirname, 'settle.js'), path.join(ship, worlds[0])]).trim());
if (SIDE) {
  const wf = path.join(ship, worlds[0]), w = fs.readFileSync(wf, 'utf8'), A = 'SHOWNT = SIM.t;';
  if (w.split(A).length !== 2) { console.error('twin --side: the show\'s anchor found ' + (w.split(A).length - 1) + ' times (want 1)'); process.exit(1); }
  const X = A + ' try { if (TG && TG.lind && FLOAT_RT && DFR.w2) { var sw2 = DFR.w2, sh2 = DFR.h2, spx = new Float32Array(sw2 * sh2 * 4), sd = []; ' +
    'gl.bindFramebuffer(gl.FRAMEBUFFER, TG.lind.f); gl.readPixels(0, 0, sw2, sh2, gl.RGBA, gl.FLOAT, spx); gl.bindFramebuffer(gl.FRAMEBUFFER, null); ' +
    'for (var si = 0; si < sw2 * sh2; si++) sd.push(spx[si * 4]); ' +
    'var sA = function (a) { return a && a.length !== undefined ? Array.prototype.slice.call(a) : a; }, sV = SIM.V, sL = sV && (sV.L || sV.light), sU = {}, sT = { 5126: \'f1\', 35664: \'f2\', 35665: \'f3\', 35666: \'f4\', 5124: \'i1\', 35667: \'i2\', 35668: \'i3\', 35669: \'i4\', 35670: \'i1\', 35671: \'i2\', 35672: \'i3\', 35673: \'i4\', 5125: \'u1\', 36294: \'u2\', 36295: \'u3\', 36296: \'u4\', 35674: \'m2\', 35675: \'m3\', 35676: \'m4\' }; ' +
    'var sSk = /^u(Out|Gr|Lift|Gain|Sc|Cl|Land|Bl|Gl|Mode|InkF)$/; ' +
    'var sUF = function () { var cp = gl.getParameter(gl.CURRENT_PROGRAM); BIRDPL.forEach(function (P) { if (P.name !== \'birds:paper\' || !P.p || !P.ok || P.st !== 3 || !SIM.V) return; gl.useProgram(P.p); setFrameUniforms(P, SIM.V); var o = {}, nz = false, nu = gl.getProgramParameter(P.p, gl.ACTIVE_UNIFORMS); for (var ui = 0; ui < nu; ui++) { var a = gl.getActiveUniform(P.p, ui), c = sT[a.type]; if (!c || sSk.test(a.name)) continue; ' +
    'var base = a.name.replace(/\\[0\\]$/, \'\'); for (var ei = 0; ei < a.size; ei++) { var nm = a.size > 1 ? base + \'[\' + ei + \']\' : a.name, v = gl.getUniform(P.p, gl.getUniformLocation(P.p, nm)); ' +
    'o[nm] = [c].concat(typeof v === \'number\' || typeof v === \'boolean\' ? [+v] : Array.prototype.map.call(v, Number)); if (o[nm].some(function (x, xi) { return xi && x; })) nz = true; } } if (nz) sU[P.name] = o; }); gl.useProgram(cp); return sU; }; ' +
    'window.__stillSide = { cam: { pos: CAM.pos.slice(), f: CAM.f.slice(), r: CAM.r.slice(), u: CAM.u.slice(), roll: CAM.roll, pitch: CAM.pitch }, w: sw2, h: sh2, depth: sd, ' +
    'sky: SKYI.k >= 0.5 && SKYI.next ? SKYI.next : (SKYI.sky || \'\'), light: sL ? { sunDir: sA(sL.sunDir), sunVis: sL.sunVis === undefined ? 1 : sL.sunVis, sunC: sA(sL.sunC), ambU: sA(sL.ambU), ambD: sA(sL.ambD), clLit: sA(sL.clLit), fog: sA(sL.fog) || null, skyFlat: (sA(sL.skyFlat || (sL.sky && sL.sky[0])) || []).slice(0, 3) } : null, ' +
    'grade: LASTE ? { exposure: LASTE.exposure, sat: LASTE.sat, lift: sA(LASTE.lift), gain: sA(LASTE.gain) } : null, uniF: sUF }; } } ' +
    'catch (se) { window.__stillSide = { err: String(se) }; }';
  fs.writeFileSync(wf, w.replace(A, X)); console.log('twin --side: the show hands out the camera and the land');
}
const min = path.join(tmp, 'min'); fs.mkdirSync(min);
node([path.join(repo, 'tools', 'minify.mjs'), '--build', ship, min]);
fs.copyFileSync(path.join(min, worlds[0]), path.join(out, worlds[0]));
const a = fs.readFileSync(path.join(build, worlds[0])), b = fs.readFileSync(path.join(out, worlds[0]));
if (a.equals(b)) { console.error('twin: the twin\'s ' + worlds[0] + ' is the build\'s own (the settle edit did not reach it)'); process.exit(1); }
made = true;
console.log('twin: ' + out + ' (' + worlds[0] + ' ' + a.length + ' -> ' + b.length + ' B)');
