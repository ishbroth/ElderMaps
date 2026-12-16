// Fills the neighbourhoods that still have fewer than two places (_data/city-places-short.json, from build-city-places.mjs): one Wikidata query PER CITY ("everything of these kinds within the city's reach"),
// which finds the lesser restaurants, stores, halls and theatres that few languages write about; the answers are kept in _data/around/<metro>.json (so a run can be stopped and started again).
//   node _tools/build-city-places-around.mjs [how many metros, biggest first = all] [first metro index = 0]
import fs from 'node:fs';
import path from 'node:path';
import { loreNameFor, CAT_INFO } from './hood-names.mjs';
const ROOT = path.resolve(import.meta.dirname, '..'), D = path.join(ROOT, 'public', 'data'), CACHE = path.join(ROOT, '_data', 'around'); fs.mkdirSync(CACHE, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
const CLASSES = { tavern: ['Q212198', 'Q187456', 'Q131734', 'Q156362'], inn: ['Q27686', 'Q654772'], food: ['Q11707', 'Q30022'], market: ['Q330284', 'Q180846', 'Q216107', 'Q31374404', 'Q11315'], keep: ['Q543654', 'Q1137809'], barracks: ['Q494829', 'Q17374517'], guild: ['Q24354', 'Q988108', 'Q2112332', 'Q1060829', 'Q41253', 'Q153562'], curios: ['Q33506', 'Q207694', 'Q43501', 'Q2281788'], books: ['Q7075'], academy: ['Q3918'], healing: ['Q16917'], bank: ['Q22687'], courier: ['Q35054'] };
const CAT_OF = new Map(Object.entries(CLASSES).flatMap(([k, l]) => l.map((q) => [q, k])));
const VALUES = [...CAT_OF.keys()].map((q) => 'wd:' + q).join(' ');
const [maxArg, fromArg] = process.argv.slice(2), MAX = maxArg ? Number(maxArg) : 1e9, FROM = Number(fromArg || 0);
const metros = JSON.parse(fs.readFileSync(path.join(D, 'metros-index.json'), 'utf8')), byId = new Map(metros.map((m) => [m.id, m]));
const short = JSON.parse(fs.readFileSync(path.join(ROOT, '_data', 'city-places-short.json'), 'utf8'));
const shortBy = new Map(); for (const s of short) (shortBy.get(s.metro) ?? shortBy.set(s.metro, new Set()).get(s.metro)).add(s.hood);
const todo = [...shortBy.keys()].map((id) => byId.get(id)).filter(Boolean).sort((a, b) => b.pop - a.pop).slice(FROM, FROM + MAX);
console.log('metros to do', todo.length);

async function around(m) {
  const file = path.join(CACHE, m.id + '.json');
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const r = Math.min(m.radiusKm, 35);
  const query = `SELECT ?i ?iLabel ?c ?sl ?img ?cls WHERE { SERVICE wikibase:around { ?i wdt:P625 ?c . bd:serviceParam wikibase:center "Point(${m.lng} ${m.lat})"^^geo:wktLiteral . bd:serviceParam wikibase:radius "${r}" . } VALUES ?cls { ${VALUES} } ?i wdt:P31 ?cls . ?i wikibase:sitelinks ?sl . OPTIONAL { ?i wdt:P18 ?img } SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } } LIMIT 6000`;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(query), { headers: { 'User-Agent': 'ElderMaps/0.1 (fan map project)', Accept: 'application/sparql-results+json' } });
      if (res.ok) {
        const seen = new Map();
        for (const b of (await res.json()).results.bindings) {
          const c = /Point\(([-\d.e]+) ([-\d.e]+)\)/.exec(b.c.value); if (!c || /^Q\d+$/.test(b.iLabel.value)) continue;
          const id = b.i.value.split('/').pop(), cat = CAT_OF.get(b.cls.value.split('/').pop()), img = b.img ? 'File:' + decodeURIComponent(b.img.value.split('/').pop()).replace(/_/g, ' ') : null;
          const o = seen.get(id); if (!o || (!o.img && img)) seen.set(id, { id, name: b.iLabel.value, lat: Number(c[2]), lng: Number(c[1]), links: Number(b.sl.value), cat, img });
        }
        const rows = [...seen.values()]; fs.writeFileSync(file, JSON.stringify(rows)); return rows;
      }
    } catch { /* again */ }
    await sleep(6000 * (attempt + 1));
  }
  console.warn('failed', m.id); return null;
}

const ORDER = ['tavern', 'market', 'goods', 'smith', 'herbs', 'inn', 'meadery', 'keep', 'food', 'barracks', 'guild', 'healing', 'pawn', 'bank', 'courier', 'academy', 'curios', 'books'];
let done = 0, filled = 0, added = 0, stillShort = 0;
for (const m of todo) {
  const rows = await around(m); done++;
  await sleep(1100);
  if (!rows) continue;
  const hoods = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'atlas', 'hoods', m.id + '.json'), 'utf8')).hoods;
  const file = path.join(D, 'hoodplaces', m.id + '.json'), have = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { metro: m.id, places: [] };
  let touched = false;
  for (const h of hoods) {
    if (!shortBy.get(m.id)?.has(h.id)) continue;
    const mine = have.places.filter((x) => x.hood === h.id);
    if (mine.length >= 2) continue;
    const inside = rows.filter((p) => p.lat >= h.south && p.lat <= h.north && p.lng >= h.west && p.lng <= h.east && !mine.some((x) => x.qid === p.id)).sort((a, b) => (b.img ? 1 : 0) - (a.img ? 1 : 0) || b.links - a.links);
    const picked = [...mine.map(() => null)].filter(Boolean), perCat = {}, chosen = [];
    for (let round = 0; round < 2; round++) for (const k of ORDER) { if (mine.length + chosen.length >= 6) break; const c = inside.find((x) => x.cat === k && !chosen.includes(x)); if (c && (perCat[k] ?? 0) < 2) { chosen.push(c); perCat[k] = (perCat[k] ?? 0) + 1; } }
    void picked;
    const used = new Set(mine.map((x) => x.name));
    for (const p of chosen) { const info = CAT_INFO[p.cat]; have.places.push({ id: `p:${m.id}:${h.id}:${p.id}`, hood: h.id, real: p.name, name: loreNameFor(h.style, p.cat, p.name + h.id, used), cat: p.cat, kind: info.kind, pic: info.pic, lat: p.lat, lng: p.lng, lore: info.lore[Math.floor(hash(p.name + 'l') * info.lore.length)], photo: p.img ? { title: p.img, page: 'https://commons.wikimedia.org/wiki/' + encodeURIComponent(p.img.replace(/ /g, '_')).replace(/%3A/g, ':'), thumb: 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(p.img.replace(/^File:/, '').replace(/ /g, '_')) + '?width=480' } : null, qid: p.id }); added++; touched = true; }
    if (mine.length + chosen.length >= 2) filled++; else stillShort++;
  }
  if (touched) fs.writeFileSync(file, JSON.stringify(have));
  if (done % 25 === 0) console.log(done, '/', todo.length, m.name, '| neighbourhoods filled to two', filled, 'still short', stillShort, 'places added', added);
}
console.log('FINISHED metros', done, 'neighbourhoods filled to two', filled, 'still short', stillShort, 'places added', added);
