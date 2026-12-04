// The traveller on the road: seen from above, an armoured rider on a horse, galloping along the way instead of a plain dot. It faces the way it is going. An original drawing;
// the legs move in turn so it seems to ride (see .em-rider in index.css).

import type { LatLng } from './geo';

/** The rider and horse (a painted knight in plate armour and a crimson cloak on a chestnut warhorse, seen from above), facing up (north); the page turns it. Four pictures of the gallop are shown in turn. */
export const riderSvg = (): string => `<div class="em-horse">${[0, 1, 2, 1].map((f, i) => `<img class="em-rider-f em-rider-f${i}" src="${import.meta.env.BASE_URL}rider/rider-${f}.webp" alt="" draggable="false" />`).join('')}</div>${walkerSvg()}`;

/** The traveller on foot, seen from above: steel helm with a crimson crest, pauldrons, a crimson cloak behind, arms and boots swinging in turn. Facing up (north); the page turns it. An original drawing. */
export const walkerSvg = (): string => `<div class="em-walker"><svg viewBox="0 0 40 48" width="40" height="48" aria-hidden="true">
  <path d="M11 20 C8.5 30 12 39 20 41 C28 39 31.5 30 29 20 Z" fill="#8c1f2a" stroke="#4a0e14" stroke-width="0.9"/>
  <path d="M20 24 L20 39.5" stroke="#5a1019" stroke-width="0.8" fill="none"/>
  <path d="M27 24 L33 38" stroke="#3a3430" stroke-width="2" stroke-linecap="round" fill="none"/>
  <g class="em-man-l"><ellipse cx="15.2" cy="42" rx="3.5" ry="5.2" fill="#3a3838" stroke="#111" stroke-width="0.9"/><ellipse cx="15.2" cy="39.8" rx="2.4" ry="2.2" fill="#8d9298"/></g>
  <g class="em-man-r"><ellipse cx="24.8" cy="42" rx="3.5" ry="5.2" fill="#3a3838" stroke="#111" stroke-width="0.9"/><ellipse cx="24.8" cy="39.8" rx="2.4" ry="2.2" fill="#8d9298"/></g>
  <g class="em-man-ar"><ellipse cx="6.4" cy="27" rx="2.9" ry="6.4" fill="#9ca2a8" stroke="#34383c" stroke-width="0.9"/><ellipse cx="6.4" cy="32" rx="2.4" ry="2.6" fill="#4a4e53" stroke="#222" stroke-width="0.7"/></g>
  <g class="em-man-al"><ellipse cx="33.6" cy="27" rx="2.9" ry="6.4" fill="#9ca2a8" stroke="#34383c" stroke-width="0.9"/><ellipse cx="33.6" cy="32" rx="2.4" ry="2.6" fill="#4a4e53" stroke="#222" stroke-width="0.7"/></g>
  <ellipse cx="20" cy="19.5" rx="11" ry="6.6" fill="#b3b8be" stroke="#3a3e42" stroke-width="1"/>
  <ellipse cx="11.2" cy="17.6" rx="4.7" ry="4" fill="#d2d6da" stroke="#3a3e42" stroke-width="0.9"/>
  <ellipse cx="28.8" cy="17.6" rx="4.7" ry="4" fill="#d2d6da" stroke="#3a3e42" stroke-width="0.9"/>
  <circle cx="20" cy="15.6" r="6" fill="#c6cbd0" stroke="#3a3e42" stroke-width="1"/>
  <path d="M20 9.8 V21" stroke="#9a1f2b" stroke-width="2.6" stroke-linecap="round"/>
  <circle cx="17.4" cy="13.2" r="1.5" fill="#f2f4f6" opacity="0.75"/>
</svg></div>`;

/** The compass bearing, in degrees clockwise from north, of the way from one point to another. */
export function bearingBetween(a: LatLng, b: LatLng): number {
  const r = Math.PI / 180;
  const y = Math.sin((b.lng - a.lng) * r) * Math.cos(b.lat * r);
  const x = Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos((b.lng - a.lng) * r);
  return (Math.atan2(y, x) / r + 360) % 360;
}
