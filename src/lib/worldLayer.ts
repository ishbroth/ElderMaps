// The Town Atlas map drawn as a painted world, from open map data and painted textures: the ground and its water, parks and woods, the streets, and every building as a house with walls, a shadow and a roof
// that is lit from one side (a ridge, a lit slope and a shaded one), the roofs turned to run the way their buildings do. One canvas on the map, painted when the map has come to rest and again while it is dragged
// (so the painting never lags behind the map), from a file prepared for the metro (public/data/world/<id>.json, see _tools/build-world-pack.mjs) and the textures of its style (public/ground/<style>/).

import { hoodAt, hoodsOf, type Hood } from './atlasTiles';

const BASE = import.meta.env.BASE_URL;
const UNIT = 1e5;

interface Shape { kind: number; xs: Float64Array; ys: Float64Array; minX: number; maxX: number; minY: number; maxY: number; extra?: number; roof?: number; levels?: number }
interface Pack { roads: Shape[]; areas: Shape[]; bldg: Shape[] }

const packs = new Map<string, Promise<Pack | null>>();
const lonOf = (v: number): number => v / UNIT, latOf = (v: number): number => v / UNIT;

function decode(raw: { o: [number, number]; roads: number[][]; areas: number[][]; bldg: number[][] }): Pack {
  const make = (row: number[], skip: number): Shape => {
    const n = (row.length - skip) / 2;
    const xs = new Float64Array(n), ys = new Float64Array(n);
    let x = 0, y = 0, minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < n; i++) {
      x += row[skip + i * 2]; y += row[skip + i * 2 + 1];
      const lng = lonOf(raw.o[1] + x), lat = latOf(raw.o[0] + y);
      xs[i] = lng; ys[i] = lat;
      if (lng < minX) minX = lng; if (lng > maxX) maxX = lng; if (lat < minY) minY = lat; if (lat > maxY) maxY = lat;
    }
    return { kind: row[0], xs, ys, minX, maxX, minY, maxY };
  };
  return {
    roads: raw.roads.map((r) => make(r, 1)),
    areas: raw.areas.map((r) => make(r, 1)),
    bldg: raw.bldg.map((r) => { const sh = make(r, 2); sh.levels = r[0]; sh.roof = r[1]; sh.kind = 0; return sh; }),
  };
}
export function loadWorldPack(id: string): Promise<Pack | null> {
  let p = packs.get(id);
  if (!p) {
    p = fetch(`${BASE}data/world/${id}.json`).then((r) => (r.ok ? r.json() : null)).then((j) => (j ? decode(j) : null)).catch(() => null);
    packs.set(id, p);
  }
  return p;
}
/** Is there a prepared world for this metro? */
export const hasWorld = async (id: string): Promise<boolean> => !!(await loadWorldPack(id));

// ---- the textures
const NAMES = ['grass', 'scrub', 'earth', 'sand', 'forest', 'water', 'deepwater', 'road', 'plaza', 'roofA', 'roofB', 'roofC', 'lot'] as const;
type Tex = (typeof NAMES)[number];
/** The rectangles an L-, T- or U-shaped footprint is pieced from (in the footprint's own frame: its longest edge's direction): the largest that fit inside, greedily, until most of it is covered. Null for a footprint that is already (nearly) one rectangle. Pieces are in screen pixels. */
function roofPieces(pts: [number, number][], cx: number, cy: number, ang: number): { cx: number; cy: number; w: number; h: number }[] | null {
  const ca = Math.cos(-ang), sa = Math.sin(-ang);
  const q = pts.map(([x, y]) => [(x - cx) * ca - (y - cy) * sa, (x - cx) * sa + (y - cy) * ca] as [number, number]);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of q) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const W = x1 - x0, H = y1 - y0; if (W < 8 || H < 8) return null;
  const N = 28, cw = W / N, ch = H / N;
  const grid = new Uint8Array(N * N); let total = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = x0 + (i + 0.5) * cw, y = y0 + (j + 0.5) * ch; let inside = false;
    for (let a = 0, b = q.length - 1; a < q.length; b = a++) { const [xi, yi] = q[a], [xj, yj] = q[b]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside; }
    if (inside) { grid[j * N + i] = 1; total++; }
  }
  if (total < 40) return null;
  const out: { cx: number; cy: number; w: number; h: number }[] = [];
  let covered = 0;
  for (let pass = 0; pass < 4; pass++) {
    // the largest rectangle of free cells (by the histogram of each row)
    const hist = new Int32Array(N); let best = 0, bi = 0, bj = 0, bw = 0, bh = 0;
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) hist[i] = grid[j * N + i] === 1 ? hist[i] + 1 : 0;
      for (let i = 0; i < N; i++) { let mh = Infinity; for (let k = i; k < N && hist[k] > 0; k++) { mh = Math.min(mh, hist[k]); const area = mh * (k - i + 1); if (area > best) { best = area; bi = i; bj = j - mh + 1; bw = k - i + 1; bh = mh; } } }
    }
    if (best < total * 0.12) break;
    for (let j = bj; j < bj + bh; j++) for (let i = bi; i < bi + bw; i++) grid[j * N + i] = 2;
    // the cells of this rectangle are used: they no longer count for the next one
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (grid[j * N + i] === 2) grid[j * N + i] = 0;
    covered += best;
    // back to the screen: the rectangle's centre turned by the footprint's angle
    const lx = x0 + (bi + bw / 2) * cw, ly = y0 + (bj + bh / 2) * ch, c2 = Math.cos(ang), s2 = Math.sin(ang);
    out.push({ cx: cx + lx * c2 - ly * s2, cy: cy + lx * s2 + ly * c2, w: bw * cw, h: bh * ch });
    if (covered >= total * 0.9) break;
  }
  if (out.length < 2) return null;
  return out;
}

/** The realm lit on the map ('Holds' button): its districts keep their light and the rest of the city is veiled a little. */
export const worldHold: { style: string | null } = { style: null };
/** Styles whose roofs are painted as a game aerial and shown as painted. */
const PAINTED_ROOFS = new Set(['hlaalu']);
/** The painted top-down art of a style (public/atlas/<style>/): its roofs, each stretched to fit a building (its rim kept), and its trees. */
interface AtlasArt { roofs: HTMLImageElement[]; trees: HTMLImageElement[]; roads: Record<string, HTMLImageElement[]>; /** The land wallpapers (land-0.., dusty-0, forest-0..) and the plazas (stretched to fit). */ land: Record<string, HTMLImageElement[]>; ready: boolean }
const atlasArts = new Map<string, AtlasArt>();
const atlasWaits = new Map<string, Promise<void>>();
function atlasArtOf(style: string, done?: () => void): AtlasArt | null {
  if (!PAINTED_ROOFS.has(style)) return null;
  let a = atlasArts.get(style);
  if (!a) {
    a = { roofs: [], trees: [], roads: {}, land: {}, ready: false }; atlasArts.set(style, a);
    const art = a;
    const img = (file: string): Promise<HTMLImageElement | null> => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = BASE + 'atlas/' + style + '/' + file; });
    atlasWaits.set(style, (async () => {
      try {
        const rj = (await (await fetch(BASE + 'atlas/' + style + '/roofs.json')).json()) as { roofs: unknown[] };
        const tj = (await (await fetch(BASE + 'atlas/' + style + '/trees.json')).json()) as { count: number };
        const roofs = await Promise.all(rj.roofs.map((_, i) => img('roof-' + i + '.webp')));
        const trees = await Promise.all(Array.from({ length: tj.count }, (_, i) => img('tree-' + i + '.webp')));
        art.roofs = roofs.filter((x): x is HTMLImageElement => !!x); art.trees = trees.filter((x): x is HTMLImageElement => !!x);
        try {
          const pj = (await (await fetch(BASE + 'atlas/' + style + '/roads.json')).json()) as { pieces: string[] };
          const got = await Promise.all(pj.pieces.map((n) => img('roads/' + n + '.webp').then((im) => [n, im] as const)));
          for (const [n, im] of got) if (im) (art.roads[n.replace(/-\d+$/, '')] ??= []).push(im);
        } catch { /* no painted road pieces: the drawn paths are used */ }
        try {
          const lj = (await (await fetch(BASE + 'atlas/' + style + '/land.json')).json()) as { names: string[] };
          const got = await Promise.all(lj.names.map((n) => img('land/' + n + '.webp').then((im) => [n, im] as const)));
          for (const [n, im] of got) if (im) (art.land[n.split('-')[0]] ??= []).push(im);
        } catch { /* no land wallpaper: the drawn ground is used */ }
      } catch { /* no painted art for this style: the old drawing is used */ }
      art.ready = true; done?.();
    })());
  }
  return a.ready ? a : null;
}
/** How many metres one tile of each texture covers on the ground. */
const METRES: Record<Tex, number> = { grass: 36, scrub: 30, earth: 30, sand: 26, forest: 140, water: 60, deepwater: 110, road: 9, plaza: 10, roofA: 9, roofB: 14, roofC: 9, lot: 12 };
const images = new Map<string, Partial<Record<Tex, HTMLImageElement>>>();
function texturesOf(style: string, done: () => void): Partial<Record<Tex, HTMLImageElement>> {
  let set = images.get(style);
  if (!set) {
    set = {};
    images.set(style, set);
    for (const n of NAMES) { const im = new Image(); im.onload = () => { (set as Partial<Record<Tex, HTMLImageElement>>)[n] = im; done(); }; im.src = `${BASE}ground/${style}/${n}.webp`; }
  }
  return set;
}

/** The average colour of a style's roof picture (roofA, roofB, roofC by kind): the colour its roofs are painted before the grain goes over. */
const averages = new Map<string, [number, number, number]>();
function averageOf(style: string, kind: number): [number, number, number] | null {
  const key = style + kind;
  const known = averages.get(key); if (known) return known;
  const img = images.get(style)?.[(['roofA', 'roofB', 'roofC'] as Tex[])[kind]]; if (!img) return null;
  const c = document.createElement('canvas'); c.width = c.height = 8; const g = c.getContext('2d'); if (!g) return null;
  g.drawImage(img, 0, 0, 8, 8); const d = g.getImageData(0, 0, 8, 8).data; let r = 0, gg = 0, b = 0;
  for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; }
  const n = d.length / 4, out: [number, number, number] = [r / n, gg / n, b / n]; averages.set(key, out); return out;
}
/** The walls of each style: its colour, the painting it is grained with (a texture of the style), and a band of trim along the walls. */
const WALLS: Record<string, { c: [number, number, number]; tex: Tex; band?: string }> = {
  hlaalu: { c: [206, 176, 132], tex: 'plaza', band: 'rgba(120,80,40,0.45)' },
  nordic: { c: [110, 78, 52], tex: 'forest', band: 'rgba(30,20,12,0.6)' },
  breton: { c: [150, 150, 146], tex: 'plaza', band: 'rgba(60,64,70,0.5)' },
  imperial: { c: [220, 208, 184], tex: 'plaza', band: 'rgba(150,40,36,0.55)' },
  argonian: { c: [102, 90, 58], tex: 'earth', band: 'rgba(40,52,30,0.5)' },
  redguard: { c: [238, 228, 202], tex: 'sand', band: 'rgba(36,86,140,0.55)' },
  khajiit: { c: [214, 152, 92], tex: 'sand', band: 'rgba(110,50,120,0.5)' },
  telvanni: { c: [194, 174, 196], tex: 'earth', band: 'rgba(96,60,110,0.45)' },
  redoran: { c: [118, 66, 54], tex: 'earth', band: 'rgba(30,18,14,0.6)' },
  velothi: { c: [156, 138, 108], tex: 'earth', band: 'rgba(80,60,40,0.45)' },
  bosmer: { c: [116, 92, 54], tex: 'forest', band: 'rgba(40,70,30,0.55)' },
  altmer: { c: [238, 230, 200], tex: 'plaza', band: 'rgba(200,164,70,0.7)' },
  oblivion: { c: [150, 104, 158], tex: 'earth', band: 'rgba(230,170,40,0.55)' },
  orcish: { c: [90, 84, 78], tex: 'plaza', band: 'rgba(160,50,24,0.55)' },
  dwarven: { c: [128, 112, 70], tex: 'plaza', band: 'rgba(40,70,52,0.6)' },
};
const mpp = (lat: number, zoom: number): number => (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom;
const worldX = (lng: number, zoom: number): number => ((lng + 180) / 360) * 256 * 2 ** zoom;
const worldY = (lat: number, zoom: number): number => { const s = Math.sin((lat * Math.PI) / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256 * 2 ** zoom; };
const hash = (n: number): number => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const WIDTH_M = [0, 15, 12, 9.5, 7.5, 6, 3.4, 1.8];
const classesAt = (z: number): number => (z < 13 ? 2 : z < 14 ? 3 : z < 15 ? 4 : z < 16 ? 5 : z < 17 ? 6 : 7);

interface Districts { styles: string[]; m: Record<string, number[][]> }
interface MetroLite { id: string; lat: number; lng: number }
let districtsP: Promise<Districts | null> | null = null;
const loadDistricts = (): Promise<Districts | null> => (districtsP ??= fetch(`${BASE}data/districts.json`).then((r) => (r.ok ? (r.json() as Promise<Districts>) : null)).catch(() => null));
let metrosP: Promise<MetroLite[]> | null = null;
const loadMetros = (): Promise<MetroLite[]> => (metrosP ??= fetch(`${BASE}data/metros-index.json`).then((r) => r.json() as Promise<MetroLite[]>).catch(() => []));
/** The districts of a metro: its home style and the circles (in lat/lng, radius in metres) of its other styles, the first listed winning where they overlap. */
export interface Zone { style: string; lat: number; lng: number; r: number }
export interface Zones { home: string; circles: Zone[]; squares?: Hood[] }
/** The people of a spot: that of the city's square it lies in (the squares are what is painted and sold); outside them, the old district circles, else the home people. */
export async function zonesOf(id: string, fallback: string): Promise<Zones> {
  const [d, ms] = await Promise.all([loadDistricts(), loadMetros()]);
  const m = ms.find((x) => x.id === id), row = d?.m[id];
  const squares = await hoodsOf(id);
  if (!d || !m || !row) return { home: fallback, circles: [], squares };
  const name = (n: number): string => d.styles[n - 1] ?? fallback;
  const circles: Zone[] = [];
  for (let i = 1; i < row.length; i++) {
    const [st, x, y, r] = row[i];
    const lat = m.lat + (y * 100) / 111320, lng = m.lng + (x * 100) / (111320 * Math.cos((m.lat * Math.PI) / 180));
    circles.push({ style: name(st), lat, lng, r: r * 100 });
  }
  return { home: name(row[0] as unknown as number), circles: squares.length ? [] : circles, squares };
}
const metresBetween = (lat: number, lng: number, lat2: number, lng2: number): number => Math.hypot((lng - lng2) * 111320 * Math.cos((lat * Math.PI) / 180), (lat - lat2) * 111320);

/** Gets everything the atlas of a metro needs (its shapes and the pictures of every style in it) before it is drawn, telling how far along it is (0 to 1), so the map can show a loading bar and then appear in one piece. Never fails: after a wait it goes on with what it has. */
export async function preloadWorld(id: string, fallback: string, onProgress: (share: number) => void): Promise<void> {
  const zones = zonesOf(id, fallback);
  onProgress(0.02);
  const pack = loadWorldPack(id);
  const z = await zones;
  const styles = [...new Set([z.home, ...z.circles.map((c) => c.style), ...(z.squares ?? []).map((h) => h.style ?? z.home)])];
  const total = 1 + styles.length * NAMES.length; let done = 0;
  const bump = (): void => { done++; onProgress(Math.min(0.98, 0.05 + 0.93 * (done / total))); };
  void pack.then(bump, bump);
  for (const st of styles) { atlasArtOf(st); }
  const artWaits = styles.map((st) => atlasWaits.get(st)).filter((x): x is Promise<void> => !!x);
  const waits = styles.map((st) => new Promise<void>((resolve) => {
    let seen = 0;
    const set = texturesOf(st, () => { seen++; bump(); if (seen >= NAMES.length) resolve(); });
    if (Object.keys(set).length >= NAMES.length) { done += NAMES.length; resolve(); }
  }));
  await Promise.race([Promise.all([pack, ...waits, ...artWaits]), new Promise((r) => setTimeout(r, 25_000))]);
  onProgress(1);
}

export interface WorldLayer { detach(): void }
let LayerClass: (new (map: google.maps.Map, metroId: string, style: string) => WorldLayer) | null = null;
export function createWorldLayer(map: google.maps.Map, metroId: string, style: string): WorldLayer {
  if (!LayerClass) LayerClass = define();
  return new LayerClass(map, metroId, style);
}

function define() {
  return class WorldLayerImpl extends google.maps.OverlayView implements WorldLayer {
    private canvas: HTMLCanvasElement | null = null;
    private pack: Pack | null = null;
    private listeners: google.maps.MapsEventListener[] = [];
    private timer = 0;
    private frame = 0;
    private dead = false;
    private at: { x: number; y: number; zoom: number; margin: number } | null = null;
    private tex: Partial<Record<Tex, HTMLImageElement>>;
    private zones: Zones | null = null;
    private readonly fallback: string;
    private roofCache = new Map<string, (CanvasPattern | null)[]>();

    private readonly metroId: string;
    constructor(map: google.maps.Map, metroId: string, style: string) {
      super();
      this.metroId = metroId; this.fallback = style;
      this.tex = texturesOf(style, () => this.soon());
      void zonesOf(metroId, style).then((z) => { this.zones = z; this.tex = texturesOf(z.home, () => this.soon()); this.soon(); });
      this.setMap(map);
    }
    onAdd() {
      this.canvas = document.createElement('canvas');
      this.canvas.style.cssText = 'position:absolute;pointer-events:none;';
      this.getPanes()?.overlayLayer.appendChild(this.canvas);
      const map = this.getMap() as google.maps.Map;
      this.listeners.push(map.addListener('idle', () => this.soon()));
      this.listeners.push(map.addListener('zoom_changed', () => { if (this.canvas) this.canvas.style.visibility = 'hidden'; }));
      this.listeners.push(map.addListener('center_changed', () => this.follow()));
      void loadWorldPack(this.metroId).then((p) => { this.pack = p; this.soon(); });
    }
    onRemove() { this.dead = true; window.clearTimeout(this.timer); window.cancelAnimationFrame(this.frame); this.listeners.forEach((l) => l.remove()); this.listeners = []; this.canvas?.remove(); this.canvas = null; }
    detach() { this.setMap(null); }
    draw() { /* painted when the map is at rest, and as it is dragged */ }
    private soon() { window.clearTimeout(this.timer); this.timer = window.setTimeout(() => this.paint(), 120); }
    private follow() {
      if (this.dead || this.frame) return;
      this.frame = window.requestAnimationFrame(() => {
        this.frame = 0;
        const map = this.getMap() as google.maps.Map | null, at = this.at, c = map?.getCenter();
        if (this.dead || !map || !at || !c || (map.getZoom() ?? 0) !== at.zoom) return;
        if (Math.hypot(worldX(c.lng(), at.zoom) - at.x, worldY(c.lat(), at.zoom) - at.y) > at.margin * 0.7) this.paint();
      });
    }

    private pattern(g: CanvasRenderingContext2D, name: Tex, mPerPx: number, ox: number, oy: number, set: Partial<Record<Tex, HTMLImageElement>> = this.tex): CanvasPattern | null {
      const img = set[name];
      if (!img) return null;
      const pat = g.createPattern(img, 'repeat');
      if (!pat) return null;
      const k = METRES[name] / mPerPx / img.naturalWidth;     // (the pattern is laid on the world, not on the canvas: it does not slide as the map is dragged)
      pat.setTransform(new DOMMatrix([k, 0, 0, k, -ox, -oy]));
      return pat;
    }

    private paint() {
      const map = this.getMap() as google.maps.Map | null, proj = this.getProjection(), canvas = this.canvas, pack = this.pack;
      if (!map || !proj || !canvas || !pack) return;
      const zoom = map.getZoom() ?? 0;
      const div = map.getDiv();
      const margin = Math.round(Math.max(div.clientWidth, div.clientHeight) * 0.45);
      const w = div.clientWidth + margin * 2, h = div.clientHeight + margin * 2;
      const cc = map.getCenter(), pc = cc ? proj.fromLatLngToDivPixel(cc) : null;
      if (!cc || !pc) return;
      if (zoom < 14) { canvas.style.visibility = 'hidden'; return; }
      const ratio = Math.min(1.25, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio);
      canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
      canvas.style.left = `${pc.x - w / 2}px`; canvas.style.top = `${pc.y - h / 2}px`;
      canvas.style.visibility = 'visible';
      const g = canvas.getContext('2d') as CanvasRenderingContext2D;
      g.setTransform(ratio, 0, 0, ratio, 0, 0); g.clearRect(0, 0, w, h);
      const cwx = worldX(cc.lng(), zoom), cwy = worldY(cc.lat(), zoom);
      this.at = { x: cwx, y: cwy, zoom, margin };
      const ox = cwx - w / 2, oy = cwy - h / 2;
      const mPerPx = mpp(cc.lat(), zoom), px = (m: number): number => m / mPerPx;
      // the view in degrees (with a margin), to leave out what is not in it
      const lngPer = 360 / (256 * 2 ** zoom), latPer = lngPer * Math.cos((cc.lat() * Math.PI) / 180);
      const minLng = cc.lng() - (w / 2) * lngPer, maxLng = cc.lng() + (w / 2) * lngPer, minLat = cc.lat() - (h / 2) * latPer, maxLat = cc.lat() + (h / 2) * latPer;
      const inView = (s: Shape): boolean => s.maxX >= minLng && s.minX <= maxLng && s.maxY >= minLat && s.minY <= maxLat;
      const X = (lng: number): number => worldX(lng, zoom) - ox, Y = (lat: number): number => worldY(lat, zoom) - oy;
      const trace = (s: Shape, close: boolean, dx = 0, dy = 0): void => { g.beginPath(); for (let i = 0; i < s.xs.length; i++) { const x = X(s.xs[i]) + dx, y = Y(s.ys[i]) + dy; if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); } if (close) g.closePath(); };

      const areas = pack.areas.filter(inView), roads = pack.roads.filter((r) => inView(r) && r.kind <= classesAt(zoom)), bldgs = pack.bldg.filter(inView);

      const zones = this.zones ?? { home: this.fallback, circles: [] };
            const passes: { style: string; zone: Zone | null }[] = [{ style: zones.home, zone: null }];
      // (the ground and the roads are those of the city's own region throughout: only the buildings follow the district they stand in)
      const styleAt = (lat: number, lng: number): string => { const sq = hoodAt(zones.squares ?? [], lat, lng); if (sq?.style) return sq.style; for (const z of zones.circles) if (metresBetween(lat, lng, z.lat, z.lng) <= z.r) return z.style; return zones.home; };
      for (const pass of passes) {
      g.save();
      if (pass.zone) { g.beginPath(); g.arc(X(pass.zone.lng), Y(pass.zone.lat), pass.zone.r / mPerPx, 0, Math.PI * 2); g.clip(); }
      this.tex = texturesOf(pass.style, () => this.soon());
      // ---- the ground: land is wherever there is anything built or marked on the map, near enough; open water elsewhere stays the sea of the map beneath
      {
        const m = document.createElement('canvas'); m.width = Math.ceil(w / 4); m.height = Math.ceil(h / 4);
        const mg = m.getContext('2d') as CanvasRenderingContext2D;
        mg.setTransform(0.25, 0, 0, 0.25, 0, 0);
        mg.fillStyle = '#fff'; mg.strokeStyle = '#fff'; mg.lineJoin = 'round'; mg.lineCap = 'round';
        const reach = Math.max(14, px(170));
        const sh = (s: Shape, fill: boolean, lw: number): void => { mg.beginPath(); for (let i = 0; i < s.xs.length; i++) { const x = X(s.xs[i]), y = Y(s.ys[i]); if (i === 0) mg.moveTo(x, y); else mg.lineTo(x, y); } if (fill) mg.closePath(); mg.lineWidth = lw; if (fill) mg.fill(); mg.stroke(); };
        for (const a of areas) if (a.kind !== 5) sh(a, true, reach);
        for (const r of roads) sh(r, false, reach);
        for (const b of bldgs) sh(b, true, reach);
        const land = document.createElement('canvas'); land.width = w; land.height = h;
        const lg = land.getContext('2d') as CanvasRenderingContext2D;
        const lart = atlasArtOf(pass.style, () => this.soon())?.land;
        const wall = (gc: CanvasRenderingContext2D, im: HTMLImageElement, metres: number): CanvasPattern | null => { const p = gc.createPattern(im, 'repeat'); if (!p) return null; const k = metres / mPerPx / im.naturalWidth; p.setTransform(new DOMMatrix([k, 0, 0, k, -ox, -oy])); return p; };
        const earth = this.pattern(lg, 'earth', mPerPx, ox, oy), scrub = this.pattern(lg, 'scrub', mPerPx, ox, oy);
        const base = lart?.ground?.[0] ? wall(lg, lart.ground[0], 40) : lart?.land?.[0] ? wall(lg, lart.land[0], 38) : null;
        lg.fillStyle = base ?? earth ?? '#b8985f'; lg.fillRect(0, 0, w, h);
        if (!base && scrub) { lg.globalAlpha = 0.5; lg.fillStyle = scrub; lg.fillRect(0, 0, w, h); lg.globalAlpha = 1; }
        lg.globalCompositeOperation = 'destination-in';
        lg.imageSmoothingEnabled = true; lg.drawImage(m, 0, 0, w, h);
        g.drawImage(land, 0, 0);
      }
      // ---- the land kinds (parks, woods, sand, scrub, lots), then the water
      const KIND_TEX: Record<number, Tex> = { 1: 'grass', 2: 'forest', 3: 'sand', 4: 'scrub', 6: 'plaza', 7: 'lot', 8: 'grass', 9: 'grass' };
      for (const a of areas) {
        if (a.kind === 5) continue;
        if (a.kind === 6) {
          const pz = atlasArtOf(zones.home, () => this.soon())?.land?.plaza;
          if (pz && pz.length) {
            const im = pz[Math.abs(Math.round(a.minX * 1e4)) % pz.length], x0 = X(a.minX), x1 = X(a.maxX), y0 = Y(a.maxY), y1 = Y(a.minY);
            if (x1 - x0 > 3 && y1 - y0 > 3) { g.save(); trace(a, true); g.clip(); g.drawImage(im, x0, y0, x1 - x0, y1 - y0); g.restore(); g.strokeStyle = 'rgba(60,46,28,0.4)'; g.lineWidth = 1; trace(a, true); g.stroke(); continue; }
          }
          continue;
        }
        const t = KIND_TEX[a.kind] ?? 'lot';   // (any other kind of open ground, parking lots included, gets the dusty land)
        {
          // the style's land wallpaper: one cloth of land (trees, rocks, shrubs) laid under every open area, cut to its outline; a dusty cloth for lots, a woodland one for woods
          const la = atlasArtOf(zones.home, () => this.soon())?.land;
          const list = t === 'forest' ? la?.forest : t === 'lot' ? (la?.dusty ?? la?.ground) : (la?.ground ?? la?.land);   // (open ground is the calm ground colour; only a woodland has trees in it)
          if (list && list.length) {
            const im = list[(a.kind === 4 ? 1 : a.kind === 3 ? 1 : Math.abs(Math.round(a.minX * 1e4))) % list.length], p = g.createPattern(im, 'repeat');
            if (p) { const kk = (t === 'forest' ? 46 : 38) / mPerPx / im.naturalWidth; p.setTransform(new DOMMatrix([kk, 0, 0, kk, -ox, -oy])); g.fillStyle = p; trace(a, true); g.fill(); continue; }
          }
        }
        const pat = this.pattern(g, t, mPerPx, ox, oy); if (!pat) continue;
        g.fillStyle = t === 'forest' ? (this.pattern(g, 'scrub', mPerPx, ox, oy) ?? pat) : pat; trace(a, true); g.fill(); if (t === 'forest') { g.fillStyle = 'rgba(88,98,52,0.5)'; g.fill(); }
        g.strokeStyle = 'rgba(30,40,15,0.28)'; g.lineWidth = 1; g.stroke();
      }
      {
        // trees in the parks: painted trees of the city's style, scattered where the parks are (the same places every time), each with its own shadow in the picture
        const ta = atlasArtOf(zones.home, () => this.soon());
        if (ta && ta.trees.length && zoom >= 15 && !(ta.land.land && ta.land.land.length)) {
          for (const a of areas) {
            if (a.kind !== 1) continue;
            const x0 = X(a.minX), x1 = X(a.maxX), y0 = Y(a.maxY), y1 = Y(a.minY);
            if (x1 - x0 < 8 || y1 - y0 < 8) continue;
            const seed = Math.round(a.minX * 1e5) % 9973;
            const n = Math.min(70, Math.floor(((x1 - x0) * (y1 - y0) * mPerPx * mPerPx) / 140));
            g.save(); trace(a, true); g.clip();
            for (let i = 0; i < n; i++) {
              const tx = x0 + (x1 - x0) * hash(seed + i * 1.7), ty = y0 + (y1 - y0) * hash(seed + i * 3.1 + 0.5);
              const im = ta.trees[Math.floor(hash(seed + i * 5.3) * ta.trees.length) % ta.trees.length], sz = px(5 + 7 * hash(seed + i * 9.1));
              g.drawImage(im, tx - sz / 2, ty - sz / 2, sz, sz * (im.naturalHeight / im.naturalWidth));
            }
            g.restore();
          }
        }
      }
      const water = this.pattern(g, 'deepwater', mPerPx, ox, oy);
      for (const a of areas) {
        if (a.kind !== 5) continue;
        g.fillStyle = water ?? '#1c5f6e'; trace(a, true); g.fill();
        g.strokeStyle = 'rgba(214,232,226,0.55)'; g.lineWidth = Math.max(1, px(1.4)); g.stroke();   // (a pale line of surf along the shore)
      }

      // ---- the streets: a pale kerb, the paving, a dark edge
      g.lineCap = 'round'; g.lineJoin = 'round';
      const road = this.pattern(g, 'road', mPerPx, ox, oy);
      const sorted = [...roads].sort((a, c) => c.kind - a.kind);
      const rart = atlasArtOf(zones.home, () => this.soon())?.roads;
      if (rart && rart['straight-road'] && rart['straight-road'].length) {
        // the painted road pieces: a straight piece repeated along each road (and turned to follow each stretch of it), a junction piece laid at each crossing, turned to its roads
        const GROUPS: Record<number, string> = { 1: 'straight-great', 2: 'straight-great', 3: 'straight-road', 4: 'straight-road' };
        const PW: Record<string, number> = { 'straight-great': 14, 'straight-road': 9, 'straight-lane': 5 };
        const pick = (list: HTMLImageElement[], seed: number): HTMLImageElement => list[Math.abs(Math.floor(seed)) % list.length];
        const SIDE = 2.4;   // (metres of verge kept on each side)
        // a piece laid as a round patch with a SOFT edge (so it melts into the road round it, with no disc showing): drawn on a spare canvas, its edge faded, then laid on the map
        const spare = document.createElement('canvas'), sg = spare.getContext('2d') as CanvasRenderingContext2D;
        const stamp = (im: HTMLImageElement, cx: number, cy: number, rot: number, tw: number, th: number, rad: number, warm: boolean): void => {
          const D = Math.ceil(rad * 2) + 2; if (D < 4 || D > 1400) return;
          if (spare.width !== D || spare.height !== D) { spare.width = D; spare.height = D; } else sg.clearRect(0, 0, D, D);
          sg.save(); sg.translate(D / 2, D / 2); sg.rotate(rot); sg.filter = warm ? 'sepia(0.45) saturate(1.1) brightness(0.97)' : 'none'; sg.drawImage(im, -tw / 2, -th / 2, tw, th); sg.restore(); sg.filter = 'none';
          sg.globalCompositeOperation = 'destination-in';
          const gr = sg.createRadialGradient(D / 2, D / 2, rad * 0.45, D / 2, D / 2, rad); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
          sg.fillStyle = gr; sg.fillRect(0, 0, D, D); sg.globalCompositeOperation = 'source-over';
          g.drawImage(spare, cx - D / 2, cy - D / 2);
        };
        for (const r of sorted) {
          const grp = GROUPS[r.kind] ?? 'straight-lane', wm = WIDTH_M[r.kind];
          // a mix of plain roads, roads with a few trees here and there, and tree-lined avenues, chosen road by road
          const roll = Math.abs(Math.round(r.xs[0] * 1e5) + Math.round(r.ys[0] * 1e5)) % 100;
          const pool = (grp === 'straight-road' ? (roll < 52 ? [grp] : roll < 80 ? [grp + '-sparse'] : [grp + '-avenue']) : grp === 'straight-great' ? (roll < 55 ? [grp] : [grp + '-avenue']) : (roll < 68 ? [grp] : [grp + '-sparse']));
          const list = (rart[pool[0]] && rart[pool[0]].length ? rart[pool[0]] : rart[grp]) ?? rart['straight-road'];
          const sc = wm / PW[grp];                                  // (metres of the piece's picture per metre of the road's width)
          const tw = px(24 * sc), clipW = px(wm + 2 * SIDE);        // (the picture's width on the screen, and how much of it is used)
          for (let i = 0; i + 1 < r.xs.length; i++) {
            const x0 = X(r.xs[i]), y0 = Y(r.ys[i]), x1 = X(r.xs[i + 1]), y1 = Y(r.ys[i + 1]), len = Math.hypot(x1 - x0, y1 - y0);
            if (len < 0.5) continue;
            const ang = Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2;
            const im = pick(list, Math.round(r.xs[0] * 1e4) + r.kind), th = (im.naturalHeight / im.naturalWidth) * tw;
            g.save(); g.translate(x0, y0); g.rotate(ang);
            g.beginPath(); g.rect(-clipW / 2, -px(0.6), clipW, len + px(1.2)); g.clip();
            for (let t = -((i * 37) % 7) * 0.1 * th; t < len; t += th) g.drawImage(im, -tw / 2, t, tw, th + 1);
            g.restore();
            // the bend: a round patch of the same piece at the joint, so the two stretches meet without a wedge
            if (i > 0 && len > px(2.5)) {
              const pa = Math.atan2(y0 - Y(r.ys[i - 1]), x0 - X(r.xs[i - 1])) - Math.PI / 2, turn = Math.abs(((ang - pa + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
              if (turn > 0.45) stamp(im, x0, y0, ang, tw, th, clipW * 0.62, false);   // (only at a real bend)
            }
          }
        }
        // the junctions
        {
          const key = (x: number, y: number): string => Math.round(x * 1e5) + ',' + Math.round(y * 1e5);
          const at = new Map<string, { x: number; y: number; w: number; legs: { dx: number; dy: number }[] }>();
          for (const r of sorted) {
            if (r.kind > 4) continue;
            const n = r.xs.length;
            for (let i = 0; i < n; i++) {
              const k = key(r.xs[i], r.ys[i]);
              let j = at.get(k); if (!j) { j = { x: X(r.xs[i]), y: Y(r.ys[i]), w: 0, legs: [] }; at.set(k, j); }
              j.w = Math.max(j.w, WIDTH_M[r.kind]);
              for (const q of [i - 1, i + 1]) if (q >= 0 && q < n) { const dx = X(r.xs[q]) - j.x, dy = Y(r.ys[q]) - j.y, L = Math.hypot(dx, dy); if (L > 0.5) j.legs.push({ dx: dx / L, dy: dy / L }); }
            }
          }
          for (const j of at.values()) {
            if (j.legs.length < 3) continue;
            const four = j.legs.length >= 4, list = four ? rart['cross'] : rart['tee'];
            if (!list || !list.length) continue;
            const im = pick(list, Math.round(j.x + j.y)), sc = j.w / 9, tw = px(24 * sc), rad = px(j.w / 2 + SIDE + 1);
            let theta = 0;
            if (four) theta = Math.atan2(j.legs[0].dy, j.legs[0].dx) + Math.PI / 2;
            else {
              // the leg that stands off from the other two (the stem of the T) points up in the piece
              let stem = j.legs[0], most = -1;
              for (const l of j.legs) { let m = 0; for (const o of j.legs) if (o !== l) m += 1 - (l.dx * o.dx + l.dy * o.dy); if (m > most) { most = m; stem = l; } }
              theta = Math.atan2(stem.dx, -stem.dy);
            }
            stamp(im, j.x, j.y, theta, tw, tw, rad * 1.15, true);
          }
        }
      } else {
      // a path of this world: a verge of trodden earth and grass along each side (no kerb, no pavement), then the way itself in the style's own road texture (cobbles, packed earth, stones), the big roads wider and the lanes narrow
      const verge = (r: Shape): number => (r.kind <= 4 ? 2.2 : 1.2);   // (metres each side)
      for (const r of sorted) { const wpx = Math.max(1.6, px(WIDTH_M[r.kind])); g.strokeStyle = 'rgba(70,56,34,0.35)'; g.lineWidth = wpx + px(2 * verge(r) + 1.2); trace(r, false); g.stroke(); }
      for (const r of sorted) { const wpx = Math.max(1.6, px(WIDTH_M[r.kind])); g.strokeStyle = 'rgba(112,96,62,0.55)'; g.lineWidth = wpx + px(2 * verge(r) * 0.55); trace(r, false); g.stroke(); }
      for (const r of sorted) { const wpx = Math.max(1.6, px(WIDTH_M[r.kind])); g.strokeStyle = '#8c7959'; g.lineWidth = wpx; trace(r, false); g.stroke(); }
      if (road) { g.globalAlpha = 0.96; for (const r of sorted) { const wpx = Math.max(1.4, px(WIDTH_M[r.kind])); g.strokeStyle = road; g.lineWidth = wpx; trace(r, false); g.stroke(); } g.globalAlpha = 1; }
      // worn by use: a paler trodden middle on the roads people and carts take
      if (zoom >= 16) for (const r of sorted) { if (r.kind > 4) continue; g.strokeStyle = 'rgba(206,188,148,0.14)'; g.lineWidth = Math.max(1, px(WIDTH_M[r.kind] * 0.35)); trace(r, false); g.stroke(); }

      // (3) the junctions: where three or more streets meet the paving is made whole (a round patch over the seams)
      {
        const key = (x: number, y: number): string => Math.round(x * 1e5) + ',' + Math.round(y * 1e5);
        const at = new Map<string, { x: number; y: number; w: number; legs: { dx: number; dy: number; kind: number }[] }>();
        for (const r of sorted) {
          if (r.kind > 4) continue;
          const n = r.xs.length;
          for (let i = 0; i < n; i++) {
            const k = key(r.xs[i], r.ys[i]);
            let j = at.get(k); if (!j) { j = { x: X(r.xs[i]), y: Y(r.ys[i]), w: 0, legs: [] }; at.set(k, j); }
            j.w = Math.max(j.w, WIDTH_M[r.kind]);
            for (const q of [i - 1, i + 1]) if (q >= 0 && q < n) { const dx = X(r.xs[q]) - j.x, dy = Y(r.ys[q]) - j.y, L = Math.hypot(dx, dy); if (L > 0.5) j.legs.push({ dx: dx / L, dy: dy / L, kind: r.kind }); }
          }
        }
        for (const j of at.values()) {
          if (j.legs.length < 3) continue;
          g.fillStyle = '#8c7959'; g.beginPath(); g.arc(j.x, j.y, px(j.w * 0.62), 0, Math.PI * 2); g.fill();
          if (road) { g.globalAlpha = 0.92; g.fillStyle = road; g.fill(); g.globalAlpha = 1; }
        }
      }

      }
      g.restore();
      }
      // ---- the buildings: a shadow cast one way, the walls, and the roof lit from the other side
      if (zoom >= 15) {
        const wallPats = new Map<string, CanvasPattern | null>();
        const roofsOf = (style: string): (CanvasPattern | null)[] => {
          let r = this.roofCache.get(style);
          const set = texturesOf(style, () => this.soon());
          if (!r || r.some((p, i) => !p && set[(['roofA', 'roofB', 'roofC'] as Tex[])[i]])) { this.tex = set; r = [this.pattern(g, 'roofA', mPerPx, ox, oy), this.pattern(g, 'roofB', mPerPx, ox, oy), this.pattern(g, 'roofC', mPerPx, ox, oy)]; this.roofCache.set(style, r); }
          return r;
        };
        type B = { s: Shape; pts: [number, number][]; cy: number; lift: number; id: number };
        const list: B[] = [];
        bldgs.forEach((s, id) => {
          const pts: [number, number][] = []; let cy = 0;
          for (let i = 0; i < s.xs.length; i++) { const x = X(s.xs[i]), y = Y(s.ys[i]); pts.push([x, y]); cy += y; }
          if (pts.length < 3) return;
          const hM = Math.min(70, Math.max(3.5, (s.levels ?? 0) > 0 ? (s.levels as number) * 3.1 : 5 + hash(id) * 3));
          list.push({ s, pts, cy: cy / pts.length, lift: Math.min(px(hM) * 0.55, 60), id });
        });
        list.sort((a, c) => a.cy - c.cy);   // (the northern ones first: the southern ones stand in front)
        const sunX = -0.6, sunY = -0.8;      // the light comes from the north-west: shadows fall to the south-east
        for (const b of list) {
          const { pts, lift } = b;
          // the footprint's own size and its main direction (the longest edge)
          let best = 0, ang = 0, minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, area = 0;
          for (let i = 0; i < pts.length; i++) {
            const p = pts[i], q = pts[(i + 1) % pts.length];
            const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
            if (len > best) { best = len; ang = Math.atan2(q[1] - p[1], q[0] - p[0]); }
            area += p[0] * q[1] - q[0] * p[1];
            if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0]; if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1];
          }
          const areaM = (Math.abs(area) / 2) * mPerPx * mPerPx;
          if (areaM < 8) continue;
          const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
          {
            const bs = styleAt(b.s.ys[0], b.s.xs[0]), pa = atlasArtOf(bs, () => this.soon());
            if (pa && pa.roofs.length) {
              // the shadow, soft and short, falling away from the light
              const off = Math.min(lift * 0.6, 22);
              g.fillStyle = 'rgba(20,12,6,0.30)'; g.beginPath(); pts.forEach(([x, y], i) => { const sx = x - sunX * off, sy = y - sunY * off; if (i === 0) g.moveTo(sx, sy); else g.lineTo(sx, sy); }); g.closePath(); g.fill();
              // a sliver of wall under the roof's lower edge, so it reads as a little building seen from a slight angle (the footprint drawn a little lower, in the wall's dark tone, then the roof over it)
              { const sl = Math.min(Math.max(px(1.6), 2), 7); const gwall = g.createLinearGradient(0, minY, 0, maxY + sl); gwall.addColorStop(0, 'rgb(120,88,62)'); gwall.addColorStop(1, 'rgb(70,50,36)'); g.fillStyle = gwall; g.beginPath(); pts.forEach(([x, y], i) => { if (i === 0) g.moveTo(x, y + sl); else g.lineTo(x, y + sl); }); g.closePath(); g.fill(); }
              // the roof: a painted roof for each rectangle the footprint is made of (one for a plain building, two or three for an L, T or U)
              let rects: { cx: number; cy: number; w: number; h: number }[] | null = zoom >= 16 ? roofPieces(pts, cx, cy, ang) : null;
              if (!rects) {
                const ca = Math.cos(-ang), sa = Math.sin(-ang); let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
                for (const [x, y] of pts) { const rx = (x - cx) * ca - (y - cy) * sa, ry = (x - cx) * sa + (y - cy) * ca; if (rx < x0) x0 = rx; if (rx > x1) x1 = rx; if (ry < y0) y0 = ry; if (ry > y1) y1 = ry; }
                const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, c2 = Math.cos(ang), s2 = Math.sin(ang);
                rects = [{ cx: cx + mx * c2 - my * s2, cy: cy + mx * s2 + my * c2, w: x1 - x0, h: y1 - y0 }];
              }
              g.save(); g.beginPath(); pts.forEach(([x, y], i) => { if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); }); g.closePath(); g.fillStyle = 'rgb(150,112,84)'; g.fill(); g.clip();
              rects.forEach((q, qi) => {
                const im = pa.roofs[Math.floor(hash(b.id * 7.31 + qi * 3.7) * pa.roofs.length) % pa.roofs.length];
                const w = q.w + 1.5, h = q.h + 1.5; if (w < 2 || h < 2) return;
                g.save(); g.translate(q.cx, q.cy); g.rotate(ang); if (hash(b.id * 2.9 + qi) < 0.5) g.scale(-1, 1);
                // (the painted picture, trimmed a little at its edge; its rim is kept the same width however far the middle is stretched)
                const inset = 0.04, IW = im.naturalWidth, IH = im.naturalHeight, sx0 = IW * inset, sy0 = IH * inset, sw = IW * (1 - 2 * inset), sh = IH * (1 - 2 * inset);
                const rim = Math.min(w, h) * 0.5 > 6 ? Math.min(px(0.9), Math.min(w, h) * 0.3) : 0, rs = Math.min(sw, sh) * 0.1;
                if (rim < 2) g.drawImage(im, sx0, sy0, sw, sh, -w / 2, -h / 2, w, h);
                else {
                  const X = [0, rim, w - rim, w], Y = [0, rim, h - rim, h], SX = [sx0, sx0 + rs, sx0 + sw - rs, sx0 + sw], SY = [sy0, sy0 + rs, sy0 + sh - rs, sy0 + sh];
                  for (let r = 0; r < 3; r++) for (let c3 = 0; c3 < 3; c3++) g.drawImage(im, SX[c3], SY[r], SX[c3 + 1] - SX[c3], SY[r + 1] - SY[r], X[c3] - w / 2, Y[r] - h / 2, X[c3 + 1] - X[c3] + 0.6, Y[r + 1] - Y[r] + 0.6);
                }
                g.restore();
              });
              // each building a little different in light, and a fine dark edge where the roof ends
              const tn = hash(b.id * 11.9);
              g.fillStyle = tn < 0.5 ? 'rgba(255,226,170,' + (0.03 + tn * 0.1).toFixed(3) + ')' : 'rgba(40,24,10,' + (0.03 + (tn - 0.5) * 0.14).toFixed(3) + ')'; g.fillRect(minX - 2, minY - 2, maxX - minX + 4, maxY - minY + 4);
              g.restore();
              g.strokeStyle = 'rgba(30,18,8,0.45)'; g.lineWidth = Math.max(0.8, px(0.3)); g.beginPath(); pts.forEach(([x, y], i) => { if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); }); g.closePath(); g.stroke();
              continue;
            }
          }
          // the shadow
          g.fillStyle = 'rgba(25,15,5,0.30)'; g.beginPath(); pts.forEach(([x, y], i) => { const sx = x - sunX * lift * 0.9, sy = y - sunY * lift * 0.9; if (i === 0) g.moveTo(sx, sy); else g.lineTo(sx, sy); }); g.closePath(); g.fill();
          // the walls: each edge that faces the viewer (down the screen), shaded by the way it faces
          const bStyle = styleAt(b.s.ys[0], b.s.xs[0]);
          const WALL = WALLS[bStyle] ?? WALLS.hlaalu, wallGrain = wallPats.get(bStyle) ?? (() => { const p = this.pattern(g, WALL.tex, mPerPx, ox, oy, texturesOf(bStyle, () => this.soon())); const im = texturesOf(bStyle, () => this.soon())[WALL.tex]; if (p && im) p.setTransform(new DOMMatrix([(5 / mPerPx) / im.naturalWidth, 0, 0, (5 / mPerPx) / im.naturalWidth, -ox, -oy])); wallPats.set(bStyle, p); return p; })();
          const signed = area > 0 ? 1 : -1;
          for (let i = 0; i < pts.length; i++) {
            const p = pts[i], q = pts[(i + 1) % pts.length];
            const ex = q[0] - p[0], ey = q[1] - p[1], len = Math.hypot(ex, ey) || 1;
            const nx = (ey * signed) / len, ny = (-ex * signed) / len;   // the edge's outward normal
            if (ny <= 0.02) continue;                                    // faces away from the viewer: hidden behind the roof
            const lit = Math.max(0, Math.min(1, 0.5 + 0.5 * (nx * sunX + ny * sunY) * -1 + 0.1));
            const k = 0.42 + 0.4 * lit;
            const wall = `rgb(${Math.round(WALL.c[0] * k)},${Math.round(WALL.c[1] * k)},${Math.round(WALL.c[2] * k)})`;
            g.fillStyle = wall; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.lineTo(q[0], q[1] - lift); g.lineTo(p[0], p[1] - lift); g.closePath(); g.fill();
            if (wallGrain) { g.save(); g.clip(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.45; g.fillStyle = wallGrain; g.fill(); g.restore(); }
            if (WALL.band) { g.strokeStyle = WALL.band; g.lineWidth = Math.max(0.8, lift * 0.14); g.beginPath(); g.moveTo(p[0], p[1] - lift * 0.18); g.lineTo(q[0], q[1] - lift * 0.18); g.stroke(); }
            g.strokeStyle = 'rgba(40,24,10,0.5)'; g.lineWidth = 0.7; g.stroke();
          }
          // the roof, lifted: its picture turned to run the way the building does, one of three kinds by size and chance
          const tall = (b.s.levels ?? 0) >= 5 || areaM > 900;
          const kind = tall ? 1 : areaM < 220 ? 0 : (hash(b.id * 7.3) < 0.62 ? 0 : hash(b.id * 3.1) < 0.5 ? 2 : 1);
          const pat = roofsOf(bStyle)[kind];
          const rp = pts.map(([x, y]) => [x, y - lift] as [number, number]);
          // each roof has a colour of its own (painted tile, plaster, slate, weathered wood), the painted texture laid over it as grain, large enough to read as tiles or shingles
          const PAINT: [number, number, number][] = kind === 1 ? [[196, 178, 146], [178, 166, 146], [208, 192, 160], [160, 150, 136]] : kind === 2 ? [[122, 92, 66], [104, 84, 66], [138, 108, 78]] : [[178, 92, 58], [194, 108, 66], [160, 80, 52], [206, 126, 84]];
          const avg = averageOf(bStyle, kind);
          const v = 0.82 + 0.36 * hash(b.id * 5.7);
          const base: [number, number, number] = avg ? [Math.min(255, avg[0] * v), Math.min(255, avg[1] * v), Math.min(255, avg[2] * v)].map(Math.round) as [number, number, number] : PAINT[Math.floor(hash(b.id * 5.7) * PAINT.length)];
          g.save();
          g.beginPath(); rp.forEach(([x, y], i) => { if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); }); g.closePath();
          g.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`; g.fill();
          g.clip();
          // the roof's pictures, tone and slopes, for the whole roof or (an L, a T, a block with wings) for each rectangle it is pieced from
          const roofPart = (pcx: number, pcy: number, pa: number): void => {
            if (pat) {
              // a style whose roof pictures are painted as a game aerial (Hlaalu so far) shows the picture itself, each building only warmed or darkened a little; the others keep the faint grain over a flat colour
              const painted = PAINTED_ROOFS.has(bStyle);
              const grain = (METRES[(['roofA', 'roofB', 'roofC'] as Tex[])[kind]] * (painted ? 1.5 : 2.2)) / mPerPx / 512;
              pat.setTransform(new DOMMatrix().translate(pcx, pcy - lift).rotate((pa * 180) / Math.PI).scale(grain).translate(-(hash(b.id) * 256), -(hash(b.id * 1.7) * 256)));
              if (painted) {
                g.globalAlpha = 0.94; g.fillStyle = pat; g.fillRect(minX - 2, minY - lift - 2, maxX - minX + 4, maxY - minY + 4); g.globalAlpha = 1;
                const vv = 0.82 + 0.36 * hash(b.id * 5.7);
                g.fillStyle = vv < 1 ? `rgba(30,14,4,${((1 - vv) * 0.9).toFixed(3)})` : `rgba(255,214,150,${((vv - 1) * 0.7).toFixed(3)})`; g.fillRect(minX - 2, minY - lift - 2, maxX - minX + 4, maxY - minY + 4);
              } else {
                g.globalAlpha = kind === 1 ? 0.28 : 0.42; g.globalCompositeOperation = 'multiply'; g.fillStyle = pat; g.fillRect(minX - 2, minY - lift - 2, maxX - minX + 4, maxY - minY + 4); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
              }
            }
            // a little of each building's own tone
            const tone = hash(b.id * 11.9);
            g.fillStyle = tone < 0.5 ? `rgba(255,214,150,${0.05 + tone * 0.18})` : `rgba(60,30,10,${0.04 + (tone - 0.5) * 0.2})`; g.fillRect(minX - 2, minY - lift - 2, maxX - minX + 4, maxY - minY + 4);
            // the lit slope and the shaded one: the two halves either side of the ridge along the long way of the building
            if (kind !== 1 || !tall) {
              const dx = Math.cos(pa), dy = Math.sin(pa);
              const off = Math.max(maxX - minX, maxY - minY);
              const side = (dx * sunY - dy * sunX) > 0 ? 1 : -1;
              g.save(); g.translate(pcx, pcy - lift); g.rotate(pa);
              g.fillStyle = 'rgba(255,240,200,0.20)'; g.fillRect(-off, side > 0 ? -off : 0, off * 2, off);
              g.fillStyle = 'rgba(30,14,4,0.32)'; g.fillRect(-off, side > 0 ? 0 : -off, off * 2, off);
              g.strokeStyle = 'rgba(255,230,180,0.55)'; g.lineWidth = Math.max(0.8, px(0.35)); g.beginPath(); g.moveTo(-off, 0); g.lineTo(off, 0); g.stroke();
              g.restore();
            } else {
              // a flat roof: a raised parapet round it, and the machinery of a roof (boxes, with their shadows) scattered by chance
              const nBox = Math.min(5, Math.floor(areaM / 220));
              for (let k = 0; k < nBox; k++) { const bx = minX + (maxX - minX) * (0.15 + 0.7 * hash(b.id * 13 + k)), by = minY - lift + (maxY - minY) * (0.15 + 0.7 * hash(b.id * 17 + k * 3)), bw = px(2 + 3 * hash(b.id + k * 5)), bh = px(1.5 + 2 * hash(b.id * 2 + k)); g.fillStyle = 'rgba(30,18,8,0.35)'; g.fillRect(bx + 1.5, by + 1.5, bw, bh); g.fillStyle = 'rgba(224,214,196,0.92)'; g.fillRect(bx, by - bh * 0.3, bw, bh); g.fillStyle = 'rgba(120,108,92,0.9)'; g.fillRect(bx, by + bh * 0.7, bw, bh * 0.3); }
              g.strokeStyle = 'rgba(255,238,200,0.55)'; g.lineWidth = Math.max(1.2, px(0.9)); g.stroke();
              // seams of the roofing laid in strips, and a few weathered patches
              if (zoom >= 16) {
                g.save(); g.translate(cx, cy - lift); g.rotate(ang);
                const span = Math.max(maxX - minX, maxY - minY), step = Math.max(6, px(5.5));
                g.strokeStyle = 'rgba(40,26,12,0.16)'; g.lineWidth = Math.max(0.7, px(0.2));
                for (let t = -span; t <= span; t += step) { g.beginPath(); g.moveTo(t, -span); g.lineTo(t, span); g.stroke(); }
                for (let k = 0; k < 4; k++) { const bx = (hash(b.id * 3 + k) - 0.5) * span, by = (hash(b.id * 5 + k) - 0.5) * span, rr = px(2 + 5 * hash(b.id * 7 + k)); g.fillStyle = hash(b.id + k) < 0.5 ? 'rgba(50,36,22,0.13)' : 'rgba(255,240,210,0.10)'; g.beginPath(); g.ellipse(bx, by, rr, rr * 0.7, hash(k) * 3, 0, Math.PI * 2); g.fill(); }
                g.restore();
              }
            }
          };
          const parts = (kind !== 1 || !tall) && zoom >= 16 ? roofPieces(pts, cx, cy, ang) : null;
          if (parts) {
            for (const q of parts) {
              g.save();
              const ca = Math.cos(ang), sa = Math.sin(ang);
              g.beginPath();
              ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).forEach(([u, v], k) => { const lx = (u * q.w) / 2, ly = (v * q.h) / 2, X0 = q.cx + lx * ca - ly * sa, Y0 = q.cy + lx * sa + ly * ca - lift; if (k === 0) g.moveTo(X0, Y0); else g.lineTo(X0, Y0); });
              g.closePath(); g.clip();
              roofPart(q.cx, q.cy, q.h > q.w ? ang + Math.PI / 2 : ang);
              g.restore();
            }
          } else roofPart(cx, cy, ang);
          g.restore();
          // the little things on a roof, here and there by chance: chimneys on the pitched ones; on the flat ones potted plants, cloth canopies, a small garden, a water tank
          if (zoom >= 16 && areaM > 40) {
            const rnd = (k: number): number => hash(b.id * 31.7 + k * 9.13);
            const mx = maxX - minX, my = maxY - minY;
            const inside = (x: number, y: number): boolean => { let c = false; for (let i = 0, j = rp.length - 1; i < rp.length; j = i++) { const [xi, yi] = rp[i], [xj, yj] = rp[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
            /** A spot well inside the roof, or null. */
            const spot = (k: number, margin: number): [number, number] | null => { for (let t = 0; t < 6; t++) { const x = minX + mx * (0.12 + 0.76 * rnd(k + t * 1.7)), y = minY - lift + my * (0.12 + 0.76 * rnd(k + t * 2.9 + 0.5)); if (inside(x, y) && inside(x + margin, y) && inside(x - margin, y) && inside(x, y + margin) && inside(x, y - margin)) return [x, y]; } return null; };
            const drop = (x: number, y: number, rr: number): void => { g.fillStyle = 'rgba(25,15,5,0.32)'; g.beginPath(); g.ellipse(x + rr * 0.7, y + rr * 0.8, rr, rr * 0.8, 0, 0, Math.PI * 2); g.fill(); };
            if (kind !== 1) {
              // chimneys: a stone stack with its shadow and a dark flue
              const nCh = areaM > 160 ? (rnd(1) < 0.6 ? 3 : 2) : rnd(2) < 0.85 ? 1 : 0;
              for (let k = 0; k < nCh; k++) {
                const p = spot(40 + k * 7, px(1.4)); if (!p) continue;
                const cw = Math.max(3.4, px(1.6)), hh = Math.max(4, px(3.4));
                g.fillStyle = 'rgba(25,15,5,0.34)'; g.beginPath(); g.moveTo(p[0] - cw / 2, p[1]); g.lineTo(p[0] + cw / 2, p[1]); g.lineTo(p[0] + cw / 2 + hh * 0.8, p[1] + hh * 0.9); g.lineTo(p[0] - cw / 2 + hh * 0.8, p[1] + hh * 0.9); g.closePath(); g.fill();
                g.fillStyle = 'rgb(112,92,78)'; g.fillRect(p[0] - cw / 2, p[1] - hh, cw, hh);
                g.fillStyle = 'rgb(150,128,108)'; g.fillRect(p[0] - cw / 2, p[1] - hh - cw * 0.55, cw, cw * 0.55);
                g.fillStyle = 'rgb(38,26,20)'; g.fillRect(p[0] - cw * 0.3, p[1] - hh - cw * 0.45, cw * 0.6, cw * 0.32);
                g.strokeStyle = 'rgba(30,18,8,0.7)'; g.lineWidth = 0.6; g.strokeRect(p[0] - cw / 2, p[1] - hh - cw * 0.55, cw, hh + cw * 0.55);
              }
            } else {
              // a canopy of striped cloth on poles
              const CLOTH: [string, string][] = [['#b3342b', '#efe3c8'], ['#d99a2b', '#efe3c8'], ['#2f7f86', '#efe3c8'], ['#5b3b82', '#e8d9a8'], ['#3c6e3a', '#efe3c8']];
              if (areaM > 60 && rnd(3) < 0.75) {
                const p = spot(60, px(5));
                if (p) {
                  const cwid = px(6 + 5 * rnd(4)), chei = px(4.5 + 3 * rnd(5)), cl = CLOTH[Math.floor(rnd(6) * CLOTH.length)];
                  g.save(); g.translate(p[0], p[1]); g.rotate(ang);
                  g.fillStyle = 'rgba(25,15,5,0.34)'; g.fillRect(-cwid / 2 + 3, -chei / 2 + 4, cwid, chei);
                  const n = Math.max(4, Math.round(cwid / Math.max(2.5, px(0.7))));
                  for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? cl[1] : cl[0]; g.fillRect(-cwid / 2 + (cwid / n) * i, -chei / 2, cwid / n + 0.5, chei); }
                  g.fillStyle = 'rgba(255,240,200,0.16)'; g.fillRect(-cwid / 2, -chei / 2, cwid, chei / 2);
                  g.strokeStyle = 'rgba(40,20,10,0.65)'; g.lineWidth = 0.8; g.strokeRect(-cwid / 2, -chei / 2, cwid, chei);
                  g.restore();
                }
              }
              // potted plants, singly or in a cluster
              if (rnd(7) < 0.92) {
                const c0 = spot(80, px(3)); const nP = 3 + Math.floor(rnd(8) * 5);
                if (c0) for (let k = 0; k < nP; k++) {
                  const x = c0[0] + (rnd(90 + k) - 0.5) * px(7), y = c0[1] + (rnd(95 + k) - 0.5) * px(7);
                  if (!inside(x, y)) continue;
                  const rr = Math.max(1.6, px(1 + 0.8 * rnd(100 + k)));
                  drop(x, y, rr * 1.1);
                  g.fillStyle = 'rgb(168,86,52)'; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
                  g.fillStyle = rnd(105 + k) < 0.7 ? 'rgb(66,120,50)' : 'rgb(92,140,60)'; g.beginPath(); g.arc(x - rr * 0.1, y - rr * 0.25, rr * 0.82, 0, Math.PI * 2); g.fill();
                  g.fillStyle = 'rgba(200,230,140,0.55)'; g.beginPath(); g.arc(x - rr * 0.35, y - rr * 0.55, rr * 0.3, 0, Math.PI * 2); g.fill();
                  if (rnd(110 + k) < 0.35) { g.fillStyle = ['#d8473a', '#f1c84b', '#e68fb5'][Math.floor(rnd(115 + k) * 3)]; g.beginPath(); g.arc(x + rr * 0.2, y - rr * 0.3, rr * 0.22, 0, Math.PI * 2); g.fill(); }
                }
              }
              // a small roof garden: beds of green with a path of pale stone
              if (areaM > 120 && rnd(9) < 0.4) {
                const p = spot(120, px(3));
                if (p) { const gw = px(8), gh = px(5.5); g.save(); g.translate(p[0], p[1]); g.rotate(ang); g.fillStyle = 'rgb(98,76,52)'; g.fillRect(-gw / 2, -gh / 2, gw, gh); for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? 'rgb(86,134,58)' : 'rgb(110,150,64)'; g.beginPath(); g.arc(-gw / 2 + gw * (0.12 + 0.19 * i), (i % 2 ? -1 : 1) * gh * 0.18, gh * 0.22, 0, Math.PI * 2); g.fill(); } g.strokeStyle = 'rgba(40,24,10,0.6)'; g.lineWidth = 0.8; g.strokeRect(-gw / 2, -gh / 2, gw, gh); g.restore(); }
              }
              // a water tank
              if (areaM > 160 && rnd(11) < 0.5) {
                const p = spot(140, px(2.4));
                if (p) { const rr = Math.max(4, px(2.6)); drop(p[0], p[1], rr); g.fillStyle = 'rgb(130,104,76)'; g.beginPath(); g.arc(p[0], p[1], rr, 0, Math.PI * 2); g.fill(); g.strokeStyle = 'rgba(40,22,8,0.7)'; g.lineWidth = 0.8; g.stroke(); g.fillStyle = 'rgb(168,140,104)'; g.beginPath(); g.arc(p[0] - rr * 0.1, p[1] - rr * 0.1, rr * 0.8, 0, Math.PI * 2); g.fill(); g.strokeStyle = 'rgba(60,40,20,0.5)'; g.beginPath(); g.arc(p[0] - rr * 0.1, p[1] - rr * 0.1, rr * 0.45, 0, Math.PI * 2); g.stroke(); }
              }
            }
          }
          g.strokeStyle = 'rgba(38,20,8,0.7)'; g.lineWidth = 0.9; g.beginPath(); rp.forEach(([x, y], i) => { if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); }); g.closePath(); g.stroke();
        }
      }
      {
        const hs = worldHold.style;
        if (hs) {
          g.save(); g.fillStyle = 'rgba(6,8,12,0.5)'; g.beginPath();
          const squares = zones.squares ?? [];
          if (squares.length) {   // by the city's squares; a square cut out of the veil is traced the other way round
            const box = (h: Hood, hole: boolean): void => { const x0 = X(h.west), x1 = X(h.east), y0 = Y(h.north), y1 = Y(h.south); g.moveTo(x0, y0); if (hole) { g.lineTo(x0, y1); g.lineTo(x1, y1); g.lineTo(x1, y0); } else { g.lineTo(x1, y0); g.lineTo(x1, y1); g.lineTo(x0, y1); } g.closePath(); };
            if (zones.home === hs) { for (const h of squares) if (h.style && h.style !== hs) box(h, false); }
            else { g.rect(0, 0, w, h); for (const sq of squares) if (sq.style === hs) box(sq, true); }
            g.fill('nonzero');
          }
          else if (zones.home === hs) { for (const z of zones.circles) { if (z.style === hs) continue; g.moveTo(X(z.lng) + z.r / mPerPx, Y(z.lat)); g.arc(X(z.lng), Y(z.lat), z.r / mPerPx, 0, Math.PI * 2); } g.fill(); }
          else { g.rect(0, 0, w, h); for (const z of zones.circles) { if (z.style !== hs) continue; g.moveTo(X(z.lng) + z.r / mPerPx, Y(z.lat)); g.arc(X(z.lng), Y(z.lat), z.r / mPerPx, 0, Math.PI * 2, true); } g.fill('nonzero'); }
          g.restore();
        }
      }
      // the light at the edge of the canvas, so the layer is never an obvious box
    }
  };
}
