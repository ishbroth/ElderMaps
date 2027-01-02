// A Viviograph opened from the anthology, on black: the one neighbourhood ("Village"), or, after HOLD, every neighbourhood this traveller has had drawn in the same city, each where it truly
// lies, with nothing between them. The little folk and the ships move in it (lib/folk.ts, lib/ships.ts, given a stand-in for the map), and SAVE, PRINT and SHARE take the view's picture with
// them standing in it: the whole of it, poster sized.
import { useEffect, useRef, useState } from 'react';
import type { Hood } from './lib/atlasTiles';
import { GAZETTEER_ZOOM, gazetteerStore, hoodsOf } from './lib/atlasTiles';
import { FolkLayer, releaseFolk } from './lib/folk';
import { ShipLayer } from './lib/ships';
import type { GazetteerItem } from './lib/gazetteerPictures';
import { printBlob, saveBlob, shareBlob } from './lib/save';

interface Meta { zoom: number; bounds: { south: number; west: number; north: number; east: number }; tiles: Record<string, [number, number, number, number]>; stamp?: number }
interface Square { dir: string; hood: Hood; meta: Meta }
interface View { x: number; y: number; z: number }
interface Box { x0: number; y0: number; x1: number; y1: number }

// (the map's own flat projection: the world is 256 units across)
const wx = (lng: number): number => ((lng + 180) / 360) * 256;
const wy = (lat: number): number => (0.5 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / (2 * Math.PI)) * 256;
const lngOf = (x: number): number => (x / 256) * 360 - 180;
const latOf = (y: number): number => (Math.atan(Math.exp((0.5 - y / 256) * 2 * Math.PI)) - Math.PI / 4) * (360 / Math.PI);
const boxOf = (list: Square[]): Box => ({
  x0: Math.min(...list.map((s) => wx(s.meta.bounds.west))), y0: Math.min(...list.map((s) => wy(s.meta.bounds.north))),
  x1: Math.max(...list.map((s) => wx(s.meta.bounds.east))), y1: Math.max(...list.map((s) => wy(s.meta.bounds.south))),
});
const fitZoom = (b: Box, w: number, h: number): number => Math.log2(Math.min(w / (b.x1 - b.x0), h / (b.y1 - b.y0)));

/** What the walkers and the ships ask of a Google map, answered for this view. */
function standIn(view: () => View, size: () => [number, number]): google.maps.Map {
  const point = (lat: number, lng: number) => ({ lat: () => lat, lng: () => lng });
  return {
    getZoom: () => view().z,
    getHeading: () => 0,
    getProjection: () => ({ fromLatLngToPoint: (p: google.maps.LatLng) => ({ x: wx(p.lng()), y: wy(p.lat()) }) }),
    getBounds: () => {
      const v = view(), [w, h] = size(), s = 2 ** v.z, n = latOf(v.y - h / 2 / s), so = latOf(v.y + h / 2 / s), we = lngOf(v.x - w / 2 / s), e = lngOf(v.x + w / 2 / s);
      return { getSouthWest: () => point(so, we), getNorthEast: () => point(n, e), getCenter: () => point(latOf(v.y), lngOf(v.x)) };
    },
  } as unknown as google.maps.Map;
}

const tiles = new Map<string, ImageBitmap | 'wait' | 'none'>();
function tile(url: string, ready: () => void): ImageBitmap | null {
  const have = tiles.get(url);
  if (have) return typeof have === 'string' ? null : have;
  tiles.set(url, 'wait');
  void fetch(url).then(async (r) => { tiles.set(url, r.ok ? await createImageBitmap(await r.blob()) : 'none'); ready(); }).catch(() => { tiles.delete(url); });
  // (a phone's memory is short: the oldest pictures are let go of)
  for (const [k, v] of tiles) { if (tiles.size <= 320) break; if (v !== 'wait') { if (v !== 'none') v.close(); tiles.delete(k); } }
  return null;
}
const urlOf = (s: Square, z: number, x: number, y: number): string => `${gazetteerStore}${s.dir}/${z}/${x}/${y}.webp?v=${s.meta.stamp ?? 0}`;
const levelOf = (s: Square, z: number): number => Math.max(Math.min(...Object.keys(s.meta.tiles).map(Number)), Math.min(s.meta.zoom, z));
/** The tiles of one square that fall inside a view w by h across, with where each goes. */
function tilesIn(s: Square, v: View, w: number, h: number, level: number): { url: string; x: number; y: number; d: number }[] {
  const tz = levelOf(s, level), box = s.meta.tiles[tz], out: { url: string; x: number; y: number; d: number }[] = [];
  if (!box) return out;
  const d = 2 ** (v.z - tz) * 256;
  for (let x = box[0]; x <= box[2]; x++) for (let y = box[1]; y <= box[3]; y++) {
    const px = (x * 256 / 2 ** tz - v.x) * 2 ** v.z + w / 2, py = (y * 256 / 2 ** tz - v.y) * 2 ** v.z + h / 2;
    if (px > w || py > h || px + d < 0 || py + d < 0) continue;
    out.push({ url: urlOf(s, tz, x, y), x: px, y: py, d });
  }
  return out;
}

/** The whole of the view's picture, black between, with the ships and the little folk standing where they are caught. */
async function snapshot(list: Square[], metro: string): Promise<Blob> {
  const b = boxOf(list), pad = 0.02 * Math.max(b.x1 - b.x0, b.y1 - b.y0);
  const ww = b.x1 - b.x0 + pad * 2, wh = b.y1 - b.y0 + pad * 2;
  const finest = 2 ** Math.max(...list.map((s) => s.meta.zoom));
  const k = Math.min(finest, 4096 / Math.max(ww, wh));   // (the largest picture a phone can hold)
  const W = Math.round(ww * k), H = Math.round(wh * k), z = Math.log2(k);
  const view: View = { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, z };
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const g = out.getContext('2d') as CanvasRenderingContext2D;
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = 'high';
  let wanted = 0, got = 0;
  for (const s of list) {
    const need = tilesIn(s, view, W, H, Math.ceil(z - 0.25));
    wanted += need.length;
    for (let i = 0; i < need.length; i += 16) await Promise.all(need.slice(i, i + 16).map(async (t) => {
      try { const r = await fetch(t.url); if (!r.ok) { wanted--; return; } const im = await createImageBitmap(await r.blob()); g.drawImage(im, t.x, t.y, t.d + 0.7, t.d + 0.7); im.close(); got++; } catch { /* counted below */ }
    }));
  }
  if (got < wanted * 0.9) throw new Error('too much of it is missing');
  // the ships and the folk: set down on a hidden stand-in of the same size and given a little while to arrive
  const dpr = Math.min(2, window.devicePixelRatio || 1), box = document.createElement('div');
  box.style.cssText = `position:fixed;left:-100000px;top:0;width:${W / dpr}px;height:${H / dpr}px;overflow:hidden`;
  document.body.appendChild(box);
  const map = standIn(() => ({ ...view, z: z - Math.log2(dpr) }), () => [W / dpr, H / dpr]);
  const hoods = list.map((s) => s.hood);
  const ships = new ShipLayer(map, box, hoods), folk = new FolkLayer(map, box, hoods, metro);
  ships.from = 0; folk.from = 0; folk.bounded = true;
  try {
    await new Promise((r) => window.setTimeout(r, Math.min(14000, 2500 + 1400 * list.length)));
    for (const cv of [box.querySelector<HTMLCanvasElement>('canvas.em-ships'), box.querySelector<HTMLCanvasElement>('canvas.em-folk')]) if (cv && cv.width) g.drawImage(cv, 0, 0, W, H);
  } finally { ships.destroy(); folk.destroy(); box.remove(); }
  const blob = await new Promise<Blob | null>((res) => out.toBlob(res, 'image/jpeg', 0.92));
  out.width = 0; out.height = 0;
  if (!blob) throw new Error('no picture');
  return blob;
}

export default function CityHold({ items, start, cityName, onClose }: { /** Every Viviograph owned in this city. */ items: GazetteerItem[]; start: string; cityName: string; onClose: () => void }) {
  const first = items.find((i) => i.id === start) ?? items[0];
  const metro = first.gaz.metro;
  const [all, setAll] = useState<Square[] | null>(null);
  const [held, setHeld] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const stage = useRef<HTMLDivElement>(null);
  const base = useRef<HTMLCanvasElement>(null);
  const view = useRef<View>({ x: 0, y: 0, z: 15 });
  const limits = useRef<{ min: number; box: Box }>({ min: 12, box: { x0: 0, y0: 0, x1: 256, y1: 256 } });
  const dirty = useRef(true);
  const shown = useRef<Square[]>([]);

  useEffect(() => {
    let off = false;
    void (async () => {
      const list = await Promise.all(items.map(async (it): Promise<Square | null> => {
        const hood = (await hoodsOf(it.gaz.metro)).find((h) => `gaz:${it.gaz.metro}:${h.id}` === it.id);
        const meta = await fetch(`${gazetteerStore}${it.gaz.dir}/meta.json?t=${Date.now()}`, { cache: 'no-store' }).then((r) => (r.ok ? (r.json() as Promise<Meta>) : null)).catch(() => null);
        return hood && meta ? { dir: it.gaz.dir, hood: { ...hood, dir: it.gaz.dir }, meta } : null;
      }));
      if (off) return;
      const area = (s: Square) => (s.meta.bounds.north - s.meta.bounds.south) * (s.meta.bounds.east - s.meta.bounds.west);
      setAll(list.filter((s): s is Square => !!s).sort((a, b) => area(a) - area(b)));
    })();
    return () => { off = true; };
  }, [metro]); // eslint-disable-line react-hooks/exhaustive-deps

  // what is shown, and where the view opens
  useEffect(() => {
    const el = stage.current;
    if (!all || !el) return;
    const own = all.find((s) => s.dir === first.gaz.dir) ?? all[0];
    if (!own) return;
    const list = held ? all : [own];
    shown.current = list;
    const frame = () => {
      const w = el.clientWidth, h = el.clientHeight, b = boxOf(list), fit = fitZoom(b, w * 0.96, (h - 150) * 0.98);
      // the whole city, but never farther out than the map shows Viviographs: beyond that it is dragged about
      const z = held ? Math.max(GAZETTEER_ZOOM, fit) : fit;
      const centre = z > fit + 0.01 ? boxOf([own]) : b;
      view.current = { x: (centre.x0 + centre.x1) / 2, y: (centre.y0 + centre.y1) / 2, z };
      limits.current = { min: z, box: b };
      dirty.current = true;
    };
    frame();
    const map = standIn(() => view.current, () => [el.clientWidth, el.clientHeight]);
    const hoods = list.map((s) => s.hood);
    const ships = new ShipLayer(map, el, hoods), folk = new FolkLayer(map, el, hoods, metro);
    folk.bounded = true;
    ships.from = 12; folk.from = held ? 12 : 14;   // (seen moving here from farther out than on the map)
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const cv = base.current;
      if (!cv || !dirty.current) return;
      dirty.current = false;
      const w = el.clientWidth, h = el.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      const g = cv.getContext('2d') as CanvasRenderingContext2D;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
      for (const s of shown.current) for (const t of tilesIn(s, view.current, w, h, Math.round(view.current.z + Math.log2(dpr)))) { const im = tile(t.url, () => { dirty.current = true; }); if (im) g.drawImage(im, t.x, t.y, t.d + 0.7, t.d + 0.7); }
    };
    raf = requestAnimationFrame(draw);
    window.addEventListener('resize', frame);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', frame); ships.destroy(); folk.destroy(); releaseFolk(); };
  }, [all, held]); // eslint-disable-line react-hooks/exhaustive-deps

  // dragging, pinching, the wheel and the double tap
  const ptrs = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(false);
  const lastTap = useRef(0);
  const move = (dx: number, dy: number, zoomBy: number, at: { x: number; y: number }) => {
    const el = stage.current;
    if (!el) return;
    const r = el.getBoundingClientRect(), v = view.current, { min, box } = limits.current;
    const z = Math.max(min, Math.min(20, v.z + zoomBy)), ax = at.x - r.left - r.width / 2, ay = at.y - r.top - r.height / 2;
    const x = v.x + ax / 2 ** v.z - ax / 2 ** z - dx / 2 ** z, y = v.y + ay / 2 ** v.z - ay / 2 ** z - dy / 2 ** z;
    view.current = { z, x: Math.max(box.x0, Math.min(box.x1, x)), y: Math.max(box.y0, Math.min(box.y1, y)) };
    dirty.current = true;
  };
  const points = () => [...ptrs.current.values()];
  const middle = () => { const p = points(); return p.length > 1 ? { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2 } : p[0]; };
  const apart = () => { const p = points(); return p.length > 1 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0; };

  const take = async (how: 'save' | 'print' | 'share') => {
    if (busy || !shown.current.length) return;
    setBusy(true); setNote('PAINTING YOUR PICTURE…');
    const name = held ? cityName : first.name, file = `${name.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'viviograph'}.jpg`;
    try {
      const blob = await snapshot(shown.current, metro);
      if (how === 'print') { if (!printBlob(blob)) { setNote('Allow pop-ups to print'); return; } }
      else if (how === 'share') await shareBlob(blob, file, name);
      else await saveBlob(blob, file, name);
      setNote('');
    } catch { setNote('That could not be done. Try again in a moment.'); } finally { setBusy(false); }
  };

  return (
    <div className="em-hold" role="dialog" aria-label={held ? cityName : first.name}>
      <div
        ref={stage}
        className="em-hold-stage"
        onPointerDown={(e) => { (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptrs.current.size === 1) moved.current = false; }}
        onPointerMove={(e) => {
          if (!ptrs.current.has(e.pointerId)) return;
          const was = middle(), d = apart();
          ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          const now = middle(), d2 = apart();
          if (Math.hypot(now.x - was.x, now.y - was.y) > 3 || ptrs.current.size > 1) moved.current = true;
          move(now.x - was.x, now.y - was.y, d > 0 && d2 > 0 ? Math.log2(d2 / d) : 0, now);
        }}
        onPointerUp={(e) => {
          ptrs.current.delete(e.pointerId);
          if (ptrs.current.size || moved.current) return;
          const t = Date.now();
          if (t - lastTap.current < 320) { lastTap.current = 0; move(0, 0, view.current.z > limits.current.min + 0.2 ? -20 : 1.4, { x: e.clientX, y: e.clientY }); return; }
          lastTap.current = t;
        }}
        onPointerCancel={(e) => { ptrs.current.delete(e.pointerId); }}
        onWheel={(e) => move(0, 0, -e.deltaY * 0.002, { x: e.clientX, y: e.clientY })}
      >
        <canvas ref={base} className="em-hold-base" />
      </div>
      <div className="em-hold-top">
        <button type="button" disabled={busy || !all} onClick={() => void take('save')}>SAVE</button>
        <button type="button" disabled={busy || !all} onClick={() => void take('print')}>PRINT</button>
        <button type="button" disabled={busy || !all} onClick={() => void take('share')}>SHARE</button>
        <button type="button" aria-label="Close" onClick={onClose}>×</button>
      </div>
      {(note || !all) && <p className="em-hold-note" role="status">{note || 'UNROLLING…'}</p>}
      <div className="em-hold-bottom">
        <button type="button" disabled={!all} onClick={() => setHeld((h) => !h)}>{held ? 'VILLAGE' : 'HOLD'}</button>
      </div>
    </div>
  );
}
