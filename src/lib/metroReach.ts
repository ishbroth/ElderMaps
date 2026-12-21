// Where a big city counts as reached on foot. A metro is a generous disc (its suburbs included), but where two metros meet (San Diego and Tijuana, Los Angeles and Anaheim)
// each keeps only its own side: a point nearer another metro's centre, and inside that metro's disc, does not reach this one. The traveller has to cross over to the other
// side to reach the neighbour, and from the neighbour's far side the larger distance is still allowed. (The server applies the same rule: supabase/functions/_shared/metroReach.ts.)

export interface MetroPt { id: string; lat: number; lng: number; radiusKm: number }

const km = (aLat: number, aLng: number, bLat: number, bLng: number): number => {
  const r = Math.PI / 180, dLat = (bLat - aLat) * r, dLng = (bLng - aLng) * r;
  return 12742 * Math.asin(Math.sqrt(Math.sin(dLat / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(dLng / 2) ** 2));
};

/** Is this point within reach of the metro: at least half a mile (0.8 km) inside its disc, and not on the side of a neighbouring metro that is nearer to it. */
export function inMetroReach(lat: number, lng: number, m: MetroPt, all: readonly MetroPt[]): boolean {
  const dm = km(lat, lng, m.lat, m.lng);
  if (dm > m.radiusKm - 0.8) return false;
  for (const n of all) {
    if (n.id === m.id || Math.abs(n.lat - lat) > 1.2 || Math.abs(n.lng - lng) > 2) continue;
    const dn = km(lat, lng, n.lat, n.lng);
    if (dn < dm && dn <= n.radiusKm - 0.8) return false;
  }
  return true;
}
