import { hoodAt, hoodsOf } from './atlasTiles';
import { isTownCentre } from './townCentre';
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

export interface DistrictLabel { name: string; lat: number; lng: number; style: number; kind?: 'district' | 'hood' }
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
  const squares = await hoodsOf(metro.id);
  if (squares.some((h) => h.style)) {
    const home = d!.styles[(row[0] as unknown as number) - 1];
    const touch = (a: (typeof squares)[number], b: (typeof squares)[number]) => a.south <= b.north + 0.002 && b.south <= a.north + 0.002 && a.west <= b.east + 0.002 && b.west <= a.east + 0.002;
    for (let style = 1; style <= d!.styles.length; style++) {
      const id = d!.styles[style - 1], pool = NAMES[style];
      if (id === home || !pool) continue;
      const left = squares.filter((h) => h.style === id);
      let best: typeof squares = [];
      while (left.length) { const patch = [left.pop()!]; for (let i = 0; i < patch.length; i++) for (let k = left.length - 1; k >= 0; k--) if (touch(patch[i], left[k])) patch.push(...left.splice(k, 1)); if (patch.length > best.length) best = patch; }
      if (!best.length) continue;
      out.push({ name: pool[hash(`${metro.id}:${style}`) % pool.length], lat: (best[0].south + best[0].north) / 2, lng: (best[0].west + best[0].east) / 2, style, kind: 'district' });
    }
    return out;
  }
  const taken = new Set<string>();
  for (let i = 1; i < row.length; i++) {
    const [style, x, y] = row[i];
    const pool = NAMES[style];
    if (!pool) continue;
    let name = pool[hash(`${metro.id}:${i}`) % pool.length];
    if (used.has(name)) name = pool.find((n) => !used.has(n)) ?? name;
    used.add(name);
    // x and y are in hundreds of metres, east and north of the middle of the city
    const lat = metro.lat + (y * 100) / 111320, lng = metro.lng + (x * 100) / (111320 * Math.cos((metro.lat * Math.PI) / 180));
    // the name is set on the nearest square of that people; a district with no square near is not named
    let at = { lat, lng };
    if (squares.length) {
      const away = (h: { south: number; north: number; west: number; east: number }): number => Math.hypot(((h.south + h.north) / 2 - lat) * 111.32, ((h.west + h.east) / 2 - lng) * 111.32 * Math.cos((lat * Math.PI) / 180));
      const near = squares.filter((h) => h.style === d!.styles[style - 1] && !taken.has(h.id)).sort((a, b) => away(a) - away(b))[0];
      if (!near || away(near) > (row[i][3] as number) / 10 + 3) continue;
      taken.add(near.id);
      at = { lat: (near.south + near.north) / 2, lng: (near.west + near.east) / 2 };
    }
    out.push({ name, ...at, style, kind: 'district' });
  }
  return out;
}

interface Hoods { m: Record<string, [string, number, number][]> }
let hoodLoading: Promise<Hoods | null> | null = null;
const loadHoods = (): Promise<Hoods | null> => (hoodLoading ??= fetch(`${BASE}data/hoods.json`).then((r) => (r.ok ? (r.json() as Promise<Hoods>) : null)).catch(() => null));

/**
 * The real neighbourhoods of a city (read from OpenStreetMap for the biggest cities), each named by `twist` from its own name and the style of the district it stands in (a Dunmer-style district turns it Dunmer,
 * a Nord one Nord, and so on); the ones that would sit on the name of a made-up district are left out.
 */
export async function hoodLabels(metro: { id: string; name: string; lat: number; lng: number }, twist: (real: string, styleName: string) => string, fixed: DistrictLabel[]): Promise<DistrictLabel[]> {
  const [h, d] = await Promise.all([loadHoods(), load()]);
  const list = h?.m[metro.id], row = d?.m[metro.id];
  if (!list || !row || !d) return [];
  const cosLat = Math.cos((metro.lat * Math.PI) / 180);
  const out: DistrictLabel[] = [];
  const squares = await hoodsOf(metro.id);
  for (const [real, la, ln] of list) {
    const lat = la / 1e4, lng = ln / 1e4;
    if (real === metro.name) continue;
    const dx = ((lng - metro.lng) * 111.32 * cosLat) * 10, dy = (lat - metro.lat) * 111.32 * 10;   // (hundreds of metres)
    let style = row[0] as unknown as number;
    for (let i = 1; i < row.length; i++) { const [s, x, y, r] = row[i]; if (Math.hypot(dx - x, dy - y) <= r) { style = s; break; } }
    const own = d.styles.indexOf(hoodAt(squares, lat, lng)?.style ?? '');
    if (own >= 0) style = own + 1;
    if (style > 14 && !isTownCentre(real)) style = row[0] as unknown as number;
    if (fixed.some((f) => Math.hypot((f.lat - lat) * 111.32, (f.lng - lng) * 111.32 * cosLat) < 0.7)) continue;
    const name = twist(real, d.styles[style - 1] ?? 'imperial');
    if (!name) continue;
    out.push({ name, lat, lng, style, kind: 'hood' });
    if (out.length >= 16) break;
  }
  return out;
}
