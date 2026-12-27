// The wall and roof art of one people for the game-style city: three sheets of four panels each, painted once and reused by every building (public/city3d/<style>/).
//   node _tools/city3d-art.mjs hlaalu [sheet ...]
import fs from 'node:fs';
import sharp from 'sharp';
const recut = process.argv.includes('--cut');
const [style, ...only] = process.argv.slice(2).filter((a) => a !== '--cut');
const env = Object.fromEntries(fs.readFileSync('.env.local', 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/"/g, '')]));
// Hlaalu as the game Morrowind builds it (Balmora): that is the authority here; the room art of this game is only a small extra.
const LOOK = { hlaalu: 'House Hlaalu in the town of Balmora in the video game The Elder Scrolls III: Morrowind (an original painting of that architectural style): massive, plain, hand-smoothed ash stucco in a muted warm grey-tan, weathered and water-stained, with large unbroken surfaces and very few openings; heavy rounded mouldings of the same stone (NOT wood); a low dark stone footing; arched doorways with a deep, thick, rounded stone surround and a weathered dark plank door; small round-topped windows of cloudy green glass in thick stone frames; small square iron lanterns. Absolutely no timber framing, no half-timbering, no wooden ribs, no roof tiles, no Tudor or medieval European look' }[style];
const SAME = 'Rich, realistic, finely detailed hand-painted video-game art with natural afternoon light from the upper left (not cartoon, not flat). The picture is a 2 by 2 grid of four SQUARE panels filling it exactly, no borders, no gaps, no text, no labels. Every panel is seen perfectly straight on (orthographic elevation, no perspective, no sky, no ground, no shadows cast beyond the wall).';
const SHEETS = {
  ground: `Four GROUND-FLOOR wall bays of ${LOOK}. Each panel is one bay 4 metres wide and 4 metres tall, the stucco filling the panel edge to edge. In all four the dark stone footing has the SAME height (the bottom eighth) and the stucco has the SAME colour and tone at the left and right edges, so any bays can stand side by side as one continuous wall. Top left: the arched doorway, centred and tall, with a lantern beside it. Top right: one small round-topped green glass window, centred, the rest plain stucco. Bottom left: completely plain stucco. Bottom right: a shop door in a wider low arch with a small green window beside it and a few clay jars.`,
  upper: `Four UPPER-STOREY wall bays of ${LOOK}. Each panel is one bay 4 metres wide and 4 metres tall, stucco filling the panel edge to edge, NO dark footing, the same stucco colour and tone at the left and right edges, and one shallow rounded stone moulding along the very top. Top left: one small round-topped green glass window, centred. Top right: a row of three shallow square recessed panels with thick stone frames. Bottom left: completely plain stucco. Bottom right: a tall narrow arched niche with a thick stone surround and a green glass window in it.`,
  skin: `Four seamless TILEABLE surface textures of ${LOOK}. Each panel is 8 metres square and must tile without a visible seam. Top left: the plain smooth weathered grey-tan stucco itself, seen straight on, nothing else. Top right: a FLAT ROOF of packed ash stucco seen from directly above, a little darker than the walls, with fine cracks, patches and drifted grit. Bottom left: a street of large irregular worn brown-grey flagstones seen from directly above. Bottom right: dark rough grey-brown stone footing blocks seen straight on.`,
};
const CUT = {
  ground: [[0.105, 0.01, 0.95, 0.985], [0.03, 0.01, 0.865, 0.985], [0.105, 0.015, 0.96, 0.99], [0.02, 0.015, 0.86, 0.99]],
  upper: Array(4).fill([0.07, 0.012, 0.935, 0.988]),
  skin: [[0.02, 0.02, 0.98, 0.98], [0.11, 0.11, 0.86, 0.87], [0.02, 0.02, 0.98, 0.98], [0.02, 0.02, 0.98, 0.98]],
};
const refs = async () => Promise.all(['entrydoor', 'living', 'dining'].map(async (n) => ({ inlineData: { mimeType: 'image/png', data: (await sharp(`public/house/${style}/${n}.webp`).flatten({ background: '#202020' }).resize(900, 900, { fit: 'inside' }).png().toBuffer()).toString('base64') } })));
fs.mkdirSync(`public/city3d/${style}`, { recursive: true }); fs.mkdirSync('_data/city3d', { recursive: true });
for (const [name, text] of Object.entries(SHEETS)) {
  if (only.length && !only.includes(name)) continue;
  if (!recut) {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3-pro-image:generateContent', { method: 'POST', headers: { 'x-goog-api-key': env.GEMINI_API_KEY, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(300000), body: JSON.stringify({ contents: [{ parts: [...(name === 'skin' ? [] : await refs()), { text: (name === 'skin' ? '' : 'The pictures before this are rooms of this game. Take from them ONLY the warmth of the lantern light and the softness of the rounded door frames; the architecture itself must follow the description below. ') + text + ' ' + SAME }] }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '1:1', imageSize: '2K' } } }) });
    const part = (await r.json()).candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
    if (!part) { console.log(name, 'FAILED', r.status); continue; }
    const png = Buffer.from(part.inlineData.data, 'base64'); fs.writeFileSync(`_data/city3d/${style}-${name}.png`, png);
  }
  const png = fs.readFileSync(`_data/city3d/${style}-${name}.png`), m = await sharp(png).metadata(), w = m.width / 2, h = m.height / 2;
  // (the part of each panel that is kept, as fractions: the painted gaps, side lines and frames are left out)
  for (let i = 0; i < 4; i++) { const [l, t, r, b] = CUT[name][i]; await sharp(png).extract({ left: Math.round((i % 2) * w + l * w), top: Math.round(Math.floor(i / 2) * h + t * h), width: Math.floor((r - l) * w), height: Math.floor((b - t) * h) }).resize(512, 512, { fit: 'fill' }).modulate({ brightness: name === 'ground' ? 1.22 : 1.08 }).webp({ quality: 88 }).toFile(`public/city3d/${style}/${name}${i}.webp`); }
  console.log(name, 'ok');
}
