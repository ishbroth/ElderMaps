// Which lands lie open to a traveller, and where the haze of war stands. A metro with a city or town of its own at its middle has its own gates: only clearing THAT city opens it, and until then
// the neighbouring open metros stop at the meeting line and its 2-mile shoulder (metroReach). A metro with no city of its own (a suburb) has no gates and opens with the city it lies beside.
import { inMetroReach, metroCuts, type MetroPt } from './metroReach';

/** [name, lat, lng, ...] as in the world's city lists. */
type City = readonly [string, number, number, ...unknown[]];
const OWN_KM = 10;
const km = (a: number, b: number, c: number, d: number) => Math.hypot((a - c) * 111.32, (b - d) * 111.32 * Math.cos((a * Math.PI) / 180));
const idOf = (c: City) => `c:${c[0]}:${c[1]}`;

export interface ClearDisc { lat: number; lng: number; r: number; cuts: ReturnType<typeof metroCuts> }

export function openLands<M extends MetroPt>(metros: readonly M[], cities: readonly City[], cleared: ReadonlySet<string>) {
  const near = (m: MetroPt, deg = 1.6) => metros.filter((n) => Math.abs(n.lat - m.lat) <= deg && Math.abs(n.lng - m.lng) <= deg * 1.7);
  const ownMemo = new Map<string, City[]>();
  const own = (m: MetroPt) => { let v = ownMemo.get(m.id); if (!v) { v = cities.filter((c) => Math.abs(c[1] - m.lat) < 0.2 && km(c[1], c[2], m.lat, m.lng) <= OWN_KM); ownMemo.set(m.id, v); } return v; };
  const openMemo = new Map<string, boolean>();
  const isOpen = (m: M): boolean => {
    const known = openMemo.get(m.id); if (known !== undefined) return known;
    let v: boolean;
    if (own(m).length) v = own(m).some((c) => cleared.has(idOf(c)));
    else {
      v = cities.some((c) => cleared.has(idOf(c)) && km(c[1], c[2], m.lat, m.lng) <= m.radiusKm);
      if (!v) { const around = near(m); const gated = around.filter((n) => own(n).length); v = gated.some((g) => own(g).some((c) => cleared.has(idOf(c))) && inMetroReach(m.lat, m.lng, g, gated.filter((n) => n === g || !own(n).some((c) => cleared.has(idOf(c)))))); }
    }
    openMemo.set(m.id, v);
    return v;
  };
  /** The neighbours whose own gates still stand. */
  const shutNear = (m: M) => near(m).filter((n) => n.id !== m.id && own(n).length > 0 && !isOpen(n));
  /** Every clear disc within sight of a metro (itself among them: it is asked only of a city that has been entered freely). */
  const discs = (from: M): ClearDisc[] => near(from, 3).filter((m) => m.id === from.id || isOpen(m)).map((m) => ({ lat: m.lat, lng: m.lng, r: m.radiusKm, cuts: metroCuts(m, shutNear(m)) }));
  return { isOpen, discs };
}

/** Is this point clear of the haze? */
export const isClear = (discs: readonly ClearDisc[], lat: number, lng: number): boolean => discs.some((o) => {
  const px = (lng - o.lng) * 111.32 * Math.cos((o.lat * Math.PI) / 180), py = (lat - o.lat) * 111.32;
  return Math.hypot(px, py) <= o.r && o.cuts.every((c) => px * c.ux + py * c.uy <= c.max || Math.hypot(px - c.nx, py - c.ny) > c.r);   // (only the neighbour's own ground is taken from it)
});
