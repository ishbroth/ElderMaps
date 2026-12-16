// Finds the shops, taverns and markets of a neighbourhood (4 to 6 of them, each with a free picture) and gives them Elder Scrolls names:
//   node _tools/build-hood-places.mjs <metro id> <hood id> [more hood ids ...]       -> adds them to public/data/hoodplaces/<metro id>.json
// Source: OpenStreetMap (an Overpass mirror) inside the neighbourhood's rectangle (public/atlas/hoods/<metro>.json). A place is KEPT only if a free picture can be found for it:
//   its own wikimedia_commons / wikidata tag, or a Wikimedia Commons photograph taken within 45 m of it. The picture is a link to the Commons file page (author and licence are on that page).
// Real names are replaced by lore names (The Meat Market, Ashlander General Goods...) unless the real name already sounds like the games.
import fs from 'node:fs';
import path from 'node:path';
import { loreNameFor } from './hood-names.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const [metro, ...hoodIds] = process.argv.slice(2);
const hoodsFile = path.join(ROOT, 'public', 'atlas', 'hoods', metro + '.json');
const hoods = JSON.parse(fs.readFileSync(hoodsFile, 'utf8')).hoods;
globalThis.__city = (JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'metros-index.json'), 'utf8')).find((m) => m.id === metro) ?? {}).name ?? '';
const OUT = path.join(ROOT, 'public', 'data', 'hoodplaces', metro + '.json'); fs.mkdirSync(path.dirname(OUT), { recursive: true });
const have = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : { metro, places: [] };
const UA = 'eldermaps-gazetteer/1.0 (map game; places with free pictures)';
const MIRRORS = ['https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hash = (s) => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };

// what each kind of real place becomes: the icon, the pool of lore names and of one-line descriptions
const CATS = {
  tavern: { pic: 'tavern', kind: 'town', names: ['The Drunken Guar', 'The Rusty Flagon', 'The Silent Skeever', 'The Gilded Tankard', 'The Sleeping Mudcrab', 'The Bent Antler', 'The Salty Argonian', 'The Laughing Nord', 'The Crooked Cliff Racer', 'The Frothy Flagon'], lore: ['Mead, sujamma and a fire that has not gone out in an age. The regulars swear the stools were here before the walls.', 'A low-beamed taproom where bards trade lies for coin and every corner has an ear.', 'Known for a stew nobody will name the meat of, and for a cellar nobody is allowed into.'] },
  inn: { pic: 'inn', kind: 'town', names: ['The Weary Wayfarer', 'The Gilded Pillow', 'Three Lanterns Rest', 'The Dragon\'s Rest Inn', 'The Moonlit Hearth', 'The Warm Bunk'], lore: ['Clean beds, hot bread and a landlady who knows every traveller\'s business by morning.', 'Weary journeyors trade stories by the fire, and the best room has a view of the road.'] },
  food: { pic: 'inn', kind: 'town', names: ['The Honeyed Hearth', 'The Mudcrab Kitchen', 'Saltrice Cookhouse', 'The Golden Ladle', 'The Wandering Spoon', 'The Cinnamon Kettle'], lore: ['A busy cookhouse of spiced stews and warm bread, loud from noon till the lamps are lit.', 'Fed more travellers than any guard post, and the cook still will not share the recipe.'] },
  market: { pic: 'market', kind: 'town', names: ['The Meat Market', 'The Bustling Bazaar', 'Shorefront Stalls', 'The Grain Hall', 'The Fishwife\'s Row', 'The Open Market'], lore: ['Stalls of fish, fruit and fat sausages under striped awnings, and bargains for anyone who can haggle.', 'The whole neighbourhood eats from here, and half of it gossips here.'] },
  goods: { pic: 'goods', kind: 'town', names: ['Ashlander General Goods', 'The Sensible Satchel', 'Dunmer Dry Goods', 'The Odds & Ends Emporium', 'Honest Hands Trading', 'The Tinker\'s Cupboard'], lore: ['Rope, lanterns, flour and nails, and a shopkeeper who has a use for everything.', 'If it is not on the shelf, it is in the back, and it will cost a little more.'] },
  pawn: { pic: 'goods', kind: 'town', names: ['The Pawned Crown', 'Fence & Sons', 'The Second Chance', 'Silver Tongue Pawn'], lore: ['Heirlooms, helms and the odd stolen candlestick, no questions asked, or at least none answered.'] },
  smith: { pic: 'weapons', kind: 'town', names: ['The Iron Anvil', 'Ebonheart Armaments', 'The Whetstone', 'Grimhold Forge', 'The Sharp End'], lore: ['Steel, hammer and the ring of the forge from dawn; the smith will sharpen anything but a grudge.'] },
  herbs: { pic: 'herbs', kind: 'town', names: ['The Alchemist\'s Cupboard', 'Nightshade & Nettle', 'The Healing Hand', 'Moonpetal Apothecary', 'The Mortar & Pestle'], lore: ['Jars of dried root and bottled draughts line the walls, each labelled in a hand nobody else can read.'] },
  bank: { pic: 'bank', kind: 'town', names: ['The Gilded Vault', 'Septim Counting House', 'The Ledger & Crown', 'Brass Door Bank'], lore: ['Where every septim is counted twice and every loan is remembered for ever.'] },
  guild: { pic: 'guild', kind: 'town', names: ["The Merchants' Guildhall", "The Crafters' Hall", "The Veterans' Lodge", 'The Legion Hall', 'The Fellowship Hall', "The Bards' College"], lore: ['Members only past the second door, and the first door is not easy either.', 'Old soldiers, quiet oaths and a banner older than the street it hangs over.'] },
  meadery: { pic: 'tavern', kind: 'town', names: ['The Honeyed Meadery', 'The Skooma Still', 'Blackbarrel Brewhouse', 'The Golden Cask', 'Sujamma Cellars', 'The Fermented Flagon', 'Ironhop Ale House', "The Brewmaster's Vat", 'The Foaming Tun', 'Hearthstone Brewery', 'The Amber Ale Cellar', 'Wheatsheaf Brewhouse'], lore: ['Barrels stacked to the rafters and a sweet, heady smell that carries three streets; the brewer swears the recipe is older than the city.', 'Their strongest batch is kept behind a locked door, and the guards pretend not to know why.', 'Dark ale, pale ale and a stout thick enough to stand a spoon in, drawn fresh from the cask and argued over nightly.'] },
  keep: { pic: 'townhall', kind: 'town', names: ["The Burgomaster's Keep", 'The Moot Hall', 'The Longhouse of Council', "The Steward's Hall", "The Magistrate's Seat"], lore: ['Where the suburb\'s elders argue over roads and taxes beneath an old banner, and where every petition begins.', 'A stout hall of oak and stone; justice is slow here, but it is rarely wrong.'] },
  barracks: { pic: 'weapons', kind: 'town', names: ['The Watch Barracks', 'The Guardhouse', 'The Training Yard', 'The Shield-Brothers\' Hall', 'The City Watch Post'], lore: ['Boots on the flagstones at dawn, blunted swords on the practice ground and a captain who never seems to sleep.', 'Every guard in the quarter drilled here, and every thief knows the schedule better than they do.'] },
  healing: { pic: 'herbs', kind: 'town', names: ['The House of Healing', 'The Temple Infirmary', 'The Mender\'s Hall', 'The Sisters of Mercy'], lore: ['Clean linen, bitter draughts and quiet prayers; nobody who has come through the door has been turned away.'] },
  academy: { pic: 'mage', kind: 'town', names: ['The Scholars\' Academy', 'The Apprentices\' Hall', 'The Lecture House', 'The College of Letters'], lore: ['Young apprentices in ink-stained robes crowd the steps, and the masters inside argue about everything.'] },
  courier: { pic: 'goods', kind: 'town', names: ['The Courier\'s Rest', 'The Swift Hand Post', 'The Letterhouse'], lore: ['Parcels, sealed letters and fast horses; if it has an address, it can be delivered, eventually.'] },
  curios: { pic: 'mage', kind: 'town', names: ['The Hall of Curiosities', "The Wizards' Cabinet", "The Collector's Hall", 'The Gallery of Wonders', "The Scholars' Rest"], lore: ['Cases of strange relics and painted wonders, hushed rooms and a curator who answers every question with another.'] },
  books: { pic: 'mage', kind: 'town', names: ['The Dusty Tome', 'Scrolls & Quills', 'The Silver Page', 'Arcane Leaves'], lore: ['Shelves of crumbling tomes, some of which have been known to whisper.'] },
};
// which real tags are which category
const catOf = (t) => {
  if (['pub', 'bar', 'biergarten', 'nightclub'].includes(t.amenity)) return 'tavern';
  if (['hotel', 'hostel', 'motel', 'guest_house'].includes(t.tourism)) return 'inn';
  if (['restaurant', 'cafe', 'fast_food', 'food_court', 'ice_cream'].includes(t.amenity) || ['bakery', 'confectionery', 'pastry', 'deli'].includes(t.shop)) return 'food';
  if (t.amenity === 'marketplace' || ['supermarket', 'butcher', 'greengrocer', 'seafood', 'farm', 'wine', 'alcohol'].includes(t.shop)) return 'market';
  if (['convenience', 'general', 'department_store', 'mall', 'variety_store', 'clothes', 'shoes', 'gift', 'boutique', 'jewelry', 'furniture'].includes(t.shop)) return 'goods';
  if (t.shop === 'pawnbroker' || t.shop === 'second_hand' || t.shop === 'antiques') return 'pawn';
  if (['hardware', 'doityourself', 'tools', 'sports', 'outdoor', 'weapons', 'bicycle', 'motorcycle', 'car_repair'].includes(t.shop) || t.craft === 'blacksmith') return 'smith';
  if (t.amenity === 'pharmacy' || ['chemist', 'herbalist', 'health_food', 'florist', 'garden_centre', 'cosmetics'].includes(t.shop)) return 'herbs';
  if (t.amenity === 'bank') return 'bank';
  if (t.craft === 'brewery' || t.craft === 'distillery' || t.craft === 'winery' || t.industrial === 'brewery' || t.industrial === 'distillery' || t.microbrewery === 'yes' || t.shop === 'brewing_supplies' || t.man_made === 'winery') return 'meadery';
  if (['townhall', 'courthouse'].includes(t.amenity) || t.office === 'government') return 'keep';
  if (['fire_station', 'police'].includes(t.amenity)) return 'barracks';
  if (['hospital', 'clinic', 'doctors', 'dentist', 'veterinary'].includes(t.amenity)) return 'healing';
  if (['school', 'kindergarten'].includes(t.amenity)) return 'academy';
  if (t.amenity === 'post_office') return 'courier';
  if (['social_club', 'community_centre', 'club', 'lodge', 'veterans', 'theatre', 'arts_centre', 'conference_centre'].includes(t.amenity) || t.club || t.office === 'association' || t.office === 'guild' || /\b(legion|lodge|guild|society|club|union|association)\b/i.test(t.name ?? '')) return 'guild';
  if (['museum', 'gallery', 'aquarium', 'planetarium'].includes(t.tourism) || t.amenity === 'university' || t.amenity === 'college') return 'curios';
  if (t.craft === 'gardener' || t.craft === 'beekeeper' || t.shop === 'nursery') return 'herbs';
  if (t.shop === 'books' || t.amenity === 'library') return 'books';
  return null;
};
const GAMEY = /\b(dragon|raven|crown|stag|wolf|golden|gilded|silver|iron|moon|sun|star|ember|rose|oak|phoenix|griffin|lion|hawk|eagle|anchor|bell|lantern|harbou?r|bay|wayfarer|tavern|hearth|kettle|barrel|cask|flagon|tankard|forge|anvil|ale|mead|rest|inn)\b/i;
const BRAND = /\b(starbucks|mcdonald|subway|walmart|target|cvs|walgreens|7-?eleven|whole foods|safeway|ralph|vons|trader joe|costco|home depot|lowe|best buy|chevron|shell|ups|fedex|bank of america|chase|wells fargo|burger king|taco bell|domino|pizza hut|kfc|wendy|chipotle|panda|jack in the box|dunkin|aldi|walmart|sprouts|ross|marshalls|tj ?maxx|h&m|zara|nike|apple|gap|old navy)\b/i;

// the famous places of a neighbourhood from Wikidata (the same source as the countryside's waterfalls and lighthouses): items of these kinds inside the rectangle, the better known (more language editions) first; most have a picture already
const WD = { tavern: ['Q212198', 'Q187456', 'Q131734', 'Q156362', 'Q1190554x'], inn: ['Q27686', 'Q5056x'], food: ['Q11707'], market: ['Q330284', 'Q180846', 'Q216107', 'Q31374404', 'Q11315'], keep: ['Q543654', 'Q1137809'], barracks: ['Q494829', 'Q17374517'], guild: ['Q24354', 'Q1329623', 'Q988108', 'Q4989906'], curios: ['Q33506', 'Q1007870', 'Q7075', 'Q3918', 'Q16970x'], healing: ['Q16917'], bank: ['Q22687'], academy: ['Q3914'], courier: ['Q35054'] };
async function wikidataIn(h) {
  const vals = Object.entries(WD).flatMap(([k, l]) => l.filter((x) => /^Q\d+$/.test(x)).map((q) => `(wd:${q} "${k}")`)).join(' ');
  const q = `SELECT ?item ?itemLabel ?coord ?img ?links ?kind WHERE { SERVICE wikibase:box { ?item wdt:P625 ?coord . bd:serviceParam wikibase:cornerSouthWest "Point(${h.west} ${h.south})"^^geo:wktLiteral . bd:serviceParam wikibase:cornerNorthEast "Point(${h.east} ${h.north})"^^geo:wktLiteral . } VALUES (?cls ?kind) { ${vals} } ?item wdt:P31/wdt:P279* ?cls . ?item wikibase:sitelinks ?links . OPTIONAL { ?item wdt:P18 ?img } SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } } LIMIT 500`;
  for (let t = 0; t < 3; t++) {
    try {
      const r = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), { headers: { 'User-Agent': UA, Accept: 'application/sparql-results+json' } });
      if (!r.ok) { await sleep(8000 * (t + 1)); continue; }
      const rows = (await r.json()).results.bindings, seen = new Map();
      for (const x of rows) {
        if (!x.img || /^Q\d+$/.test(x.itemLabel.value)) continue;   // (only those with a picture, and a real name)
        const m = /Point\(([-\d.]+) ([-\d.]+)\)/.exec(x.coord.value); if (!m) continue;
        const id = x.item.value.split('/').pop(), file = 'File:' + decodeURIComponent(x.img.value.split('/').pop()).replace(/_/g, ' ');
        if (!seen.has(id)) seen.set(id, { el: { type: 'wikidata', id }, t: { wikidata: id, name: x.itemLabel.value }, name: x.itemLabel.value, cat: x.kind.value, lat: Number(m[2]), lon: Number(m[1]), notable: Number(x.links.value), ph: { file, via: 'wikidata' } });
      }
      return [...seen.values()].sort((a, b) => b.notable - a.notable);
    } catch { await sleep(8000 * (t + 1)); }
  }
  return [];
}
async function overpass(q) {
  for (let t = 0; t < 6; t++) {
    for (const url of MIRRORS) {
      try {
        const r = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA } });
        if (r.ok) return await r.json();
      } catch { /* next */ }
      await sleep(4000);
    }
    await sleep(15000 * (t + 1));   // (the shared mirrors throttle: wait longer each round)
  }
  throw new Error('overpass failed');
}
const commons = async (params) => { for (let t = 0; t < 4; t++) { const r = await fetch('https://commons.wikimedia.org/w/api.php?format=json&origin=*&' + new URLSearchParams(params), { headers: { 'User-Agent': UA } }); if (r.status === 429 || r.status >= 500) { await sleep(2500 * (t + 1)); continue; } return await r.json(); } return {}; };
async function photoFor(el, loose = false) {
  const t = el.tags ?? {}, lat = el.lat ?? el.center?.lat, lon = el.lon ?? el.center?.lon;
  const direct = t.wikimedia_commons && t.wikimedia_commons.startsWith('File:') ? t.wikimedia_commons : null;
  if (direct) return { file: direct, via: 'tag' };
  // a photograph taken at the place
  try {
    const j = await commons({ action: 'query', list: 'geosearch', gscoord: `${lat}|${lon}`, gsradius: 45, gsnamespace: 6, gslimit: 30 });
    const words = (t.name || '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !['hotel', 'cafe', 'bar', 'grill', 'restaurant', 'market', 'store', 'shop', 'public', 'the', 'and', 'north', 'south', 'east', 'west', 'downtown', 'diego', 'seattle'].includes(w));
    const f = (j.query?.geosearch ?? []).map((x) => x.title).find((x) => /.(jpe?g|png)$/i.test(x) && !/logo|map|diagram|plan|flag|coat|seal|sign/i.test(x) && words.some((w) => x.toLowerCase().includes(w)));   // (a nearby picture counts only if its name shares a word with the place's: the others are often of something else on the street)
    if (f) return { file: f, via: 'near' };
  } catch { /* none */ }
  if (loose) { try { const j = await commons({ action: 'query', list: 'geosearch', gscoord: `${lat}|${lon}`, gsradius: 60, gsnamespace: 6, gslimit: 20 }); const f = (j.query?.geosearch ?? []).map((x) => x.title).find((x) => /\.(jpe?g|png)$/i.test(x) && !/logo|map|diagram|plan|flag|coat|seal|sign/i.test(x)); if (f) return { file: f, via: 'loose' }; } catch { /* none */ } }
  // the place's own Wikidata picture
  if (t.wikidata) { try { const w = await (await fetch('https://www.wikidata.org/w/api.php?format=json&action=wbgetclaims&property=P18&entity=' + t.wikidata, { headers: { 'User-Agent': UA } })).json(); const v = w.claims?.P18?.[0]?.mainsnak?.datavalue?.value; if (v) return { file: 'File:' + v, via: 'wikidata' }; } catch { /* none */ } }
  // a Commons search for the place by name and city
  try {
    const nm = (t.name || '').replace(/[^p{L}p{N} ]/gu, ' ');
    const j = await commons({ action: 'query', list: 'search', srsearch: nm + ' ' + (globalThis.__city || ''), srnamespace: 6, srlimit: 8 });
    const words = nm.toLowerCase().split(/s+/).filter((w) => w.length >= 4 && !['hotel', 'cafe', 'grill', 'restaurant', 'market', 'store', 'shop', 'public', 'north', 'south', 'east', 'west'].includes(w));
    const f = (j.query?.search ?? []).map((x) => x.title).find((x) => /.(jpe?g|png)$/i.test(x) && !/logo|map|diagram|plan|flag|coat|seal|sign/i.test(x) && words.length && words.filter((w) => x.toLowerCase().includes(w)).length >= Math.min(2, words.length));
    if (f) return { file: f, via: 'search' };
  } catch { /* none */ }
  return null;
}
const fileUrl = (title) => 'https://commons.wikimedia.org/wiki/' + encodeURIComponent(title.replace(/ /g, '_')).replace(/%3A/g, ':');
const thumbUrl = (title, w = 480) => 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(title.replace(/^File:/, '').replace(/ /g, '_')) + '?width=' + w;

for (const hid of hoodIds) {
  const h = hoods.find((x) => x.id === hid); if (!h) { console.log('no hood', hid); continue; }
  const bb = `${h.south},${h.west},${h.north},${h.east}`;
  const q = `[out:json][timeout:90];(nwr["amenity"~"^(pub|bar|biergarten|restaurant|cafe|marketplace|pharmacy|bank|library|food_court|nightclub)$"](${bb});nwr["shop"](${bb});nwr["tourism"~"^(hotel|hostel|guest_house)$"](${bb});nwr["craft"~"^(blacksmith|gardener|beekeeper)$"](${bb});nwr["amenity"~"^(social_club|community_centre|theatre|arts_centre|university|college)$"](${bb});nwr["club"](${bb});nwr["office"~"^(association|guild)$"](${bb});nwr["tourism"~"^(museum|gallery|aquarium)$"](${bb});nwr["shop"="nursery"](${bb});nwr["amenity"~"^(townhall|courthouse|fire_station|police|hospital|clinic|school|post_office)$"](${bb});nwr["craft"~"^(brewery|distillery|winery)$"](${bb});nwr["industrial"~"^(brewery|distillery)$"](${bb});nwr["microbrewery"="yes"](${bb});nwr["man_made"="winery"](${bb});nwr["office"="government"](${bb}););out center tags 4000;`;
  const j = await overpass(q);
  const toCands = (elements) => {
  const cands = [];
  for (const el of elements) {
    const t = el.tags ?? {}; const name = t.name; if (!name) continue;
    const cat = catOf(t); if (!cat) continue;
    const lat = el.lat ?? el.center?.lat, lon = el.lon ?? el.center?.lon; if (lat == null) continue;
    const notable = (t.wikidata ? 3 : 0) + (t.wikipedia ? 3 : 0) + (t.wikimedia_commons ? 2 : 0) + (t.heritage ? 2 : 0) + (BRAND.test(name) ? -6 : 0) + (t.brand ? -2 : 0) + (GAMEY.test(name) ? 1 : 0) + hash(el.type + el.id) * 0.5;
    cands.push({ el, t, name, cat, lat, lon, notable });
  }
  cands.sort((a, b) => b.notable - a.notable);
  return cands;
  };
  const cands = toCands(j.elements);
  console.log(h.name, 'candidates', cands.length);
  // pick 4 to 6 with a picture, no more than two of a kind
  const picked = [], perCat = {};
  let tried = 0;
  for (const c of await wikidataIn(h)) {
    if (picked.length >= 3) break;
    if ((perCat[c.cat] ?? 0) >= 1 || picked.some((p) => p.name === c.name) || BRAND.test(c.name)) continue;
    picked.push(c); perCat[c.cat] = 1;
  }
  console.log(' from Wikidata', picked.length, picked.map((p) => p.cat + ':' + p.name).join(' | '));
  // round the kinds in order of what a visitor expects to find (taverns and shops first), the best of each, then a second of each
  const ORDER = ['tavern', 'market', 'goods', 'smith', 'herbs', 'inn', 'meadery', 'keep', 'food', 'barracks', 'guild', 'healing', 'pawn', 'bank', 'courier', 'academy', 'curios', 'books'];
  const queue = [];
  for (let round = 0; round < 2; round++) for (const k of ORDER) { const c = cands.filter((x) => x.cat === k && !BRAND.test(x.name))[round]; if (c) queue.push(c); }
  for (const c of cands) if (!queue.includes(c) && !BRAND.test(c.name)) queue.push(c);
  const tail = new Map();
  for (const c of queue) {
    if (picked.length >= 6 || tried >= 120) break;
    if ((perCat[c.cat] ?? 0) >= 2 || picked.some((p) => p.name === c.name)) continue;
    if (picked.some((p) => Math.hypot((p.lat - c.lat) * 111320, (p.lon - c.lon) * 92000) < 120)) continue;   // (spread out)
    tried++; await sleep(900);
    const ph = await photoFor(c.el);
    if (!ph) { const n = (tail.get(c.cat) ?? 0) + 1; tail.set(c.cat, n); continue; }
    picked.push({ ...c, ph }); perCat[c.cat] = (perCat[c.cat] ?? 0) + 1;
  }
  // a neighbourhood is never left with fewer than two: every candidate, then a wider area, then any photo within 60 m, and last of all the best places even without a picture
  const MINP = 2, brandless = (l) => l.filter((c) => !BRAND.test(c.name));
  const more = async (list, loose) => { for (const c of list) { if (picked.length >= MINP) break; if (picked.some((p) => p.el === c.el || p.name === c.name)) continue; await sleep(900); const ph = await photoFor(c.el, loose); if (ph) picked.push({ ...c, ph }); } };
  if (picked.length < MINP) { console.log(' fewer than 2: trying every candidate'); await more(brandless(queue), false); }
  if (picked.length < MINP) {
    console.log(' still fewer than 2: a wider area');
    const dLa = (h.north - h.south) * 0.25, dLo = (h.east - h.west) * 0.25, bb2 = (h.south - dLa) + ',' + (h.west - dLo) + ',' + (h.north + dLa) + ',' + (h.east + dLo);
    const wide = toCands((await overpass(q.split(bb).join(bb2))).elements);
    await more(brandless(wide), false);
    if (picked.length < MINP) { console.log(' still fewer than 2: any photo within 60 m'); await more(brandless(wide), true); }
    if (picked.length < MINP) { console.log(' still fewer than 2: the best places, without a picture'); for (const c of brandless(wide)) { if (picked.length >= MINP) break; if (!picked.some((p) => p.el === c.el || p.name === c.name)) picked.push({ ...c, ph: null }); } }
  }
  console.log(' kept', picked.length, picked.map((p) => `${p.cat}:${p.name}`).join(' | '));
  const used = new Set(), out = [];
  for (const p of picked) {
    const C = CATS[p.cat], pick = loreNameFor(h.style, p.cat, p.name + h.id, used);   // (a name in the voice of the neighbourhood's own style)
    const keepReal = GAMEY.test(p.name) && !BRAND.test(p.name) && p.name.length <= 28;
    const name = keepReal ? p.name : pick; used.add(name);
    out.push({ id: `p:${metro}:${h.id}:${p.el.type[0]}${p.el.id}`, hood: h.id, real: p.name, name, cat: p.cat, kind: C.kind, pic: C.pic, lat: p.lat, lng: p.lon, lore: C.lore[Math.floor(hash(p.name + 'l') * C.lore.length)], photo: p.ph ? { title: p.ph.file, page: fileUrl(p.ph.file), thumb: thumbUrl(p.ph.file) } : null, qid: p.t.wikidata });
  }
  have.places = have.places.filter((x) => x.hood !== h.id).concat(out);
  fs.writeFileSync(OUT, JSON.stringify(have));
}
console.log('places in file', have.places.length);
