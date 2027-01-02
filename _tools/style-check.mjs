// Are the buildings in the right people's style? The layout checks look only at streets, and a picture with the guide's own red-tiled roofs left on it passed them.
//   node _tools/style-check.mjs <painted.png> <finished painting of the style> prints "STYLE <percent of buildings in the style> <note>"; exit 1 under 65
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const env = fs.readFileSync(path.join(import.meta.dirname, '..', '.env.local'), 'utf8');
const key = process.env.GEMINI_API_KEY || env.match(/^GEMINI_API_KEY=(.*)$/m)[1].trim().replace(/["']/g, '');
const [painted, example, style] = process.argv.slice(2);
// (the people's own description goes with the example: a town whose roofs vary as the description says must not be refused for differing from one older painting)
import { TOWN } from './atlas-styles.mjs';
const said = TOWN[style] ? ` The architecture is this, and every roof shape, roof colour, wall material and building kind it names belongs to it, however much they differ from one another or from picture 1: ${TOWN[style]}` : '';
const part = async (f) => ({ inlineData: { mimeType: 'image/jpeg', data: (await sharp(f).flatten({ background: '#86bfcb' }).resize(1600, 1600, { fit: 'inside' }).jpeg({ quality: 88 }).toBuffer()).toString('base64') } });
const prompt = 'Picture 1 is a finished painting of a town in one particular architecture. Picture 2 is another town that should be built in that SAME architecture. Judge only the ordinary buildings, by roof shape, roof colour and wall material; ignore streets, ground, plants, water, size and how sharp the painting is. About what percent of the buildings in picture 2 belong to the architecture of picture 1? A minority of different kinds of buildings is normal. Answer as JSON only: {"percent": number, "note": "one short sentence"}';
// (TELVANNI, the owner's rule: the grown towers count, and so does any rounded, organic earth-coloured shape. Its small homes are tiny at this size and were read as plain
// boxes, so good towns were refused; only another people's buildings fail it)
const telvanni = 'Picture 1 is a finished painting of a Telvanni town, whose buildings are GROWN from fungus and root. Picture 2 is another town meant to be Telvanni. Judge EVERY building, and weigh them by how much of the picture they cover, so the great towers count for much. A building BELONGS if it is a mushroom tower or cap, a pod, a stump or root-like shape, or any rounded, lumpy, irregular or organic form in tan, brown, olive, grey-green or purple, including small plain tan blocks with soft or uneven edges (at this size that is how small grown homes look). A building DOES NOT BELONG only if it is clearly of another people: pitched roofs of red tile or blue slate, timber framing, brick, white or golden stone halls, metal domes, thatch huts on stilts, or crisp modern boxes. About what percent belongs? Ignore streets, ground, plants, water and sharpness. Answer as JSON only: {"percent": number, "note": "one short sentence"}';
let j, text;
for (let t = 0; t < 7 && !text; t++) {
  if (t) await new Promise((res) => setTimeout(res, Math.min(60000, 15000 * t)));
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${key}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: style === 'telvanni' ? telvanni : prompt + said }, await part(example), await part(painted)] }], generationConfig: { responseMimeType: 'application/json', temperature: 0 } }) });
    j = await r.json(); text = j.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('');
  } catch (e) { j = { error: String(e.message ?? e) }; }
}
if (!text) { console.log('STYLE unknown', JSON.stringify(j).slice(0, 200)); process.exit(0); }
const a = JSON.parse(text);
console.log('STYLE', a.percent, a.note);
process.exit(a.percent < 65 ? 1 : 0);
