import { townCentre } from './townCentre';
// The Earth, re-drawn as an old fantasy realm. (The province ids are working names; what people read are the names below, which are our own.) Every country belongs to one of the provinces (or islands or lost continents), and each province has its
// own mood: a tint for the land, an ink for its labels, and a way of naming towns. Real names are bent to fit: "Seattle" becomes "Seattlestead" in Skyrim,
// "Seattle-mont" in High Rock. The bending is by a hash of the name, so a place is always called the same thing.

export type ProvinceId =
  | 'skyrim' | 'highrock' | 'hammerfell' | 'orsinium' | 'elsweyr' | 'valenwood' | 'morrowind' | 'summerset' | 'shivering' | 'cyrodiil' | 'blackmarsh' | 'solstheim' | 'atmora'
  // the great houses of the ash country: each has the voice of Morrowind in its own way (no label of their own on the map: the realm's name there is Morrowind)
  | 'telvanni' | 'redoran' | 'hlaalu' | 'velothi';

type House = 'telvanni' | 'redoran' | 'hlaalu' | 'velothi';

export interface Province {
  id: ProvinceId;
  name: string;
  /** What the real land is, in small print. */
  real: string;
  /** The tint laid over the land, and the ink of its labels and crests. */
  tint: string;
  ink: string;
  /** Where its name is written on the world map (none for the houses of the ash country). */
  label?: { lat: number; lng: number };
  /** Our own name for the realm (kept for going back: see REALM_NAMES). */
  ownName?: string;
  /** How names are made: {b} is the real name, cut to a stem. */
  patterns: string[];
  /** One line of what the land is like. */
  blurb: string;
}

const REALMS: Record<Exclude<ProvinceId, House>, Province> = {
  skyrim: { id: 'skyrim', name: 'Hoarfell', real: 'Scandinavia', tint: '#8fa3b5', ink: '#f2f2ee', label: { lat: 63, lng: 15 }, blurb: 'Snow, pine and old stone. Home of the northern clans.',
    patterns: ['{b}stead', '{b}helm', '{b}hold', 'Fort {b}', '{b}winter', '{b}fall', '{b}wood', '{b} Watch'] },
  highrock: { id: 'highrock', name: 'Highmere', real: 'Europe and the British Isles', tint: '#7c5a8a', ink: '#e6dff0', label: { lat: 49, lng: 9 }, blurb: 'Castles, fog and fjords. Knights and mages of the misty keeps.',
    patterns: ['{b}mont', '{b}ford', '{b}vale', 'Castle {b}', '{b}wood', '{b}hall', '{b}ton', 'Fort {b}'] },
  hammerfell: { id: 'hammerfell', name: 'Sunreach', real: 'North Africa and Arabia', tint: '#c79a4e', ink: '#2b1a08', label: { lat: 27, lng: 22 }, blurb: 'Sandstone domes under a hard sun. The finest sword-masters in the world.',
    patterns: ['{b}ak', '{b}kar', 'Port {b}', '{b} Oasis', '{b}bek', '{b}nal', '{b}ra'] },
  orsinium: { id: 'orsinium', name: 'The Tuskholds', real: 'Sub-Saharan Africa', tint: '#6f7f56', ink: '#e5ecd6', label: { lat: -8, lng: 23 }, blurb: 'Stronghold country: basalt, iron and the stubborn pride of the orc clans.',
    patterns: ['{b}gash', 'Dun {b}', '{b}-bur', '{b} Stronghold', '{b}gul', 'Mor {b}', '{b}ukh'] },
  elsweyr: { id: 'elsweyr', name: 'Sunmane Reach', real: 'The Indian subcontinent', tint: '#d8a24a', ink: '#3a2410', label: { lat: 22, lng: 79 }, blurb: 'Moon-sugar fields, savanna and sun-baked clay. Cat-folk caravans cross it.',
    patterns: ['{b}rai', '{b}dar', '{b} Sands', '{b}ra', 'Ri{b}', '{b}khan'] },
  valenwood: { id: 'valenwood', name: 'The Verdance', real: 'China, Southeast Asia and southwest Asia', tint: '#4d7a3a', ink: '#e5f1d3', label: { lat: 33, lng: 105 }, blurb: 'Canopy cities in living trees. The wood-elves eat no plant they have not asked.',
    patterns: ['{b}wynn', '{b}wood', '{b}ael', '{b} Grove', 'Green {b}', '{b}rim'] },
  morrowind: { id: 'morrowind', name: 'The Cinderlands', real: 'Russia, Siberia and the steppe', tint: '#8c4a3a', ink: '#f1d9c8', label: { lat: 60, lng: 85 }, blurb: 'Ash, basalt and mushroom towers beneath the red volcano. Proud houses and old grudges.',
    patterns: ['{b} Thar', 'Dur {b}', '{b}vek', 'Vel {b}', '{b}ras', '{b}ven', 'Kor {b}'] },
  summerset: { id: 'summerset', name: 'The Gilded Isle', real: 'Japan', tint: '#d6c27a', ink: '#2a2610', label: { lat: 37, lng: 138 }, blurb: 'Crystal spires and gardens in the sun. The high elves count their years in thousands.',
    patterns: ['{b}dil', '{b}iel', '{b}mar', '{b}wyn', 'Alin {b}', '{b}sethil'] },
  shivering: { id: 'shivering', name: 'The Fever Isles', real: 'Australia and Indonesia', tint: '#c15a9c', ink: '#fbe6f5', label: { lat: -24, lng: 134 }, blurb: 'A mad god\'s realm where nothing is quite as it was.',
    patterns: ['{b} Bliss', 'New {b}', '{b}-Split', '{b}nettle', 'Crooked {b}', '{b} Crucible'] },
  cyrodiil: { id: 'cyrodiil', name: 'Aurelia', real: 'North America', tint: '#a9863f', ink: '#2c2412', label: { lat: 42, lng: -100 }, blurb: 'The imperial heartland: marble, rivers and roads that all lead to one city.',
    patterns: ['{b}ia', '{b}um', '{b}us', '{b}icus', 'Fort {b}', '{b}ium'] },
  blackmarsh: { id: 'blackmarsh', name: 'The Sunken Mire', real: 'South America', tint: '#3f6a5a', ink: '#d9efe3', label: { lat: -12, lng: -60 }, blurb: 'Mangrove and hist-tree swamp, home of the lizard-folk.',
    patterns: ['{b} Hist', 'Shadow {b}', '{b}hill', '{b}moor', '{b}-Tava', 'Hist {b}'] },
  solstheim: { id: 'solstheim', name: 'Rimeholm', real: 'Greenland', tint: '#a8b8c4', ink: '#f2f2ee', label: { lat: 73, lng: -41 }, blurb: 'Snow in the north, ash in the south. An island of old stone and a long winter.',
    patterns: ['Fort {b}', '{b} Rock', 'Crow {b}', '{b}stead', 'Hel {b}'] },
  atmora: { id: 'atmora', name: 'Old Rime', real: 'Antarctica', tint: '#d4e3ee', ink: '#1d2a36', label: { lat: -78, lng: 20 }, blurb: 'The frozen homeland the northern clans left behind.',
    patterns: ['{b}thar', '{b}mor', '{b}ur', 'Old {b}'] },
};

/** The realms, and the four houses of the ash country (which take their place on the map from the style regions, not from a country). */
export const PROVINCES: Record<ProvinceId, Province> = {
  ...REALMS,
  telvanni: { id: 'telvanni', name: 'Telvanni', real: 'Russia and the far north', tint: '#5f9a9c', ink: '#e0f0ee', blurb: 'Towers grown from living fungus, and wizard-lords who plan in centuries.', patterns: ['Tel {b}', '{b} Mora', '{b}ruhn', 'Tel {b}ora', '{b}vos', 'Tel {b}naga'] },
  redoran: { id: 'redoran', name: 'Redoran', real: 'The mountains of the Caucasus and Central Asia', tint: '#8c6040', ink: '#f3dcd2', blurb: 'Domed halls of dark shell and mudbrick, and a people who put duty before comfort.', patterns: ['Ald {b}', '{b} Gan', 'Maar {b}', '{b}nis', "Ald'{b}", '{b}ruhn Gan'] },
  hlaalu: { id: 'hlaalu', name: 'Hlaalu', real: 'The trading coasts and borderlands', tint: '#c49a78', ink: '#2e2012', blurb: 'Plank walkways, canals and counting-houses, where everything is for sale at a fair price.', patterns: ['Hla {b}', '{b} Oad', 'Gnaar {b}', '{b}mora', '{b}ran', 'Port {b}'] },
  velothi: { id: 'velothi', name: 'Velothi', real: 'The old temple lands', tint: '#58566f', ink: '#e4e2ee', blurb: 'Vast smooth-walled cantons of ochre stone, canals, braziers and the long memory of the ancestors.', patterns: ['Ald {b}', '{b}vec', 'Molag {b}', '{b} Mar', 'Ald {b}vec'] },
};

/** The realm a place's style belongs to when it is at home: the great houses of the ash country are Morrowind, and the icy north's lands (Solstheim, Atmora) are Skyrim's. */
export const realmFamily = (p: ProvinceId): ProvinceId => (p === 'telvanni' || p === 'redoran' || p === 'hlaalu' || p === 'velothi' ? 'morrowind' : p === 'solstheim' || p === 'atmora' ? 'skyrim' : p);
/** A place whose style is not the one of the region of the large map it stands in is an outpost of that style (Jacksonville is an outpost of the Black Marsh). */
export const isOutpost = (realm: ProvinceId, home: ProvinceId): boolean => realmFamily(realm) !== realmFamily(home);

/** Whether the realms show the games' own names on the map and the cards ('elder'), or our own ('own'). Set it to 'own' to go back at once. */
export const REALM_NAMES: 'elder' | 'own' = 'elder';
const ELDER_NAMES: Partial<Record<ProvinceId, string>> = {
  skyrim: 'Skyrim', highrock: 'High Rock', hammerfell: 'Hammerfell', orsinium: 'Orsinium', elsweyr: 'Elsweyr', valenwood: 'Valenwood', morrowind: 'Morrowind', summerset: 'Summerset Isle', shivering: 'The Shivering Isles',
  cyrodiil: 'Cyrodiil', blackmarsh: 'Black Marsh', solstheim: 'Solstheim', atmora: 'Atmora',
};
for (const id of Object.keys(ELDER_NAMES) as ProvinceId[]) { PROVINCES[id].ownName = PROVINCES[id].name; if (REALM_NAMES === 'elder') PROVINCES[id].name = ELDER_NAMES[id] as string; }

const SCANDI = new Set(['NOR', 'SWE', 'FIN', 'DNK', 'ISL']);
const NORTH_AFRICA_ARABIA = new Set(['SAU', 'YEM', 'OMN', 'ARE', 'QAT', 'KWT', 'BHR', 'JOR', 'IRQ', 'SYR', 'LBN', 'ISR', 'PSX', 'PSE', 'CYP']);
const SUBCONTINENT = new Set(['IND', 'PAK', 'BGD', 'LKA', 'NPL', 'BTN', 'MDV']);
const STEPPE = new Set(['RUS', 'KAZ']);
const HAMMERFELL_EAST = new Set(['IRN', 'TUR', 'ARM']);                                   // (the territory: Iran, Turkey, Armenia stand in Hammerfell)
const MORROWIND_EAST = new Set(['GEO', 'AZE', 'UZB', 'TKM', 'TJK', 'KGZ']);              // (Georgia, Azerbaijan and Central Asia stand in Morrowind; Kazakhstan already does)
const CHINA_SEA = new Set(['CHN', 'TWN', 'PRK', 'KOR', 'THA', 'VNM', 'LAO', 'KHM', 'MMR', 'MYS', 'PHL', 'BRN', 'SGP', 'TLS']);
const SHIVERING = new Set(['AUS', 'NZL', 'IDN', 'PNG', 'FJI', 'SLB', 'VUT', 'NCL']);

/** The province of a country, by its ISO three-letter code and continent (as Natural Earth writes them). */
export function provinceOf(iso3: string, continent: string, subregion: string): ProvinceId {
  if (iso3 === 'GRL') return 'solstheim';
  if (iso3 === 'ATA' || continent === 'Antarctica') return 'atmora';
  if (SCANDI.has(iso3)) return 'skyrim';
  if (iso3 === 'JPN') return 'summerset';
  if (STEPPE.has(iso3) || MORROWIND_EAST.has(iso3)) return 'morrowind';
  if (HAMMERFELL_EAST.has(iso3)) return 'hammerfell';
  if (iso3 === 'AFG') return 'elsweyr';   // (Afghanistan: the Elsweyr territory, whatever its outposts are)
  if (iso3 === 'MNG') return 'valenwood';   // (Mongolia, like Tibet, is Valenwood)
  if (SUBCONTINENT.has(iso3)) return 'elsweyr';
  if (SHIVERING.has(iso3) || continent === 'Oceania') return 'shivering';
  if (NORTH_AFRICA_ARABIA.has(iso3)) return 'hammerfell';
  if (CHINA_SEA.has(iso3)) return 'valenwood';
  if (continent === 'Africa') return /Northern/i.test(subregion) ? 'hammerfell' : 'orsinium';
  if (continent === 'Europe') return 'highrock';
  if (continent === 'North America') return 'cyrodiil';
  if (continent === 'South America') return 'blackmarsh';
  if (continent === 'Asia') return 'valenwood';
  return 'cyrodiil';
}

/** Each real point on Earth, to a province, for places that are only coordinates (a metro, a waterfall): the nearest country's province by its bounding box. */
export interface CountryBox { province: ProvinceId; iso3: string; minLat: number; maxLat: number; minLng: number; maxLng: number; area: number }

// ---- names ----
export const hash = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

/** The stem of a real name: first word(s), letters only, accents folded, with a closing vowel dropped so a suffix joins neatly. */
function stem(name: string): string {
  const folded = name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\(.*?\)/g, '').split(/[,/]/)[0].replace(/[^A-Za-z' -]/g, '').trim();
  const words = folded.split(/\s+/).filter(Boolean);
  const first = words[0] ?? folded;
  return (words.length > 1 && first.length <= 4 ? `${first} ${words[1]}` : first).slice(0, 14);
}

/** A real name cut back so a suffix joins it smoothly (a single word; longer names are cut at nine letters). */
export function blend(base: string, suffix: string): string {
  if (/[ -]/.test(base) || base.length <= 4) return base;
  const cons = (c: string) => /[^aeiouy]/i.test(c);
  let lead = 0; for (const ch of suffix) { if (cons(ch)) lead++; else break; }
  const trail = (t: string) => { let n = 0; for (let i = t.length - 1; i >= 0 && cons(t[i]); i--) n++; return n; };
  const clean = (t: string) => trail(t) + lead <= 2;   // (no more than two consonants run together where the name meets the suffix)
  // the name cut back so the suffix joins it: its closing vowels come off first, but a name is only cut where the join is clean; where it is not, the name is cut back to its last vowel (Charlest + mont: Charlemont), or its vowel is given back (Accr + gash: Accragash, Mumb + stead: Mumbastead). A vowel is never taken out of the middle of a name.
  let g = base.replace(/gh$/i, 'g').replace(/h$/i, '');
  const loose = [g];
  if (g.length > 7) { g = g.replace(/(us|um|ia|on|an|ey|ay|ie)$/i, ''); if (g !== loose[0]) loose.push(g); }
  while (g.length > 4 && /[aeiouy]$/i.test(g)) { g = g.slice(0, -1); loose.push(g); }
  const order: string[] = [];
  const most = loose[loose.length - 1];
  order.push(most);
  for (let c = most.slice(0, -1); c.length > 4; c = c.slice(0, -1)) order.push(c);   // (cut back)
  for (let i = loose.length - 2; i >= 0; i--) order.push(loose[i]);                     // (the vowels given back)
  let pick = order.find((c) => clean(c) && c.length <= 9) ?? order.find((c) => clean(c)) ?? most;
  if (pick.length > 9) { pick = pick.slice(0, 9); while (pick.length > 4 && /[aeiouy]$/i.test(pick)) pick = pick.slice(0, -1); }
  if (pick.slice(-1).toLowerCase() === suffix[0].toLowerCase()) pick = pick.slice(0, -1);
  return pick;
}

/** A Breton name with Fort fused into it: the front of the name given to Fort (Barnstable becomes Fortstable) or the back of it (Barnfort). */
export function fortBlend(base: string, h: number): string {
  const w = base.replace(/[^A-Za-z]/g, '');
  const vowel = (c: string) => /[aeiouy]/i.test(c);
  // the words a place name is so often built from: split there, so the name's own words are what Fort is joined to (Spring|field, Barn|stable)
  const part = /(field|stable|ville|burgh|burg|bury|mouth|port|chester|cester|wood|land|town|view|haven|worth|hill|ridge|dale|vale|side|bridge|stone|wick|well|ford|ham|ton)$/i.exec(w);
  const head = (): string => {
    if (part && w.length - part[0].length >= 4) return `${w.slice(0, w.length - part[0].length)}fort`;
    let i = 4; while (i < w.length - 2 && vowel(w[i - 1])) i++;
    return `${w.slice(0, i)}fort`;
  };
  let out: string;
  if (w.length < 6) out = `${w}fort`;
  else if (h % 2 === 0) {
    // Fort in place of the front of the name: the back of it from where its last word or syllable begins (Barnstable: Fortstable)
    if (part && part[0].length >= 4) out = `Fort${part[0].toLowerCase()}`;
    else {
      let j = Math.ceil(w.length / 2);
      while (j < w.length - 2 && !(!vowel(w[j]) && vowel(w[j + 1]))) j++;
      if (j >= w.length - 2) out = head();
      else {
        if (j > 2 && /^(st|sp|sc|sk|tr|pl|br|cl|gr|fl|bl|cr|dr|fr|pr|sl|sm|sn|sw|th|ch|sh|wh)$/i.test(w.slice(j - 1, j + 1))) j--;
        out = `Fort${w.slice(j).toLowerCase()}`;
      }
    }
  } else out = head();
  return out.charAt(0).toUpperCase() + out.slice(1);
}

/** The lore name of a real place in a province. Famous names stay recognisable; it only adds the flavour of the land. */
/** Names chosen by hand for a place (by its real name and the realm it stands in), which win over the made-up ones. */
export const NAME_OVERRIDES: Record<string, string> = {
  'Las Vegas|*': 'Mar Vega',
  'Boise|*': 'Boisetta',
  'Amarillo|*': 'Ald\'marillo',
  'Riverside|*': 'Riverskar',
  'Tijuana|*': 'Aldjuana',
  'Dallas|*': 'Dallasus',
  'Havana|*': 'Kavana',
  'London|*': 'Lunden',
  'Belo Horizonte|*': 'Below Horizon',
  'Madrid|*': 'Madridge',
  'Barcelona|*': 'Barcelonus',
  'Paris|*': 'Paree',
  'Rome|*': 'Romus',
  'Naples|*': 'Naplus',
  'Denver|*': 'Denvus',
  'Phoenix|*': 'Vaynix',
  'Omaha|*': 'Omahia',
  'Norwich|*': 'Norwichum',
  'Springfield|*': 'Springcastle',
  'Springfield|cyrodiil': 'Springcastle', 'Springfield|highrock': 'Springcastle', 'Springfield|skyrim': 'Springcastle', 'Springfield|hammerfell': 'Springcastle',
  'Worcester|*': 'Lorecester',
  'Syracuse|*': 'Fort Syracus',
  'Green Bay|*': 'Green Fjord',
  'Sault Ste. Marie|*': 'Salt Sanctum',
  'Sault Sainte Marie|*': 'Salt Sanctum',
  'Sault Ste Marie|*': 'Salt Sanctum',
  'Knoxville|*': 'Knoxvale',
  'Chattanooga|*': 'Chattanora',
  'Nashville|*': 'Nashvale',
  'Memphis|*': 'Memfist',
  'Birmingham|*': 'Burningham',
  'Huntsville|*': 'Huntvile',
  'Mobile|*': 'Mog Bile',
  'Pensacola|*': 'Pensacolagh',
  'Toledo|*': 'Toledus',
  'Dayton|*': 'Daytonia',
  'South Bend|*': 'The Southern Bend',
  'Fort Wayne|*': 'Fort Waynum',
  'Halifax|*': 'Helgenfax',
  'Ottawa|*': 'Otticus',
  'Allentown|*': 'Allentunum',
  'Harrisburg|*': 'Harrisburl',
  'Reading|*': 'Readingdom',
  'Baton Rouge|*': 'Shadow Rouge',
  'Lafayette|*': 'Leafyette',
  'Lake Charles|*': 'Swamp Charles',
  'Port Arthur|*': 'Moor Arthur',
  'Galveston|*': 'Galvhiston',
  'Gulfport|*': 'Gulfmorg',
  'Biloxi|*': 'Biloxusk',
  'Tallahassee|*': 'Tallahissee',
  'Tampa|*': 'Swampa',
  'Orlando|*': 'Moorlando',
  'Palm Coast|*': 'Sunken Palm Coast',
  'West Palm Beach|*': 'West Palm Bog',
  'Fort Lauderdale|*': 'Moor Laudervale',
  'Buffalo|*': 'Buffalus',
  'Albany|*': 'Albanus',
  'Charleston|*': 'Charlemont',
  'Salt Lake City|*': 'Lake Saltum',
  'Seattle|*': 'Sea Tel',
  'Vancouver|*': 'Voscouver',
  'Victoria|*': 'Victnaga',
  'Jacksonville|blackmarsh': 'Jacksonvale',
  'New Orleans|*': 'Newt Orleans',
  'Baltimore|*': 'Baltimora',
  'Buenos Aires|*': 'Good Air',
  'Montevideo|*': 'Montvidale',
  'Santiago|*': 'Sanctumago',
  'Lima|*': 'Leamist',
  'Los Angeles|*': 'Vos Andules',
  'Bakersfield|*': 'Bakersfolly',
  'Grand Rapids|*': 'Epic Rapids',
  'Madison|*': 'Madistead',
  'Greenville|*': 'Greenvale',
  'Columbia|*': 'Columbica',
  'Raleigh|*': 'Raleia',
  'Fayetteville|*': 'Fayettevale',
  'High Point|*': 'High Keep',
  'Québec|*': 'Quevec',
  'Moscow|*': 'Tel Moscora',
  'Lagos|*': 'Lagash',
  'Stockholm|*': 'Stockhelm',
  'Helsinki|*': 'Hellsink',
  'Gothenburg|*': 'Gothenhold',
  'Göteborg|*': 'Gothenhold',
  'Copenhagen|*': 'Copenfell',
  'Saint Petersburg|*': 'Skar Petersburrow',
  'St. Petersburg|*': 'Skar Petersburrow',
  'St Petersburg|*': 'Skar Petersburrow',
  'San Antonio|hlaalu': 'Purta Antonio',
  'San Antonio|khajiit': 'Purta Antonio',
  'Montreal|*': 'Fortreal',
  'Montréal|*': 'Fortreal',
  // the great cities of the middle of the continent, in any realm
  'Houston|*': 'Hisston',
  'Atlanta|*': 'Ashlanta',
  'Miami|*': 'Marshami',
  'Fort Worth|*': 'WorthHold',
  'Oklahoma City|*': 'Oklahomalia',
  'Kansas City|*': 'Kansatch',
  'St. Louis|*': 'Sanctum Lus',
  'Saint Louis|*': 'Sanctum Lus',
  'Athens|*': 'Athenius',
  'Chicago|*': 'Chicagus',
  'Porto Alegre|*': 'Port Joy',
  'Curitiba|*': 'Curitibia',
  'Luanda|*': 'Sloughanda',
  'Brazzaville|*': 'Brazzamoor',
  'Salvador|*': 'Salvagul',
  'Oceanside|*': 'Oceanshire',
  'São Paulo|*': 'Sanctum Paulum',
  'Sao Paulo|*': 'Sanctum Paulum',
  'Recife|*': 'Hissife',
  'Fortaleza|*': 'Mooraleza',
  'Kinshasa|*': 'Kinsavage',
  'Pointe-Noire|*': 'Point Black',
  'Pointe Noire|*': 'Point Black',
  'Libreville|*': 'Librevale',
  'Douala|*': 'Shadowuala',
  'Port Harcourt|*': 'Port Hardcut',
  'Nairobi|*': 'Dun-airobi',
  'Dar es Salaam|*': 'Skar Es Saalam',
  'Mogadishu|*': 'Morvayndishu',
  'Djibouti|*': 'Djib-oad',
  'Jeddah|*': 'Jeddahara',
  'Makkah|*': 'Ald Makka',
  'Mecca|*': 'Ald Makka',
  'Riyadh|*': 'Riyah Dune',
  'Anchorage|*': 'Anger-rage',
  'Gold Coast|*': 'Gold Crucible',
  'Newcastle|shivering': 'Nightcastle',
  'Maracaibo|*': 'Marshacaibo',
  'Caracas|*': 'Carackhiss',
  'Goiânia|*': 'Goj-Ania',
  'Goiania|*': 'Goj-Ania',
  'Guatemala City|*': 'Guar-Temala',
  'Ciudad de Guatemala|*': 'Guar-Temala',
  'California|*': 'Califurnum',
  'Detroit|*': 'Carriage City',
  'Cleveland|*': 'Clevelum',
  'Cincinnati|*': 'Cincinnium',
  'Providence|*': 'Provincewood',
  'Boston|*': 'Bostoak',
  'Portland|*': 'Courtland',
  'Louisville|*': 'Louisvale',
  'Lexington|*': 'Lexingdom',
  'Richmond|*': 'Richcastle',
  'Norfolk|*': 'Norfell',
  'Charlotte|*': 'Charlet',
  'Wilmington|*': 'Wilmingus',
  'Virginia Beach|*': 'Virginiumshore',
  'Columbus|*': 'Columbicus',
  'Indianapolis|*': 'Indianepulum',
  'Minneapolis|*': 'Manyriverspass',
  'Toronto|*': 'Torontus',
  'Mexico City|*': 'Mexingdom',
  'Rio de Janeiro|*': 'Swamp of January',
  'Honolulu|*': 'Honorlikely',
  'Winnipeg|*': 'Winterpeg',
  'Kitchener|*': 'Kvitchner',
  'Canberra|*': 'Canbury',
  'Brisbane|*': 'Brinsane',
  'Sydney|*': 'Sydness',
  'Perth|*': 'Pyrth',
  'Jakarta|*': 'Jokedarker',
  'Milwaukee|*': 'Millwater',
  'Pittsburgh|*': 'Pittsburen',
  'Washington|*': 'Imperial City',
  'Philadelphia|*': 'Phillyus',
  'New York|*': 'Olde Yorkum',
  'New York City|*': 'Olde Yorkum',
  'San Diego|*': 'Bal Diego',
  'Ciudad Juárez|*': 'Gnaarez',
  'Ciudad Juarez|*': 'Gnaarez',
};

/** Places that share a name with a great city but are not it (the other Columbus, Washington, Cleveland and Miami are ordinary towns), told apart by where they stand: the great city's own spot, and how near counts. */
type At = { lat: number; lng: number; within: number };
const GREAT_CITY_AT: Record<string, At | At[]> = {
  London: { lat: 51.51, lng: -0.13, within: 0.6 }, Madrid: { lat: 40.42, lng: -3.7, within: 0.5 }, Barcelona: { lat: 41.39, lng: 2.16, within: 0.4 }, Paris: { lat: 48.85, lng: 2.35, within: 0.5 }, Rome: { lat: 41.89, lng: 12.51, within: 0.5 }, Naples: { lat: 40.85, lng: 14.27, within: 0.4 },
  Denver: { lat: 39.74, lng: -104.99, within: 0.4 }, Phoenix: { lat: 33.45, lng: -112.07, within: 0.4 },
  Omaha: { lat: 41.26, lng: -95.94, within: 0.4 },
  'Grand Rapids': { lat: 42.96, lng: -85.67, within: 0.4 }, Madison: { lat: 43.07, lng: -89.4, within: 0.4 }, Greenville: { lat: 34.85, lng: -82.39, within: 0.4 }, Columbia: { lat: 34.0, lng: -81.03, within: 0.4 },
  Raleigh: { lat: 35.77, lng: -78.64, within: 0.4 }, Fayetteville: { lat: 35.05, lng: -78.88, within: 0.4 }, 'High Point': { lat: 35.96, lng: -80.0, within: 0.4 },
  Norwich: { lat: 41.52, lng: -72.08, within: 0.4 }, Springfield: { lat: 42.1, lng: -72.59, within: 0.4 }, Worcester: { lat: 42.26, lng: -71.8, within: 0.4 }, Syracuse: { lat: 43.05, lng: -76.15, within: 0.4 }, 'Green Bay': { lat: 44.52, lng: -88.02, within: 0.4 },
  Nashville: { lat: 36.17, lng: -86.78, within: 0.4 }, Memphis: { lat: 35.15, lng: -90.05, within: 0.5 }, Birmingham: { lat: 33.52, lng: -86.8, within: 0.4 }, Huntsville: { lat: 34.73, lng: -86.59, within: 0.4 }, Mobile: { lat: 30.69, lng: -88.04, within: 0.4 },
  Toledo: { lat: 41.66, lng: -83.56, within: 0.4 }, Dayton: { lat: 39.76, lng: -84.19, within: 0.4 }, Knoxville: { lat: 35.96, lng: -83.92, within: 0.4 },
  'South Bend': { lat: 41.68, lng: -86.25, within: 0.4 }, Halifax: { lat: 44.65, lng: -63.57, within: 0.4 }, Ottawa: { lat: 45.42, lng: -75.7, within: 0.4 }, Reading: { lat: 40.34, lng: -75.93, within: 0.4 }, Harrisburg: { lat: 40.27, lng: -76.88, within: 0.4 },
  Lafayette: { lat: 30.22, lng: -92.02, within: 0.4 }, 'Port Arthur': { lat: 29.9, lng: -93.93, within: 0.4 }, Charleston: { lat: 38.35, lng: -81.63, within: 0.3 },
  Albany: { lat: 42.65, lng: -73.76, within: 0.4 }, Buffalo: { lat: 42.89, lng: -78.88, within: 0.4 },
  'Las Vegas': { lat: 36.17, lng: -115.14, within: 0.6 },
  Riverside: { lat: 33.95, lng: -117.4, within: 0.5 },
  'Salt Lake City': { lat: 40.76, lng: -111.89, within: 0.5 }, Seattle: { lat: 47.61, lng: -122.33, within: 0.5 },
  Vancouver: { lat: 49.28, lng: -123.12, within: 0.5 },   // (Vancouver, Washington is another place)
  Victoria: { lat: 48.43, lng: -123.37, within: 0.4 },   // (Victoria in British Columbia: not the others)
  Athens: { lat: 37.98, lng: 23.73, within: 0.5 }, Lima: { lat: -12.05, lng: -77.04, within: 0.6 }, Santiago: { lat: -33.45, lng: -70.67, within: 0.6 }, Sydney: { lat: -33.87, lng: 151.21, within: 0.6 }, Perth: { lat: -31.95, lng: 115.86, within: 0.6 }, Providence: { lat: 41.82, lng: -71.41, within: 0.4 }, Boston: { lat: 42.36, lng: -71.06, within: 0.4 }, Portland: [{ lat: 43.66, lng: -70.26, within: 0.4 }, { lat: 45.52, lng: -122.68, within: 0.5 }],
  Louisville: { lat: 38.25, lng: -85.76, within: 0.4 }, Lexington: { lat: 38, lng: -84.48, within: 0.4 }, Richmond: { lat: 37.55, lng: -77.46, within: 0.4 }, Norfolk: { lat: 36.85, lng: -76.29, within: 0.4 },
  Charlotte: { lat: 35.23, lng: -80.84, within: 0.4 }, Wilmington: [{ lat: 34.24, lng: -77.95, within: 0.3 }, { lat: 39.75, lng: -75.55, within: 0.3 }], 'Virginia Beach': { lat: 36.85, lng: -75.98, within: 0.4 },
  Houston: { lat: 29.76, lng: -95.37, within: 0.6 }, Atlanta: { lat: 33.75, lng: -84.39, within: 0.6 }, Miami: { lat: 25.77, lng: -80.19, within: 0.5 }, 'Fort Worth': { lat: 32.73, lng: -97.32, within: 0.6 },
  'Oklahoma City': { lat: 35.47, lng: -97.52, within: 0.6 }, 'Kansas City': { lat: 39.1, lng: -94.58, within: 0.6 }, Chicago: { lat: 41.85, lng: -87.65, within: 0.6 }, Detroit: { lat: 42.33, lng: -83.05, within: 0.6 },
  Cleveland: { lat: 41.5, lng: -81.69, within: 0.5 }, Cincinnati: { lat: 39.13, lng: -84.51, within: 0.5 }, Columbus: { lat: 39.96, lng: -83, within: 0.5 }, Indianapolis: { lat: 39.77, lng: -86.16, within: 0.5 },
  Milwaukee: { lat: 43.04, lng: -87.91, within: 0.5 }, Pittsburgh: { lat: 40.44, lng: -80, within: 0.5 }, Washington: { lat: 38.9, lng: -77.04, within: 0.5 }, Philadelphia: { lat: 39.95, lng: -75.16, within: 0.5 },
  'St. Louis': { lat: 38.63, lng: -90.2, within: 0.5 }, Lagos: { lat: 6.52, lng: 3.38, within: 0.6 }, Moscow: { lat: 55.75, lng: 37.62, within: 0.6 }, 'Saint Petersburg': { lat: 59.94, lng: 30.31, within: 0.6 }, 'St. Petersburg': { lat: 59.94, lng: 30.31, within: 0.6 }, 'St Petersburg': { lat: 59.94, lng: 30.31, within: 0.6 }, 'Saint Louis': { lat: 38.63, lng: -90.2, within: 0.5 }, 'San Diego': { lat: 32.72, lng: -117.16, within: 0.6 },
};

/** The word that stands for Saint / San in each land, and for New in the four lands that say Old. */
const SAINT_WORD: Partial<Record<ProvinceId, string[]>> = {
  cyrodiil: ['Sanctum'], orsinium: ['Slog'], summerset: ['Serene'], valenwood: ['Xan'], morrowind: ['Ald', 'Skar', 'Bal'], telvanni: ['Ald', 'Skar', 'Bal'], redoran: ['Ald', 'Skar', 'Bal'], hlaalu: ['Ald', 'Skar', 'Bal'], velothi: ['Ald', 'Skar', 'Bal'],
  hammerfell: ['Sand'], blackmarsh: ['Swamp'], elsweyr: ['Zan'], skyrim: ['Sankt'], solstheim: ['Sankt'], atmora: ['Sankt'], highrock: ['Seint'], shivering: ['Insanum'],
};
const NEW_WORD: Partial<Record<ProvinceId, string>> = { cyrodiil: 'Olde', skyrim: 'Uld', solstheim: 'Uld', atmora: 'Uld', highrock: 'Olt', valenwood: 'Niv', blackmarsh: 'Newt' };
/** What counts as "new" in a name: in Black Marsh the Spanish and Portuguese ones too (Nuevo, Nueva, Novo, Nova) become Newt. */
const NEW_RE = (province: ProvinceId, g = false) => (province === 'blackmarsh' ? new RegExp(String.raw`\b(New|Nuevo|Nueva|Novo|Nova)(?=\s)`, g ? 'g' : '') : new RegExp(String.raw`\bNew(?=\s)`, g ? 'g' : ''));

/** Saint, San and New (and St.) in any text become the land's own words (as in the names of cities): for the names and the lore of the places inside a city. */
export function saintWords(text: string, province: ProvinceId): string {
  let out = text;
  const saint = SAINT_WORD[province];
  if (saint) out = out.replace(/\b(St\.?|Saint|Sainte|San)(?=[\s-])/gi, (m) => saint[hash(m + text.length) % saint.length]);
  const newer = NEW_WORD[province];
  if (newer) out = out.replace(NEW_RE(province, true), newer);
  return out;
}

/** Every real city name there is (set by the world loader), so a 'North Miami' is known to lie by a Miami. */
export const KNOWN_PLACES = new Set<string>();
export function registerPlaces(names: Iterable<string>): void { for (const n of names) KNOWN_PLACES.add(n); }
/** Real names that are the same place as a bigger one: the largest mark by Pensacola is the census place 'East Pensacola Heights', which is Pensacola. */
const REAL_AS: Record<string, string> = { 'East Pensacola Heights': 'Pensacola' };
/** The owner's names for one particular town among several of the same name (only there: Jackson, Michigan keeps its own). */
const HERE_ONLY: Array<[string, number, number, string]> = [
  ['Tuscaloosa', 33.21, -87.57, 'Tuskaloosa'], ['Montgomery', 32.37, -86.3, 'Montgruntery'], ['Jackson', 32.3, -90.18, 'Jagged'], ['Jackson', 35.61, -88.81, 'Jagged'],
  ['Greenville', 33.41, -91.06, 'Greenbile'], ['Port-au-Prince', 18.54, -72.34, 'Port-au-Fist'], ['Kingston', 17.99, -76.79, 'Kingsgrip'],
];
/** A real name as it is told under "In the Old Tongue": the map's census mark by Pensacola is called by the city's own name. */
export const oldTongue = (real: string): string => Object.entries(REAL_AS).reduce((t, [from, to]) => t.replace(from, to), real);
/** The word a land uses for each side of a city (the rest are the plain English): Nord Dakota, Westerly Virginium, Hist for west in the Black Marsh, High for north among the Altmer. */
const SIDE_WORD: Partial<Record<ProvinceId, Record<string, string>>> = {
  cyrodiil: { North: 'Nord', West: 'Westerly' }, skyrim: { North: 'Nord' }, solstheim: { North: 'Nord' }, summerset: { North: 'High' }, blackmarsh: { West: 'Hist' },
};
const SIDES = /^(North|South|East|West|Northeast|Northwest|Southeast|Southwest|Upper|Lower)\s+(.+)$/;
const LANDMARK = /^(.+?)\s+(Mansion|Castle|Towers?|Hill|Windmill|Mill|House|Hall|Lighthouse|Bridge|Church|Cathedral|Museum|Library|Palace|Theatre|Theater|Hotel|Observatory|Cemetery|Stadium|Fountain|Temple|Tomb|Manor|Chapel|Monument|Memorial|Fortress|Citadel|Estate|Barn|Plantation|Abbey|Monastery|Cabin|Gardens?|Arboretum)$/i;
const LEADING = /^(North|South|East|West|Northeast|Northwest|Southeast|Southwest|Upper|Lower|Lake|Mount|Mt\.?|Big|Little|Grand|Great|Port|Porto|Puerto|Pôrto|Point|Cape)\s+(.+)$/;
const TRAILING = /^(.+?)\s+(Lake|Lakes|Falls|Springs|Creek|River|Valley|Island|Islands|Bay|Hills|Heights|Mountain|Mountains|Peak|Canyon|Forest|Harbor|Harbour|Grove|Ridge|Junction|Crossing|Plains|Prairie|Rapids|Shores|Park|Beach)$/;
const GENERIC_REST = /^(City|Town|Village|Park|Beach|Heights|Hills|Springs|Valley|Lake|Lakes|Falls|Bay|Island)$/;
const SUBURB = /^(.+?)\s+(Beach|Gardens|Heights|Hills|Springs|Lakes|Shores|Park|Village|Township|Gables)$/;

/** What each land says for a fort. A fort is natural to the lands that have them (the Imperial, Breton, Nord and Dunmer ones keep 'Fort'); the others say it their own way: an Orsimer stronghold or garrison, an Altmer spire, a Bosmer briarhold, a Khajiit watch, an Argonian stilthold, a Redguard citadel. */
const FORT_FORM: Partial<Record<LandGroup, (n: string, h: number) => string>> = {
  orc: (n, h) => (h % 2 ? `Garrison ${n}` : `${n} Stronghold`),
  alt: (n) => `${n} Spire`,
  wood: (n) => `${n} Briarhold`,
  cat: (n) => `${n} Watch`,
  marsh: (n) => `${n} Stilthold`,
  desert: (n) => `${n} Citadel`,
};
/** 'Fort Smith' (Fort Worth, Fort Lauderdale ...) in a land's tongue: the fort word of the land, and the rest of the name touched with one of the land's own endings (Fort Smithus), never the word said twice. */
function fortName(rest: string, province: ProvinceId, real: string): string {
  const g = (LAND_GROUP[province] ?? 'imp') as LandGroup, h = hash(real);
  const glued = PROVINCES[province].patterns.map((p) => /^\{b\}([a-z-]+)$/.exec(p)?.[1]).filter((x): x is string => !!x);
  let n = rest.trim();
  if (glued.length && !/[ -]/.test(n) && n.length >= 4) { const suf = glued[h % glued.length]; n = blend(n, suf) + suf; n = n.charAt(0).toUpperCase() + n.slice(1); }
  const form = FORT_FORM[g];
  return form ? form(n, h) : `Fort ${n}`;
}

/** The lands where a name ending in -ville keeps its own front and takes -vale, -shire or -stead: the Imperials', the Bretons' and the Nords'. */
const VILLE_LANDS = new Set<string>(['cyrodiil', 'highrock', 'skyrim', 'solstheim', 'atmora']);
export function loreName(realIn: string, province: ProvinceId, at?: { lat: number; lng: number }): string {
  return townCentre(realIn, province, (town) => loreName(town, province, at)) ?? geoWords(realIn, loreNameCore(realIn, province, at), province, at);
}
function loreNameCore(realIn: string, province: ProvinceId, at?: { lat: number; lng: number }, suffixOnly = false): string {
  const real = REAL_AS[realIn] ?? realIn;
  const heres = GREAT_CITY_AT[real];
  const list = heres ? (Array.isArray(heres) ? heres : [heres]) : null;
  const isGreat = !at || !list || list.some((h) => Math.hypot(at.lat - h.lat, (at.lng - h.lng) * 0.8) <= h.within);
  const only = at && HERE_ONLY.find(([n, lat, lng]) => n === real && Math.hypot(at.lat - lat, (at.lng - lng) * 0.8) <= 0.4);
  if (only) return only[3];
  // (Kansas City, Kansas is the old half, on the west side of the state line)
  if (real === 'Kansas City' && at && isGreat && at.lng < -94.615) return 'Old Kansatch';
  const chosen = NAME_OVERRIDES[`${real}|${province}`] ?? (isGreat ? NAME_OVERRIDES[`${real}|*`] : undefined);
  if (chosen) return chosen;
  if (VILLE_LANDS.has(province) && /[A-Za-z]{3,}ville$/i.test(real)) { const w = ['vale', 'shire', 'stead']; return real.replace(/ville$/i, w[hash(real) % w.length]); }   // (Thomasville is Thomasvale, Watsonville Watsonshire, Danville Danstead: never Thomasvilum)
  if (VILLE_LANDS.has(province) && /[A-Za-z]{3,}field$/i.test(real)) { const w = ['folly', 'castle', 'shire', 'stead', 'meadow', 'hearth']; return real.replace(/field$/i, w[hash(real) % w.length]); }   // (and -field: Bakersfield is Bakersfolly, others take castle, shire, stead, meadow or hearth)
  // Saint and San (and St.) become each land's own word, and New becomes Old in the lands that say so: the rest of the name is left as it is
  const saint = SAINT_WORD[province];
  if (saint && /(^|\s)(St\.?|Saint|Sainte|San)(\s|-|$)/i.test(real)) return real.replace(/\b(St\.?|Saint|Sainte|San)(?=[\s-])/gi, saint[hash(real) % saint.length]);
  const newer = NEW_WORD[province];
  if (newer && NEW_RE(province).test(real)) return real.replace(NEW_RE(province, true), newer);
  // a place lying to one side of a city, or named after it, shares the city's name in the land's own words (North Miami: North Marshami; East Saint Louis: East Sanctum Lus)
  const sd = SIDES.exec(real);
  if (sd && (KNOWN_PLACES.has(sd[2]) || NAME_OVERRIDES[sd[2] + '|*'])) return `${SIDE_WORD[province]?.[sd[1]] ?? sd[1]} ${loreName(sd[2], province, at)}`;
  const sb = SUBURB.exec(real);
  if (sb && (KNOWN_PLACES.has(sb[1]) || NAME_OVERRIDES[sb[1] + '|*'])) return `${loreName(sb[1], province, at)} ${sb[2]}`;
  // the words that only describe a place stay as they are, and only the name itself takes the land's twist: South Lake Tahoe is South Lake Tahus, Big Bear Lake is Big Bearus Lake, Mount Pleasant is Mount Pleasantus
  { const ld = LEADING.exec(real);
    if (ld && !GENERIC_REST.test(ld[2])) return `${SIDE_WORD[province]?.[ld[1]] ?? ld[1]} ${loreNameCore(ld[2], province, at, true)}`;
    const tr = TRAILING.exec(real);
    if (tr && !GENERIC_REST.test(tr[1]) && tr[1].length > 2) return `${loreNameCore(tr[1], province, at, true)} ${tr[2]}`; }
  // a landmark (a mansion, castle, tower, hill, windmill...) is named by its own name with what it is kept: Harbor Hill is Harboria Hill, Oheka Castle is Ohekum Castle, Beacon Towers is Beaconicus Towers
  const lm = LANDMARK.exec(real);
  const landmark = lm && !KNOWN_PLACES.has(real) ? lm : null;
  const p = PROVINCES[province];
  const base = stem(landmark ? landmark[1] : real);
  if (!base) return real;
  { const fm = /^(Fort|Ft\.?|Fuerte)\s+(\S.*)$/i.exec(base); if (fm && !landmark) return fortName(fm[2], province, real); }
  const portish = /^(Port|Porto|Puerto|Pôrto)/i.test(base);   // (a name that already says port does not get a second one in front of it)
  const patsAll = portish ? p.patterns.filter((x) => !/^Port\b/.test(x)) : p.patterns;
  const pats = suffixOnly && patsAll.some((x) => x.startsWith('{b}') && !x.includes(' ')) ? patsAll.filter((x) => x.startsWith('{b}') && !x.includes(' ')) : patsAll;   // (the core of a longer name takes an ending, never a word in front of it)
  const pattern = pats[hash(real) % pats.length];
  const tail = landmark ? ' ' + landmark[2] : '';
  if (province === 'highrock' && pattern === 'Fort {b}') return fortBlend(base, hash(real)) + tail;
  // a pattern that glues a suffix on is joined by blending: the name is cut back to its bones (Sydney + nettle = Sydnettle, Columbus + icus = Columbicus, Pittsburgh + ium = Pittsburgium)
  const suffix = pattern.match(/{b}([a-z-]+)/)?.[1];
  const b = suffix ? blend(base, suffix) : base;
  const out = pattern.replace('{b}', b) + tail;
  const once1 = out.replace(/\b([A-Za-z]+)(\s+)\1\b/gi, '$1');   // (no word twice running: Fort Fort, Port Port)
  return once1.charAt(0).toUpperCase() + once1.slice(1);
}

/** The words each family of lands has for a stretch of open country, used for 'Park': a knoll, a meadow, a lea, a marsh, grasslands, plains, a moor ... */
export type LandGroup = 'nord' | 'ash' | 'orc' | 'desert' | 'cat' | 'wood' | 'bret' | 'alt' | 'marsh' | 'imp';
export const LAND_GROUP: Record<string, LandGroup> = {
  skyrim: 'nord', solstheim: 'nord', atmora: 'nord', shivering: 'imp', highrock: 'bret', cyrodiil: 'imp', telvanni: 'ash', redoran: 'ash', hlaalu: 'ash', velothi: 'ash', morrowind: 'ash',
  hammerfell: 'desert', elsweyr: 'cat', valenwood: 'wood', orsinium: 'orc', summerset: 'alt', blackmarsh: 'marsh',
};
const PARK_WORDS: Record<LandGroup, string[]> = {
  imp: ['Meadow', 'Lea', 'Knoll', 'Grasslands', 'Plains', 'Marsh', 'Heath', 'Dale', 'Weald'],
  nord: ['Moor', 'Heath', 'Downs', 'Barrens', 'Knoll', 'Plains', 'Wilds', 'Meadow'],
  ash: ['Wastes', 'Flats', 'Plains', 'Barrens', 'Marsh', 'Moor', 'Knoll'],
  orc: ['Barrens', 'Moor', 'Plains', 'Knoll', 'Wilds', 'Heath'],
  desert: ['Savannah', 'Plains', 'Grasslands', 'Flats', 'Meadow', 'Knoll'],
  cat: ['Savannah', 'Plains', 'Grasslands', 'Scrub', 'Meadow', 'Lea'],
  wood: ['Weald', 'Meadow', 'Glade', 'Lea', 'Wilds', 'Marsh', 'Grasslands'],
  bret: ['Lea', 'Meadow', 'Moor', 'Heath', 'Dale', 'Knoll', 'Downs', 'Glen'],
  alt: ['Meadow', 'Lea', 'Grasslands', 'Plains', 'Knoll', 'Dale'],
  marsh: ['Marsh', 'Swamp', 'Fen', 'Bog', 'Meadow', 'Lea'],
};
const PARK_KIND = /\s+((national|state|provincial|regional|county|city|municipal|nature|natural|country|marine|forest|wildlife|historical?|heritage|public|urban|memorial|archaeological|biosphere|game|conservation|protected|recreation)\s+)*(park|parks|reserve|preserve|wilderness|refuge|recreation area|conservation area|national monument|natural monument|historic site|historical site|nature reserve|game reserve|forest reserve|national forest)\b.*$/i;
const PARK_HEAD = /^(national|state|provincial|regional|county|city|municipal)\s+(park|reserve)\s+(of|de|du|di)?\s*/i;
/** A park, reserve, preserve or national monument is told as an open country of the land (Yellowstone National Park -> Yellowstone Moor), and what trails after it ('and', a comma, a plus) is cut off. */
export function parkWords(real: string, province: ProvinceId): string {
  let s = real.replace(/\s*\([^)]*\)/g, '').trim();
  s = s.replace(PARK_HEAD, '').trim() || s;
  const m = PARK_KIND.exec(s);
  const bare = /^(.+?)\s+park$/i.exec(s);
  if (!m && !bare) return s === real ? real : s;
  const head = (m ? s.slice(0, m.index) : bare![1]).split(/\s*(?:,|\+|;|\s-\s|\sand\s|\s&\s)\s*/i)[0].replace(/\s+(and|&|of|de|du)$/i, '').trim();
  if (!head || /^(the)$/i.test(head)) return real;
  if (m && /monument/i.test(m[0])) return `${head} Monument`;   // (a monument stays a monument: Toba Waterfall Monument)
  const list = PARK_WORDS[LAND_GROUP[province] ?? 'imp'];
  return `${head} ${list[hash(real) % list.length]}`;
}

/** The word each natural or ruined place kind goes by, and the words that already say it (no pattern of characters is needed: the words of a name are compared one by one). */
const WILD_WORD: Record<string, [string, string[]]> = {
  cave: ['Cave', ['cave', 'caves', 'cavern', 'caverns', 'grotto', 'hole', 'tunnel']],
  waterfall: ['Falls', ['falls', 'fall', 'waterfall', 'waterfalls', 'cascade', 'cascades', 'cataract']],
  ruin: ['Ruins', ['ruins', 'ruin', 'remains', 'temple', 'tomb', 'citadel', 'castle', 'palace', 'fort', 'fortress', 'mound', 'mounds', 'site']],
  spring: ['Spring', ['spring', 'springs', 'geyser', 'well', 'pool']],
  pass: ['Pass', ['pass', 'gap', 'notch', 'col']],
  camp: ['Camp', ['camp', 'encampment']],
  shrine: ['Shrine', ['shrine', 'temple', 'chapel', 'monastery', 'abbey']],
  stones: ['Stones', ['stones', 'stone', 'henge', 'circle', 'menhir', 'menhirs', 'megalith', 'megaliths']],
  fort: ['Fort', ['fort', 'fortress', 'castle', 'citadel', 'garrison']],
  lighthouse: ['Light', ['light', 'lighthouse', 'beacon', 'tower']],
  mill: ['Mill', ['mill', 'mills', 'gristmill', 'windmill', 'sawmill']],
  keep: ['Keep', ['keep', 'castle', 'fort', 'fortress', 'tower', 'hall', 'manor', 'palace', 'prison', 'penitentiary', 'abbey', 'monastery', 'mansion', 'house', 'estate', 'citadel', 'bastion']],
  tower: ['Tower', ['tower', 'towers', 'spire', 'beacon']],
};
/** Plain words of the old tongues of fantasy (and of the land) that already sound like a place of the realm: a name made of them is left just as it is (Ash Cave, Raven Rock, Crystal Springs). */
const OLD_WORDS = new Set(['ash', 'raven', 'crystal', 'black', 'white', 'red', 'blue', 'green', 'grey', 'gray', 'silver', 'gold', 'golden', 'iron', 'stone', 'dark', 'deep', 'old', 'high', 'low', 'long', 'great', 'little', 'big', 'wolf', 'bear', 'eagle', 'hawk', 'fox', 'deer', 'elk', 'bone', 'blood', 'frost', 'snow', 'ice', 'cold', 'fire', 'smoke', 'shadow', 'thunder', 'storm', 'wind', 'star', 'moon', 'sun', 'dragon', 'devil', 'devils', 'witch', 'witches', 'ghost', 'giant', 'giants', 'hidden', 'lost', 'sleeping', 'dead', 'dry', 'wet', 'rock', 'rocky', 'copper', 'salt', 'mammoth', 'echo', 'crow', 'owl', 'snake', 'serpent', 'thorn', 'briar', 'oak', 'elder', 'ember', 'hollow', 'bridal', 'veil', 'angel', 'angels', 'castle', 'king', 'queen', 'kings', 'queens', 'lady', 'lord', 'saint', 'holy', 'sacred', 'mystic', 'secret', 'ancient', 'forgotten', 'broken', 'burning', 'bottomless', 'crooked', 'twin', 'three', 'seven', 'nine']);
const words = (s: string): string[] => s.split(' ').filter(Boolean);
const key = (w: string): string => w.toLowerCase().split('.').join('').split(',').join('');
/** Removes a word said twice running (Falls Falls, Fort Fort) from a name. */
const once = (s: string): string => { const out: string[] = []; for (const w of words(s)) if (!out.length || key(out[out.length - 1]) !== key(w)) out.push(w); return out.join(' '); };

/** The name of a natural or ruined place (a cave, falls, ruin, spring, pass, fort, mill, keep...): it says what it is once (its own word for it is kept, and added only if the name has none, so never "Havasu Falls Falls"). A name already made of plain old words is left just as it is (Ash Cave); a proper name from the real world (Havasu) is touched lightly with an ending of the land (Havasium Falls). It is not given a town's name (no 'Fort Ash', no 'Cavefort'). */
export function wildName(realIn: string, kind: string, province: ProvinceId, at?: { lat: number; lng: number }): string {
  return geoWords(realIn, wildNameCore(realIn, kind, province, at), province, at);
}
function wildNameCore(realIn: string, kind: string, province: ProvinceId, at?: { lat: number; lng: number }): string {
  const real = parkWords(realIn, province);
  if (['peak', 'volcano', 'glacier', 'grove'].includes(kind)) return real;
  const w = WILD_WORD[kind];
  if (!w) return loreName(real, province, at);
  const ws = words(real), say = new Set(w[1]);
  let head = ws, first = '', last = '';
  if (ws.length > 1 && say.has(key(ws[ws.length - 1]))) { last = ws[ws.length - 1]; head = ws.slice(0, -1); }
  else if (ws.length > 1 && say.has(key(ws[0]))) { first = ws[0]; head = ws.slice(1); }
  else if (ws.length === 1) last = w[0];   // (a one-word name is told what it is; a longer one already says it: Precinct of Mut, Kiosk of Qertassi, Varnhem Abbey)
  // the head: kept, or touched lightly (only its last word, and only a plain proper name: not a possessive, not a name of old plain words)
  const lastWord = head[head.length - 1] ?? '';
  // only a one-word proper name, and only some of them (by a count taken from the name), is touched: the rest are as they stand
  const plain = head.length !== 1 || hash(real) % 100 >= 45 || head.every((x) => OLD_WORDS.has(key(x))) || lastWord.includes("'") || lastWord.length < 4 || [...lastWord].some((c) => c.charCodeAt(0) > 127) || /[0-9]/.test(lastWord);
  if (!plain) {
    const endings = PROVINCES[province].patterns.filter((p) => p.startsWith('{b}') && p.indexOf(' ') < 0).map((p) => p.slice(3)).filter((x) => /^[a-z]+$/.test(x));
    if (endings.length) { const suf = endings[hash(real) % endings.length], stemmed = blend(lastWord, suf); head = [...head.slice(0, -1), stemmed + suf]; head[head.length - 1] = head[head.length - 1].charAt(0).toUpperCase() + head[head.length - 1].slice(1); }
  }
  return once([first, ...head, last].filter(Boolean).join(' '));
}

/** The colour to write a land's name in on the dark cards: its own ink when that is light, otherwise its tint (the dark inks are for text on its light map). */
export function readableInk(p: Province): string {
  const n = parseInt(p.ink.slice(1), 16);
  const lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.5 ? p.ink : p.tint;
}

/** What the capital of a land is called there: several forms each, one picked by the city's name. */
const CAPITAL_TITLE: Record<ProvinceId, string[]> = {
  skyrim: ['Hold Capital', "Jarl's Seat", 'High Hold'],
  shivering: ['Realm Seat', 'Court of Two Moods'],
  solstheim: ['Moot Seat', 'Steading Capital'],
  atmora: ['Winter Seat', 'Rime Capital'],
  highrock: ['Principality', 'Regent Capital', "Duke's Seat", "Count's Seat"],
  cyrodiil: ['Provincial Capital', 'Imperial Seat', 'Palatine City'],
  telvanni: ["Wizard-Lord's Tower", 'Grown Citadel', 'Spire of the Council'],
  redoran: ['Fortress Hall', 'Hall of Honour', 'Shell-Keep'],
  hlaalu: ['Counting-House', 'Merchant Seat', 'Canal Capital'],
  velothi: ['Temple Canton', 'Seat of the Ancestors', 'Pilgrim City'],
  hammerfell: ["Sultan's Seat", 'Emirate Capital', "Caliph's Seat"],
  elsweyr: ['Khanate Capital', 'Warren Seat', 'Sunmane Court'],
  valenwood: ['Grove Capital', 'Canopy Seat', 'Verdant Court'],
  orsinium: ['Stronghold Capital', "Chieftain's Hold", 'Warhold'],
  morrowind: ['Great House Seat', 'Ash Capital', 'Council Seat'],
  summerset: ['Crystal Court', 'Gilded Capital', 'Sovereign Seat'],
  blackmarsh: ['Marsh Capital', 'Reed Capital', "Fenwarden's Seat"],
};

/** The title of a kind of place; the capitals (the shield cities) are named for their land. */
export function kindTitle(kind: string, province: ProvinceId, name: string): string {
  if (kind === 'crest') { const forms = CAPITAL_TITLE[province]; return forms[titleHash(name) % forms.length]; }
  return KIND_TITLE[kind] ?? kind;
}

/** What a kind of place is called in the games. */
export const KIND_TITLE: Record<string, string> = {
  crest: 'Capital', keep: 'Lord\'s Keep', landmark: 'Landmark', town: 'Town', village: 'Settlement',
  waterfall: 'Waterfall', cave: 'Cave', ruin: 'Ancient Ruin', fort: 'Fort', camp: 'Camp', lighthouse: 'Beacon', volcano: 'Fire Mountain',
  spring: 'Hot Spring', pass: 'Mountain Pass', glacier: 'Glacier', grove: 'Wild Grove', shrine: 'Shrine', peak: 'Peak', stones: 'Standing Stones', mill: 'Mill', tower: 'Watchtower',
};

/** The seas and oceans, written across the water. */
export const SEAS: { name: string; at: { lat: number; lng: number }; big: boolean; ownName?: string }[] = [
  { name: 'Voidwater Ocean', at: { lat: 8, lng: -150 }, big: true },
  { name: 'Dawnward Ocean', at: { lat: 22, lng: -42 }, big: true },
  { name: 'Southern Sea', at: { lat: -22, lng: 82 }, big: true },
  { name: 'Sea of Wraiths', at: { lat: 74, lng: 12 }, big: false },
  { name: 'Middle Sea', at: { lat: 34.5, lng: 18 }, big: false },
  { name: 'Tidemark Sea', at: { lat: 15.5, lng: -74 }, big: false },
  { name: 'Sunrise Sea', at: { lat: 38, lng: 132.5 }, big: false },
  { name: 'Crescent Bay', at: { lat: 43, lng: -6 }, big: false },
  { name: 'Jade Sea', at: { lat: 30, lng: 125 }, big: false },
  { name: 'Fever Sea', at: { lat: -33, lng: 158 }, big: false },
];
// the games' own names for the seas (shown when REALM_NAMES is 'elder'; set it to 'own' for ours: Voidwater, Dawnward...)
const ELDER_SEAS = ['Padomaic Ocean', 'Eltheric Ocean', 'Southern Sea', 'Sea of Ghosts', 'Inner Sea', 'Topal Sea', 'Abecean Sea', 'Iliac Bay', 'Eastern Sea', 'Shivering Sea'];
SEAS.forEach((sea, i) => { sea.ownName = sea.name; if (REALM_NAMES === 'elder') sea.name = ELDER_SEAS[i]; });

/** A short name for what each province is like, said after its name on a place's card. */
export const EPITHET: Record<ProvinceId, string> = {
  skyrim: 'the Frozen North', highrock: 'the Misty Marches', hammerfell: 'the Sunlit Sands', orsinium: 'the Stronghold Lands', elsweyr: 'the Sunmane Plains', valenwood: 'the Living Canopy',
  morrowind: 'the Ashen Lands', telvanni: 'the Grown Towers', redoran: 'the Shell Halls', hlaalu: 'the Counting Coasts', velothi: 'the Temple Stone', summerset: 'the Crystal Isle', shivering: 'the Mad Isles', cyrodiil: 'the Imperial Heartland', blackmarsh: 'the Drowned Marsh', solstheim: 'the Ash and Ice Isle', atmora: 'the Frozen Homeland',
};

/**
 * What a state or province of the real world is called inside each of ours: several forms for each region, so its states are not all the same kind of place ("Dominion of Ohio", "The Michigan
 * Marches", "Barony of Texas"). The form is picked from the state's own name, so a state is always the same thing. {x} is the real name.
 */
export const REGION_TITLES: Record<ProvinceId, string[]> = {
  skyrim: ['Hold of {x}', '{x} Steading', 'Jarldom of {x}', 'The {x} Fells', 'Reach of {x}', '{x} Vale', 'Thanedom of {x}'],
  highrock: ['Duchy of {x}', 'Barony of {x}', 'County of {x}', 'The {x} Marches', 'Earldom of {x}', '{x} Shire', 'Principality of {x}'],
  hammerfell: ['Emirate of {x}', 'Sultanate of {x}', '{x} Oasis', 'The {x} Sands', 'Caliphate of {x}', '{x} Dunes', 'Protectorate of {x}'],
  orsinium: ['Clanlands of {x}', '{x} Stronghold', 'Warhold of {x}', 'The {x} Crags', 'Chiefdom of {x}', '{x} Iron March', 'Tuskhold of {x}'],
  elsweyr: ['Reach of {x}', 'Moonfields of {x}', 'The {x} Plains', 'Warren of {x}', '{x} Savanna', 'Caravanate of {x}', 'Pride of {x}'],
  valenwood: ['Canopy of {x}', 'Grove of {x}', 'The {x} Wilds', 'Heartwood of {x}', '{x} Glade', 'Bough of {x}', 'Woodland of {x}'],
  telvanni: ['Tower of {x}', 'The {x} Spores', 'Wizard-fief of {x}', '{x} Fungal Reach', 'Grown Court of {x}', 'The Fungus of {x}', 'Spire of {x}'],
  redoran: ['Shell-hold of {x}', 'The {x} Dome', 'Stronghold of {x}', '{x} Watch', 'Duty-march of {x}', 'Hall of {x}', 'The {x} Barrow-wall'],
  hlaalu: ['Counting-house of {x}', 'The {x} Docks', 'Charter of {x}', '{x} Boardwalk', 'Trade-march of {x}', 'Exchange of {x}', 'Canalside of {x}'],
  velothi: ['Canton of {x}', 'The {x} Ziggurat', 'Temple-land of {x}', '{x} Shrine-march', 'Ancestor-hold of {x}', 'Pilgrimage of {x}', 'The {x} Stair'],
  morrowind: ['Houselands of {x}', 'The {x} Ashlands', 'Stronghold of {x}', '{x} Caldera', 'Fief of {x}', 'Cinder-march of {x}', 'Council Seat of {x}'],
  summerset: ['Court of {x}', 'Spire of {x}', 'The {x} Gardens', 'Isle of {x}', 'Crystal March of {x}', 'Conclave of {x}', 'Gilded Reach of {x}'],
  shivering: ['Fancy of {x}', 'The {x} Folly', 'Madness of {x}', '{x} Whimsy', 'Realm of {x}', 'Dream of {x}', 'The Curious {x}'],
  cyrodiil: ['Dominion of {x}', 'County of {x}', 'The {x} Marches', 'Palatinate of {x}', 'Princedom of {x}', '{x} Reach', 'Grand Duchy of {x}', 'Protectorate of {x}', 'Viscounty of {x}', 'Province of {x}'],
  blackmarsh: ['Fen of {x}', 'Mire of {x}', 'The {x} Bayou', 'Hist Grove of {x}', '{x} Backwater', 'Delta of {x}', 'The Drowned {x}'],
  solstheim: ['Steading of {x}', 'The {x} Strand', 'Holdfast of {x}', '{x} Cairn', 'Shore of {x}', 'Moot of {x}', 'Rimeland of {x}'],
  atmora: ['Rime of {x}', 'The {x} Wastes', 'Cairn of {x}', 'Old {x}', 'Winterhold of {x}', 'Barrow of {x}', 'Glacier of {x}'],
};

const titleHash = (t: string): number => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

/** The line on a place's card: "Dominion of Ohio, Aurelia, the Imperial Heartland" (the first part only when the state or province is known). */
const PEOPLE: Partial<Record<ProvinceId, string>> = { skyrim: 'Nord', highrock: 'Breton', hammerfell: 'Redguard', elsweyr: 'Khajiit', blackmarsh: 'Argonian', morrowind: 'Dunmer', redoran: 'Redoran', hlaalu: 'Hlaalu', telvanni: 'Telvanni', velothi: 'Velothi', valenwood: 'Bosmer', summerset: 'Altmer', cyrodiil: 'Imperial', orsinium: 'Orsimer', shivering: 'Oblivion', solstheim: 'Nord', atmora: 'Nord' };
/** The English name of a country from its code, and the name the realm it physically lies in gives it. */
const COUNTRY_SHORT: Record<string, string> = { 'United States': 'America', 'United Kingdom': 'Britain', 'United Arab Emirates': 'Emirates', 'Bosnia & Herzegovina': 'Bosnia', 'Congo - Kinshasa': 'Congo', 'Congo - Brazzaville': 'Congo', 'Myanmar (Burma)': 'Burma', 'Hong Kong SAR China': 'Hong Kong', 'Macao SAR China': 'Macao', 'Côte d’Ivoire': 'Ivory', 'Trinidad & Tobago': 'Trinidad', 'Antigua & Barbuda': 'Antigua', 'St. Kitts & Nevis': 'Kitts', 'St. Lucia': 'Lucia', 'South Korea': 'Korea', 'North Korea': 'Korea', 'South Africa': 'Africa', 'South Sudan': 'Sudan', 'Saudi Arabia': 'Arabia', 'Sri Lanka': 'Lanka', 'Costa Rica': 'Rica', 'Puerto Rico': 'Rico', 'El Salvador': 'Salvador', 'Sierra Leone': 'Leone', 'Czechia': 'Czechia' };
/** Countries with a name of their own, whatever the realm's naming would make of them. */
const COUNTRY_FIXED: Record<string, string> = { America: 'the Imperial Heartland', Canada: 'The Canadus Dependancy', Mexico: 'Mexingdom', Chile: 'Shhile' };
export function countryOf(code: string | undefined | null): string | null {
  if (!code) return null;
  try {
    const n = new Intl.DisplayNames(['en'], { type: 'region' }).of(code.toUpperCase());
    // (the long official forms are shortened to the word the land is known by, so the realm's naming has one word to work on)
    return n ? (COUNTRY_SHORT[n] ?? n) : null;
  } catch { return null; }
}
export function placeLine(province: ProvinceId, region?: string | null, home?: ProvinceId, country?: string | null): string {
  const p = PROVINCES[province];
  // the country is named the way the land it lies in names things (Colombia, in Black Marsh, is not named as a Bosmer outpost there would name it)
  const land = country ? (COUNTRY_FIXED[country] ?? loreName(country, home ?? province)) : '';
  const forms = REGION_TITLES[province];
  // the state or province is named the way its cities are (Auckland, a city of Aucklandia, is in the Princedom of Aucklandia); the moniker is picked from its real name
  const first = region ? forms[titleHash(region) % forms.length].split('{x}').join(loreName(region, province)) : '';
  // a place whose people are not those of the land it lies in is an outpost: its line names the land it is in
  if (home && isOutpost(province, home)) return [first, land, `${PROVINCES[home].name} [${PEOPLE[province] ?? p.name} Outpost]`].filter(Boolean).join(', ');
  // (where the country's own name is the realm's epithet, it is said once)
  return [first, land, land.toLowerCase() === EPITHET[province].toLowerCase() ? '' : EPITHET[province], p.name].filter(Boolean).join(', ');
}

/** The line under a place's name on its card: the land it stands in, and, if its people are not the land's own, whose outpost it is ("Cyrodiil [Argonian Outpost]"). */
export function cardLine(province: ProvinceId, home?: ProvinceId): string {
  const h = home ?? province;
  return isOutpost(province, h) ? `${PROVINCES[h].name} [${PEOPLE[province] ?? PROVINCES[province].name} Outpost]` : PROVINCES[h].name;
}

/**
 * A place named after a land, a sea, a city or a state that we have already renamed keeps that rename: Pacific Rim National Park is told as Padomaic Rim Plains (the Pacific is the Padomaic Ocean), California Poppy Reserve as Califurnum Poppy ...,
 * Dallas Heritage Village as Dallasus Heritage Village. The words are changed in the FINISHED name, one by one: oceans (the first word of the sea's own name), the continents, every city or state with a name of its own (NAME_OVERRIDES),
 * and a known city standing first in a longer name. A name that is only the city's own is left to loreName.
 */
let GEO: Map<string, string> | null = null;
function geoTable(): Map<string, string> {
  if (GEO) return GEO;
  const g = new Map<string, string>();
  const first = (n: string): string => n.split(' ')[0];
  const sea = (i: number): string => (SEAS[i] ? first(SEAS[i].name) : '');
  for (const [real, i] of [['pacific', 0], ['atlantic', 1], ['caribbean', 5]] as [string, number][]) if (sea(i)) g.set(real, sea(i));
  g.set('america', PROVINCES.cyrodiil.name); g.set('europe', PROVINCES.highrock.name);
  // (not the cities whose names are also plain words: a phoenix is a bird, a reading is a reading, a mobile is a mobile)
  const PLAIN = new Set(['phoenix', 'reading', 'mobile', 'riverside', 'springfield', 'green bay', 'worcester']);
  for (const [k, v] of Object.entries(NAME_OVERRIDES)) if (k.endsWith('|*') && !PLAIN.has(k.slice(0, -2).toLowerCase())) g.set(k.slice(0, -2).toLowerCase(), v);
  GEO = g; return g;
}
export function geoWords(real: string, out: string, province: ProvinceId, at?: { lat: number; lng: number }): string {
  const table = geoTable(), ws = out.split(' '), res: string[] = [];
  const whole = out.trim().toLowerCase();
  for (let i = 0; i < ws.length;) {
    let done = false;
    for (let n = Math.min(3, ws.length - i); n >= 1 && !done; n--) {
      const phrase = ws.slice(i, i + n).join(' ');
      const hit = table.get(phrase.toLowerCase().replace(/[,.]$/, ''));
      if (hit && phrase.toLowerCase() !== whole && /^[A-Z]/.test(phrase)) { res.push(hit); i += n; done = true; }
      else if (i === 0 && n <= 2 && ws.length > n && /^[A-Z]/.test(phrase) && KNOWN_PLACES.has(phrase) && !NAME_OVERRIDES[phrase + '|*'] && !['Phoenix', 'Reading', 'Mobile', 'Riverside'].includes(phrase) && real.startsWith(phrase + ' ')) {
        // a known city standing first in a longer name (Dallas Heritage Village): the city's own lore name
        const lore = loreNameCore(phrase, province, at);
        if (lore && lore !== phrase) { res.push(lore); i += n; done = true; }
      }
    }
    if (!done) { res.push(ws[i]); i++; }
  }
  return res.join(' ');
}
