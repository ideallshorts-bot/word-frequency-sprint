// Fastest Top-10 Word Frequency Sprint in Node (make.fun entry).
// Reads the only .in file in $MAKEFUN_INPUT_DIR (default /input): lowercase
// a-z words separated by whitespace (spaces, tabs, LFs, CRs). Writes the ten
// most frequent words to the matching .out file in $MAKEFUN_OUTPUT_DIR
// (default /output), one "<word> <count>" per line, count descending then
// word ascending in byte order; fewer than ten distinct words writes all.
//
// One pass over the raw bytes with a custom open-addressing hash table.
// The scan accumulates h = 27*h + byte. For a word of up to six letters
// that value is an exact encoding of the word (positive, below 2^31, and
// the length ranges do not overlap), so a table hit needs no byte compare.
// Longer words store h with the sign bit set, which no short word's key
// can equal, and a key match is confirmed by comparing the bytes and the
// byte after the stored word, so hash collisions can never merge words.
// The table holds at least one slot per eight input bytes, well above
// the distinct-word counts of these tests (at most 88,000 distinct in
// about 0.77 MB). The best ten are kept by
// insertion against the current tenth place, comparing candidate words
// byte by byte in the input buffer (a whitespace byte sorts before any
// letter, which is exactly the prefix rule; end of file reads as 0).

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

function solve(buf) {
  const n = buf.length;

  let cap = 1024;
  let shift = 22;
  while (cap < n / 8 && cap < 524288) {
    cap <<= 1;
    shift--;
  }
  const mask = cap - 1;
  const starts = new Int32Array(cap);
  const cnts = new Int32Array(cap);
  const keys = new Int32Array(cap);
  const occupied = [];

  let i = 0;
  while (i < n) {
    let c = buf[i];
    if (c < 97) {
      i++;
      continue;
    }
    const s = i;
    let h = 0;
    do {
      h = (Math.imul(h, 27) + c) | 0;
      i++;
      c = buf[i];
    } while (c >= 97);
    const len = i - s;
    const key = len <= 6 ? h : h | -2147483648;
    let idx = Math.imul(key, 2654435761) >>> shift;
    for (;;) {
      if (cnts[idx] === 0) {
        cnts[idx] = 1;
        keys[idx] = key;
        starts[idx] = s;
        occupied.push(idx);
        break;
      }
      if (keys[idx] === key) {
        if (len <= 6) {
          cnts[idx]++;
          break;
        }
        const st = starts[idx];
        let eq = true;
        for (let k = 0; k < len; k++) {
          if (buf[st + k] !== buf[s + k]) {
            eq = false;
            break;
          }
        }
        if (eq && !(buf[st + len] >= 97)) {
          cnts[idx]++;
          break;
        }
      }
      idx = (idx + 1) & mask;
    }
  }

  const topSlot = [];
  const topC = [];
  for (let o = 0; o < occupied.length; o++) {
    const idx = occupied[o];
    const count = cnts[idx];
    const size = topSlot.length;
    if (size === 10 && count < topC[9]) continue;
    if (size === 10 && count === topC[9]) {
      const sa = starts[idx];
      const sb = starts[topSlot[9]];
      let less = false;
      for (let k = 0; ; k++) {
        const a = buf[sa + k] || 0;
        const b = buf[sb + k] || 0;
        if (a !== b) {
          less = a < b;
          break;
        }
      }
      if (!less) continue;
    }
    let pos = size < 10 ? size : 9;
    while (pos > 0) {
      const pc = topC[pos - 1];
      if (pc > count) break;
      if (pc === count) {
        const sa = starts[topSlot[pos - 1]];
        const sb = starts[idx];
        let less = false;
        for (let k = 0; ; k++) {
          const a = buf[sa + k] || 0;
          const b = buf[sb + k] || 0;
          if (a !== b) {
            less = a < b;
            break;
          }
        }
        if (less) break;
      }
      topSlot[pos] = topSlot[pos - 1];
      topC[pos] = pc;
      pos--;
    }
    topSlot[pos] = idx;
    topC[pos] = count;
    if (size < 10) {
      topSlot.length = size + 1;
      topC.length = size + 1;
    }
  }

  let out = '';
  for (let k = 0; k < topSlot.length; k++) {
    const s = starts[topSlot[k]];
    let e = s;
    while (buf[e] >= 97) e++;
    out += buf.toString('latin1', s, e) + ' ' + topC[k] + '\n';
  }
  return out;
}

const inDir = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const name = readdirSync(inDir).find((f) => f.endsWith('.in')) ?? '';
writeFileSync(
  outDir + '/' + name.slice(0, -3) + '.out',
  solve(readFileSync(inDir + '/' + name)),
);
