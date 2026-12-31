// The traveller's Viviographs as pictures, for the anthology: which drawn neighbourhoods they own, and each one put together from its map tiles into a single picture
// (to look at full screen, zoom, save, share and print like any other picture).

import { db } from './account';
import { gazetteerStore, hoodsOf } from './atlasTiles';

export interface GazetteerItem { id: string; name: string; lat: number; lng: number; at: string; gaz: { metro: string; dir: string; plottedBy?: string } }

interface Meta { zoom: number; bounds: { south: number; west: number; north: number; east: number }; tiles: Record<string, [number, number, number, number]>; plottedBy?: string }

const metaOf = (dir: string): Promise<Meta | null> => fetch(`${gazetteerStore}${dir}/meta.json?t=${Date.now()}`, { cache: 'no-store' }).then((r) => (r.ok ? (r.json() as Promise<Meta>) : null)).catch(() => null);

/** Every neighbourhood this person owns that has been drawn (one still being drawn joins once it is there). */
export async function ownedGazetteers(userId: string): Promise<GazetteerItem[]> {
  const { data } = await db().from('metro_unlocks').select('metro_id,created_at').eq('user_id', userId);
  const found = await Promise.all(((data ?? []) as { metro_id: string; created_at: string }[]).map(async (row): Promise<GazetteerItem | null> => {
    const [metro, hoodId] = row.metro_id.split(':');
    if (!hoodId) return null; // (a whole-city map of the old kind has no picture of its own)
    const hood = (await hoodsOf(metro)).find((h) => h.id === hoodId);
    if (!hood) return null;
    const dir = hood.dir ?? `${metro}-${hood.id}`, meta = await metaOf(dir);
    if (!meta) return null;
    return { id: `gaz:${row.metro_id}`, name: hood.name, lat: (hood.south + hood.north) / 2, lng: (hood.west + hood.east) / 2, at: row.created_at, gaz: { metro, dir, plottedBy: meta.plottedBy } };
  }));
  return found.filter((x): x is GazetteerItem => !!x);
}

/** The longest side of the picture: sharp enough to zoom into and print, and within what a phone can hold. */
const MAX_SIDE = 3400;

async function compose(dir: string): Promise<string> {
  const meta = await metaOf(dir);
  if (!meta) throw new Error('not drawn');
  const z = meta.zoom, box = meta.tiles[z], size = 256 * 2 ** z;
  const px = (lng: number) => ((lng + 180) / 360) * size;
  const py = (lat: number) => (0.5 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / (2 * Math.PI)) * size;
  const x0 = px(meta.bounds.west), y0 = py(meta.bounds.north), w = px(meta.bounds.east) - x0, h = py(meta.bounds.south) - y0;
  const k = Math.min(1, MAX_SIDE / Math.max(w, h));
  const canvas = document.createElement('canvas'); canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
  const g = canvas.getContext('2d') as CanvasRenderingContext2D;
  g.fillStyle = (meta as { puzzle?: number }).puzzle ? '#e3d0a8' : '#86bfcb'; g.fillRect(0, 0, canvas.width, canvas.height); // (open water is left see-through in the tiles)
  g.imageSmoothingQuality = 'high';
  const want: [number, number][] = [];
  for (let x = box[0]; x <= box[2]; x++) for (let y = box[1]; y <= box[3]; y++) want.push([x, y]);
  let got = 0;
  for (let i = 0; i < want.length; i += 24) {
    await Promise.all(want.slice(i, i + 24).map(async ([x, y]) => {
      try {
        const r = await fetch(`${gazetteerStore}${dir}/${z}/${x}/${y}.webp`);
        if (!r.ok) return;
        const tile = await createImageBitmap(await r.blob());
        const left = Math.floor((x * 256 - x0) * k), top = Math.floor((y * 256 - y0) * k);
        g.drawImage(tile, left, top, Math.ceil(256 * k) + 1, Math.ceil(256 * k) + 1);
        tile.close(); got++;
      } catch { /* a tile that would not come is left as water */ }
    }));
  }
  if (got < want.length * 0.6) throw new Error('too much of it is missing'); // (a poor signal: better to try again than keep a holed picture)
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.92));
  canvas.width = 0; canvas.height = 0;
  if (!blob) throw new Error('no picture');
  return URL.createObjectURL(blob);
}

const made = new Map<string, Promise<string>>();
let line: Promise<unknown> = Promise.resolve();
/** The one picture of a neighbourhood (made once, one at a time, and kept while the app is open). */
export function gazetteerPicture(dir: string): Promise<string> {
  let p = made.get(dir);
  if (!p) {
    p = line.then(() => compose(dir));
    line = p.catch(() => undefined);
    made.set(dir, p);
    p.catch(() => made.delete(dir));
  }
  return p;
}
