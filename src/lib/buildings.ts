// The houses and buildings of a city on the textured Town Atlas map: Google's own outlines are seen from straight above, so each outline is drawn again as a roof in the style of the district it
// stands in, lifted a little toward the top of the map with a thin strip of wall left showing along its lower sides (so every building seems to stand up, all lit and tilted the same way, and when
// the map turns they all turn together). The outlines come from small map tiles read once from OpenStreetMap by the `building-tile` function and kept in a public bucket (a CDN and the phone
// keep them too), loaded nearest-first as the map comes to rest, never more than a few at a time, and dropped from the queue the moment the view moves.

import { db } from './account';
import { hoodAt, hoodsOf, type Hood } from './atlasTiles';

const BASE = import.meta.env.BASE_URL;
const Z = 16;                      // the tile zoom
const MIN_ZOOM = 15;               // buildings are drawn from here in
const STYLES = ['nordic', 'breton', 'imperial', 'argonian', 'redguard', 'khajiit', 'hlaalu', 'telvanni', 'redoran', 'velothi', 'bosmer', 'altmer', 'oblivion', 'orcish', 'dwarven'];
/** The colour of a style's roof when its picture has not loaded (and under it). */
const ROOF_COLOR = ['#6b5f52', '#6f6a78', '#a2603f', '#4f6a4a', '#c9a368', '#c79a4a', '#c8a77a', '#9aa3b8', '#7e4636', '#8a826c', '#5d7a43', '#e4d9a8', '#b07a2a', '#5a5248', '#7a6a3c'];

interface Tile { o: [number, number]; b: number[][] }
interface Districts { styles: string[]; m: Record<string, number[][]> }
interface MetroLite { id: string; lat: number; lng: number; radiusKm: number }

let districts: Promise<Districts | null> | null = null;
const loadDistricts = (): Promise<Districts | null> => (districts ??= fetch(`${BASE}data/districts.json`).then((r) => (r.ok ? (r.json() as Promise<Districts>) : null)).catch(() => null));
let metroList: Promise<MetroLite[]> | null = null;
const loadMetros = (): Promise<MetroLite[]> => (metroList ??= fetch(`${BASE}data/metros-index.json`).then((r) => r.json() as Promise<MetroLite[]>).catch(() => []));

const roofImages = new Map<string, HTMLImageElement | null>();
function roofImage(style: string, done: () => void): HTMLImageElement | null {
  if (roofImages.has(style)) return roofImages.get(style) ?? null;
  roofImages.set(style, null);
  const img = new Image();
  img.onload = () => { roofImages.set(style, img); done(); };
  img.src = `${BASE}roofs/${style}.webp`;
  return null;
}

const tileX = (lng: number): number => Math.floor(((lng + 180) / 360) * 2 ** Z);
const tileY = (lat: number): number => { const s = Math.sin((lat * Math.PI) / 180); return Math.floor((0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 2 ** Z); };
const worldX = (lng: number, zoom: number): number => ((lng + 180) / 360) * 256 * 2 ** zoom;
const worldY = (lat: number, zoom: number): number => { const s = Math.sin((lat * Math.PI) / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256 * 2 ** zoom; };
const mpp = (lat: number, zoom: number): number => (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom;

export interface BuildingLayer { detach(): void }
/** While the map is turned by the page (the road, heading up) and not by Google, the angle it is turned by, in degrees: the buildings still lean toward the top of the screen. */
let headingSource: (() => number) | null = null;
export const setBuildingHeading = (f: (() => number) | null): void => { headingSource = f; };
let LayerClass: (new (map: google.maps.Map) => BuildingLayer) | null = null;
export function createBuildingLayer(map: google.maps.Map): BuildingLayer {
  if (!LayerClass) LayerClass = define();
  return new LayerClass(map);
}

function define() {
  return class BuildingLayerImpl extends google.maps.OverlayView implements BuildingLayer {
    private canvas: HTMLCanvasElement | null = null;
    private tiles = new Map<string, Tile | 'wait' | 'none'>();
    private listeners: google.maps.MapsEventListener[] = [];
    private timer: number | undefined;
    private dead = false;
    private busy = 0;
    private metros: MetroLite[] = [];
    private dist: Districts | null = null;
    private squares = new Map<string, Hood[]>();
    private run = 0;

    constructor(map: google.maps.Map) { super(); this.setMap(map); }

    onAdd() {
      this.canvas = document.createElement('canvas');
      this.canvas.style.cssText = 'position:absolute;pointer-events:none;';
      this.getPanes()?.overlayLayer.appendChild(this.canvas);
      const map = this.getMap() as google.maps.Map;
      this.listeners.push(map.addListener('idle', () => this.soon()));
      this.listeners.push(map.addListener('zoom_changed', () => { this.run++; if (this.canvas) this.canvas.style.visibility = 'hidden'; }));
      this.listeners.push(map.addListener('dragstart', () => { this.run++; }));
      void Promise.all([loadMetros(), loadDistricts()]).then(([m, d]) => { this.metros = m; this.dist = d; this.soon(); });
    }
    onRemove() { this.dead = true; window.clearTimeout(this.timer); this.listeners.forEach((l) => l.remove()); this.listeners = []; this.canvas?.remove(); this.canvas = null; this.tiles.clear(); }
    detach() { this.setMap(null); }
    draw() { /* drawn when the map is at rest */ }
    private soon() { window.clearTimeout(this.timer); this.timer = window.setTimeout(() => this.refresh(), 150); }

    /** The style number (1 to 14) of the district a point is in: the city's home style, or one of its smaller districts. */
    private styleAt(lat: number, lng: number): number {
      let best: MetroLite | null = null, bestD = Infinity;
      for (const m of this.metros) {
        const dx = (lng - m.lng) * 111.32 * Math.cos((m.lat * Math.PI) / 180), dy = (lat - m.lat) * 111.32, d = Math.hypot(dx, dy);
        if (d <= m.radiusKm + 3 && d < bestD) { best = m; bestD = d; }
      }
      const row = best && this.dist?.m[best.id];
      if (!best || !row) return 3;
      // the city's squares say whose a spot is (fetched once for each city, then the map is drawn again); outside them, the district circles
      const id = best.id;
      let squares = this.squares.get(id);
      if (!squares) { squares = []; this.squares.set(id, squares); void hoodsOf(id).then((l) => { this.squares.set(id, l); this.soon(); }); }
      const own = STYLES.indexOf(hoodAt(squares, lat, lng)?.style ?? '');
      if (own >= 0) return own + 1;
      const dx = ((lng - best.lng) * 111.32 * Math.cos((best.lat * Math.PI) / 180)) * 10, dy = (lat - best.lat) * 111.32 * 10; // in hundreds of metres
      for (let i = 1; i < row.length; i++) { const [s, x, y, r] = row[i]; if (Math.hypot(dx - x, dy - y) <= r) return s; }
      return row[0] as unknown as number;
    }

    private refresh() {
      const map = this.getMap() as google.maps.Map | null;
      if (this.dead || !map) return;
      const zoom = map.getZoom() ?? 0;
      if (zoom < MIN_ZOOM) { if (this.canvas) this.canvas.style.visibility = 'hidden'; this.run++; return; }
      this.paint();
      this.fetchNeeded(map);
    }

    /** The tiles in view that are not here yet: asked for nearest the middle first, a few at a time; anything still waiting is forgotten when the view moves. */
    private fetchNeeded(map: google.maps.Map) {
      const b = map.getBounds(), c = map.getCenter();
      if (!b || !c) return;
      const ne = b.getNorthEast(), sw = b.getSouthWest();
      const x0 = tileX(sw.lng()), x1 = tileX(ne.lng()), y0 = tileY(ne.lat()), y1 = tileY(sw.lat());
      if ((x1 - x0 + 1) * (y1 - y0 + 1) > 60) return;
      const cx = tileX(c.lng()), cy = tileY(c.lat());
      const want: { x: number; y: number; d: number }[] = [];
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) if (!this.tiles.has(`${x}/${y}`)) want.push({ x, y, d: Math.hypot(x - cx, y - cy) });
      want.sort((p, q) => p.d - q.d);
      const myRun = ++this.run;
      const pump = () => {
        while (this.busy < 3 && want.length && myRun === this.run && !this.dead) {
          const t = want.shift() as { x: number; y: number };
          this.busy++;
          this.tiles.set(`${t.x}/${t.y}`, 'wait');
          void this.load(t.x, t.y).then((tile) => { this.tiles.set(`${t.x}/${t.y}`, tile ?? 'none'); if (!tile) window.setTimeout(() => this.tiles.delete(`${t.x}/${t.y}`), 20000); }).finally(() => { this.busy--; if (!this.dead) { this.paint(); pump(); } });
        }
        // what was not asked for before the view moved is forgotten, so it is asked for again when it comes into view
        if (myRun !== this.run) for (const t of want) this.tiles.delete(`${t.x}/${t.y}`);
      };
      pump();
    }

    /** One tile: from the bucket (cached everywhere), or made by the function the first time anyone looks at it. */
    private async load(x: number, y: number): Promise<Tile | null> {
      const path = `${Z}/${x}/${y}.json`;
      try {
        const url = db().storage.from('bldg').getPublicUrl(path).data.publicUrl;
        const res = await fetch(url);
        if (res.ok) return (await res.json()) as Tile;
      } catch { /* not there yet */ }
      try {
        const { data, error } = await db().functions.invoke('building-tile', { body: { x, y } });
        if (!error && data && (data as Tile).b) return data as Tile;
      } catch { /* the outlines of Google's own map stay */ }
      return null;
    }

    private paint() {
      const map = this.getMap() as google.maps.Map | null, proj = this.getProjection(), canvas = this.canvas;
      if (!map || !proj || !canvas) return;
      const zoom = map.getZoom() ?? 0;
      const div = map.getDiv(), margin = 80;
      const w = div.clientWidth + margin * 2, h = div.clientHeight + margin * 2;
      const b = map.getBounds(); if (!b) return;
      const ne = b.getNorthEast(), sw = b.getSouthWest();
      const topLeft = proj.fromLatLngToDivPixel(new google.maps.LatLng(ne.lat(), sw.lng())); if (!topLeft) return;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio);
      canvas.style.width = `${w}px`; canvas.style.height = `${h}px`; canvas.style.left = `${topLeft.x - margin}px`; canvas.style.top = `${topLeft.y - margin}px`;
      canvas.style.visibility = zoom >= MIN_ZOOM ? 'visible' : 'hidden';
      const g = canvas.getContext('2d') as CanvasRenderingContext2D;
      g.setTransform(ratio, 0, 0, ratio, 0, 0); g.clearRect(0, 0, w, h);
      if (zoom < MIN_ZOOM) return;
      const ox = worldX(sw.lng(), zoom) - margin, oy = worldY(ne.lat(), zoom) - margin;
      const lat0 = (ne.lat() + sw.lat()) / 2, metre = 1 / mpp(lat0, zoom);
      const heading = (((headingSource ? headingSource() : map.getHeading?.() ?? 0)) * Math.PI) / 180;
      // the lift is toward the top of the map: turned with the map, so everything turns together
      const ux = -Math.sin(heading), uy = -Math.cos(heading);
      type Item = { pts: [number, number][]; lift: number; style: number; sort: number };
      const items: Item[] = [];
      for (const t of this.tiles.values()) {
        if (t === 'wait' || t === 'none') continue;
        for (const row of t.b) {
          const levels = row[0];
          let la = t.o[0], lo = t.o[1];
          const pts: [number, number][] = [];
          let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
          for (let i = 1; i < row.length; i += 2) {
            la += row[i]; lo += row[i + 1];
            const px = worldX(lo / 1e5, zoom) - ox, py = worldY(la / 1e5, zoom) - oy;
            pts.push([px, py]);
            if (px < minX) minX = px; if (px > maxX) maxX = px; if (py < minY) minY = py; if (py > maxY) maxY = py;
          }
          if (maxX < -20 || minX > w + 20 || maxY < -20 || minY > h + 20) continue;
          const area = (maxX - minX) * (maxY - minY);
          if (area < 6) continue;
          const mid = row.length > 3 ? [t.o[0] + row[1], t.o[1] + row[2]] : [t.o[0], t.o[1]];
          const style = this.styleAt(mid[0] / 1e5, mid[1] / 1e5);
          const lift = Math.min(13, Math.max(2.2, (3 + 3 * Math.max(1, levels)) * metre * 0.2));
          items.push({ pts, lift, style, sort: (minY + maxY) / 2 });
        }
      }
      items.sort((p, q) => p.sort - q.sort);   // the northern ones first, so the southern ones stand in front
      g.lineJoin = 'round';
      const patterns = new Map<number, CanvasPattern | string>();
      const fillFor = (s: number): CanvasPattern | string => {
        let f = patterns.get(s);
        if (!f) { const img = roofImage(STYLES[s - 1], () => this.soon()); const pat = img ? g.createPattern(img, 'repeat') : null;
          if (pat) { const k = (42 * metre) / 256; pat.setTransform(new DOMMatrix([k, 0, 0, k, 0, 0])); }   // (a tile of the picture covers about 42 metres, so the roofs keep their size at every zoom)
          f = pat ?? ROOF_COLOR[s - 1]; patterns.set(s, f); }
        return f;
      };
      for (const it of items) {
        const dx = ux * it.lift, dy = uy * it.lift;
        const roof = it.pts.map(([x, y]) => [x + dx, y + dy] as [number, number]);
        // the thin wall along the sides that face the viewer (the lower ones): the edge's outside, turned, points down the screen
        const n = it.pts.length;
        let signed = 0;
        for (let i = 0; i < n; i++) { const a = it.pts[i], b2 = it.pts[(i + 1) % n]; signed += a[0] * b2[1] - b2[0] * a[1]; }
        const side = signed > 0 ? 1 : -1;
        g.fillStyle = `rgba(30,22,16,0.78)`;
        for (let i = 0; i < n; i++) {
          const a = it.pts[i], b2 = it.pts[(i + 1) % n];
          const ex = b2[0] - a[0], ey = b2[1] - a[1];
          const nx = ey * side, ny = -ex * side;           // the edge's outward normal
          if (nx * ux + ny * uy > 0) continue;               // faces away from the viewer: its wall is hidden behind the roof
          g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b2[0], b2[1]); g.lineTo(roof[(i + 1) % n][0], roof[(i + 1) % n][1]); g.lineTo(roof[i][0], roof[i][1]); g.closePath(); g.fill();
        }
        g.beginPath(); roof.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
        g.fillStyle = fillFor(it.style); g.fill();
        g.strokeStyle = 'rgba(20,14,8,0.65)'; g.lineWidth = 0.8; g.stroke();
      }
    }
  };
}
