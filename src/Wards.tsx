// The wards: the folk who come to live in the house (the twin of the settlers of WastelandMaps). A ward arrives with the third room and with every fourth slot after it; the traveller chooses their people, sex and name.
// They wander through the doorways and halls of their level, sit on seats, lie on beds and stand at the work of the room, always round the furniture and never through it.
// The rules (when they come, happiness, crowding, leaving and thefts) are in lib/house.ts and are enforced by the `house` function; this file is what they look like and how they move.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CHARACTER_TYPES } from './lib/account';
import { SETTLER_NAME_MAX, WARD_RACES, cleanSettlerName, openCell, roomAt, type Settler, type VaultHome, type VaultRoom } from './lib/house';
import { CELL, roomRect, type Rect } from './lib/houseLayout';
import { wardNameFor } from './lib/names';
import { WALK_SHEETS, walkStrip } from './lib/walkSheets';
import { held, holdFor, lasts, preloadActs, propUrl, shot, type Deed, type Prop } from './lib/actor';

const BASE = import.meta.env.BASE_URL;
const DIRS: [number, number][] = [[-1, 0], [1, 0], [0, -1], [0, 1]];

interface Pt { x: number; y: number }
type Pose = 'stand' | 'walk' | 'sit' | 'lie' | 'work';
interface Box { x: number; y: number; w: number; d: number }
interface Sim { id: number; level: number; x: number; y: number; path: Pt[]; face: 1 | -1; pose: Pose; until: number; phase: number; cur: { pose: Pose; x: number; y: number; face: 1 | -1; hold: number; from: Pt; piece: string } | null; since: number; hold: number; seat: string | null; gait: number; last: [number, number] | null }

/** What a piece of furniture is for: sitting, lying, or standing at it to work. */
const USE: Record<string, { pose: Pose; hold: [number, number] }> = {
  couch: { pose: 'sit', hold: [8, 14] }, armchair: { pose: 'sit', hold: [8, 14] }, seating: { pose: 'sit', hold: [10, 18] }, desk: { pose: 'sit', hold: [8, 14] }, table: { pose: 'sit', hold: [7, 12] }, bar: { pose: 'sit', hold: [6, 11] },
  bed: { pose: 'lie', hold: [12, 22] },
  pooltable: { pose: 'work', hold: [9, 16] }, pinball: { pose: 'work', hold: [8, 15] }, dartboard: { pose: 'work', hold: [6, 12] }, game: { pose: 'work', hold: [8, 15] }, punchbowl: { pose: 'work', hold: [3, 6] }, snackbar: { pose: 'work', hold: [4, 8] },
  ironingboard: { pose: 'work', hold: [6, 10] }, dryer: { pose: 'work', hold: [4, 7] }, fishtank: { pose: 'stand', hold: [3, 7] }, entertainment: { pose: 'stand', hold: [4, 8] }, weaponrack: { pose: 'work', hold: [4, 8] }, armorstand: { pose: 'work', hold: [4, 8] },
  stove: { pose: 'work', hold: [6, 10] }, sinkcabinets: { pose: 'work', hold: [5, 9] }, craftingtable: { pose: 'work', hold: [7, 12] }, toolchest: { pose: 'work', hold: [5, 9] }, easel: { pose: 'work', hold: [7, 12] },
  piano: { pose: 'work', hold: [7, 13] }, harp: { pose: 'work', hold: [7, 13] }, drums: { pose: 'work', hold: [7, 12] }, guitar: { pose: 'work', hold: [7, 12] }, instrument: { pose: 'work', hold: [7, 12] },
  bookshelf: { pose: 'work', hold: [4, 8] }, tv: { pose: 'stand', hold: [4, 8] }, washer: { pose: 'work', hold: [4, 7] }, fridge: { pose: 'work', hold: [2, 4] }, plant: { pose: 'work', hold: [3, 6] },
};
/** What is in their hands at a piece of furniture, where something is. */
const PROPS: Record<string, Prop> = {
  sinkcabinets: 'plate', washer: 'cloth', dryer: 'cloth', ironingboard: 'cloth', stove: 'spoon', easel: 'brush', craftingtable: 'hammer', toolchest: 'hammer', weaponrack: 'cloth', armorstand: 'cloth', bookshelf: 'book', plant: 'can', snackbar: 'goods',
};
const between = (lo: number, hi: number): number => lo + Math.random() * (hi - lo);
const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
const cellOf = (x: number, y: number): [number, number] => [Math.max(0, Math.floor(x / CELL)), Math.max(0, Math.floor(y / CELL))];

interface Ctx {
  vault: VaultHome;
  has: (lv: number, c: number, r: number) => boolean;
  /** The pieces in a room as boxes on its floor. */
  boxesOf: (room: VaultRoom) => { id: string; box: Box }[];
}

const rectOf = (ctx: Ctx, room: VaultRoom): Rect => roomRect(room, ctx.has);
const within = (b: Box, x: number, y: number, m: number): boolean => x > b.x - m && x < b.x + b.w + m && y > b.y - m && y < b.y + b.d + m;
function blocked(ctx: Ctx, room: VaultRoom, x: number, y: number): boolean {
  const r = rectOf(ctx, room);
  if (room.type === 'hallway' || room.type === 'stairs') return false;
  if (x < r.x + 10 || x > r.x + r.w - 10 || y < r.y + 10 || y > r.y + r.d - 10) return true;
  return ctx.boxesOf(room).some((b) => within(b.box, x, y, 7));
}
function clear(ctx: Ctx, room: VaultRoom, p: Pt, q: Pt): boolean {
  const n = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / 3));
  for (let i = 1; i < n; i++) if (blocked(ctx, room, p.x + ((q.x - p.x) * i) / n, p.y + ((q.y - p.y) * i) / n)) return false;
  return true;
}
/** Across one room around its furniture: straight if that is clear, else a search over a grid, pulled tight. */
function avoid(ctx: Ctx, room: VaultRoom, from: Pt, to: Pt): Pt[] {
  if (clear(ctx, room, from, to)) return [to];
  const r = rectOf(ctx, room), step = 6, x0 = r.x + 10, y0 = r.y + 10;
  const nx = Math.max(2, Math.floor((r.w - 20) / step) + 1), ny = Math.max(2, Math.floor((r.d - 20) / step) + 1);
  const ok = (i: number, j: number) => i >= 0 && j >= 0 && i < nx && j < ny && !blocked(ctx, room, x0 + i * step, y0 + j * step);
  const near = (p: Pt): [number, number] | null => {
    const ci = Math.max(0, Math.min(nx - 1, Math.round((p.x - x0) / step))), cj = Math.max(0, Math.min(ny - 1, Math.round((p.y - y0) / step)));
    for (let k = 0; k <= 8; k++) for (let dj = -k; dj <= k; dj++) for (let di = -k; di <= k; di++) if (Math.max(Math.abs(di), Math.abs(dj)) === k && ok(ci + di, cj + dj)) return [ci + di, cj + dj];
    return null;
  };
  const s = near(from), g = near(to);
  if (!s || !g) return [to];
  const id = (i: number, j: number) => j * nx + i;
  const best = new Map<number, number>([[id(s[0], s[1]), 0]]);
  const came = new Map<number, number>();
  const open: { f: number; i: number; j: number }[] = [{ f: 0, i: s[0], j: s[1] }];
  let found = false;
  while (open.length) {
    let k = 0;
    for (let m = 1; m < open.length; m++) if (open[m].f < open[k].f) k = m;
    const { i, j } = open.splice(k, 1)[0];
    if (i === g[0] && j === g[1]) { found = true; break; }
    const here = best.get(id(i, j)) as number;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const ni = i + di, nj = j + dj;
      if (!ok(ni, nj) || (di !== 0 && dj !== 0 && (!ok(i + di, j) || !ok(i, j + dj)))) continue;
      const cost = here + (di !== 0 && dj !== 0 ? 1.414 : 1);
      if (cost < (best.get(id(ni, nj)) ?? Infinity)) { best.set(id(ni, nj), cost); came.set(id(ni, nj), id(i, j)); open.push({ f: cost + Math.hypot(ni - g[0], nj - g[1]), i: ni, j: nj }); }
    }
  }
  if (!found) return [to];
  const cells: Pt[] = [];
  for (let at: number | undefined = id(g[0], g[1]); at !== undefined; at = came.get(at)) cells.unshift({ x: x0 + (at % nx) * step, y: y0 + Math.floor(at / nx) * step });
  const pts = [from, ...cells, to], out: Pt[] = [];
  let i = 0;
  while (i < pts.length - 1) { let j = pts.length - 1; while (j > i + 1 && !clear(ctx, room, pts[i], pts[j])) j--; out.push(pts[j]); i = j; }
  return out;
}

// ---- from room to room: through the doorways of touching rooms on one level (a stairwell only at its open end) ----
type Cell = { c: number; r: number };
const key = (n: Cell): string => `${n.c},${n.r}`;
function stepsFrom(v: VaultHome, level: number, n: Cell): Cell[] {
  const room = roomAt(v, level, n.c, n.r); if (!room) return [];
  const out: Cell[] = [];
  for (const [dc, dr] of DIRS) {
    const c = n.c + dc, r = n.r + dr, o = roomAt(v, level, c, r);
    if (!o) continue;
    if (room.type === 'stairs') { const oc = openCell(room); if (oc && (oc[0] !== c || oc[1] !== r)) continue; }
    if (o.type === 'stairs') { const oc = openCell(o); if (oc && (oc[0] !== n.c || oc[1] !== n.r)) continue; }
    out.push({ c, r });
  }
  return out;
}
function chainTo(v: VaultHome, level: number, from: Cell, goal: Cell): Cell[] | null {
  const prev = new Map<string, Cell | null>([[key(from), null]]);
  const queue: Cell[] = [from];
  for (let i = 0; i < queue.length; i++) {
    const n = queue[i];
    if (n.c === goal.c && n.r === goal.r) break;
    for (const m of stepsFrom(v, level, n)) { if (prev.has(key(m))) continue; prev.set(key(m), n); queue.push(m); }
  }
  if (!prev.has(key(goal))) return null;
  const chain: Cell[] = [];
  for (let at: Cell | null = goal; at; at = prev.get(key(at)) ?? null) chain.unshift(at);
  return chain;
}
function reachable(v: VaultHome, level: number, from: Cell): VaultRoom[] {
  const seen = new Set<VaultRoom>(), queue: Cell[] = [from], done = new Set<string>([key(from)]);
  for (let i = 0; i < queue.length; i++) {
    const room = roomAt(v, level, queue[i].c, queue[i].r);
    if (room && room.type !== 'stairs') seen.add(room);
    for (const m of stepsFrom(v, level, queue[i])) { if (done.has(key(m))) continue; done.add(key(m)); queue.push(m); }
  }
  return [...seen];
}
/** The doorway points to pass through along a chain of cells. */
function doorways(ctx: Ctx, level: number, chain: Cell[]): Pt[] {
  const out: Pt[] = [];
  for (let i = 1; i < chain.length; i++) {
    const a = chain[i - 1], b = chain[i], ra = roomAt(ctx.vault, level, a.c, a.r), rb = roomAt(ctx.vault, level, b.c, b.r);
    if (!ra || !rb || ra === rb) continue;
    const A = rectOf(ctx, ra), B = rectOf(ctx, rb);
    if (b.r === a.r) {
      const dir = b.c > a.c ? 1 : -1, y = A.yc ?? B.yc ?? (Math.max(A.y, B.y) + Math.min(A.y + A.d, B.y + B.d)) / 2;
      out.push({ x: dir > 0 ? A.x + A.w - 9 : A.x + 9, y }, { x: dir > 0 ? B.x + 9 : B.x + B.w - 9, y });
    } else {
      const dir = b.r > a.r ? 1 : -1, x = A.xc ?? B.xc ?? (Math.max(A.x, B.x, b.c * CELL) + Math.min(A.x + A.w, B.x + B.w, (b.c + 1) * CELL)) / 2;
      out.push({ x, y: dir > 0 ? A.y + A.d - 9 : A.y + 9 }, { x, y: dir > 0 ? B.y + 9 : B.y + B.d - 9 });
    }
  }
  return out;
}
function walkTo(ctx: Ctx, level: number, from: Pt, to: Pt): Pt[] | null {
  const f = cellOf(from.x, from.y), t = cellOf(to.x, to.y);
  const fc = { c: f[0], r: f[1] }, tc = { c: t[0], r: t[1] };
  if (!roomAt(ctx.vault, level, fc.c, fc.r) || !roomAt(ctx.vault, level, tc.c, tc.r)) return null;
  const chain = chainTo(ctx.vault, level, fc, tc);
  if (!chain) return null;
  const rough = [...doorways(ctx, level, chain), to];
  const out: Pt[] = [];
  let prev = from;
  for (const q of rough) {
    const rp = roomAt(ctx.vault, level, ...cellOf(prev.x, prev.y)), rq = roomAt(ctx.vault, level, ...cellOf(q.x, q.y));
    if (rp && rp === rq && rp.type !== 'hallway' && rp.type !== 'stairs') out.push(...avoid(ctx, rp, prev, q)); else out.push(q);
    prev = q;
  }
  return out;
}
function freePoint(ctx: Ctx, room: VaultRoom): Pt {
  const r = rectOf(ctx, room);
  for (let i = 0; i < 40; i++) { const p = { x: r.x + r.w * (0.15 + Math.random() * 0.7), y: r.y + r.d * (0.2 + Math.random() * 0.65) }; if (!blocked(ctx, room, p.x, p.y)) return p; }
  return { x: r.xc ?? r.x + r.w / 2, y: r.yc ?? r.y + r.d / 2 };
}

/** What a ward does next: use a piece in a room they can walk to (sit, lie, work), or just wander to an open spot. */
function planNext(ctx: Ctx, s: Sim, sims: Sim[]): void {
  const [hc, hr] = cellOf(s.x, s.y);
  if (!roomAt(ctx.vault, s.level, hc, hr)) return;
  const rooms = reachable(ctx.vault, s.level, { c: hc, r: hr });
  if (!rooms.length) return;
  const room = pick(rooms);
  const roomIdx = ctx.vault.rooms.indexOf(room);
  const taken = new Set(sims.map((o) => o.seat).filter((x): x is string => !!x));
  const opts = Math.random() < 0.75 ? ctx.boxesOf(room).filter((b) => USE[b.id.split(':')[0]] && !taken.has(`${roomIdx}:${b.id}`)) : [];
  let target: Sim['cur'] = null;
  if (opts.length) {
    const b = pick(opts), use = USE[b.id.split(':')[0]];
    const cx = b.box.x + b.box.w / 2, cy = b.box.y + b.box.d / 2;
    const margin = 12;
    const approach = [[b.box.w / 2 + margin, b.box.d / 2 + margin], [-(b.box.w / 2 + margin), b.box.d / 2 + margin], [b.box.w / 2 + margin, -(b.box.d / 2 + margin)], [-(b.box.w / 2 + margin), -(b.box.d / 2 + margin)]]
      .map(([dx, dy]) => ({ x: cx + dx, y: cy + dy })).find((p) => !blocked(ctx, room, p.x, p.y));
    if (approach) {
      const onto = use.pose === 'sit' || use.pose === 'lie';
      const toward: 1 | -1 = cx - cy - (approach.x - approach.y) >= 0 ? 1 : -1;   // (which way the piece lies on the screen)
      // (a sleeper lies along the bed: the lying strip runs down to the right, mirrored it runs down to the left)
      const face: 1 | -1 = use.pose === 'lie' ? (b.box.w >= b.box.d ? 1 : -1) : use.pose === 'sit' ? (approach.x >= cx ? -1 : 1) : toward;
      target = { pose: use.pose, x: onto ? cx : approach.x, y: onto ? cy : approach.y, face, hold: between(use.hold[0], use.hold[1]), from: approach, piece: b.id.split(':')[0] };
      s.seat = `${roomIdx}:${b.id}`;
    }
  }
  if (!target) { const p = freePoint(ctx, room); target = { pose: 'stand', x: p.x, y: p.y, face: Math.random() < 0.5 ? 1 : -1, hold: between(0.8, 3.5), from: p, piece: '' }; s.seat = null; }
  const from = s.cur?.from ?? { x: s.x, y: s.y };
  const way = walkTo(ctx, s.level, from, target.from);
  if (!way) { s.seat = null; s.until = performance.now() + 800; return; }
  s.path = [...(s.cur ? [s.cur.from] : []), ...way];
  s.cur = target; s.pose = 'walk';
}

// ---- what they look like ----
interface Manifest { [key: string]: { [pose: string]: { w: number; h: number } } }
let manifest: Promise<Manifest | null> | null = null;
const loadManifest = (): Promise<Manifest | null> => (manifest ??= fetch(`${BASE}wards/wards.json`).then((r) => (r.ok ? (r.json() as Promise<Manifest>) : null)).catch(() => null));
const spriteKey = (w: Settler): string => `${w.race ?? 'aurelian'}-${w.kind === 'female' ? 'f' : 'm'}`;
const STAND_HEIGHT = 50;

/** The wards moving about the level shown (drawn in the same layer as the rooms, moved by the page's own clock, never by React). */
export function WardLayer({ vault, level, has, boxesOf, toPx }: { vault: VaultHome; level: number; has: (lv: number, c: number, r: number) => boolean; boxesOf: (room: VaultRoom) => { id: string; box: Box }[]; toPx: (x: number, y: number) => [number, number] }) {
  const sims = useRef<Sim[]>([]);
  const imgs = useRef(new Map<number, HTMLDivElement>());
  const ctxRef = useRef<Ctx>({ vault, has, boxesOf });
  ctxRef.current = { vault, has, boxesOf };
  const toPxRef = useRef(toPx); toPxRef.current = toPx;
  const levelRef = useRef(level); levelRef.current = level;
  const [man, setMan] = useState<Manifest | null>(null);
  useEffect(() => { void loadManifest().then(setMan); }, []);
  const manRef = useRef<Manifest | null>(null); manRef.current = man;
  const wards = vault.settlers as Settler[];

  // the sims follow the wards the vault has: a new one comes in at an open spot of a room on its level, one who has left is gone
  useLayoutEffect(() => {
    const ids = new Set(wards.map((w) => w.id));
    sims.current = sims.current.filter((s) => ids.has(s.id));
    const levels = [...new Set(vault.rooms.filter((r) => r.type !== 'stairs').map((r) => r.level))].sort();
    for (const w of wards) {
      if (sims.current.some((s) => s.id === w.id)) continue;
      const lv = levels.length ? levels[w.id % levels.length] : 0;
      const rooms = vault.rooms.filter((r) => r.level === lv && r.type !== 'stairs' && r.type !== 'hallway');
      const room = rooms.length ? rooms[w.id % rooms.length] : vault.rooms[0];
      const p = room ? freePoint(ctxRef.current, room) : { x: 0, y: 0 };
      sims.current.push({ id: w.id, level: room ? room.level : 0, x: p.x, y: p.y, path: [], face: 1, pose: 'stand', until: performance.now() + 500 + Math.random() * 1500, phase: Math.random() * 6, cur: null, since: 0, hold: 0, seat: null, gait: Math.random(), last: null });
    }
  }, [wards.map((w) => w.id).join(','), vault.rooms.length]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { for (const w of wards) preloadActs(spriteKey(w)); }, [wards.map((w) => w.id).join(',')]); // eslint-disable-line react-hooks/exhaustive-deps

  // the clock
  useEffect(() => {
    let raf = 0, last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      const ctx = ctxRef.current, m = manRef.current;
      for (const s of sims.current) {
        const el = imgs.current.get(s.id), w = wards.find((q) => q.id === s.id), who = w ? spriteKey(w) : '';
        if (s.path.length) {
          const t = s.path[0], dx = t.x - s.x, dy = t.y - s.y, dist = Math.hypot(dx, dy), step = 34 * dt;
          if (dist <= step) { s.x = t.x; s.y = t.y; s.path.shift(); if (!s.path.length && s.cur) {
            const deed = s.cur.pose === 'sit' || s.cur.pose === 'lie' || s.cur.pose === 'work' ? s.cur.pose : null;
            s.pose = s.cur.pose; s.face = s.cur.face; s.since = now; s.hold = deed ? holdFor(who, deed, s.cur.hold) : s.cur.hold; s.until = now + (deed ? lasts(deed, s.hold) : s.hold) * 1000;
          } }
          else { s.x += (dx / dist) * step; s.y += (dy / dist) * step; s.pose = 'walk'; s.phase += dt * 3.6; const sx = dx - dy; if (Math.abs(sx) > 0.5) s.face = sx >= 0 ? 1 : -1; }
        } else if (now >= s.until) { s.pose = 'stand'; planNext(ctx, s, sims.current); if (!s.path.length) s.until = now + 700; }
        if (!el || !w) continue;
        const k = who, set = m?.[k];
        if (!set?.stand) { el.style.display = 'none'; continue; }
        const scale = STAND_HEIGHT / set.stand.h;
        let prop = el.firstElementChild as HTMLDivElement | null;
        if (!prop) { prop = document.createElement('div'); prop.style.cssText = 'position:absolute;background-size:100% 100%;display:none'; el.appendChild(prop); }
        // sitting down, lying down, working: a strip played forward, held or looped, and run back to get up
        const deed: Deed | null = s.pose === 'sit' || s.pose === 'lie' || s.pose === 'work' ? s.pose : null;
        const sh = deed ? shot(k, deed, (now - s.since) / 1000, s.hold) : null;
        const onto = deed === 'sit' || deed === 'lie';
        const t = onto && s.cur ? (sh ? sh.p : 1) : 0, gx = s.x + ((s.cur?.x ?? s.x) - s.x) * t, gy = s.y + ((s.cur?.y ?? s.y) - s.y) * t;   // (onto the seat or the bed as they go down)
        const [px, py] = toPxRef.current(gx, gy);
        el.style.display = s.level === levelRef.current ? 'block' : 'none';
        el.style.left = `${px}px`; el.style.top = `${py}px`;
        el.style.zIndex = String(Math.round(1000 + (gx + gy) * 2));
        let holding: Prop | null = null;
        if (sh) {
          const q = STAND_HEIGHT / 200, { act } = sh, lie = deed === 'lie' ? sh.p : 0;
          // the point of the frame that stands on the spot: the feet, and as they lie back, the middle of the body
          const ax = (act.ax + (act.mx - act.ax) * lie) * q, ay = (act.ay * q - STAND_HEIGHT * 0.08) * (1 - lie) + act.my * q * lie;
          if (el.dataset.src !== sh.url) { el.dataset.src = sh.url; el.style.backgroundImage = `url("${sh.url}")`; }
          el.style.width = `${act.w * q}px`; el.style.height = `${act.h * q}px`;
          el.style.backgroundSize = `${act.w * q * act.n}px ${act.h * q}px`;
          el.style.backgroundPosition = `${-sh.frame * act.w * q}px 0`;
          el.style.transformOrigin = `${ax}px ${ay}px`;
          el.style.transform = `translate(${-ax}px, ${-ay}px) scaleX(${s.face})`;
          holding = sh.hand ? PROPS[s.cur?.piece ?? ''] ?? null : null;
          if (holding && sh.hand) {
            const at = held(holding, sh.hand);
            if (prop.dataset.p !== holding) { prop.dataset.p = holding; prop.style.backgroundImage = `url("${propUrl(holding)}")`; }
            prop.style.left = `${at.x * q}px`; prop.style.top = `${at.y * q}px`; prop.style.width = `${at.w * q}px`; prop.style.height = `${at.h * q}px`;
          }
          s.last = [px, py];
        } else {
          // the walking strip turns with the ground covered on the screen (a jump is the view moving, not the ward)
          const moved = s.last ? Math.hypot(px - s.last[0], py - s.last[1]) : 0;
          s.last = [px, py];
          const sheet = s.pose === 'walk' && walkStrip(k) ? WALK_SHEETS[k] : null;
          if (sheet && moved < 20) s.gait = (s.gait + moved / (sheet.cycle * STAND_HEIGHT)) % 1;
          const pose = s.pose === 'walk' ? (sheet ? 'stand' : Math.sin(s.phase) > 0 ? 'walk1' : 'walk2') : s.pose;   // (a people whose strips are not made yet show their stills)
          const dim = set[pose] ?? set.stand;
          const hpx = sheet ? STAND_HEIGHT : dim.h * scale, wpx = sheet ? (STAND_HEIGHT * sheet.w) / sheet.h : dim.w * scale;
          const url = `${BASE}wards/${k}-${sheet ? 'walking' : pose}.webp`;
          if (el.dataset.src !== url) { el.dataset.src = url; el.style.backgroundImage = `url("${url}")`; }
          el.style.backgroundSize = `${sheet ? wpx * sheet.n : wpx}px ${hpx}px`;
          el.style.backgroundPosition = `${sheet ? -Math.floor(s.gait * sheet.n) * wpx : 0}px 0`;
          el.style.width = `${wpx}px`; el.style.height = `${hpx}px`;
          el.style.transformOrigin = '';
          el.style.transform = `translate(-50%, ${pose === 'lie' ? '-50%' : '-92%'}) scaleX(${s.face})`;
        }
        prop.style.display = holding ? 'block' : 'none';
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [wards.map((w) => w.id).join(',')]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="em-wards" aria-hidden="true">
      {wards.map((w) => <div key={w.id} ref={(el) => { if (el) imgs.current.set(w.id, el); else imgs.current.delete(w.id); }} className="em-ward" style={{ display: 'none' }} />)}
    </div>
  );
}

/** A ward comes: the traveller chooses their people (swiping through them as for a character), their sex and their name (or has one concocted). */
export function WardArrival({ busy, taken = [], onWelcome }: { busy: boolean; /** The names of the wards already there (a new ward never takes one of them). */ taken?: (string | undefined)[]; onWelcome: (race: string, sex: 'male' | 'female', name: string) => void }) {
  const [i, setI] = useState(() => Math.floor(Math.random() * WARD_RACES.length));
  const [sex, setSex] = useState<'male' | 'female'>('female');
  const race = WARD_RACES[i];
  const [name, setName] = useState(() => wardNameFor(WARD_RACES[i], 'female', taken));
  const [typed, setTyped] = useState(false);
  // the name follows the people and the sex that are chosen, until the traveller has written one of their own
  useEffect(() => { if (!typed) setName(wardNameFor(race, sex, taken)); }, [race, sex]); // eslint-disable-line react-hooks/exhaustive-deps
  const taken2 = taken.some((t) => (t ?? '').toLowerCase() === name.trim().toLowerCase());
  const info = CHARACTER_TYPES.find((c) => c.id === race);
  const go = (d: number) => setI((n) => (n + d + WARD_RACES.length) % WARD_RACES.length);
  return (
    <div className="em-ward-arrival" role="dialog" aria-label="A ward has arrived" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
      <div className="em-ward-card">
        <h3>A WARD HAS ARRIVED</h3>
        <p className="em-fine">Someone has come to live under your roof. Choose who they are.</p>
        <div className="em-ward-pick">
          <button type="button" aria-label="Previous people" onClick={() => go(-1)}>‹</button>
          <figure><img src={`${BASE}portraits/${race}${sex === 'female' ? '-f' : ''}.jpg`} alt={info?.name ?? race} draggable={false} /><figcaption><b>{(info?.name ?? race).toUpperCase()}</b></figcaption></figure>
          <button type="button" aria-label="Next people" onClick={() => go(1)}>›</button>
        </div>
        <div className="em-seg">
          <button type="button" className={sex === 'male' ? 'on' : ''} onClick={() => setSex('male')}>MALE</button>
          <button type="button" className={sex === 'female' ? 'on' : ''} onClick={() => setSex('female')}>FEMALE</button>
        </div>
        <label className="em-ward-name">WHAT ARE THEY CALLED? ({SETTLER_NAME_MAX} CHARACTERS AT MOST)
          <span>
            <input value={name} maxLength={SETTLER_NAME_MAX} autoComplete="off" spellCheck={false} onChange={(e) => { setTyped(true); setName(e.target.value); }} />
            <button type="button" className="em-btn em-btn-ghost" onClick={() => { setTyped(false); setName(wardNameFor(race, sex, taken)); }}>CONCOCT</button>
          </span>
        </label>
        <button type="button" className="em-btn" disabled={busy || !cleanSettlerName(name) || taken2} onClick={() => onWelcome(race, sex, cleanSettlerName(name) as string)}>{taken2 ? 'THAT NAME IS TAKEN' : 'WELCOME THEM'}</button>
      </div>
    </div>
  );
}

/** The roster and the happiness of the house (a tap on a ward's name renames them). */
export function WardBar({ vault, mood, onRename }: { vault: VaultHome; mood: { shown: number; word: string; trend: 'up' | 'down' | null; floor: number } | null; onRename: (w: Settler) => void }) {
  const wards = vault.settlers as Settler[];
  const list = useMemo(() => wards.map((w) => ({ w, label: w.name ?? 'Nameless' })), [wards]);
  if (!wards.length) return null;
  return (
    <div className="em-ward-bar">
      {mood && <div className="em-ward-mood" title={`Lowest it can fall: ${mood.floor}`}><span>HAPPINESS</span><div className="em-ward-meter"><div style={{ width: `${Math.max(2, Math.min(100, mood.shown))}%` }} /></div><b>{Math.round(mood.shown)}</b>{mood.trend && <i className={`em-trend ${mood.trend}`} role="img" aria-label={mood.trend === 'up' ? 'rising' : 'falling'}><svg viewBox="0 0 12 12" width="13" height="13" aria-hidden="true"><path d={mood.trend === 'up' ? 'M6 1.5 L11 10.5 H1 Z' : 'M6 10.5 L11 1.5 H1 Z'} fill="currentColor" /></svg></i>}<em>{mood.word}</em></div>}
      <div className="em-ward-roster"><span>WARDS:</span>{list.map(({ w, label }) => <button key={w.id} type="button" onClick={() => onRename(w)}>{label}</button>)}</div>
    </div>
  );
}
