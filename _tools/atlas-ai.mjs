// Repaints a baked atlas guide picture (atlas-paint.mjs) in the Elder Scrolls painted style with Gemini, chunk by chunk (each chunk is shown the guide for that square, so every road and building keeps its place),
// then blends the chunks together with feathered overlaps.   Paid: about $0.14 a chunk.
//   node _tools/atlas-ai.mjs <guide.png> <out.png> <styleRefRoom e.g. hlaalu> [maxChunks=40] [only=col,row]
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY, model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const [guideF, outF, style = 'hlaalu', maxArg = '40', only] = process.argv.slice(2);
const CH = 1024, OV = 128, STEP = CH - OV, MAX = Number(maxArg);
const meta = await sharp(guideF).metadata();
const W = meta.width, H = meta.height;
const cols = Math.ceil((W - OV) / STEP), rows = Math.ceil((H - OV) / STEP);
console.log('guide', W, H, 'chunks', cols * rows);
const RAW = path.join(ROOT, '_data', 'atlas-bake', 'ai-chunks-' + (process.env.TAG || style)); fs.mkdirSync(RAW, { recursive: true });
const hsrc = fs.readFileSync(path.join(ROOT, '_tools', 'gen-house-batch.mjs'), 'utf8');
const STYLES = new Function('return ' + hsrc.slice(hsrc.indexOf('const STYLES = {') + 'const STYLES = '.length, hsrc.indexOf('\n};', hsrc.indexOf('const STYLES = {')) + 2))();
// what the TOWN built in this style looks like from above (the rooms' own description is of interiors)
const TOWN = {
  hlaalu: 'HLAALU buildings of a Morrowind trading town like Balmora: rounded, soft-cornered buildings of warm cream and sand plaster with curved eaves and exposed curved wooden rib-beams, low domed and flat plaster roofs in sand and cream with some terracotta tile, striped awnings, hanging paper lanterns, stepped platforms and plank decks, reed mats, painted clay pots. NO slate roofs, NO dark half-timbering, NO steep gables, NO northern or medieval-European look.',
  telvanni: 'TELVANNI buildings: houses grown from giant living mushrooms: smooth bulbous organic domes and towers in pale cream and purple-grey, veined and ridged like fungus, shelf-like fungal roofs and stairs, glowing blue and amber bioluminescent lamps, hanging spore pods, curling stalks, mossy damp ground with fungus and ferns. NO slate roofs, NO timber framing, NO brick or terracotta, NO medieval-European look.',
}[style] ?? '';
const refs = await Promise.all(['living', 'hallway'].map(async (n) => (await sharp(path.join(ROOT, 'public', 'house', style, n + '.webp')).flatten({ background: '#202020' }).resize(640, 640, { fit: 'inside' }).png().toBuffer()).toString('base64')));
const prompt = `The FIRST picture is an exact top-down map guide of a piece of a fantasy city, seen a little from the side: roads, lawns, trees and tall rounded buildings with lit and shaded walls and roofs. Repaint it EXACTLY: every road, building, tree, lawn and plaza stays precisely where it is, with the same outline, size and height; add nothing, remove nothing, and keep all the empty ground empty. Paint it in the very style of the OTHER pictures (finished rooms of ${STYLES[style]}), as if the whole town were built in that architecture: ${TOWN} Rich painterly high-fantasy video game textures, warm soft lighting, but quasi-realistic and CARTOONY-SOFT with rounded edges, playful app-smooth shapes and only moderate detail (not photographic). The roads are painted worn cobblestone and flagstone with soft edges; the buildings get plaster and timber and stone walls, tiled and slate roofs, little doors and windows suggested softly; the trees are lush, painterly and round; the ground is warm sandy earth and grass. One consistent warm daylight from the upper left. The picture fills the whole square, with no text, no border, no people, no vehicles, no UI.`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chunks = [];
let calls = 0;
for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
  if (only && only !== `${c},${r}`) continue;
  const x = Math.min(c * STEP, W - CH), y = Math.min(r * STEP, H - CH);
  const file = path.join(RAW, `c${c}_r${r}.png`);
  if (!fs.existsSync(file)) {
    if (calls >= MAX) { console.log('stopped at the limit', MAX); process.exit(2); }
    const guide = await sharp(guideF).extract({ left: Math.max(0, x), top: Math.max(0, y), width: Math.min(CH, W), height: Math.min(CH, H) }).flatten({ background: process.env.BG || '#dccb9f' }).png().toBuffer();
    let ok = false;
    for (let a = 0; a < 3 && !ok; a++) {
      calls++;
      const parts = [{ text: prompt }, { inlineData: { mimeType: 'image/png', data: guide.toString('base64') } }, ...refs.map((d) => ({ inlineData: { mimeType: 'image/png', data: d } }))];
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseModalities: ['IMAGE'] } }) });
      const j = await res.json(); const img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
      if (!img) { console.log(c, r, 'no image', JSON.stringify(j).slice(0, 140)); await sleep(4000); if (calls >= MAX) break; continue; }
      fs.writeFileSync(file, await sharp(Buffer.from(img.inlineData.data, 'base64')).resize(CH, CH, { fit: 'fill' }).png().toBuffer()); ok = true; console.log('painted', c, r, 'calls', calls);
    }
    if (!ok) continue;
  }
  chunks.push({ file, x, y });
}
if (only) process.exit(0);
// laid one over the next: a chunk covers what is under it, with only a short feather along its top and left edges (averaging two paintings of the same place makes buildings ghost)
const FE = Number(process.env.FEATHER || 28);
const acc = Buffer.alloc(W * H * 4, 0);
for (const { file, x, y } of chunks) {
  const { data } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let j = 0; j < CH; j++) for (let i = 0; i < CH; i++) {
    const X = x + i, Y = y + j; if (X >= W || Y >= H) continue;
    const a = Math.min(1, x === 0 ? 1 : i / FE, y === 0 ? 1 : j / FE), o = (Y * W + X) * 4;
    for (let k = 0; k < 3; k++) acc[o + k] = Math.round(acc[o + k] * (1 - a) + data[(j * CH + i) * 3 + k] * a);
    acc[o + 3] = 255;
  }
}
await sharp(acc, { raw: { width: W, height: H, channels: 4 } }).png().toFile(outF);
console.log('wrote', outF, 'calls', calls);
