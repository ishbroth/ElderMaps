// Paints the ground and road textures of a style, seen from straight above, each a flat square that tiles: node _tools/gen-ground-tex.mjs <style> [name ...]
//   -> _data/ground/<style>/<name>.png (as painted) and public/ground/<style>/<name>.webp (cropped square, made to tile by blending its edges, 512 px)
// The names: grass scrub earth sand forest water deepwater road plaza roofA roofB roofC lot. Needs GEMINI_API_KEY in .env.local
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const src = fs.readFileSync(path.join(ROOT, '_tools', 'gen-house-batch.mjs'), 'utf8');
const STYLES = new Function('return ' + src.slice(src.indexOf('const STYLES = {') + 'const STYLES = '.length, src.indexOf('\n};', src.indexOf('const STYLES = {')) + 2))();
const [style, ...only] = process.argv.slice(2);
if (!KEY || !STYLES[style]) { console.log('usage: <style> [name ...]'); process.exit(1); }

/** The colours and materials of a style, for the ground (not its furnishings: the long descriptions made the painter put rugs and pots on the ground). */
const PALETTE = {
  hlaalu: 'sun-baked coastal trading-town colours: warm sandy cream, pale plaster, terracotta clay and weathered timber',
  nordic: 'cold northern colours: dark weathered timber, grey rough stone, peat-brown earth, frosted green-grey, iron',
  breton: 'High Rock colours: cool grey fieldstone, slate blue-grey, dark oak, damp deep green, muted heraldic blue and red',
  imperial: 'imperial colours: pale cut stone, warm marble cream, dark red clay tile, ochre, restrained gold',
  argonian: 'swamp colours: dark wet mud, olive and murky green, rotting timber, reed straw, dull teal',
  redguard: 'desert colours: bleached white and sand plaster, hot golden sandstone, deep blue and gold tile accents, dry khaki',
  khajiit: 'Elsweyr colours: eroded layered saffron-orange and rose sandstone, dusty gold, deep purple and teal silk accents',
  telvanni: 'fungal colours: pale cream, lavender and purple-grey organic surfaces, soft ochre, dusky mauve, damp spore-green',
  redoran: 'volcanic ash colours: dark red-brown chitin and mudbrick, black basalt, rust, ash grey, dull ember orange',
  velothi: 'ashland colours: dull ochre-grey and brown stone, dry cracked earth, dust, muted bronze',
  bosmer: 'forest colours: living wood brown, rich leaf greens, moss, woven branch tan, dappled dark green',
  altmer: 'Summerset colours: pale gold-white marble, ivory, soft sea-green, gilded highlights, light sky blue',
  oblivion: 'Shivering Isles colours: twisted gnarled bark and melted-wax shapes, split between bright amber-gold and deep violet-purple, uncanny greens',
  dwarven: 'ancient Dwemer ruin colours: weathered bronze and brass, verdigris green patina, dark basalt-grey stone, soot and steam stains, a little amber glow, everything geometric, old and worn',
  orcish: 'stronghold colours: heavy rough dark stone, black iron, bone-white, dull brown hide, ember-red glow',
};
const WHAT = {
  grass: 'a lush hand-painted meadow seen from above: clumps of grass in several greens with tiny wildflowers, patches of clover, a few fallen leaves, dappled light, rich and varied like a high-end video game terrain texture',
  scrub: 'dry scrubland from above: tufts of golden dry grass, low grey-green shrubs, pebbles and cracked pale soil, varied and organic',
  earth: 'packed dirt from above: warm brown soil with pebbles, wheel-rut hints, scattered small stones, a few dry leaves and weeds, richly varied',
  sand: 'fine beach sand with soft ripples and a few shell flecks',
  forest: 'the top of a wood seen from above: a dense carpet of tree canopies of many sizes and greens, with dark gaps between them',
  water: 'shallow clear coastal water seen from above, gentle ripples, light caustics, a hint of sand beneath, turquoise',
  deepwater: 'deep sea water seen from above, dark blue-green swells and small wave crests, no shore',
  road: 'a cobblestone street seen from directly above, like a game aerial: hundreds of individual rounded cobbles and setts laid in arcs, each stone a slightly different grey-tan-brown, dark mortar and moss between them, worn smooth in the middle, running left to right, with a raised kerb of larger stones along both long edges',
  plaza: 'a pavement of irregular flagstones and cobbles seen from above, worn, with moss and weeds in the joints, each stone different, rich hand-painted detail',
  roofA: 'a roof seen from directly above in a stylised video-game aerial: densely overlapping curved terracotta clay tiles in many slightly different orange, red and brown shades, some mossy, a few cracked or missing, soot stains, hand-painted detail',
  roofB: 'a flat rooftop terrace seen from directly above in a stylised video-game aerial: patched plaster and sun-baked clay, mottled cream and ochre with dark stains and cracks, a low parapet rim around the edge, a few small patches of repair, rich painterly detail',
  roofC: 'a roof seen from directly above in a stylised video-game aerial: overlapping weathered wooden shingles or slate in many shades of brown and grey with moss patches, uneven rows, rich hand-painted detail',
  lot: 'a paved yard or market lot: cracked packed stone and plaster, oil stains, a few painted lines worn nearly away',
};
const ids = only.length ? only : Object.keys(WHAT);
const out = path.join(ROOT, '_data', 'ground', style); fs.mkdirSync(out, { recursive: true });
const pub = path.join(ROOT, 'public', 'ground', style); fs.mkdirSync(pub, { recursive: true });

/** Makes a picture tile: the picture is wrapped by half its size and the seam blended across with a soft mask, so its edges meet. */
async function seamless(buf) {
  const S = 512;
  const base = await sharp(buf).resize(S, S, { fit: 'cover' }).raw().toBuffer({ resolveWithObject: true });
  const { data, info } = base; const ch = info.channels;
  const shifted = Buffer.alloc(data.length);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const sx = (x + S / 2) % S, sy = (y + S / 2) % S; for (let c = 0; c < ch; c++) shifted[(y * S + x) * ch + c] = data[(sy * S + sx) * ch + c]; }
  // the middle of the original is clean, the middle of the shifted copy is the original's seams: blend the original in the middle, the shifted copy toward the edges
  const outBuf = Buffer.alloc(data.length);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const wx = Math.min(x, S - 1 - x) / (S / 2), wy = Math.min(y, S - 1 - y) / (S / 2);
    const w = Math.min(1, Math.min(wx, wy) * 2.2);           // 0 at the edges, 1 well inside
    for (let c = 0; c < ch; c++) outBuf[(y * S + x) * ch + c] = Math.round(data[(y * S + x) * ch + c] * w + shifted[(y * S + x) * ch + c] * (1 - w));
  }
  return sharp(outBuf, { raw: { width: S, height: S, channels: ch } }).webp({ quality: 88 }).toBuffer();
}

for (const id of ids) {
  const file = path.join(out, `${id}.png`);
  if (!fs.existsSync(file) || process.env.REDO) {
    const prompt = `A flat, square, seamless-looking TEXTURE SWATCH for a fantasy map, seen from DIRECTLY ABOVE (a perfectly top-down orthographic view, no perspective, no horizon, no sky): ${WHAT[id]}. The colours and materials: ${PALETTE[style] ?? STYLES[style].split(":")[1] ?? style}. Realistic painted video-game ground texture with rich detail and even lighting from above, NO shadows cast by objects, NO objects standing up, NO furniture, NO rugs, NO pots, NO circles or round tables, NO floor plans, NO architecture drawn into it, NO people, NO text, NO border, filling the whole picture edge to edge with an even texture that has no strong focal point.`;
    let done = false;
    for (let attempt = 0; attempt < 3 && !done; attempt++) {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseModalities: ['IMAGE'] } }) });
      const j = await r.json();
      const img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
      if (!img) { console.log(id, 'no image, retrying'); continue; }
      fs.writeFileSync(file, Buffer.from(img.inlineData.data, 'base64')); done = true; console.log('painted', style, id);
    }
  }
  if (fs.existsSync(file)) fs.writeFileSync(path.join(pub, `${id}.webp`), await seamless(fs.readFileSync(file)));
}
