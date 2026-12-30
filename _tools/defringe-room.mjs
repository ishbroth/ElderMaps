// Takes the pink rim left by the magenta background off a repainted room picture: within a few pixels of the outline, any magenta cast is pulled back to the green level.
//   node _tools/defringe-room.mjs <room> <style> [style ...]     (TOP=<y> also cleans everything above that line, for thin things against the background)
import fs from 'node:fs';
import sharp from 'sharp';
const [room, ...styles] = process.argv.slice(2);
const R = 7, TOP = Number(process.env.TOP || 0);
for (const s of styles) {
  const f = `public/house/${s}/${room}.webp`;
  const { data, info } = await sharp(fs.readFileSync(f)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, al = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : data[(y * W + x) * 4 + 3]);
  let n = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    if (!data[i + 3]) continue;
    const cast = Math.min(data[i], data[i + 2]) - data[i + 1];
    if (cast <= 8) continue;
    let near = y < TOP;
    for (let d = 1; !near && d <= R; d++) near = al(x - d, y) < 128 || al(x + d, y) < 128 || al(x, y - d) < 128 || al(x, y + d) < 128;
    if (!near) continue;
    data[i] -= cast; data[i + 2] -= cast; n++;
  }
  fs.writeFileSync(f, await sharp(data, { raw: info }).webp({ quality: 92, alphaQuality: 95 }).toBuffer());
  console.log(s, n);
}
