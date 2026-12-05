// The names of the districts of a city, floated over its map (the Town Atlas and the parchment map alike): a Dwemer district near downtown in every city, and a name for each of the other districts by its
// style (a "Dunmer Slums", an "Altmer Terrace", a "Little Orsinium", a "Khajiit Commons", a "Nord Borough", a "Bretonville"). A district's name is picked by the city and the district, so it is always the same.

const BASE = import.meta.env.BASE_URL;

/** The names of a district in each style (the number is the style's place in districts.json: 1 nordic ... 14 orcish, 15 dwarven). */
const NAMES: Record<number, string[]> = {
  1: ['Nord Borough', 'Skald Quarter', 'Frostgate Row', 'The Longhouse Ward', 'Northmen’s Rise', 'Mead Hall Lane'],
  2: ['Bretonville', 'Little High Rock', 'Wayrest Row', 'Gwylim Court', 'The Knights’ Quarter', 'Briar Close'],
  3: ['Imperial Heights', 'The Legion Quarter', 'Old Cyrodiil Square', 'Septim Gardens', 'The Temple Ward', 'Colovian Row'],
  4: ['Argonian Landing', 'The Hist Quarter', 'Black Marsh Wharf', 'The Mudflats', 'Reedwater Row', 'Lizard Lane'],
  5: ['Redguard Row', 'Little Hammerfell', 'Crown Bazaar', 'Sentinel Quarter', 'The Desert Gate', 'Scimitar Court'],
  6: ['Khajiit Commons', 'The Moon-Sugar Market', 'Elsweyr Bazaar', 'Caravan Court', 'Tail & Whisker Lane', 'Riverhold Stalls'],
  7: ['Hlaalu Exchange', 'The Traders’ Quarter', 'Canal District', 'Merchant Terraces', 'Silt Strider Landing', 'Counting-House Row'],
  8: ['Telvanni Spires', 'Mushroom Heights', 'Wizards’ Reach', 'The Tel Quarter', 'Spore Terrace'],
  9: ['Redoran Barracks', 'Guar Hill', 'Warrior Ward', 'Ashguard Row', 'The Council Steps'],
  10: ['Dunmer Slums', 'Velothi Hollow', 'The Ashen Lanes', 'Dark Elf Quarter', 'Ash Pit Row', 'Foreign Quarter'],
  11: ['Bosmer Grove', 'Little Valenwood', 'Greenwood Row', 'The Hanging Gardens', 'Bark & Bough Lane'],
  12: ['Altmer Terrace', 'Summerset Gardens', 'High Elf Heights', 'Crystal Court', 'The Alinor Walk', 'Aldmeri Square'],
  13: ['The Mad Quarter', 'Shivering Row', 'Dementia Court', 'Mania Lane', 'The Fringe'],
  14: ['Little Orsinium', 'The Orc Quarter', 'Stronghold Row', 'The Iron Wards', 'Orc Gate Market'],
  15: ['Old Dwarven District', 'Old Dwarven District', 'Old Dwarven District', 'The Old Dwemer Quarter', 'Dwemer Works', 'The Brass Warrens'],
};

export interface DistrictLabel { name: string; lat: number; lng: number; style: number }
interface Districts { styles: string[]; m: Record<string, number[][]> }

let loading: Promise<Districts | null> | null = null;
const load = (): Promise<Districts | null> => (loading ??= fetch(`${BASE}data/districts.json`).then((r) => (r.ok ? (r.json() as Promise<Districts>) : null)).catch(() => null));

const hash = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return h >>> 0; };

/** The district names of a city, each at the middle of its district (not the city's own home style: that is the city itself). */
export async function districtLabels(metro: { id: string; lat: number; lng: number }): Promise<DistrictLabel[]> {
  const d = await load();
  const row = d?.m[metro.id];
  if (!row) return [];
  const out: DistrictLabel[] = [];
  const used = new Set<string>();
  for (let i = 1; i < row.length; i++) {
    const [style, x, y] = row[i];
    const pool = NAMES[style];
    if (!pool) continue;
    let name = pool[hash(`${metro.id}:${i}`) % pool.length];
    if (used.has(name)) name = pool.find((n) => !used.has(n)) ?? name;
    used.add(name);
    // x and y are in hundreds of metres, east and north of the middle of the city
    const lat = metro.lat + (y * 100) / 111320, lng = metro.lng + (x * 100) / (111320 * Math.cos((metro.lat * Math.PI) / 180));
    out.push({ name, lat, lng, style });
  }
  return out;
}
