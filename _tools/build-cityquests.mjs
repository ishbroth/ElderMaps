// Builds the quest files of the cities from the saved search (no network): the lore written by hand for the landmarks (_tools/cityquests-hand/<metro>.json), the generic lines for everything else.
//   node _tools/build-cityquests.mjs [metro id ...]      none = every city that has a saved search      ->  public/data/cityquests/<metro id>.json
import fs from 'node:fs';
import path from 'node:path';
import { pickLine } from './city-lore-generic.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const RAW = path.join(ROOT, '_data', 'cityquests', 'raw'), HAND = path.join(ROOT, '_tools', 'cityquests-hand'), OUT = path.join(ROOT, 'public', 'data', 'cityquests');
fs.mkdirSync(OUT, { recursive: true });
const CATS = {
  townhall: ['keep', 'townhall'], courthouse: ['keep', 'courthouse'], tavern: ['town', 'tavern'], temple: ['shrine', 'temple'], daedric: ['shrine', 'daedric'], cemetery: ['ruin', 'cemetery'], funeral: ['ruin', 'funeral'],
  bank: ['keep', 'bank'], casino: ['fort', 'casino'], inn: ['town', 'inn'], mage: ['tower', 'mage'], herbs: ['tower', 'herbs'], weapons: ['fort', 'weapons'], guild: ['fort', 'guild'],
};
const DIVINES = ['Akatosh', 'Arkay', 'Dibella', 'Julianos', 'Kynareth', 'Mara', 'Stendarr', 'Zenithar'];
const DAEDRA = ['Sheogorath', 'Molag Bal', 'Mehrunes Dagon', 'Boethiah', 'Azura', 'Hircine', 'Malacath', 'Mephala', 'Meridia', 'Namira', 'Nocturnal', 'Peryite', 'Clavicus Vile', 'Hermaeus Mora', 'Sanguine', 'Vaermina'];
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return h >>> 0; };
const ids = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(RAW).map((f) => f.replace('.json', ''));
for (const id of ids) {
  const rf = path.join(RAW, `${id}.json`);
  if (!fs.existsSync(rf)) { console.log(id, 'no saved search'); continue; }
  const raw = JSON.parse(fs.readFileSync(rf, 'utf8'));
  const hf = path.join(HAND, `${id}.json`);
  const hand = new Map(fs.existsSync(hf) ? JSON.parse(fs.readFileSync(hf, 'utf8')).map((h) => [h.real, h]) : []);
  const quests = [];
  for (const p of raw.picks) {
    const h = hand.get(p.real);
    const deity = p.cat === 'temple' ? DIVINES[hash(p.real) % DIVINES.length] : ['daedric', 'casino', 'cemetery'].includes(p.cat) ? DAEDRA[hash(p.real) % DAEDRA.length] : 'the gods';
    const [kind, pic] = CATS[p.cat];
    // only the places written by hand, and the ordinary ones with the generic lines (no hotel chains, bank branches and the like among the famous: those were left out of the hand-written)
    if (!h && p.famous && ['inn', 'bank'].includes(p.cat)) continue;
    quests.push({ id: `q:${id}:${p.id}`, real: p.real, name: h?.name ?? p.real, cat: p.cat, kind, pic, lat: p.lat, lng: p.lng, lore: h?.lore ?? pickLine(p.cat, p.real, { name: p.real, deity, city: raw.name }), qid: p.qid, famous: !!h });
  }
  fs.writeFileSync(path.join(OUT, `${id}.json`), JSON.stringify({ metro: id, quests }));
  console.log(id, 'quests', quests.length, 'hand-written', quests.filter((q) => q.famous).length);
}
