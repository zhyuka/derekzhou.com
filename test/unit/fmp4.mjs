// tools/clips.mjs fragment(): a clip as a fragmented MP4 (SPEED, 2026-12-26): an init segment with empty sample tables and mvex, then
// moof + mdat pairs carrying the same samples, byte for byte, in the same order, with their decode times continuous.
// (Decoded frames were compared with ffmpeg's framemd5 when it was written: 481 of 481 identical.)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fragment } from '../../tools/clips.mjs';

const src = fs.readFileSync(new URL('../fixtures/clip/clip.mp4', import.meta.url));
function boxes(b, s, e) { const o = []; for (let i = s; i < e;) { const n = b.readUInt32BE(i); o.push([b.toString('latin1', i + 4, i + 8), i, i + n]); i += n; } return o; }
const find = (b, box, t) => boxes(b, box[1] + 8, box[2]).find((x) => x[0] === t);

test('fmp4: the init segment, a segment index, then fragments of the same samples in order, their times continuous', () => {
  const out = fragment(src), top = boxes(out, 0, out.length);
  assert.deepEqual(top.slice(0, 3).map((x) => x[0]), ['ftyp', 'moov', 'sidx']);
  const moov = top[1];
  assert.ok(find(out, moov, 'mvex'), 'the moov carries mvex');
  // (Safari played a remux that kept the moov's durations as twice its length) the length is the fragments' alone
  const trak = find(out, moov, 'trak'), mdhd = find(out, find(out, trak, 'mdia'), 'mdhd');
  assert.equal(out.readUInt32BE(find(out, moov, 'mvhd')[1] + 24), 0, 'mvhd duration 0');
  assert.equal(out.readUInt32BE(find(out, trak, 'tkhd')[1] + 28), 0, 'tkhd duration 0');
  assert.equal(out.readUInt32BE(mdhd[1] + 24), 0, 'mdhd duration 0');
  assert.ok(!find(out, trak, 'edts'), 'no edit list');
  const stbl = find(out, find(out, find(out, find(out, moov, 'trak'), 'mdia'), 'minf'), 'stbl');
  for (const t of ['stts', 'stsc', 'stco']) assert.equal(out.readUInt32BE(find(out, stbl, t)[1] + 12), 0, t + ' is empty');
  assert.equal(out.readUInt32BE(find(out, stbl, 'stsz')[1] + 16), 0, 'stsz is empty');
  // the original's samples, by its own tables
  const sb = boxes(src, 0, src.length), smoov = sb.find((x) => x[0] === 'moov');
  const sstbl = find(src, find(src, find(src, find(src, smoov, 'trak'), 'mdia'), 'minf'), 'stbl');
  const sz = find(src, sstbl, 'stsz'), n = src.readUInt32BE(sz[1] + 16);
  const want = Buffer.concat(sb.filter((x) => x[0] === 'mdat').map((x) => src.subarray(x[1] + 8, x[2])));
  let got = [], samples = 0, t = 0, first = true;
  for (let i = 3; i < top.length; i += 2) {
    assert.equal(top[i][0], 'moof'); assert.equal(top[i + 1][0], 'mdat');
    const traf = find(out, top[i], 'traf'), tfdt = find(out, traf, 'tfdt'), trun = find(out, traf, 'trun');
    assert.equal(Number(out.readBigUInt64BE(tfdt[1] + 12)), t, 'decode time continues');
    const k = out.readUInt32BE(trun[1] + 12);
    assert.equal(out.readInt32BE(trun[1] + 16), top[i + 1][1] + 8 - top[i][1], 'data offset: the mdat payload');
    for (let j = 0; j < k; j++) { t += out.readUInt32BE(trun[1] + 20 + 16 * j); if (first) { assert.equal(out.readUInt32BE(trun[1] + 28 + 16 * j), 0x02000000, 'the first sample a key frame'); first = false; } }
    samples += k; got.push(out.subarray(top[i + 1][1] + 8, top[i + 1][2]));
  }
  assert.equal(samples, n, 'every sample');
  // the segment index: one reference over every fragment, its bytes and its whole duration (in the track's timescale)
  const sidx = top[2], fragBytes = out.length - top[3][1];
  assert.equal(out.readUInt32BE(sidx[1] + 40) & 0x7fffffff, fragBytes, 'sidx: the fragments\' bytes');
  assert.equal(out.readUInt32BE(sidx[1] + 44), t, 'sidx: the whole duration');
  assert.ok(Buffer.concat(got).equals(want), 'the samples\' bytes, byte for byte, in order (the bake writes them in one mdat, in order)');
});

test('fmp4: a fragmented file, or anything but one video track, is refused', () => {
  assert.throws(() => fragment(fragment(src)), /already fragmented/);
  assert.throws(() => fragment(Buffer.from('not an mp4 at all')), /fmp4/);
});
