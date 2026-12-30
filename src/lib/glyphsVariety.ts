// More pictograms, so the places that come again and again (guildhalls, markets, inns, taverns, mines, caves, ruins ...) do not all wear one mark: each kind of place has several, and the one a place wears is
// always the same for that place (chosen from its id). Flat, single-colour, drawn on the 24-point grid like the others. All original drawings.

export type Part = { d: string; line?: number };
export const fill = (d: string): Part => ({ d });
export const line = (d: string, w = 1.8): Part => ({ d, line: w });
export const circ = (cx: number, cy: number, r: number): string => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
export const rect = (x: number, y: number, w: number, h: number): string => `M${x} ${y}h${w}v${h}h${-w}Z`;
export const star = (cx: number, cy: number, R: number, r: number): string => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r : R; d += (i ? 'L' : 'M') + (cx + Math.cos(a) * q).toFixed(2) + ' ' + (cy + Math.sin(a) * q).toFixed(2); } return d + 'Z'; };

export const VARIETY: Record<string, Part[]> = {
  // ---- guildhalls and fellowships ----
  guildhands: [fill(rect(1.4, 8.4, 3.8, 8.4)), fill(rect(18.8, 8.4, 3.8, 8.4)), line('M5.4 9.6 9 8.2l3 1.8 3-1.8 3.8 1.4v6l-3.6 2.8-2.2.8-1.4-1-1.8 1-2.4-1-2.6-2.6Z', 1.5), line('M9.6 12.6l2.6 2.2M12.2 10.4l2.8 2.4M10.2 15.6l1.4 1.2', 1.3)],
  guildswordshield: [fill('M3 6.4h10.4V13c0 3.6-2.6 5.6-5.2 6.8C5.6 18.6 3 16.6 3 13Zm4.6 2.8v2.2H5.4v1.2h2.2v2.2h1.2v-2.2H11v-1.2H8.8V9.2Z'), fill('M18 2.2l1.6 2.2v10.8h-3.2V4.4Z'), fill(rect(14.8, 15.2, 6.4, 1.6)), fill(rect(17.2, 16.8, 1.6, 3.4)), fill(circ(18, 21.2, 1))],
  guildbanner: [line('M3 3.4h18', 1.8), fill('M5.4 3.4h13.2v12.4L12 20.4l-6.6-4.6ZM12 7.2l2.6 3.4-2.6 3.4-2.6-3.4Z')],
  guildgauntlet: [fill('M7.6 10.6c0-1.2.9-2 2-2h8c1.2 0 2 .8 2 2v4.2c0 2.6-1.8 4.6-4.4 4.6h-3.2c-2.4 0-4.4-1.8-4.4-4.2ZM11 9.2h.9v3.6H11ZM13.9 9.2h.9v3.6h-.9ZM16.8 9.2h.9v3.6h-.9Z'), fill('M7.6 12.6H5.4c-1 0-1.4 1-1 1.8l2 3.6h1.2Z'), fill(rect(8, 20.2, 10.8, 2))],
  guildlaurel: [line('M8 20.4C3.6 17.6 2.6 11.6 5.4 6.2M16 20.4c4.4-2.8 5.4-8.8 2.6-14.2', 1.6), fill(circ(4.2, 9.6, 1.3)), fill(circ(3.6, 13.6, 1.3)), fill(circ(5, 17.2, 1.3)), fill(circ(19.8, 9.6, 1.3)), fill(circ(20.4, 13.6, 1.3)), fill(circ(19, 17.2, 1.3)), fill(star(12, 11.4, 5.4, 2.3))],
  guildscroll: [fill('M6.4 3.4h12.6v13.2c0 2.2 1.2 3.6 2.4 4.6H8.8c-1.4-1-2.4-2.4-2.4-4.6ZM9.2 7h6.8v1H9.2ZM9.2 10h6.8v1H9.2ZM9.2 13h4.4v1H9.2Z'), line('M6.4 3.4c-1.6 0-2.4 1-2.4 2.2s.8 2 2.4 2', 1.5)],
  guildcrown: [fill('M3.6 17.6V7.4l4.6 4.4L12 5.4l3.8 6.4 4.6-4.4v10.2Z'), fill(rect(3.6, 19, 16.8, 2.2)), fill(circ(12, 14.2, 1.1))],
  // ---- markets and shops ----
  marketscale: [line('M12 4.4v15.2M4.8 6.6h14.4', 1.7), fill(circ(12, 3.6, 1.5)), line('M4.8 6.6 2.4 13.2M4.8 6.6 7.2 13.2M19.2 6.6l-2.4 6.6M19.2 6.6l2.4 6.6', 1.1), fill('M1.6 13.2h6.4a3.2 3.2 0 0 1-6.4 0ZM16 13.2h6.4a3.2 3.2 0 0 1-6.4 0Z'), fill(rect(7.6, 19.6, 8.8, 2))],
  marketcrates: [fill('M8.6 2.6h6.8v2.2l-1 .7v1.7c3.3 1.3 5 3.8 5 6.9 0 3.3-2 5.500-3.9 6.600v1H8.500v-1c-1.900-1.100-3.900-3.300-3.900-6.600 0-3.100 1.700-5.600 5-6.900V5.500l-1-.7Z'), fill('M8.800 6.200C5.400 6 3.900 8.600 5 11.200l1.500-.7c-.6-1.600.1-2.800 1.900-2.700ZM15.200 6.200c3.400-.2 4.900 2.400 3.8 5l-1.500-.7c.6-1.600-.1-2.800-1.9-2.700Z')],
  marketpurse: [fill('M8.6 4.6c1.4.8 5.4.8 6.8 0l-1.2 3.2h-4.4Z'), fill('M9.8 8.6C4.6 11.2 3.8 20.8 12 20.8s7.4-9.6 2.2-12.2ZM12 12.4a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2Z'), fill(circ(12, 15, 1))],
  markettent: [fill('M1.6 10.6 12 3.6l10.4 7Z'), fill('M3.4 12h17.2v9H3.4ZM9.6 21v-5.2a2.4 2.4 0 0 1 4.8 0V21Z'), line('M12 3.6V1M12 1l3.2 1.1L12 3.2', 1.2)],
  marketcart: [fill('M3 8.6h14.4l-1.6 7.4H5Z'), fill('M9 16.4a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6ZM9 18.4a.9.9 0 1 1 0 1.8.9.9 0 0 1 0-1.8Z'), line('M17.4 9.2 21.8 5.6M15.6 16.4l1.8 5', 1.6)],
  marketbasket: [fill('M3.6 11.4h16.8l-2 9.4H5.6ZM7.4 13.6h.9v5.2h-.9ZM11.6 13.6h.9v5.2h-.9ZM15.8 13.6h.9v5.2h-.9Z'), line('M6.6 11.2a5.4 6.6 0 0 1 10.8 0', 1.8), fill(circ(12, 5.4, 1.4))],
  goodssack: [fill('M9.4 3.6h5.2l-.8 3.2c3.4 1.6 5 4.4 5 8 0 3.6-3 5.8-6.8 5.8s-6.8-2.2-6.8-5.8c0-3.6 1.6-6.4 5-8ZM9 7.4h6v.9H9Z')],
  goodsbarrel: [fill('M6.2 3.8c3.4-1 8.2-1 11.6 0L19.2 19c-4.4 1.6-9 1.6-14.4 0ZM5.9 8h12.2v1H5.9ZM5.6 14.4h12.8v1H5.6Z')],
  goodscrate: [fill('M3.6 4.6h16.8v16H3.6ZM5.8 6.8v11.6h12.4V6.8Z'), fill('M6.4 17.6V15L15.8 6.8h2.2v2.6L8.8 17.6Z')],
  goodspot: [fill(rect(3, 8, 18, 1.8)), fill('M4.4 10.4h15.2c.2 6.2-2 10.4-7.6 10.4s-7.8-4.2-7.6-10.4Z'), line('M7.2 20.6 6 22.6M16.8 20.6 18 22.6M9 5.8c-1-1.2 1-2 0-3.4M13.2 5.8c-1-1.2 1-2 0-3.4', 1.3)],
  // ---- inns and eating houses ----
  innbed: [fill(rect(2.4, 7.4, 2.6, 13.8)), fill(rect(19, 11.4, 2.6, 9.8)), fill(rect(2.4, 15.2, 19.2, 3.4)), fill('M5.8 11.8h5.4a1.6 1.6 0 0 1 1.6 1.6v1.2H5.8Z'), fill('M13.6 13.6h5v1H13.6Z')],
  innsign: [line('M4 21.8V2.8M4 4.4h15', 1.8), line('M9.6 4.6v2.2M17.4 4.6v2.2', 1.2), fill('M7.6 6.8h11.2v7.4H7.6ZM15.8 7.8a3.4 3.4 0 1 0 0 5.4 2.7 2.7 0 0 1 0-5.4Z')],
  innmoon: [fill('M3.2 21.5V12.6l6.6-5 6.6 5v8.9ZM7.8 21.5v-4.2a2 2 0 0 1 4 0v4.2Z'), fill('M21 2.4a5.2 5.2 0 1 0 0 8.6 4.2 4.2 0 0 1 0-8.6Z')],
  innkey: [fill('M7.4 3a4.6 4.6 0 1 0 0 9.2A4.6 4.6 0 0 0 7.4 3ZM7.4 5.4a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4Z'), line('M10.6 10.6 20.4 20.4M16.4 16.4l2.6-2.6M19 19l2.4-2.4', 2.2)],
  innlantern: [line('M12 1.6v3.4', 1.6), fill('M8.4 5h7.2l1.2 2.2H7.2Z'), fill('M7.6 8.2h8.8l-.8 10.4H8.4ZM12 11c1.6 1.6 2.2 2.8 2.2 3.8a2.2 2.2 0 0 1-4.4 0c0-1 .6-2.2 2.2-3.8Z'), fill(rect(7.6, 19.4, 8.8, 1.8))],
  foodbread: [fill('M3 13.4c0-4 4-6.8 9-6.8s9 2.8 9 6.8c0 2.4-1.4 4-3 4.6v2H6v-2c-1.6-.6-3-2.2-3-4.6ZM8.6 10.2l1.6 3.4-1 .5-1.6-3.4ZM12.6 9.6l1.6 3.6-1 .5-1.6-3.6ZM16.6 10.4l1.4 3-1 .5-1.4-3Z')],
  foodpot: [fill('M4 10h16v6c0 3-2.4 5-5.6 5H9.6C6.4 21 4 19 4 16Z'), line('M4 12.2H2M20 12.2h2', 1.6), line('M8.4 6.6c-1-1.2 1-2 0-3.4M12 6.6c-1-1.2 1-2 0-3.4M15.6 6.6c-1-1.2 1-2 0-3.4', 1.4)],
  foodham: [fill('M15.6 3.6c4 0 5.6 4.2 3 7.4-2.2 2.6-5.6 2.8-7.4.8l-3.8 4 1 1c.8.8-.2 2.2-1.4 1.6l-2.4-1.2-1.2-2.4c-.6-1.2.8-2.2 1.6-1.4l1 1 4-3.8c-1.8-2.2-1-5.6 1.8-7.4a5 5 0 0 1 3.8-1.6Z')],
  foodfish: [fill('M2.2 12c3-4.8 8.4-6 12.8-3.4L21.8 5.6v12.8L15 15.6C10.6 18.2 5.2 16.8 2.2 12ZM6.6 10.4a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2Z')],
  // ---- taverns ----
  tavernkeg: [fill('M4.6 6.6h14.8c1.6 0 2.2 1.8 2.2 5.4s-.6 5.4-2.2 5.4H4.6c-1.6 0-2.2-1.8-2.2-5.4s.6-5.4 2.2-5.4ZM7.6 7.4h.9v9.2h-.9ZM15.5 7.4h.9v9.2h-.9Z'), fill(rect(10.4, 17.4, 3.2, 2)), fill(rect(5, 19.4, 14, 1.8))],
  tavernhorn: [fill('M3 3.4h2.6c6.6 0 12.2 5.2 16 16l-2.4 1.2C14.8 12.8 10.6 10.2 3 10.2Z'), fill(rect(1.8, 2.6, 1.8, 8.4))],
  tavernwine: [fill('M6.6 3.4h10.8c.4 5.6-1.6 8.6-5.4 8.8C8.2 12 6.2 9 6.6 3.4Z'), fill(rect(11.2, 12, 1.6, 6.4)), fill('M7.6 21.4c0-1.8 2-2.8 4.4-2.8s4.4 1 4.4 2.8Z')],
  // ---- mages, scholars, curios ----
  magestaff: [line('M6 22 16.4 8.2', 2.2), fill('M18.4 1.4l2.6 3.8-2.6 3.8-2.6-3.8Z'), line('M14.6 8.6c.8-1.8 2.4-3 4-3.2M15.6 9.2c2-.4 3.6.4 4.6 1.8', 1.3)],
  mageorb: [fill('M12 3.6a6.6 6.6 0 1 0 0 13.2 6.6 6.6 0 0 0 0-13.2ZM8.8 8.6a4 4 0 0 1 3-2.6 5.2 5.2 0 0 0-3.6 3.6Z'), fill('M6.4 21.6h11.2l-1.8-4.4c-2.4 1-5.2 1-7.6 0Z')],
  magebook: [fill('M2.4 5.6c3.6-1 7.2-.6 9.6 1.4 2.4-2 6-2.4 9.6-1.4v13c-3.6-1-7.2-.6-9.6 1.4-2.4-2-6-2.4-9.6-1.4ZM11.6 7.6v11.8h.8V7.6ZM4.6 8.8h5.2v.9H4.6ZM4.6 11.4h5.2v.9H4.6ZM4.6 14h3.8v.9H4.6ZM14.2 8.8h5.2v.9h-5.2ZM14.2 11.4h5.2v.9h-5.2ZM14.2 14h3.8v.9h-3.8Z')],
  magehourglass: [fill('M6.4 2.4h11.2v2H6.4ZM6.4 19.6h11.2v2H6.4Z'), line('M7.6 4.6c0 5 3.6 5 4.4 7.4-.8 2.4-4.4 2.4-4.4 7.4M16.4 4.6c0 5-3.6 5-4.4 7.4.8 2.4 4.4 2.4 4.4 7.4', 1.6), fill('M9.4 17.8h5.2L12 14.8Z')],
  magecap: [fill('M12 4.2 22 9l-10 4.8L2 9Z'), fill('M6 12.4v4.4c1.6 1.6 3.6 2.4 6 2.4s4.4-.8 6-2.4v-4.4L12 15.2Z'), line('M20.6 9.6v6.4', 1.5)],
  mageeye: [fill('M1.8 12c2.6-4.6 6-7 10.2-7s7.6 2.4 10.2 7c-2.6 4.6-6 7-10.2 7s-7.6-2.4-10.2-7ZM12 7.6a4.4 4.4 0 1 0 0 8.8 4.4 4.4 0 0 0 0-8.8Z'), fill(circ(12, 12, 2.2))],
  flask: [fill('M9.6 2.6h4.8v1.8h-.8V9l4.6 8.2c.8 1.6-.2 3.6-2 3.6H7.8c-1.8 0-2.8-2-2-3.6L10.4 9V4.4h-.8ZM10.6 15a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6ZM14 13a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8Z')],
  skull: [fill('M12 2.8c4.6 0 7.4 3 7.4 7 0 2.4-1 4.2-2.6 5.2V19H7.2v-4C5.6 14 4.6 12.2 4.6 9.8c0-4 2.8-7 7.4-7ZM9 8.6a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8ZM15 8.6a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8ZM12 12.6l1 2h-2ZM9.4 16.2h.8v2.8h-.8ZM11.6 16.2h.8v2.8h-.8ZM13.8 16.2h.8v2.8h-.8Z')],
  // ---- healers and herbalists ----
  herbleaf: [line('M12 21.6V3.2', 1.6), fill('M12 8.6c-4 0-6.4-2-6.4-5.4 4 0 6.4 2 6.4 5.4ZM12 8.6c4 0 6.4-2 6.4-5.4-4 0-6.4 2-6.4 5.4ZM12 14.6c-4.4 0-7-2.2-7-5.8 4.4 0 7 2.2 7 5.8ZM12 14.6c4.4 0 7-2.2 7-5.8-4.4 0-7 2.2-7 5.8ZM12 20.4c-3.6 0-5.6-1.8-5.6-4.6 3.6 0 5.6 1.8 5.6 4.6ZM12 20.4c3.6 0 5.6-1.8 5.6-4.6-3.6 0-5.6 1.8-5.6 4.6Z')],
  herbmortar: [fill('M3.4 11h17.2c0 5.4-3 9.4-8.6 9.4S3.4 16.4 3.4 11Z'), fill(rect(8, 20.6, 8, 1.6)), line('M14.6 9.4 19.8 2.4', 2.6)],
  herbbundle: [line('M12 1.8v4.6', 1.5), fill('M12 6.4c3 0 4.6 2 5 4.6l1.6 9.6H5.4L7 11c.4-2.6 2-4.6 5-4.6ZM9.2 9.6h5.6v1H9.2ZM10.4 12.4h.9v6.4h-.9ZM12.8 12.4h.9v6.4h-.9Z')],
  herbcross: [fill('M12 2.8a9.2 9.2 0 1 0 0 18.4 9.2 9.2 0 0 0 0-18.4ZM10.8 7.4h2.4v3.4h3.4v2.4h-3.4v3.4h-2.4v-3.4H7.4v-2.4h3.4Z')],
  // ---- halls, barracks, smiths, banks, couriers ----
  hallbanner: [fill('M3 21.5v-9.9l9-5.2 9 5.2v9.9ZM9.6 21.5h4.8v-4.6a2.4 2.4 0 0 0-4.8 0Z'), line('M12 6.4V1.6', 1.4), fill('M12 1.6h5.4l-1.6 1.8 1.6 1.8H12Z')],
  hallbell: [fill('M7.2 9 12 2.4 16.8 9Z'), fill('M8.4 9.6h7.2v11.9H8.4ZM12 11.8c-1.8 0-2.8 1.4-2.8 3v1.2h5.6v-1.2c0-1.6-1-3-2.8-3Z'), fill(rect(6.4, 21, 11.2, 1.2))],
  hallkeep: [fill('M3.4 21.5V7h3.2v2h2V7h2v2h2.8V7h2v2h2V7h3.2v14.5ZM9 21.5h6v-5.6a3 3 0 0 0-6 0Z')],
  barrackshelm: [fill('M12 3.2c4.6 0 7.6 3.6 7.6 8.2v8.4H15v-5.2H9v5.2H4.4v-8.4c0-4.6 3-8.2 7.6-8.2ZM8 10.6v1.8h8v-1.8Z'), fill(rect(11, 1.2, 2, 3))],
  barracksflag: [line('M7 22.4V1.6', 1.7), fill('M7 2.6h12.4L16.4 6.4l3 3.8H7Z')],
  barracksaxes: [line('M5 20.6 17.6 6.4M19 20.6 6.4 6.4', 1.8), fill('M13.8 4.2c2.8-1.4 5.6-.2 6.4 2.4-2.8.8-4.8 0-6.4-2.4ZM10.2 4.2C7.4 2.8 4.6 4 3.8 6.6c2.8.8 4.8 0 6.4-2.4Z')],
  smithanvil: [fill('M4 7.6h16l-2.4 4.6h-3.6v2.6h2.8v3.4H7.2v-3.4H10v-2.6H7.6C6 12.2 4.6 10.6 4 7.6Z'), fill(rect(6, 19, 12, 2))],
  smithhammer: [line('M6.4 21.6 15.8 10', 2.4), fill('M11.4 2.6 19.6 6.4 17.4 11 9.2 7.2Z')],
  smithaxe: [line('M7 21.6 15.4 6', 2.2), fill('M12.6 5.4 15.2 2.6c3.4.2 6.4 2.6 7 6.6l-2.8 1.4c-1-2.4-2.6-3.6-4.6-3.6Z')],
  smithbow: [line('M5.6 3c10 3.2 10 14.8 0 18', 1.8), line('M5.6 3v18', 0.9), line('M2.4 12H20M17.4 9.6 20.4 12l-3 2.4', 1.5)],
  smithshield: [fill('M12 2.8a9.2 9.2 0 1 0 0 18.4 9.2 9.2 0 0 0 0-18.4ZM12 5.4a6.6 6.6 0 1 1 0 13.2 6.6 6.6 0 0 1 0-13.2Z'), fill(circ(12, 12, 2.6))],
  bankcoins: [fill('M5 17.4c0-1.1 3.1-2 7-2s7 .9 7 2v2c0 1.1-3.1 2-7 2s-7-.9-7-2ZM5 11.4c0-1.1 3.1-2 7-2s7 .9 7 2v2c0 1.1-3.1 2-7 2s-7-.9-7-2ZM5 5.4c0-1.1 3.1-2 7-2s7 .9 7 2v2c0 1.1-3.1 2-7 2s-7-.9-7-2Z')],
  bankchest: [fill('M3 9.4a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5v1.8H3ZM3 12.4h18v8H3Z'), fill(rect(10.4, 10, 3.2, 4.4))],
  courierletter: [line('M3 6h18v12H3ZM3 6l9 7 9-7', 1.6), fill(circ(12, 14.6, 1.6))],
  courierhorn: [fill('M3.4 14.4 17.6 6.4v12.8Z'), fill('M17.6 4.8a1.8 1.8 0 0 1 3.6 0v16a1.8 1.8 0 0 1-3.6 0Z')],
};

/** The marks a kind of city place may wear (the first is the plain one it has always had). */
export const CAT_VARIANTS: Record<string, string[]> = {
  guild: ['guild', 'guildhands', 'guildswordshield', 'guildbanner', 'guildgauntlet', 'guildlaurel', 'guildscroll', 'guildcrown'],
  market: ['market', 'marketscale', 'marketcrates', 'marketpurse', 'markettent', 'marketcart', 'marketbasket'],
  goods: ['goods', 'goodssack', 'goodsbarrel', 'goodscrate', 'goodspot'],
  courier: ['goods', 'courierletter', 'courierhorn', 'goodssack', 'marketcart'],
  pawn: ['goods', 'marketpurse', 'bankchest', 'goodscrate', 'marketscale'],
  inn: ['inn', 'innbed', 'innsign', 'innmoon', 'innkey', 'innlantern'],
  food: ['inn', 'foodbread', 'foodpot', 'foodham', 'foodfish', 'tavernkeg'],
  tavern: ['tavern', 'tavernkeg', 'tavernhorn', 'tavernwine'],
  meadery: ['tavernhorn', 'tavernkeg', 'tavern'],
  curios: ['mage', 'magestaff', 'mageorb', 'flask', 'skull', 'mageeye'],
  academy: ['mage', 'magebook', 'magecap', 'magehourglass', 'magestaff'],
  books: ['mage', 'magebook', 'guildscroll', 'magehourglass', 'magecap'],
  healing: ['herbs', 'herbleaf', 'herbmortar', 'herbbundle', 'herbcross', 'flask'],
  herbs: ['herbs', 'herbleaf', 'herbmortar', 'herbbundle', 'flask'],
  keep: ['townhall', 'hallbanner', 'hallbell', 'hallkeep'],
  barracks: ['weapons', 'barrackshelm', 'barracksflag', 'barracksaxes', 'hallkeep'],
  smith: ['smithanvil', 'smithhammer', 'smithaxe', 'smithbow', 'smithshield', 'weapons'],
  bank: ['bank', 'bankcoins', 'bankchest'],
};

const hashOf = (text: string): number => { let h = 2166136261; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

/** The mark a plotted shop, tavern, guildhall ... wears: one of the marks of its kind, always the same for the same place. */
export function variantPic(cat: string | undefined, pic: string | undefined, id: string): string | undefined {
  const list = cat ? CAT_VARIANTS[cat] : undefined;
  return list ? list[hashOf(id) % list.length] : pic;
}
