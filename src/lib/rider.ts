// The traveller on the road: seen from above, an armoured rider on a horse, galloping along the way instead of a plain dot. It faces the way it is going. An original drawing;
// the legs move in turn so it seems to ride (see .em-rider in index.css).

import type { LatLng } from './geo';

/** The rider and horse (a painted knight in plate armour and a crimson cloak on a chestnut warhorse, seen from above), facing up (north); the page turns it. Four pictures of the gallop are shown in turn. */
export const riderSvg = (): string => `<div class="em-horse">${[0, 1, 2, 1].map((f, i) => `<img class="em-rider-f em-rider-f${i}" src="${import.meta.env.BASE_URL}rider/rider-${f}.webp" alt="" draggable="false" />`).join('')}</div>${walkerSvg()}`;

/** The traveller on foot: the same painted knight (cut from the picture of the rider, so the two match), with his boots stepping under the cloak. Facing up (north); the page turns it. */
export const walkerSvg = (): string => `<div class="em-walker"><i class="em-boot em-boot-l"></i><i class="em-boot em-boot-r"></i><img class="em-walker-img" src="${import.meta.env.BASE_URL}rider/walker.webp" alt="" draggable="false" /></div>`;

/** The compass bearing, in degrees clockwise from north, of the way from one point to another. */
export function bearingBetween(a: LatLng, b: LatLng): number {
  const r = Math.PI / 180;
  const y = Math.sin((b.lng - a.lng) * r) * Math.cos(b.lat * r);
  const x = Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos((b.lng - a.lng) * r);
  return (Math.atan2(y, x) / r + 360) % 360;
}
