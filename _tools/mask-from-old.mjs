// Takes the sea (the transparent part) of an already trimmed picture and lays it on a new picture of another, overlapping area:
//   node _tools/mask-from-old.mjs <old trimmed.png> <oldS> <oldW> <oldN> <oldE> <oldZoom> <new picture.png> <newS> <newW> <newN> <newE> <out.png>
import sharp from 'sharp';
const [oldF, oS, oW, oN, oE, oZ, newF, nS, nW, nN, nE, out] = process.argv.slice(2);
const wxy = (lat, lng, Z) => { const W = 256 * 2 ** Z, s = Math.sin((lat * Math.PI) / 180); return [((lng + 180) / 360) * W, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * W]; };
const z = Number(oZ), [ox0, oy0] = wxy(Number(oN), Number(oW), z), [nx0, ny0] = wxy(Number(nN), Number(nW), z), [nx1, ny1] = wxy(Number(nS), Number(nE), z);
const left = Math.round(nx0 - ox0), top = Math.round(ny0 - oy0), w = Math.round(nx1 - nx0), h = Math.round(ny1 - ny0);
const meta = await sharp(oldF).metadata();
if (left < 0 || top < 0 || left + w > meta.width || top + h > meta.height) { console.log('the new area is not inside the old picture', { left, top, w, h, ow: meta.width, oh: meta.height }); process.exit(1); }
const alpha = await sharp(oldF).extract({ left, top, width: w, height: h }).ensureAlpha().extractChannel(3).toBuffer();
const nm = await sharp(newF).metadata();
const mask = await sharp(alpha, { raw: undefined }).resize(nm.width, nm.height, { fit: 'fill' }).raw().toBuffer().catch(async () => sharp(await sharp(oldF).extract({ left, top, width: w, height: h }).ensureAlpha().extractChannel(3).png().toBuffer()).resize(nm.width, nm.height, { fit: 'fill' }).raw().toBuffer());
const { data, info } = await sharp(newF).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
let sea = 0; for (let i = 0; i < info.width * info.height; i++) { data[i * 4 + 3] = Math.min(data[i * 4 + 3], mask[i]); if (mask[i] < 128) sea++; }
await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toFile(out);
console.log('sea share', (sea / (info.width * info.height)).toFixed(2), 'wrote', out);
