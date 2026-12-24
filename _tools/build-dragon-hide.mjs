// Turns the painted hide pictures (_data/hide/<name>.png, from _tools/gen-dragon-hide.mjs) into the maps the dragon's shader wears, public/combat/dragon3d/hide-<name>.webp:
// grey only (light and dark = the height of the hide), the lighting evened out, and made to repeat without a seam (cut at the repeat of the rows, then eased across the join).
import sharp from 'sharp';
sharp.cache(false);
const N = 1024, BAND = 90;
/** Cuts one direction (rows) at the length that repeats best, and eases the join. */
function loop(d, w, h) {
  let best = { e: 1e18, P: h - BAND };
  for (let P = Math.round(h * 0.7); P <= h - BAND; P++) { let e = 0; for (let y = 0; y < BAND; y += 3) for (let x = 0; x < w; x += 3) { const v = d[y * w + x] - d[(y + P) * w + x]; e += v * v; } if (e < best.e) best = { e, P }; }
  const P = best.P, out = new Float32Array(w * P);
  for (let y = 0; y < P; y++) for (let x = 0; x < w; x++) { const t = y < BAND ? y / BAND : 1, k = t * t * (3 - 2 * t); out[y * w + x] = y < BAND ? d[y * w + x] * k + d[(y + P) * w + x] * (1 - k) : d[y * w + x]; }
  return { d: out, h: P };
}
const turn = (d, w, h) => { const o = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) o[x * h + y] = d[y * w + x]; return o; };
for (const name of ['back', 'flank', 'face', 'belly', 'web']) {
  const grey = await sharp(`_data/hide/${name}.png`).resize(N, N).greyscale().raw().toBuffer();
  const low = await sharp(`_data/hide/${name}.png`).resize(N, N).greyscale().blur(48).raw().toBuffer();
  let d = new Float32Array(N * N), sq = 0; for (let i = 0; i < d.length; i++) { d[i] = grey[i] - low[i]; sq += d[i] * d[i]; }
  const sd = Math.sqrt(sq / d.length) || 1; for (let i = 0; i < d.length; i++) d[i] = Math.max(0, Math.min(255, 128 + (d[i] / sd) * 52));
  const a = loop(d, N, N), b = loop(turn(a.d, N, a.h), a.h, N), W = b.h, H = a.h, back = turn(b.d, H, W);
  const png = await sharp(Buffer.from(Uint8Array.from(back)), { raw: { width: W, height: H, channels: 1 } }).resize(N, N, { fit: 'fill' }).png().toBuffer();
  await sharp(png).webp({ quality: 88 }).toFile(`public/combat/dragon3d/hide-${name}.webp`);
  await sharp({ create: { width: N, height: N, channels: 3, background: '#000' } }).composite([{ input: png }]).png().toBuffer().then(async (one) => sharp({ create: { width: N * 2, height: N * 2, channels: 3, background: '#000' } }).composite([0, 1, 2, 3].map((i) => ({ input: one, left: (i % 2) * N, top: (i >> 1) * N }))).png().toBuffer()).then((t) => sharp(t).resize(800, 800).png().toFile(`_data/hide/tiled-${name}.png`));
  console.log(name, 'cut to', W, 'x', H);
}
// the mouth's maps keep their colour, only made smaller (they are seen small and never repeat enough to show a seam)
for (const name of ['flesh', 'tongue', 'tooth']) { await sharp(`_data/hide/${name}.png`).resize(512, 512).modulate({ saturation: name === "tooth" ? 0.4 : 0.5, brightness: name === "tooth" ? 1 : 0.85 }).linear(1.15, -12).webp({ quality: 86 }).toFile(`public/combat/dragon3d/mouth-${name}.webp`); console.log('mouth', name); }
