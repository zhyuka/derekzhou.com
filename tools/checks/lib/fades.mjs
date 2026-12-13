// fades.mjs: RULES.json no-fades, read from the stylesheet (its comments blanked: nocomments.mjs). Nothing in it fades
// or moves, but /work's sweep (2026-12-13, the owner: "a by-letter or whatever fade marquee type look and feel maxed
// out that goes across the copy as you scroll"; then "But this just feels like a fade that's just staying in one place
// lol ?": its front runs through the copy; docs/css.md): no transition anywhere, and an animation only
//   - in the one rule `.paper .rest` (/work's paragraphs after the first, in one <div>: the home page, the 404 and every
//     other rule have none),
//   - inside @media screen and (prefers-reduced-motion: no-preference) and (forced-colors: none) (reduced motion and
//     print: a still page; a forced palette: the prose whole, never dimmed by the sweep's mask),
//   - by longhands only (name, timing function, fill mode, timeline, range): no shorthand, duration, delay or count,
//   - on scroll-driven timelines only, view() or scroll(), one for each name (never the clock's: a fade in time),
//   - of the stylesheet's own @keyframes, which set custom properties of the sweep's (--work-*) and nothing else,
//   - on the letters alone: its background clipped to its letters (background-clip: text), a mask over them
//     (mask-image), or both; no opacity or filter, and under a mask no background that is not clipped to the letters:
//     the paper never changes;
// and every @keyframes is one the sweep runs.
//   node tools/checks/lib/fades.mjs FILE   exit 1, each problem on a line, unless FILE holds no fade but the sweep
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SWEEP = '.paper .rest';   // (the paragraphs after the first, in one <div>: the first is not swept)
const LONGHANDS = new Set(['animation-name', 'animation-timing-function', 'animation-fill-mode', 'animation-timeline',
  'animation-range', 'animation-range-start', 'animation-range-end']);
const ws = (s) => s.replace(/\s+/g, ' ').trim();
const list = (v) => { const out = []; let d = 0, cur = ''; for (const c of v) { if (c === '(') d++; if (c === ')') d--; if (c === ',' && !d) { out.push(cur.trim()); cur = ''; } else cur += c; } out.push(cur.trim()); return out; };

// every declaration with the preludes of the blocks around it, outermost first: [{ prop, value, at: [prelude, ...], line }]
export function declarations(css) {
  const out = [], stack = [];
  let buf = '', paren = 0, line = 1, start = 1;
  const flush = () => {
    const t = buf.trim(); buf = '';
    if (!t || t.startsWith('@')) return;
    const i = t.indexOf(':');
    if (i > 0) out.push({ prop: t.slice(0, i).trim().toLowerCase(), value: ws(t.slice(i + 1)), at: stack.slice(), line: start });
  };
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (c === '\n') line++;
    if (!buf.trim()) start = line;
    if (c === '"' || c === "'") { let j = i + 1; while (j < css.length && css[j] !== c) { if (css[j] === '\\') j++; j++; } buf += css.slice(i, j + 1); i = j; continue; }
    if (c === '(') paren++;
    else if (c === ')') paren = Math.max(0, paren - 1);
    if (!paren && c === '{') { stack.push(ws(buf)); buf = ''; continue; }
    if (!paren && c === ';') { flush(); continue; }
    if (!paren && c === '}') { flush(); stack.pop(); continue; }
    buf += c;
  }
  return out;
}

// every problem, as sentences (none: the stylesheet fades nothing but the sweep)
export function fades(css) {
  const err = [], decls = declarations(css);
  const frames = new Map();   // @keyframes name: its declarations
  for (const d of decls) {
    const k = d.at.find((p) => /^@(-webkit-)?keyframes\s/i.test(p));
    if (k) { const n = k.split(/\s+/)[1]; if (!frames.has(n)) frames.set(n, []); frames.get(n).push(d); }
  }
  for (const d of decls) {
    if (/^transition(-|$)/.test(d.prop)) err.push(`line ${d.line}: a transition (${d.prop}); nothing on the site fades in time`);
  }
  const rules = new Map();    // the rules that animate: their declarations, by their place
  for (const d of decls) {
    if (!/^animation(-|$)/.test(d.prop) || d.at.some((p) => /^@(-webkit-)?keyframes\s/i.test(p))) continue;
    const sel = d.at[d.at.length - 1] || '', media = d.at.filter((p) => /^@media\b/i.test(p));
    if (sel !== SWEEP) { err.push(`line ${d.line}: ${d.prop} in "${sel}": only /work's prose (${SWEEP}) has a sweep`); continue; }
    if (!media.some((m) => /\bscreen\b/.test(m) && /\(\s*prefers-reduced-motion\s*:\s*no-preference\s*\)/.test(m) && /\(\s*forced-colors\s*:\s*none\s*\)/.test(m)))
      err.push(`line ${d.line}: ${d.prop} outside @media screen and (prefers-reduced-motion: no-preference) and (forced-colors: none): reduced motion and print are still, a forced palette whole`);
    if (!LONGHANDS.has(d.prop)) err.push(`line ${d.line}: ${d.prop}: the sweep sets only ${[...LONGHANDS].join(', ')} (no shorthand, duration, delay or count: it runs on the scroll, never the clock)`);
    const key = d.at.join(' | ');
    if (!rules.has(key)) rules.set(key, { line: d.line, decls: decls.filter((e) => e.at.join(' | ') === key) });
  }
  const used = new Set();
  for (const { line, decls: ds } of rules.values()) {
    const get = (p) => ds.filter((e) => e.prop === p).map((e) => e.value).pop();
    const names = list(get('animation-name') || ''), timelines = list(get('animation-timeline') || '');
    names.forEach((n) => used.add(n));
    if (!get('animation-name')) err.push(`line ${line}: the sweep names no animation`);
    if (timelines.length !== names.length || !timelines.every((t) => /^(view|scroll)\(.*\)$/.test(t)))
      err.push(`line ${line}: animation-timeline "${get('animation-timeline') || ''}": one view() or scroll() timeline for each of ${names.length} name(s) (no clock: a fade in time)`);
    for (const n of names) if (!frames.has(n)) err.push(`line ${line}: animation-name ${n}: no such @keyframes in the stylesheet`);
    const clip = ds.some((e) => /^(-webkit-)?background-clip$/.test(e.prop) && e.value === 'text'), mask = ds.some((e) => /^(-webkit-)?mask-image$/.test(e.prop));
    if (!clip && !mask)
      err.push(`line ${line}: the sweep moves neither a mask over its letters (mask-image) nor a background clipped to them (background-clip: text): the paper never changes`);
    for (const e of ds) {
      if (/^(opacity|filter|backdrop-filter)$/.test(e.prop)) err.push(`line ${e.line}: the sweep sets ${e.prop}: only its letters change, by its mask or its clip`);
      if (mask && !clip && /^background(-image|-color)?$/.test(e.prop)) err.push(`line ${e.line}: the sweep's rule has a background (${e.prop}) under its mask: the mask would dim it, and the paper never changes`);
    }
  }
  for (const [n, ds] of frames) {
    if (!used.has(n)) err.push(`@keyframes ${n}: no sweep runs it (an animation is the sweep's or none)`);
    for (const d of ds) if (!/^--work-[a-z-]+$/.test(d.prop)) err.push(`line ${d.line}: @keyframes ${n} sets ${d.prop}: the sweep's keyframes move its own --work-* properties, nothing else`);
  }
  return err;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file = process.argv[2];
  const err = fades(fs.readFileSync(file, 'utf8'));
  for (const e of err) console.log(`::error::${path.basename(file)} ${e}`);
  if (err.length) process.exit(1);
  console.log(`${path.basename(file)}: no transition, and no animation but /work's sweep (${SWEEP}, scroll-driven, motion allowed, on screen, colours not forced)`);
}
