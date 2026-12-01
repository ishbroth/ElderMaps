// Finds the famous buildings of a city (town hall, courthouse, taverns, temples, cemeteries, banks, casinos, hotels, guilds and the like) from OpenStreetMap (only those with a Wikipedia or Wikidata
// entry, so they have a free picture and a story), gives each an Elder Scrolls name and a line of lore with a cheap Gemini text model, and writes them for the city map.
//   node _tools/gen-cityquests.mjs <metro id> [<metro id> ...]       ->  public/data/cityquests/<metro id>.json
//   node _tools/gen-cityquests.mjs --top 30                          the thirty largest metros
// The number for a city is about 6 for each 100,000 people (at least 2, at most 300).
import fs from 'node:fs';
import path from 'node:path';
import { pickLine } from './city-lore-generic.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const DATA = path.join(ROOT, 'public', 'data');
const OUT = path.join(DATA, 'cityquests');
fs.mkdirSync(OUT, { recursive: true });
const RAWDIR = path.join(ROOT, '_data', 'cityquests', 'raw'), HAND = path.join(ROOT, '_tools', 'cityquests-hand');
fs.mkdirSync(RAWDIR, { recursive: true }); fs.mkdirSync(HAND, { recursive: true });
const FLAGS = new Set(process.argv.slice(2).filter((a) => a.startsWith('--') && a !== '--top'));
const RAW = FLAGS.has('--raw'), GEMINI = FLAGS.has('--gemini');
const FAMOUS = 6;   // a rank of six or more means it has its own Wikipedia article or a Commons category
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_TEXT_MODEL || 'gemini-flash-lite-latest';
const metros = JSON.parse(fs.readFileSync(path.join(DATA, 'metros-index.json'), 'utf8'));
const districts = JSON.parse(fs.readFileSync(path.join(DATA, 'districts.json'), 'utf8'));
const MIRRORS = ['https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass-api.de/api/interpreter'];

// what each kind of building becomes: the foes that hold it follow its `kind` (the same words the large map's places use), its mark is `pic`
const CATS = {
  townhall: { kind: 'keep', pic: 'townhall', what: 'the city hall' },
  courthouse: { kind: 'keep', pic: 'courthouse', what: 'a court of law' },
  tavern: { kind: 'town', pic: 'tavern', what: 'a tavern or meadhall' },
  temple: { kind: 'shrine', pic: 'temple', what: 'a temple of the Eight Divines' },
  daedric: { kind: 'shrine', pic: 'daedric', what: 'a hidden shrine of a Daedric Prince' },
  cemetery: { kind: 'ruin', pic: 'cemetery', what: 'a hall of the dead or barrow' },
  funeral: { kind: 'ruin', pic: 'funeral', what: 'a funeral hall' },
  bank: { kind: 'keep', pic: 'bank', what: 'a counting-house or bank' },
  casino: { kind: 'fort', pic: 'casino', what: 'a gaming house of the Thieves Guild' },
  inn: { kind: 'town', pic: 'inn', what: 'an inn' },
  mage: { kind: 'tower', pic: 'mage', what: 'a mages guild or shop of curios and gems' },
  herbs: { kind: 'tower', pic: 'herbs', what: 'an apothecary' },
  weapons: { kind: 'fort', pic: 'weapons', what: 'a weapon smith or surplus store' },
  guild: { kind: 'fort', pic: 'guild', what: 'a fighters guild' },
};
const DIVINES = ['Akatosh', 'Arkay', 'Dibella', 'Julianos', 'Kynareth', 'Mara', 'Stendarr', 'Zenithar'];
const DAEDRA = ['Sheogorath', 'Molag Bal', 'Mehrunes Dagon', 'Boethiah', 'Azura', 'Hircine', 'Malacath', 'Mephala', 'Meridia', 'Namira', 'Nocturnal', 'Peryite', 'Clavicus Vile', 'Hermaeus Mora', 'Sanguine', 'Vaermina'];
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return h >>> 0; };

/** The category of an OpenStreetMap element, or null. */
function catOf(t) {
  if (t.amenity === 'townhall') return 'townhall';
  if (t.amenity === 'courthouse') return 'courthouse';
  if (t.amenity === 'pub' || t.amenity === 'bar' || t.amenity === 'biergarten') return 'tavern';
  if (t.amenity === 'place_of_worship') return /christian|jewish|muslim|buddhist|hindu|sikh|shinto|taoist/.test(t.religion ?? '') || !t.religion ? (t.religion === 'satanist' || t.religion === 'pagan' ? 'daedric' : 'temple') : 'daedric';
  if (t.landuse === 'cemetery' || t.amenity === 'grave_yard') return 'cemetery';
  if (t.shop === 'funeral_directors' || t.amenity === 'funeral_hall') return 'funeral';
  if (t.amenity === 'bank') return 'bank';
  if (t.amenity === 'casino' || t.leisure === 'adult_gaming_centre' || (t.leisure === 'track' && t.sport === 'horse_racing') || t.amenity === 'gambling') return 'casino';
  if (t.tourism === 'hotel' || t.tourism === 'hostel' || t.tourism === 'motel') return 'inn';
  if (t.shop === 'jewelry' || t.shop === 'gemstones' || t.shop === 'magic' || t.shop === 'occult' || t.amenity === 'theatre' && /magic/i.test(t.name ?? '')) return 'mage';
  if (t.shop === 'herbalist' || t.shop === 'chemist' && /apothec/i.test(t.name ?? '') || t.amenity === 'pharmacy' && /apothec/i.test(t.name ?? '')) return 'herbs';
  if (t.shop === 'weapons' || t.shop === 'military_surplus' || t.shop === 'pawnbroker' || t.shop === 'outdoor' && /army|surplus|gun/i.test(t.name ?? '')) return 'weapons';
  if (t.leisure === 'sports_centre' || t.leisure === 'fitness_centre' || t.amenity === 'gym' || t.sport === 'boxing' || t.sport === 'martial_arts') return 'guild';
  return null;
}
const rank = (t) => (t.wikipedia ? 4 : 0) + (t.wikimedia_commons ? 3 : 0) + (t.wikidata ? 2 : 0) + (t.name ? 1 : 0) + (t.heritage ? 1 : 0);

async function overpass(q) {
  for (const m of MIRRORS) {
    try {
      const res = await fetch(m, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'ElderMaps/1.0 (fan project)' }, body: 'data=' + encodeURIComponent(q), signal: AbortSignal.timeout(60000) });
      if (res.ok) return (await res.json()).elements ?? [];
    } catch { /* the next */ }
  }
  return null;
}

const USED = { calls: 0, input: 0, output: 0, entries: 0 };
async function lore(metro, batch, homeStyle) {
  const prompt = `You write the map entries for a fantasy game in the world of The Elder Scrolls, in which every real city has been reimagined as a city of Tamriel (this one, ${metro.name}, in the style of the ${homeStyle}). For each real place below give it an invented Elder Scrolls name (keep a hint of the real name's sound or meaning, in the language and manner of its land: a "Hall", "House", "Tower", "Court", "Temple of ...", "the ... Inn"), and ONE or TWO sentences of fresh, specific lore (a rumour, a founder, a curse, a famous guest; no real-world facts). Use the deity named, if one is given. Never use rude words. Return ONLY a JSON array of objects {"name": "...", "lore": "..."} in the same order.\n\n${JSON.stringify(batch.map((b) => ({ real: b.real, kind: CATS[b.cat].what, deity: b.deity ?? null })))}`;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, { method: 'POST', headers: { 'x-goog-api-key': KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.9, responseMimeType: 'application/json' } }) });
      if (!res.ok) continue;
      const body = await res.json();
      USED.calls++; USED.input += body.usageMetadata?.promptTokenCount ?? 0; USED.output += (body.usageMetadata?.candidatesTokenCount ?? 0) + (body.usageMetadata?.thoughtsTokenCount ?? 0); USED.entries += batch.length;
      const arr = JSON.parse(String(body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '').replace(/^```json\s*|```\s*$/g, ''));
      if (Array.isArray(arr) && arr.length === batch.length) return arr;
    } catch { /* again */ }
  }
  return null;
}

async function one(metro) {
  const budget = Math.min(300, Math.max(2, Math.round((metro.pop / 1e5) * 6)));
  const R = Math.min(metro.radiusKm, 30) * 1000;
  const q = `[out:json][timeout:55];(nwr["wikidata"]["amenity"~"^(townhall|courthouse|pub|bar|place_of_worship|bank|casino|gambling|theatre|pharmacy)$"](around:${R},${metro.lat},${metro.lng});nwr["wikidata"]["tourism"~"^(hotel|hostel|motel)$"](around:${R},${metro.lat},${metro.lng});nwr["wikidata"]["landuse"="cemetery"](around:${R},${metro.lat},${metro.lng});nwr["wikidata"]["shop"~"^(funeral_directors|jewelry|gemstones|magic|occult|herbalist|weapons|military_surplus|pawnbroker)$"](around:${R},${metro.lat},${metro.lng});nwr["wikidata"]["leisure"~"^(sports_centre|fitness_centre|track|adult_gaming_centre)$"](around:${R},${metro.lat},${metro.lng}););out tags center 600;`;
  const els = await overpass(q);
  if (!els) { console.log(metro.id, 'overpass busy'); return; }
  const cand = [];
  for (const e of els) {
    const t = e.tags ?? {}, c = catOf(t), pos = e.center ?? (e.lat !== undefined ? { lat: e.lat, lon: e.lon } : null);
    if (!c || !pos || !(t['name:en'] ?? t.name)) continue;
    cand.push({ real: t['name:en'] ?? t.name, cat: c, lat: pos.lat, lng: pos.lon, r: rank(t), qid: t.wikidata, id: `${e.type}${e.id}` });
  }
  // the most famous first, but spread over the kinds: no kind may take more than a quarter of the places (the town hall and the court always come first)
  cand.sort((a, b) => b.r - a.r);
  const per = {}, picked = [], seen = new Set();
  for (const c of cand) {
    const k = c.real.toLowerCase();
    if (seen.has(k)) continue;
    const cap = Math.max(2, Math.ceil(budget / 4));
    if ((per[c.cat] ?? 0) >= cap) continue;
    per[c.cat] = (per[c.cat] ?? 0) + 1; seen.add(k); picked.push(c);
    if (picked.length >= budget) break;
  }
  if (RAW) {
    fs.writeFileSync(path.join(RAWDIR, `${metro.id}.json`), JSON.stringify({ metro: metro.id, name: metro.name, budget, picks: picked.map((p) => ({ real: p.real, cat: p.cat, famous: p.r >= FAMOUS, deity: undefined, id: p.id, qid: p.qid, lat: p.lat, lng: p.lng })) }, null, 1));
    console.log(metro.id, 'wanted', budget, 'found', cand.length, 'picked', picked.length, 'famous', picked.filter((p) => p.r >= FAMOUS).length);
    return;
  }
  const home = districts.styles[(districts.m[metro.id]?.[0] ?? 3) - 1] ?? 'imperial';
  for (const p of picked) p.deity = p.cat === 'temple' ? DIVINES[hash(p.real) % DIVINES.length] : p.cat === 'daedric' || p.cat === 'casino' || p.cat === 'cemetery' ? DAEDRA[hash(p.real) % DAEDRA.length] : undefined;
  // what has been written by hand for this city (name and lore for the famous places, by their real name)
  const handFile = path.join(HAND, `${metro.id}.json`);
  const hand = new Map(fs.existsSync(handFile) ? JSON.parse(fs.readFileSync(handFile, 'utf8')).map((h) => [h.real, h]) : []);
  const quests = [];
  const needAi = [];
  for (const p of picked) {
    const h = hand.get(p.real);
    const q = { id: `q:${metro.id}:${p.id}`, real: p.real, name: h?.name ?? p.real, cat: p.cat, kind: CATS[p.cat].kind, pic: CATS[p.cat].pic, lat: p.lat, lng: p.lng, lore: h?.lore ?? '', qid: p.qid, famous: p.r >= FAMOUS };
    if (!h && q.famous && GEMINI && KEY && needAi.length < 40) needAi.push({ q, p });
    else if (!h) q.lore = pickLine(p.cat, p.real, { name: p.real, deity: p.deity ?? 'the gods', city: metro.name });
    quests.push(q);
  }
  for (let i = 0; i < needAi.length; i += 8) {
    const batch = needAi.slice(i, i + 8);
    const got = await lore(metro, batch.map((x) => x.p), home);
    batch.forEach((x, k) => { if (got?.[k]) { x.q.name = got[k].name; x.q.lore = got[k].lore; } else x.q.lore = pickLine(x.p.cat, x.p.real, { name: x.p.real, deity: x.p.deity ?? 'the gods', city: metro.name }); });
  }
  fs.writeFileSync(path.join(OUT, `${metro.id}.json`), JSON.stringify({ metro: metro.id, quests }));
  console.log(metro.id, 'wanted', budget, 'found', cand.length, 'wrote', quests.length);
}

const args = process.argv.slice(2).filter((x) => !x.startsWith('--') || x === '--top');
const done = (m) => fs.existsSync(path.join(OUT, `${m.id}.json`));
const list = FLAGS.has('--all') ? [...metros].sort((x, y) => y.pop - x.pop).filter((m) => !done(m))
  : args[0] === '--top' ? [...metros].sort((x, y) => y.pop - x.pop).slice(0, Number(args[1] ?? 30)) : args.map((id) => metros.find((m) => m.id === id)).filter(Boolean);
let next = 0, finished = 0;
const COST_IN = 0.1 / 1e6, COST_OUT = 0.4 / 1e6;   // (dollars a token for a cheap Gemini text model: an assumption, to be checked against the real bill)
async function worker() {
  while (next < list.length) {
    const metro = list[next++];
    try { await one(metro); } catch (e) { console.log(metro.id, 'error', e.message); }
    finished++;
    if (finished % 10 === 0) console.log(`-- ${finished}/${list.length} cities; Gemini ${USED.calls} calls, ${USED.entries} entries, ${USED.input} in / ${USED.output} out tokens, about $${(USED.input * COST_IN + USED.output * COST_OUT).toFixed(3)} (assumed prices)`);
  }
}
await Promise.all(FLAGS.has('--all') ? [worker(), worker(), worker()] : [worker()]);
console.log(`DONE ${finished} cities; Gemini ${USED.calls} calls, ${USED.entries} entries, ${USED.input} in / ${USED.output} out tokens, about $${(USED.input * COST_IN + USED.output * COST_OUT).toFixed(3)} (assumed prices)`);
