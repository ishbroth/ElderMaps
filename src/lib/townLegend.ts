// The Town Atlas: asking the server whether this person has bought a city's map, buying it, and the places glimpsed in that city.

import { db } from './account';
import type { Metro, World } from './world';

export interface LegendStatus { unlocked: boolean; count: number; cost: number; /** Closed to buyers: its picture failed and is waiting to be decided on. */ paused?: boolean }
export interface LegendPlace { id: string; name: string; kind: string; lat: number; lng: number }

const call = async <T,>(action: string, metroId: string): Promise<{ ok: true; data: T } | { ok: false; reason: string; cost?: number }> => {
  const { data, error } = await db().functions.invoke('town-legend', { body: { action, metroId } });
  if (error) {
    let reason = 'failed'; let cost: number | undefined;
    const response = (error as { context?: Response }).context;
    if (response) { try { const b = (await response.json()) as { error?: string; cost?: number }; reason = b.error ?? 'failed'; cost = b.cost; } catch { /* no body */ } }
    return { ok: false, reason, cost };
  }
  return { ok: true, data: data as T };
};

export const legendStatus = (metroId: string) => call<LegendStatus>('status', metroId);
const borders = new Map<string, string | null>();
/** The defined border of a neighbourhood in words ('From 4th St. to the river, Broad St. to Maple Ave.'), or null when it cannot be told. */
export async function legendBorder(key: string): Promise<string | null> {
  if (borders.has(key)) return borders.get(key) ?? null;
  // the border is kept in the public bucket once it has been made (borders/<city>/<neighbourhood>.json): read it from there, straight and fast; the server is asked only when it has not been made yet
  { const i = key.indexOf(':'), base = import.meta.env.VITE_SUPABASE_URL as string | undefined;
    if (i > 0 && base) { try { const r = await fetch(`${base}/storage/v1/object/public/gazetteer/borders/${key.slice(0, i)}/${key.slice(i + 1)}.json`); if (r.ok) { const j = (await r.json()) as { text?: string | null }; if (j.text !== undefined) { borders.set(key, j.text ?? null); return j.text ?? null; } } } catch { /* the server will tell it */ } } }
  const r = await call<{ text: string | null }>('border', key);
  const text = r.ok ? r.data.text ?? null : null;
  if (r.ok) borders.set(key, text);
  return text;
}
export const legendUnlock = (metroId: string) => call<{ ok: boolean; charged: boolean }>('unlock', metroId);
export const legendPlaces = (metroId: string) => call<{ places: LegendPlace[] }>('places', metroId);

/** The metro a place belongs to: the one whose area it lies in (nearest first), else the nearest by name within reach. */
export function metroForSpot(world: World, spot: { real: string; lat: number; lng: number }): Metro | null {
  const km = (m: Metro) => Math.hypot((m.lat - spot.lat) * 111.32, (m.lng - spot.lng) * 111.32 * Math.cos((spot.lat * Math.PI) / 180));
  let best: Metro | null = null; let bestGap = Infinity;
  for (const m of world.metros) {
    const gap = km(m) - m.radiusKm;
    if (gap <= 8 && gap < bestGap) { best = m; bestGap = gap; }
  }
  return best;
}
