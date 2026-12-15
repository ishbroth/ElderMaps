// The Town Atlas as pre-rendered tiles: the famous neighbourhoods of a city were painted ahead of time (see _tools/atlas-bake.mjs and atlas-tiles.mjs) and are laid on the city map as tile overlays on the same grid as the map.
// Where a neighbourhood has no tiles the map beneath (the plat) simply shows. The layer never turns: it is a flat picture on the map, and a closer zoom than the tiles go is the same tile enlarged.
// public/atlas/tiles/index.json  { "<metro id>": ["<neighbourhood dir>", ...] }    public/atlas/tiles/<dir>/meta.json  { zoom, minZoom, bounds, tiles: { z: [x0, y0, x1, y1] } }

const BASE = `${import.meta.env.BASE_URL}atlas/tiles/`;

interface Meta { zoom: number; minZoom: number; bounds: { south: number; west: number; north: number; east: number }; tiles: Record<string, [number, number, number, number]>; dir: string }

let index: Promise<Record<string, string[]>> | null = null;
const loadIndex = (): Promise<Record<string, string[]>> => (index ??= new URLSearchParams(location.search).has('notiles') ? Promise.resolve({}) : fetch(`${BASE}index.json`).then((r) => (r.ok ? r.json() : {})).catch(() => ({})));

/** The prepared neighbourhoods of a metro (none when it has no tiles). */
export async function tilesOf(metroId: string): Promise<Meta[]> {
  const dirs = (await loadIndex())[metroId] ?? [];
  const metas = await Promise.all(dirs.map((d) => fetch(`${BASE}${d}/meta.json`).then((r) => (r.ok ? r.json() : null)).then((m) => (m ? { ...m, dir: d } as Meta : null)).catch(() => null)));
  return metas.filter((m): m is Meta => !!m);
}

export interface TileLayer { detach(): void }

export function createTileLayer(map: google.maps.Map, metas: Meta[]): TileLayer {
  const types = metas.map((meta) => {
    const type: google.maps.MapType = {
      tileSize: new google.maps.Size(256, 256), maxZoom: 22, minZoom: 0, name: `atlas-${meta.dir}`, alt: '', projection: null, radius: 6378137,
      getTile(coord: google.maps.Point, zoom: number, doc: Document): Element {
        const el = doc.createElement('div'); el.style.cssText = 'width:256px;height:256px;overflow:hidden;position:relative;pointer-events:none';
        if (zoom < meta.minZoom) return el;
        const zs = Math.min(zoom, meta.zoom), d = Math.min(3, zoom - zs);
        const x = coord.x >> d, y = coord.y >> d, box = meta.tiles[zs];
        if (!box || x < box[0] || x > box[2] || y < box[1] || y > box[3]) return el;
        const im = doc.createElement('img'), k = 2 ** d;
        im.src = `${BASE}${meta.dir}/${zs}/${x}/${y}.webp`; im.decoding = 'async'; im.draggable = false;
        im.style.cssText = `position:absolute;left:${-(coord.x - x * k) * 256}px;top:${-(coord.y - y * k) * 256}px;width:${256 * k}px;height:${256 * k}px;max-width:none`;
        im.onerror = () => { im.style.display = 'none'; };
        el.appendChild(im);
        return el;
      },
      releaseTile() { /* nothing to free */ },
    };
    return type;
  });
  let off = false;
  const ensure = (): void => {
    if (off) return;
    for (const t of types) { let there = false; for (let i = 0; i < map.overlayMapTypes.getLength(); i++) if (map.overlayMapTypes.getAt(i) === t) there = true; if (!there) map.overlayMapTypes.push(t); }
  };
  ensure();
  // (other parts of the app clear the map's overlays when the look changes: the atlas puts itself back)
  const watch = map.overlayMapTypes.addListener('remove_at', () => window.setTimeout(ensure, 0));
  return { detach() { off = true; watch.remove(); for (const t of types) { for (let i = map.overlayMapTypes.getLength() - 1; i >= 0; i--) if (map.overlayMapTypes.getAt(i) === t) map.overlayMapTypes.removeAt(i); } } };
}
