// Paints the top-down art of the Town Atlas for one style: realistic roofs (to be stretched to fit buildings), roads, ground and trees, as separate pictures: _data/atlas-art/<style>/<kind>-<n>.png
//   node _tools/gen-atlas-art.mjs <style> [kind ...]      kinds: roof road ground tree
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const [style, ...kinds0] = process.argv.slice(2);
const kinds = kinds0.length ? kinds0 : ['roof', 'road', 'ground', 'tree'];
const STYLE = {
  hlaalu: 'a sun-baked coastal trading town of the Hlaalu: warm cream and sand plaster, terracotta clay tile, weathered timber beams, faded teal and ochre cloth, brass fittings; slightly exotic, curved and organic, lived-in',
}[style];
if (!STYLE || !KEY) { console.log('usage: <style> [kind...]'); process.exit(1); }
const LOOK = 'Realistic painted video-game concept art, a perfectly straight-down orthographic aerial view (no perspective, no side walls visible), rich believable detail, natural worn materials, soft realistic lighting from the upper left with subtle shadows, like the top-down building and city art of a high-end strategy or RPG game.';
const ROOFS = [
  'a pitched roof of overlapping curved terracotta clay tiles in many shades of orange and brown, a clear ridge line along its middle, some moss and a few cracked tiles',
  'a hipped roof of terracotta tiles with the four slopes meeting at ridges, lichen and soot stains, one small chimney',
  'a flat roof terrace of patched cream plaster with a low parapet wall all round, dark stains and cracks, a rooftop stair hatch, two ceramic vents and a few clay pots',
  'a flat roof with a striped teal and ochre cloth awning over part of it, potted plants and barrels, washing line, a low parapet all round',
  'a pitched roof of weathered timber shingles in browns and greys with a ridge beam, moss in the shaded places, a stone chimney',
  'a pitched roof of dark grey slate tiles in neat rows with a ridge cap and a small dormer',
  'a thatched roof of golden-brown reeds with a rounded ridge, darker patched sections, a clay chimney pot',
  'a flat roof with a rooftop garden: raised beds of vegetables and herbs, a small water tank, a wooden trellis, a low parapet all round',
  'an old pitched roof of mixed mossy terracotta tiles, sagging slightly, patched with timber boards, birds nesting, ivy at one edge',
  'a pitched roof of corrugated metal sheets in rust and faded teal, patched and weathered, a vent pipe',
  'a flat plaster roof with a central low dome skylight of glass and brass, a parapet all round, stone water spouts',
  'a pitched tile roof with a broad overhanging eave all round, a long ridge, two chimneys, clean and well kept, warm orange tiles',
];
const ROAD = [
  'a straight stretch of main street running up and down the picture, paved with worn sandy cobblestones and setts laid in arcs, a darker worn track down the middle from wheels, raised stone kerbs along both edges, a few puddles and dropped leaves. No buildings, no vehicles, no people. The street fills the whole picture edge to edge.',
  'a straight narrow lane running up and down the picture, packed earth and flagstone paving with weeds in the joints, small drains, kerbstones at both edges, scattered straw. No buildings, no vehicles, no people. The lane fills the whole picture edge to edge.',
];
const GROUND = [
  'open ground of a trading town yard: packed sandy earth with patches of dry grass and weeds, small stones, a few wheel ruts. No objects, no buildings. It fills the whole picture edge to edge and can be tiled.',
  'a paved town square of large irregular sandstone flagstones with moss and weeds in the joints, worn smooth in places, a faint pattern. No objects, no buildings. It fills the whole picture edge to edge and can be tiled.',
];
const TREES = [
  'a single broad leafy tree seen from directly above: only the round canopy of dense layered foliage in several greens with sunlit highlights, and a soft shadow falling to the lower right',
  'a single slim cypress-like tree seen from directly above: a small dark green canopy of fine foliage, with a soft shadow to the lower right',
  'a single flowering shrub seen from directly above: a rounded bush with pink and white blossoms among green leaves and a soft shadow to the lower right',
  'a single palm tree seen from directly above: radiating long green fronds from a small centre, with a soft shadow to the lower right',
];
const JOBS = [];
if (kinds.includes('roof')) ROOFS.forEach((d, i) => JOBS.push([`roof-${i}`, `A top-down picture of ONE building's roof, filling the whole square picture edge to edge (the roof reaches all four edges, with its eaves or parapet rim visible along each edge; no ground, no sky, no other buildings): ${d}. In the architecture of ${STYLE}. ${LOOK} No text, no people.`]));
if (kinds.includes('road')) ROAD.forEach((d, i) => JOBS.push([`road-${i}`, `A top-down picture of ${d} In the architecture and materials of ${STYLE}. ${LOOK}`]));
if (kinds.includes('ground')) GROUND.forEach((d, i) => JOBS.push([`ground-${i}`, `A top-down picture of ${d} In the materials of ${STYLE}. ${LOOK}`]));
if (kinds.includes('tree')) TREES.forEach((d, i) => JOBS.push([`tree-${i}`, `${d}, painted on a flat pure magenta background (#FF00FF) with nothing else in the picture. ${LOOK}`]));
const OUT = path.join(ROOT, '_data', 'atlas-art', style); fs.mkdirSync(OUT, { recursive: true });
for (const [name, prompt] of JOBS) {
  const file = path.join(OUT, `${name}.png`);
  if (fs.existsSync(file) && !process.env.REDO) continue;
  let ok = false;
  for (let attempt = 0; attempt < 3 && !ok; attempt++) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'] } }) });
    const j = await r.json(); const img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
    if (!img) { console.log(name, 'no image, retrying'); continue; }
    fs.writeFileSync(file, Buffer.from(img.inlineData.data, 'base64')); ok = true; console.log('wrote', name);
  }
}
