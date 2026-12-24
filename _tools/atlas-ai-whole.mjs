// Paints a whole neighbourhood guide in ONE image-model call (so there are no squares to disagree on tint or building size), at the model's largest output size.
//   node _tools/atlas-ai-whole.mjs <guide.png> <out.png> <style> [size=4K]        BG='#86bfcb' for a picture with a sea in it
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { TOWN } from './atlas-styles.mjs';
import { VARIETY } from './atlas-variety.mjs';
import { DETAIL, MARKETS, PIERS_SHIPS, ROOFS, SHIP_SCALE } from './atlas-detail.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY, model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const [guideF, outF, style = 'hlaalu', size = '4K'] = process.argv.slice(2);
const hsrc = fs.readFileSync(path.join(ROOT, '_tools', 'gen-house-batch.mjs'), 'utf8');
const STYLES = new Function('return ' + hsrc.slice(hsrc.indexOf('const STYLES = {') + 'const STYLES = '.length, hsrc.indexOf('\n};', hsrc.indexOf('const STYLES = {')) + 2))();
const meta = await sharp(guideF).metadata(), W = meta.width, H = meta.height;
const SIDE = size === '4K' ? 4096 : size === '2K' ? 2048 : 1024;
// (a square cell is sent as it always was; a cell that is not square is sent in the nearest of the shapes the model makes, its long side at the full size)
const RATIOS = [['1:1', 1], ['5:4', 1.25], ['4:3', 4 / 3], ['3:2', 1.5], ['16:9', 16 / 9], ['21:9', 21 / 9]];
const ratio = Math.max(W, H) / Math.min(W, H), shape = Math.abs(ratio - 1) < 0.04 ? RATIOS[0] : RATIOS.reduce((a, b) => (Math.abs(b[1] - ratio) < Math.abs(a[1] - ratio) ? b : a));
const GW = W >= H ? SIDE : Math.round(SIDE / shape[1]), GH = W >= H ? Math.round(SIDE / shape[1]) : SIDE;
const aspectOut = W >= H ? shape[0] : shape[0].split(':').reverse().join(':');
const guide = await sharp(guideF).flatten({ background: process.env.BG || '#dccb9f' }).resize(shape[0] === '1:1' ? SIDE : GW, shape[0] === '1:1' ? SIDE : GH, { fit: 'fill' }).png().toBuffer();
const refs = await Promise.all(['living', 'hallway'].map(async (n) => (await sharp(path.join(ROOT, 'public', 'house', style, n + '.webp')).flatten({ background: '#202020' }).resize(640, 640, { fit: 'inside' }).png().toBuffer()).toString('base64')));
const prompt = `The FIRST picture is an exact top-down map guide of a whole neighbourhood of a fantasy city, seen a little from the side: roads, lawns, trees and tall rounded buildings with lit and shaded walls and roofs. Repaint the WHOLE picture EXACTLY: every road, building, tree, lawn and plaza stays precisely where it is, with the same outline, size and height; add nothing, remove nothing, keep all the empty ground empty, and keep every building the same size relative to the others across the whole picture (a building at the edge is as big as the same building would be in the middle; the scale does not change anywhere). One single, consistent painting with the same light, the same colour grade and the same level of detail everywhere, from edge to edge. Paint it in the very style of the OTHER pictures (finished rooms of ${STYLES[style]}), as if the whole town were built in that architecture: ${TOWN[style] ?? ''}${VARIETY[style] ? ` VARIETY: about 15% of the buildings, scattered here and there and never in a row or a pattern, are NOT the main building type but other kinds of building that belong to the very same style, keeping the footprint, height and place the guide gives them: ${VARIETY[style]}. Every neighbourhood must show several of these, so that not every roof and wall looks the same.` : ''} Rich painterly high-fantasy video game textures, warm soft lighting, but quasi-realistic and CARTOONY-SOFT with rounded edges, playful app-smooth shapes and only moderate detail (not photographic). The roads are painted worn cobblestone and flagstone with soft edges; the ground is the style's own earth. One consistent warm daylight from the upper left. The picture fills the whole square, with no text, no border, no people, no vehicles, no UI.`;
// Neighbours already painted (NEIGHBOURS="file:side,file:side", side = the side of THIS picture they touch: north, south, east or west): shown too, so the same tint, light, material and building size run on across the border
// and a person who owns both can pan from one to the other without a join.
const neigh = (process.env.NEIGHBOURS ?? '').split(',').filter(Boolean).map((x) => x.split('|'));
const neighParts = [], neighText = [];
for (const [f, side] of neigh) {
  if (!fs.existsSync(f)) continue;
  const b = await sharp(f).flatten({ background: '#e4e4e4' }).resize(1024, 1024, { fit: 'inside' }).png().toBuffer();
  neighParts.push({ inlineData: { mimeType: 'image/png', data: b.toString('base64') } });
  neighText.push(`a finished painting of the neighbourhood that lies to the ${side.toUpperCase()} of this one (it touches this picture's ${side} edge)`);
}
const joinText = neighText.length ? ` After the style pictures come ${neighText.length} more: ${neighText.join('; ')}. Match them EXACTLY at the shared border: the same colour grade and brightness, the same light, the same cobblestone, roof and wall materials and the same size of buildings and trees, so the two pictures laid side by side look like ONE continuous town; do not copy their roads or buildings, only their look. The plain light-grey areas in those pictures are empty (not ground and not water): ignore them, and paint water ONLY where the guide of THIS picture shows water.` : '';
// WATER: any water the guide has (sea, bay, lake, river, canal, harbour) stays water, in its place and shape; a note for one cell (NOTE) says which water it is
const waterText = ' WATER: wherever the guide shows water of any kind (sea, bay, harbour, lake, river, canal, pond), paint it as real, clear, open WATER exactly in that place and shape, with a water surface (gentle ripples, reflections, deeper blue-green colour), never as sand, ground, pavement or grass, and keep its quays, piers, bridges and embankments at its edge.' + (process.env.NOTE ? ' ' + process.env.NOTE : '');
// DETAIL, piers and whole ships, and the small life on the roofs of the style (see atlas-detail.mjs); then the note for this one cell, if any
// STREET LIFE (added after everything else; nothing above it changes): tiny market stalls, carts, wells and washing places, only on open ground, never on water, piers, lawns, main roadways or over a building
const marketText = process.env.NOMARKETS || !MARKETS[style] ? '' : ` STREET LIFE: in the squares, plazas, market places and wide pavements of the guide (only there, and only where there is open paved ground) paint a few tiny everyday scenes of this style, such as ${MARKETS[style]}, with a few benches in the squares and at the edges of parks; keep them SMALL (a stall is about the size of a cart, a person-sized detail seen from above), sparse and not crowded, and leave the streets, buildings, water, piers, shorelines and parks exactly as the guide shows: nothing may cover a road, a building, a pier or the water, and nothing here may change any rule above.`;
const roofText = ROOFS[style] ? ` ROOFTOP LIFE: do not leave the roofs bare: on about a third of the flat roofs, terraces and rooftop yards paint small everyday details of this style, such as ${ROOFS[style]}, small and in keeping with the building, never covering the architecture.` : '';
const noWater = ' NO INVENTED WATER BODIES: do not add a harbour, bay, lake, wharf, dock, pier, boat or ship, and do not let the edge or a corner of the picture turn into water, anywhere the guide shows none (a flat open square, a park or a highway is NOT water). Small ponds, park pools and canals between buildings are welcome.';
const noShips = ' There is NO harbour, dock, pier, boat or ship anywhere in this picture: all of it is city.';
// EXTRA_REF: an earlier painting of (part of) the same place, to keep its tone and motif (colour grade, materials, building shapes, roof detail)
const extraFiles = (process.env.EXTRA_REF ?? '').split(',').filter((f) => f && fs.existsSync(f)).slice(0, 2);
const extraRef = await Promise.all(extraFiles.map(async (f) => ({ inlineData: { mimeType: 'image/png', data: (await sharp(f).flatten({ background: '#e4e4e4' }).resize(1536, 1536, { fit: 'inside' }).png().toBuffer()).toString('base64') } })));
// (with two: the first is an earlier painting of THIS city, the second a finished painting of the same style in another city)
const extraText = extraRef.length === 0 ? '' : extraRef.length === 1
  ? ' After the style pictures comes one more: an EARLIER PAINTING (of this same city when it is its neighbourhood, else of the same style). Keep its TONE AND MOTIF exactly: the same colour grade and brightness, the same materials, the same kinds of buildings, towers, roots, mushrooms and glowing details, the same rooftop detail and the same way of drawing streets and trees. Do not copy its layout: draw the layout of the guide.'
  : ' After the style pictures come two more: the first is an EARLIER PAINTING of this same city (a neighbouring part of it), the second a finished painting of the same style in another city. Keep their TONE AND MOTIF exactly: the same colour grade and brightness, the same materials, the same kinds of buildings, towers, roots, mushrooms and glowing details, the same rooftop detail and the same way of drawing streets and trees, so that this picture reads as the same town as the first one and in the same hand as the second. Do not copy their layout: draw the layout of the guide. The plain light-grey areas in those pictures are empty (they are not ground and not water): ignore them, and paint water ONLY where the guide of THIS picture shows water.';
const parts = [{ text: prompt + extraText + joinText + waterText + (process.env.NOSHIPS ? noShips : noWater + SHIP_SCALE) + ' ' + DETAIL + ' ' + (process.env.NOSHIPS ? '' : PIERS_SHIPS + SHIP_SCALE) + roofText + marketText }, { inlineData: { mimeType: 'image/png', data: guide.toString('base64') } }, ...refs.map((d) => ({ inlineData: { mimeType: 'image/png', data: d } })), ...extraRef, ...neighParts];
const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: aspectOut, imageSize: size } } }) });
const j = await r.json(), img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
if (!img) { console.log('no image', JSON.stringify(j).slice(0, 300)); process.exit(1); }
const raw = Buffer.from(img.inlineData.data, 'base64'), m2 = await sharp(raw).metadata();
console.log('got', m2.width, 'x', m2.height);
await sharp(raw).resize(W, H, { fit: 'fill', kernel: 'lanczos3' }).png().toFile(outF);
console.log('wrote', outF, W, 'x', H);
