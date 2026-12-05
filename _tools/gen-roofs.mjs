// Paints the roofs for the textured Town Legend: one seamless, top-down roof texture for each style.   node _tools/gen-roofs.mjs [style ...]      -> _data/roofs/<style>.png, public/roofs/<style>.webp
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const RAW = path.join(ROOT, '_data', 'roofs'), PUB = path.join(ROOT, 'public', 'roofs');
fs.mkdirSync(RAW, { recursive: true }); fs.mkdirSync(PUB, { recursive: true });
const ROOFS = {
  nordic: 'a Nord longhouse roof: dark split-log shingles and planks overlapping in rows, patches of moss and turf, a dusting of snow, weathered grey-brown wood',
  breton: 'a Breton keep-house roof: steep grey slate tiles in overlapping rows, lichen and moss in the cracks, a hint of dark blue-grey, neat and old',
  imperial: 'an Imperial roof: curved terracotta clay barrel tiles in warm orange-red rows, a little weathering and moss, tidy and Roman-like',
  argonian: 'an Argonian marsh roof: thick layered reed and palm thatch, dark green-brown, damp, with woven living-wood ribs and moss',
  redguard: 'a Redguard desert roof: sun-bleached pale sandstone slabs and cream plaster, with patches of striped red and blue cloth awning and clay tiles, dusty',
  khajiit: 'a Khajiit roof: layered eroded sandstone slabs in warm ochre with silk canopy cloth patches in saffron and teal stretched over them, crescent-moon carvings',
  hlaalu: 'a Hlaalu roof: rounded, curved cream-and-sand plaster dome shapes with overlapping glazed ceramic shingles and dark curved wooden ribs between them',
  telvanni: 'a Telvanni mushroom-tower roof: the smooth bulbous cap of a giant fungus in pale cream and purple-grey, veined and ridged, with small glowing blue and amber bioluminescent spots',
  redoran: 'a Redoran roof: overlapping dark red-brown chitin shell plates like a great crab carapace, ribbed, with mudbrick bands between the plates',
  velothi: 'a Velothi roof: dull ochre-grey and brown stone slabs with long vertical ridges, dusty ash on top, ancient and plain',
  bosmer: 'a Bosmer tree-home roof: layered green leaf thatch and woven bark with vines, bright and dark greens and warm bark browns, living and organic',
  altmer: 'an Altmer roof: pale gold-white glazed curved tiles with fine gold filigree edges and a soft shine, elegant',
  oblivion: 'a Shivering Isles roof: a mad mix of amber-gold glass-like shingles and crimson-black thorny plates, twisted and uneven, half bright and half dark',
  dwarven: 'a Dwemer roof: overlapping plates of aged bronze and brass gone green with verdigris, riveted seams, gear and cog relief, flat-topped geometric segments, dark metal between the plates',
  orcish: 'an Orcish stronghold roof: rough black iron plates riveted over heavy timber with stretched animal hide patches, soot-stained, crude and strong',
};
const STYLE = 'Realistic high-fantasy video game texture in the visual style of a modern open-world fantasy RPG: rich detailed painterly realism, natural soft light, no outline, an original design.';
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(ROOFS);
let next = 0;
async function worker() {
  while (next < names.length) {
    const name = names[next++];
    if (!ROOFS[name]) { console.log('unknown', name); continue; }
    const raw = path.join(RAW, `${name}.png`);
    if (!fs.existsSync(raw) || process.env.REDO) {
      const prompt = `${STYLE} A SEAMLESS TILEABLE TEXTURE seen from STRAIGHT ABOVE (a flat top-down view, no perspective, no horizon, no sky, no edges, no border, no ridge line, no shadows cast by anything outside the picture): the surface of ${ROOFS[name]}. The pattern fills the whole square evenly and its left edge continues into its right edge and its top edge into its bottom edge.`;
      let ok = false;
      for (let attempt = 0; attempt < 3 && !ok; attempt++) {
        try {
          const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST', headers: { 'x-goog-api-key': KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'], imageConfig: { aspectRatio: '1:1' } } }) });
          if (!res.ok) { console.log(name, 'failed', res.status); continue; }
          const body = await res.json();
          const part = (body.candidates?.[0]?.content?.parts ?? []).find((p) => p.inlineData?.data);
          if (!part) { console.log(name, 'no image'); continue; }
          fs.writeFileSync(raw, Buffer.from(part.inlineData.data, 'base64')); ok = true; console.log(name, 'made');
        } catch (e) { console.log(name, 'error', e.message); }
      }
    }
    if (fs.existsSync(raw)) await sharp(raw).resize(256, 256, { fit: 'cover' }).webp({ quality: 84 }).toFile(path.join(PUB, `${name}.webp`));
  }
}
await Promise.all([worker(), worker(), worker(), worker()]);
