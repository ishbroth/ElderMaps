// What the Town Atlas shows of a city besides its own streets and buildings: the villages and towns round it, the wild places in range, its key places, and every place travellers have glimpsed there.
// (The same marks the large map has, plus the glimpsed addresses.)

import type { Spot } from '../App';
import { landmarkName } from './placeNames';
import { addressPic } from './addressIcons';
import { businessIn, tradeName } from './tradeNames';
import { settlementPic, wildPic } from './glyphsMore';
import { loreName, wildName, type ProvinceId } from './lore';
import { legendPlaces } from './townLegend';
import type { Metro, World } from './world';

/** The marks of the city's map that need no server: its surroundings and key places. */
export function legendBaseSpots(world: World, metro: Metro, province: ProvinceId): Spot[] {
  const near = (lat: number, lng: number) => Math.hypot((lat - metro.lat) * 111.32, (lng - metro.lng) * 111.32 * Math.cos((metro.lat * Math.PI) / 180)) <= metro.radiusKm * 1.05;
  const out: Spot[] = [];
  for (const tier of ['town', 'village'] as const) {
    for (const [name, lat, lng, pop, , iso2] of world.cities[tier]) {
      if (!near(lat, lng) || Math.hypot((lat - metro.lat) * 111.32, (lng - metro.lng) * 111.32) < 1) continue;
      const prov = world.provinceOfSpot(`c:${name}:${lat}`, lat, lng, iso2);
      out.push({ id: `c:${name}:${lat}`, kind: tier, real: name, name: loreName(name, prov, { lat, lng }), province: prov, lat, lng, fame: pop, pic: settlementPic(tier, name, pop, prov), iso2, note: 'A settlement about the city' });
    }
  }
  for (const [id, name, lat, lng, type, fame] of world.wild) {
    if (!near(lat, lng)) continue;
    const prov = world.provinceAt(lat, lng);
    out.push({ id: `w:${id}`, kind: type, real: name, name: wildName(name, type, prov), province: prov, lat, lng, fame, pic: wildPic(type, name), note: type });
  }
  for (const [name, lat, lng, kind, category, fame] of world.keys[metro.id] ?? []) {
    if (kind === 'town') continue;
    out.push({ id: `k:${metro.id}:${name}`, kind, real: name, name: kind === 'keep' ? `${loreName(metro.name, province)} Keep` : landmarkName(name, metro.name, province, { lat, lng }, category), province, lat, lng, fame, note: kind === 'landmark' ? category : `Round ${loreName(metro.name, province)}` });
  }
  return out;
}

/** Every place travellers have glimpsed in the city (only for a metro whose legend is owned). */
export async function legendGlimpsed(metro: Metro, province: ProvinceId, key?: string): Promise<Spot[]> {
  const r = await legendPlaces(key ?? metro.id);
  if (!r.ok) return [];
  // (the shields belong to the large map only: a picture of the city itself is not laid on its own map)
  return r.data.places.filter((p) => p.kind !== 'crest').map((p) => ({ id: p.id, kind: p.kind, real: p.name, ...(p.kind === 'house' && businessIn(p.name) ? { name: tradeName(businessIn(p.name), province), trade: true, oldName: businessIn(p.name) } : { name: p.name.split(',')[0] }), province, lat: p.lat, lng: p.lng, fame: 0, pic: p.kind === 'house' ? addressPic(p.name, p.id) : wildPic(p.kind, p.name), note: 'Glimpsed by travellers' }));
}
