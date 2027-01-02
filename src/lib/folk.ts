// The little folk of a Viviograph: while a neighbourhood's picture is showing and the map is close in, a few dozen small people of the district's own peoples walk its real streets, stop to stand and talk,
// walk their rounds between the city's plotted places (the shops, taverns, markets and landmarks that carry icons: data/hoodplaces and data/cityquests) and the stalls, fountains, washing places and benches of the painting (gazetteer/<dir>/spots.json, made by _tools/find-spots.mjs), stop there to work or sit, and go on. They are the wards of the building game (public/wards: the same painted figures, shrunk), drawn on one canvas laid over the map: nothing is added to the map's own
// objects, and nothing runs when the picture is not showing.
//
// Where they may walk: the streets and footways of the neighbourhood (a small file kept beside its picture in the bucket, gazetteer/<dir>/folk.json, made by _tools/build-folk-paths.mjs).

import type { Hood } from './atlasTiles';
import { gazetteerStore } from './atlasTiles';
import { WALK_SHEETS, releaseStrips, walkStrip } from './walkSheets';
import { held, holdFor, lasts, preloadActs, picture, propUrl, releasePictures, shot, type Deed, type Prop } from './actor';

import { BEASTS, CART_END_TALL, banner, lifePicture, lifeStrip, releaseLife, type Beast, type Deco } from './life';

const BASE = import.meta.env.BASE_URL;
const UNIT = 1e5;
/** The people each district style is home to (its own first), and the others met there now and then. */
const PEOPLE: Record<string, string[]> = {
  imperial: ['aurelian'], nordic: ['frostkin'], breton: ['highmarcher'], redguard: ['sunblade'], orcish: ['tuskborn'], argonian: ['scalekin'], khajiit: ['maned'], bosmer: ['greenkin'], altmer: ['gilded'],
  telvanni: ['emberkin'], velothi: ['emberkin'], hlaalu: ['emberkin', 'aurelian'], redoran: ['emberkin'], oblivion: ['emberkin', 'tuskborn'], dwarven: ['gilded', 'aurelian'],
};
const ALL_PEOPLE = ['aurelian', 'frostkin', 'highmarcher', 'sunblade', 'maned', 'scalekin', 'emberkin', 'gilded', 'greenkin', 'tuskborn'];   // (the other 30% of any crowd: every people of the realm)
type Pose = 'stand' | 'work' | 'sit';
/** A place people go to: what is there (-1: a meeting crossing with nothing painted), where it is, the street corner nearest it, and how many are at it now. */
interface Spot { kind: number; lat: number; lng: number; node: number; here: number; crossing?: boolean; /** where the thing itself is (they stop short of it where a building is in the way) */ toLat: number; toLng: number; plotted: boolean }
const SPOT_KINDS = ['stall', 'cart', 'fountain', 'well', 'washing', 'bench', 'door'];
/** A place of the city that carries an icon on the map. */
interface Plotted { lat: number; lng: number; cat?: string }
const lists = new Map<string, Promise<Plotted[]>>();
const plottedOf = (metro: string): Promise<Plotted[]> => {
  let p = lists.get(metro);
  if (!p) {
    const get = (f: string): Promise<Plotted[]> => fetch(`${BASE}data/${f}/${metro}.json`).then((r) => (r.ok ? r.json() : null)).then((d: { places?: Plotted[]; quests?: Plotted[] } | null) => d?.places ?? d?.quests ?? []).catch(() => []);
    p = Promise.all([get('hoodplaces'), get('cityquests')]).then(([a, b]) => [...a, ...b]); lists.set(metro, p);
  }
  return p;
};
/** How far toward a place one can step from a street corner before a building is in the way. */
function clearToward(from: [number, number], to: [number, number], hide: Hide | null, [s, w, n, e]: [number, number, number, number]): [number, number] {
  let last = from;
  for (let k = 1; k <= 12; k++) {
    const at: [number, number] = [from[0] + ((to[0] - from[0]) * k) / 12, from[1] + ((to[1] - from[1]) * k) / 12];
    if (hide) { const x = Math.floor(((at[1] - w) / (e - w)) * hide.w), y = Math.floor(((n - at[0]) / (n - s)) * hide.h); if (x >= 0 && y >= 0 && x < hide.w && y < hide.h && hide.d[y * hide.w + x] >= 140) break; }
    last = at;
  }
  return last;
}

/** Where a building's body hides a person (see _tools/build-folk-hide.mjs): a small grey picture over the neighbourhood, white = hidden. */
interface Hide { w: number; h: number; d: Uint8ClampedArray; /** the buildings alone, solid where they stand: laid over the walkers to cut away whatever of them would show on top of a building */ cut: HTMLCanvasElement }
/** The painted trees of a neighbourhood: each one's own leaves, lifted from the picture in two halves, to be stirred where they are (made by _tools/trees-publish.mjs). */
interface Trees { sheet: ImageBitmap; wide: number; cut: number; cols: number; at: [number, number][] }
/** A gust crosses the town: how long from one to the next (metres apart), how fast it travels (m/s), and how much of that stretch it covers. */
const GUST = { apart: 260, speed: 38, width: 0.34 };
interface Net { trees?: Trees; noTrees?: boolean; o: [number, number]; lat: Float64Array; lng: Float64Array; adj: number[][]; bounds: [number, number, number, number]; dir: string; noHide?: boolean; name: string; style: string; hide: Hide | null; spots: Spot[]; /** how many walk here (_tools/crowd.mjs), where it has been measured */ crowd?: number; /** market stalls and banners, which stay put */ decos: Deco[] }
interface Walker {
  net: Net; at: number; to: number; t: number; speed: number; kind: string; face: 1 | -1; phase: number; dist: number;
  /** walking the streets; stepping off to a place; there; stepping back; or stopped in the street */
  mode: 'walk' | 'approach' | 'there' | 'return' | 'stand';
  until: number; since: number; hold: number; deed: Deed | null; prop: Prop | null;
  /** the places of their round, the one they are bound for, and the corners still to pass on the way */
  round: Spot[]; leg: number; way: number[]; spot: Spot | null; to2: { lat: number; lng: number } | null;
  /** not a person: a cart, a vendor, a child, a dog or a cat */
  beast?: Beast;
  /** a cat leaves its path behind it, and a dog runs along it a moment later */
  trail?: { t: number; lat: number; lng: number; face: 1 | -1 }[]; chases?: Walker;
  /** a child who runs with balloons */
  balloons?: boolean;
}

const km = (aLat: number, aLng: number, bLat: number, bLng: number): number => {
  const r = Math.PI / 180, dLat = (bLat - aLat) * r, dLng = (bLng - aLng) * r;
  return 12742 * Math.asin(Math.sqrt(Math.sin(dLat / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(dLng / 2) ** 2));
};

/** The fifteen to twenty-five places of a neighbourhood: its icons and the painting's stalls, markets and fountains turn and turn about, then squares and quaysides, then (only if still short) street crossings.
 *  The same ones every visit, and none on top of another. */
function choose(all: Spot[]): Spot[] {
  const mix = (q: Spot): number => Math.abs(Math.sin(q.toLat * 9131.7 + q.toLng * 7717.3));
  const by = (list: Spot[]): Spot[] => list.sort((a, b) => mix(a) - mix(b));
  const icons = by(all.filter((q) => q.plotted)), painted = by(all.filter((q) => !q.plotted && q.kind >= 0)), open = by(all.filter((q) => !q.plotted && q.kind === -1 && !q.crossing)), crossings = by(all.filter((q) => q.crossing));
  const first: Spot[] = [];
  for (let i = 0; i < Math.max(icons.length, painted.length); i++) { if (icons[i]) first.push(icons[i]); if (painted[i]) first.push(painted[i]); }
  const out: Spot[] = [];
  const take = (list: Spot[], upTo: number): void => { for (const q of list) { if (out.length >= upTo) return; if (!out.some((o) => km(o.toLat, o.toLng, q.toLat, q.toLng) < 0.035)) out.push(q); } };
  take(first, 25); take(open, 25); take(crossings, 15);
  return out;
}

async function loadHide(dir: string): Promise<Hide | null> {
  try {
    const r = await fetch(`${gazetteerStore}${dir}/hide.png`); if (!r.ok) return null;
    const bmp = await createImageBitmap(await r.blob()), w = bmp.width, h = bmp.height;
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const cx = cv.getContext('2d', { willReadFrequently: true }); if (!cx) { bmp.close(); return null; }
    cx.drawImage(bmp, 0, 0); bmp.close();
    const px = cx.getImageData(0, 0, w, h).data, d = new Uint8ClampedArray(w * h);
    for (let i = 0; i < d.length; i++) d[i] = px[i * 4];
    cv.width = 0; cv.height = 0;
    const cut = document.createElement('canvas'); cut.width = w; cut.height = h;
    const kx = cut.getContext('2d');
    if (kx) { const img = kx.createImageData(w, h); for (let i = 0; i < d.length; i++) img.data[i * 4 + 3] = (d[i] - 60) * 2; kx.putImageData(img, 0, 0); }
    return { w, h, d, cut };
  } catch { return null; }   // (a neighbourhood without the file shows everyone all the time)
}
/** Gives a hiding picture's memory back at once (a phone does not wait to be asked twice). */
const dropHide = (n: Net): void => { if (!n.hide) return; n.hide.cut.width = 0; n.hide.cut.height = 0; n.hide = null; };

/** Its leaves are read again on the next close look. */
function dropTrees(net: Net): void { net.trees?.sheet.close(); net.trees = undefined; }
async function loadTrees(net: Net): Promise<void> {
  try {
    const [j, p] = await Promise.all([fetch(`${gazetteerStore}${net.dir}/rustle.json`), fetch(`${gazetteerStore}${net.dir}/rustle.webp`)]);
    if (!j.ok || !p.ok) return;   // (a picture with no trees, or none made yet)
    const list = (await j.json()) as Omit<Trees, 'sheet'>;
    net.trees = { sheet: await createImageBitmap(await p.blob()), ...list };
  } catch { /* its trees simply stay still */ }
}

async function loadNet(h: Hood, metro: string | null): Promise<Net | null> {
  try {
    const r = await fetch(`${gazetteerStore}${h.dir}/folk.json`);
    if (!r.ok) return null;
    const j = (await r.json()) as { o: [number, number]; roads: number[][]; crowd?: number };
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
    const hide = await loadHide(h.dir as string);
    // the places people go: the plotted ones and the painted ones, each tied to the nearest street corner, and a scattering of the crossings where people meet
    const spots: Spot[] = [];
    const bounds: [number, number, number, number] = [h.south, h.west, h.north, h.east];
    const add = (a: number, b: number, kind: number, reach: number, plotted: boolean): void => {
      let best = -1, near = reach;
      for (let i = 0; i < lat.length; i++) { if (!adj[i].length || Math.abs(lat[i] - a) > 0.0008 || Math.abs(lng[i] - b) > 0.0011) continue; const d = km(a, b, lat[i], lng[i]) * 1000; if (d < near) { near = d; best = i; } }
      if (best < 0) return;
      const [sa, so] = clearToward([lat[best], lng[best]], [a, b], hide, bounds);
      spots.push({ kind, lat: sa, lng: so, toLat: a, toLng: b, node: best, here: 0, plotted });
    };
    if (metro) for (const q of await plottedOf(metro)) if (q.lat >= h.south && q.lat <= h.north && q.lng >= h.west && q.lng <= h.east) add(q.lat, q.lng, q.cat === 'market' ? 0 : 6, 70, true);
    try {
      const sr = await fetch(`${gazetteerStore}${h.dir}/spots.json`);
      if (sr.ok) for (const [a, b, kind] of ((await sr.json()) as { spots: [number, number, number][] }).spots) add(a, b, kind, 45, false);
    } catch { /* a neighbourhood without the list: people meet at crossings */ }
    for (let i = 0; i < lat.length; i++) if (adj[i].length > 2 && (((i + 1) * 2654435761) >>> 0) % 23 === 0) spots.push({ crossing: true, kind: -1, lat: lat[i], lng: lng[i], toLat: lat[i], toLng: lng[i], node: i, here: 0, plotted: false });
    // stalls stand at the plotted markets only, banners fly beside the other plotted places (and a few street meetings): each on ground no building covers
    const clear = (a: number, b: number): boolean => { if (!hide) return true; const x = Math.floor(((b - h.west) / (h.east - h.west)) * hide.w), y = Math.floor(((h.north - a) / (h.north - h.south)) * hide.h); return x >= 0 && y >= 0 && x < hide.w && y < hide.h && hide.d[y * hide.w + x] < 60; };
    const decos: Deco[] = [];
    const put = (q: Spot, kind: Deco['kind'], east: number, north: number): void => {
      const a = q.lat + north / 111320, b = q.lng + east / (111320 * Math.cos((q.lat * Math.PI) / 180));
      if (clear(a, b) && !decos.some((d) => km(d.lat, d.lng, a, b) < (kind === 'banner' ? 0.06 : 0.014))) decos.push({ lat: a, lng: b, kind, seed: Math.abs(Math.sin(a * 9131.7 + b * 7717.3)) });
    };
    for (const q of spots) if (q.plotted && q.kind === 0) for (const [east, north] of [[-24, 4], [24, -3], [2, -22]]) put(q, 'stall', east, north);
    for (const q of [...spots.filter((x) => x.plotted), ...spots.filter((x) => x.crossing)]) if (decos.filter((d) => d.kind === 'banner').length < 22) put(q, 'banner', 9, 6);
    return { decos, o: j.o, lat: Float64Array.from(lat), lng: Float64Array.from(lng), adj, crowd: j.crowd, spots: choose(spots), bounds, dir: h.dir as string, name: `${h.name} ${h.dir}`, style: h.style ?? 'imperial', hide };
  } catch { return null; }
}

/** The shortest way along the streets from one corner to another (the corners after the first), or null when they are not joined or it is too far round. */
function route(n: Net, from: number, to: number): number[] | null {
  if (from === to) return [];
  const far = (i: number): number => km(n.lat[i], n.lng[i], n.lat[to], n.lng[to]) * 1000;
  const cost = new Map<number, number>([[from, 0]]), came = new Map<number, number>(), heap: [number, number][] = [[far(from), from]];
  const push = (e: [number, number]): void => { let i = heap.push(e) - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= e[0]) break; heap[i] = heap[p]; i = p; } heap[i] = e; };
  const pop = (): [number, number] => { const top = heap[0], e = heap.pop() as [number, number]; if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= e[0]) break; heap[i] = heap[c]; i = c; } heap[i] = e; } return top; };
  for (let seen = 0; heap.length && seen < 4000; seen++) {
    const [, at] = pop();
    if (at === to) { const out: number[] = []; for (let k = to; k !== from; k = came.get(k) as number) out.push(k); return out.reverse(); }
    for (const next of n.adj[at]) {
      const c = (cost.get(at) as number) + km(n.lat[at], n.lng[at], n.lat[next], n.lng[next]) * 1000;
      if (c < (cost.get(next) ?? Infinity)) { cost.set(next, c); came.set(next, at); push([c + far(next), next]); }
    }
  }
  return null;
}

const sprites = new Map<string, HTMLImageElement | null>();
function sprite(kind: string, pose: Pose): HTMLImageElement | null {
  const key = `${kind}-${pose}`, have = sprites.get(key);
  if (have !== undefined) return have && have.complete && have.naturalWidth ? have : null;
  sprites.set(key, null);
  const im = new Image(); im.onload = () => sprites.set(key, im); im.src = `${BASE}wards/${key}.webp`;
  return null;
}

/** The crowd of each set of neighbourhoods, kept while the app is open: the layer may be taken down and put up again (the map zoomed out, the city left and come back to) and finds everyone where they were. */
const kept = new Map<string, { nets: Net[]; folk: Walker[] }>();
/** The farthest zoom at which they are seen: three steps in from where a city opens (they fade in just short of it). Their strips are the half-size copies (public/wards/small). */
export const FOLK_FROM = 17;
/** From this zoom their working and sitting is played too; farther out they only walk and stand, so that no more pictures are held than need be (a phone restarts when it runs short of memory). */
const DEEDS_FROM = FOLK_FROM + 0.6;
/** Lets go of their pictures and streets (a phone's memory is short): they are read again on the next close look. */
export const releaseFolk = (): void => { sprites.clear(); kept.clear(); releaseStrips(); releasePictures(); releaseLife(); };

export class FolkLayer {
  private key: string;
  /** They have all been left behind: set down afresh when a drawn neighbourhood is next in view. */
  private gone = false;
  private cv: HTMLCanvasElement;
  private nets: Net[] = [];
  private hoods: Hood[];
  private metro: string | null;
  private looked = 0;
  private busy = false;
  private folk: Walker[] = [];
  private raf = 0;
  private last = 0;
  private dead = false;
  /** The farthest zoom at which they are seen (the anthology shows them from farther out). */
  from = FOLK_FROM;
  /** Seen only inside the neighbourhoods themselves (the anthology has nothing but black round them). */
  bounded = false;
  private map: google.maps.Map;
  private box: HTMLElement;
  constructor(map: google.maps.Map, box: HTMLElement, hoods: Hood[], metro: string | null = null) {
    this.map = map; this.box = box; this.metro = metro;
    this.hoods = hoods.filter((h) => h.dir);
    this.cv = document.createElement('canvas'); this.cv.className = 'em-folk'; this.cv.setAttribute('aria-hidden', 'true');
    this.cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:4;pointer-events:none';
    box.appendChild(this.cv);
    this.key = `${metro}|${hoods.map((h) => h.dir).filter(Boolean).sort().join(',')}`;
    const was = kept.get(this.key);
    if (was) { this.nets = was.nets; this.folk = was.folk; }
    this.raf = requestAnimationFrame(this.frame);
  }
  destroy(): void { this.dead = true; cancelAnimationFrame(this.raf); this.cv.remove(); for (const n of this.nets) { dropHide(n); dropTrees(n); } if (this.folk.length) kept.set(this.key, { nets: this.nets, folk: this.folk }); }
  /** ONLY THE SQUARES ON THE SCREEN ARE HELD: their streets are read when first looked at, their hiding pictures dropped again once they are out of view. One at a time. */
  private look(s: number, w: number, n: number, e: number): void {
    const padLat = (n - s) * 0.15, padLng = (e - w) * 0.15;
    for (const h of this.hoods) {
      const near = !(h.north < s - padLat || h.south > n + padLat || h.east < w - padLng || h.west > e + padLng), net = this.nets.find((x) => x.dir === h.dir);
      if (!near) { if (net) { dropHide(net); dropTrees(net); } continue; }
      if (this.busy) continue;
      if (!net) {
        this.busy = true;
        void loadNet(h, this.metro).then((got) => { this.busy = false; if (!got) { this.hoods = this.hoods.filter((x) => x !== h); return; } if (this.dead) { dropHide(got); return; } this.nets.push(got); if (!this.gone) this.populate(got); });
      } else if (!net.hide && !net.noHide) {
        this.busy = true;
        void loadHide(net.dir).then((hide) => { this.busy = false; net.hide = hide; net.noHide = !hide; if (this.dead) dropHide(net); });
      } else if (!net.trees && !net.noTrees) {
        this.busy = true;
        void loadTrees(net).then(() => { this.busy = false; net.noTrees = !net.trees; if (this.dead) dropTrees(net); });
      }
    }
  }

  private kindFor(style: string): string {
    const home = PEOPLE[style] ?? PEOPLE.imperial;
    const race = Math.random() < 0.7 ? home[Math.floor(Math.random() * home.length)] : ALL_PEOPLE[Math.floor(Math.random() * ALL_PEOPLE.length)];   // (seven in ten of the district's own people, the rest a mix of all of them: the rule the cities' districts follow)
    return `${race}-${Math.random() < 0.5 ? 'f' : 'm'}`;
  }
  /** The whole population of a neighbourhood, set down at random places on its streets: more of them the longer its streets are (within limits), and more again downtown. */
  private populate(net: Net): void {
    let metres = 0; for (let i = 0; i < net.lat.length; i++) for (const j of net.adj[i]) if (j > i) metres += km(net.lat[i], net.lng[i], net.lat[j], net.lng[j]) * 1000;
    const count = Math.round((net.crowd ?? Math.max(25, Math.min(150, metres / 500))) * 1.15);   // (a neighbourhood not yet measured goes by the length of its streets)
    const ids: number[] = []; for (let i = 0; i < net.lat.length; i++) if (net.adj[i].length) ids.push(i);
    if (!ids.length) return;
    for (let k = 0; k < count; k++) {
      // most have a round: four to six places near one another (painted places first), walked over and over
      let round: Spot[] = [];
      if (net.spots.length > 1 && Math.random() < 0.75) {
        const painted = net.spots.filter((q) => q.kind >= 0);
        const first = painted.length && Math.random() < 0.8 ? painted[Math.floor(Math.random() * painted.length)] : net.spots[Math.floor(Math.random() * net.spots.length)];
        const near = net.spots.filter((q) => q !== first && km(q.lat, q.lng, first.lat, first.lng) < 0.45)
          .map((q) => ({ q, k: Math.random() * (q.kind >= 0 ? 0.5 : 1) })).sort((a, b) => a.k - b.k).slice(0, 3 + Math.floor(Math.random() * 3)).map((e) => e.q);
        // (every round takes in a place with an icon, where there is one in reach)
        if (!first.plotted && !near.some((q) => q.plotted)) { const icons = net.spots.filter((q) => q.plotted && km(q.lat, q.lng, first.lat, first.lng) < 0.6); if (icons.length) near.splice(Math.floor(Math.random() * (near.length + 1)), 0, icons[Math.floor(Math.random() * icons.length)]); }
        if (near.length) round = [first, ...near];
      }
      const i = round.length ? round[0].node : ids[Math.floor(Math.random() * ids.length)], to = net.adj[i][Math.floor(Math.random() * net.adj[i].length)];
      const w: Walker = { net, at: i, to, t: Math.random(), speed: (4.6 + Math.random() * 2.2) * 1.5, kind: this.kindFor(net.style), mode: 'walk', until: 0, since: 0, hold: 0, deed: null, prop: null, face: 1, phase: Math.random() * 4, dist: Math.random() * 20, round, leg: 0, way: [], spot: null, to2: null };
      if (round.length) { w.to = i; w.t = 1; }   // (they set out from their first place)
      this.folk.push(w);
    }
    // and among them: a few carts, vendors and children, and here and there a dog after a cat
    const beast = (kind: Beast): Walker => {
      const i = ids[Math.floor(Math.random() * ids.length)], to = net.adj[i][Math.floor(Math.random() * net.adj[i].length)];
      const w: Walker = { net, at: i, to, t: Math.random(), speed: (4.6 + Math.random() * 2.2) * 1.5 * BEASTS[kind].pace, kind: kind === 'vendor' ? this.kindFor(net.style) : 'aurelian-m', beast: kind, mode: 'walk', until: 0, since: 0, hold: 0, deed: null, prop: null, face: 1, phase: Math.random() * 4, dist: Math.random() * 20, round: [], leg: 0, way: [], spot: null, to2: null };
      this.folk.push(w); return w;
    };
    for (let k = 0; k < Math.max(3, Math.round(count * 0.07)); k++) beast('cart');
    const pitches = net.spots.filter((q) => q.kind === 0 || q.kind === 1);   // (the stalls and carts of the painting and its markets)
    for (let k = 0; k < Math.max(4, Math.round(count * 0.09)); k++) {
      const w = beast('vendor'); if (pitches.length < 2) continue;
      w.round = [pitches[k % pitches.length], pitches[(k + 1) % pitches.length]]; w.at = w.to = w.round[0].node; w.t = 1;   // (most stand about the market, trading)
    }
    for (let k = 0; k < Math.max(3, Math.round(count * 0.05)); k++) beast('child').balloons = true;
    for (let k = 0; k < Math.max(2, Math.round(count * 0.025)); k++) { const first = beast('child'); first.trail = []; beast('child').chases = first; }   // (children playing chase)
    for (let k = 0; k < Math.max(2, Math.round(count * 0.03)); k++) { const cat = beast('cat'); cat.trail = []; beast('dog').chases = cat; }
  }
  /** On to the next place of the round; a place that cannot be reached is struck off it. */
  private onward(w: Walker): void {
    while (w.round.length > 1) {
      w.leg = (w.leg + 1) % w.round.length;
      const way = route(w.net, w.to, w.round[w.leg].node);
      if (way) { w.way = way; w.spot = w.round[w.leg]; return; }
      w.round.splice(w.leg, 1);
    }
    w.round = []; w.spot = null;
  }
  /** Stop and do something for a while. */
  private stop(w: Walker, mode: 'there' | 'stand', deed: Deed | null, seconds: number, now: number): void {
    w.mode = mode; w.deed = deed; w.since = now; w.hold = deed ? holdFor(w.kind, deed, seconds) : seconds; w.until = now + (deed ? lasts(deed, w.hold) : w.hold);
  }
  /** They have come to the corner by their place: step off the street to it, unless it is crowded. */
  private arrive(w: Walker, q: Spot, now: number): void {
    if (q.here >= 4) { w.spot = null; return; }
    q.here++;
    const bench = SPOT_KINDS[q.kind] === 'bench', door = SPOT_KINDS[q.kind] === 'door', a = Math.random() * Math.PI * 2;
    if (q.kind < 0) { this.stop(w, 'there', Math.random() < 0.55 ? 'work' : null, 6 + Math.random() * 12, now); w.to2 = null; w.prop = Math.random() < 0.08 ? 'balloon' : null; return; }
    // beside it, a few paces off and to the near side; on it, for a bench
    const off = bench ? 0 : door ? 2 + Math.random() * 4 : 5 + Math.random() * 5, dy = -Math.abs(Math.sin(a)) * off * 0.6, dx = Math.cos(a) * off;
    w.to2 = { lat: q.lat + dy / 111320, lng: q.lng + dx / (111320 * Math.cos((q.lat * Math.PI) / 180)) };
    w.mode = 'approach'; w.t = 0;
  }
  private step(w: Walker, dt: number, now: number): void {
    const n = w.net;
    if (w.chases) { w.dist += w.speed * dt; return; }
    if (w.trail) { const p = this.at(w); w.trail.push({ t: now, ...p, face: w.face }); while (w.trail.length > 2 && now - w.trail[1].t > 0.8) w.trail.shift(); }
    if (w.mode === 'there' || w.mode === 'stand') {
      if (now < w.until) return;
      if (w.mode === 'there' && w.spot) w.spot.here = Math.max(0, w.spot.here - 1);
      const back = w.mode === 'there' && w.to2;
      w.mode = back ? 'return' : 'walk'; w.deed = null; w.prop = null; if (back) w.t = 1;
      if (!back) w.spot = null;
      return;
    }
    if (w.mode === 'approach' || w.mode === 'return') {
      const q = w.to2 as { lat: number; lng: number }, d = km(n.lat[w.to], n.lng[w.to], q.lat, q.lng) * 1000 || 0.1, dir = w.mode === 'approach' ? 1 : -1;
      w.t += (dir * w.speed * dt) / d; w.dist += w.speed * dt;
      if (q.lng !== n.lng[w.to]) w.face = (q.lng > n.lng[w.to]) === (dir > 0) ? 1 : -1;
      if (dir > 0 && w.t >= 1) {
        w.t = 1;
        const kind = SPOT_KINDS[w.spot?.kind ?? 0], bench = kind === 'bench';
        if (w.spot) w.face = w.spot.toLng >= q.lng ? 1 : -1;
        this.stop(w, 'there', bench ? 'sit' : kind === 'door' && Math.random() < 0.5 ? null : 'work', 8 + Math.random() * 14, now);
        w.prop = bench || kind === 'door' ? null : kind === 'washing' ? 'cloth' : kind === 'fountain' || kind === 'well' ? 'bucket' : Math.random() < 0.12 ? 'balloon' : 'goods';
      } else if (dir < 0 && w.t <= 0) { w.mode = 'walk'; w.to2 = null; w.spot = null; w.t = 1; }
      return;
    }
    const d = km(n.lat[w.at], n.lng[w.at], n.lat[w.to], n.lng[w.to]) * 1000 || 0.1;
    if (w.t < 1) { w.t += (w.speed * dt) / d; w.dist += w.speed * dt; }
    if (n.lng[w.to] !== n.lng[w.at]) w.face = n.lng[w.to] > n.lng[w.at] ? 1 : -1;
    while (w.t >= 1) {
      const here = w.to;
      if (w.round.length) {   // on their round: the next corner of the way, or the place itself
        if (!w.way.length) {
          if (w.spot && w.spot.node === here) { w.t = 1; this.arrive(w, w.spot, now); if (w.mode !== 'walk') return; }
          this.onward(w);
          if (!w.way.length) { if (w.spot && w.spot.node === here) { this.arrive(w, w.spot, now); } return; }
        }
        w.t = Math.max(0, w.t - 1); w.at = here; w.to = w.way.shift() as number;
        continue;
      }
      w.t -= 1;
      const opts = n.adj[here].filter((k) => k !== w.at);
      const next = opts.length ? opts[Math.floor(Math.random() * opts.length)] : w.at;
      w.at = here; w.to = next;
      if (Math.random() < (!w.beast ? 0.06 : w.beast === 'vendor' ? 0.2 : 0)) { w.t = 0; this.stop(w, 'stand', Math.random() < 0.4 ? 'work' : null, 4 + Math.random() * 7, now); return; }   // (a pause, a word with someone)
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
    if (!proj || !bounds) return;
    if (zoom >= this.from - 0.4 && ms - this.looked > 400) { this.looked = ms; const a = bounds.getSouthWest(), b = bounds.getNorthEast(); this.look(a.lat(), a.lng(), b.lat(), b.lng()); }
    const now = ms / 1000, dt = Math.min(0.1, this.last ? now - this.last : 0.016); this.last = now;
    // only going right away from every drawn neighbourhood, close in, into ground with no picture, ends their day: a zoom or a pan never does
    if (zoom >= this.from) {
      const a = bounds.getSouthWest(), b = bounds.getNorthEast(), here = this.hoods.some((h) => !(h.north < a.lat() || h.south > b.lat() || h.east < a.lng() || h.west > b.lng()));
      if (!here) { if (!this.gone) { this.gone = true; this.folk = []; kept.delete(this.key); for (const n of this.nets) for (const q of n.spots) q.here = 0; } return; }
      if (this.gone) { this.gone = false; for (const n of this.nets) this.populate(n); }
    }
    if (zoom < this.from - 0.4 || (map.getHeading?.() ?? 0) !== 0) return;   // (on a turned map they cannot be placed)
    const scale = 2 ** zoom, nw = proj.fromLatLngToPoint(new google.maps.LatLng(bounds.getNorthEast().lat(), bounds.getSouthWest().lng()));
    if (!nw) return;
    g.restore(); g.save();
    if (this.bounded) {
      g.beginPath();
      for (const h of this.hoods) { const a = proj.fromLatLngToPoint(new google.maps.LatLng(h.north, h.west)), b = proj.fromLatLngToPoint(new google.maps.LatLng(h.south, h.east)); if (a && b) g.rect((a.x - nw.x) * scale, (a.y - nw.y) * scale, (b.x - a.x) * scale, (b.y - a.y) * scale); }
      g.clip();
    }
    const mpp = (156543.03392 * Math.cos((bounds.getCenter().lat() * Math.PI) / 180)) / scale;
    const hpx = Math.max(4.4, Math.min(145.5, 19 / mpp)),   // (a person is drawn about 33 m tall at the scale of the picture: a speck far out and a figure you can make out at the closest zoom)
          fade = Math.max(0, Math.min(1, (zoom - (this.from - 0.4)) / 0.4));
    const sw1 = bounds.getSouthWest(), ne1 = bounds.getNorthEast(), padLat = (ne1.lat() - sw1.lat()) * 0.15, padLng = (ne1.lng() - sw1.lng()) * 0.15;
    const inView = this.nets.filter((n) => !(n.bounds[2] < sw1.lat() - padLat || n.bounds[0] > ne1.lat() + padLat || n.bounds[3] < sw1.lng() - padLng || n.bounds[1] > ne1.lng() + padLng));
    const drawn: { w: Walker; x: number; y: number; vis: number }[] = [];
    // (everyone in a neighbourhood that is in view walks, seen or not; one far off stands as it was left, so that owning a whole city costs no more than owning one square of it)
    const awake = new Set(inView);
    for (const w of this.folk) if (awake.has(w.net)) this.step(w, dt, now);
    for (const w of this.folk) {
      if (!inView.includes(w.net)) continue;
      const p = this.at(w);
      if (p.lat < sw1.lat() - padLat || p.lat > ne1.lat() + padLat || p.lng < sw1.lng() - padLng || p.lng > ne1.lng() + padLng) continue;
      const pt = proj.fromLatLngToPoint(new google.maps.LatLng(p.lat, p.lng)); if (!pt) continue;
      const x = (pt.x - nw.x) * scale, y = (pt.y - nw.y) * scale, vis = 1 - this.hidden(w, p);
      if (vis > 0.04 && x > -hpx && y > -hpx && x < W + hpx && y < H + hpx) drawn.push({ w, x, y, vis });
    }
    drawn.sort((a, b) => a.y - b.y);
    const stands: { d: Deco; x: number; y: number; style: string }[] = [];
    for (const n of inView) for (const d of n.decos) {
      const pt = proj.fromLatLngToPoint(new google.maps.LatLng(d.lat, d.lng)); if (!pt) continue;
      const x = (pt.x - nw.x) * scale, y = (pt.y - nw.y) * scale;
      if (x > -hpx * 3 && y > -hpx && x < W + hpx * 3 && y < H + hpx * 3) stands.push({ d, x, y, style: n.style });
    }
    stands.sort((a, b) => a.y - b.y);
    // THE TREES: nothing stands up or sways; as a gust passes over, the leaves of each painted tree stir a pixel or so where they are painted
    for (const n of inView) {
      const t = n.trees; if (!t) continue;
      const size = t.wide / mpp, px = size / t.cut;
      if (size < 8) continue;   // (too small on the screen to be seen stirring)
      for (let i = 0; i < t.at.length; i++) {
        const [lat, lng] = t.at[i];
        if (lat < sw1.lat() - padLat || lat > ne1.lat() + padLat || lng < sw1.lng() - padLng || lng > ne1.lng() + padLng) continue;
        // (where the gust has got to, here: it runs east and a little south)
        const along = lng * 111320 * Math.cos((lat * Math.PI) / 180) - lat * 111320 * 0.5;
        const turn = ((((now * GUST.speed - along) / GUST.apart) % 1) + 1) % 1;
        if (turn > GUST.width) continue;
        const pt = proj.fromLatLngToPoint(new google.maps.LatLng(lat, lng)); if (!pt) continue;
        const x = (pt.x - nw.x) * scale, y = (pt.y - nw.y) * scale;
        if (x < -size || y < -size || x > W + size || y > H + size) continue;
        const force = Math.sin((turn / GUST.width) * Math.PI), own = lat * 91000 + lng * 57000;
        const dx = (Math.sin(now * 11 + own) * 1.5 + 0.5) * px * force, dy = Math.cos(now * 14 + own * 1.7) * 0.9 * px * force;
        const sx = (i % t.cols) * t.cut, sy = Math.floor(i / t.cols) * t.cut * 2;
        g.globalAlpha = fade * Math.min(1, force * 1.6);
        g.drawImage(t.sheet, sx, sy, t.cut, t.cut, x - size / 2 + dx, y - size / 2 + dy, size, size);
        g.drawImage(t.sheet, sx, sy + t.cut, t.cut, t.cut, x - size / 2 - dx * 0.7, y - size / 2 - dy, size, size);
      }
    }
    g.globalAlpha = 1;
    const stand = (): void => {
      const { d, x, y, style } = stands.shift() as (typeof stands)[number];
      g.globalAlpha = fade;
      if (d.kind === 'banner') { banner(g, x, y, hpx, now, d.seed, style); return; }
      const im = lifePicture('stall'); if (!im) return;
      const tall = hpx * 1.7, wide = tall * (im.naturalWidth / im.naturalHeight);
      g.save(); g.translate(x, y); if (d.seed < 0.5) g.scale(-1, 1); g.drawImage(im, -wide / 2, -tall, wide, tall); g.restore();
    };
    for (const { w, x, y, vis } of drawn) {
      g.globalAlpha = fade * vis;   // (behind a building's body a person fades out, and comes back out of the other side)
      if (w.mode === 'approach' && zoom >= DEEDS_FROM) preloadActs(w.kind, ['sit', 'raise', 'busy'], true);   // (only for those seen, a moment before they need them)
      const still = w.mode === 'there' || w.mode === 'stand';
      if (w.beast) {
        // on a street that runs up and down the screen a cart is shown from the front or from behind
        const up = w.net.lat[w.to] - w.net.lat[w.at], across = (w.net.lng[w.to] - w.net.lng[w.at]) * Math.cos((w.net.lat[w.at] * Math.PI) / 180);
        const end = !w.chases && (w.beast === 'cart' || w.beast === 'vendor') && Math.abs(up) > Math.abs(across) * 1.2 ? (up > 0 ? 'away' : 'toward') : null;
        const b = BEASTS[w.beast], shade = (rx: number): void => { g.fillStyle = 'rgba(0,0,0,0.26)'; g.beginPath(); g.ellipse(x, y, rx, hpx * 0.07, 0, 0, Math.PI * 2); g.fill(); };
        if (w.beast === 'vendor') {   // one of the townsfolk, walking, with the handcart pushed ahead
          const cart = lifePicture(end ? `handcart-${end}` : 'handcart'), strip = walkStrip(w.kind, true), s = WALK_SHEETS[w.kind];
          if (!cart || !strip || !s) continue;
          const tall = hpx * b.tall, wide = tall * (cart.naturalWidth / cart.naturalHeight), fw = hpx * (s.w / s.h);
          const f = still ? 0 : Math.floor((w.dist / (s.cycle * hpx * mpp) + w.phase / 4) * s.n) % s.n;
          const man = (dx: number, dy: number): void => { g.drawImage(strip, f * Math.round(s.w / 2), 0, Math.round(s.w / 2), Math.round(s.h / 2), dx - fw / 2, dy - hpx, fw, hpx); };
          shade(wide * 0.45);
          g.save(); g.translate(x, y); if (w.face < 0) g.scale(-1, 1);
          if (end === 'toward') { man(0, -hpx * 0.3); g.drawImage(cart, -wide / 2, -tall, wide, tall); }
          else if (end === 'away') { g.drawImage(cart, -wide / 2, -tall - hpx * 0.25, wide, tall); man(0, hpx * 0.12); }
          else { g.drawImage(cart, -wide * 0.3, -tall, wide, tall); man(-wide * 0.34, 0); }
          g.restore();
          continue;
        }
        const strip = lifeStrip(end ? `${w.beast}-${end}` : w.beast); if (!strip) continue;
        const tall = hpx * (end ? CART_END_TALL : b.tall), wide = tall * (strip.w / strip.h);
        const f = still ? 0 : Math.floor((w.dist / (b.stride * hpx * mpp) + w.phase / 4) * strip.n) % strip.n;
        shade(wide * 0.36);
        g.save(); g.translate(x, y); if (w.face < 0 && !end) g.scale(-1, 1);
        g.drawImage(strip.im, f * strip.w, 0, strip.w, strip.h, -wide / 2, -tall, wide, tall);
        const bunch = w.balloons ? lifePicture('balloons') : null;
        if (bunch) {   // (the bunch bobs on its strings above the raised hand)
          const bh = hpx * 0.8, bw = bh * (bunch.naturalWidth / bunch.naturalHeight), sway = Math.sin(now * 2.3 + w.phase * 3) * hpx * 0.05;
          g.drawImage(bunch, wide * 0.3 - bw * 0.85 + sway, -tall * 0.93 - bh, bw, bh);
        }
        g.restore();
        continue;
      }
      const shadow = (rx: number): void => { g.fillStyle = 'rgba(0,0,0,0.28)'; g.beginPath(); g.ellipse(x, y, rx, hpx * 0.06, 0, 0, Math.PI * 2); g.fill(); };
      const sh = still && w.deed && zoom >= DEEDS_FROM ? shot(w.kind, w.deed, now - w.since, w.hold, true) : null;
      if (sh) {   // working or sitting: the strip, with whatever is held drawn in the hands
        const k = hpx / 200, { act } = sh;
        shadow(hpx * 0.16);
        g.save(); g.translate(x, y); if (w.face < 0) g.scale(-1, 1);
        const sw = Math.round(act.w / 2), sheetH = Math.round(act.h / 2);   // (a frame of the half-size strip)
        g.drawImage(sh.img, sh.frame * sw, 0, sw, sheetH, -act.ax * k, -act.ay * k, act.w * k, act.h * k);
        if (w.prop && sh.hand) { const im = picture(propUrl(w.prop)), at = held(w.prop, sh.hand); if (im) g.drawImage(im, (at.x - act.ax) * k, (at.y - act.ay) * k, at.w * k, at.h * k); }
        g.restore();
        continue;
      }
      const strip = still ? null : walkStrip(w.kind, true);
      if (strip) {   // (a real walk: the frame follows the ground covered, so the feet hold the road instead of gliding over it)
        const s = WALK_SHEETS[w.kind], f = Math.floor((w.dist / (s.cycle * hpx * mpp) + w.phase / 4) * s.n) % s.n, fw = hpx * (s.w / s.h);
        shadow(hpx * 0.14);
        g.save(); g.translate(x, y); if (w.face < 0) g.scale(-1, 1); g.drawImage(strip, f * Math.round(s.w / 2), 0, Math.round(s.w / 2), Math.round(s.h / 2), -fw / 2, -hpx, fw, hpx); g.restore();
        continue;
      }
      const im = sprite(w.kind, still && (w.deed === 'work' || w.deed === 'sit') ? w.deed : 'stand'); if (!im) continue;   // (a people whose strips are not made yet show their stills)
      const wpx = hpx * (im.naturalWidth / im.naturalHeight), ox = w.mode === 'stand' || (w.mode === 'there' && !w.to2) ? Math.sin(w.phase * 7.3) * hpx * 0.16 : 0;   // (people who stop at the same crossing stand side by side)
      shadow(wpx * 0.32);
      g.save(); g.translate(x + ox, y); if (w.face < 0) g.scale(-1, 1); g.drawImage(im, -wpx / 2, -hpx, wpx, hpx); g.restore();
    }
    g.globalAlpha = 1;
    // the buildings stand in front of the walkers: whatever part of anyone falls on a roof or wall is cut away, so they pass behind and come out again, and never walk over the rooftops
    g.globalCompositeOperation = 'destination-out';
    for (const n of inView) {
      if (!n.hide) continue;
      const a = proj.fromLatLngToPoint(new google.maps.LatLng(n.bounds[2], n.bounds[1])), b = proj.fromLatLngToPoint(new google.maps.LatLng(n.bounds[0], n.bounds[3]));
      if (a && b) g.drawImage(n.hide.cut, (a.x - nw.x) * scale, (a.y - nw.y) * scale, (b.x - a.x) * scale, (b.y - a.y) * scale);
    }
    g.globalCompositeOperation = 'source-over';
    while (stands.length) stand();   // (stalls and banners stand on clear ground: they go on after the cut, so a banner's cloth is never sliced by the roof behind it)
  };
  /** How hidden a walker is by the buildings (0 clear .. 1 behind a building's body): read from the neighbourhood's hide picture. */
  private hidden(w: Walker, p: { lat: number; lng: number }): number {
    const n = w.net, hd = n.hide; if (!hd) return 0;
    const [S, W, N, E] = n.bounds, x = Math.floor(((p.lng - W) / (E - W)) * hd.w), y = Math.floor(((N - p.lat) / (N - S)) * hd.h);
    return x < 0 || y < 0 || x >= hd.w || y >= hd.h ? 0 : hd.d[y * hd.w + x] / 255;
  }
  private at(w: Walker): { lat: number; lng: number } {
    const was = w.chases?.trail?.[0];
    if (was) { w.face = was.face; return was; }
    const n = w.net, a = w.at, b = w.to, q = w.to2;
    if (q && w.mode !== 'walk' && w.mode !== 'stand') { const t = Math.max(0, Math.min(1, w.t)); return { lat: n.lat[b] + (q.lat - n.lat[b]) * t, lng: n.lng[b] + (q.lng - n.lng[b]) * t }; }
    return { lat: n.lat[a] + (n.lat[b] - n.lat[a]) * w.t, lng: n.lng[a] + (n.lng[b] - n.lng[a]) * w.t };
  }
}
