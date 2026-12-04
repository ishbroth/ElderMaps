// Paints every room of the house in a style, then cuts the magenta away and saves it for the game.
//   node _tools/gen-house-batch.mjs <style> [roomId ...]      -> _data/house/raw/<style>-<id>.png, public/house/<style>/<id>.webp
// Rooms are painted into the cutaway guide _data/house/template.png (see make-room-template.mjs), so every room has the same floor diamond and back walls. Needs GEMINI_API_KEY in .env.local
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const RAW = path.join(ROOT, '_data', 'house', 'raw');
fs.mkdirSync(RAW, { recursive: true });
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const STYLES = {
  nordic: 'a northern longhouse style: dark timber beams and planks, rough stone, animal furs, iron fittings, carved knotwork, warm firelight',
  imperial: 'an imperial city style: pale carved stone, red and gold banners, polished wood, marble floor, brass lamps, formal columns, rich dyed cloth',
  hlaalu: 'a Hlaalu house of the trading coast, the inside of a Balmora home: rounded plaster walls in warm cream and sand with exposed curved wooden beams and rib-like rafters, low stepped platforms and plank floors, woven reed mats and striped rugs, hanging paper-and-metal lanterns, painted ceramic pots, carved dark-wood furniture with curved legs, ledgers and strongboxes, warm lantern light',
  redoran: 'a Redoran house of the warrior families, the inside of a great domed shell like Ald-ruhn: a round low room with curved walls of dark red-brown chitin plates and mudbrick banded with ribs, thick woven mats, racks of chitin armour and weapons, deep red house banners, heavy low furniture of bone and dark wood, a few small round windows, warm ember light',
  telvanni: 'a Telvanni wizard-lord home grown inside a giant living mushroom: smooth bulbous organic walls in pale cream and purple-grey, veined and ridged like fungus, spiral stairs of fungal shelf, glowing bioluminescent mushroom lamps in blue and amber, hanging spore pods and drying herbs, alchemy glassware and strange specimens, furniture of woven fungal fibre and polished stone, soft eerie light',
  velothi: "a Velothi canton interior like Vivec and Molag Mar in Morrowind: vast smooth curved walls of dull ochre-grey and brown stone with long vertical ridged panels, tall narrow pointed arches, high angular vaulted ceilings, polished stone floors with simple inlaid bands, rows of bronze lamps and braziers, hanging red and gold banners, low rounded stone and bronze furniture with ancestor urns, water channels and a small pool running even indoors, calm amber light and deep shadow",
  breton: "a Breton keep-house of High Rock: grey fieldstone walls with pointed Gothic arches and stone tracery, dark oak beams, leaded diamond-pane windows, heraldic shields and banners, woven tapestries, iron candelabras and wall sconces, carved oak furniture with pointed-arch detail, a big stone fireplace, wool rugs on flagstones, cool misty light with warm candlelight",
  argonian: "an Argonian hist-tree home of Black Marsh: walls and floors of living wood and woven reed with mud-daub, stilted plank floors over dark water, hanging moss and vines, wood totems with feathers and bone, amber hist-sap lamps glowing, clay pots, hammocks and reed mats, low carved furniture, shell and bone trinkets, humid green light, dripping water",
  redguard: "a Redguard desert house of Hammerfell: sun-bleached white plaster and sandstone walls with horseshoe arches, painted tilework in blue and gold, carved wooden lattice screens, striped awnings and silk drapes, low cushioned divans, brass lanterns and oil lamps, curved scimitars and round shields on the wall, woven rugs, warm hard light through lattice",
  khajiit: "a Khajiit home of Elsweyr: eroded layered sandstone with crescent-moon and star motifs carved in, silk canopies and cushions in saffron, purple and teal, hanging pierced lanterns, jars of moon-sugar, low tables on woven carpets, carved crescent-moon wooden screens, ancient stepped ruin stones built into the walls, warm golden light",
  bosmer: "a Bosmer tree-home of Valenwood: walls, floors and furniture grown from living tree trunks and woven branches, carved leaf and vine patterns, rope-bound railings, bark and leaf thatch, hanging lanterns with a green glow, hides, feathers and bone ornaments, dappled green light, hanging herbs",
  altmer: "an Altmer house of Summerset Isle: pale gold-white marble and ivory walls with flowing curved lines, gilded filigree, tall slender arched windows, crystal and glass fittings, graceful carved furniture with golden inlay, silk drapes in white and gold, glowing crystal lamps, polished floors, soft sea light",
  oblivion: "a house of the Shivering Isles, the realm of Sheogorath, twisted by madness: walls that bend and lean like melted wax or gnarled bark, split between luminous amber-yellow (Mania) and dark crimson-black thorny (Dementia), amber and crimson stained glass, crooked beams, spiralling stairs, odd mismatched furniture, grinning masks, butterfly wings and strange fungus lamps, an unsettling whimsical light",
  orcish: "an Orcish stronghold longhouse: heavy rough stone and black iron plates, tusk and bone ornaments, hide banners, forge-red glow, massive crude carved furniture, weapon racks, animal skulls, smoke-blackened timber and fire pits",
  dwarven: "a Dwarven (Dwemer) hall: ancient aged bronze, brass and verdigris-green metal and dark stone, rectilinear geometric walls of riveted metal panels and fitted stone blocks with gear, cog and angular scroll motifs, heavy brass doors, tall angular arches, steam pipes and conduits, amber glowing lamps, polished dark stone floors with brass inlay, mechanical clockwork details, cool green-bronze light with warm amber glow",
};
const ROOMS = {
  entry: 'entrance hall with a big front door in one wall',
  stairs: 'stairwell room: a plain landing with an opening and a short stair going down in the floor',
  hallway: 'plain hallway with doorways in both walls',
  garden: 'indoor herb garden with raised beds of soil and a skylight',
  study: 'scriptorium: a quiet study with high windows',
  living: 'great hall: a large sitting hall with a wide hearth',
  dining: 'feast hall: a dining hall',
  kitchen: 'kitchen with a stone hearth and a window',
  bedroom: 'bedchamber with a window',
  laundry: 'washhouse with a drain in the floor and a window',
  bathroom: 'bathhouse with a stone floor and a drain',
  entertainment: "bard's hall: a hall with a small raised stage in a corner",
  game: 'tavern room with a wide window and a plain floor',
  workshop: 'forge room with a stone floor, a chimney and a high window',
};
const [style, ...only] = process.argv.slice(2);
if (!KEY || !STYLES[style]) { console.log('usage: <style> [roomId ...]'); process.exit(1); }
// NODOORS=1: the rooms again with solid walls (the game cuts its own doorway where a room joins another, in the style of the room), the old painting given as the reference so the look stays
const NODOORS = !!process.env.NODOORS;
const ids = only.length ? only : NODOORS ? Object.keys(ROOMS).filter((r) => !['entry', 'stairs', 'hallway'].includes(r)) : Object.keys(ROOMS);
const template = fs.readFileSync(path.join(ROOT, '_data', 'house', 'template.png')).toString('base64');

/** Magenta to transparent: how far a pixel is from the key colour decides how see-through it is. */
/** What the painter put outside the guide's shape (a skylight standing up over the walls, a swelling roof) is dropped: the guide, grown a little, is the mask. */
async function guideMask() {
  const { data, info } = await sharp(path.join(ROOT, '_data', 'house', 'template.png')).resize(1024, 820, { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const m = Buffer.alloc(info.width * info.height);
  for (let i = 0; i < m.length; i++) m[i] = Math.min(data[i * 4], data[i * 4 + 2]) - data[i * 4 + 1] > 120 ? 0 : 255;
  return sharp(m, { raw: { width: info.width, height: info.height, channels: 1 } }).blur(9).threshold(24).extractChannel(0).raw().toBuffer();
}
async function cut(buf) {
  const mask = process.env.NOMASK ? null : await guideMask();
  const { data, info } = await sharp(buf).resize(1024, 820, { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (mask) for (let i = 0; i < mask.length; i++) if (!mask[i]) { data[i * 4] = 255; data[i * 4 + 1] = 0; data[i * 4 + 2] = 255; }
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const mag = Math.min(r, b) - g; // magenta is high red, high blue, low green
    if (mag > 90) data[i + 3] = 0;
    else if (mag > 50) { data[i + 3] = Math.round(255 * (90 - mag) / 40); data[i] = Math.min(r, g + 40); data[i + 2] = Math.min(b, g + 40); }
  }
  return sharp(data, { raw: info }).resize(1024, 820, { fit: "fill" }).webp({ quality: 88, alphaQuality: 95 }).toBuffer();
}

const SOLID = ' IMPORTANT, THE WALLS ARE SOLID: the two back walls have NO doorway, NO archway, NO open door, NO gateway, NO passage and NO floor-length opening of any kind, and no door-shaped panel, because a doorway will be cut into the middle of each wall by the game later. Keep the lower two thirds of each back wall, and especially the middle third of each wall, plain continuous wall material only (no fireplace, window, shelf, alcove, niche, hanging, banner, curtain, lamp or carving there). Put windows high and small (their sill well above head height, never reaching the floor) and spaced toward the ends of the walls, and put the decoration high up and in the corners. The painting in the second reference picture is this same room as it was, WITH doorways: keep its architecture, materials, colours, floor, lighting and mood exactly, and only remove the doorways, arches and openings by closing them with the same wall material.';

async function one(id) {
  const out = path.join(ROOT, 'public', 'house', style, `${id}.webp`);
  // RECUT=1: the painting already made is cut again (no new picture is asked for)
  const have = path.join(RAW, `${style}-${id}.png`);
  if (process.env.RECUT && fs.existsSync(have)) { fs.writeFileSync(out, await cut(fs.readFileSync(have))); console.log('recut', style, id); return; }
  if (fs.existsSync(out) && !process.env.REDO) return;
  let prompt = `Keep this exact isometric cutaway silhouette (the floor diamond and the two back walls, the magenta stays flat magenta) and paint it as the inside of a ${process.env.ROOMTEXT || ROOMS[id]} in ${STYLES[style]}. Realistic high-fantasy video game render, rich detailed textures, soft warm light, painterly realism, no outline. The room is EMPTY: no furniture, no people, no rugs and nothing standing on the floor, only the architecture, wall finishes, floor material, windows and doors in the walls. Do not move or resize any edge of the shape. IMPORTANT: everything outside the room stays flat pure magenta (#FF00FF); never paint a background or fill the frame, the room is only the floor diamond and its two back walls.`;
  const oldRaw = NODOORS && !process.env.NOREF && fs.existsSync(path.join(RAW, `${style}-${id}.png`)) ? fs.readFileSync(path.join(RAW, `${style}-${id}.png`)).toString('base64') : null;
  if (NODOORS) { prompt = prompt.replace(', only the architecture, wall finishes, floor material, windows and doors in the walls', ', only the architecture, wall finishes and floor material, and a few high small windows') + SOLID; if (oldRaw) fs.writeFileSync(path.join(RAW, `${style}-${id}.before.png`), Buffer.from(oldRaw, 'base64')); }
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ inlineData: { mimeType: 'image/png', data: template } }, ...(oldRaw ? [{ inlineData: { mimeType: 'image/png', data: oldRaw } }] : []), { text: prompt }] }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'] } }) });
    const j = await r.json();
    const img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
    if (!img) { console.log(id, 'no image, retrying'); continue; }
    const raw = Buffer.from(img.inlineData.data, 'base64');
    fs.writeFileSync(path.join(RAW, `${style}-${id}.png`), raw);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, await cut(raw));
    console.log('wrote', style, id);
    return;
  }
  console.log('FAILED', style, id);
}
for (const id of ids) await one(id);
