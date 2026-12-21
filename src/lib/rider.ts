// The traveller on the road: seen from above, an armoured rider on a horse, galloping along the way instead of a plain dot. It faces the way it is going. An original drawing;
// the legs move in turn so it seems to ride (see .em-rider in index.css).

import type { LatLng } from './geo';
import sets from './riderSets.json';

const frames = (cls: string, name: string): string => [0, 1, 2, 1].map((f, i) => `<img class="${cls} em-rider-f em-rider-f${i}" src="${import.meta.env.BASE_URL}rider/${name}-m-${f}.webp" alt="" draggable="false" />`).join('');

/** The older knight in plate armour (a rider on a warhorse, with or without his crimson cloak) is kept for anyone who wants it: localStorage 'eldermaps:rider-old' = 'on'. */
const oldKnight = (): boolean => { try { return localStorage.getItem('eldermaps:rider-old') === 'on'; } catch { return false; } };
/** The picture set of a traveller: their own people and sex when it has been made, else the nearest made. */
const setOf = (race?: string | null, sex?: string | null): string => {
  const s = sex === 'f' ? 'f' : 'm', list = sets as string[];
  const want = `${race ?? ''}-${s}`;
  return list.includes(want) ? want : list.find((k) => k.endsWith('-' + s)) ?? list[0] ?? 'aurelian-m';
};
const rf = (cls: string, file: string): string => `<img class="${cls}" src="${import.meta.env.BASE_URL}rider/${file}.webp" alt="" draggable="false" />`;

/** The traveller on the road, seen from above: a realistic painted riding horse in four steps of the gallop, and the rider of their own people and sex sitting on it (a separate picture, two leanings
 *  in turn), nothing else. It faces up (north); the page turns it. The empty horse (the saddle empty) is the one that stays when they get down, and comes back for them; it is shown only then. */
export const riderSvg = (race?: string | null, sex?: string | null): string => {
  if (oldKnight()) return `<div class="em-horse">${frames('', 'rider-nc')}</div><div class="em-horse-empty">${frames('', 'horse')}</div>${walkerSvg(race, sex)}`;
  const set = setOf(race, sex);
  const horse = [0, 1, 2, 1].map((f, i) => rf(`em-rider-f em-rider-f${i}`, `horse2-${f}`)).join('');
  const rider = [0, 1].map((i) => rf(`em-rider-r em-rider-r${i}`, `rider2-${set}-${i}`)).join('');
  return `<div class="em-horse">${horse}${rider}</div><div class="em-horse-empty">${[0, 1, 2, 1].map((f, i) => rf(`em-rider-f em-rider-f${i}`, `horse2-${f}`)).join('')}</div>${walkerSvg(race, sex)}`;
};

/** The traveller on foot: the same person as the rider, walking, in four steps shown in turn. Facing up (north); the page turns it. */
export const walkerSvg = (race?: string | null, sex?: string | null): string => {
  if (oldKnight()) return `<div class="em-walker">${[0, 1, 2, 3].map((i) => `<img class="em-walker-f em-walker-f${i}" src="${import.meta.env.BASE_URL}rider/walker-nc-m-${i}.webp" alt="" draggable="false" />`).join('')}</div>`;
  const set = setOf(race, sex);
  return `<div class="em-walker">${[0, 1, 2, 3].map((i) => `<img class="em-walker-f em-walker-f${i}" src="${import.meta.env.BASE_URL}rider/walker2-${set}-${i}.webp" alt="" draggable="false" />`).join('')}</div>`;
};

/** The compass bearing, in degrees clockwise from north, of the way from one point to another. */
export function bearingBetween(a: LatLng, b: LatLng): number {
  const r = Math.PI / 180;
  const y = Math.sin((b.lng - a.lng) * r) * Math.cos(b.lat * r);
  const x = Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos((b.lng - a.lng) * r);
  return (Math.atan2(y, x) / r + 360) % 360;
}
