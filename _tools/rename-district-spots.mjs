// THE PLOTTED PLACES ARE NAMED BY THE PEOPLE OF THE SQUARE THEY STAND IN: a shop, tavern or landmark inside another people's district takes a name in that people's manner.
//   node _tools/rename-district-spots.mjs [metro ...]      (no names: every city with squares)       run again after the squares change: only places whose people changed are renamed
// Shops and taverns (public/data/hoodplaces) take names from the word lists of _tools/hood-names.mjs (free); landmarks (public/data/cityquests) are renamed, with their line of lore, by the text model.
import fs from 'node:fs';
import path from 'node:path';
import { loreNameFor, STYLE_VOCAB } from './hood-names.mjs';
const ROOT = path.resolve(import.meta.dirname, '..'), DATA = path.join(ROOT, 'public', 'data');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/"/g, '')]));
const KEY = env.GEMINI_API_KEY, MODEL = process.env.GEMINI_TEXT_MODEL || 'gemini-flash-lite-latest', STORE = `${env.VITE_SUPABASE_URL.replace(/\/$/, '')}/storage/v1/object/public/gazetteer/hoods/`;
const districts = JSON.parse(fs.readFileSync(path.join(DATA, 'districts.json'), 'utf8'));
const PEOPLE = { nordic: 'Nord (Skyrim)', breton: 'Breton (High Rock)', imperial: 'Imperial (Cyrodiil)', argonian: 'Argonian (Black Marsh)', redguard: 'Redguard (Hammerfell)', khajiit: 'Khajiit (Elsweyr)', hlaalu: 'Dunmer of House Hlaalu', telvanni: 'Dunmer of House Telvanni', redoran: 'Dunmer of House Redoran', velothi: 'Dunmer of the Velothi temple faith', bosmer: 'Bosmer (Valenwood)', altmer: 'Altmer (Summerset)', oblivion: 'daedra-touched folk of the Deadlands', orcish: 'Orsimer (Orsinium)', dwarven: 'keepers of the old Dwemer quarter' };
const slug = (t) => t.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'hood';
const squaresOf = (j) => (j.v === 2 ? j.h.map((r) => ({ id: r[7] || slug(r[0]), style: j.st[r[5]], south: (j.o[0] + r[1]) / 1e5, west: (j.o[1] + r[2]) / 1e5, north: (j.o[0] + r[1] + r[3]) / 1e5, east: (j.o[1] + r[2] + r[4]) / 1e5 })) : j.hoods ?? []);
const USED = { calls: 0, input: 0, output: 0, shops: 0, landmarks: 0, missed: 0 };

async function ask(style, batch) {
  const v = STYLE_VOCAB[style];
  const prompt = `You rename map entries for a fantasy game in the world of The Elder Scrolls. Every entry below stands in a district of the ${PEOPLE[style]} inside a city of another people. Give each a NEW name in the language and manner of the ${PEOPLE[style]} (words in their spirit: ${[...v.adj.slice(0, 5), ...v.hall].join(', ')}), keeping a hint of the real name's sound or meaning and what kind of place it is, and ONE or TWO sentences of lore in that people's voice. Keep any god or Daedric Prince the old lore names. No real-world facts, no rude words, every name different. Return ONLY a JSON array of objects {"name": "...", "lore": "..."} in the same order.\n\n${JSON.stringify(batch.map((q) => ({ real: q.real, kind: q.cat, oldName: q.name, oldLore: q.lore })))}`;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, { method: 'POST', headers: { 'x-goog-api-key': KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.9, responseMimeType: 'application/json' } }) });
      if (!res.ok) { await new Promise((r) => setTimeout(r, 3000 * (attempt + 1))); continue; }
      const body = await res.json();
      USED.calls++; USED.input += body.usageMetadata?.promptTokenCount ?? 0; USED.output += (body.usageMetadata?.candidatesTokenCount ?? 0) + (body.usageMetadata?.thoughtsTokenCount ?? 0);
      const arr = JSON.parse(String(body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '').replace(/^```json\s*|```\s*$/g, ''));
      if (Array.isArray(arr) && arr.length === batch.length && arr.every((a) => typeof a.name === 'string' && a.name.trim() && typeof a.lore === 'string')) return arr;
    } catch { /* again */ }
  }
  return null;
}

async function city(metro) {
  const r = await fetch(`${STORE}${metro}.json?t=${Date.now()}`); if (!r.ok) return;
  const squares = squaresOf(await r.json()), home = districts.styles[(districts.m[metro]?.[0] ?? 3) - 1];
  const styleAt = (p) => squares.find((h) => p.lat >= h.south && p.lat <= h.north && p.lng >= h.west && p.lng <= h.east)?.style;
  const shopsFile = path.join(DATA, 'hoodplaces', metro + '.json'), questsFile = path.join(DATA, 'cityquests', metro + '.json');
  if (fs.existsSync(shopsFile)) {
    const d = JSON.parse(fs.readFileSync(shopsFile, 'utf8')), oldFile = path.join(ROOT, 'public', 'atlas', 'hoods', metro + '.json');
    const old = new Map(fs.existsSync(oldFile) ? JSON.parse(fs.readFileSync(oldFile, 'utf8')).hoods.map((h) => [h.id, h.style]) : []);
    const used = new Set(d.places.map((p) => p.name)); let n = 0;
    for (const p of d.places) { const s = styleAt(p); if (!s || s === (p.style ?? old.get(p.hood) ?? home)) continue; p.name = loreNameFor(s, p.cat, p.real + p.hood, used); p.style = s; n++; }
    if (n) fs.writeFileSync(shopsFile, JSON.stringify(d));
    USED.shops += n;
  }
  if (fs.existsSync(questsFile)) {
    const d = JSON.parse(fs.readFileSync(questsFile, 'utf8')), by = new Map();
    for (const q of d.quests) { const s = styleAt(q) ?? home; if (s !== (q.style ?? home) && STYLE_VOCAB[s]) by.set(s, [...(by.get(s) ?? []), q]); }
    let n = 0; const names = new Set(d.quests.map((q) => q.name));
    for (const [s, list] of by) for (let i = 0; i < list.length; i += 20) {
      const batch = list.slice(i, i + 20), got = await ask(s, batch);
      if (!got) { USED.missed += batch.length; continue; }
      batch.forEach((q, k) => { let name = got[k].name.trim(); for (let x = 2; names.has(name); x++) name = `${got[k].name.trim()} ${'I'.repeat(x)}`; names.add(name); q.name = name; if (got[k].lore.trim()) q.lore = got[k].lore.trim(); q.style = s; n++; });
    }
    if (n) fs.writeFileSync(questsFile, JSON.stringify(d));
    USED.landmarks += n;
  }
}

let list = process.argv.slice(2);
if (!list.length) list = fs.readdirSync(path.join(ROOT, '_data', 'hoods-pack')).map((f) => f.slice(0, -5));
let at = 0, done = 0;
await Promise.all(Array.from({ length: Math.min(8, list.length) }, async () => { while (at < list.length) { const m = list[at++]; try { await city(m); } catch (e) { console.log(m, String(e.message ?? e).slice(0, 100)); } if (++done % 25 === 0) console.log(done, 'of', list.length, JSON.stringify(USED)); } }));
console.log('done', list.length, 'cities', JSON.stringify(USED));
