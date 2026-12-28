// Adds the little street life (market stalls, carts, wells, washing places) to a FINISHED Viviograph painting without repainting it: the old painting is the picture the model is given, with the order to return it exactly
// as it is and add only those small things on open paved ground. One 4K image-model call (about $0.24).
//   node _tools/atlas-add-stalls.mjs <finished painting.png> <out.png> <style>
// (The sea of a finished painting is see-through: it is laid on the same flat colour the paintings are made on, so nothing is invented there; the caller cuts the sea out again afterwards.)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { MARKETS } from './atlas-detail.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY, model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const [inF, outF, style = 'imperial'] = process.argv.slice(2);
if (!inF || !outF || !MARKETS[style]) { console.log('usage: <finished.png> <out.png> <style>'); process.exit(1); }
const m = await sharp(inF, { limitInputPixels: false }).metadata(), W = m.width, H = m.height;
const SIDE = 4096, k = SIDE / Math.max(W, H);
const picture = await sharp(inF, { limitInputPixels: false }).flatten({ background: process.env.BG || '#86bfcb' }).resize(Math.round(W * k), Math.round(H * k), { fit: 'fill' }).png().toBuffer();
const ratios = [['1:1', 1], ['4:5', 0.8], ['5:4', 1.25], ['3:4', 0.75], ['4:3', 1.333], ['2:3', 0.667], ['3:2', 1.5], ['9:16', 0.5625], ['16:9', 1.778]];
const aspect = ratios.reduce((best, r) => (Math.abs(r[1] - W / H) < Math.abs(best[1] - W / H) ? r : best))[0];
const prompt = `This picture is a FINISHED painting of a neighbourhood of a fantasy city, seen from above. Return the SAME painting, exactly as it is: every road, building, roof, wall, window, door, tree, lawn, park, pier, dock, ship, bridge, shoreline and every patch of water stays EXACTLY where it is, with the same shape, size, colour, texture, light and brushwork; the style, the palette and the level of detail do not change at all, and nothing is removed, moved, redrawn or restyled. ONLY ADD one thing: a little street life. In the squares, plazas, market places and wide paved pavements of the picture (only where there is open paved ground), paint a few tiny everyday scenes of this style, such as ${MARKETS[style]}. Keep them SMALL (a stall is about the size of a cart, a person-sized detail seen from above), sparse and not crowded, and do not cover or change any road, building, pier, ship, tree, lawn or any water. Where the picture is a flat colour (the sea), leave it exactly as it is.`;
const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType: 'image/png', data: picture.toString('base64') } }] }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: aspect, imageSize: '4K' } } }) });
const j = await r.json(), img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
if (!img) { console.log('no image', JSON.stringify(j).slice(0, 300)); process.exit(1); }
const raw = Buffer.from(img.inlineData.data, 'base64'), m2 = await sharp(raw).metadata();
console.log('got', m2.width, 'x', m2.height);
await sharp(raw).resize(W, H, { fit: 'fill', kernel: 'lanczos3' }).png().toFile(outF);
console.log('wrote', outF, W, 'x', H);
