// More pictograms for the places of the countryside (mines, caves, ruins, forts, camps, farms, falls, fire mountains, springs, passes, ice, groves, shrines, peaks, standing stones, landmarks, arenas),
// so the many places of one kind do not all wear one mark. Flat, single-colour, on the 24-point grid. All original drawings.

import { fill, line, circ, rect, type Part } from './glyphsVariety';

const stakes = (n: number): string => { let d = ''; const w = 19.6 / n; for (let i = 0; i < n; i++) { const x = 2.2 + i * w, t = i % 2 ? 9 : 7, h = w * 0.44 - 0.1; d += `M${x.toFixed(2)} 21.5V${t}l${h.toFixed(2)} -2.8 ${h.toFixed(2)} 2.8V21.5Z`; } return d; };
const arches = (n: number, y: number, h: number, w: number, x0: number, gap: number): string => { let d = ''; for (let i = 0; i < n; i++) { const x = x0 + i * gap; d += `M${x} ${y + h}v${-(h - w / 2)}a${w / 2} ${w / 2} 0 0 1 ${w} 0v${h - w / 2}Z`; } return d; };

export const WILD: Record<string, Part[]> = {
  minepick: [line('M4.6 21.6 16 6.4', 2), line('M8.4 6.6c4.2-3.2 10.6-1.8 13.2 4', 2.6), line('M19.6 21.6 9.6 8.2', 2), fill('M9.4 8.4 5.4 7.4 4 3.4 8 2l3.2 3.4Z')],
  minecart: [fill('M2.8 9.6h18.4l-2 8.2H4.8Z'), fill('M5.8 9.6c.4-2.2 2.2-3.2 3.8-2.6 1-1.6 3.6-1.6 4.4.2 1.8-.6 3.2.6 3.2 2.4Z'), fill('M8 17.6a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8ZM8 19.4a.6.6 0 1 1 0 1.2.6.6 0 0 1 0-1.2ZM16 17.6a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8ZM16 19.4a.6.6 0 1 1 0 1.2.6.6 0 0 1 0-1.2Z')],
  mineframe: [line('M5.4 21.6 12 5.6l6.6 16M8.2 15h7.6M6.6 18.6h10.8', 1.8), fill('M12 2a3.4 3.4 0 1 0 0 6.8A3.4 3.4 0 0 0 12 2ZM12 4a1.4 1.4 0 1 1 0 2.8 1.4 1.4 0 0 1 0-2.8Z')],
  mineore: [fill('M12 2.4 15.6 8l-1.2 12.8H9.6L8.4 8ZM6 9.8l2.6 2.6-.6 8.4H4.2L3.6 13ZM18 9.8l2.4 3.2-.6 7.8h-3.8l-.6-8.4Z')],
  cavestalac: [fill('M2.4 2.6h19.2v2l-1.6 3-1.2 6-1.6-5-2 7-1.4-7-1.6 5.4-1.6-5.6-1.6 6L7 7.6 5.6 12 4.4 6.4 2.4 4.6Z'), fill('M2.4 19.6h19.2v2H2.4Z'), fill('M8.4 19.6l1-3.2 1 3.2ZM14.2 19.6l1.2-4.4 1.2 4.4Z')],
  cavehill: [fill('M1.6 21.5C3 11.4 7 6.4 12 6.4s9 5 10.4 15.1ZM12 12.8c3 0 5 2.8 5 8.7H7c0-5.9 2-8.7 5-8.7Z')],
  cavebat: [fill('M12 6.8l1.2 1.6 2.6-1.2c2.2.2 4.2 1.4 5.8 4-1.4-.9-2.8-.9-4 .1-.7-1.1-1.9-1.1-2.7 0L12 14.4 9.1 11.3c-.8-1.1-2-1.1-2.7 0-1.2-1-2.6-1-4-.1 1.6-2.6 3.6-3.8 5.8-4l2.6 1.2Z'), fill('M3 19.6h18v2H3Z'), fill('M8 19.6l1-3 1 3ZM14 19.6l1.2-4 1.2 4Z')],
  ruinstatue: [fill(rect(2.6, 8.8, 3.2, 12.6)), fill(rect(18.2, 8.8, 3.2, 12.6)), fill(rect(1.8, 7.4, 4.8, 1.4)), fill(rect(17.4, 7.4, 4.8, 1.4)), fill(circ(12, 5.8, 1.9)), fill('M9.4 8.8h5.2l.8 7h-1.6l-.2 4.8h-3.2l-.2-4.8H8.6Z'), fill(rect(8.4, 20.2, 7.2, 1.6))],
  ruinfallen: [fill('M3.8 21.4V12l1.8-2.2 1.6 1.4 1.6-2.2v12.4Z'), fill(rect(3, 10.8, 7, 1.2)), fill('M11 17.4h10.2v4H11ZM14.4 17.4h.9v4h-.9ZM18 17.4h.9v4H18Z'), fill('M1.6 21.5h21v.9h-21Z')],
  ruingate: [fill(rect(3.6, 8.8, 4, 12.7)), fill('M16.4 5.4h4v16.1h-4Z'), fill('M3.6 7h9.8l1.4 1.8H3.6Z'), fill('M10.6 21.5l1.4-2.6 1.6 2.6Z')],
  ruinrotunda: [fill('M2.4 9.4h2.4v12H2.4ZM6.6 6.6H9v14.8H6.6ZM10.8 8.6h2.4v12.8h-2.4ZM15 5.8h2.4v15.6H15ZM19.2 9.8h2.4v11.6h-2.4Z'), fill('M1.6 21.4h20.8v1H1.6Z'), fill('M6.6 5.4h2.4V4.4H6.6ZM15 4.6h2.4V3.6H15Z')],
  ruinaqueduct: [fill(rect(1.6, 3.8, 20.8, 2.4)), fill('M2.6 6.2h18.8v15.3H2.6Z' + arches(4, 6.6, 14.9, 3.4, 4.1, 4.6))],
  fortpalisade: [fill(stakes(7)), line('M12 5V2M12 2l3 1-3 1', 1.3)],
  fortbastion: [fill('M12 2.2l3.2 4.6 5.6.8-3.6 4.2 1.6 5.4-4.6-1.8L12 20.8l-2.2-5.2-4.6 1.8 1.6-5.4L3.2 7.6l5.6-.8ZM12 8.6a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z')],
  campfire: [fill('M12 2.6c2.8 2.8 4.8 5.6 4.8 8.6a4.8 4.8 0 0 1-9.6 0c0-2.8 1.8-5.6 4.8-8.6ZM12 11c1.6 1.6 2.2 2.8 2.2 3.8a2.2 2.2 0 0 1-4.4 0c0-1 .6-2.2 2.2-3.8Z'), line('M4 21.4 20 16.8M4 16.8l16 4.6', 2.2)],
  campwagon: [fill('M2.6 14.4c0-5 4-8.8 9.4-8.8s9.4 3.8 9.4 8.8Z'), fill(rect(2.6, 15, 18.8, 2)), fill('M7.4 17.4a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2ZM7.4 19.2a.8.8 0 1 1 0 1.6.8.8 0 0 1 0-1.6ZM16.6 17.4a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2ZM16.6 19.2a.8.8 0 1 1 0 1.6.8.8 0 0 1 0-1.6Z'), line('M21.4 16.4 23 14', 1.4)],
  campyurt: [fill('M2.6 21.4v-8c0-3 4.2-6.6 9.4-6.6s9.4 3.6 9.4 6.6v8ZM9.8 21.4h4.4v-4.6a2.2 2.2 0 0 0-4.4 0Z'), line('M12 6.8V3M12 3l3 1-3 1', 1.3)],
  farmhay: [fill('M2.4 21.4c0-6.4 4-12.4 9.6-12.4s9.6 6 9.6 12.4ZM7.6 14.6h8.8v.9H7.6ZM5.8 18h12.4v.9H5.8Z')],
  farmfield: [line('M2.8 21.4 7 10.6M8.4 21.4l4.2-10.8M14 21.4l4.2-10.8M19.6 21.4l2.6-6.6', 2.2), fill(circ(17.6, 5.2, 2.6)), line('M17.6 1v1M22 5.2h-1M13.2 5.2h1', 1.2)],
  farmscarecrow: [line('M12 9v12.6M3.6 12.8h16.8M12 21.6l-2.4 1M12 21.6l2.4 1', 1.8), fill(circ(12, 6.4, 2.4)), fill('M8.6 5h6.8l-1.8-3.4h-3.2Z')],
  farmsilo: [fill('M6.6 21.5V9.6a5.4 5.4 0 0 1 10.8 0v11.9ZM6.8 13h10.4v.9H6.8ZM6.8 17h10.4v.9H6.8Z'), fill(rect(10.6, 2.4, 2.8, 1.4))],
  wfallcliff: [fill('M1.6 2.4h7.6v9H1.6ZM14.8 5h7.6v6.4h-7.6Z'), line('M12 3.4v12.6', 4.4), line('M3 21c2-1.6 4 1.2 6.4 0s4.6 1.2 6.6 0 4 .2 5 0', 1.6)],
  wfallsteps: [line('M3 4.4h6.4v5h6v5h5.6', 3.2), line('M3 20.8c2-1.4 4 1.2 6.4 0s4.6 1.2 6.6 0 4 .2 5 0', 1.6)],
  volcanosmoke: [fill('M3.4 21.5 9 10.8h6l5.6 10.7Z'), fill(circ(12.4, 7.4, 2.6)), fill(circ(8.6, 5.8, 2.4)), fill(circ(16.4, 5.4, 2.6)), fill(circ(12.6, 3.4, 2.4))],
  volcanolava: [fill('M2.2 21.5 8.4 6.6l2 1.6 1.8-2 1.8 2 2-1.6 5.8 14.9ZM11.4 9.6h1.6l.6 4.6-1.2 3 .8 4.3h-1.6l-.8-4.3 1.2-3Z')],
  geyser: [fill('M3.4 21.4c1.4-4 4.4-5.6 8.6-5.6s7.2 1.6 8.6 5.6Z'), line('M12 15V4.4M12 4.4c-1.2-2-3.4-2.2-4.6-1M12 4.4c1.2-2 3.4-2.2 4.6-1M12 8.4c-2 0-3.2 1.2-3.6 2.6M12 8.4c2 0 3.2 1.2 3.6 2.6', 1.6)],
  passcairn: [fill('M5.6 21.5c-.8-2.6 1.4-4.8 6.4-4.8s7.2 2.2 6.4 4.8ZM8 16.2c-.4-2.2 1.2-3.8 4-3.8s4.4 1.6 4 3.8ZM9.6 11.8c-.2-1.8.8-3 2.4-3s2.6 1.2 2.4 3ZM11 8c0-1 .4-1.8 1-1.8s1 .8 1 1.8Z')],
  iceberg: [fill('M2 11.6l4.2-3.4 2.6 2.2L12 3.6l3.2 5.2 2.4-1.6 4.4 4.4Z'), fill('M4 13.4h16l-3 7.6H8Z')],
  icecrystal: [fill('M12 1.8l3.6 5.4-1.2 14.4H9.6L8.4 7.2ZM6.4 9.4l2.2 2.4-.6 9.8H4.6l-.8-8ZM17.6 9.4l2.6 4.2-.8 8H16l-.6-9.8Z')],
  groveoak: [fill('M12 2.6c3.4 0 5.6 2 5.6 4.6 2.4.4 4 2.2 4 4.4 0 2.6-2.2 4.2-4.8 4.2H7.2c-2.6 0-4.8-1.6-4.8-4.2 0-2.2 1.6-4 4-4.4 0-2.6 2.2-4.6 5.6-4.6ZM10.6 15.8h2.8l.8 5.6H9.8Z')],
  grovepalm: [fill(rect(11.2, 8, 1.8, 13.4)), fill('M12.2 8C9 3 4.6 3.6 2 6.6c3-.8 6 .2 10.2 1.4ZM12.2 8C15 3.6 19.4 3.4 22 6.2c-3-.6-6 .4-9.8 1.8ZM12.2 8C10.2 4.6 7.6 2.6 4.4 2.4c3.2.6 5 2.6 7.8 5.6ZM12.2 8c2.2-3.4 4.8-5.2 8-5.4-3.2.4-5.2 2.4-8 5.4Z')],
  grovewillow: [fill(circ(8, 10, 4.4)), fill(circ(16, 10, 4.4)), fill(circ(12, 6.2, 4.4)), fill(rect(10.8, 11, 2.4, 10.4))],
  shrinetorii: [fill('M1.8 4.6c6.2 1.6 14.2 1.6 20.4 0v2.4c-6.2 1.2-14.2 1.2-20.4 0Z'), fill(rect(5.2, 7.4, 2.2, 14.1)), fill(rect(16.6, 7.4, 2.2, 14.1)), fill(rect(3.8, 10.8, 16.4, 1.8))],
  shrinealtar: [fill(rect(3.4, 14.4, 17.2, 2.2)), fill(rect(5.4, 16.6, 13.2, 4.8)), fill('M12 3.4c1.8 1.8 3 3.6 3 5.4a3 3 0 0 1-6 0c0-1.8 1.2-3.6 3-5.4ZM12 8.6c.9.9 1.2 1.6 1.2 2.2a1.2 1.2 0 0 1-2.4 0c0-.6.3-1.3 1.2-2.2Z')],
  shrinebell: [line('M3 2.4h18M12 2.4v3', 1.6), fill('M12 5.4c-3.4 0-5.2 2.6-5.2 6v4.4L4.6 18h14.8l-2.2-2.2v-4.4c0-3.4-1.8-6-5.2-6ZM12 19a1.8 1.8 0 1 0 0 3.6A1.8 1.8 0 0 0 12 19Z')],
  peaksnow: [fill('M1.6 21.5 9 7.4l3 5 3.1-4.4 7.3 13.5ZM9 8.8 7.6 11.8l1.2-.6 1 1.4 1.2-1.6Z')],
  peaksun: [fill(circ(17.6, 6.6, 3.2)), fill('M1.6 21.5 8 9.4l3 5 2.2-3.2 9.2 10.3Z')],
  trilithon: [fill(rect(3.4, 9.6, 3.6, 11.8)), fill(rect(17, 9.6, 3.6, 11.8)), fill(rect(2, 5.2, 20, 3.4)), fill(rect(1.6, 21, 20.8, 1))],
  menhir: [fill('M9 21.5 8.4 7.4 12 2.6l3.6 4.8-.6 14.1ZM11.4 8.6h1.2v8.6h-1.2ZM11.4 11.4 9.4 9.6l.8-.8 2.2 2ZM12.6 11.4l2-1.8-.8-.8-2.2 2Z'), fill('M2 21.5h20v.9H2Z')],
  lmarch: [fill('M2.6 21.5V6h18.8v15.5ZM7.4 21.5v-8a4.6 4.6 0 0 1 9.2 0v8Z'), fill(rect(1.6, 4, 20.8, 1.8)), fill(rect(10.6, 1.6, 2.8, 2))],
  lmbridge: [fill('M1.6 8.4h20.8v2.8H1.6Z'), fill('M2.6 11.2h18.8v10.3H2.6ZM5 21.5v-3.4a2.8 2.8 0 0 1 5.6 0v3.4ZM13.4 21.5v-3.4a2.8 2.8 0 0 1 5.6 0v3.4Z')],
  lmfountain: [fill('M3.6 13.4h16.8c0 3.4-3.4 5.4-8.4 5.4s-8.4-2-8.4-5.4Z'), fill(rect(11, 8.6, 2, 5)), fill(rect(7.6, 19, 8.8, 2.4)), line('M12 8.6V3.4M12 3.4c-2 0-4 1-5 3.6M12 3.4c2 0 4 1 5 3.6', 1.5)],
  arenacolosseum: [fill('M2.4 8.6c0-2.2 4.4-3.6 9.6-3.6s9.6 1.4 9.6 3.6V18c0 2.2-4.4 3.6-9.6 3.6S2.4 20.2 2.4 18Z' + arches(5, 11.6, 6.4, 2.4, 3.6, 3.6))],
};

/** The marks of each kind of place of the countryside (the first is the plain one it has always had). */
export const WILD_VARIANTS: Record<string, string[]> = {
  mine: ['mine', 'minepick', 'minecart', 'mineframe', 'mineore'],
  cave: ['cave', 'cavemouth', 'cavestalac', 'cavehill', 'cavebat'],
  fort: ['fort', 'fortgate', 'fortkeep', 'fortpalisade', 'fortbastion'],
  camp: ['camp', 'campfire', 'campwagon', 'campyurt'],
  farm: ['farm', 'farmhay', 'farmfield', 'farmscarecrow', 'farmsilo'],
  waterfall: ['waterfall', 'wfallcliff', 'wfallsteps'],
  volcano: ['volcano', 'volcanosmoke', 'volcanolava'],
  spring: ['spring', 'geyser'],
  pass: ['pass', 'passcairn'],
  glacier: ['glacier', 'iceberg', 'icecrystal'],
  grove: ['grove', 'pines', 'groveoak', 'grovepalm', 'grovewillow'],
  shrine: ['shrine', 'chapel', 'obelisk', 'statue', 'shrinetorii', 'shrinealtar', 'shrinebell'],
  peak: ['peak', 'peaks2', 'peaksnow', 'peaksun'],
  stones: ['stones', 'ruincircle', 'trilithon', 'menhir'],
  landmark: ['landmark', 'lmarch', 'lmbridge', 'lmfountain'],
  arena: ['arena', 'arenacolosseum'],
};
/** The ruins with no clue in their name: any of these. */
export const RUIN_ANY = ['ruin', 'ruinarch', 'ruincolumns', 'ruintower', 'ruinwall', 'ruinhall', 'ruinstatue', 'ruinfallen', 'ruingate', 'ruinrotunda', 'ruinaqueduct', 'ruincolumns', 'ruinstatue'];
