// Paints a whole neighbourhood guide in ONE image-model call (so there are no squares to disagree on tint or building size), at the model's largest output size.
//   node _tools/atlas-ai-whole.mjs <guide.png> <out.png> <style> [size=4K]        BG='#86bfcb' for a picture with a sea in it
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { TOWN } from './atlas-styles.mjs';
import { VARIETY } from './atlas-variety.mjs';
import { DETAIL, MARKETS, PIERS_SHIPS, ROOFS, SHIP_SCALE } from './atlas-detail.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY, model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const [guideF, outF, style = 'hlaalu', size = '4K'] = process.argv.slice(2);
const hsrc = fs.readFileSync(path.join(ROOT, '_tools', 'gen-house-batch.mjs'), 'utf8');
const STYLES = new Function('return ' + hsrc.slice(hsrc.indexOf('const STYLES = {') + 'const STYLES = '.length, hsrc.indexOf('\n};', hsrc.indexOf('const STYLES = {')) + 2))();
const meta = await sharp(guideF).metadata(), W = meta.width, H = meta.height;
const SIDE = size === '4K' ? 4096 : size === '2K' ? 2048 : 1024;
// (a square cell is sent as it always was; a cell that is not square is sent in the nearest of the shapes the model makes, its long side at the full size)
const RATIOS = [['1:1', 1], ['5:4', 1.25], ['4:3', 4 / 3], ['3:2', 1.5], ['16:9', 16 / 9], ['21:9', 21 / 9]];
const ratio = Math.max(W, H) / Math.min(W, H), shape = Math.abs(ratio - 1) < 0.04 ? RATIOS[0] : RATIOS.reduce((a, b) => (Math.abs(b[1] - ratio) < Math.abs(a[1] - ratio) ? b : a));
const GW = W >= H ? SIDE : Math.round(SIDE / shape[1]), GH = W >= H ? Math.round(SIDE / shape[1]) : SIDE;
const aspectOut = W >= H ? shape[0] : shape[0].split(':').reverse().join(':');
const guide = await sharp(guideF).flatten({ background: process.env.BG || '#dccb9f' }).resize(shape[0] === '1:1' ? SIDE : GW, shape[0] === '1:1' ? SIDE : GH, { fit: 'fill' }).png().toBuffer();
// EXAMPLE: a finished painting of a town of this same people. With one, the pictures of rooms are not sent (the painter pasted rooms into maps); without one (a people with no painted town yet) they are.
// NO FINISHED MAP IS EVER SHOWN AS A STYLE PICTURE: shown one (Dec 24 on), the painter pasted its blocks and street plan into new squares, even cut up and shuffled. Rooms of the style, as when it held the streets.
const example = null;
const refs = await Promise.all((example ? [] : ['living', 'hallway']).map(async (n) => (await sharp(path.join(ROOT, 'public', 'house', style, n + '.webp')).flatten({ background: '#202020' }).resize(640, 640, { fit: 'inside' }).png().toBuffer()).toString('base64')));
// a district inside another people's city keeps the city's ground and climate: its style is told of its buildings only, with everything about the ground and weather taken out
const DIFFERENT = (process.env.NEIGHBOURS ?? '').includes('|other') || !!process.env.EXTRA_OTHER;
const buildingsOnly = (t) => (DIFFERENT ? t.split(/(?<=[;,.])\s+/).filter((c) => !/snow|frost|\bice\b|sand|\bash\b|lava|swamp|\bmud\b|road|\blane|lawn|hedge|meadow|grass|packed earth|channel|mangrove|marsh flower|pines/i.test(c)).join(' ') : t);
const prompt = `The FIRST picture is an exact top-down map guide of a whole neighbourhood of a fantasy city, seen a little from the side: roads, lawns, trees and tall rounded buildings with lit and shaded walls and roofs. Repaint the WHOLE picture EXACTLY: every road, building, tree, lawn and plaza stays precisely where it is, with the same outline, size and height; add nothing, remove nothing, keep all the empty ground empty, and keep every building the same size relative to the others across the whole picture (a building at the edge is as big as the same building would be in the middle; the scale does not change anywhere). One single, consistent painting with the same light, the same colour grade and the same level of detail everywhere, from edge to edge. Paint it in the very style of ${example ? 'the STYLE EXAMPLE, the second picture (a finished town of the people who build' : 'the OTHER pictures (finished rooms of'} ${buildingsOnly(STYLES[style] ?? '')}), as if the whole town were built in that architecture: ${buildingsOnly(TOWN[style] ?? '')}${VARIETY[style] ? ` VARIETY: about 15% of the buildings, scattered here and there and never in a row or a pattern, are NOT the main building type but other kinds of building that belong to the very same style, keeping the footprint, height and place the guide gives them: ${VARIETY[style]}. Every neighbourhood must show several of these, so that not every roof and wall looks the same.` : ''} Rich painterly high-fantasy video game textures, warm soft lighting, but quasi-realistic and CARTOONY-SOFT with rounded edges, playful app-smooth shapes and only moderate detail (not photographic). The roads are painted worn cobblestone and flagstone with soft edges; the ground is the city's own earth. One consistent warm daylight from the upper left. The picture fills the whole square, with no text, no border, no people, no vehicles, no UI.`;
// thinly built country (atlas-paint.mjs leaves a mark beside the guide; the shore and pier guides are made from it, so the mark is looked for under the plain guide's name too)
// once in a great while (about one thin square in fifteen, the same ones every time) a fair is pitched on the open ground
const fair = [...path.basename(guideF).replace(/-(guide|guide-shore|pier-guide)\.png$/, '')].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % 15 === 0 ? ' On ONE open field, away from the homes, a small travelling carnival or fair is pitched: striped tents, pennants and a few wooden rides and stalls.' : '';
const thinText = [guideF, guideF.replace(/-(guide-shore|pier-guide)\.png$/, '-guide.png')].some((f) => fs.existsSync(f + '.thin')) ? ' THINLY SETTLED COUNTRY: this is farmland and open ground with scattered homes. The houses in the guide are ordinary homes drawn at their true size for this picture: paint each one as ONE small home no bigger than it is drawn, and judge the size of everything else by them. The patches of broken rows are crop fields: paint them as rich living farmland (furrows, grain, vegetables, hedgerows, fences, haystacks), every part of the ground painted with texture. The fields, meadows and bare ground stay OPEN LAND: paint them as fields, meadow, crops, woods and rocks, forest or marsh, or here and there as a grand park with paths and a fountain, or old weathered ruins.' + fair + ' NEVER carpet them with buildings: put no house, tower, hall, tree-house or other building where the guide shows none.' : '';
// Neighbours already painted (NEIGHBOURS="file:side,file:side", side = the side of THIS picture they touch: north, south, east or west): shown too, so the same tint, light, material and building size run on across the border
// and a person who owns both can pan from one to the other without a join.
const neigh = (process.env.NEIGHBOURS ?? '').split(',').filter(Boolean).map((x) => x.split('|'));
const neighParts = [], neighText = [];
let others = 0;
for (const [f, side, kin] of neigh) {
  if (!fs.existsSync(f)) continue;
  // (only the band along the shared border is shown, whoever they are: enough to carry the ground and materials across, too little to be copied as a layout.
  // A whole picture of the district next door was painted again in place of this one's own streets.)
  let src = sharp(f).flatten({ background: '#e4e4e4' });
  {
    const m = await sharp(f).metadata(), bw = Math.round(m.width * 0.16), bh = Math.round(m.height * 0.16);
    src = src.extract(side === 'south' ? { left: 0, top: 0, width: m.width, height: bh } : side === 'north' ? { left: 0, top: m.height - bh, width: m.width, height: bh } : side === 'east' ? { left: 0, top: 0, width: bw, height: m.height } : { left: m.width - bw, top: 0, width: bw, height: m.height });
  }
  const b = await src.resize(1024, 1024, { fit: 'inside' }).png().toBuffer();
  neighParts.push({ inlineData: { mimeType: 'image/png', data: b.toString('base64') } });
  if (kin === 'other') others++;
  neighText.push(`a narrow band, along the border, of the finished painting of the neighbourhood that lies to the ${side.toUpperCase()} of this one (it touches this picture's ${side} edge)${kin === 'other' ? ', the district of ANOTHER PEOPLE' : ''}`);
}
const joinText = neighText.length ? ` After the style pictures come ${neighText.length} more: ${neighText.join('; ')}. Match them EXACTLY at the shared border: the same colour grade and brightness, the same light, the same cobblestone, roof and wall materials and the same size of buildings and trees, so the two pictures laid side by side look like ONE continuous town; do not copy their roads or buildings, only their look. The plain light-grey areas in those pictures are empty (not ground and not water): ignore them, and paint water ONLY where the guide of THIS picture shows water.` : '';
// THE CITY CHANGES DISTRICT: the land and everything laid on it runs on unchanged; only the buildings change to this district's own people
const districtText = others || process.env.EXTRA_OTHER ? ' DISTRICTS (this overrides any instruction above about matching materials or kinds of buildings from another painting): one city, several peoples. A painting marked as ANOTHER PEOPLE, or one of this city whose buildings are unlike the style pictures, is a different district. Continue its LAND exactly across the border: the same terrain, ground colour, road and pavement surfaces, plazas, quays, water, trees, light and colour grade, so the infrastructure is one. The GROUND and the CLIMATE belong to the CITY, not to the people who live in this district: paint the ground, lawns, trees, paving and season exactly as the other painting of this city has them, even where the homeland of this people differs (so NO snow, sand, ash, lava, swamp or giant fungus on the ground unless that painting has it). Do NOT copy its buildings, roofs, walls or ornaments: every building in THIS picture is built in the style of ' + (example ? 'the STYLE EXAMPLE (the second picture)' : 'the style pictures (the first pictures after the guide)') + ', from edge to edge.' : '';
// WATER: any water the guide has (sea, bay, lake, river, canal, harbour) stays water, in its place and shape; a note for one cell (NOTE) says which water it is
const waterText = ' WATER: wherever the guide shows water of any kind (sea, bay, harbour, lake, river, canal, pond), paint it as real, clear, open WATER exactly in that place and shape, with a water surface (gentle ripples, reflections, deeper blue-green colour), never as sand, ground, pavement or grass, and keep its quays, piers, bridges and embankments at its edge.' + (process.env.NOTE ? ' ' + process.env.NOTE : '');
// DETAIL, piers and whole ships, and the small life on the roofs of the style (see atlas-detail.mjs); then the note for this one cell, if any
// STREET LIFE (added after everything else; nothing above it changes): tiny market stalls, carts, wells and washing places, only on open ground, never on water, piers, lawns, main roadways or over a building
const marketText = process.env.NOMARKETS || !MARKETS[style] ? '' : ` STREET LIFE: in the squares, plazas, market places and wide pavements of the guide (only there, and only where there is open paved ground) paint a few tiny everyday scenes of this style, such as ${MARKETS[style]}, with a few benches in the squares and at the edges of parks; keep them SMALL (a stall is about the size of a cart, a person-sized detail seen from above), sparse and not crowded, and leave the streets, buildings, water, piers, shorelines and parks exactly as the guide shows: nothing may cover a road, a building, a pier or the water, and nothing here may change any rule above.`;
const roofText = ROOFS[style] ? ` ROOFTOP LIFE: do not leave the roofs bare: on about a third of the flat roofs, terraces and rooftop yards paint small everyday details of this style, such as ${ROOFS[style]}, small and in keeping with the building, never covering the architecture.` : '';
const noWater = ' NO INVENTED WATER BODIES: do not add a harbour, bay, lake, wharf, dock, pier, boat or ship, and do not let the edge or a corner of the picture turn into water, anywhere the guide shows none (a flat open square, a park or a highway is NOT water). The water ends exactly where the guide\'s water ends: the shore does not move, and empty or sandy ground beside the water (an airfield, a yard, a beach) stays DRY LAND. Small ponds, park pools and canals between buildings are welcome.';
const noShips = ' There is NO harbour, dock, pier, boat or ship anywhere in this picture: all of it is city.';
// EXTRA_REF: an earlier painting of (part of) the same place, to keep its tone and motif (colour grade, materials, building shapes, roof detail)
const extraFiles = [];
// A finished picture shown for its look is cut into 4 x 4 squares: every square with water, a ship or a harbour in it is left out (its place taken by a dry one), and the rest are shuffled.
// The painter pasted such squares whole into new maps: harbours and ships on dry land, and street plans that were not the guide's.
const shownAs = async (f) => {
  const whole = await sharp(f).flatten({ background: '#e4e4e4' }).resize(1536, 1536, { fit: 'fill' }).removeAlpha().png().toBuffer();
  const squares = await Promise.all([...Array(16).keys()].map(async (n) => {
    const png = await sharp(whole).extract({ left: (n % 4) * 384, top: Math.floor(n / 4) * 384, width: 384, height: 384 }).png().toBuffer();
    const px = await sharp(png).resize(96, 96).raw().toBuffer();
    let wet = 0, bare = 0;
    for (let k = 0; k < px.length; k += 3) { const r = px[k], g = px[k + 1], b = px[k + 2]; if (b - r > 18 && b >= g * 0.8) wet++; else if (Math.abs(r - 228) < 4 && Math.abs(g - 228) < 4 && Math.abs(b - 228) < 4) bare++; }
    return { n, png, wet: wet / 9216, bare: bare / 9216 };
  }));
  let dry = squares.filter((q) => q.wet < 0.04 && q.bare < 0.25);
  if (!dry.length) dry = [...squares].sort((a, b) => a.wet + a.bare - b.wet - b.bare).slice(0, 4);
  const order = [9, 3, 14, 4, 12, 0, 7, 10, 2, 13, 5, 15, 6, 11, 1, 8];
  const laid = order.map((from, to) => ({ input: (dry.find((q) => q.n === from) ?? dry[to % dry.length]).png, left: (to % 4) * 384, top: Math.floor(to / 4) * 384 }));
  return { inlineData: { mimeType: 'image/png', data: (await sharp(whole).composite(laid).png().toBuffer()).toString('base64') } };
};
const extraRef = await Promise.all([...(example ? [example] : []), ...extraFiles].map(shownAs));
// (with two: the first is an earlier painting of THIS city, the second a finished painting of the same style in another city)
const exampleText = !example ? '' : ' THE STYLE EXAMPLE (the second picture) is a finished painting of another town of this same people: copy its kinds of buildings, materials, roofs, colours and manner of painting. Do NOT copy its layout, its streets, its blocks or how crowded it is: the layout, and the place and size of every building, come from the guide ALONE, and where the guide has open or empty land it stays open.'
  + (!extraFiles.length ? '' : process.env.EXTRA_OTHER ? ' The picture after it is this same city, in the district of ANOTHER PEOPLE: take from it only the ground, paving, water, light and colour grade, never its buildings or layout.' : ' The picture after it is an earlier painting of this same city: keep its tone, ground and light, and do not copy its layout.')
  + ' The plain light-grey areas in those pictures are empty (not ground and not water): ignore them.';
const extraText = example ? exampleText : extraRef.length === 0 ? '' : extraRef.length === 1
  ? ' After the style pictures comes one more: an EARLIER PAINTING (of this same city when it is its neighbourhood, else of the same style). Keep its TONE AND MOTIF exactly: the same colour grade and brightness, the same materials, the same kinds of buildings, towers, roots, mushrooms and glowing details, the same rooftop detail and the same way of drawing streets and trees. Do not copy its layout: draw the layout of the guide.'
  : ' After the style pictures come two more: the first is an EARLIER PAINTING of this same city (a neighbouring part of it), the second a finished painting of the same style in another city. Keep their TONE AND MOTIF exactly: the same colour grade and brightness, the same materials, the same kinds of buildings, towers, roots, mushrooms and glowing details, the same rooftop detail and the same way of drawing streets and trees, so that this picture reads as the same town as the first one and in the same hand as the second. Do not copy their layout: draw the layout of the guide. The plain light-grey areas in those pictures are empty (they are not ground and not water): ignore them, and paint water ONLY where the guide of THIS picture shows water.';
// CREEP = "style:side+side,..." : the peoples of the districts round this one, the city's own first (render-worker.mjs)
const creep = (process.env.CREEP ?? '').split(',').filter(Boolean).map((c) => { const [s, at] = c.split(':'); return { s, at: at.split('+') }; }).filter((c) => c.s !== style && STYLES[c.s]);
const looks = (s) => (TOWN[s] ?? STYLES[s]).split(/(?<=[;,.])\s+/).filter((c) => !/snow|frost|\bice\b|sand|\bash\b|lava|swamp|\bmud\b|water|canal|river|pool|stilt|quay|road|\blane|packed earth|channel|mangrove|marsh flower|pines/i.test(c)).slice(0, 4).join(' ').replace(/[;,.]$/, '') + '.';
const share = Math.min(5, Math.floor(10 / Math.max(1, creep.length - 1)));   // each other people, at its own border (all of them together no more than about a tenth)
// (creeping in means only this: a few of the buildings already standing near that edge are painted in the neighbour's style instead; nothing is added)
const creepText = creep.length ? ` NEIGHBOURS CREEPING IN: this changes ONLY THE STYLE of a few buildings the guide already shows. It never adds a building, a street or anything else.` +
  creep.map((c, i) => {
    const edge = c.at.join(' and ').toUpperCase() + (c.at.length > 1 ? ' edges' : ' edge'), mine = i === 0 && c.s === (process.env.CREEP ?? '').split(':')[0];
    return ` Near the ${edge}: take ${mine ? "about 5 to 10 percent" : `about ${share} percent`} of the buildings, chosen here and there among the blocks already standing near that edge (never as a new row along the edge of the picture), and give them the architecture of ${mine ? "this city's own people" : 'the neighbouring people'}: ${looks(c.s)} If the guide shows no building near that edge, change nothing there.`;
  }).join('') +
  ` Each restyled building keeps exactly the footprint, size and place the guide gives it. ONLY ITS WALLS AND ROOF CHANGE: the ground, paving, roads and plants around it stay exactly as everywhere else in this picture (no giant mushrooms, groves or other ground of the neighbour beside it). Every other building is this district's own style, and none in the far half of the picture is restyled for a neighbour.` : '';
// THE CITY'S GROUND: CITY = the style of the city's own people, GROUND = a finished picture of it (render-worker.mjs)
const home = process.env.CITY && STYLES[process.env.CITY] && process.env.CITY !== style ? process.env.CITY : null;
// (what that people's ground is like: the words about ground and climate in its style, else warm dry earth and pale stone)
const groundWords = (s) => ({"hlaalu":"sun-baked pale tan earth and sand, warm sandstone flagstone streets and broad roads laid in weathered tan cobbles, every stone large enough to see, each with its own edge, light and shadow, moss and sand in the joints, worn wheel tracks, raised stone kerbs, the widest highways cobbled just as richly as the lanes and never a flat cream or grey ribbon, sparse dry shrubs, no lawns","breton":"damp green grass, grey cobbled lanes and fieldstone paving, hedges","nordic":"cold hard earth and patches of snow, rough grey stone roads and timber boardwalks","dwarven":"bare rocky ground, fitted dark stone paving with brass inlay","imperial":"green verges, straight well-laid grey flagstone roads and paved plazas","oblivion":"scorched black and red rock, dark cracked basalt roads"})[s] ?? 'natural ground and roads exactly as the other painting of this city has them';
const groundText = !home ? '' : ` THE GROUND AND THE ROADS BELONG TO THE CITY (this overrides everything above and the STYLE EXAMPLE): this is a district inside a ${home.toUpperCase()} city. All ground, earth, yards, open land, streets, roads, pavements, plazas and quays are exactly those of the city's own people, as that people lay them: ${groundWords(home)}. Never this district people's own ground or road surfaces, and no green meadow where the guide shows bare ground. PAVE EVERY ROAD, the widest highways and their ramps too, as real painted stonework: never leave the guide's smooth cream road colour or its dashed lines. Only the BUILDINGS are in this district's style.`;
// MARKS = buildings cut by the edge of the picture that must be built in another style, to match their other half (render-worker.mjs): their roofs are given that style's colour in the guide.
// (a natural roof colour, never a marker colour: what the painter leaves of it still looks like a roof)
const ROOF = { hlaalu: ['warm ochre', '#c49a55'], dwarven: ['burnished brass', '#a8842c'], oblivion: ['dark blood red', '#5c1a1c'], breton: ['deep slate blue', '#3d567c'], nordic: ['dark timber brown', '#5d4128'], telvanni: ['dusky purple', '#6b4a7e'], redoran: ['rust brown', '#8a4b2c'], velothi: ['weathered grey-green', '#6d7d68'], bosmer: ['deep leaf green', '#46692f'], argonian: ['olive green', '#6f7a34'], imperial: ['crimson tile', '#a8382c'], altmer: ['pale gold', '#d8c070'], khajiit: ['sunset orange', '#cf6f2a'], redguard: ['sandstone', '#c7a675'], orcish: ['iron grey', '#4c4c50'] };
const marks = process.env.MARKS && fs.existsSync(process.env.MARKS) ? JSON.parse(fs.readFileSync(process.env.MARKS, 'utf8')).filter((m) => STYLES[m.s] && ROOF[m.s]) : [];
let marked = guide, keyText = '';
if (marks.length) {
  const gm = await sharp(guide).metadata();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${gm.width}" height="${gm.height}">` + marks.map((m) => `<polygon fill="${ROOF[m.s][1]}" fill-opacity="0.85" points="${m.pts.map(([x, y]) => (x * gm.width).toFixed(1) + ',' + (y * gm.height).toFixed(1)).join(' ')}"/>`).join('') + '</svg>';
  marked = await sharp(guide).composite([{ input: Buffer.from(svg) }]).png().toBuffer();
  keyText = ' BUILDINGS SHARED WITH THE NEXT DISTRICT (strict): a few buildings at the edges of the guide continue into the neighbouring district and MUST be built in its architecture, so that their two halves match. In the guide they are the ones with these roofs: ' + [...new Set(marks.map((m) => m.s))].map((s) => `${ROOF[s][0]} roofs = the ${s.toUpperCase()} style (${looks(s)})`).join(' ') + ' Keep each exactly in its footprint. Every other building that touches the edge is in this district\'s own style.';
}
// (a very dense cell was sometimes handed back almost as the guide, only a few buildings painted)
const wholeText = ' REPAINT ALL OF IT: every building, roof, road and tree from corner to corner is painted in the new style, the densest blocks of small houses as fully as the rest. No part of your picture may still look like the flat plain guide with its bright red-tiled and pale grey box houses.';
// harbour wording only for what is really in this cell (the worker says which): told of warships and sailing ships, the painter made harbours for them on dry land
const onlyPiers = ' PIERS: the guide draws a few small timber piers: paint each exactly where, and as small as, the guide draws it, on the water only; add NO other pier, dock, basin or marina, and NO boat or ship.';
const noPiers = ' There is no pier, dock, boat or ship anywhere in this picture.';
const harbourText = process.env.NOSHIPS ? noShips + noWater : process.env.NOPIERS ? noWater + noPiers : process.env.NOHULLS ? noWater + onlyPiers : noWater + SHIP_SCALE;
const shipsText = process.env.NOSHIPS || process.env.NOPIERS || process.env.NOHULLS ? '' : PIERS_SHIPS + SHIP_SCALE;
const parts = [{ text: prompt + thinText + extraText + joinText + waterText + harbourText + ' ' + DETAIL + ' ' + shipsText + roofText + marketText + districtText + creepText + groundText + keyText + wholeText }, { inlineData: { mimeType: 'image/png', data: marked.toString('base64') } }, ...refs.map((d) => ({ inlineData: { mimeType: 'image/png', data: d } })), ...extraRef, ...neighParts];
// (exit 75: Google is busy, over its rate limit or unreachable. Nothing is wrong with the neighbourhood, so the worker waits and asks again instead of counting it as a failed painting)
let r, j;
try {
  r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: aspectOut, imageSize: size } } }) });
  if (r.status === 429 || r.status >= 500) { console.log('busy', r.status, (await r.text()).slice(0, 300)); process.exit(75); }
  j = await r.json();
} catch (e) { console.log('busy', String(e.message ?? e).slice(0, 200)); process.exit(75); }
const img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
if (!img) { console.log('no image', JSON.stringify(j).slice(0, 300)); process.exit(1); }
const raw = Buffer.from(img.inlineData.data, 'base64'), m2 = await sharp(raw).metadata();
console.log('got', m2.width, 'x', m2.height);
await sharp(raw).resize(W, H, { fit: 'fill', kernel: 'lanczos3' }).png().toFile(outF);
console.log('wrote', outF, W, 'x', H);
