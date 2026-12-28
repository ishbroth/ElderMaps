// The small marks for places other travellers have pictured by their address (the ones a Viviograph shows inside its neighbourhood): smaller than the pre-plotted marks, and a mark of the kind of building it is,
// found from the words of the address or name (a house when nothing says otherwise). Flat, single-colour, on the 24-point grid. All original drawings.

import { fill, line, circ, rect, type Part } from './glyphsVariety';

export const ADDRESS_GLYPHS: Record<string, Part[]> = {
  addrhouse: [fill('M3.6 21V11.4L12 4.4l8.4 7V21ZM10 21v-5.2h4V21Z'), fill('M16.4 5.6h2.4v4l-2.4-2Z')],
  addrcottage: [fill('M5 21v-8L12 6l7 7v8ZM10.4 21v-4.2h3.2V21Z'), line('M3.4 13.4 12 5.4l8.6 8', 1.4)],
  addrflats: [fill('M4.6 21V6.4h8.6V21ZM15 21v-9h4.4v9Z'), fill('M6.4 8.6h1.6v1.6H6.4ZM9.8 8.6h1.6v1.6H9.8ZM6.4 12h1.6v1.6H6.4ZM9.8 12h1.6v1.6H9.8ZM6.4 15.4h1.6V17H6.4Z')],
  addrtower: [fill('M7.6 21V9.4L12 3l4.4 6.4V21ZM10.8 10h2.4v2.2h-2.4ZM10.8 14h2.4v2.2h-2.4Z')],
  addrshop: [fill('M3 9.6 4.6 4.6h14.8L21 9.6c0 1.4-1.1 2.4-2.4 2.4-1.2 0-2.2-.8-2.4-1.9-.2 1.1-1.2 1.9-2.4 1.9S11.6 11.1 11.4 10c-.2 1.100-1.2 2-2.4 2S6.800 11.100 6.600 10c-.2 1.100-1.200 2-2.400 2C3.100 12 3 11 3 9.600ZM4.800 13.600h14.400V21H4.800ZM10 21v-4h4v4Z')],
  addrfood: [line('M8 3.6v7.2M5.4 3.6v4.4a2.6 2.6 0 0 0 5.200 0V3.6M8 10.800V21', 1.6), line('M16.400 21V3.600c-2.400 1.200-3.400 4-3.400 7h3.400', 1.600)],
  addrinn: [fill(rect(3, 12, 18, 3.4)), fill(rect(3, 7, 2.6, 14)), fill(rect(18.4, 10, 2.6, 11)), fill('M6.600 9.600h5.600a1.400 1.400 0 0 1 1.400 1.400V12H6.600Z')],
  addrchurch: [fill('M5.400 21V12L12 7.400 18.600 12v9ZM10.600 21v-3.600a1.400 1.400 0 0 1 2.800 0V21Z'), line('M12 7.400V1.800M9.800 3.800h4.400', 1.600)],
  addrschool: [fill('M3.400 21V11l8.600-6 8.600 6v10ZM9.800 21v-4.400a2.200 2.200 0 0 1 4.400 0V21Z'), fill('M11.200 2.200h1.600v3H11.200Z')],
  addrhospital: [fill('M4.400 21V6.600h15.200V21ZM10.800 8.800v2.600H8.200v2h2.600V16h2.400v-2.600h2.600v-2h-2.600V8.800Z')],
  addroffice: [fill('M5.400 21V4.400h13.200V21ZM8 7h2v2H8ZM11 7h2v2h-2ZM14 7h2v2h-2ZM8 11h2v2H8ZM11 11h2v2h-2ZM14 11h2v2h-2ZM10.400 21v-4h3.200v4Z')],
  addrwarehouse: [fill('M2.400 21V9.600L12 5l9.600 4.600V21ZM6 12.400V21h12v-8.600Z')],
  addrbarn: [fill('M3.400 21V10.400L8 5.400h8l4.600 5V21ZM9 21v-6.400h6V21Z')],
  addrbank: [fill('M3 9.200 12 3.600l9 5.600v1.600H3ZM4.600 12h2.600v7H4.600ZM8.800 12h2.600v7H8.800ZM12.600 12h2.600v7h-2.600ZM16.800 12h2.600v7h-2.600ZM3 19.800h18V22H3Z')],
  addrfuel: [fill('M5.400 21V5.400h8V21ZM7.200 7.200h4.400v3.400H7.200Z'), line('M13.400 9.400h2.200a1.600 1.600 0 0 1 1.600 1.600v6a1.200 1.200 0 0 0 2.400 0V9L17.600 6.600', 1.500)],
  addrpark: [fill('M12 3c3.200 0 5.200 2.400 4.600 5.200 2 .8 2.400 3.200.8 4.600-1 .8-2.200 1-3.200.6l-.6 4.600H10.400L9.800 13.400c-1 .4-2.200.2-3.200-.6-1.600-1.400-1.200-3.800.8-4.600C6.800 5.400 8.800 3 12 3ZM10.800 18h2.400l.4 3H10.400Z')],
  addrstation: [fill('M5 5.400h14a1.400 1.400 0 0 1 1.400 1.400V15a3 3 0 0 1-3 3h-10.800a3 3 0 0 1-3-3V6.800A1.400 1.400 0 0 1 5 5.400ZM6.600 7.800v4.200h10.800V7.800ZM8 14.200a1 1 0 1 0 0 2 1 1 0 0 0 0-2ZM16 14.200a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z'), fill('M7 18.400 5.600 21M17 18.400l1.400 2.600M8 3.200h8v1.200H8Z')],
};

/** The words that say what a building is (checked in this order); an address with none of them is a house (or a cottage, or a block of flats by its number: 'Apt', 'Unit', '#'). */
const RULES: [RegExp, string][] = [
  [/\b(church|cathedral|chapel|basilica|abbey|temple|mosque|synagogue|shrine|parish|kirk)\b/i, 'addrchurch'],
  [/\b(school|college|university|academy|institute|kindergarten|library)\b/i, 'addrschool'],
  [/\b(hospital|clinic|medical|dental|pharmacy|health|surgery)\b/i, 'addrhospital'],
  [/\b(bank|credit union|treasury)\b/i, 'addrbank'],
  [/\b(hotel|motel|inn|lodge|hostel|resort|b&b)\b/i, 'addrinn'],
  [/\b(restaurant|cafe|café|coffee|bar|pub|grill|diner|pizza|bakery|bistro|kitchen|tavern|brewery|taqueria|sushi)\b/i, 'addrfood'],
  [/\b(gas|petrol|fuel|shell|chevron|exxon|bp|7-eleven|garage|auto|tire|car wash)\b/i, 'addrfuel'],
  [/\b(station|terminal|airport|depot)\b/i, 'addrstation'],
  [/\b(park|garden|gardens|playground|trail|golf|cemetery)\b/i, 'addrpark'],
  [/\b(farm|barn|ranch|stable|orchard)\b/i, 'addrbarn'],
  [/\b(warehouse|factory|plant|storage|industrial|works|mill|yard)\b/i, 'addrwarehouse'],
  [/\b(tower|plaza|center|centre|building|office|suite|ste|floor|corporate|headquarters|hq)\b/i, 'addroffice'],
  [/\b(store|shop|market|mart|mall|boutique|salon|supermarket|grocery|deli|outlet|pharmacy|cvs|walgreens|walmart|target)\b/i, 'addrshop'],
  [/\b(apt|apartment|unit|flat|flats|condo|residence|residences|lofts?|towers?)\b|#\s*\d/i, 'addrflats'],
];
const hashOf = (t: string): number => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

/** The small mark of an address someone has pictured: from what the name says; a plain street address is a house or a cottage. */
export function addressPic(name: string, id = ''): string {
  for (const [re, pic] of RULES) if (re.test(name)) return pic;
  return hashOf(id || name) % 4 === 0 ? 'addrcottage' : 'addrhouse';
}
export const isAddressPic = (pic?: string): boolean => !!pic && pic.startsWith('addr');
void circ;
