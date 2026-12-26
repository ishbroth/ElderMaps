// Where a big city counts as reached on foot. A metro is a generous disc (its suburbs included). Where two metros meet (San Diego and Tijuana, Dallas and Fort Worth, El Paso and Juarez,
// Kinshasa and Brazzaville), each one's reach toward the other is trimmed to the line where they meet plus a short shoulder (2 miles, 3.2 km): near the line either can be seen from the other
// side (from a hill, in olden times), but from deep inside one the other is not reached. From the neighbour's far side the full distance still applies. The line is where the two discs
// share the way between their centres in proportion to their radii, unless a pair is listed below (a real border sits nearer one centre than the other).
// (The server applies the same rule: supabase/functions/_shared/metroReach.ts.)

export interface MetroPt { id: string; lat: number; lng: number; radiusKm: number }

/** Where the line between a listed pair lies, as the share of the way from the first-named metro's centre to the second's. */
const LINE: Record<string, number> = {
  'mx-02-tijuana|us-ca-san-diego': 0.17,
};
const SHOULDER_KM = 3.2;

/** The lines that trim a metro toward its neighbours: no further than `max` km along the direction (ux east, uy north) from its centre. */
export function metroCuts(m: MetroPt, all: readonly MetroPt[]): { ux: number; uy: number; max: number; nx: number; ny: number; r: number }[] {
  const kx = 111.32 * Math.cos((m.lat * Math.PI) / 180), ky = 111.32;
  const cuts: { ux: number; uy: number; max: number; nx: number; ny: number; r: number }[] = [];
  for (const n of all) {
    if (n.id === m.id || Math.abs(n.lat - m.lat) > 1.6 || Math.abs(n.lng - m.lng) > 2.6) continue;
    const nx = (n.lng - m.lng) * kx, ny = (n.lat - m.lat) * ky, d = Math.hypot(nx, ny);
    if (d === 0 || d >= m.radiusKm + n.radiusKm) continue;
    const fromFirst = LINE[m.id < n.id ? `${m.id}|${n.id}` : `${n.id}|${m.id}`];
    const share = fromFirst !== undefined ? (m.id < n.id ? fromFirst : 1 - fromFirst) : m.radiusKm / (m.radiusKm + n.radiusKm);
    cuts.push({ ux: nx / d, uy: ny / d, max: share * d + SHOULDER_KM, nx, ny, r: n.radiusKm });
  }
  return cuts;
}

/** Is this point within reach of the metro: at least half a mile (0.8 km) inside its disc, and (toward each overlapping neighbour) no further than the meeting line and its shoulder. */
export function inMetroReach(lat: number, lng: number, m: MetroPt, all: readonly MetroPt[]): boolean {
  const kx = 111.32 * Math.cos((m.lat * Math.PI) / 180), ky = 111.32;
  const px = (lng - m.lng) * kx, py = (lat - m.lat) * ky;
  if (Math.hypot(px, py) > m.radiusKm - 0.8) return false;
  return metroCuts(m, all).every((c) => px * c.ux + py * c.uy <= c.max);
}
