// The traveller on the road: seen from above, an armoured rider on a horse, galloping along the way instead of a plain dot. It faces the way it is going. An original drawing;
// the legs move in turn so it seems to ride (see .em-rider in index.css).

import type { LatLng } from './geo';

/** Whether the knight wears his crimson cloak (the default); a cape-less one is kept for anyone who prefers it: localStorage 'eldermaps:rider-cape' = 'off'. */
const noCape = (): boolean => { try { return localStorage.getItem('eldermaps:rider-cape') !== 'on'; } catch { return true; } };   // (the cape-less knight is the one shown; 'eldermaps:rider-cape' = 'on' brings the crimson cloak back)
const frames = (cls: string, name: string): string => [0, 1, 2, 1].map((f, i) => `<img class="${cls} em-rider-f em-rider-f${i}" src="${import.meta.env.BASE_URL}rider/${name}-m-${f}.webp" alt="" draggable="false" />`).join('');

/** The rider and horse (a painted knight in plate armour and a crimson cloak on a chestnut warhorse, seen from above), facing up (north); the page turns it. Four pictures of the gallop are shown in turn.
 *  The empty horse (the saddle empty) is the one that stays when he gets down, and comes back for him; it is shown only then. */
export const riderSvg = (): string => `<div class="em-horse">${frames('', noCape() ? 'rider-nc' : 'rider')}</div><div class="em-horse-empty">${frames('', 'horse')}</div>${walkerSvg()}`;

/** The traveller on foot: the same painted knight as the rider, walking, in four steps shown in turn (a painting of his own, made from the rider's). Facing up (north); the page turns it. */
export const walkerSvg = (): string => `<div class="em-walker">${[0, 1, 2, 3].map((i) => `<img class="em-walker-f em-walker-f${i}" src="${import.meta.env.BASE_URL}rider/walker-${noCape() ? 'nc-' : ''}m-${i}.webp" alt="" draggable="false" />`).join('')}</div>`;

/** The compass bearing, in degrees clockwise from north, of the way from one point to another. */
export function bearingBetween(a: LatLng, b: LatLng): number {
  const r = Math.PI / 180;
  const y = Math.sin((b.lng - a.lng) * r) * Math.cos(b.lat * r);
  const x = Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos((b.lng - a.lng) * r);
  return (Math.atan2(y, x) / r + 360) % 360;
}
