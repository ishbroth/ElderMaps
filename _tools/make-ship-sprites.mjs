// Paints the old sailing ships of the Viviograph's open water: one sheet for each ship, six views of it, on flat magenta. cut-ship-sprites.mjs cuts them into public/ships/.
//   node _tools/make-ship-sprites.mjs [name ...]     (none = every ship still missing; REDO=1 paints again)     Output: _data/ships/<name>.png     Needs GEMINI_API_KEY in .env.local
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.join(ROOT, '_data', 'ships');
fs.mkdirSync(OUT, { recursive: true });
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
if (!KEY) { console.log('no GEMINI_API_KEY'); process.exit(1); }

const SHIPS = {
  galleon: 'a three-masted 16th century galleon: a high carved stern castle with small lit windows, a long beak bow with a bowsprit, tarred oak hull with a gilded trim strip and a row of closed gun ports, big square sails',
  cog: 'a medieval merchant cog: a broad, deep clinker-built oak hull with a raised wooden platform at bow and stern, ONE tall mast carrying ONE very large square sail, barrels and crates on deck',
};
const prompt = (what) => `Realistic hand-painted historical ship, for a painted old-world city map seen from above at an angle. NOT cartoonish: true proportions, weathered timber planking, rope rigging, canvas with seams, creases and soft shading, warm light from the upper left, fine detail, no thick outlines.
THE SHIP: ${what}. Aged off-white canvas sails, FULL and billowing, completely PLAIN: no emblem, no cross, no stripes, no painting and no lettering on any sail. A small red pennant at the masthead.
A sprite sheet of this ONE SAME ship (same hull, same masts, same sails, same colours, same size) in six views, in a grid of 3 columns and 2 rows, each view alone in its own cell with a wide empty margin, on a perfectly flat solid magenta (#FF00FF) background. NO water, NO waves, NO wake, NO shadow, NO text, NO borders: only the ship, the hull ending cleanly at the waterline.
The camera is the same in every view: high up, looking down at about 45 degrees. Only the direction the ship sails changes:
Top row left: sailing to the RIGHT (side view, the sails turned a little so their face shows). Top row middle: sailing DOWN-RIGHT, toward the viewer at an angle. Top row right: sailing straight DOWN, bow toward the viewer.
Bottom row left: sailing UP-RIGHT, away from the viewer at an angle. Bottom row middle: sailing straight UP, stern toward the viewer. Bottom row right: sailing to the RIGHT again, the same as the first view.`;

const wanted = process.argv.slice(2);
await Promise.all((wanted.length ? wanted : Object.keys(SHIPS)).map(async (name) => {
  const file = path.join(OUT, name + '.png');
  if (fs.existsSync(file) && !process.env.REDO) return console.log(name, 'done already');
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3-pro-image:generateContent', {
    method: 'POST', headers: { 'x-goog-api-key': KEY, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(300000),
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt(SHIPS[name]) }] }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'], imageConfig: { aspectRatio: '3:2', imageSize: '2K' } } }),
  });
  if (!res.ok) return console.log(name, 'failed', res.status, (await res.text()).slice(0, 200));
  const part = ((await res.json()).candidates?.[0]?.content?.parts ?? []).find((p) => p.inlineData?.data);
  if (!part) return console.log(name, 'no image');
  await sharp(Buffer.from(part.inlineData.data, 'base64')).png().toFile(file);
  console.log(name, 'made');
}));
