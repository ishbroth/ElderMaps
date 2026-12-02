// The traveller on the road: seen from above, an armoured rider on a horse, galloping along the way instead of a plain dot. It faces the way it is going. An original drawing;
// the legs move in turn so it seems to ride (see .em-rider in index.css).

import type { LatLng } from './geo';

/** The rider and horse, facing up (north); the page turns it. */
export const riderSvg = (): string => `
<svg viewBox="0 0 56 76" width="100%" height="100%" aria-hidden="true">
  <defs>
    <radialGradient id="hrsB" cx="50%" cy="45%" r="62%"><stop offset="0" stop-color="#9a6a40"/><stop offset=".6" stop-color="#6e4628"/><stop offset="1" stop-color="#432813"/></radialGradient>
    <linearGradient id="hrsN" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4e301a"/><stop offset=".5" stop-color="#8a5a35"/><stop offset="1" stop-color="#4e301a"/></linearGradient>
    <linearGradient id="hrsC" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b43a2b"/><stop offset="1" stop-color="#6e1d14"/></linearGradient>
  </defs>
  <!-- the cloak, streaming out behind -->
  <path d="M22 37c-5 8-8 17-6 26 4-3 8-4 12-4s8 1 12 4c2-9-1-18-6-26Z" fill="url(#hrsC)" opacity="0.94"/>
  <path d="M25 40c-2 6-3 12-2 17 3-2 6-2 10 0 1-5 0-11-2-17Z" fill="#c24433" opacity="0.7"/>
  <!-- the tail, flowing -->
  <path d="M28 57c-5 3-8 9-6 15 2-1 3-3 4-6 0 4 1 7 2 9 1-2 2-5 2-9 1 3 2 5 4 6 2-6-1-12-6-15Z" fill="#1f130b"/>
  <path d="M28 59c-2 3-3 7-2 11 1-2 1-4 2-6 0 2 0 4 1 6 1-4 0-8-1-11Z" fill="#3a2517" opacity="0.8"/>
  <!-- the legs (two pairs, moving in turn), thin at the knee, with dark hooves -->
  <g class="em-leg-a"><path d="M16.6 20.5h4.6l-.5 9.5h-3.6Z" fill="#4a2e19"/><rect x="16.8" y="28.6" width="4.2" height="3.2" rx="1.4" fill="#17100a"/><path d="M34.8 44h4.6l-.5 9.5h-3.6Z" fill="#4a2e19"/><rect x="35" y="52" width="4.2" height="3.2" rx="1.4" fill="#17100a"/></g>
  <g class="em-leg-b"><path d="M34.8 20.5h4.6l-.5 9.5h-3.6Z" fill="#4a2e19"/><rect x="35" y="28.6" width="4.2" height="3.2" rx="1.4" fill="#17100a"/><path d="M16.6 44h4.6l-.5 9.5h-3.6Z" fill="#4a2e19"/><rect x="16.8" y="52" width="4.2" height="3.2" rx="1.4" fill="#17100a"/></g>
  <!-- the barrel: deep shoulders, a narrower waist, strong hindquarters -->
  <path d="M18 27c-1.6 7-1.4 18 .6 26 1.8 5 16.6 5 18.8 0 2-8 2.2-19 .6-26-3.6-5-16.4-5-20 0Z" fill="url(#hrsB)" stroke="#2e1b0d" stroke-width=".7"/>
  <path d="M28 25v33" stroke="#b07a4c" stroke-width="1.2" stroke-linecap="round" opacity=".5"/>
  <ellipse cx="22.4" cy="51" rx="3.4" ry="5" fill="#a87244" opacity=".45"/><ellipse cx="33.6" cy="51" rx="3.4" ry="5" fill="#a87244" opacity=".45"/>
  <ellipse cx="21.8" cy="30" rx="3" ry="4.4" fill="#a87244" opacity=".4"/><ellipse cx="34.2" cy="30" rx="3" ry="4.4" fill="#a87244" opacity=".4"/>
  <!-- the neck, with a mane falling to one side, and the head -->
  <path d="M23 26c.6-7 2-13 4.2-17h1.6c2.2 4 3.6 10 4.2 17-2.8 1.6-7.2 1.6-10 0Z" fill="url(#hrsN)" stroke="#2e1b0d" stroke-width=".6"/>
  <path d="M28.6 10c2.4 3 3.6 8 3.8 15-1 .4-2 .6-3 .6-.2-6-.4-11-.8-15.6Z" fill="#1f130b"/>
  <path d="M30 13c1.6 1 2.4 3 2.6 5M30.4 18c1.2.8 1.8 2.4 2 4" stroke="#3a2517" stroke-width=".9" fill="none" stroke-linecap="round"/>
  <path d="M25.2 11.2c-.7-3.8.4-7.6 2.8-9 2.4 1.4 3.5 5.2 2.8 9-.8 2-4.8 2-5.6 0Z" fill="#6a4426" stroke="#2e1b0d" stroke-width=".6"/>
  <ellipse cx="28" cy="3.6" rx="2.3" ry="1.8" fill="#2a1a10"/>
  <circle cx="26.8" cy="2.9" r=".35" fill="#0c0805"/><circle cx="29.2" cy="2.9" r=".35" fill="#0c0805"/>
  <path d="M25 10.4 23.2 7.2l3.3 1.8ZM31 10.4l1.8-3.2-3.3 1.8Z" fill="#2e1b0d"/>
  <circle cx="25.1" cy="7.6" r=".55" fill="#120b06"/><circle cx="30.9" cy="7.6" r=".55" fill="#120b06"/>
  <!-- the bridle -->
  <path d="M25.3 8.4c1.8.8 3.6.8 5.4 0M27 4.6v2.4M29 4.6v2.4" stroke="#8a6a2a" stroke-width=".5" fill="none"/>
  <!-- the saddle blanket, the saddle, and the rider's shield -->
  <ellipse cx="28" cy="40" rx="8.4" ry="7.4" fill="#27426c" stroke="#d3b45e" stroke-width=".7"/>
  <ellipse cx="28" cy="40" rx="5.4" ry="4.6" fill="#5b3a1e" stroke="#2b1a0c" stroke-width=".5"/>
  <circle cx="18.5" cy="35" r="5.6" fill="#b9bdc4" stroke="#43474d" stroke-width=".6"/><circle cx="18.5" cy="35" r="4" fill="#8c2b1f"/><circle cx="18.5" cy="35" r="1.3" fill="#d8c07a"/>
  <!-- the rider: shoulders, arms to the reins, helmet with a crest -->
  <ellipse cx="28" cy="37" rx="8.4" ry="5.2" fill="#8d949e"/>
  <ellipse cx="28" cy="36" rx="6.2" ry="3.4" fill="#cdd3da" opacity="0.7"/>
  <path d="M21.5 36l-1 -7M34.5 36l1 -7" stroke="#8a919b" stroke-width="3.2" stroke-linecap="round"/>
  <path d="M20.6 29l2.8-3.2M35.4 29l-2.8-3.2" stroke="#6a4a24" stroke-width=".7" stroke-linecap="round"/>
  <circle cx="28" cy="35" r="4.4" fill="#aeb4bd" stroke="#5a606a" stroke-width=".5"/>
  <path d="M28 30.4c0-3 0-6 0-8 1 2 1.5 5 1 8Z" fill="#a8372a"/>
  <path d="M26 33.4h4" stroke="#4a4f58" stroke-width="1.1" stroke-linecap="round"/>
  <path d="M33 38l7-14" stroke="#cfd3da" stroke-width="1.6" stroke-linecap="round"/>
</svg>`;

/** The compass bearing, in degrees clockwise from north, of the way from one point to another. */
export function bearingBetween(a: LatLng, b: LatLng): number {
  const r = Math.PI / 180;
  const y = Math.sin((b.lng - a.lng) * r) * Math.cos(b.lat * r);
  const x = Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos((b.lng - a.lng) * r);
  return (Math.atan2(y, x) / r + 360) % 360;
}
