// The shops, taverns, inns, halls and markets of every neighbourhood, made the way the countryside's waterfalls and lighthouses were: one Wikidata query for each KIND of place for the whole world
// (the better known first: the more language editions write about it, the higher; most have a picture), then each place is put in the neighbourhood whose rectangle it lies in, and the best 2 to 6 of each neighbourhood are kept.
//   node _tools/build-city-places.mjs                 -> public/data/hoodplaces/<metro>.json (neighbourhoods that already have places are left as they are) and _data/city-places-short.json (neighbourhoods left with fewer than two)
import fs from 'node:fs';
import path from 'node:path';
import { loreNameFor, CAT_INFO } from './hood-names.mjs';
const ROOT = path.resolve(import.meta.dirname, '..'), D = path.join(ROOT, 'public', 'data');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };

// [our kind of place, Wikidata class, fewest language editions, most to take, country (optional: a floor of one edition, one country at a time)]
const KINDS = [
  ['tavern', 'Q212198', 1, 6000], ['tavern', 'Q187456', 1, 4000], ['tavern', 'Q131734', 1, 3000], ['tavern', 'Q156362', 1, 3000],
  ['inn', 'Q27686', 3, 9000], ['inn', 'Q654772', 1, 2000],
  ['food', 'Q11707', 3, 5000], ['food', 'Q30022', 2, 2500],
  ['market', 'Q330284', 1, 4000], ['market', 'Q180846', 1, 3000], ['market', 'Q216107', 1, 3000], ['market', 'Q31374404', 1, 4000], ['market', 'Q11315', 1, 3000],
  ['keep', 'Q543654', 1, 9000], ['keep', 'Q1137809', 1, 6000],
  ['barracks', 'Q494829', 2, 3000], ['barracks', 'Q17374517', 2, 3000],
  ['guild', 'Q24354', 2, 6000], ['guild', 'Q988108', 1, 3000], ['guild', 'Q2112332', 2, 2500], ['guild', 'Q1060829', 1, 2000],
  ['curios', 'Q33506', 2, 9000], ['curios', 'Q207694', 1, 3000], ['curios', 'Q43501', 1, 1500], ['curios', 'Q2281788', 1, 800],
  ['books', 'Q7075', 2, 6000], ['academy', 'Q3918', 5, 4000], ['healing', 'Q16917', 4, 4000], ['bank', 'Q22687', 3, 2500], ['courier', 'Q35054', 3, 2500],
  // the lands where a lesser place is written about in only one language: one country at a time, floor of one
  ...[['Q30', 8000], ['Q16', 3000], ['Q145', 3000], ['Q408', 2500], ['Q183', 3000], ['Q142', 3000]].flatMap(([c, n]) => [
    ['tavern', 'Q212198', 0, n, c], ['inn', 'Q27686', 0, n, c], ['keep', 'Q543654', 0, n, c], ['guild', 'Q24354', 0, n, c], ['curios', 'Q33506', 0, n, c], ['market', 'Q330284', 0, n, c], ['barracks', 'Q494829', 0, n, c], ['books', 'Q7075', 0, n, c],
  ]),
];

async function run(cat, qid, minLinks, limit, country) {
  const query = `SELECT ?i ?iLabel ?c ?sl ?img WHERE { ?i wdt:P31 wd:${qid}; ${country ? `wdt:P17 wd:${country};` : ''} wdt:P625 ?c; wikibase:sitelinks ?sl. FILTER(?sl>${minLinks}) OPTIONAL { ?i wdt:P18 ?img } SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } } ORDER BY DESC(?sl) LIMIT ${limit}`;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(query), { headers: { 'User-Agent': 'ElderMaps/0.1 (fan map project)', Accept: 'application/sparql-results+json' } });
      if (res.ok) {
        const j = await res.json(), seen = new Map();
        for (const b of j.results.bindings) {
          const m = /Point\(([-\d.e]+) ([-\d.e]+)\)/.exec(b.c.value); if (!m || /^Q\d+$/.test(b.iLabel.value)) continue;
          const id = b.i.value.split('/').pop(), img = b.img ? 'File:' + decodeURIComponent(b.img.value.split('/').pop()).replace(/_/g, ' ') : null;
          if (!seen.has(id)) seen.set(id, { id, name: b.iLabel.value, lat: Number(m[2]), lng: Number(m[1]), links: Number(b.sl.value), cat, img });
        }
        return [...seen.values()];
      }
    } catch { /* again */ }
    await sleep(5000 * (attempt + 1));
  }
  console.warn('failed', cat, qid, country ?? '');
  return [];
}

const all = new Map();
for (const [cat, qid, min, limit, country] of KINDS) {
  const got = await run(cat, qid, min, limit, country);
  for (const p of got) { const o = all.get(p.id); if (!o || (!o.img && p.img)) all.set(p.id, p); }
  console.log(cat.padEnd(9), qid, country ?? '-', got.length, '| total', all.size);
  await sleep(1500);
}

// ---- into the neighbourhoods
const files = fs.readdirSync(path.join(ROOT, 'public', 'atlas', 'hoods'));
const grid = new Map(), G = 0.1, gk = (la, ln) => Math.floor(la / G) + ',' + Math.floor(ln / G);
const metros = new Map();
for (const f of files) {
  const metro = f.slice(0, -5), hoods = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'atlas', 'hoods', f), 'utf8')).hoods;
  metros.set(metro, hoods);
  for (const h of hoods) for (let la = Math.floor(h.south / G); la <= Math.floor(h.north / G); la++) for (let ln = Math.floor(h.west / G); ln <= Math.floor(h.east / G); ln++) { const k = la + ',' + ln; (grid.get(k) ?? grid.set(k, []).get(k)).push({ metro, h }); }
}
const bins = new Map();
for (const p of all.values()) {
  const cands = grid.get(gk(p.lat, p.lng)) ?? [];
  const hit = cands.find(({ h }) => p.lat >= h.south && p.lat <= h.north && p.lng >= h.west && p.lng <= h.east);
  if (!hit) continue;
  const key = hit.metro + '|' + hit.h.id; (bins.get(key) ?? bins.set(key, { metro: hit.metro, h: hit.h, list: [] }).get(key)).list.push(p);
}
console.log('places in a neighbourhood', [...bins.values()].reduce((a, b) => a + b.list.length, 0), 'in', bins.size, 'neighbourhoods');

// the kinds, in the order a visitor expects (taverns and shops first), then the pick
const ORDER = ['tavern', 'market', 'goods', 'smith', 'herbs', 'inn', 'meadery', 'keep', 'food', 'barracks', 'guild', 'healing', 'pawn', 'bank', 'courier', 'academy', 'curios', 'books'];
const OUTDIR = path.join(D, 'hoodplaces'); fs.mkdirSync(OUTDIR, { recursive: true });
const short = [];
const byMetro = new Map();
for (const { metro, h, list } of bins.values()) {
  list.sort((a, b) => (b.img ? 1 : 0) - (a.img ? 1 : 0) || b.links - a.links);   // (those with a picture first, then the better known)
  const picked = [], perCat = {};
  for (let round = 0; round < 2; round++) for (const k of ORDER) { if (picked.length >= 6) break; const c = list.filter((x) => x.cat === k && !picked.includes(x))[0]; if (c && (perCat[k] ?? 0) < 2) { picked.push(c); perCat[k] = (perCat[k] ?? 0) + 1; } }
  for (const c of list) { if (picked.length >= 6) break; if (!picked.includes(c) && (perCat[c.cat] ?? 0) < 2) { picked.push(c); perCat[c.cat] = (perCat[c.cat] ?? 0) + 1; } }
  if (picked.length < 2) short.push({ metro, hood: h.id, name: h.name, have: picked.length });
  (byMetro.get(metro) ?? byMetro.set(metro, []).get(metro)).push({ h, picked });
}
// neighbourhoods with no Wikidata place at all are short too
for (const [metro, hoods] of metros) for (const h of hoods) if (!bins.has(metro + '|' + h.id)) short.push({ metro, hood: h.id, name: h.name, have: 0 });
let written = 0, kept = 0;
for (const [metro, entries] of byMetro) {
  const file = path.join(OUTDIR, metro + '.json'), have = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { metro, places: [] };
  for (const { h, picked } of entries) {
    if (have.places.some((x) => x.hood === h.id)) { kept++; continue; }   // (made already, by hand: left alone)
    const used = new Set(have.places.filter((x) => x.hood === h.id).map((x) => x.name));
    for (const p of picked) {
      const info = CAT_INFO[p.cat];
      have.places.push({ id: `p:${metro}:${h.id}:${p.id}`, hood: h.id, real: p.name, name: loreNameFor(h.style, p.cat, p.name + h.id, used), cat: p.cat, kind: info.kind, pic: info.pic, lat: p.lat, lng: p.lng, lore: info.lore[Math.floor(hash(p.name + 'l') * info.lore.length)], photo: p.img ? { title: p.img, page: 'https://commons.wikimedia.org/wiki/' + encodeURIComponent(p.img.replace(/ /g, '_')).replace(/%3A/g, ':'), thumb: 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(p.img.replace(/^File:/, '').replace(/ /g, '_')) + '?width=480' } : null, qid: p.id });
      written++;
    }
  }
  fs.writeFileSync(file, JSON.stringify(have));
}
fs.mkdirSync(path.join(ROOT, '_data'), { recursive: true });
fs.writeFileSync(path.join(ROOT, '_data', 'city-places-short.json'), JSON.stringify(short));
console.log('places written', written, 'neighbourhoods left alone', kept, 'neighbourhoods with fewer than two', short.length, 'of', [...metros.values()].reduce((a, b) => a + b.length, 0));
