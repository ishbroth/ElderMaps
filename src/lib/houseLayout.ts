// How the house is laid out on its level, the same as in WastelandMaps: every room is a box with its top taken off, seen from above and from a corner; the rooms sit side by side in a grid of cells, each room
// centred in its cell (a few shapes and sizes for each kind of room, picked from where it is built), hallways run through the middle of their cells the way their neighbours are (a line, an elbow, a tee or a
// crossing), a stairwell is a dead-end corridor, and a doorway is cut in the wall wherever a room joins the one beside it.
//
// World units: a standard room is CELL by CELL on the floor; x runs toward the lower right of the screen, y toward the lower left, z up.

import { openCell, roomDef, type Face, type RoomType, type VaultRoom } from './house';

export const CELL = 168;
/** How tall the walls stand in the picture. */
export const WALL_H = 54;
export const SMALL = 124;
export const KX = 0.866;
export const KY = 0.5;
export const HALL_W = 60;

/** A point of the world on the screen. */
export const P = (x: number, y: number, z = 0): [number, number] => [(x - y) * KX, (x + y) * KY - z];

export interface Rect { x: number; y: number; w: number; d: number; /** Where a corridor's middle line runs, when it is not the middle of the box. */ xc?: number; yc?: number }

interface Variant { w: number; d: number }
// every room is the same size, whatever its kind or style: a one-slot room fills its cell (the size of the great hall) and a two-slot room fills two cells, so rooms always line up and furnishings are sized against one floor
const FULL: Variant[] = [{ w: 1, d: 1 }];
const VARIANTS: Partial<Record<RoomType, Variant[]>> = {
  living: FULL, dining: FULL, kitchen: FULL, bedroom: FULL, bathroom: FULL, laundry: FULL, entertainment: FULL, game: FULL, workshop: FULL, garden: FULL, study: FULL, entry: FULL,
};
const hashOf = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13;
  return h >>> 0;
};

/** Is there a room (or hallway) in that cell of that level? With the cell asking (fromCol, fromRow), a stairwell counts only if its open end is that cell: the rest of its sides are wall. */
export type Has = (level: number, col: number, row: number, fromCol?: number, fromRow?: number) => boolean;
type Shaped = { type: RoomType; col: number; row: number; level?: number; face?: Face; shape?: 'u'; entry?: 0 | 1; style?: string; vertical?: boolean };

/** The arms of a hallway: it runs the way its neighbours are (a line, an elbow, a tee or a crossing); a dead end runs the whole cell. */
function hallArms(r: Shaped, has: Has): Rect[] {
  const level = r.level ?? 0;
  const h = (dc: number, dr: number) => has(level, r.col + dc, r.row + dr, r.col, r.row);
  let al = h(-1, 0), ar = h(1, 0), ab = h(0, -1), af = h(0, 1);
  const horiz = al || ar, vert = ab || af;
  if (horiz && !vert) { al = true; ar = true; } else if (vert && !horiz) { ab = true; af = true; } else if (!horiz && !vert) { al = true; ar = true; }
  const X0 = r.col * CELL, Y0 = r.row * CELL, cx = X0 + CELL / 2, cy = Y0 + CELL / 2, hw = HALL_W / 2;
  const arms: Rect[] = [];
  if (al || ar) { const x = al ? X0 : cx - hw, x1 = ar ? X0 + CELL : cx + hw; arms.push({ x, y: cy - hw, w: x1 - x, d: HALL_W, xc: cx, yc: cy }); }
  if (ab || af) { const y = ab ? Y0 : cy - hw, y1 = af ? Y0 + CELL : cy + hw; arms.push({ x: cx - hw, y, w: HALL_W, d: y1 - y, xc: cx, yc: cy }); }
  return arms;
}

/** The floor(s) of a room, each a rectangle: a standard room fills most of its cell(s), a wide one two cells along x, a small one sits in the middle of its cell, and a hallway has an arm for each way it runs. */
export function armsOf(r: Shaped, has: Has): Rect[] {
  const def = roomDef(r.type);
  const cx = r.col * CELL, cy = r.row * CELL, X0 = cx, Y0 = cy, mx = X0 + CELL / 2, my = Y0 + CELL / 2, hw = HALL_W / 2;
  if (r.type === 'hallway') return hallArms(r, has);
  if (r.type === 'stairs') {
    if (r.shape === 'u') {
      // a U-shaped stairwell fills a whole cell, the size of any one-slot room (the corridor stairwell and the hallways keep their narrow width)
      const off = (r.entry ?? 0) === 1 ? 30 : -30, sideways = r.face === 'l' || r.face === 'r';
      return [sideways ? { x: X0, y: Y0, w: CELL, d: CELL, xc: mx, yc: my + off } : { x: X0, y: Y0, w: CELL, d: CELL, xc: mx + off, yc: my }];
    }
    const face = r.face ?? 'l';
    return [face === 'l' || face === 'r' ? { x: X0, y: my - hw, w: CELL, d: HALL_W, xc: mx, yc: my } : { x: mx - hw, y: Y0, w: HALL_W, d: CELL, xc: mx, yc: my }];
  }
  const list = VARIANTS[r.type];
  if (!list) return [{ x: cx + (CELL - SMALL) / 2, y: cy + (CELL - SMALL) / 2, w: SMALL, d: SMALL }];
  // the shape and size of a kind of room is the same wherever it is built in a style (a style's bedchambers are all alike); styles differ from one another
  const v = list[hashOf(`${r.type}:${r.style ?? ''}`) % list.length];
  // a turned room of two slots lies down its column: the same shape with its two sides swapped, in the middle of its two cells
  if (r.vertical) { const w2 = CELL * v.d, d2 = def.slots * CELL * v.w; return [{ x: cx + (CELL - w2) / 2, y: cy + (def.slots * CELL - d2) / 2, w: w2, d: d2 }]; }
  const w = def.slots * CELL * v.w, d = CELL * v.d;
  return [{ x: cx + (def.slots * CELL - w) / 2, y: cy + (CELL - d) / 2, w, d }];
}
/** The main floor of a room (its first arm). */
export const roomRect = (r: Shaped, has: Has): Rect => armsOf(r, has)[0];

/** Where the doorways are cut: in the left back wall (for a neighbour on the left), and in the right back wall (for the neighbours behind), as the position along the wall. */
export interface DoorLink { side: 'L' | 'R'; pos: number; other: VaultRoom }
export function doorsOf(room: VaultRoom, at: (col: number, row: number) => VaultRoom | undefined, has: Has): { doorsL: number[]; doorsR: number[]; /** Each doorway with the room it leads to. */ links: DoorLink[] } {
  // a hallway or a stairwell has no doorways: its ends are open to whatever joins them (a room cuts its own doorway in its own wall, in its own style)
  if (room.type === 'hallway') return { doorsL: [], doorsR: [], links: [] };
  // a SPIRAL stairwell has a doorway in its own wall only on the side of the room it was built from (the room at its open end), when that is one of its two back walls; a corridor stairwell has none (the room's own wall carries it, and a hallway has no doorways at all)
  const me = roomRect(room, has);
  const slots = roomDef(room.type).slots;
  const doorsL: number[] = [], doorsR: number[] = [], links: DoorLink[] = [];
  const rows = room.vertical ? Array.from({ length: slots }, (_, k) => room.row + k) : [room.row];
  for (const r2 of rows) {
    const left = at(room.col - 1, r2);
    // a stairwell has a doorway only in the wall that faces the room it was built from (the room at its open end); the rooms built round it afterwards get none
    if (room.type === 'stairs') { if (room.shape !== 'u') continue; const oc = openCell(room); if (!(oc && oc[0] === room.col - 1 && oc[1] === r2)) continue; }   // (a corridor stairwell has no doorway of its own: its open end joins the room, and the room's wall has the doorway)
    if (!(left && (left.type !== 'stairs' || ((): boolean => { const oc = openCell(left); return !!oc && oc[0] === room.col && oc[1] === r2; })()))) continue;
    const l = roomRect(left, has);
    const pos = l.yc ?? (Math.max(me.y, l.y) + Math.min(me.y + me.d, l.y + l.d)) / 2;
    doorsL.push(pos); links.push({ side: 'L', pos, other: left });
  }
  const cols = room.vertical ? [room.col] : Array.from({ length: slots }, (_, k) => room.col + k);
  for (const c of cols) {
    const back = at(c, room.row - 1);
    if (room.type === 'stairs') { if (room.shape !== 'u') continue; const oc = openCell(room); if (!(oc && oc[0] === c && oc[1] === room.row - 1)) continue; }
    if (!back || (back.type === 'stairs' && !((): boolean => { const oc = openCell(back); return !!oc && oc[0] === c && oc[1] === room.row; })())) continue;
    const b2 = roomRect(back, has);
    const lo = Math.max(me.x, b2.x, c * CELL), hi = Math.min(me.x + me.w, b2.x + b2.w, (c + 1) * CELL);
    const pos = b2.xc ?? (lo + hi) / 2;
    doorsR.push(pos); links.push({ side: 'R', pos, other: back });
  }
  return { doorsL, doorsR, links };
}
