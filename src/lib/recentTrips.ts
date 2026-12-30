// The places a person has actually travelled to (arrived at), newest first, kept on this device: offered under the search field after the hearthstile and the vacation hearths.
const KEY = (userId: string): string => `eldermaps:recent-trips:${userId}`;
const MAX = 5;

export function loadRecentTrips(userId: string): string[] {
  try { const list = JSON.parse(localStorage.getItem(KEY(userId)) ?? '[]') as unknown; return Array.isArray(list) ? list.filter((t): t is string => typeof t === 'string' && t.length > 0).slice(0, MAX) : []; } catch { return []; }
}

/** Puts a place at the front (once: arriving again moves it up), and returns the list. */
export function pushRecentTrip(userId: string, text: string): string[] {
  const list = [text, ...loadRecentTrips(userId).filter((t) => t !== text)].slice(0, MAX);
  try { localStorage.setItem(KEY(userId), JSON.stringify(list)); } catch { /* storage unavailable */ }
  return list;
}

// Where each saved name is, so that choosing it again goes to that very place (a name with a street and no number could be taken for any shop along it).
const SPOTS = 'eldermaps:recent-spots';
type At = { lat: number; lng: number };
const spots = (): Record<string, At> => { try { return (JSON.parse(localStorage.getItem(SPOTS) ?? '{}') ?? {}) as Record<string, At>; } catch { return {}; } };
export const placeOfTrip = (text: string): At | null => spots()[text] ?? null;
export function rememberSpot(text: string, at: At): void {
  const kept = Object.entries(spots()).filter(([t]) => t !== text).slice(-19);
  try { localStorage.setItem(SPOTS, JSON.stringify(Object.fromEntries([...kept, [text, { lat: at.lat, lng: at.lng }]]))); } catch { /* storage unavailable */ }
}

/** A business's name the way the search offers it: "Home Depot, Broadway, Lemon Grove, CA, USA" (its name, its street without the number, city, state, country). */
export async function businessLabel(name: string, at: At): Promise<string> {
  try {
    const { results } = await new google.maps.Geocoder().geocode({ location: { lat: at.lat, lng: at.lng } });
    const parts = results.find((r) => r.address_components.some((c) => c.types.includes('route')))?.address_components;
    if (!parts) return name;
    const part = (type: string, short = false) => { const c = parts.find((x) => x.types.includes(type)); return c ? (short ? c.short_name : c.long_name) : ''; };
    const country = part('country', true);
    return [name, part('route', true), part('locality') || part('sublocality') || part('administrative_area_level_2'), part('administrative_area_level_1', true), country === 'US' ? 'USA' : part('country')].filter(Boolean).join(', ');
  } catch { return name; }
}
