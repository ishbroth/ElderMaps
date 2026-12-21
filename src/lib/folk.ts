// The little folk of a Gazetteer: while a neighbourhood's picture is showing and the map is close in, a few dozen small people of the district's own peoples walk its real streets, stop to stand and talk,
// stop at a stall or a doorway, and go on. They are the wards of the building game (public/wards: the same painted figures, shrunk), drawn on one canvas laid over the map: nothing is added to the map's own
// objects, and nothing runs when the picture is not showing.
//
// Where they may walk: the streets and footways of the neighbourhood (a small file kept beside its picture in the bucket, gazetteer/<dir>/folk.json, made by _tools/build-folk-paths.mjs).

import type { Hood } from './atlasTiles';
import { gazetteerStore } from './atlasTiles';

const BASE = import.meta.env.BASE_URL;
const UNIT = 1e5;
/** The people each district style is home to (its own first), and the others met there now and then. */
const PEOPLE: Record<string, string[]> = {
  imperial: ['aurelian'], nordic: ['frostkin'], breton: ['highmarcher'], redguard: ['sunblade'], orcish: ['tuskborn'], argonian: ['scalekin'], khajiit: ['maned'], bosmer: ['greenkin'], altmer: ['gilded'],
  telvanni: ['emberkin'], velothi: ['emberkin'], hlaalu: ['emberkin', 'aurelian'], redoran: ['emberkin'], oblivion: ['emberkin', 'tuskborn'], dwarven: ['gilded', 'aurelian'],
};
const ALL_PEOPLE = ['aurelian', 'frostkin', 'highmarcher', 'sunblade', 'maned', 'scalekin', 'emberkin', 'gilded', 'greenkin', 'tuskborn'];   // (the other 30% of any crowd: every people of the realm)
type Pose = 'stand' | 'walk1' | 'walk2' | 'work';

/** Where a building's body hides a person (see _tools/build-folk-hide.mjs): a small grey picture over the neighbourhood, white = hidden. */
interface Hide { w: number; h: number; d: Uint8ClampedArray }
interface Net { o: [number, number]; lat: Float64Array; lng: Float64Array; adj: number[][]; bounds: [number, number, number, number]; style: string; hide: Hide | null }
interface Walker { net: Net; at: number; to: number; t: number; speed: number; kind: string; mode: 'walk' | 'stand' | 'work'; until: number; face: 1 | -1; phase: number }

const km = (aLat: number, aLng: number, bLat: number, bLng: number): number => {
  const r = Math.PI / 180, dLat = (bLat - aLat) * r, dLng = (bLng - aLng) * r;
  return 12742 * Math.asin(Math.sqrt(Math.sin(dLat / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(dLng / 2) ** 2));
};

async function loadNet(h: Hood): Promise<Net | null> {
  try {
    const r = await fetch(`${gazetteerStore}${h.dir}/folk.json`);
    if (!r.ok) return null;
    const j = (await r.json()) as { o: [number, number]; roads: number[][] };
    const keyOf = new Map<string, number>(), lat: number[] = [], lng: number[] = [], adj: number[][] = [];
    const node = (x: number, y: number): number => {
      const k = `${Math.round(x / 3)}:${Math.round(y / 3)}`; let i = keyOf.get(k);
      if (i === undefined) { i = lat.length; keyOf.set(k, i); lat.push((j.o[0] + y) / UNIT); lng.push((j.o[1] + x) / UNIT); adj.push([]); }
      return i;
    };
    for (const road of j.roads) {
      let x = road[0], y = road[1], prev = node(x, y);
      for (let k = 2; k + 1 < road.length; k += 2) {
        x += road[k]; y += road[k + 1]; const cur = node(x, y);
        if (cur !== prev) { if (!adj[prev].includes(cur)) adj[prev].push(cur); if (!adj[cur].includes(prev)) adj[cur].push(prev); }
        prev = cur;
      }
    }
    let hide: Hide | null = null;
    try { const hr = await fetch(`${gazetteerStore}${h.dir}/hide.png`); if (hr.ok) { const bmp = await createImageBitmap(await hr.blob()); const cv = document.createElement('canvas'); cv.width = bmp.width; cv.height = bmp.height; const cx = cv.getContext('2d', { willReadFrequently: true }); if (cx) { cx.drawImage(bmp, 0, 0); const px = cx.getImageData(0, 0, bmp.width, bmp.height).data, d = new Uint8ClampedArray(bmp.width * bmp.height); for (let i = 0; i < d.length; i++) d[i] = px[i * 4]; hide = { w: bmp.width, h: bmp.height, d }; } } } catch { /* a neighbourhood without the file shows everyone all the time */ }
    return { o: j.o, lat: Float64Array.from(lat), lng: Float64Array.from(lng), adj, bounds: [h.south, h.west, h.north, h.east], style: h.style ?? 'imperial', hide };
  } catch { return null; }
}

const sprites = new Map<string, HTMLImageElement | null>();
function sprite(kind: string, pose: Pose): HTMLImageElement | null {
  const key = `${kind}-${pose}`, have = sprites.get(key);
  if (have !== undefined) return have && have.complete && have.naturalWidth ? have : null;
  sprites.set(key, null);
  const im = new Image(); im.onload = () => sprites.set(key, im); im.src = `${BASE}wards/${key}.webp`;
  return null;
}

export class FolkLayer {
  private cv: HTMLCanvasElement;
  private nets: Net[] = [];
  private folk: Walker[] = [];
  private raf = 0;
  private last = 0;
  private dead = false;
  private map: google.maps.Map;
  private box: HTMLElement;
  constructor(map: google.maps.Map, box: HTMLElement, hoods: Hood[]) {
    this.map = map; this.box = box;
    this.cv = document.createElement('canvas'); this.cv.className = 'em-folk'; this.cv.setAttribute('aria-hidden', 'true');
    this.cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:4;pointer-events:none';
    box.appendChild(this.cv);
    void Promise.all(hoods.filter((h) => h.dir).map(loadNet)).then((n) => { if (!this.dead) { this.nets = n.filter((x): x is Net => !!x); this.raf = requestAnimationFrame(this.frame); } });
  }
  destroy(): void { this.dead = true; cancelAnimationFrame(this.raf); this.cv.remove(); }

  private kindFor(style: string): string {
    const home = PEOPLE[style] ?? PEOPLE.imperial;
    const race = Math.random() < 0.7 ? home[Math.floor(Math.random() * home.length)] : ALL_PEOPLE[Math.floor(Math.random() * ALL_PEOPLE.length)];   // (seven in ten of the district's own people, the rest a mix of all of them: the rule the cities' districts follow)
    return `${race}-${Math.random() < 0.5 ? 'f' : 'm'}`;
  }
  private spawn(view: google.maps.LatLngBounds): void {
    const inView = this.nets.filter((n) => view.intersects({ south: n.bounds[0], west: n.bounds[1], north: n.bounds[2], east: n.bounds[3] }));
    if (!inView.length) return;
    const net = inView[Math.floor(Math.random() * inView.length)];
    for (let tries = 0; tries < 30; tries++) {
      const i = Math.floor(Math.random() * net.lat.length);
      if (!net.adj[i].length || !view.contains({ lat: net.lat[i], lng: net.lng[i] })) continue;
      const to = net.adj[i][Math.floor(Math.random() * net.adj[i].length)];
      this.folk.push({ net, at: i, to, t: Math.random(), speed: 2.4 + Math.random() * 1.4, kind: this.kindFor(net.style), mode: 'walk', until: 0, face: 1, phase: Math.random() * 10 });
      return;
    }
  }
  private step(w: Walker, dt: number, now: number): void {
    const n = w.net;
    if (w.mode !== 'walk') { if (now >= w.until) w.mode = 'walk'; return; }
    const d = km(n.lat[w.at], n.lng[w.at], n.lat[w.to], n.lng[w.to]) * 1000 || 1;
    w.t += (w.speed * dt) / d;
    if (n.lng[w.to] !== n.lng[w.at]) w.face = n.lng[w.to] > n.lng[w.at] ? 1 : -1;
    while (w.t >= 1) {
      w.t -= 1;
      const here = w.to, opts = n.adj[here].filter((k) => k !== w.at);
      const next = opts.length ? opts[Math.floor(Math.random() * opts.length)] : w.at;
      w.at = here; w.to = next;
      // now and then: a word with someone, or a look at a stall or a doorway
      const roll = Math.random();
      if (roll < 0.07) { w.mode = 'stand'; w.until = now + 3 + Math.random() * 7; w.t = 0; return; }
      if (roll < 0.12) { w.mode = 'work'; w.until = now + 5 + Math.random() * 8; w.t = 0; return; }
    }
  }
  private frame = (ms: number): void => {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this.frame);
    const map = this.map, zoom = map.getZoom() ?? 15, proj = map.getProjection(), bounds = map.getBounds();
    const cv = this.cv, W = this.box.clientWidth, H = this.box.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const g = cv.getContext('2d') as CanvasRenderingContext2D;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    if (!proj || !bounds || zoom < 15.6) return;
    const now = ms / 1000, dt = Math.min(0.1, this.last ? now - this.last : 0.016); this.last = now;
    // how many are about: a modest crowd in view
    const sw0 = bounds.getSouthWest(), ne0 = bounds.getNorthEast(), areaM2 = km(sw0.lat(), sw0.lng(), sw0.lat(), ne0.lng()) * km(sw0.lat(), sw0.lng(), ne0.lat(), sw0.lng()) * 1e6;
    const want = Math.max(14, Math.min(46, Math.round(areaM2 / 1400)));   // (about one person to every 1,400 square metres of what is in view, never fewer than 14 at the closest view: a busy street, not a mob)
    const wide = new google.maps.LatLngBounds(
      { lat: bounds.getSouthWest().lat() - (bounds.getNorthEast().lat() - bounds.getSouthWest().lat()) * 0.4, lng: bounds.getSouthWest().lng() - (bounds.getNorthEast().lng() - bounds.getSouthWest().lng()) * 0.4 },
      { lat: bounds.getNorthEast().lat() + (bounds.getNorthEast().lat() - bounds.getSouthWest().lat()) * 0.4, lng: bounds.getNorthEast().lng() + (bounds.getNorthEast().lng() - bounds.getSouthWest().lng()) * 0.4 });
    for (const w of this.folk) this.step(w, dt, now);
    this.folk = this.folk.filter((w) => wide.contains(this.at(w)));
    for (let k = 0; k < 3 && this.folk.length < want; k++) this.spawn(bounds);
    if (this.folk.length > want + 4) { const cc = bounds.getCenter(); this.folk.sort((a, b) => { const pa = this.at(a), pb = this.at(b); return Math.hypot(pa.lat - cc.lat(), pa.lng - cc.lng()) - Math.hypot(pb.lat - cc.lat(), pb.lng - cc.lng()); }); this.folk.length = want + 4; }   // (when too many, the ones farthest from the middle of the view go: whoever is being watched, in the middle, stays)
    const scale = 2 ** zoom, nw = proj.fromLatLngToPoint(new google.maps.LatLng(bounds.getNorthEast().lat(), bounds.getSouthWest().lng()));
    if (!nw) return;
    const mpp = (156543.03392 * Math.cos((bounds.getCenter().lat() * Math.PI) / 180)) / scale;
    const hpx = Math.max(8, Math.min(150, 19 / mpp)),   // (a person is drawn about 19 m tall at the scale of the picture: a dot far out, and near the ward's size at the closest view)
          fade = Math.max(0, Math.min(1, (zoom - 15.6) / 0.6));
    const drawn = this.folk.map((w) => { const p = this.at(w), pt = proj.fromLatLngToPoint(new google.maps.LatLng(p.lat, p.lng)); return pt ? { w, x: (pt.x - nw.x) * scale, y: (pt.y - nw.y) * scale, vis: 1 - this.hidden(w, p) } : null; }).filter((d): d is { w: Walker; x: number; y: number; vis: number } => !!d && d.x > -40 && d.y > -80 && d.x < W + 40 && d.y < H + 80 && d.vis > 0.04);
    drawn.sort((a, b) => a.y - b.y);
    for (const { w, x, y, vis } of drawn) {
      g.globalAlpha = fade * vis;   // (behind a building's body a person fades out, and comes back out of the other side)
      const pose: Pose = w.mode === 'work' ? 'work' : w.mode === 'stand' ? 'stand' : (Math.floor((now + w.phase) * 3.2) % 2 ? 'walk1' : 'walk2');
      const im = sprite(w.kind, pose); if (!im) continue;
      const wpx = hpx * (im.naturalWidth / im.naturalHeight), bob = w.mode === 'walk' ? Math.abs(Math.sin((now + w.phase) * 6.4)) * hpx * 0.02 : 0;
      g.fillStyle = 'rgba(0,0,0,0.28)'; g.beginPath(); g.ellipse(x, y, wpx * 0.32, hpx * 0.06, 0, 0, Math.PI * 2); g.fill();
      g.save(); g.translate(x, y - bob); if (w.face < 0) g.scale(-1, 1); g.drawImage(im, -wpx / 2, -hpx, wpx, hpx); g.restore();
    }
    g.globalAlpha = 1;
  };
  /** How hidden a walker is by the buildings (0 clear .. 1 behind a building's body): read from the neighbourhood's hide picture. */
  private hidden(w: Walker, p: { lat: number; lng: number }): number {
    const n = w.net, hd = n.hide; if (!hd) return 0;
    const [S, W, N, E] = n.bounds, x = Math.floor(((p.lng - W) / (E - W)) * hd.w), y = Math.floor(((N - p.lat) / (N - S)) * hd.h);
    return x < 0 || y < 0 || x >= hd.w || y >= hd.h ? 0 : hd.d[y * hd.w + x] / 255;
  }
  private at(w: Walker): { lat: number; lng: number } {
    const n = w.net, a = w.at, b = w.to;
    return { lat: n.lat[a] + (n.lat[b] - n.lat[a]) * w.t, lng: n.lng[a] + (n.lng[b] - n.lng[a]) * w.t };
  }
}
