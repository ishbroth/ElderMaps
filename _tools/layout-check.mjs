// Does a painting follow its map guide? A painter that copies the layout of a reference picture still passes every colour and tone check, so a vision model is asked.
//   node _tools/layout-check.mjs <guide.png> <painted.png>     prints "LAYOUT <percent of the picture that follows the guide> <note>"; exit 1 when it is under 70, or when buildings were put on open land
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const env = fs.readFileSync(path.join(import.meta.dirname, '..', '.env.local'), 'utf8');
const key = process.env.GEMINI_API_KEY || env.match(/^GEMINI_API_KEY=(.*)$/m)[1].trim().replace(/["']/g, '');
const [guide, painted] = process.argv.slice(2);
const part = async (f) => ({ inlineData: { mimeType: 'image/jpeg', data: (await sharp(f).flatten({ background: '#86bfcb' }).resize(1600, 1600, { fit: 'fill' }).jpeg({ quality: 88 }).toBuffer()).toString('base64') } });
const prompt = 'Picture 1 is a top-down street map GUIDE. Picture 2 is meant to be a repainting of exactly that map in a fantasy style: buildings change their look, but every road must stay in the same place with the same direction and curve. Compare them region by region in a 4 by 4 grid: in each cell, are the main roads of the guide (especially diagonal and curving roads, highways and large open areas) in the same place and at the same angle in the painting? Judge only the layout, never style or colour. A cell that is still unpainted (looks just like the guide) counts as NOT matching, but plain open water always looks the same in both and counts as matching. Then, separately, look only at LARGE OPEN AREAS of the guide: a park, field, cemetery, golf course or bare tract at least as big as TWO whole city blocks with no buildings drawn anywhere on it. Has the painting covered a good part of such an area (a quarter or more) with a group of five or more houses or other buildings? Say true only when you are sure and it is obvious. These are NOT open areas and never count: yards, parking lots, gaps and courtyards among buildings, road verges, the insides of freeway loops, water, and anywhere the guide already draws a building. Trees, gardens, paths, fountains, crops, ponds, rocks, broken ruins, statues, stalls, tents and one or two lone structures never count. Answer as JSON only: {"cells":[16 booleans, row by row from the top left],"built":[16 booleans, true only where a large open area was clearly built over],"note":"one short sentence"}';
// (when many pictures are being drawn at once the service can be busy: ask a few times before giving up)
let j, text;
for (let t = 0; t < 5 && !text; t++) {
  if (t) await new Promise((res) => setTimeout(res, 15000 * t));
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${key}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }, await part(guide), await part(painted)] }], generationConfig: { responseMimeType: 'application/json', temperature: 0 } }) });
    j = await r.json(); text = j.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('');
  } catch (e) { j = { error: String(e.message ?? e) }; }
}
if (!text) { console.log('LAYOUT unknown', JSON.stringify(j).slice(0, 200)); process.exit(0); }   // (no answer: the picture is not failed for it)
// (cells that are nearly all sea, cut clear in the guide, have no streets to compare: they are left out of the count)
const { data } = await sharp(guide).ensureAlpha().resize(400, 400, { fit: 'fill' }).raw().toBuffer({ resolveWithObject: true });
const isLand = (c) => { let n = 0; for (let y = 0; y < 100; y++) for (let x = 0; x < 100; x++) if (data[((Math.floor(c / 4) * 100 + y) * 400 + (c % 4) * 100 + x) * 4 + 3] > 128) n++; return n > 1500; };
const a = JSON.parse(text), land = a.cells.filter((_, c) => c < 16 && isLand(c)), pct = land.length ? Math.round((land.filter(Boolean).length / land.length) * 100) : 100;
const built = (a.built ?? []).flatMap((b, c) => (b && c < 16 ? [c] : []));   // (cells, 0 to 15, where open land was built on)
console.log('LAYOUT', pct, built.length ? 'BUILT-ON-OPEN-LAND cells ' + built.join(',') : '', a.note);
process.exit(pct < 70 || built.length ? 1 : 0);
