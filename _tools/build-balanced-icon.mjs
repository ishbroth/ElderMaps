// The Balanced Force picture in the forge: two mace arms above, a fire hand and a frost hand below. Made from the fight's own arm art; nothing is painted.
import sharp from 'sharp';
const W = 'public/combat/weapons/', clear = { r: 0, g: 0, b: 0, alpha: 0 };
const fit = (b, s) => sharp(b).resize(s, s, { fit: 'contain', background: clear }).png().toBuffer();
// the frost hand is the fire hand with its flame (the bright, warm, strong colour) turned to ice
const { data, info } = await sharp(W + 'firehand.webp').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const ice = Buffer.from(data);
for (let i = 0; i < ice.length; i += 4) {
  const r = ice[i], g = ice[i + 1], b = ice[i + 2];
  if (r < 140 || r - b < 70) continue;
  ice[i] = Math.round(b * 0.8 + g * 0.2); ice[i + 1] = Math.min(255, Math.round(g * 0.5 + r * 0.5)); ice[i + 2] = r;
}
const frost = await sharp(ice, { raw: info }).png().toBuffer();
const mace = await sharp(W + 'night1h.webp').trim().png().toBuffer(), fire = await sharp(W + 'firehand.webp').png().toBuffer();
const flip = (b) => sharp(b).flop().png().toBuffer();
await sharp({ create: { width: 600, height: 520, channels: 4, background: clear } }).composite([
  { input: await fit(await flip(mace), 300), left: 0, top: 0 }, { input: await fit(mace, 300), left: 300, top: 0 },
  { input: await fit(fire, 230), left: 55, top: 290 }, { input: await fit(await flip(frost), 230), left: 315, top: 290 },
]).webp({ quality: 90 }).toFile(W + 'balanced.webp');
