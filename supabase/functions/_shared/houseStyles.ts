// The styles a house may be built in. The entryway is built in the style of the district the hearth stands in, and the imperial style is always available. If the hearth is in imperial country the
// second style that is free is the one of the traveller's own shield (their sigil's city); if that is imperial too, the traveller chooses one style free. Every other style is bought, once, for 400 septims.

export const STYLE_ORDER = ['nordic', 'breton', 'imperial', 'argonian', 'redguard', 'khajiit', 'hlaalu', 'telvanni', 'redoran', 'velothi', 'bosmer', 'altmer', 'oblivion', 'orcish'];
export const HOUSE_STYLES = [...STYLE_ORDER, 'dwarven'];
export const STYLE_COST = 4; // credits: 400 septims

const SITE = 'https://eldermaps.com';
type City = [string, number, number, number, string, string];
let cities: City[] | null = null;
let cityStyles: Record<string, number> | null = null;
let metros: { id: string; lat: number; lng: number; radiusKm: number }[] | null = null;
async function data() {
  if (!cities) { try { cities = (await (await fetch(`${SITE}/data/cities.json`)).json()) as City[]; } catch { cities = []; } }
  if (!cityStyles) { try { cityStyles = (await (await fetch(`${SITE}/data/city-styles.json`)).json()) as Record<string, number>; } catch { cityStyles = {}; } }
  if (!metros) { try { metros = (await (await fetch(`${SITE}/data/metros-index.json`)).json()) as typeof metros; } catch { metros = []; } }
  return { cities: cities as City[], cityStyles: cityStyles as Record<string, number>, metros: metros as NonNullable<typeof metros> };
}
const km = (aLat: number, aLng: number, bLat: number, bLng: number): number => Math.hypot((aLat - bLat) * 111.32, (aLng - bLng) * 111.32 * Math.cos((aLat * Math.PI) / 180));

/** The style of the city nearest to a point (within reach), or imperial in the open country. */
export async function styleNear(lat: number, lng: number, within: number): Promise<string> {
  const d = await data();
  let best: { c: City; gap: number } | null = null;
  for (const c of d.cities) {
    const gap = km(lat, lng, c[1], c[2]) - (c[4] === 'crest' ? 8 : c[4] === 'town' ? 4 : 0); // (a bigger city reaches a little farther)
    if (gap <= within && (!best || gap < best.gap)) best = { c, gap };
  }
  const idx = best ? d.cityStyles[`c:${best.c[0]}:${best.c[1]}`] : undefined;
  return idx !== undefined ? STYLE_ORDER[idx] ?? 'imperial' : 'imperial';
}

// deno-lint-ignore no-explicit-any
export async function styleStatus(db: any, user: string): Promise<{ home: string; sigil: string; free: string[]; owned: string[]; needsChoice: boolean; cost: number }> {
  const d = await data();
  const { data: home } = await db.from('user_home').select('lat,lng,home_metro').eq('user_id', user).maybeSingle();
  const { data: prof } = await db.from('profiles').select('sigil_city,sigil_iso').eq('user_id', user).maybeSingle();
  let homeStyle = 'imperial';
  if (home?.lat != null && home?.lng != null) {
    const m = home.home_metro ? d.metros.find((x) => x.id === home.home_metro) : undefined;
    homeStyle = await styleNear(m?.lat ?? Number(home.lat), m?.lng ?? Number(home.lng), m ? Math.max(25, m.radiusKm) : 60);
  }
  let sigilStyle = 'imperial';
  if (prof?.sigil_city) {
    const c = d.cities.find((x) => x[0] === prof.sigil_city && (!prof.sigil_iso || x[5] === prof.sigil_iso));
    const idx = c ? d.cityStyles[`c:${c[0]}:${c[1]}`] : undefined;
    if (idx !== undefined) sigilStyle = STYLE_ORDER[idx] ?? 'imperial';
  }
  const free = ['imperial'];
  if (homeStyle !== 'imperial') free.push(homeStyle);
  else if (sigilStyle !== 'imperial') free.push(sigilStyle);
  const { data: rows } = await db.from('house_styles').select('style_id,cost').eq('user_id', user);
  const have = ((rows ?? []) as { style_id: string; cost: number }[]).map((r) => r.style_id);
  const chose = ((rows ?? []) as { style_id: string; cost: number }[]).some((r) => r.cost === 0);
  const needsChoice = homeStyle === 'imperial' && sigilStyle === 'imperial' && !chose;
  return { home: homeStyle, sigil: sigilStyle, free, owned: [...new Set([...free, ...have])], needsChoice, cost: STYLE_COST };
}
