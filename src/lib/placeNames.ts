// The names of the landmarks of a city (an airport, a convention centre, a space flight centre, a stadium ...). They stay places to be found, but a name must not be a modern one:
//  1. the city's own name in it is the city's name of the realm (San Diego Comic-Con Convention Center -> Bal Diego ...), and so is any other known city in it, and Saint / San / New;
//  2. a kind of place that the realm has no word for (airport, convention centre, space flight centre, stadium, railway station ...) is told as the thing it would be there
//     (a falconry field, a longhouse, a star-watch tower, an arena, a waystation ...), one of several, by the land and the name;
//  3. the noise (Comic-Con, International, Regional ...) is dropped, and a name left over (Marshall) is touched into the land's tongue (Marshallus).

import { KNOWN_PLACES, NAME_OVERRIDES, geoWords, hash, loreName, parkWords, saintWords, type ProvinceId } from './lore';

type Group = 'nord' | 'ash' | 'orc' | 'desert' | 'cat' | 'wood' | 'bret' | 'alt' | 'marsh' | 'imp';
const GROUP: Record<ProvinceId, Group> = {
  skyrim: 'nord', solstheim: 'nord', atmora: 'nord', shivering: 'imp', highrock: 'bret', cyrodiil: 'imp', telvanni: 'ash', redoran: 'ash', hlaalu: 'ash', velothi: 'ash', morrowind: 'ash',
  hammerfell: 'desert', elsweyr: 'cat', valenwood: 'wood', orsinium: 'orc', summerset: 'alt', blackmarsh: 'marsh',
} as Record<ProvinceId, Group>;

interface Kind { re: RegExp; any: string[]; by?: Partial<Record<Group, string[]>> }
const KINDS: Kind[] = [
  { re: /\b(space\s+(flight\s+)?(center|centre|port|complex)|spaceport|space\s+flight|rocket\s+(center|centre|park|garden)|nasa|launch\s+complex)\b/i, any: ['Sky-Forge', 'Star-Forge', 'Celestial Forge', 'Aether Forge'], by: { alt: ['Crystal Sky-Forge', 'Aetherium'], ash: ['Star-Forge', 'Sky-Forge'] } },
  { re: /\b(observatory|planetarium|telescope)\b/i, any: ['Star-Watch Tower', 'Celestial Spire', 'Astrolabe Tower', "Moon-Reader's Tower"], by: { alt: ['Crystal Observatory'], ash: ['Star-Watch Tower'] } },
  { re: /\b(international\s+|regional\s+|municipal\s+|national\s+)*(air\s?port|airfield|aerodrome|airstrip|heliport|airbase)\b/i, any: ['Falconry Field', 'Gryphon Roost', 'Wyvern Aerie', 'Skyrider Landing', 'Roc Roost'], by: { ash: ['Silt Strider Port', 'Strider Port', 'Skiff Landing'], nord: ['Dragon Roost', 'Eagle Aerie', 'Rookery'], desert: ['Roc Roost', 'Caravan Aerie'], cat: ['Caravan Aerie', 'Roc Roost'], wood: ['Canopy Landing', 'Bosmer Perch'], alt: ['Gryphon Aerie', 'Crystal Landing'], orc: ['Wyvern Roost'], marsh: ['Reed Landing', 'Wherry Landing'] } },
  { re: /\b(convention|exhibition|conference|congress|expo)\s+(center|centre|hall|complex)\b|\b(convention|exhibition|conference|congress)s?\b|\bexpo\b/i, any: ['Guildhall', 'Moot Hall', 'Great Hall', 'Assembly Hall', 'Gathering Hall'], by: { nord: ['Longhouse', 'Mead Hall', 'Moot Hall'], ash: ['Skar', 'Council Hall', 'Guildhall'], orc: ['Great Hall', 'Longhall'], desert: ['Caravanserai', 'Great Hall'], alt: ['Crystal Hall', 'Assembly Hall'] } },
  { re: /\b(stadium|ballpark|arena|coliseum|colosseum|speedway|raceway|racetrack|field house|fieldhouse)\b/i, any: ['Arena', 'Colosseum', 'Great Arena', 'Proving Ground', 'Gladiatorium', 'Fighting Pit', 'Champions\' Ring', 'Battle-Ring', 'Combat Yard', 'Sandpit', 'Trial Grounds', 'Blood Court', 'Duelling Green', 'Tourney Field', 'Games Hall'], by: { orc: ['Fighting Pit', 'Proving Ground', 'Blood Court', 'Arena', 'Battle-Ring'], nord: ['Fighting Pit', 'Proving Ground', 'Battle-Ring', 'Champions\' Ring', 'Games Hall'], ash: ['Proving Ground', 'Trial Grounds', 'Gladiatorium', 'Arena'], desert: ['Sandpit', 'Gladiatorium', 'Colosseum', 'Proving Ground'], cat: ['Sandpit', 'Games Hall', 'Proving Ground'], bret: ['Tourney Field', 'Duelling Green', 'Champions\' Ring'], alt: ['Games Hall', 'Duelling Green', 'Colosseum'], imp: ['Colosseum', 'Gladiatorium', 'Arena', 'Great Arena'] } },
  { re: /\b(train|railway|railroad|rail|bus|transit|metro|subway|amtrak|greyhound)\s+(station|terminal|depot|center|centre)\b|\b(union station|grand central|penn station)\b|\b(bus|ferry|ship)\s+terminal\b|\bterminal\b|\btrain\s+station\b/i, any: ['Waystation', 'Coach House', 'Carriage Hall', 'Caravan Station'], by: { ash: ['Silt Strider Stop', 'Waystation'], desert: ['Caravanserai'], cat: ['Caravanserai'] } },
  { re: /\b(hospital|medical\s+(center|centre)|health\s+(center|centre)|clinic|infirmary)\b/i, any: ["Healers' Hall", 'Temple of Healing', 'Infirmary', 'House of Mending'] },
  { re: /\b(university|college|institute|polytechnic|school)\b(\s+of)?/i, any: ['Academy', 'Scriptorium', 'College', 'Lore-Hall'], by: { alt: ['Academy', 'Crystal College'] } },
  { re: /\b(shopping\s+(center|centre|mall)|galleria|mall|outlets?|shops at)\b/i, any: ['Bazaar', 'Market Hall', 'Trading Hall', "Merchants' Row"], by: { desert: ['Grand Bazaar', 'Souk'], cat: ['Grand Bazaar', 'Souk'] } },
  { re: /\b(museum|gallery)\b/i, any: ['Hall of Curiosities', 'Athenaeum', 'Archive of Wonders'] },
  { re: /\b(zoo|aquarium|safari park|wildlife park)\b/i, any: ['Menagerie', 'Great Menagerie', 'Beast-Garden'] },
  { re: /\b(casino|racino)\b/i, any: ['Gaming House', 'Hall of Chance', 'Dice-House'] },
  { re: /\b(city hall|town hall|courthouse|capitol|state house)\b/i, any: ['Moot Hall', 'Hall of Justice', 'Council Hall'], by: { nord: ['Moot Hall', 'Jarl\'s Longhouse'] } },
  { re: /\b(police|sheriff'?s?)\s+(station|department|headquarters)\b|\bpolice\b/i, any: ['Watch House', 'Guard Post', 'Watchhall'] },
  { re: /\bfire\s+(station|department)\b/i, any: ["Fire-Wardens' Hall", 'Fire Watch'] },
  { re: /\b(naval|air force|army|marine corps|coast guard|military)\s*(base|station|air station|depot|camp)?\b/i, any: ['Garrison', 'Barracks', 'Fortress'], by: { nord: ['Garrison', 'Fort'] } },
  { re: /\b(power\s+(plant|station)|refinery|factory|brewery|steel\s*works|foundry|smelter)\b/i, any: ['Great Foundry', 'Forge', 'Smelter'] },
  { re: /\b(hotel|resort|motel|marriott|hilton|hyatt|sheraton|westin|lodge)\b/i, any: ['Grand Inn', 'Hostelry', 'Lodge'] },
  { re: /\b(center|centre|complex|plaza|pavilion)\b/i, any: ['Hall', 'Guildhall', 'Lodge'], by: { nord: ['Longhouse', 'Hall'] } },
];
const NOISE = /\b(comic-?con|international|intl\.?|regional|municipal|national|metropolitan|convention|exhibition|visitors?'?s?|official|the)\b|[()&]/gi;

/** A known city in the text (up to three words long) becomes its name in the land's tongue. Returns the new text and whether a city was found. */
function cityWords(text: string, province: ProvinceId, at?: { lat: number; lng: number }): { text: string; found: boolean } {
  const ws = text.split(' ').filter(Boolean);
  const out: string[] = [];
  let found = false;
  for (let i = 0; i < ws.length; i++) {
    let hit = false;
    for (let n = Math.min(3, ws.length - i); n >= 1 && !hit; n--) {
      const ng = ws.slice(i, i + n).join(' ');
      if (ng.length >= 5 && /^[A-Z]/.test(ng) && (KNOWN_PLACES.has(ng) || NAME_OVERRIDES[ng + '|*'])) { out.push(loreName(ng, province, at)); i += n - 1; hit = true; found = true; }
    }
    if (!hit) out.push(ws[i]);
  }
  return { text: out.join(' '), found };
}

const once = (s: string): string => { const o: string[] = []; for (const w of s.split(' ').filter(Boolean)) if (!o.length || o[o.length - 1].toLowerCase() !== w.toLowerCase()) o.push(w); return o.join(' '); };

/** What a landmark of a city is called in the realm. (`metroReal` is the city's real name; the name is left as it is when it has nothing modern in it.) */
const ARENA_TAIL = /\s+(park|field|grounds?|oval|gardens?|dome|bowl|speedway)$/i;
/** Landmarks the owner has named by hand, by their real name. */
const OWN_NAMES: Record<string, string> = { 'San Diego Comic-Con International': "Bal Diego Wizard's Festival Hall" };
export function landmarkName(real: string, metroReal: string, province: ProvinceId, at?: { lat: number; lng: number }, category?: string): string {
  if (OWN_NAMES[real]) return OWN_NAMES[real];
  return geoWords(real, landmarkNameCore(real, metroReal, province, at, category), province, at);
}
function landmarkNameCore(real: string, metroReal: string, province: ProvinceId, at?: { lat: number; lng: number }, category?: string): string {
  // a 'Park' that is an arena (a ballpark: Petco Park, Fenway Park) is an arena; a real park (category park, or no word of its own) is open country: a knoll, a meadow, a lea ...
  let s = category === 'arena' ? real.replace(ARENA_TAIL, ' Stadium') : parkWords(real, province);   // (a park, a national park, a reserve ... is open country of the land: a knoll, a meadow, a lea, a marsh, grasslands ...)
  if (!s) return real;
  // the city's own name first (it may be written with Saint / San / New in it), then any other known city
  let found = false;
  if (metroReal && new RegExp('\\b' + metroReal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(s)) { s = s.replace(new RegExp('\\b' + metroReal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i'), loreName(metroReal, province, at)); found = true; }
  else { const c = cityWords(s, province, at); s = c.text; found = c.found; }
  s = saintWords(s, province);
  const g = GROUP[province] ?? 'imp';
  for (const k of KINDS) {
    const m = k.re.exec(s);
    if (!m) continue;
    const list = [...(k.by?.[g] ?? []), ...k.any];
    const noun = list[hash(real) % list.length];
    let head = (s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length)).replace(NOISE, ' ').replace(/\s+/g, ' ').replace(/^(of|at)\s+|\s+(of|at)$/gi, '').trim();
    const inn = /^(.+?)\s+(in|at)\s+.+$/.exec(head); if (inn) head = inn[1];   // (University of Alabama in Huntsville: what comes after 'in' is only where it stands)
    if (head.split(' ').length > 3) head = '';   // (a long name of a team or a company is dropped: the city's name stands for it)
    if (!head) { const cityLore = metroReal ? loreName(metroReal, province, at) : ''; head = cityLore; }
    else if (!found && head.split(' ').length <= 2 && /^[A-Z]/.test(head) && !/\d/.test(head)) head = loreName(head, province, at);
    return once(`${head} ${noun}`.trim());
  }
  return s;
}
