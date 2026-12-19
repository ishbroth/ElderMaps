// Do the corridor (straight) stairwell pictures of each style really show four different angles?  (sd = going down, su = going up; back / front = which short end of the corridor is the open one)
//   node _tools/stair-angle-audit.mjs
// For every pair of pictures of a style: how different they are (mean difference of a small copy of each), and whether one is the mirror of the other.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const H = path.join(path.resolve(import.meta.dirname, '..'), 'public', 'house');
const styles = fs.readdirSync(H).filter((d) => fs.existsSync(path.join(H, d, 'stair-sd-back.webp')));
const small = async (f, flop = false) => { let im = sharp(f).flatten({ background: '#808080' }).resize(64, 52, { fit: 'fill' }); if (flop) im = im.flop(); return (await im.raw().toBuffer()); };
const diff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };
for (const st of styles) {
  const names = ['sd-back', 'sd-front', 'su-back', 'su-front'], pics = {}, flops = {};
  for (const n of names) { const f = path.join(H, st, `stair-${n}.webp`); if (fs.existsSync(f)) { pics[n] = await small(f); flops[n] = await small(f, true); } }
  const notes = [];
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
    const a = names[i], b = names[j]; if (!pics[a] || !pics[b]) continue;
    const d = diff(pics[a], pics[b]), dm = diff(pics[a], flops[b]);
    if (d < 14) notes.push(`${a} ~ ${b} (copies, ${d.toFixed(1)})`); else if (dm < 14) notes.push(`${a} ~ mirror of ${b} (${dm.toFixed(1)})`);
  }
  const missing = names.filter((n) => !pics[n]);
  console.log(st.padEnd(10), missing.length ? 'MISSING ' + missing.join(' ') + '   ' : '', notes.length ? notes.join('; ') : 'four different pictures');
}
