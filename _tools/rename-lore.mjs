// Changes the real-world names of rivers, seas, mountains, lakes, regions and landmarks that appear INSIDE the written lore into names from the world of the games, by realm
// (the Rocky Mountains become the Jerall Mountains in the Imperial lands, the Atlantic becomes the Eltheric Ocean...).
//   node _tools/rename-lore.mjs          (needs GEMINI_API_KEY in .env.local; reads and rewrites public/data/lore.json; the renames are kept in _data/lore-renames.json)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(import.meta.dirname, '..');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_TEXT_MODEL || 'gemini-flash-latest';
const LORE = path.join(ROOT, 'public', 'data', 'lore.json');
const RENAMES = path.join(ROOT, '_data', 'lore-renames.json');
const lore = JSON.parse(fs.readFileSync(LORE, 'utf8'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// where each place is: the style of its ground (to tell the model which realm's names to use)
const STYLE_NAMES = ['Nordic (Skyrim)', 'Breton (High Rock)', 'Imperial (Cyrodiil)', 'Argonian (Black Marsh)', 'Redguard (Hammerfell)', 'Khajiit (Elsweyr)', 'Hlaalu (Morrowind)', 'Telvanni (Morrowind)', 'Redoran (Morrowind)', 'Velothi (Morrowind)', 'Bosmer (Valenwood)', 'Altmer (Summerset)', 'Fever Isles (Shivering Isles)', 'Orcish (Orsinium)'];
const cityStyles = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/city-styles.json'), 'utf8'));
const { data, info } = await sharp(path.join(ROOT, 'public/data/style-grid.png')).raw().toBuffer({ resolveWithObject: true });
const cities = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/cities.json'), 'utf8'));
const where = (id) => {
  if (cityStyles[id]) return STYLE_NAMES[cityStyles[id] - 1];
  const c = id.startsWith('c:') ? cities.find((x) => `c:${x[0]}:${x[1]}` === id) : null;
  return c ? 'unknown' : 'unknown';
};

// the phrases to look at: capitalised runs of words that are not the place itself
const found = new Map();
for (const [id, lines] of Object.entries(lore)) for (const l of lines) {
  const t = l.replace(/\{n\}/g, '§');
  const re = /(?<![.!?]\s)(?<!^)\b([A-Z][\w'’-]*(?:(?:\s+(?:of|the|de|del|la|le|du|von|van|al|el)\s+|\s+)[A-Z][\w'’-]*){0,3})/g;
  let m;
  while ((m = re.exec(t))) { const p = m[1].trim(); if (p.includes('§') || p.length < 3) continue; if (!found.has(p)) found.set(p, { example: l, realm: where(id), n: 0 }); found.get(p).n++; }
}
const phrases = [...found.entries()];
console.log('phrases', phrases.length);

const renames = fs.existsSync(RENAMES) ? JSON.parse(fs.readFileSync(RENAMES, 'utf8')) : {};
const todo = phrases.filter(([p]) => !(p in renames));
const SEA_HINTS = 'Fixed names to use: Atlantic Ocean = "Eltheric Ocean"; Pacific Ocean = "Padomaic Ocean"; Indian Ocean = "Southern Sea"; Arctic Ocean = "Sea of Ghosts"; Mediterranean Sea = "Inner Sea"; Caribbean Sea = "Topal Sea"; Sea of Japan = "Abecean Sea"; East China Sea = "Eastern Sea"; Tasman and Coral seas = "Shivering Sea"; Gulf of Mexico = "Iliac Bay"; Rocky Mountains = "Jerall Mountains"; Appalachian Mountains = "Valus Mountains"; Mississippi River = "Niben River"; Great Lakes = lakes of the Rumare/Arrius kind (e.g. "Lake Rumare"); Himalayas = "Velothi Mountains" is wrong (those are in Morrowind): use "Throat of the World" only for the highest range; Alps = "Jerall Mountains" is wrong too: use a fitting name like "Colovian Highlands" or "Dragontail Mountains" by realm; Sahara = "Alik\'r Desert"; Andes = "Hist Peaks"; Amazon = "Black River"; Nile = "Nibenay river"-style names. North America = "Tamriel"; Europe = "Tamriel"; Asia = "Akavir"; Africa = "Pyandonea"; South America = "the Black Marsh lands"; Australia = "the Shivering Isles"; keep it consistent: one answer per phrase.';
for (let i = 0; i < todo.length; i += 60) {
  const group = todo.slice(i, i + 60);
  const prompt = `Below are capitalised phrases found inside short fantasy lore lines of a game that re-imagines the real Earth as the world of the Elder Scrolls (provinces such as Cyrodiil, Skyrim, High Rock, Hammerfell, Elsweyr, Valenwood, Black Marsh, Summerset, Morrowind, Orsinium, the Shivering Isles). For each phrase decide: is it the real-world name of a natural feature (river, sea, ocean, bay, gulf, lake, mountain range, mountain, volcano, desert, island, forest, valley, plateau), a region or continent, or a landmark/building/institution/street/district/park (anything that is a real-world proper name)? If so, give a replacement in the style of the world of the Elder Scrolls: use a real Elder Scrolls geographic name where one fits (for example Jerall Mountains for the Rockies, Niben for a great river of the Imperial heartland) and otherwise invent a name in the style of that realm (the realm of the place is given). If a phrase is NOT a real-world proper name (a common word, a title, an invented or generic name, a person's role, or part of a longer phrase that is already handled), answer null. Keep the form of the phrase (a "River X" stays a river, "Lake X" a lake). Never answer with a real-world name. ${SEA_HINTS}
Return ONLY a JSON object mapping each phrase exactly as written to its replacement string or null.

${group.map(([p, v]) => `PHRASE: ${p}\nREALM OF THE PLACE: ${v.realm}\nSEEN IN: ${v.example}`).join('\n\n')}`;
  let out = null;
  for (let attempt = 0; attempt < 4 && !out; attempt++) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, { method: 'POST', headers: { 'x-goog-api-key': KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.4 } }) });
      if (!res.ok) { await wait(3000 * (attempt + 1)); continue; }
      const body = await res.json();
      out = JSON.parse((body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '').replace(/^```json\s*|```\s*$/g, ''));
    } catch { await wait(2000); }
  }
  for (const [p] of group) renames[p] = out && typeof out[p] === 'string' && out[p].trim() && out[p] !== p ? out[p].trim() : null;
  fs.mkdirSync(path.dirname(RENAMES), { recursive: true }); fs.writeFileSync(RENAMES, JSON.stringify(renames, null, 1));
  console.log(`${Math.min(i + 60, todo.length)}/${todo.length}`);
}

// apply: longest phrases first, whole words only
const pairs = Object.entries(renames).filter(([, v]) => v).sort((a, b) => b[0].length - a[0].length);
let changed = 0;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
for (const [id, lines] of Object.entries(lore)) {
  lore[id] = lines.map((l) => {
    let t = l;
    for (const [from, to] of pairs) t = t.replace(new RegExp(`(?<![\\w'’-])${esc(from)}(?![\\w'’-])`, 'g'), to);
    if (t !== l) changed++;
    return t;
  });
}
fs.writeFileSync(LORE, JSON.stringify(lore));
console.log('renamed phrases:', pairs.length, '; lines changed:', changed);
