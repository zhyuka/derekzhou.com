import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const WORD_CAP = 0.1, NAME_CAP = 0.02, FEATURE_W = 0.5, TOP_W = 0.25, GLOW_KEEP = 0.5, DISC_VIEWS = ['laptop-sunset', 'phone-dawn'];
export const lookKey = (deg) => (deg === null ? 'own' : String(deg));
export const viewsFor = (views, deg, tableDeg) => (deg === null && tableDeg !== null ? views.filter((v) => v.feature !== 'galaxy') : views);
export function lookScore(l, best) {
  const g = l.galaxy * Math.min(1, l.galaxyIn / Math.max(best.galaxyIn, 1e-6)), s = l.sun * Math.min(1, l.sunIn / Math.max(best.sunIn, 1e-6));
  return FEATURE_W * (g + s) / 2 - TOP_W * l.topCloud;
}
export const keepsWords = (l) => l.wordCloud <= WORD_CAP && l.nameCloud <= NAME_CAP && l.nameSolid <= NAME_CAP;
export const discShown = (l, view) => !!(l.discs && l.discs[view] && l.discs[view].shown);
export const keepsDiscs = (l, own) => DISC_VIEWS.every((v) => !discShown(own, v) || discShown(l, v)) && !(l.sunIn < GLOW_KEEP * (own.sunIn || 0));

export const glowWaived = (land, own) => !Object.values(land).some((x) => keepsWords(x) && keepsDiscs(x, own));
export const keeps = (l, own, land) => keepsWords(l) && (keepsDiscs(l, own) || glowWaived(land, own));

const TABLE = /(function airHeading0\(\) \{ var T = )\[[^\]]*\]/;
export const KEY_INPUTS = [
  'src/realm-above.js',
  ['src/realm-dunes.js', ['function dAirDir(', 'function dAir(', 'var HELD_H=', 'function dHeld(', 'cloud:function(cl,PF,R)',
    'var DS=', 'var CUT_D=', 'function dSite(', 'var FORM_K=', 'function dGreat(', 'function dDetails(', 'function dDest(', 'var FORM_N=', 'function dForms(', 'function dSmall(', 'cell:function(C,R,K2)']],
  'src/world/120-cloud-bodies.js', 'src/world/210-cloud-volumes-baking.js', 'src/world/212-cloud-drift.js', 'src/world/231-cells-resolve.js',
  'src/world/215-air.js', 'src/world/270-flight.js', 'src/world/320-camera-drawn-between-last-two.js', 'src/world/386-frustum-resize.js',
  'src/world/390-words.js', 'site/index.html', 'site/style.css',
  'src/world/217-destination.js', 'src/world/230-cells-endless-world.js',
  'src/realm-kit.js',
];
function piece(src, head) {
  const i = src.indexOf(head); if (i < 0) throw new Error('worldKey: ' + head + ' not found in the minified file');
  if (head.startsWith('var ')) return src.slice(i, src.indexOf(';', i) + 1);
  let d = 0, j = src.indexOf('{', i), q = null;
  for (; j < src.length; j++) {
    const c = src[j];
    if (q) { if (c === '\\') j++; else if (c === q) q = null; continue; }
    if (c === "'" || c === '"' || c === '`') q = c; else if (c === '{') d++; else if (c === '}' && --d === 0) break;
  }
  return src.slice(i, j + 1);
}
export async function worldKey(root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..')) {
  const h = crypto.createHash('sha256'), { minify } = await import('terser');
  const code = async (src) => (await minify('function _(){' + src + '\n}', { compress: false, mangle: false, format: { comments: false } })).code;
  for (const inp of KEY_INPUTS) {
    const [f, heads] = Array.isArray(inp) ? inp : [inp, null], src = fs.readFileSync(path.join(root, f), 'utf8');
    h.update(f + '\0');
    if (f.endsWith('.html')) h.update(src.replace(/<!--[\s\S]*?-->/g, '').replace(/\s+/g, ' '));
    else if (f.endsWith('.css')) h.update(src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' '));
    else if (heads) { const min = await code(src); for (const hd of heads) h.update(piece(min, hd)); }
    else h.update(await code(src.replace(TABLE, '$1[]')));
  }
  return h.digest('hex').slice(0, 16);
}

export const AIR = 'src/world/215-air.js';
export const tableOf = (src) => { const m = /function airHeading0\(\) \{ var T = (\[[^\]]*\])/.exec(src); if (!m) throw new Error('airHeading0\'s table not found'); return JSON.parse(m[1]); };
export function rule(rec, table, lands = [...Array(16).keys()]) {
  const bad = [];
  if (!(WORD_CAP <= 0.1 && NAME_CAP <= 0.02 && GLOW_KEEP >= 0.5)) bad.push(`the caps moved: words ${WORD_CAP} (want 0.1 at most), the name ${NAME_CAP} (0.02 at most), the glow kept ${GLOW_KEEP} (0.5 at least)`);
  if (table.length !== 16) bad.push(`the table has ${table.length} headings (want one for each of the 16 lands)`);
  for (const k of lands) {
    const land = (rec.lands || {})[k] || {}, h = lookKey(table[k]), l = land[h], own = land.own;
    if (!l) { bad.push(`k${k}: heading ${h} was not measured`); continue; }
    if (!own) { bad.push(`k${k}: the land's own heading was not measured`); continue; }
    if (!(l.wordCloud <= WORD_CAP)) bad.push(`k${k}: heading ${h} puts ${(l.wordCloud * 100).toFixed(1)}% of the words' boxes under cloud (want ${WORD_CAP * 100}% at most)`);
    if (!(l.nameCloud <= NAME_CAP)) bad.push(`k${k}: heading ${h} puts ${(l.nameCloud * 100).toFixed(1)}% of the name's box under cloud (want ${NAME_CAP * 100}% at most)`);
    if (!(l.nameSolid <= NAME_CAP)) bad.push(`k${k}: heading ${h} puts ${(l.nameSolid * 100).toFixed(1)}% of the name's box behind a solid (a floating island, a spire, a rock: want ${NAME_CAP * 100}% at most)`);
    if (!(keepsDiscs(l, own) || glowWaived(land, own))) bad.push(`k${k}: heading ${h} keeps sun light ${l.sunIn} against the own heading's ${own.sunIn} (want ${GLOW_KEEP} of it) or loses its disc`);
  }
  return bad;
}
export const MEASURE_INPUTS = ['tools/visit/looks.mjs', 'tools/visit/look-rule.mjs', '.github/ci/harness.mjs', '.github/ci/serve.mjs', '.github/actions/playwright/action.yml'];
export async function looksKey(root) {
  try {
    const h = crypto.createHash('sha256').update(await worldKey(root) + '\0' + JSON.stringify(tableOf(fs.readFileSync(path.join(root, AIR), 'utf8'))));
    for (const f of MEASURE_INPUTS) h.update('\0' + f + '\0' + fs.readFileSync(path.join(root, f)));
    return h.digest('hex').slice(0, 16);
  } catch (e) { return 'unread-' + crypto.randomUUID(); }
}
