// The street map as an old game would draw it. Google's own roads can only be recoloured, so while travelling (and on the Town Atlas map) the real streets are drawn on
// top by us, in the style kit of the region: packed dirt with ruts, pale cobbles, ash roads, sand tracks, churned mud.
//
// Built to be light: ONE canvas (not thousands of map objects), drawn only when the map has come to rest (not on every frame of a pan), only the roads in view, and only the
// roads that matter at that zoom. The roads come from a small file prepared per metro (public/data/streets/<metro>.json, see _tools/build-streets.mjs), kept in memory as
// plain number arrays; a view with no prepared file reads its roads (the main ones) from an Overpass mirror, a small square at a time.

import type { RoadKit } from './styles';

const BASE = import.meta.env.BASE_URL;
const MIRRORS = ['https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass-api.de/api/interpreter'];
const UNIT = 1e5;
const MIN_ZOOM = 13;

/** One road: its class (1 biggest .. 7 smallest) and its points as whole counts of 1e-5 degrees, [lat, lng, lat, lng, ...]. */
interface Road { cls: number; pts: Int32Array; minLat: number; maxLat: number; minLng: number; maxLng: number }

/** How wide each class of road is drawn, in metres. */
const WIDTH_M = [0, 15, 12, 9.5, 7.5, 6, 3.2, 1.6];
/** The smallest class drawn at a zoom (a bigger number means smaller roads are drawn too). */
const classesAt = (zoom: number) => (zoom < 14 ? 3 : zoom < 15 ? 4 : zoom < 16 ? 5 : zoom < 17 ? 6 : 7);

type Pattern = 'cobble' | 'dirt' | 'ash' | 'sand' | 'mud';
const PATTERN_OF: Record<string, Pattern> = { north: 'dirt', imperial: 'cobble', ash: 'ash', sand: 'sand', swamp: 'mud', jungle: 'mud', gilded: 'cobble', basalt: 'ash', fever: 'cobble' };

const OVERPASS_CLASS: Record<string, number> = { motorway: 1, trunk: 1, primary: 2, secondary: 3, tertiary: 4, residential: 5, unclassified: 5, living_street: 5 };

const mpp = (lat: number, zoom: number) => (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom;
const worldX = (lng: number, zoom: number) => ((lng + 180) / 360) * 256 * 2 ** zoom;
const worldY = (lat: number, zoom: number) => {
  const s = Math.sin((lat * Math.PI) / 180);
  return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256 * 2 ** zoom;
};

/** Multiplies a colour's brightness by a factor. */
function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

/** A small tile of road surface, made once, that the road is painted with (stones, ruts, ash, sand or mud). */
export function surfaceTile(pattern: Pattern, kit: RoadKit): HTMLCanvasElement {
  const S = 48;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.fillStyle = kit.roadFill; g.fillRect(0, 0, S, S);
  let seed = 7; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const dark = shade(kit.roadFill, 0.68), light = shade(kit.roadFill, 1.18);
  if (pattern === 'cobble') {
    // set stones, each its own: a dark joint of packed grit between them, irregular rounded blocks in staggered courses (every stone a different size, tint and outline), a lit upper-left edge and a shaded lower-right one, grain, a few chips and cracks, and moss in the joints. Everything wraps round the tile's edges so it repeats without a seam.
    const T = 96;
    c.width = c.height = T; g.fillStyle = shade(kit.roadFill, 0.46); g.fillRect(0, 0, T, T);
    for (let i = 0; i < 260; i++) { g.fillStyle = r() > 0.5 ? shade(kit.roadFill, 0.36) : shade(kit.roadFill, 0.6); g.globalAlpha = 0.5; g.fillRect(r() * T, r() * T, 1, 1); }
    g.globalAlpha = 1;
    const tints = [0.78, 0.86, 0.94, 1.02, 1.1, 1.18], rows = 7, rh = T / rows;
    const stone = (x: number, y: number, w: number, h: number): void => {
      // an irregular rounded outline: eight points pushed in and out a little
      const cx = x + w / 2, cy = y + h / 2, pts: [number, number][] = [];
      for (let k = 0; k < 10; k++) { const an = (k / 10) * Math.PI * 2, sq = 0.5 + 0.12 * Math.sign(Math.cos(an)) * 0 ; const ex = Math.cos(an), ey = Math.sin(an); const kx = Math.sign(ex) * Math.pow(Math.abs(ex), 0.6), ky = Math.sign(ey) * Math.pow(Math.abs(ey), 0.6); const j = 0.9 + r() * 0.16; pts.push([cx + kx * w * sq * j, cy + ky * h * sq * j]); }
      const path = (): void => { g.beginPath(); pts.forEach((p, k) => { const q = pts[(k + 1) % pts.length], m: [number, number] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; if (k === 0) g.moveTo((pts[pts.length - 1][0] + p[0]) / 2, (pts[pts.length - 1][1] + p[1]) / 2); g.quadraticCurveTo(p[0], p[1], m[0], m[1]); }); g.closePath(); };
      const base = shade(kit.roadFill, tints[Math.floor(r() * tints.length)] * (0.94 + r() * 0.1));
      // a soft shadow under the stone, then its body with a light-to-dark gradient from the upper left
      g.save(); g.translate(1.1, 1.3); path(); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fill(); g.restore();
      path(); const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, shade(kit.roadFill, 1.34)); gr.addColorStop(0.4, base); gr.addColorStop(1, shade(kit.roadFill, 0.7)); g.fillStyle = gr; g.fill();
      g.save(); path(); g.clip();
      // grain
      for (let k = 0; k < 16; k++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,240,0.18)' : 'rgba(0,0,0,0.2)'; g.fillRect(x + r() * w, y + r() * h, 1 + r(), 1); }
      // a crack on some, a pale chip on others
      if (r() < 0.2) { g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 0.7; g.beginPath(); const sx = x + w * (0.2 + r() * 0.6), sy = y + h * 0.1; g.moveTo(sx, sy); g.lineTo(sx + (r() - 0.5) * w * 0.4, sy + h * 0.4); g.lineTo(sx + (r() - 0.5) * w * 0.5, y + h * 0.9); g.stroke(); }
      if (r() < 0.25) { g.fillStyle = 'rgba(255,250,230,0.3)'; g.beginPath(); g.ellipse(x + w * (0.25 + r() * 0.5), y + h * (0.25 + r() * 0.4), w * 0.1, h * 0.07, r() * 3, 0, Math.PI * 2); g.fill(); }
      g.restore();
      // the rim: lit on the upper left, dark on the lower right
      path(); g.lineWidth = 0.9; const rim = g.createLinearGradient(x, y, x + w, y + h); rim.addColorStop(0, 'rgba(255,255,235,0.55)'); rim.addColorStop(0.5, 'rgba(0,0,0,0.1)'); rim.addColorStop(1, 'rgba(0,0,0,0.6)'); g.strokeStyle = rim; g.stroke();
    };
    // courses of stones, staggered; every course a slightly different height and every stone a different width
    let y = 0;
    for (let row = 0; row < rows; row++) {
      const h = rh * (0.88 + r() * 0.24), n = 5 + Math.floor(r() * 2); let x = -r() * 10;
      const widths: number[] = []; let tot = 0; for (let i = 0; i < n + 1; i++) { const w = 0.7 + r() * 0.6; widths.push(w); tot += w; }
      const k = (T + 0) / (tot - widths[n]); // the first n stones fill the tile exactly
      for (let i = 0; i < n; i++) {
        const w = widths[i] * k, sh = h * (0.9 + r() * 0.15);
        for (const dx of [-T, 0, T]) for (const dy of [-T, 0, T]) { const px = x + dx, py = y + dy; if (px < T && px + w > 0 && py < T && py + sh > 0) stone(px + 1.1, py + 1.1, w - 2.2, sh - 2.2); }
        x += w;
      }
      y += rh;
    }
    // moss and weeds in the joints
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(70,95,40,' + (0.1 + r() * 0.18).toFixed(2) + ')'; g.beginPath(); g.arc(r() * T, r() * T, 0.8 + r() * 1.6, 0, Math.PI * 2); g.fill(); }
    return c;
  } else {
    // speckle: pebbles and grit, heavier for dirt, mud and ash; sand is fine and pale
    const count = pattern === 'sand' ? 220 : 160;
    for (let i = 0; i < count; i++) {
      g.fillStyle = r() > 0.5 ? dark : light; g.globalAlpha = 0.25 + r() * 0.4;
      const s = pattern === 'sand' ? 0.7 + r() * 0.9 : 0.9 + r() * 2.1;
      g.beginPath(); g.arc(r() * S, r() * S, s, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    if (pattern === 'dirt' || pattern === 'mud') {
      // two wheel ruts
      g.strokeStyle = dark; g.globalAlpha = 0.35; g.lineWidth = 2;
      for (const y of [S * 0.3, S * 0.7]) { g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(S * 0.3, y + 2, S * 0.6, y - 2, S, y); g.stroke(); }
      g.globalAlpha = 1;
    }
  }
  return c;
}

/** What the page holds of a street layer: its only job is to be taken off the map. */
export interface StreetLayer { detach(): void }

/** Rendered Viviograph squares the street grid must not lie over (shown while the Viviograph toggle is on): the streets are cut away inside them, however much of the square is in view. */
export interface StreetHole { south: number; west: number; north: number; east: number }
let HOLES: StreetHole[] = [];
let repaintStreets: (() => void) | null = null;
export function setStreetHoles(holes: StreetHole[]): void { HOLES = holes; repaintStreets?.(); }

let StreetLayerClass: (new (map: google.maps.Map, kit: RoadKit, kitName: string) => StreetLayer) | null = null;

/** Puts the street layer on a map. (Call it only after Google Maps has loaded.) */
export function createStreetLayer(map: google.maps.Map, kit: RoadKit, kitName: string): StreetLayer {
  if (!StreetLayerClass) StreetLayerClass = defineStreetLayer();
  return new StreetLayerClass(map, kit, kitName);
}

function defineStreetLayer() {
return class StreetLayerImpl extends google.maps.OverlayView implements StreetLayer {
  private kit: RoadKit;
  private pattern: Pattern;
  private tile: HTMLCanvasElement;
  private canvas: HTMLCanvasElement | null = null;
  private roads: Road[] = [];
  private loadedMetros = new Set<string>();
  /** The metros whose prepared road file was found (only those need no live reading: a metro without one is read square by square as the map moves). */
  private prepared = new Set<string>();
  private liveTiles = new Set<string>();
  private metros: { id: string; lat: number; lng: number; radiusKm: number }[] | null = null;
  private listeners: google.maps.MapsEventListener[] = [];
  private timer: number | undefined;
  private dead = false;
  /** Set when the layer has been taken off the map: Google puts an overlay up a moment AFTER setMap(map), so a layer removed in that moment must not put its canvas up when its turn comes (a stale copy of the streets was left standing, off to one side of the real ones). */
  private gone = false;
  /** Where the canvas was last painted (the map's middle, in world pixels at that zoom), and the frame asked for to repaint while the map is dragged. */
  private paintedAt: { x: number; y: number; zoom: number; margin: number } | null = null;
  /** The point of the map the canvas is centred on, and its size: the canvas is put back on it whenever the map moves (see follow). */
  private anchor: { at: google.maps.LatLng; w: number; h: number } | null = null;
  private panFrame = 0;

  constructor(map: google.maps.Map, kit: RoadKit, kitName: string) {
    repaintStreets = () => { if (!this.dead) this.paint(); };
    super();
    this.kit = kit;
    this.pattern = PATTERN_OF[kitName] ?? 'cobble';
    this.tile = surfaceTile(this.pattern, kit);
    this.setMap(map);
  }

  override setMap(map: google.maps.Map | null): void { if (map === null) { this.gone = true; this.dead = true; window.clearTimeout(this.timer); this.canvas?.remove(); this.canvas = null; } super.setMap(map); }

  onAdd() {
    if (this.gone) return;
    // any canvas of an earlier street layer still standing is swept away first
    this.getPanes()?.overlayLayer.querySelectorAll('canvas.em-streets-canvas').forEach((c) => c.remove());
    this.canvas = document.createElement('canvas'); this.canvas.className = 'em-streets-canvas';
    this.canvas.style.cssText = 'position:absolute;pointer-events:none;';
    this.getPanes()?.overlayLayer.appendChild(this.canvas);
    const map = this.getMap() as google.maps.Map;
    this.listeners.push(map.addListener('idle', () => this.soon()));
    // while the map is dragged the roads are painted again as soon as the view nears the edge of what is painted (no waiting for the map to come to rest, so no bare patch of the real roads shows)
    this.listeners.push(map.addListener('center_changed', () => this.follow()));
    this.listeners.push(map.addListener('zoom_changed', () => { if (this.canvas) this.canvas.style.visibility = 'hidden'; }));
    this.soon();
  }

  onRemove() {
    this.dead = true;
    window.clearTimeout(this.timer);
    this.listeners.forEach((l) => l.remove());
    this.listeners = [];
    this.canvas?.remove();
    this.canvas = null;
    this.roads = [];
  }

  detach() { this.setMap(null); }

  /** Google calls this whenever it moves the origin of its overlay layer (the end of a pan, a zoom): the canvas is put back on the spot it was painted for, at once, so it never stands off the streets waiting for the next painting. */
  draw() { this.place(); }

  private place() {
    const proj = this.getProjection(), a = this.anchor;
    if (this.dead || this.gone || !proj || !a || !this.canvas) return;
    const p0 = proj.fromLatLngToDivPixel(a.at);
    if (p0) { this.canvas.style.left = `${p0.x - a.w / 2}px`; this.canvas.style.top = `${p0.y - a.h / 2}px`; }
  }

  private soon() { window.clearTimeout(this.timer); this.timer = window.setTimeout(() => void this.refresh(), 200); }

  /** The map is moving: paint again (from the roads already held) once it has gone a good way from where the canvas was painted. */
  private follow() {
    if (this.dead) return;
    // the canvas is put back on the spot it was painted for, by the map's own projection as it is NOW (if the page moves its own origin while the map is dragged, the canvas would otherwise lag or jump until the next painting)
    this.place();
    if (this.panFrame) return;
    this.panFrame = window.requestAnimationFrame(() => {
      this.panFrame = 0;
      const map = this.getMap() as google.maps.Map | null, at = this.paintedAt, c = map?.getCenter();
      if (this.dead || !map || !at || !c || (map.getZoom() ?? 0) !== at.zoom) return;
      if (Math.hypot(worldX(c.lng(), at.zoom) - at.x, worldY(c.lat(), at.zoom) - at.y) > at.margin * 0.35) this.paint();
    });
  }

  private async refresh() {
    const map = this.getMap() as google.maps.Map | null;
    if (this.dead || !map) return;
    const zoom = map.getZoom() ?? 0;
    if (zoom >= MIN_ZOOM) await this.ensureData(map);
    if (!this.dead) this.paint();
  }

  /** The roads of the metro under the view, from its prepared file; where there is none, the main roads of the view from an Overpass mirror. */
  private async ensureData(map: google.maps.Map) {
    const c = map.getCenter(); if (!c) return;
    if (!this.metros) {
      try { this.metros = await (await fetch(`${BASE}data/metros-index.json`)).json(); } catch { this.metros = []; }
    }
    if (this.dead) return;
    let best: { id: string; gap: number } | null = null;
    for (const m of this.metros ?? []) {
      const gap = Math.hypot((m.lat - c.lat()) * 111.32, (m.lng - c.lng()) * 111.32 * Math.cos((c.lat() * Math.PI) / 180)) - Math.min(m.radiusKm, 18);
      if (gap <= 0 && (!best || gap < best.gap)) best = { id: m.id, gap };
    }
    if (best && !this.loadedMetros.has(best.id)) {
      this.loadedMetros.add(best.id);
      try {
        const res = await fetch(`${BASE}data/streets/${best.id}.json`);
        if (res.ok) { this.addMetro((await res.json()) as { o: [number, number]; roads: [number, number[]][] }); this.prepared.add(best.id); return; }
      } catch { /* no prepared file: read the view live */ }
    }
    if (best && this.prepared.has(best.id)) return; // prepared roads are there (without them, every new square of the view is read, not only the first)
    await this.readLive(map);
  }

  private addMetro(d: { o: [number, number]; roads: [number, number[]][] }) {
    for (const [cls, flat] of d.roads) {
      const n = flat.length / 2;
      const pts = new Int32Array(n * 2);
      let x = flat[0], y = flat[1];
      pts[0] = y + d.o[0]; pts[1] = x + d.o[1];
      let minLat = pts[0], maxLat = pts[0], minLng = pts[1], maxLng = pts[1];
      for (let i = 1; i < n; i++) {
        x += flat[i * 2]; y += flat[i * 2 + 1];
        const lat = y + d.o[0], lng = x + d.o[1];
        pts[i * 2] = lat; pts[i * 2 + 1] = lng;
        if (lat < minLat) minLat = lat; if (lat > maxLat) maxLat = lat; if (lng < minLng) minLng = lng; if (lng > maxLng) maxLng = lng;
      }
      this.roads.push({ cls, pts, minLat, maxLat, minLng, maxLng });
    }
  }

  /** A view with no prepared file: the main roads of one small square, from a mirror. */
  private async readLive(map: google.maps.Map) {
    const b = map.getBounds(); if (!b) return;
    const zoom = map.getZoom() ?? 0;
    if (zoom < 14) return;
    const ne = b.getNorthEast(), sw = b.getSouthWest();
    if (ne.lat() - sw.lat() > 0.05 || ne.lng() - sw.lng() > 0.07) return;
    const key = `${Math.floor(sw.lat() * 50)}:${Math.floor(sw.lng() * 50)}:${Math.floor(ne.lat() * 50)}:${Math.floor(ne.lng() * 50)}`;
    if (this.liveTiles.has(key)) return;
    this.liveTiles.add(key);
    const q = `[out:json][timeout:25];way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street)$"](${sw.lat()},${sw.lng()},${ne.lat()},${ne.lng()});out geom;`;
    for (const url of MIRRORS) {
      try {
        const res = await fetch(url, { method: 'POST', body: `data=${encodeURIComponent(q)}`, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
        if (!res.ok) continue;
        const els = ((await res.json()) as { elements?: { type: string; tags?: Record<string, string>; geometry?: { lat: number; lon: number }[] }[] }).elements ?? [];
        const flat: [number, number[]][] = [];
        for (const e of els) {
          const cls = e.tags?.highway ? OVERPASS_CLASS[e.tags.highway] : 0;
          if (!cls || !e.geometry || e.geometry.length < 2) continue;
          const f: number[] = [Math.round(e.geometry[0].lon * UNIT), Math.round(e.geometry[0].lat * UNIT)];
          for (let i = 1; i < e.geometry.length; i++) f.push(Math.round(e.geometry[i].lon * UNIT) - Math.round(e.geometry[i - 1].lon * UNIT), Math.round(e.geometry[i].lat * UNIT) - Math.round(e.geometry[i - 1].lat * UNIT));
          flat.push([cls, f]);
        }
        this.addMetro({ o: [0, 0], roads: flat });
        return;
      } catch { /* the next mirror */ }
    }
    this.liveTiles.delete(key);
  }

  /** Draws the roads in view onto the canvas (only now, with the map at rest). */
  private paint() {
    const map = this.getMap() as google.maps.Map | null;
    const proj = this.getProjection();
    const canvas = this.canvas;
    if (!map || !proj || !canvas) return;
    this.getPanes()?.overlayLayer.querySelectorAll('canvas.em-streets-canvas').forEach((c) => { if (c !== canvas) c.remove(); });
    const zoom = map.getZoom() ?? 0;
    const div = map.getDiv();
    // a wide margin of road is painted beyond the view, so a drag has road under it all the way
    const margin = Math.round(Math.max(div.clientWidth, div.clientHeight) * 0.45);
    const w = div.clientWidth + margin * 2, h = div.clientHeight + margin * 2;
    const b = map.getBounds();
    if (!b) return;
    const ne = b.getNorthEast(), sw = b.getSouthWest();
    // the canvas is placed from the middle of the map and where the page puts that middle: the same projection the map draws with, so it is never offset from the real roads
    const cc = map.getCenter();
    const pc = cc ? proj.fromLatLngToDivPixel(cc) : null;
    if (!cc || !pc) return;
    const cwx = worldX(cc.lng(), zoom), cwy = worldY(cc.lat(), zoom);
    this.paintedAt = { x: cwx, y: cwy, zoom, margin }; this.anchor = { at: cc, w, h };
    const topLeft = { x: pc.x - w / 2 + margin, y: pc.y - h / 2 + margin };
    const ratio = Math.min(1.5, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio);
    canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
    canvas.style.left = `${topLeft.x - margin}px`; canvas.style.top = `${topLeft.y - margin}px`;
    canvas.style.visibility = zoom >= MIN_ZOOM ? 'visible' : 'hidden';
    const g = canvas.getContext('2d') as CanvasRenderingContext2D;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, w, h);
    if (zoom < MIN_ZOOM || this.roads.length === 0) return;
    const fillPattern = g.createPattern(this.tile, 'repeat');
    // the cobbles are laid smaller (about 22% of the tile drawn size, half of what it was), so even a narrow street shows many stones, repeated like wallpaper
    // world pixel of the canvas's top-left corner
    const ox = cwx - w / 2, oy = cwy - h / 2;
    // the cobbles are laid smaller (about 22% of the tile's drawn size) and fixed to the WORLD: the same stone stays under the same place however often the canvas is painted again, so the stones do not shift or jump
    if (fillPattern && this.pattern === 'cobble') { const sc = 0.225, P = this.tile.width * sc, mod = (a: number, m: number): number => ((a % m) + m) % m; fillPattern.setTransform(new DOMMatrix([sc, 0, 0, sc, mod(-ox, P), mod(-oy, P)])); }
    const pad = (margin + 40) * (360 / (256 * 2 ** zoom));
    const minLat = sw.lat() - pad, maxLat = ne.lat() + pad, minLng = sw.lng() - pad, maxLng = ne.lng() + pad;
    const limit = classesAt(zoom);
    const lat0 = (ne.lat() + sw.lat()) / 2;
    const metre = 1 / mpp(lat0, zoom);
    const visible = this.roads.filter((r) => r.cls <= limit && r.maxLat / UNIT >= minLat && r.minLat / UNIT <= maxLat && r.maxLng / UNIT >= minLng && r.minLng / UNIT <= maxLng);
    g.lineCap = 'round'; g.lineJoin = 'round';
    const trace = (r: Road) => {
      g.beginPath();
      for (let i = 0; i < r.pts.length; i += 2) {
        const x = worldX(r.pts[i + 1] / UNIT, zoom) - ox, y = worldY(r.pts[i] / UNIT, zoom) - oy;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
    };
    // the small roads first, so the bigger ones lie over their joins
    visible.sort((a, c) => c.cls - a.cls);
    for (const r of visible) { const px = Math.max(1.4, WIDTH_M[r.cls] * metre); g.strokeStyle = this.kit.roadEdge; g.lineWidth = px + 2.2; trace(r); g.stroke(); }
    for (const r of visible) {
      const px = Math.max(1.4, WIDTH_M[r.cls] * metre);
      g.strokeStyle = px >= 4 && fillPattern ? fillPattern : this.kit.roadFill;
      g.lineWidth = px; trace(r); g.stroke();
    }
    // the rendered Viviograph squares: no streets over them
    if (HOLES.length) {
      g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
      for (const hole of HOLES) {
        const x0 = worldX(hole.west, zoom) - ox, x1 = worldX(hole.east, zoom) - ox, y0 = worldY(hole.north, zoom) - oy, y1 = worldY(hole.south, zoom) - oy;
        if (x1 < 0 || y1 < 0 || x0 > w || y0 > h) continue;
        g.fillRect(x0, y0, x1 - x0, y1 - y0);
      }
      g.globalCompositeOperation = 'source-over';
    }
  }
};
}
