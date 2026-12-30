// A BUILDING THE SHORELINE SLICED IS PUT BACK WHOLE. The sea is cut out of a finished painting along the true coast (atlas-shore.mjs), which only makes those pixels see-through: a tower painted
// across the line loses its water side. A small model says where the buildings and towers are that stand at the water; inside each box, what was cut and is NOT water and hangs on to the kept
// part is made solid again. Thin wave crests and foam are left out.   node _tools/keep-towers.mjs <cut painting.png> [out.png]      (without out, the picture is changed in place)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const [src, outArg] = process.argv.slice(2), out = outArg ?? src;
const key = process.env.GEMINI_API_KEY ?? fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').match(/^GEMINI_API_KEY\s*=\s*"?([^"\r\n]+)/m)[1].trim();
const { data: pic, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;
let cutAll = 0; for (let i = 0; i < W * H; i++) if (pic[i * 4 + 3] < 128) cutAll++;
if (cutAll < W * H * 0.002) { console.log('TOWERS no water cut'); process.exit(0); }
// the painting as it was before the cut (the colours are still under the see-through part)
const whole = Buffer.from(pic); for (let i = 0; i < W * H; i++) whole[i * 4 + 3] = 255;
const view = await sharp(whole, { raw: { width: W, height: H, channels: 4 } }).resize(2048, 2048, { fit: 'inside' }).jpeg({ quality: 85 }).toBuffer();
const ask = 'This is an aerial painting of a town beside water. List every building, tower or other large structure that stands at the water\'s edge or reaches out over the water (not flat piers, docks, boats, or ground). Box each WHOLE structure from its foot to its very top. Answer as JSON only: [{"box":[ymin,xmin,ymax,xmax]}] in 0-1000 coordinates. [] if there is none.';
let boxes = null;
for (let t = 0; t < 4 && !boxes; t++) {
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${key}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ inlineData: { mimeType: 'image/jpeg', data: view.toString('base64') } }, { text: ask }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0 } }) });
    if (r.ok) boxes = JSON.parse((await r.json()).candidates[0].content.parts.map((p) => p.text ?? '').join('')).map((b) => b.box).filter((b) => b?.length === 4);
  } catch { /* asked again */ }
  if (!boxes) await new Promise((s) => setTimeout(s, 4000 * (t + 1)));
}
if (!boxes) { console.log('TOWERS not looked at: the model did not answer'); process.exit(0); }
const water = (i) => { const o = i * 4; return pic[o + 2] - pic[o] > 18 && pic[o + 2] >= pic[o + 1] * 0.8; };
const R = Math.max(2, Math.round(W / 700));
let put = 0, mended = 0;
for (const [y0, x0, y1, x1] of boxes) {
  const l = Math.max(0, Math.floor((x0 / 1000) * W) - 4), t = Math.max(0, Math.floor((y0 / 1000) * H) - 4), r = Math.min(W, Math.ceil((x1 / 1000) * W) + 4), b = Math.min(H, Math.ceil((y1 / 1000) * H) + 4), w = r - l, h = b - t;
  if (w < 8 || h < 8 || w * h > W * H * 0.08) continue;
  let cut = 0; const solid = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (t + y) * W + l + x; if (pic[i * 4 + 3] < 128) { cut++; if (!water(i)) solid[y * w + x] = 1; } }
  if (cut < w * h * 0.02 || cut > w * h * 0.8) continue;   // (not crossed by the shore, or nearly all in the sea)
  // thin things (crests, foam, ripples) go: shrunk by R and grown back
  const morph = (m, want) => { const o = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let hit = false; for (let dy = -R; dy <= R && !hit; dy++) for (let dx = -R; dx <= R; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h && m[Y * w + X] === want) { hit = true; break; } } o[y * w + x] = hit ? want : 1 - want; } return o; };
  const thick = morph(morph(solid, 0), 1);
  // only what hangs on to the part the shore left standing
  const seen = new Uint8Array(w * h), stack = [];
  const kept = (x, y) => x >= 0 && y >= 0 && x < w && y < h && pic[((t + y) * W + l + x) * 4 + 3] >= 128;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (thick[y * w + x] && [[R + 3, 0], [-R - 3, 0], [0, R + 3], [0, -R - 3]].some(([dx, dy]) => kept(x + dx, y + dy))) { seen[y * w + x] = 1; stack.push(y * w + x); }
  while (stack.length) { const k = stack.pop(), x = k % w, y = (k - x) / w; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h || seen[Y * w + X] || !solid[Y * w + X]) continue; if (!thick[Y * w + X]) continue; seen[Y * w + X] = 1; stack.push(Y * w + X); } }
  // holes inside it (slate and glass read as water) are filled: all that cannot be reached from the box's edge without crossing the building
  const open = new Uint8Array(w * h), q = [];
  const free = (k) => !seen[k] && pic[((t + ((k / w) | 0)) * W + l + (k % w)) * 4 + 3] < 128;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if ((x === 0 || y === 0 || x === w - 1 || y === h - 1) && free(y * w + x)) { open[y * w + x] = 1; q.push(y * w + x); }
  while (q.length) { const k = q.pop(), x = k % w, y = (k - x) / w; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy, j = Y * w + X; if (X < 0 || Y < 0 || X >= w || Y >= h || open[j] || !free(j)) continue; open[j] = 1; q.push(j); } }
  let n = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = y * w + x, i = (t + y) * W + l + x; if (pic[i * 4 + 3] < 250 && (seen[k] || (!open[k] && free(k)))) { pic[i * 4 + 3] = 255; n++; } }
  if (n > 40) mended++; put += n;
}
if (put || outArg) await sharp(pic, { raw: { width: W, height: H, channels: 4 } }).png().toFile(out);
console.log(`TOWERS ${boxes.length} at the water, ${mended} made whole, ${put} pixels put back`);
