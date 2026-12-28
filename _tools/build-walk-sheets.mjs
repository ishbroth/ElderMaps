// Packs each animated ward's walking loop (_data/walker/walk-loops/<race-sex>/NN.png, one full stride, facing right) into a strip,
// public/wards/<race-sex>-walking.webp, and writes src/lib/walkSheets.ts. The house wards and the Viviograph's street folk both play these.
import fs from 'node:fs';
import sharp from 'sharp';
sharp.cache(false);
const SRC = '_data/walker/walk-loops/', H = 200, PAD = 2;
const out = {};
for (const who of fs.readdirSync(SRC).sort()) {
  const files = fs.readdirSync(SRC + who).filter((f) => f.endsWith('.png')).sort();
  const frames = [];
  for (const f of files) frames.push(await sharp(`${SRC}${who}/${f}`).resize({ height: H }).ensureAlpha().raw().toBuffer({ resolveWithObject: true }));
  const W = frames[0].info.width, mid = W / 2;
  let reach = 0, spread = 0;
  for (const { data } of frames) {
    let lo = W, hi = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (data[(y * W + x) * 4 + 3] > 40) {
      reach = Math.max(reach, Math.abs(x + 0.5 - mid));
      if (y > H * 0.86) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
    }
    spread = Math.max(spread, hi - lo);
  }
  const half = Math.min(Math.floor(mid), Math.ceil(reach) + PAD), w = half * 2;
  const layers = [];
  for (const [i, { data, info }] of frames.entries()) {
    const png = await sharp(data, { raw: info }).extract({ left: Math.round(mid) - half, top: 0, width: w, height: H }).png().toBuffer();
    layers.push({ input: png, left: i * w, top: 0 });
  }
  await sharp({ create: { width: w * frames.length, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(layers).webp({ quality: 86, alphaQuality: 92 }).toFile(`public/wards/${who}-walking.webp`);
  // the ground covered in one whole stride (two steps), in body heights: the widest the feet get, less the length of a foot, twice over
  const cycle = Math.max(0.55, Math.min(1, 2 * (spread / H - 0.14)));
  out[who] = { n: frames.length, w, h: H, cycle: Math.round(cycle * 100) / 100 };
  console.log(who, JSON.stringify(out[who]), 'spread', (spread / H).toFixed(2), Math.round(fs.statSync(`public/wards/${who}-walking.webp`).size / 1024) + ' KB');
}
fs.writeFileSync('src/lib/walkSheets.ts', `// Made by _tools/build-walk-sheets.mjs: do not edit.
// The wards with a real walking animation: a strip of n frames (each w x h, facing right) that is one whole stride; cycle = the ground it covers, in body heights.
export const WALK_SHEETS: Record<string, { n: number; w: number; h: number; cycle: number }> = ${JSON.stringify(out, null, 2)};

const strips = new Map<string, HTMLImageElement>();
/** The walking strip of a people (null if they have none, or until it has loaded). small: the half-size copy, for the Viviograph's streets. */
export function walkStrip(who: string, small = false): HTMLImageElement | null {
  if (!WALK_SHEETS[who]) return null;
  const file = \`\${small ? 'small/' : ''}\${who}-walking.webp\`;
  let im = strips.get(file);
  if (!im) { im = new Image(); im.src = \`\${import.meta.env.BASE_URL}wards/\${file}\`; strips.set(file, im); }
  return im.complete && im.naturalWidth ? im : null;
}
`);
