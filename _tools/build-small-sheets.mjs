// Half-size copies of the walking and doing-something strips, for the Viviograph's streets (public/wards/small/). People there are never drawn
// taller than about 76 pixels, so the 200-pixel strips the house uses only fill a phone's memory. Run after build-walk-sheets or build-action-sheets:
//   node _tools/build-small-sheets.mjs
// Each frame is resized on its own to exactly half (rounded), so frame n still starts at n x width.
import fs from 'node:fs';
import sharp from 'sharp';
sharp.cache(false);
// (the tables are plain JSON inside the generated files)
const read = (file, name) => JSON.parse(fs.readFileSync(file, 'utf8').match(new RegExp(name + '[^=]*= (\\{[\\s\\S]*?\\});\\r?\\n'))[1]);
const walk = read('src/lib/walkSheets.ts', 'WALK_SHEETS'), acts = read('src/lib/actSheets.ts', 'ACT_SHEETS');
const jobs = [...Object.entries(walk).map(([who, s]) => [`${who}-walking.webp`, s]), ...Object.entries(acts).flatMap(([who, a]) => Object.entries(a).map(([act, s]) => [`${who}-act-${act}.webp`, s]))];
fs.mkdirSync('public/wards/small', { recursive: true });
for (const [file, s] of jobs) {
  const w = Math.round(s.w / 2), h = Math.round(s.h / 2), layers = [];
  for (let i = 0; i < s.n; i++) layers.push({ input: await sharp(`public/wards/${file}`).extract({ left: i * s.w, top: 0, width: s.w, height: s.h }).resize(w, h, { fit: 'fill' }).png().toBuffer(), left: i * w, top: 0 });
  await sharp({ create: { width: w * s.n, height: h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(layers).webp({ quality: 90, alphaQuality: 95 }).toFile(`public/wards/small/${file}`);
}
console.log(jobs.length, 'half-size strips written to public/wards/small');
