// Fills the neighbourhoods that still have fewer than two places, from OpenStreetMap: ONE Overpass query for each group of up to 20 such neighbourhoods of a city (every pub, shop, hotel, hall, museum... mapped there),
// no picture needed (the card falls back to Street View). The answers are kept in _data/osm/<metro>.<n>.json, so a run can be stopped and started again.
//   node _tools/build-city-places-osm.mjs [how many metros = all] [first metro index = 0]
import fs from 'node:fs';
import path from 'node:path';
import { loreNameFor, CAT_INFO } from './hood-names.mjs';
const ROOT = path.resolve(import.meta.dirname, '..'), D = path.join(ROOT, 'public', 'data'), CACHE = path.join(ROOT, '_data', 'osm'); fs.mkdirSync(CACHE, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
const MIRRORS = ['https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
const UA = 'eldermaps-gazetteer/1.0 (map game; neighbourhood places)';
const [maxArg, fromArg] = process.argv.slice(2), MAX = maxArg ? Number(maxArg) : 1e9, FROM = Number(fromArg || 0);

const BRAND = /\b(starbucks|mcdonald|subway|walmart|target|cvs|walgreens|7-?eleven|whole foods|safeway|costco|home depot|lowe'?s|best buy|chevron|shell|ups store|fedex|bank of america|chase|wells fargo|burger king|taco bell|domino|pizza hut|kfc|wendy|dunkin|aldi|lidl|carrefour|tesco|spar|oxxo|family ?mart|lawson|circle k|kfc|ikea)\b/i;
const catOf = (t) => {
  if (['pub', 'bar', 'biergarten', 'nightclub'].includes(t.amenity)) return 'tavern';
  if (['hotel', 'hostel', 'motel', 'guest_house'].includes(t.tourism)) return 'inn';
  if (t.craft === 'brewery' || t.craft === 'distillery' || t.craft === 'winery' || t.industrial === 'brewery' || t.microbrewery === 'yes' || t.man_made === 'winery') return 'meadery';
  if (t.amenity === 'marketplace' || ['supermarket', 'butcher', 'greengrocer', 'seafood', 'farm', 'wine', 'alcohol', 'bakery', 'deli'].includes(t.shop)) return 'market';
  if (['restaurant', 'cafe', 'fast_food', 'food_court', 'ice_cream'].includes(t.amenity)) return 'food';
  if (['townhall', 'courthouse'].includes(t.amenity) || t.office === 'government') return 'keep';
  if (['fire_station', 'police'].includes(t.amenity)) return 'barracks';
  if (['social_club', 'community_centre', 'theatre', 'arts_centre', 'conference_centre'].includes(t.amenity) || t.club || t.office === 'association' || /\b(legion|lodge|guild|society|club|union|association)\b/i.test(t.name ?? '')) return 'guild';
  if (['museum', 'gallery', 'aquarium'].includes(t.tourism) || ['university', 'college'].includes(t.amenity)) return 'curios';
  if (t.amenity === 'library' || t.shop === 'books') return 'books';
  if (['hospital', 'clinic'].includes(t.amenity)) return 'healing';
  if (['school'].includes(t.amenity)) return 'academy';
  if (t.amenity === 'pharmacy' || t.craft === 'gardener' || t.craft === 'beekeeper' || ['herbalist', 'health_food', 'florist', 'garden_centre', 'nursery'].includes(t.shop)) return 'herbs';
  if (t.amenity === 'bank') return 'bank';
  if (t.amenity === 'post_office') return 'courier';
  if (['hardware', 'doityourself', 'sports', 'outdoor', 'weapons', 'tools'].includes(t.shop) || t.craft === 'blacksmith') return 'smith';
  if (t.shop === 'pawnbroker' || t.shop === 'second_hand' || t.shop === 'antiques') return 'pawn';
  if (['convenience', 'general', 'department_store', 'mall', 'variety_store', 'clothes', 'shoes', 'gift', 'jewelry', 'furniture'].includes(t.shop)) return 'goods';
  return null;
};
async function overpass(q) {
  for (let t = 0; t < 4; t++) {
    for (const url of MIRRORS) {
      try { const r = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA } }); if (r.ok) return await r.json(); } catch { /* next */ }
      await sleep(3000);
    }
    await sleep(12000 * (t + 1));
  }
  return null;
}
const metros = JSON.parse(fs.readFileSync(path.join(D, 'metros-index.json'), 'utf8'));
const todo = [];
for (const m of metros.sort((a, b) => b.pop - a.pop)) {
  const hf = path.join(ROOT, 'public', 'atlas', 'hoods', m.id + '.json'); if (!fs.existsSync(hf)) continue;
  const pf = path.join(D, 'hoodplaces', m.id + '.json'), have = fs.existsSync(pf) ? JSON.parse(fs.readFileSync(pf, 'utf8')).places : [];
  const count = new Map(); for (const p of have) count.set(p.hood, (count.get(p.hood) ?? 0) + 1);
  const hoods = JSON.parse(fs.readFileSync(hf, 'utf8')).hoods.filter((h) => (count.get(h.id) ?? 0) < 2);
  if (hoods.length) todo.push({ m, hoods });
}
const run = todo.slice(FROM, FROM + MAX);
console.log('metros to do', run.length, 'neighbourhoods', run.reduce((a, b) => a + b.hoods.length, 0));
const ORDER = ['tavern', 'market', 'goods', 'smith', 'herbs', 'inn', 'meadery', 'keep', 'food', 'barracks', 'guild', 'healing', 'pawn', 'bank', 'courier', 'academy', 'curios', 'books'];
let done = 0, filled = 0, still = 0, added = 0;
for (const { m, hoods } of run) {
  const pf = path.join(D, 'hoodplaces', m.id + '.json'), data = fs.existsSync(pf) ? JSON.parse(fs.readFileSync(pf, 'utf8')) : { metro: m.id, places: [] };
  let touched = false;
  for (let g = 0; g * 20 < hoods.length; g++) {
    const group = hoods.slice(g * 20, g * 20 + 20), cf = path.join(CACHE, `${m.id}.${g}.json`);
    let els = fs.existsSync(cf) ? JSON.parse(fs.readFileSync(cf, 'utf8')) : null;
    if (!els) {
      const bb = group.map((h) => `(${h.south},${h.west},${h.north},${h.east})`);
      const parts = bb.map((b) => `nwr["amenity"~"^(pub|bar|biergarten|nightclub|restaurant|cafe|marketplace|pharmacy|bank|library|townhall|courthouse|fire_station|police|hospital|clinic|school|post_office|social_club|community_centre|theatre|arts_centre|university|college)$"]${b};nwr["shop"]${b};nwr["tourism"~"^(hotel|hostel|motel|guest_house|museum|gallery)$"]${b};nwr["craft"~"^(brewery|distillery|winery|blacksmith|gardener)$"]${b};nwr["club"]${b};`).join('');
      const j = await overpass(`[out:json][timeout:120];(${parts});out center tags 12000;`);
      await sleep(2500);
      if (!j) { console.warn('failed', m.id, g); continue; }
      els = j.elements.filter((e) => e.tags?.name).map((e) => ({ id: e.type[0] + e.id, name: e.tags.name, lat: e.lat ?? e.center?.lat, lng: e.lon ?? e.center?.lon, cat: catOf(e.tags), tags: { wikidata: e.tags.wikidata, wikimedia_commons: e.tags.wikimedia_commons, brand: e.tags.brand } })).filter((e) => e.cat && e.lat != null);
      fs.writeFileSync(cf, JSON.stringify(els));
    }
    for (const h of group) {
      const mine = data.places.filter((x) => x.hood === h.id);
      if (mine.length >= 2) continue;
      const inside = els.filter((p) => p.lat >= h.south && p.lat <= h.north && p.lng >= h.west && p.lng <= h.east && !BRAND.test(p.name) && !p.tags.brand && !mine.some((x) => x.qid === p.id)).sort((a, b) => ((b.tags.wikidata ? 2 : 0) + (b.tags.wikimedia_commons ? 1 : 0) + hash(b.id) * 0.5) - ((a.tags.wikidata ? 2 : 0) + (a.tags.wikimedia_commons ? 1 : 0) + hash(a.id) * 0.5));
      const chosen = [], perCat = {}, names = new Set();
      for (let round = 0; round < 2; round++) for (const k of ORDER) { if (mine.length + chosen.length >= 5) break; const c = inside.find((x) => x.cat === k && !chosen.includes(x) && !names.has(x.name)); if (c && (perCat[k] ?? 0) < 2) { chosen.push(c); names.add(c.name); perCat[k] = (perCat[k] ?? 0) + 1; } }
      const used = new Set(mine.map((x) => x.name));
      for (const p of chosen) { const info = CAT_INFO[p.cat]; data.places.push({ id: `p:${m.id}:${h.id}:${p.id}`, hood: h.id, real: p.name, name: loreNameFor(h.style, p.cat, p.name + h.id, used), cat: p.cat, kind: info.kind, pic: info.pic, lat: p.lat, lng: p.lng, lore: info.lore[Math.floor(hash(p.name + 'l') * info.lore.length)], photo: p.tags.wikimedia_commons?.startsWith('File:') ? { title: p.tags.wikimedia_commons, page: 'https://commons.wikimedia.org/wiki/' + encodeURIComponent(p.tags.wikimedia_commons.replace(/ /g, '_')).replace(/%3A/g, ':'), thumb: 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(p.tags.wikimedia_commons.replace(/^File:/, '').replace(/ /g, '_')) + '?width=480' } : null, qid: p.id }); added++; touched = true; }
      if (mine.length + chosen.length >= 2) filled++; else still++;
    }
  }
  if (touched) fs.writeFileSync(pf, JSON.stringify(data));
  if (++done % 20 === 0) console.log(done, '/', run.length, m.name, '| filled to two', filled, 'still short', still, 'added', added);
}
console.log('FINISHED metros', done, 'filled to two', filled, 'still short', still, 'added', added);
