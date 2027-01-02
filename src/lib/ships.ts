// The old sailing ships on a Viviograph's open water: where a drawn neighbourhood is largely sea, a few galleons and cogs pass through, coming in out of the mist and going out again (slow loops where the water is shut in), the city's shield on their sails.
// Their courses are made ahead of time (_tools/build-ships.mjs, kept beside the picture as gazetteer/<dir>/ships.json: always clear of shores and bridges); their pictures are public/ships/.
// One canvas over the map, under the little folk; nothing runs where there are no ships.

import type { Hood } from './atlasTiles';
import { gazetteerStore } from './atlasTiles';
import { crestSvg, loadCrests } from './crests';
import { loadWorld, type City } from './world';

const BASE = `${import.meta.env.BASE_URL}ships/`;
/** Cresting waves: one strip of seven frames (public/waves/wave.webp), played where a picture's open sea is (gazetteer/<dir>/sea.png, made by _tools/add-ocean.mjs). */
const WAVE = { src: `${import.meta.env.BASE_URL}waves/wave.webp`, frames: 7, w: 320, h: 140, metres: 60, every: 11, lasts: 3.6 };
interface Swell { lat: number; lng: number; /** where in its turn it starts, 0..1 */ o: number; /** on a river or city lake: a smaller wave */ river?: boolean }
/** The rower's stroke: public/ships/rowboat-row.webp is four frames side by side (catch, drive, finish, recovery), each a little wider than the boat for the reach of the oars. */
const ROW = { w: 272, h: 180, inW: 256, inH: 168, pad: 5.33, seconds: 1.5, ends: [0.24, 0.46, 0.74, 1] };
type View = 'e' | 'se' | 's' | 'ne' | 'n';
type Kind = 'galleon' | 'cog';
/** size of the picture, and where on it the sail that carries the shield is, and how wide the shield */
interface Art { w: number; h: number; sx: number; sy: number; sw: number }
/** The eight headings, clockwise from east: the picture used, and whether it is turned about. */
const HEADINGS: [View, boolean][] = [['e', false], ['se', false], ['s', false], ['se', true], ['e', true], ['ne', true], ['n', false], ['ne', false]];
/** A ship's length in metres as drawn on the map (larger than life, so it reads among buildings drawn as they are). */
const LENGTH: Record<Kind, number> = { galleon: 200, cog: 165 };

interface Course { k: Kind; /** round and round; otherwise from one end to the other */ loop: boolean; /** metres a second */ v: number; /** where on the loop it starts, 0..1 */ o: number; p: [number, number][]; /** one that calls at a dock: the point where she lies, the point she backs out to, and how long she lies there (seconds) */ stop?: number; back?: number; wait?: number }
/** A little boat about the docks: from here to there, seen for a while and gone. */
interface Boat { k: 'rowboat' | 'skiff'; o: number; a: [number, number]; b: [number, number] }
interface Ship { k: Kind; loop: boolean; v: number; o: number; p: [number, number][]; stop?: number; back?: number; wait?: number; /** metres along the loop at each point, and all the way round */ at: number[]; round: number; shield: HTMLImageElement | null; bounds: Hood }

const metres = (a: [number, number], b: [number, number]): number => Math.hypot((b[0] - a[0]) * 111320, (b[1] - a[1]) * 111320 * Math.cos((a[0] * Math.PI) / 180));
const picture = (src: string): Promise<HTMLImageElement | null> => new Promise((done) => { const im = new Image(); im.onload = () => done(im); im.onerror = () => done(null); im.src = src; });

/** The shield of the great city this water belongs to (the nearest one), as a picture. */
async function shieldOf(h: Hood): Promise<HTMLImageElement | null> {
  try {
    const [world] = await Promise.all([loadWorld(), loadCrests()]);
    const at: [number, number] = [(h.south + h.north) / 2, (h.west + h.east) / 2];
    let best: City | null = null, near = Infinity;
    for (const c of world.cities.crest) { const d = metres(at, [c[1], c[2]]); if (d < near) { near = d; best = c; } }
    if (!best) return null;
    let svg = crestSvg(best[0], best[5], true);
    if (!svg.includes('xmlns=')) svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    if (!/<svg[^>]*\swidth=/.test(svg)) svg = svg.replace('<svg', '<svg width="240" height="240"');
    return picture(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
  } catch { return null; }
}

/** The farthest zoom at which there are ships and waves: where a city opens. */
export const SHIPS_FROM = 14;

export class ShipLayer {
  private cv: HTMLCanvasElement;
  private ships: Ship[] = [];
  private boats: Boat[] = [];
  private art: Record<string, Record<View, Art>> = {};
  private pics = new Map<string, HTMLImageElement>();
  /** each picture with its shield painted on, one for each heading */
  private dressed = new Map<string, HTMLCanvasElement>();
  private raf = 0;
  private swells: Swell[] = [];
  private wave: HTMLImageElement | null = null;
  private dead = false;
  /** The farthest zoom at which they are seen (the anthology shows them from farther out). */
  from = SHIPS_FROM;
  private map: google.maps.Map;
  private box: HTMLElement;
  constructor(map: google.maps.Map, box: HTMLElement, hoods: Hood[]) {
    this.map = map; this.box = box;
    this.cv = document.createElement('canvas'); this.cv.className = 'em-ships'; this.cv.setAttribute('aria-hidden', 'true');
    this.cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:3;pointer-events:none';
    box.appendChild(this.cv);
    void this.load(hoods);
  }
  destroy(): void { this.dead = true; cancelAnimationFrame(this.raf); this.cv.remove(); }

  private async load(hoods: Hood[]): Promise<void> {
    const lists = await Promise.all(hoods.filter((h) => h.dir).map(async (h) => {
      try { const r = await fetch(`${gazetteerStore}${h.dir}/ships.json`, { cache: 'no-cache' }); if (!r.ok) return null; const j = (await r.json()) as { ships: Course[]; boats?: Boat[] }; this.boats.push(...(j.boats ?? [])); return { h, ships: j.ships }; } catch { return null; }
    }));
    await Promise.all(hoods.filter((h) => h.dir).map((h) => this.loadSea(h)));
    const found = lists.filter((l): l is { h: Hood; ships: Course[] } => !!l && l.ships.length > 0);
    if (this.swells.length) this.wave = await picture(WAVE.src);
    for (const k of ['rowboat', 'skiff']) if (this.boats.some((q) => q.k === k)) { const im = await picture(`${BASE}${k}.webp`); if (im) this.pics.set(k, im); }
    if (this.pics.has('rowboat')) { const im = await picture(`${BASE}rowboat-row.webp`); if (im) this.pics.set('rowboat-row', im); }
    if (this.dead || (!found.length && !this.swells.length && !this.boats.length)) return;   // (no open water anywhere: the layer does nothing)
    if (!found.length) { this.raf = requestAnimationFrame(this.frame); return; }
    this.art = (await (await fetch(`${BASE}ships.json`)).json()) as Record<string, Record<View, Art>>;
    await Promise.all(Object.entries(this.art).flatMap(([kind, views]) => Object.keys(views).map(async (v) => { const im = await picture(`${BASE}${kind}-${v}.webp`); if (im) this.pics.set(`${kind}-${v}`, im); })));
    for (const { h, ships } of found) {
      const shield = await shieldOf(h);
      for (const c of ships) {
        const at = [0];
        for (let i = 1; i < c.p.length + (c.loop ? 1 : 0); i++) at.push(at[i - 1] + metres(c.p[i - 1], c.p[i % c.p.length]));
        this.ships.push({ ...c, at, round: at[at.length - 1], shield, bounds: h });
      }
    }
    if (!this.dead) this.raf = requestAnimationFrame(this.frame);
  }

  /** Places for waves on a picture's sea: about one in each 100 m square of water that is well off every shore, the same ones every time. */
  private async loadSea(h: Hood): Promise<void> {
    try {
      const r = await fetch(`${gazetteerStore}${h.dir}/swell.png`, { cache: 'no-cache' }); if (!r.ok) return;
      const bmp = await createImageBitmap(await r.blob()), N = 200, cv = document.createElement('canvas'); cv.width = N; cv.height = N;
      const g = cv.getContext('2d', { willReadFrequently: true }); if (!g) return;
      g.drawImage(bmp, 0, 0, N, N); bmp.close(); const d = g.getImageData(0, 0, N, N).data;
      cv.width = 0; cv.height = 0;
      // (the sea is white in the file; rivers and city lakes are a shade darker, and are narrow: their waves are smaller and need less room)
      const wet = (x: number, y: number, least: number): boolean => x >= 0 && y >= 0 && x < N && y < N && d[(y * N + x) * 4] > least;
      for (const [step, least, reach, river] of [[10, 240, 5, false], [6, 200, 2, true]] as const) {   // (ten of the 200 cells of a 2 km square are about 100 m)
        for (let y = 0; y < N; y += step) for (let x = 0; x < N; x += step) {
          const a = Math.abs(Math.sin((h.south + y) * 9131.7 + (h.west + x) * 7717.3) * 43758.5453) % 1, b = (a * 97.13) % 1, c = (a * 53.71) % 1;
          const cx = x + Math.floor(a * step), cy = y + Math.floor(b * step);
          if (river && wet(cx, cy, 240)) continue;   // (open sea has its waves already)
          if (![[0, 0], [reach, 0], [-reach, 0], [0, reach - 1], [0, 1 - reach]].every(([dx, dy]) => wet(cx + dx, cy + dy, least))) continue;
          this.swells.push({ lat: h.north - ((cy + 0.5) / N) * (h.north - h.south), lng: h.west + ((cx + 0.5) / N) * (h.east - h.west), o: c, river });
        }
      }
    } catch { /* a picture without the file has still water */ }
  }

  private dress(s: Ship, heading: number): HTMLCanvasElement | null {
    const key = `${s.bounds.dir}|${s.k}|${heading}`, have = this.dressed.get(key);
    if (have) return have;
    const [view, turned] = HEADINGS[heading], art = this.art[s.k]?.[view], im = this.pics.get(`${s.k}-${view}`);
    if (!art || !im) return null;
    const cv = document.createElement('canvas'); cv.width = art.w; cv.height = art.h;
    const g = cv.getContext('2d'); if (!g) return null;
    g.save(); if (turned) { g.translate(art.w, 0); g.scale(-1, 1); } g.drawImage(im, 0, 0, art.w, art.h); g.restore();
    if (s.shield) {   // (dyed into the canvas: the folds and shading of the sail show through it; the shield itself is never mirrored)
      g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.92;
      const x = turned ? art.w - art.sx : art.sx;
      const sw = art.sw * 1.3;
      g.drawImage(s.shield, x - sw / 2, art.sy - sw / 2, sw, sw);
    }
    this.dressed.set(key, cv);
    return cv;
  }

  /** Where a ship is after going d metres round its loop. */
  private along(s: Ship, d: number): [number, number] {
    const m = s.loop ? ((d % s.round) + s.round) % s.round : Math.max(0, Math.min(s.round, d));
    let i = 0; while (i < s.at.length - 2 && s.at[i + 1] <= m) i++;
    const a = s.p[i], b = s.p[(i + 1) % s.p.length], t = (m - s.at[i]) / (s.at[i + 1] - s.at[i] || 1);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }

  private frame = (): void => {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this.frame);
    const map = this.map, zoom = map.getZoom() ?? 15, proj = map.getProjection(), bounds = map.getBounds();
    const cv = this.cv, W = this.box.clientWidth, H = this.box.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const g = cv.getContext('2d') as CanvasRenderingContext2D;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    if (!proj || !bounds || zoom < this.from - 0.4 || (map.getHeading?.() ?? 0) !== 0) return;
    const scale = 2 ** zoom, nw = proj.fromLatLngToPoint(new google.maps.LatLng(bounds.getNorthEast().lat(), bounds.getSouthWest().lng()));
    if (!nw) return;
    const mpp = (156543.03392 * Math.cos((bounds.getCenter().lat() * Math.PI) / 180)) / scale;
    const screen = ([lat, lng]: [number, number]): [number, number] => { const p = proj.fromLatLngToPoint(new google.maps.LatLng(lat, lng)) as google.maps.Point; return [(p.x - nw.x) * scale, (p.y - nw.y) * scale]; };
    const now = Date.now() / 1000;
    // the waves first, under the ships: each rises, breaks and fades, drifting a little, then rests until its turn comes again
    if (this.wave && zoom >= 15) {
      const w = Math.max(14, Math.min(320, WAVE.metres / mpp)), hh = (w * WAVE.h) / WAVE.w;
      for (const q of this.swells) {
        const t = (now + q.o * WAVE.every) % WAVE.every; if (t > WAVE.lasts) continue;
        const [x, y] = screen([q.lat, q.lng]); if (x < -w || y < -w || x > W + w || y > H + w) continue;
        const k = t / WAVE.lasts, at = Math.min(WAVE.frames - 1, Math.floor(k * WAVE.frames));
        g.globalAlpha = Math.min(1, k * 5, (1 - k) * 4) * 0.95;
        const f = q.river ? 0.5 : 1;
        g.drawImage(this.wave, at * WAVE.w, 0, WAVE.w, WAVE.h, x - (w * f) / 2 + (k * 14 * f) / mpp, y - (hh * f) / 2 + (k * 5 * f) / mpp, w * f, hh * f);
      }
      g.globalAlpha = 1;
    }
    // the little boats about the docks: each fades in, potters along and fades out, then is away a while
    if (zoom >= 15) for (const q of this.boats) {
      const im = this.pics.get(q.k); if (!im) continue;
      const t = (now + q.o * 24) % 24; if (t > 11) continue;
      const s = t / 11, at: [number, number] = [q.a[0] + (q.b[0] - q.a[0]) * s, q.a[1] + (q.b[1] - q.a[1]) * s], [x, y] = screen(at);
      const w = Math.max(5, Math.min(110, 34 / mpp)), hh = (w * im.height) / im.width;
      if (x < -w || y < -w || x > W + w || y > H + w) continue;
      g.globalAlpha = Math.max(0, Math.min(1, t / 1.8, (11 - t) / 1.8));
      g.save(); g.translate(x, y + Math.sin(now * 2 + q.o * 30) * w * 0.02); if (q.b[1] < q.a[1]) g.scale(-1, 1); const row = q.k === 'rowboat' ? this.pics.get('rowboat-row') : null;
      if (row) {   // (he pulls: the frame by where he is in his stroke)
        const at = ((now + q.o * 7) / ROW.seconds) % 1, i = ROW.ends.findIndex((e) => at < e), k = w / ROW.inW;
        g.drawImage(row, i * ROW.w, 0, ROW.w, ROW.h, -w / 2 - ROW.pad * k, -hh * 0.7 - ROW.pad * k, ROW.w * k, ROW.h * k);
      } else g.drawImage(im, -w / 2, -hh * 0.7, w, hh);
      g.restore();
    }
    g.globalAlpha = 1;
    // (one that passes through is away for half a minute or so between crossings, and fades in at the start of its course and out at the end of it)
    const drawn = this.ships.flatMap((s) => {
      const lies = s.stop !== undefined ? s.v * (s.wait ?? 0) : 0, period = s.loop ? s.round : s.round + lies + s.v * 35;
      let d = (s.o * period + now * s.v) % period, still = false;
      if (s.stop !== undefined && d > s.at[s.stop]) { still = d < s.at[s.stop] + lies; d = still ? s.at[s.stop] : d - lies; }
      if (!s.loop && d > s.round) return [];
      return [{ s, d, still, here: screen(this.along(s, d)), seen: s.loop ? 1 : Math.max(0, Math.min(1, d / 160, (s.round - d) / 160)) }];
    }).sort((a, b) => a.here[1] - b.here[1]);
    for (const { s, d, still, seen, here: [x, y] } of drawn) {
      const art = this.art[s.k]?.e; if (!art) continue;
      const len = Math.max(11, Math.min(520, LENGTH[s.k] / mpp)), k = len / art.w;
      if (x < -len * 1.5 || y < -len || x > W + len * 1.5 || y > H + len * 1.5) continue;
      // the wake: foam left where the ship has been, spreading and fading
      g.globalAlpha = seen;
      g.lineCap = 'butt'; g.lineJoin = 'round';
      let [bx, by] = screen(this.along(s, d - LENGTH[s.k] * 0.2));
      // (lying at her dock, or backing away from it, she keeps the way she came in and leaves no wake)
      const docking = s.stop !== undefined && (still || (d >= s.at[s.stop - 1] && d <= s.at[s.back as number]));
      for (let i = 1; i <= 24 && !docking; i++) {
        const back = LENGTH[s.k] * (0.2 + i * 0.05);
        if (!s.loop && d < back) break;
        const [wx, wy] = screen(this.along(s, d - back));
        g.strokeStyle = `rgba(226,241,240,${0.26 * (1 - i / 25)})`; g.lineWidth = len * (0.09 + i * 0.008);
        g.beginPath(); g.moveTo(bx, by); g.lineTo(wx, wy); g.stroke(); bx = wx; by = wy;
      }
      const [px, py] = screen(docking ? s.p[(s.stop as number) - 1] : this.along(s, d - 8)), [ax, ay] = screen(docking ? s.p[s.stop as number] : this.along(s, d + 12)), angle = Math.atan2(ay - py, ax - px), heading = ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8;
      const pic = this.dress(s, heading); if (!pic) continue;
      g.fillStyle = 'rgba(8,28,36,0.3)';   // (the hull's shadow on the water)
      g.beginPath(); g.ellipse(x + len * 0.05, y + len * 0.02, len * (0.16 + 0.24 * Math.abs(Math.cos(angle))), len * (0.11 + 0.15 * Math.abs(Math.sin(angle))), 0, 0, Math.PI * 2); g.fill();
      const swell = now * 1.3 + s.o * 40, w = pic.width * k, h = pic.height * k;
      g.save(); g.translate(x, y + Math.sin(swell) * len * 0.012); g.rotate(Math.sin(swell * 0.7) * 0.022); g.drawImage(pic, -w / 2, -h * 0.84, w, h); g.restore();
    }
    g.globalAlpha = 1;
  };
}
