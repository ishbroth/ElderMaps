// Paints a whole neighbourhood guide in ONE image-model call (so there are no squares to disagree on tint or building size), at the model's largest output size.
//   node _tools/atlas-ai-whole.mjs <guide.png> <out.png> <style> [size=4K]        BG='#86bfcb' for a picture with a sea in it
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { TOWN } from './atlas-styles.mjs';
import { VARIETY } from './atlas-variety.mjs';
import { GROUND } from './atlas-ground.mjs';
import { DETAIL, MARKETS, PIERS_SHIPS, ROOFS, SHIP_SCALE, WALLS, SKYLINE_LOOK } from './atlas-detail.mjs';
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
// a district inside another people's city: its ground and roads are drawn in the city's colours before anyone paints them
const flat = await sharp(guideF).flatten({ background: process.env.BG || '#dccb9f' }).removeAlpha().raw().toBuffer();
// (CITY_GUIDE: the same guide drawn again with the city's colours, so it differs from the plain one only where there is ground or road; taken wherever this guide still shows the plain)
if (process.env.CITY_GUIDE && fs.existsSync(process.env.CITY_GUIDE)) {
  const plainF = guideF.replace(/(pier-guide|guide-shore)\.png$/, 'guide.png');
  const read = async (f) => sharp(f).flatten({ background: process.env.BG || '#dccb9f' }).resize(W, H, { fit: 'fill' }).removeAlpha().raw().toBuffer();
  const plain = await read(plainF), city = await read(process.env.CITY_GUIDE);
  const off = (a, b, i) => Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
  let n = 0; for (let i = 0; i < flat.length; i += 3) if (off(plain, city, i) > 8 && off(flat, plain, i) < 8) { flat[i] = city[i]; flat[i + 1] = city[i + 1]; flat[i + 2] = city[i + 2]; n++; }
  console.log('city ground and roads drawn over', ((300 * n) / flat.length).toFixed(0) + '% of the guide');
}
// THE CITY'S GREENERY: the guide draws every park bright green, and the painter then paints an ordinary lawn; where the city's land is dry, its parks are drawn dry
{
  const lawn = GROUND[process.env.CITY]?.lawn;
  if (lawn) {
    const from = [[0xa3, 0xc5, 0x6f], [0x86, 0xad, 0x5c]], to = lawn.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
    for (let i = 0; i < flat.length; i += 3) for (let k = 0; k < 2; k++) if (Math.abs(flat[i] - from[k][0]) + Math.abs(flat[i + 1] - from[k][1]) + Math.abs(flat[i + 2] - from[k][2]) < 30) { flat[i] = to[k][0]; flat[i + 1] = to[k][1]; flat[i + 2] = to[k][2]; break; }
  }
}
const guide = await sharp(flat, { raw: { width: W, height: H, channels: 3 } }).resize(shape[0] === '1:1' ? SIDE : GW, shape[0] === '1:1' ? SIDE : GH, { fit: 'fill' }).png().toBuffer();
// NO PICTURES OF ROOMS OR OF FINISHED MAPS ARE SHOWN AS STYLE PICTURES: shown a finished map, the painter pasted its blocks and street plan into new squares; shown rooms, it painted soft, plain houses
// with the rooms' beams on them. The style is told in words alone: what a town of that people looks like (atlas-styles.mjs). Settled Dec 27 on the Balmora Downtown.
const example = null;
const refs = [];
// a district inside another people's city keeps the city's ground and climate: its style is told of its buildings only, with everything about the ground and weather taken out
const DIFFERENT = (process.env.NEIGHBOURS ?? '').includes('|other') || !!process.env.EXTRA_OTHER || (!!process.env.CITY && process.env.CITY !== style);
const buildingsOnly = (t) => (DIFFERENT ? t.split(/(?<=[;,.])\s+/).filter((c) => !/snow|frost|\bice\b|sand|\bash\b|lava|swamp|\bmud\b|road|\blane|lawn|hedge|meadow|grass|packed earth|channel|mangrove|marsh flower|pines/i.test(c)).join(' ') : t);
const prompt = `The FIRST picture is an exact top-down map guide of a whole neighbourhood of a fantasy city, seen a little from the side: roads, lawns, trees and tall rounded buildings with lit and shaded walls and roofs. Repaint the WHOLE picture EXACTLY: every road, building, tree, lawn and plaza stays precisely where it is, with the same outline, size and height; add nothing, remove nothing, keep all the empty ground empty, keep every TALL building of the guide TALL (a tower in the guide is a tower just as high in the painting, never a low house), and keep every building the same size relative to the others across the whole picture (a building at the edge is as big as the same building would be in the middle; the scale does not change anywhere). One single, consistent painting with the same light, the same colour grade and the same level of detail everywhere, from edge to edge. Paint the whole town in this architecture: ${buildingsOnly(TOWN[style] ?? '')}${VARIETY[style] ? ` VARIETY: about 15% of the buildings, scattered here and there and never in a row or a pattern, are NOT the main building type but other kinds of building that belong to the very same style, keeping the footprint, height and place the guide gives them: ${VARIETY[style]}. Every neighbourhood must show several of these, so that not every roof and wall looks the same.` : ''} Highly realistic, richly detailed painting, like the finest concept art of a great fantasy role-playing game: true materials with their grain, weathering and wear, crisp clean edges, real depth and cast shadows, fine detail on every wall and roof. NOT cartoonish, NOT soft, smooth or toy-like, and not a photograph. ROOFS WITH LIFE: from above the roofs are most of what is seen, so give many of them life (a plain one here and there is fine), in this people's own materials: laundry lines, potted plants, loungers, little tables and chairs, and here and there an awning, set out on the flat roofs, terraces and yards (on steep or curved roofs, what suits them). The roads are worn stone, painted stone by stone; the ground is the city's own earth. EVEN DAYLIGHT (strict): the same brightness and the same colour in every part of the picture, with short shadows falling toward the lower right. NO sun, sunrise, sunburst, glare, glow or golden haze anywhere, and no corner or side brighter or warmer than the rest (least of all the upper left): this picture is laid edge to edge with its neighbours. The picture fills the whole square, with no text, no border, no people, no vehicles, no UI.`;
// thinly built country (atlas-paint.mjs leaves a mark beside the guide; the shore and pier guides are made from it, so the mark is looked for under the plain guide's name too)
// once in a great while (about one thin square in fifteen, the same ones every time) a fair is pitched on the open ground
const fair = [...path.basename(guideF).replace(/-(guide|guide-shore|pier-guide)\.png$/, '')].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % 15 === 0 ? ' On ONE open field, away from the homes, a small travelling carnival or fair is pitched: striped tents, pennants and a few wooden rides and stalls.' : '';
const thinText = [guideF, guideF.replace(/-(guide-shore|pier-guide)\.png$/, '-guide.png')].some((f) => fs.existsSync(f + '.thin')) ? ' THINLY SETTLED COUNTRY: this is farmland and open ground with scattered homes. The houses in the guide are ordinary homes drawn at their true size for this picture: paint each one as ONE small home no bigger than it is drawn, and judge the size of everything else by them. The patches of broken rows are crop fields: paint them as rich living farmland (furrows, grain, vegetables, hedgerows, fences, haystacks), every part of the ground painted with texture. The fields, meadows and bare ground stay OPEN LAND: paint them as fields, meadow, crops, woods and rocks, forest or marsh, or here and there as a grand park with paths and a fountain, or old weathered ruins.' + fair + ' NEVER carpet them with buildings: put no house, tower, hall, tree-house or other building where the guide shows none.' : '';
// vacant blocks of a built-up square, drawn in the guide as fields, gardens, ruins (atlas-paint.mjs leaves a mark): said only then, so no other painting's wording changes
const openText = [guideF, guideF.replace(/-(guide-shore|pier-guide)\.png$/, '-guide.png')].some((f) => fs.existsSync(f + '.open')) ? ' VACANT BLOCKS: a few blocks of the guide hold no houses, only crop rows, groves, a garden with a pond, meadow, low broken walls among weeds, or a little fair of tents. Paint each one as exactly that, richly and in the same hand as the rest, and keep it that: NEVER put a house, hall or tower on it.' : '';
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
const joinText = neighText.length ? ` After the guide come ${neighText.length} more pictures: ${neighText.join('; ')}. Where their painting is softer or plainer than asked above, the realism and detail asked above win. Match them at the shared border: the same colour grade and brightness, the same light, the same cobblestone, roof and wall materials and the same size of buildings and trees, so the two pictures laid side by side look like ONE continuous town; do not copy their roads or buildings, only their look. The plain light-grey areas in those pictures are empty (not ground and not water): ignore them, and paint water ONLY where the guide of THIS picture shows water. Those narrow pictures are for LOOKING ONLY: never draw one of them, or any slice of it, inside your picture, and never a dividing line, border or frame; the guide of THIS picture fills your whole picture from edge to edge.` : '';
// THE CITY CHANGES DISTRICT: the land and everything laid on it runs on unchanged; only the buildings change to this district's own people
const districtText = others || process.env.EXTRA_OTHER ? ' DISTRICTS (this overrides any instruction above about matching materials or kinds of buildings from another painting): one city, several peoples. A painting marked as ANOTHER PEOPLE, or one of this city whose buildings are unlike the style pictures, is a different district. Continue its LAND exactly across the border: the same terrain, ground colour, road and pavement surfaces, plazas, quays, water, trees, light and colour grade, so the infrastructure is one. The GROUND and the CLIMATE belong to the CITY, not to the people who live in this district: paint the ground, lawns, trees, paving and season exactly as the other painting of this city has them, even where the homeland of this people differs (so NO snow, sand, ash, lava, swamp or giant fungus on the ground unless that painting has it). Do NOT copy its buildings, roofs, walls or ornaments: every building in THIS picture is built in the architecture described above, from edge to edge.' : '';
// WATER: any water the guide has (sea, bay, lake, river, canal, harbour) stays water, in its place and shape; a note for one cell (NOTE) says which water it is
const waterText = ' WATER: wherever the guide shows water of any kind (sea, bay, harbour, lake, river, canal, pond), paint it as real, clear, open WATER exactly in that place and shape, with a water surface (gentle ripples, reflections, deeper blue-green colour), never as sand, ground, pavement or grass, and keep its quays, piers, bridges and embankments at its edge. NO TALL BUILDING AT THE WATER: a tower, great hall or any big structure stands wholly on dry land, set back from the shore by at least its own height and width; along the water\'s edge build only low, small houses, sheds and quays, and nothing big may rise or reach over the water.' + (process.env.NOTE ? ' ' + process.env.NOTE : '');
// DETAIL, piers and whole ships, and the small life on the roofs of the style (see atlas-detail.mjs); then the note for this one cell, if any
// STREET LIFE (added after everything else; nothing above it changes): tiny market stalls, carts, wells and washing places, only on open ground, never on water, piers, lawns, main roadways or over a building
const marketText = process.env.NOMARKETS || !MARKETS[style] ? '' : ` STREET LIFE: in the squares, plazas, market places and wide pavements of the guide (only there, and only where there is open paved ground) paint a few tiny everyday scenes of this style, such as ${MARKETS[style]}, with a few benches in the squares and at the edges of parks; keep them SMALL (a stall is about the size of a cart, a person-sized detail seen from above), sparse and not crowded, and leave the streets, buildings, water, piers, shorelines and parks exactly as the guide shows: nothing may cover a road, a building, a pier or the water, and nothing here may change any rule above.`;
const roofText = ROOFS[style] ? ` ROOFTOP LIFE: on about half of the flat roofs, terraces and rooftop yards paint small everyday details: laundry lines, potted plants, loungers, tables and chairs, an awning here and there, and things of this style such as ${ROOFS[style]}, small and in keeping with the building, never covering the architecture.` : '';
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
const creepText = creep.length && !(process.env.MARKS && fs.existsSync(process.env.MARKS) && JSON.parse(fs.readFileSync(process.env.MARKS, 'utf8')).some((m) => m.creep)) ? ` NEIGHBOURS CREEPING IN: this changes ONLY THE STYLE of a few buildings the guide already shows. It never adds a building, a street or anything else.` +
  creep.map((c, i) => {
    const edge = c.at.join(' and ').toUpperCase() + (c.at.length > 1 ? ' edges' : ' edge'), mine = i === 0 && c.s === (process.env.CREEP ?? '').split(':')[0];
    return ` Near the ${edge}: take ${mine ? "about 5 to 10 percent" : `about ${share} percent`} of the buildings, chosen here and there among the blocks already standing near that edge (never as a new row along the edge of the picture), and give them the architecture of ${mine ? "this city's own people" : 'the neighbouring people'}: ${looks(c.s)} If the guide shows no building near that edge, change nothing there.`;
  }).join('') +
  ` Each restyled building keeps exactly the footprint, size and place the guide gives it. ONLY ITS WALLS AND ROOF CHANGE: the ground, paving, roads and plants around it stay exactly as everywhere else in this picture (no giant mushrooms, groves or other ground of the neighbour beside it). Every other building is this district's own style, and none in the far half of the picture is restyled for a neighbour.` : '';
// THE CITY'S GROUND: CITY = the style of the city's own people, GROUND = a finished picture of it (render-worker.mjs)
const home = process.env.CITY && STYLES[process.env.CITY] && process.env.CITY !== style ? process.env.CITY : null;
// (what that people's ground is like: the words about ground and climate in its style, else warm dry earth and pale stone)
const groundWords = (s) => GROUND[s]?.words ?? 'natural ground and roads as that people lay them';
// (a district of the city's own people is told the same, in the same words: told nothing, it fell back on ordinary grass and trees)
const city = GROUND[process.env.CITY] ? process.env.CITY : null;
const greenText = city && GROUND[city].green ? ` WHAT GROWS HERE: ${GROUND[city].green}.` : '';
const sameText = !city || home ? '' : ` THE GROUND AND THE ROADS OF THIS CITY (the same in every one of its neighbourhoods, so that they run on into one another): ${GROUND[city].words}. PAVE EVERY ROAD, the widest highways and their ramps too, never leaving the guide's smooth cream road colour or its dashed lines.`;
const groundText = !home ? sameText + greenText : greenText + ` THE GROUND AND THE ROADS BELONG TO THE CITY (this overrides everything above and the STYLE EXAMPLE): this is a district inside a ${home.toUpperCase()} city. All ground, earth, yards, open land, streets, roads, pavements, plazas and quays are exactly those of the city's own people, as that people lay them: ${groundWords(home)}. The guide already draws the ground and the roads in the colours of the city: keep those colours. Never this district people's own ground or road surfaces, and no green meadow where the guide shows bare ground. PAVE EVERY ROAD, the widest highways and their ramps too, as real painted stonework: never leave the guide's smooth cream road colour or its dashed lines. Only the BUILDINGS are in this district's style.`;
// MARKS = buildings cut by the edge of the picture that must be built in another style, to match their other half (render-worker.mjs): their roofs are given that style's colour in the guide.
// (a natural roof colour, never a marker colour: what the painter leaves of it still looks like a roof)
const ROOF = { hlaalu: ['bright mustard yellow', '#e8c414'], dwarven: ['burnished brass', '#a8842c'], oblivion: ['dark blood red', '#5c1a1c'], breton: ['deep slate blue', '#3d567c'], nordic: ['dark timber brown', '#5d4128'], telvanni: ['dusky purple', '#6b4a7e'], redoran: ['rust brown', '#8a4b2c'], velothi: ['weathered grey-green', '#6d7d68'], bosmer: ['deep leaf green', '#46692f'], argonian: ['olive green', '#6f7a34'], imperial: ['warm terracotta red', '#b5573a'], altmer: ['pale mint green', '#b4ecc4'], khajiit: ['bright turquoise', '#1fb0a8'], redguard: ['rose pink', '#dc7f8c'], orcish: ['iron grey', '#4c4c50'] };
const marks = process.env.MARKS && fs.existsSync(process.env.MARKS) ? JSON.parse(fs.readFileSync(process.env.MARKS, 'utf8')).filter((m) => STYLES[m.s] && ROOF[m.s]) : [];
let marked = guide, keyText = '';
if (marks.length) {
  const gm = await sharp(guide).metadata();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${gm.width}" height="${gm.height}">` + marks.map((m) => `<polygon fill="${ROOF[m.s][1]}" fill-opacity="0.85" points="${m.pts.map(([x, y]) => (x * gm.width).toFixed(1) + ',' + (y * gm.height).toFixed(1)).join(' ')}"/>`).join('') + '</svg>';
  marked = await sharp(guide).composite([{ input: Buffer.from(svg) }]).png().toBuffer();
  keyText = ' BUILDINGS OF THE NEIGHBOURING PEOPLES (strict): a few buildings toward the edges of the guide MUST be built in the architecture of another people, so that districts run into one another. In the guide they are the ones with these roofs: ' + [...new Set(marks.map((m) => m.s))].map((s) => `${ROOF[s][0]} roofs = the ${s.toUpperCase()} style (${looks(s)})`).join(' ') + ' Keep each exactly in its footprint. The guide colour only marks them: paint them in that people\'s own natural colours and materials. Every one of them must be clearly of that other architecture. Only their walls and roofs change, never the ground round them. Every other building is in this district\'s own style.';
}
// (a very dense cell was sometimes handed back almost as the guide, only a few buildings painted)
const wholeText = ' REPAINT ALL OF IT: every building, roof, road and tree from corner to corner is painted in the new style, the densest blocks of small houses as fully as the rest. No part of your picture may still look like the flat plain guide with its smooth, plain box houses.';
// harbour wording only for what is really in this cell (the worker says which): told of warships and sailing ships, the painter made harbours for them on dry land
const onlyPiers = ' PIERS: the guide draws a few small timber piers: paint each exactly where, and as small as, the guide draws it, on the water only; add NO other pier, dock, basin or marina, and NO boat or ship.';
const noPiers = ' There is no pier, dock, boat or ship anywhere in this picture.';
const harbourText = process.env.NOSHIPS ? noShips + noWater : process.env.NOPIERS ? noWater + noPiers : process.env.NOHULLS ? noWater + onlyPiers : noWater + SHIP_SCALE;
const shipsText = process.env.NOSHIPS || process.env.NOPIERS || process.env.NOHULLS ? '' : PIERS_SHIPS + SHIP_SCALE;
// the house blocks of a residential district, drawn in the guide as one long building each (atlas-paint.mjs)
const massText = ' BLOCK MASSES (strict, the most important thing about this district): the guide draws large PLAIN SHAPES of one colour each, each standing for one whole block of small houses. They are not flat roofs and not finished shapes: the colour of a shape is only the colour of its MAIN roof, and its wings, towers and outbuildings take other roof materials. On EACH of them design ONE distinct, richly detailed building or walled compound of this people that fills that same ground: a main body with wings, roofs at different heights, a tower or dome or courtyard where this people would have one, doors, windows and chimneys. No two neighbouring ones alike. Many shapes have RAISED PARTS standing on them (drawn taller, with ridged roofs): they are that one building\'s great hall, wings and towers. Keep their places and heights and let each arrangement suggest a building of its own, with the same invention as the great buildings of a downtown. NEVER break one into many separate little houses, never leave one as a plain pale slab or a single long shed, and never spread it over a street.';
const rowText = process.env.MASSES && process.env.ROWS ? massText : process.env.ROWS ? ' HOUSE BLOCKS (strict, the most important thing about this district): the guide draws many LONG buildings. Each long building is ONE single building: a row of dwellings sharing walls, a terrace of town houses, a longhouse, a range of joined huts, whichever way this people builds it, under one continuous roof or a run of joined roofs, with several doors along it. NEVER break a long building into separate houses with gaps, yards or paths between them.' : '';
// (the Dwemer kept coming back as plain boxes where a whole block was one shape: each shape is named a kind of Dwemer work)
const dwemerText = style === 'dwarven' ? ' EVERY SHAPE IS UNMISTAKABLY DWEMER (strict, in the quietest residential blocks as much as anywhere): give each its own kind, and never the same kind to two that touch: a great rotunda under a faceted golden-bronze dome; a stepped stone temple pyramid with a bronze door at the top of its stairs; a long vaulted forge-hall with a ribbed bronze roof; a roofless broken hall with rows of fallen columns; a sunken court with stairs going down and a channel of water; an inward-stepping tower over a walled terrace; a colonnade round a colossal stone guardian; a cluster of gate-houses joined by arched stone bridges. Deep carved key patterns, great bronze doors and heavy squared parapets on all of them. NEVER a plain flat-roofed box, and nothing that could pass for an adobe, ash-stone or modern house.' : '';
// THE DETAIL OF THE CORONADO PAINTING, FOR EVERY PEOPLE (the owner's benchmark): big buildings made of several parts round a yard, with small lived-in things to be seen on and round them
const HOMESTEAD = {
 "nordic": "a walled homestead: a hall with a steep gable, lower wings set at angles to it, dormers, carved dragon-head ridge ends, stone chimneys, a yard with woodpiles, drying racks, carts, barrels and a well; mostly thatch in slightly different shades, layered and broken by cross gables, dormers and chimneys, never a large smooth sheet, with dark shingle on a hall or tower here and there",
 "breton": "a manor or inn court: crossed gables, turrets, dormers, clustered chimneys, timber-framed galleries, a garden with herb beds, a well and washing lines",
 "imperial": "a villa round an atrium: tiled roofs at several heights, a loggia, a small dome or lantern, fountains, clipped trees, jars and awnings",
 "redguard": "a courtyard house: flat terraces with railings and stairs, domes, wind-towers, coloured awnings, carpets, jars, palms and a tiled pool",
 "khajiit": "a caravan house: curved roofs and roof terraces, bright tents and awnings, cushions, jars, drying herbs and sugar cane, lanterns and a market corner in the yard",
 "hlaalu": "a trading house: flat terraces, small domes and vaults, awnings, roof gardens, stairs, crates and carts",
 "redoran": "a family hold: overlapping shell-domes of several sizes, ribbed arches, low watch turrets, a training yard with racks and banners",
 "telvanni": "a grown cluster: mushroom caps of several sizes and colours, root walkways, round windows, spore lamps, little fungus gardens",
 "velothi": "a shrine-house: stepped stone blocks with sloped walls, small towers, prayer terraces, braziers, banners and an ancestor court",
 "bosmer": "a grove dwelling: living-wood roofs of leaf and bark at several levels, rope bridges, platforms, hanging lanterns, drying hides and garden plots",
 "argonian": "a reed compound: woven and reed-thatched huts on stilts joined by plank decks, nets, canoes, drying racks and egg-baskets",
 "altmer": "a court of pale towers and wings: slender spires, glass domes, colonnades, mosaic courts, pools and flowering trees",
 "orcish": "a longhouse stronghold: spiked gables, hide and iron-banded roofs, forge with smoke, tusk posts, palisaded yard with ore carts and weapon racks",
 "oblivion": "a crooked compound: twisted spires, jagged roofs, chained braziers, odd statues and a yard of strange things",
 "dwarven": "a stone complex: stepped terraces, bronze domes of several sizes, vaulted halls, sunken courts, arched bridges, bronze pipes and fallen blocks"
};
const livedText = HOMESTEAD[style] ? ` EVERY HOUSE IS A LIVED-IN COMPOUND, NEVER ONE BIG PLAIN ROOF (strict, for houses and low buildings; towers and great halls keep their own form): make each from three to five parts of different heights and angles round a yard, court or terrace, filling the same ground the guide gives it. For this people it is ${HOMESTEAD[style]}. Paint many small things that can be told apart on the roofs and in the yards.` : '';
const parts = [{ text: rowText + livedText + dwemerText + prompt + thinText + openText + extraText + joinText + waterText + harbourText + ' ' + DETAIL + (WALLS[style] ? ` DETAILS OF THIS STYLE to choose among and mix differently from building to building (no one building needs them all): ${WALLS[style]}.` : '') + (SKYLINE_LOOK[style] ? ` RICHNESS OF THIS STYLE, as its great views show it: ${SKYLINE_LOOK[style]}.` : '') + ' VARY IT: walls, roofs and tower tops differ from building to building in material, shade and shape, always within this style; no two towers alike, and no block of roofs all one colour.' + ' ' + shipsText + roofText + marketText + districtText + creepText + groundText + keyText + wholeText }, { inlineData: { mimeType: 'image/png', data: marked.toString('base64') } }, ...refs.map((d) => ({ inlineData: { mimeType: 'image/png', data: d } })), ...extraRef, ...neighParts];
// (Argonian pools are allowed, but never at the cost of the map: a painting once flooded a whole edge of a downtown)
if (style === 'argonian') parts[0].text += ' STREETS COME FIRST, EVEN IN THE MARSH: every street, road and highway of the guide is painted as a dry road or plank causeway, unbroken, right to all four edges of the picture, and every building of the guide stands where it is. Dark water only where the guide has water, or as small pools inside a single block, yard or park. Never flood a street, a block of buildings, an edge or a corner: there is no lake, lagoon or swamp at the sides of this picture unless the guide has water there.';
// SKYLINE = the city's own rendered skyline in this style (seen from the ground): shown last, for the design of its buildings only
const cantonF = [guideF, guideF.replace(/-(guide-shore|pier-guide)\.png$/, '-guide.png')].map((f) => f + '.canton').find((f) => fs.existsSync(f)), violet = cantonF && fs.readFileSync(cantonF, 'utf8') === 'mark';
if (violet) parts[0].text += ' THE VIOLET BUILDINGS (strict): the few buildings the guide draws in bright violet are the great cantons of the city. Paint each as a Velothi canton like those of Vivec: a broad foot, sloping stone walls, terraces joined by ramps and bridges, an arched doorway, dark red banners and a dome or hall on top. Give each its own shade of stone (sandy, russet, sage, ochre, grey) and no two the same shape. NOTHING anywhere in your picture is violet or purple. Every other building stays as the guide draws it, varied within the style: do NOT turn any of them into a canton or a stepped pyramid. Add NO building, wall or compound anywhere the guide shows none: empty ground stays empty.';
else if ([guideF, guideF.replace(/-(guide-shore|pier-guide)\.png$/, '-guide.png')].some((f) => fs.existsSync(f + '.canton'))) parts[0].text += ' CANTONS (strict): every building the guide draws as a stack of stepped tiers with sloping walls is a great Velothi canton, like those of Vivec: keep its broad foot, its battered stone walls, every terrace, the arched doorway, the dark red banners and the dome, hall or stepped cap on top. Never paint it as a plain upright box or tower, and make no two cantons alike: vary their domes (verdigris, copper, bare stone), terrace awnings, shrines, stairs, ramps and bridges.';
parts[0].text += ' LIGHT: clear bright daylight. The ground stays as light as the guide draws it: never dark soil, never a gloomy picture. VARIETY WITHIN ONE PEOPLE (strict): no two neighbouring buildings are alike in roof shape, roof material or colour, height, or the things on their roofs and walls, yet every one is clearly of this same people, in one consistent set of materials and one light. NOTHING INVENTED: no town walls, gatehouses, towers or monuments where the guide shows no building; roads, parks and open ground stay open.';
const skylines = (process.env.SKYLINE ?? '').split('|').filter((f) => f && fs.existsSync(f));
if (skylines.length) {
  if (skylines.length > 1) parts[0].text += ` THE LAST ${skylines.length} PICTURES are views of cities of this style: blend their designs, and read "the last picture" below as all of them.`;
  parts[0].text += ' THE LAST PICTURE is a view of this same city from the ground, in this same style. Take from it the DESIGN of the buildings: the shapes of its towers and houses, their roofs, materials, weaving, timber and stonework, banners, lamps and carvings, and its richness of detail, and give those to the buildings of the guide (its tall towers to the tall buildings, its houses to the low ones). THE HOUSES MATTER AS MUCH AS THE TOWERS: every small house, shop and shed, out to the very edges and in the quietest residential blocks, carries the same character as that view (its roof shapes and ridge ornaments, its timber, stone or woven walls, its door and window frames, carvings, lamps and banners), scaled down to a house, so that nowhere does the town turn into plain, generic houses once the towers end. Take NOTHING else from it: not its viewpoint, sky, fog, rain, grey light, water, or where anything stands. Your picture stays a bright, clear map seen from above with the layout of the guide exactly. THESE PICTURES ARE A GUIDE, NOT A SET OF PARTS: never copy a tower, hall or house from them as it is. Invent NEW buildings in the same manner, each with its own height, outline, crown, windows and ornament, and no two alike. They give you no new buildings: put NO tower, landmark or house where the guide shows none, make none taller or wider than the guide draws it, and keep every roof and spire well inside the land, never standing up over the water or cut by the shore.';
  if (process.env.ROAD_SAMPLES && fs.existsSync(process.env.ROAD_SAMPLES)) parts.push({ text: 'THE NEXT PICTURE is a set of close-up samples cut from the finished painting of the middle of this same city, to show its ROADS AND GROUND. Paint the roads, paving and ground of your picture in exactly this material, colour and size of stone, so that the two run on into one another. Take NOTHING else from it: not its buildings, not its layout.' }, { inlineData: { mimeType: 'image/png', data: (await sharp(process.env.ROAD_SAMPLES).png().toBuffer()).toString('base64') } });
for (const f of skylines) parts.push({ inlineData: { mimeType: 'image/png', data: (await sharp(f).resize(1600, 1600, { fit: 'inside' }).png().toBuffer()).toString('base64') } });
}
// QUARTERS = a finished painting of this same cell (made the usual way): the cell is painted again as four quarters, each at the full size and with every rule above, and laid together: twice the detail
if (process.env.QUARTERS && fs.existsSync(process.env.QUARTERS)) {
  const FULL = SIDE * 2, PART = 0.56, q = Math.round(FULL * PART), gs = Math.round(SIDE * PART), bm = await sharp(process.env.QUARTERS).metadata(), bs = Math.round(bm.width * PART), ramp = q * 2 - FULL, laid = [];
  for (const [ix, iy, where] of [[0, 0, 'north-west'], [1, 0, 'north-east'], [0, 1, 'south-west'], [1, 1, 'south-east']]) {
    const piece = await sharp(marked).extract({ left: ix * (SIDE - gs), top: iy * (SIDE - gs), width: gs, height: gs }).resize(SIDE, SIDE).png().toBuffer();
    const base = await sharp(process.env.QUARTERS).extract({ left: ix * (bm.width - bs), top: iy * (bm.height - bs), width: bs, height: bs }).resize(2048, 2048).png().toBuffer();
    const p = parts.map((x, i) => (i === 1 ? { inlineData: { mimeType: 'image/png', data: piece.toString('base64') } } : { ...x }));
    p[0] = { text: parts[0].text + ' THIS TIME THE GUIDE IS ONLY THE ' + where.toUpperCase() + ' QUARTER of the neighbourhood, enlarged, so every building is drawn twice as large on your canvas. The VERY LAST picture is a finished painting of exactly this same quarter: keep every building, road, tree, pool, field and colour where and as it is there (same light and colour grade), and paint it again far more finely: individual thatch bundles, planks, woven walls, windows, doors, steps, railings, baskets and leaves, crisp and realistic, never soft or sketched. Add no new building and no new water.' };
    p.push({ inlineData: { mimeType: 'image/png', data: base.toString('base64') } });
    let got = null;
    for (let a = 1; a <= 4 && !got; a++) {
      try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: p }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '1:1', imageSize: size } } }), signal: AbortSignal.timeout(600000) });
        const body = await res.json(); const img = body.candidates?.[0]?.content?.parts?.find((x) => x.inlineData);
        if (img) got = Buffer.from(img.inlineData.data, 'base64'); else console.log('quarter', where, 'no picture', res.status);
      } catch (e) { console.log('quarter', where, String(e.message ?? e).slice(0, 80)); }
      if (!got) await new Promise((z) => setTimeout(z, 20000 * a));
    }
    if (!got) process.exit(75);
    fs.writeFileSync(outF.replace(/\.png$/, '-' + where + '.png'), got);
    // (soft edges where it lies over the quarters already down)
    const rgb = await sharp(got).resize(q, q, { fit: 'fill' }).removeAlpha().raw().toBuffer(), rgba = Buffer.alloc(q * q * 4);
    for (let y = 0; y < q; y++) for (let x = 0; x < q; x++) {
      const i = y * q + x, w = (ix ? Math.min(1, x / ramp) : 1) * (iy ? Math.min(1, y / ramp) : 1);
      rgb.copy(rgba, i * 4, i * 3, i * 3 + 3); rgba[i * 4 + 3] = Math.round(255 * w);
    }
    laid.push({ input: rgba, raw: { width: q, height: q, channels: 4 }, left: ix * (FULL - q), top: iy * (FULL - q) });
    console.log('quarter', where, 'painted');
  }
  await sharp({ create: { width: FULL, height: FULL, channels: 3, background: '#000' } }).composite(laid).png().toFile(outF);
  fs.copyFileSync(outF, process.env.QUARTERS.replace(/\.png$/, '-quarters.png'));
  console.log('four quarters laid together', FULL);
  process.exit(0);
}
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
