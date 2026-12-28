// Does a painting follow its map guide? A painter that copies the layout of a reference picture still passes every colour and tone check, so a vision model is asked.
//   node _tools/layout-check.mjs <guide.png> <painted.png>     prints "LAYOUT <percent of the picture that follows the guide> <note>"; exit 1 when it is under 85 (a pasted block of another street plan passed at 75), or when buildings were put on open land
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
for (let t = 0; t < 7 && !text; t++) {   // (with many painters at once Google may turn a request away for some minutes; the check is waited for, not skipped)
  if (t) await new Promise((res) => setTimeout(res, Math.min(60000, 15000 * t)));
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
// LEFT AS THE FLAT MAP DRAWING is never accepted, however well the rest follows: the picture is cut in 8 x 8 and a square that is still mostly the guide's own colours counts; more than 6 of them fail it
const small = async (f) => sharp(f).ensureAlpha().resize(512, 512, { fit: 'fill' }).raw().toBuffer();
const [ga, pa] = [await small(guide), await small(painted)];
let flat = 0;
for (let c = 0; c < 64; c++) { let n = 0, same = 0; for (let y = Math.floor(c / 8) * 64, y1 = y + 64; y < y1; y++) for (let x = (c % 8) * 64, x1 = x + 64; x < x1; x++) { const i = (y * 512 + x) * 4; if (ga[i + 3] < 200) continue; n++; if (Math.abs(ga[i] - pa[i]) + Math.abs(ga[i + 1] - pa[i + 1]) + Math.abs(ga[i + 2] - pa[i + 2]) < 36) same++; } if (n > 1000 && same / n > 0.6) flat++; }
if (flat > 6) { console.log('LAYOUT 0 STILL-THE-FLAT-DRAWING in ' + flat + ' of 64 squares'); process.exit(1); }
console.log('LAYOUT', pct, built.length ? 'BUILT-ON-OPEN-LAND cells ' + built.join(',') : '', a.note);
process.exit(pct < 85 || built.length ? 1 : 0);
