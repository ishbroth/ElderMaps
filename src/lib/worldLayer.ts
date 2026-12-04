// The Town Atlas map drawn as a painted world, from open map data and painted textures: the ground and its water, parks and woods, the streets, and every building as a house with walls, a shadow and a roof
// that is lit from one side (a ridge, a lit slope and a shaded one), the roofs turned to run the way their buildings do. One canvas on the map, painted when the map has come to rest and again while it is dragged
// (so the painting never lags behind the map), from a file prepared for the metro (public/data/world/<id>.json, see _tools/build-world-pack.mjs) and the textures of its style (public/ground/<style>/).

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

const mpp = (lat: number, zoom: number): number => (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom;
const worldX = (lng: number, zoom: number): number => ((lng + 180) / 360) * 256 * 2 ** zoom;
const worldY = (lat: number, zoom: number): number => { const s = Math.sin((lat * Math.PI) / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256 * 2 ** zoom; };
const hash = (n: number): number => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const WIDTH_M = [0, 15, 12, 9.5, 7.5, 6, 3.4, 1.8];
const classesAt = (z: number): number => (z < 13 ? 2 : z < 14 ? 3 : z < 15 ? 4 : z < 16 ? 5 : z < 17 ? 6 : 7);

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

    private readonly metroId: string;
    constructor(map: google.maps.Map, metroId: string, style: string) {
      super();
      this.metroId = metroId;
      this.tex = texturesOf(style, () => this.soon());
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
        if (Math.hypot(worldX(c.lng(), at.zoom) - at.x, worldY(c.lat(), at.zoom) - at.y) > at.margin * 0.35) this.paint();
      });
    }

    private pattern(g: CanvasRenderingContext2D, name: Tex, mPerPx: number, ox: number, oy: number): CanvasPattern | null {
      const img = this.tex[name];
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
      const ratio = Math.min(1.5, window.devicePixelRatio || 1);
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
        const earth = this.pattern(lg, 'earth', mPerPx, ox, oy), scrub = this.pattern(lg, 'scrub', mPerPx, ox, oy);
        lg.fillStyle = earth ?? '#b8985f'; lg.fillRect(0, 0, w, h);
        if (scrub) { lg.globalAlpha = 0.5; lg.fillStyle = scrub; lg.fillRect(0, 0, w, h); lg.globalAlpha = 1; }
        lg.globalCompositeOperation = 'destination-in';
        lg.imageSmoothingEnabled = true; lg.drawImage(m, 0, 0, w, h);
        g.drawImage(land, 0, 0);
      }
      // ---- the land kinds (parks, woods, sand, scrub, lots), then the water
      const KIND_TEX: Record<number, Tex> = { 1: 'grass', 2: 'forest', 3: 'sand', 4: 'scrub', 6: 'plaza', 7: 'lot', 8: 'grass', 9: 'grass' };
      for (const a of areas) {
        if (a.kind === 5 || a.kind === 6) continue;
        const t = KIND_TEX[a.kind]; if (!t) continue;
        const pat = this.pattern(g, t, mPerPx, ox, oy); if (!pat) continue;
        g.fillStyle = t === 'forest' ? (this.pattern(g, 'scrub', mPerPx, ox, oy) ?? pat) : pat; trace(a, true); g.fill(); if (t === 'forest') { g.fillStyle = 'rgba(88,98,52,0.5)'; g.fill(); }
        g.strokeStyle = 'rgba(30,40,15,0.28)'; g.lineWidth = 1; g.stroke();
      }
      const water = this.pattern(g, 'deepwater', mPerPx, ox, oy);
      for (const a of areas) {
        if (a.kind !== 5) continue;
        g.fillStyle = water ?? '#1c5f6e'; trace(a, true); g.fill();
        g.strokeStyle = 'rgba(214,232,226,0.55)'; g.lineWidth = Math.max(1, px(1.4)); g.stroke();   // (a pale line of surf along the shore)
      }

      // ---- the streets: a pale kerb, the paving, a dark edge
      g.lineCap = 'round'; g.lineJoin = 'round';
      const road = this.pattern(g, 'road', mPerPx, ox, oy), walk = this.pattern(g, 'plaza', mPerPx, ox, oy);
      const sorted = [...roads].sort((a, c) => c.kind - a.kind);
      for (const r of sorted) { const wpx = Math.max(1.6, px(WIDTH_M[r.kind])); g.strokeStyle = 'rgba(44,30,16,0.65)'; g.lineWidth = wpx + px(3.4); trace(r, false); g.stroke(); }
      for (const r of sorted) { const wpx = Math.max(1.6, px(WIDTH_M[r.kind])); g.strokeStyle = walk ?? '#d8c9a8'; g.lineWidth = wpx + px(2.6); trace(r, false); g.stroke(); }
      for (const r of sorted) { const wpx = Math.max(1.4, px(WIDTH_M[r.kind])); g.strokeStyle = road ?? '#8f7d63'; g.lineWidth = wpx; trace(r, false); g.stroke(); }
      if (zoom >= 17) for (const r of sorted) if (r.kind <= 4) { g.strokeStyle = 'rgba(40,28,14,0.35)'; g.lineWidth = Math.max(0.6, px(0.18)); g.setLineDash([px(2.2), px(3)]); trace(r, false); g.stroke(); g.setLineDash([]); }

      // ---- the buildings: a shadow cast one way, the walls, and the roof lit from the other side
      if (zoom >= 15) {
        const roofs: (CanvasPattern | null)[] = [this.pattern(g, 'roofA', mPerPx, ox, oy), this.pattern(g, 'roofB', mPerPx, ox, oy), this.pattern(g, 'roofC', mPerPx, ox, oy)];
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
          // the shadow
          g.fillStyle = 'rgba(25,15,5,0.30)'; g.beginPath(); pts.forEach(([x, y], i) => { const sx = x - sunX * lift * 0.9, sy = y - sunY * lift * 0.9; if (i === 0) g.moveTo(sx, sy); else g.lineTo(sx, sy); }); g.closePath(); g.fill();
          // the walls: each edge that faces the viewer (down the screen), shaded by the way it faces
          const signed = area > 0 ? 1 : -1;
          for (let i = 0; i < pts.length; i++) {
            const p = pts[i], q = pts[(i + 1) % pts.length];
            const ex = q[0] - p[0], ey = q[1] - p[1], len = Math.hypot(ex, ey) || 1;
            const nx = (ey * signed) / len, ny = (-ex * signed) / len;   // the edge's outward normal
            if (ny <= 0.02) continue;                                    // faces away from the viewer: hidden behind the roof
            const lit = Math.max(0, Math.min(1, 0.5 + 0.5 * (nx * sunX + ny * sunY) * -1 + 0.1));
            const k = 0.42 + 0.4 * lit;
            const wall = `rgb(${Math.round(206 * k)},${Math.round(176 * k)},${Math.round(132 * k)})`;
            g.fillStyle = wall; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.lineTo(q[0], q[1] - lift); g.lineTo(p[0], p[1] - lift); g.closePath(); g.fill();
            g.strokeStyle = 'rgba(40,24,10,0.5)'; g.lineWidth = 0.7; g.stroke();
          }
          // the roof, lifted: its picture turned to run the way the building does, one of three kinds by size and chance
          const tall = (b.s.levels ?? 0) >= 5 || areaM > 900;
          const kind = tall ? 1 : areaM < 220 ? 0 : (hash(b.id * 7.3) < 0.62 ? 0 : hash(b.id * 3.1) < 0.5 ? 2 : 1);
          const pat = roofs[kind];
          const rp = pts.map(([x, y]) => [x, y - lift] as [number, number]);
          // each roof has a colour of its own (painted tile, plaster, slate, weathered wood), the painted texture laid over it as grain, large enough to read as tiles or shingles
          const PAINT: [number, number, number][] = kind === 1 ? [[196, 178, 146], [178, 166, 146], [208, 192, 160], [160, 150, 136]] : kind === 2 ? [[122, 92, 66], [104, 84, 66], [138, 108, 78]] : [[178, 92, 58], [194, 108, 66], [160, 80, 52], [206, 126, 84]];
          const base = PAINT[Math.floor(hash(b.id * 5.7) * PAINT.length)];
          g.save();
          g.beginPath(); rp.forEach(([x, y], i) => { if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); }); g.closePath();
          g.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`; g.fill();
          g.clip();
          if (pat) {
            const grain = (METRES[(['roofA', 'roofB', 'roofC'] as Tex[])[kind]] * 2.2) / mPerPx / (this.tex.roofA?.naturalWidth ?? 512);
            pat.setTransform(new DOMMatrix().translate(cx, cy - lift).rotate((ang * 180) / Math.PI).scale(grain).translate(-(hash(b.id) * 256), -(hash(b.id * 1.7) * 256)));
            g.globalAlpha = kind === 1 ? 0.28 : 0.42; g.globalCompositeOperation = 'multiply'; g.fillStyle = pat; g.fillRect(minX - 2, minY - lift - 2, maxX - minX + 4, maxY - minY + 4); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
          }
          // a little of each building's own tone
          const tone = hash(b.id * 11.9);
          g.fillStyle = tone < 0.5 ? `rgba(255,214,150,${0.05 + tone * 0.18})` : `rgba(60,30,10,${0.04 + (tone - 0.5) * 0.2})`; g.fillRect(minX - 2, minY - lift - 2, maxX - minX + 4, maxY - minY + 4);
          // the lit slope and the shaded one: the two halves either side of the ridge along the long way of the building
          if (kind !== 1 || !tall) {
            const dx = Math.cos(ang), dy = Math.sin(ang);
            const off = Math.max(maxX - minX, maxY - minY);
            const side = (dx * sunY - dy * sunX) > 0 ? 1 : -1;
            g.save(); g.translate(cx, cy - lift); g.rotate(ang);
            g.fillStyle = 'rgba(255,240,200,0.20)'; g.fillRect(-off, side > 0 ? -off : 0, off * 2, off);
            g.fillStyle = 'rgba(30,14,4,0.32)'; g.fillRect(-off, side > 0 ? 0 : -off, off * 2, off);
            g.strokeStyle = 'rgba(255,230,180,0.55)'; g.lineWidth = Math.max(0.8, px(0.35)); g.beginPath(); g.moveTo(-off, 0); g.lineTo(off, 0); g.stroke();
            g.restore();
          } else {
            // a flat roof: a raised parapet round it, and the machinery of a roof (boxes, with their shadows) scattered by chance
            const nBox = Math.min(7, Math.floor(areaM / 140));
            for (let k = 0; k < nBox; k++) { const bx = minX + (maxX - minX) * (0.15 + 0.7 * hash(b.id * 13 + k)), by = minY - lift + (maxY - minY) * (0.15 + 0.7 * hash(b.id * 17 + k * 3)), bw = px(2 + 3 * hash(b.id + k * 5)), bh = px(1.5 + 2 * hash(b.id * 2 + k)); g.fillStyle = 'rgba(30,18,8,0.35)'; g.fillRect(bx + 1.5, by + 1.5, bw, bh); g.fillStyle = 'rgba(224,214,196,0.92)'; g.fillRect(bx, by - bh * 0.3, bw, bh); g.fillStyle = 'rgba(120,108,92,0.9)'; g.fillRect(bx, by + bh * 0.7, bw, bh * 0.3); }
            g.strokeStyle = 'rgba(255,238,200,0.55)'; g.lineWidth = Math.max(1.2, px(0.9)); g.stroke();
          }
          g.restore();
          g.strokeStyle = 'rgba(38,20,8,0.7)'; g.lineWidth = 0.9; g.beginPath(); rp.forEach(([x, y], i) => { if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); }); g.closePath(); g.stroke();
        }
      }
      // the light at the edge of the canvas, so the layer is never an obvious box
    }
  };
}
