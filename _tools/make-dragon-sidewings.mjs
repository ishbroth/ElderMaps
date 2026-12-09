// Cuts the side-on dragon (the raised-wing picture of the painted wingbeat, public/combat/enemies/dragonf-0.webp) into three layers of the same size so the wings can be turned on their shoulders in code:
// body (the wing places filled with body colour behind the shoulders), near wing, far wing -> dragonrig-0/1/2.webp, and adds the set "dragonrig" to public/combat/manifest.json.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const src = path.join(ROOT, 'public', 'combat', 'enemies', 'dragonf-0.webp');
const { width: W, height: H } = await sharp(src).metadata();
const NEAR = [[300, 395], [318, 340], [335, 260], [335, 150], [360, 110], [400, 60], [440, 10], [500, 0], [580, 0], [640, 70], [585, 190], [520, 205], [495, 235], [498, 300], [450, 320], [420, 340], [400, 365], [380, 400]];
const FAR = [[215, 380], [205, 300], [200, 200], [178, 160], [230, 100], [290, 15], [330, 0], [360, 70], [330, 120], [335, 200], [300, 240], [300, 300], [270, 350], [250, 385]];
const TORSO = [[238, 392], [300, 380], [380, 392], [430, 410], [410, 440], [300, 450], [238, 425]];
const poly = (pts, fill, grow = 0) => `<polygon points="${pts.map((p) => p.join(',')).join(' ')}" fill="${fill}"${grow ? ` stroke="${fill}" stroke-width="${grow * 2}" stroke-linejoin="round"` : ''}/>`;
const svg = (inner) => Buffer.from(`<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`);
const mask = (inner) => sharp(svg(`<rect width="100%" height="100%" fill="black"/>${inner}`)).png().toBuffer();
const orig = await sharp(src).ensureAlpha().png().toBuffer();
/** A black and white picture as an alpha mask (white = kept). */
const alphaOf = async (maskPng) => { const g = await sharp(maskPng).greyscale().raw().toBuffer(); const rgba = Buffer.alloc(W * H * 4, 255); for (let i = 0; i < W * H; i++) rgba[i * 4 + 3] = g[i]; return sharp(rgba, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer(); };
const cut = async (inner) => sharp(orig).composite([{ input: await alphaOf(await mask(inner)), blend: 'dest-in' }]).png().toBuffer();
// near wing: everything inside its polygon; far wing: inside its polygon but not the near wing's (which lies over it)
const near = await cut(poly(NEAR, 'white', 8));
const far = await cut(poly(FAR, 'white', 26) + poly(NEAR, 'black', 8));
// body: everything outside both wing polygons, with the torso's holes filled in the colour of the body round them
const bodyOnly = await cut(`<rect width="100%" height="100%" fill="white"/>${poly(NEAR, 'black', 8)}${poly(FAR, 'black', 26)}`);
const { data } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
let r = 0, g = 0, b = 0, n = 0;
for (let y = 405; y < 440; y++) for (let x = 270; x < 380; x++) { const i = (y * W + x) * 4; if (data[i + 3] > 200) { r += data[i]; g += data[i + 1]; b += data[i + 2]; n++; } }
const col = n ? `rgb(${Math.round(r / n)},${Math.round(g / n)},${Math.round(b / n)})` : '#2a2527';
const fillM = await sharp(await mask(poly(TORSO, 'white') + poly(NEAR, 'white') + poly(FAR, 'white'))).greyscale().toBuffer();
// (the fill is only used where the wings were, inside the torso)
const torsoOnly = await mask(poly(TORSO, 'white'));
const holeM = await alphaOf(await mask(poly(TORSO, 'white')));
let fillImg = await sharp({ create: { width: W, height: H, channels: 4, background: col } }).composite([{ input: holeM, blend: 'dest-in' }]).png().toBuffer();
fillImg = await sharp(fillImg).composite([{ input: await alphaOf(await mask(poly(NEAR, 'white', 8) + poly(FAR, 'white', 26))), blend: 'dest-in' }]).png().toBuffer();
fillImg = await sharp(fillImg).composite([{ input: orig, blend: 'dest-in' }]).png().toBuffer();
const body = await sharp(fillImg).composite([{ input: bodyOnly }]).png().toBuffer();
const out = path.join(ROOT, 'public', 'combat', 'enemies');
const frames = [];
for (const [i, buf] of [body, near, far].entries()) { const file = `enemies/dragonrig-${i}.webp`; fs.writeFileSync(path.join(ROOT, 'public', 'combat', file), await sharp(buf).webp({ quality: 90, alphaQuality: 95 }).toBuffer()); frames.push({ file, w: W, h: H }); }
const mf = path.join(ROOT, 'public', 'combat', 'manifest.json'); const man = JSON.parse(fs.readFileSync(mf, 'utf8')); man.enemies.dragonrig = { frames }; fs.writeFileSync(mf, JSON.stringify(man));
console.log('rig layers', W, H, col);
void fillM; void out;
