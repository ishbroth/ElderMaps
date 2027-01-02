// The Viviograph: a neighbourhood of a city rendered ahead of time (see docs/atlas-neighbourhood-recipe.md) and laid on the city map as tile overlays on the same grid as the map.
// Where a neighbourhood is not owned or not rendered the map beneath (the plat) simply shows. The layer never turns: it is a flat picture on the map.
// public/atlas/hoods/<metro id>.json  { hoods: [{ id, name, south, west, north, east, style, dir? }] }   (made by _tools/build-gazetteer-hoods.mjs; dir: the folder of its tiles in public/atlas/tiles/, once it has been rendered)
// public/atlas/tiles/<dir>/meta.json  { zoom, minZoom, bounds, tiles: { z: [x0, y0, x1, y1] }, name, look }

import { unpackHoods } from './hoodsPack';

const BASE = `${import.meta.env.BASE_URL}atlas/`;
/** The rendered neighbourhoods (their tiles and meta.json) are kept in the public Supabase bucket "gazetteer", not in the app: one folder for each, named by its dir. */
export const gazetteerStore = import.meta.env.VITE_SUPABASE_URL ? `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/gazetteer/` : `${import.meta.env.BASE_URL}atlas/tiles/`;
const STORE = import.meta.env.VITE_SUPABASE_URL ? `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/gazetteer/` : `${BASE}tiles/`;
/** The farthest city-map zoom at which a neighbourhood's picture shows and the map is held north-up. A city named on a card opens at 14, and the picture is there one level out from that too. */
export const GAZETTEER_ZOOM = 13;
/** Changes whenever pictures or lists in the bucket are replaced under the same names (a phone or the CDN would keep showing the old ones for an hour or more otherwise). */
const ART_V = '20261229a';

export interface Hood { id: string; name: string; south: number; west: number; north: number; east: number; dir?: string; style?: string }
interface Meta { zoom: number; minZoom: number; bounds: { south: number; west: number; north: number; east: number }; tiles: Record<string, [number, number, number, number]>; dir: string; name?: string; /** Who plotted (rendered) this neighbourhood: a small credit at its lower-left corner. */ plottedBy?: string; stamp?: number; laid?: number }

/** Neighbourhoods the realm calls by a name of its own (by city and id: the id, which purchases are kept under, does not change). */
const NAMES: Record<string, string> = { 'us-oh-columbus:short-north': 'Short Nord' };
const loaded = new Map<string, Promise<Hood[]>>();
/** The neighbourhoods a city is divided into (the ones sold as Viviographs). */
export const hoodsOf = (metroId: string): Promise<Hood[]> => {
  let p = loaded.get(metroId);
  if (!p) { p = fetch(`${STORE}hoods/${metroId}.json?v=${ART_V}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error('not in the bucket')))).then((j) => unpackHoods(j) as Hood[])   // the new 1.25 km neighbourhoods, kept in the bucket in a small form
      .catch(() => fetch(`${BASE}hoods/${metroId}.json`).then((r) => (r.ok ? r.json() : { hoods: [] })).then((j: { hoods: Hood[] }) => j.hoods ?? []).catch(() => []))
      .then((list) => list.map((h) => (NAMES[`${metroId}:${h.id}`] ? { ...h, name: NAMES[`${metroId}:${h.id}`] } : h))); loaded.set(metroId, p); }
  return p;
};
/** The neighbourhood a point lies in, if any. */
export const hoodAt = (hoods: Hood[], lat: number, lng: number): Hood | null => hoods.find((h) => lat >= h.south && lat <= h.north && lng >= h.west && lng <= h.east) ?? null;
/** The id the server keeps a purchase under. */
export const hoodKey = (metroId: string, hood: Hood): string => `${metroId}:${hood.id}`;

/** Which of these neighbourhoods have been drawn since the list was made: a neighbourhood without a "dir" whose picture is in the bucket under its usual name. Maps hood id to dir. */
export async function renderedDirs(metroId: string, hoods: Hood[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  await Promise.all(hoods.filter((h) => !h.dir).map((h) => {
    const dir = `${metroId}-${h.id}`;
    return fetch(`${STORE}${dir}/meta.json?t=${Date.now()}`, { cache: 'no-store' }).then((r) => { if (r.ok) out.set(h.id, dir); }).catch(() => undefined);
  }));
  return out;
}

/** How the drawing of a neighbourhood is going: attempt 1 is the first try; attempt 2 or more means the first picture failed its checks and it is being drawn again (the renderer writes status/<folder>.json into the bucket at the start of each try). Null when there is no word. */
export async function renderAttempt(metroId: string, hoodId: string): Promise<number | null> {
  try {
    const r = await fetch(`${STORE}status/${metroId}-${hoodId}.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return null;
    const j = (await r.json()) as { attempt?: number };
    return typeof j.attempt === 'number' && j.attempt >= 1 ? j.attempt : null;
  } catch { return null; }
}

export async function tilesOfHoods(hoods: Hood[]): Promise<Meta[]> {
  const metas = await Promise.all(hoods.filter((h) => h.dir).map((h) => fetch(`${STORE}${h.dir}/meta.json?v=${ART_V}`, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((m) => (m ? ({ ...m, dir: h.dir } as Meta) : null)).catch(() => null)));
  return metas.filter((m): m is Meta => !!m);
}

export interface TileLayer { detach(): void }

/** Pictures that lie on top of any neighbour they meet, whatever their sizes (the owner's choice): Stockton, painted first, over the roofs Sherman Heights painted along their shared side.
 *  Only the map's stacking: each picture in the anthology is still its own, whole. */
const ON_TOP = new Set(['us-ca-san-diego-stockton']);

export function createTileLayer(map: google.maps.Map, metasIn: Meta[]): TileLayer {
  // (the neighbourhoods are laid smallest first, so a bigger picture (a downtown made larger than the rest, such as Chicago's) is on top of any neighbour it overlaps)
  const area = (m: Meta): number => (m.bounds.north - m.bounds.south) * (m.bounds.east - m.bounds.west);
  const metas = [...metasIn].sort((a, b) => Number(ON_TOP.has(a.dir)) - Number(ON_TOP.has(b.dir)) || area(a) - area(b));
  // ONE layer for all of them, however many are owned (a layer apiece meant a full grid of squares on the map for every neighbourhood: memory, and slow panning across a whole city of them)
  const draw = (meta: Meta, el: HTMLElement, coord: google.maps.Point, zoom: number, doc: Document): void => {
    // farther out than the picture was cut for (it shows from two levels sooner than 15, the lowest usually cut): each tile is made of the tiles of the lowest level cut, 2x2 of them one level out, 4x4 two levels out, each at a fraction of the size
    const lowest = Math.min(...Object.keys(meta.tiles).map(Number));
    if (zoom < lowest) {
      const n = lowest - zoom, bx = meta.tiles[lowest];
      if (n > 2 || !bx) return;
      const k = 2 ** n, px = 256 / k;
      for (let dy = 0; dy < k; dy++) for (let dx = 0; dx < k; dx++) {
        const cx = coord.x * k + dx, cy = coord.y * k + dy;
        if (cx < bx[0] || cx > bx[2] || cy < bx[1] || cy > bx[3]) continue;
        const q = doc.createElement('img'); q.src = `${STORE}${meta.dir}/${lowest}/${cx}/${cy}.webp?v=${ART_V}-${meta.stamp ?? 0}-${meta.laid ?? 0}`; q.decoding = 'async'; q.draggable = false;
        q.style.cssText = `position:absolute;left:${dx * px}px;top:${dy * px}px;width:${px}px;height:${px}px;max-width:none`; q.onerror = () => { q.style.display = 'none'; };
        el.appendChild(q);
      }
      return;
    }
    const zs = Math.min(zoom, meta.zoom), d = Math.min(3, zoom - zs);
    const x = coord.x >> d, y = coord.y >> d, box = meta.tiles[zs];
    if (!box || x < box[0] || x > box[2] || y < box[1] || y > box[3]) return;
    const im = doc.createElement('img'), k = 2 ** d;
    im.src = `${STORE}${meta.dir}/${zs}/${x}/${y}.webp?v=${ART_V}-${meta.stamp ?? 0}-${meta.laid ?? 0}`; im.decoding = 'async'; im.draggable = false;
    im.style.cssText = `position:absolute;left:${-(coord.x - x * k) * 256}px;top:${-(coord.y - y * k) * 256}px;width:${256 * k}px;height:${256 * k}px;max-width:none`;
    im.onerror = () => { im.style.display = 'none'; };
    el.appendChild(im);
  };
  const type: google.maps.MapType = {
    tileSize: new google.maps.Size(256, 256), maxZoom: 22, minZoom: 0, name: 'gazetteer', alt: '', projection: null, radius: 6378137,
    getTile(coord: google.maps.Point, zoom: number, doc: Document): Element {
      const el = doc.createElement('div'); el.style.cssText = 'width:256px;height:256px;overflow:hidden;position:relative;pointer-events:none';
      if (zoom >= GAZETTEER_ZOOM) for (const meta of metas) draw(meta, el, coord, zoom, doc);   // (farther out still, the plat shows)
      return el;
    },
    releaseTile() { /* nothing to free */ },
  };
  let off = false;
  const ensure = (): void => {
    if (off) return;
    for (let i = 0; i < map.overlayMapTypes.getLength(); i++) if (map.overlayMapTypes.getAt(i) === type) return;
    map.overlayMapTypes.push(type);
  };
  ensure();
  // (other parts of the app clear the map's overlays when the look changes: the Viviograph puts itself back)
  const watch = map.overlayMapTypes.addListener('remove_at', () => window.setTimeout(ensure, 0));
  return { detach() { off = true; watch.remove(); for (let i = map.overlayMapTypes.getLength() - 1; i >= 0; i--) if (map.overlayMapTypes.getAt(i) === type) map.overlayMapTypes.removeAt(i); } };
}
