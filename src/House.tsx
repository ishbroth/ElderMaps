import { HOUSE_FLOORS } from './lib/houseFloors';
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Account } from './lib/account';
import { db } from './lib/account';
import {
  MAX_VACATIONS, COLS, ENTRY_AT, LEVELS, ROOM_DEFS, reachable, twinsOf, ROWS, openCell, stairDir, applyBuild, applyDemolish, applyFurnish, applyPlace, buildRecipe, checkIn, hasWayDown, hasWayUp, newVault, slotOf, INSTRUMENTS, INSTRUMENT_NAMES, furnishRecipe, furnitureOf, hasDecon, isDoorCell, normalize, roomAt, roomDef, stairOptions, whyNotBuild, whyNotDemolish,
  applySettler, applyRename, applyEntryStyle, entryStyleRecipe, moodAt, settlersWaiting,
  type Face, type LootBag, type RoomType, type StairDir, type StairShape, type VaultHome, type VaultRoom,
} from './lib/house';
import { LOOT } from './lib/loot';
import { shortOf } from './Shop';
import { showXp } from './lib/xp';
import { buzz } from './lib/haptics';
import { Quill } from './Sigil';
import { WardArrival, WardBar, WardLayer } from './Wards';
import Coin from './Coin';
import { concoctHouseName } from './lib/houseName';
import { loadStyleMap, styleOfSpot } from './lib/styleMap';
import { StairDefs, StairShell, UStairShell, doorLook, doorOutline, stairPal } from './StairArt';
import { CELL, HALL_W, KX, KY, P, armsOf, doorsOf, type Rect } from './lib/houseLayout';
import { BARE_WALLS } from './lib/stairWalls';

const BASE = import.meta.env.BASE_URL;
/** A pickaxe and a shovel, crossed: the sign of a place where a room can be dug out (the same one WastelandMaps uses). */
const DIG_PATH = 'M 485 274.5 C 426.5 282.5, 359.0 321.6, 319.8 370.2 C 284.8 413.7, 262.9 468.7, 263.0 513.3 L 263.0 525.5 272.4 505 C 287.6 471.7, 297.7 454.7, 317.3 429 C 322.5 422.2, 339.9 404, 341.1 404 C 341.5 404, 345.1 406.7, 349.1 410.0 C 353.9 414.0, 357.0 415.9, 358.5 415.7 C 361.4 415.3, 395 380.8, 395 378.2 C 395 377.0, 392.7 373.5, 389.9 370.3 C 382.2 361.3, 382.2 361.2, 392.6 350.8 C 420.1 323.0, 456.3 297.4, 493.2 279.6 C 499.1 276.8, 503.9 274.1, 503.9 273.7 C 504.0 272.6, 496.0 272.9, 485 274.5 M 609 289.5 C 578.0 295.1, 561.2 305.5, 525.3 341.2 C 510.9 355.5, 498.7 367.5, 498.2 367.8 C 496.0 369.4, 494 373.7, 494 376.8 C 494 379.9, 495.6 381.9, 510.6 397.1 C 519.8 406.4, 527.7 414, 528.1 414 C 528.5 414, 532.6 410.2, 537.1 405.7 C 560.7 382.3, 593.2 368.1, 602.7 377.0 C 613.7 387.1, 600.1 421.4, 575.8 445.0 L 566.9 453.6 584.8 470.8 C 603.2 488.3, 606.3 490.6, 610.2 489.0 C 612.3 488.2, 636.3 464.3, 655.1 444.3 C 681.8 415.8, 694.1 384.7, 692.6 349.5 C 691.6 328.3, 685.1 304.9, 678.4 299.0 C 668.6 290.4, 631.7 285.3, 609 289.5 M 326.0 326.7 C 321.8 327.5, 307.2 342.8, 306.4 347.3 C 305.7 351.2, 307.1 356.0, 309.6 358.1 C 311.0 359.2, 339 333.1, 339 330.7 C 339 328.3, 330.8 325.7, 326.0 326.7 M 579.4 390.3 C 565.0 397.2, 554.9 406.3, 507.0 455.2 L 492.5 470.0 502.7 480.2 L 512.9 490.4 529.6 473.9 C 554.1 449.6, 577.2 424.6, 582.8 416.6 C 599.5 392.4, 598.1 381.4, 579.4 390.3 M 386.1 407.3 C 379.4 414.0, 374.9 419.3, 375.1 420.2 C 375.3 421.1, 406.3 453.0, 444.0 491.1 C 481.7 529.2, 519.2 567.4, 527.5 576 C 535.7 584.5, 555.1 604.3, 570.5 620 C 585.9 635.6, 602.6 652.7, 607.5 657.8 C 624.1 675.2, 629.2 676.8, 639.5 667.8 C 648.4 660.0, 651.1 651.1, 646.8 644 C 644.4 639.9, 400.1 396, 398.5 396 C 397.9 396, 392.3 401.1, 386.1 407.3 M 416.8 547.1 C 380.1 584.6, 378.2 586, 361.9 586 C 340.4 586, 311.2 602.1, 302.6 618.7 C 298.7 626.2, 299.1 626.7, 329.6 657.6 C 364.5 692.8, 364.8 692.9, 379.2 676.3 C 394.1 659.0, 398.0 649.0, 399.9 623.1 C 401.1 605.3, 400.6 606.0, 437.5 567.9 C 454.5 550.2, 468.6 535.3, 468.8 534.8 C 469.3 533.5, 451.0 515, 449.3 515 C 448.7 515, 434.0 529.4, 416.8 547.1 M 362.2 602.0 C 344.1 603.9, 323 613.6, 323 619.9 C 323 621.8, 363.9 663.2, 366.3 663.7 C 368.5 664.2, 375.0 656.1, 378.5 648.5 C 383.0 638.6, 384.3 631.6, 384.4 615.5 L 384.5 601.5 377 601.3 C 372.8 601.2, 366.2 601.5, 362.2 602.0';
/** The painted room is a cutaway of this size, with the floor a diamond in it (see _tools/make-room-template.mjs): furniture is placed by the floor's own coordinates. */
/** Where each piece stands until the owner moves it: a spot on the floor (u across, v deep), and which back wall it stands against (x: the left one, y: the right one, none: in the open). The same places as in WastelandMaps. */
const SPOT: Record<string, { u: number; v: number; wall?: 'x' | 'y' }> = {
  coatrack: { u: 0.1, v: 0.22, wall: 'x' }, shoebench: { u: 0.1, v: 0.62, wall: 'x' }, decon: { u: 0.72, v: 0.14, wall: 'y' }, couch: { u: 0.5, v: 0.2, wall: 'y' }, tv: { u: 0.1, v: 0.5, wall: 'x' },
  armchair: { u: 0.78, v: 0.62 }, coffeetable: { u: 0.5, v: 0.62 }, table: { u: 0.5, v: 0.5 }, punchbowl: { u: 0.5, v: 0.5 }, chinacabinet: { u: 0.1, v: 0.78, wall: 'x' }, sinkcabinets: { u: 0.5, v: 0.1, wall: 'y' },
  fridge: { u: 0.1, v: 0.35, wall: 'x' }, stove: { u: 0.85, v: 0.1, wall: 'y' }, bed: { u: 0.5, v: 0.5 }, nightstand: { u: 0.88, v: 0.14, wall: 'y' }, dresser: { u: 0.1, v: 0.75, wall: 'x' }, lamp: { u: 0.12, v: 0.2, wall: 'x' },
  toilet: { u: 0.7, v: 0.2, wall: 'y' }, bathsink: { u: 0.25, v: 0.2, wall: 'y' }, shower: { u: 0.78, v: 0.74 }, washer: { u: 0.22, v: 0.2, wall: 'y' }, dryer: { u: 0.62, v: 0.2, wall: 'y' }, ironingboard: { u: 0.78, v: 0.7 },
  seating: { u: 0.5, v: 0.62 }, screen: { u: 0.5, v: 0.06, wall: 'y' }, snackbar: { u: 0.86, v: 0.1, wall: 'y' }, speakers: { u: 0.1, v: 0.3, wall: 'x' }, pooltable: { u: 0.5, v: 0.5 }, bar: { u: 0.5, v: 0.1, wall: 'y' },
  dartboard: { u: 0.3, v: 0.05, wall: 'y' }, pinball: { u: 0.1, v: 0.55, wall: 'x' }, toolchest: { u: 0.1, v: 0.25, wall: 'x' }, armorstand: { u: 0.5, v: 0.55 }, craftingtable: { u: 0.6, v: 0.12, wall: 'y' },
  fishtank: { u: 0.5, v: 0.5 }, weaponrack: { u: 0.5, v: 0.5 }, statue: { u: 0.5, v: 0.5 }, plant: { u: 0.5, v: 0.5 }, corn: { u: 0.27, v: 0.3 }, tatoes: { u: 0.5, v: 0.74 }, mutfruit: { u: 0.74, v: 0.3 },
  bookshelf: { u: 0.1, v: 0.5, wall: 'x' }, desk: { u: 0.5, v: 0.08, wall: 'y' }, guitar: { u: 0.1, v: 0.62, wall: 'x' }, easel: { u: 0.8, v: 0.42 }, instrument: { u: 0.1, v: 0.62, wall: 'x' }, piano: { u: 0.76, v: 0.5 },
  harp: { u: 0.8, v: 0.55 }, drums: { u: 0.8, v: 0.6 },
};
/** The floor is stretched a little so the pieces spread out and do not crowd the middle. */
const stretch = (k: number): number => Math.max(0, Math.min(1, 0.5 + (k - 0.5) * 1.22));
/** How far a piece reaches along its wall (its width on screen, in the room's 1024-pixel picture), as WastelandMaps sizes them against the room, a little under. */
const WIDTH: Record<string, number> = {
  coatrack: 105, shoebench: 155, decon: 150, couch: 190, tv: 130, armchair: 105, coffeetable: 130, table: 250, punchbowl: 110, chinacabinet: 130, sinkcabinets: 210, fridge: 95, stove: 120, bed: 215, nightstand: 78, dresser: 140,
  lamp: 62, toilet: 115, bathsink: 130, shower: 210, washer: 145, dryer: 140, ironingboard: 165, seating: 220, screen: 260, snackbar: 175, speakers: 92, pooltable: 195, bar: 250, dartboard: 100, pinball: 130, toolchest: 125,
  armorstand: 95, craftingtable: 190, fishtank: 70, weaponrack: 105, statue: 90, plant: 90, corn: 165, tatoes: 165, mutfruit: 165, bookshelf: 130, desk: 185, guitar: 92, instrument: 92, piano: 150, harp: 105, drums: 125, easel: 100,
};
/** Pieces that are taller than wide and stand taller than their picture shows them (the picture is stretched upward from the foot): a cloak rack is a pole, a bookshelf a wall. */
const TALL: Record<string, number> = { coatrack: 1.4, bookshelf: 1.28, chinacabinet: 1.25, dresser: 1.2, fridge: 1.2, armorstand: 1.32, statue: 1.3, lamp: 1.22, weaponrack: 1.15, fishtank: 1.2, easel: 1.18, speakers: 1.12, plant: 1.12, shoebench: 0.95, coffeetable: 0.95 };
/** The styles whose stairwells are painted pictures (public/house/<style>/stair-*.webp, made by _tools/gen-stair-art.mjs); the others keep the drawn stairwell until theirs are painted. */
const PAINTED_STAIRS = new Set<string>(['altmer', 'argonian', 'bosmer', 'breton', 'dwarven', 'hlaalu', 'imperial', 'khajiit', 'nordic', 'oblivion', 'orcish', 'redguard', 'redoran', 'telvanni', 'velothi']);
/** The grand styles whose U-shaped stairwell is a W: a broad middle flight that splits into a flight down each side. */
/** The styles whose U or W stairwell seen from the floor above is a painted room picture (stair-ud-* / stair-wd-*), laid like the straight ones; the others are put together in code from the hallway floor and the picture from below. */
const PAINTED_TOPS = new Set<string>(['telvanni', 'argonian', 'imperial', 'bosmer', 'breton', 'dwarven', 'altmer', 'nordic', 'hlaalu', 'redoran', 'orcish', 'redguard', 'khajiit', 'velothi', 'oblivion', 'argonian']);
/** How far each style's spiral pictures are turned from the way the game expects them (a quarter-turn each, clockwise): the painted spiral's bottom step does not always enter where the stairwell's open side is, so the pictures are given out to the four sides shifted. 0: as painted. 1: each side uses the picture of the side before it (counter-clockwise); 2: the picture of the opposite side. */
const SPIRAL_TURN: Record<string, number> = {};
/** The styles whose spiral's lowest step is painted at the lower-LEFT: for these the two lower sides swap their pictures, so the lower-left stairwell gets the one whose bottom step lies on the lower-left and the lower-right the one on the lower-right. (The upper sides keep their pictures: no picture has its bottom step on a back edge.) */
/** Styles whose stairwell top is painted with the stair coming up out of a corner (the landing along two edges), one picture for the left sides and its mirror for the right. */
const CORNER_TOPS = new Set(['nordic', 'redguard', 'khajiit', 'breton', 'imperial', 'bosmer', 'oblivion', 'orcish', 'redoran', 'velothi', 'dwarven', 'argonian']);
/** Styles whose bottom pictures go the other way round: the stair's exit lies away from the room it is built from, so the two pictures change places (the one built on the lower right goes to the upper-left and lower-right sides, the one built on the lower left to the upper-right and lower-left). */
const SPIRAL_FLIP = new Set(['redguard', 'altmer', 'khajiit', 'hlaalu', 'argonian']);
/** Styles whose pictures are given out by hand, face by face: [picture, turned about]. (Velothi: the picture that was on the upper-right goes to the upper-left and lower-left, the lower-right's to the lower-right and upper-right.) */
type Pick = ['back' | 'front', boolean];
const SPIRAL_BOTTOM_BY_HAND: Record<string, Record<Face, Pick>> = {
  velothi: { l: ['back', false], f: ['back', false], r: ['front', true], b: ['front', true] },
  // (Orcish: the picture that was on the upper-right (the back one, turned about) goes to the upper-left and lower-left; the lower-right's keeps the lower-right and upper-right)
  // (Orcish, turned again: the left sides' picture to the right sides and the right sides' to the left)
  orcish: { l: ['front', false], f: ['front', false], r: ['back', true], b: ['back', true] },
  // (Redguard and Altmer: the left sides' picture goes to the right sides, and the right sides' to the left)
  redguard: { l: ['front', false], f: ['front', false], r: ['front', true], b: ['front', true] },
  altmer: { l: ['front', false], f: ['front', false], r: ['front', true], b: ['front', true] },
  // (Oblivion: each left side swaps with the right side across from it)
  oblivion: { l: ['back', true], b: ['back', false], f: ['front', false], r: ['front', true] },
  // (Nordic: the picture the left sides had goes to the right sides, and the right sides' to the left)
  nordic: { l: ['front', true], f: ['front', true], r: ['front', false], b: ['front', false] },
};
/** The same for the stairwell tops (Telvanni: the picture of the upper-right goes to the upper-left and lower-left, the lower-right's to the lower-right and upper-right). */
const SPIRAL_TOP_BY_HAND: Record<string, Record<Face, Pick>> = {
  telvanni: { l: ['back', false], f: ['back', false], r: ['front', false], b: ['front', false] },
  // (Khajiit: the picture of the upper-right goes to both the right and the left lower sides, and the other way round)
  khajiit: { l: ['front', true], f: ['front', true], r: ['front', false], b: ['front', false] },
};
const SPIRAL_LOWER_SWAP = new Set(['nordic', 'imperial', 'hlaalu', 'altmer', 'breton', 'dwarven', 'redguard', 'khajiit', 'argonian', 'telvanni', 'bosmer']);
const FACE_RING: Face[] = ['l', 'b', 'r', 'f'];   // (upper-left, upper-right, lower-right, lower-left, as the stairwell's open side)
const W_STYLES = new Set(['telvanni', 'altmer', 'imperial', 'bosmer', 'breton', 'dwarven', 'nordic', 'hlaalu', 'redoran', 'orcish', 'redguard', 'khajiit', 'velothi', 'oblivion', 'argonian']);
/** The scale the stair pictures were painted at (pixels to an engine unit) and where the floor's back corner is in each. */
const STAIR_PIC = { corridor: { s: 4.3, A: [311, 232] }, u: { s: 400 / (KX * CELL), A: [512, 330] } } as const;
const SMALL = new Set(['stairs', 'hallway']);   // (every room has the same floor now: only the passages are small)

const lootName = (id: string): string => LOOT.find((l) => l.id === id)?.name ?? id;
const describe = (bag: LootBag): string => Object.entries(bag).filter(([, n]) => (n ?? 0) > 0).map(([k, n]) => `${n} ${lootName(k)}`).join(', ');
const canPay = (bag: LootBag, loot: Record<string, number>): boolean => Object.entries(bag).every(([k, n]) => (loot[k] ?? 0) >= (n ?? 0));
const REASONS: Record<string, string> = { no_home: 'Finish making your character first: the house stands in your home city.', stale: 'The house changed somewhere else: it has been reloaded.', loot: 'You do not have the loot for that.' };

type Style = 'dwarven' | 'nordic' | 'imperial' | 'hlaalu' | 'redoran' | 'telvanni' | 'velothi' | 'breton' | 'argonian' | 'redguard' | 'altmer' | 'oblivion' | 'orcish' | 'khajiit' | 'bosmer';
// (the order the styles come in as the picker steps through them: the same as the Holds selector on the map, with the Dwemer after the last of them)
const STYLE_LIST: [Style, string][] = [['imperial', 'IMPERIAL'], ['nordic', 'NORDIC'], ['breton', 'BRETON'], ['redguard', 'REDGUARD'], ['orcish', 'ORCISH'], ['argonian', 'ARGONIAN'], ['khajiit', 'KHAJIIT'], ['bosmer', 'BOSMER'], ['altmer', 'ALTMER'], ['telvanni', 'TELVANNI'], ['velothi', 'VELOTHI'], ['hlaalu', 'HLAALU'], ['redoran', 'REDORAN'], ['oblivion', 'OBLIVION'], ['dwarven', 'DWEMER']];
/** A picture that is not painted yet in a style shows the northern one in its place. */
/**
 * Where the foot of a painted piece is in its picture: the middle of the base is a little above the lowest opaque row (the base is a diamond as seen from the corner: its middle is a quarter of the
 * picture's width above the bottom corner). Measured once for each picture. The piece is set down with THAT point on the spot of the floor, so it stands on the floor and never seems to float up the wall.
 */
/**
 * Where the floor really is in a painted room. Every room picture is laid on its footprint as if its floor were exactly the diamond the guide drew (112,560 / 512,360 / 912,560 / 512,760), but the
 * painters did not keep to it: across the rooms the floor's width runs from about 800 to over 1000 picture pixels and its bottom corner from row 758 to 819. So the footprint that lights when a room is
 * tapped, and the doorways set in its walls, were too high or too low (and too small or too large) against the painted room, differently for each. Each picture's floor is measured here, once, from its
 * outline: the bottom of the outline is two straight lines (two to one, as the floor is drawn) meeting at the bottom corner, and where they end at the left and the right are the floor's side corners. The
 * footprint and the doorways are then fitted to that floor. The pictures themselves are not touched.
 */
interface Floor { back: [number, number]; right: [number, number]; front: [number, number]; left: [number, number] }
const GUIDE_FLOOR: Floor = { back: [512, 360], right: [912, 560], front: [512, 760], left: [112, 560] };
const FLOORS = new Map<string, Floor>();
function floorOf(src: string): Floor {
  const have = FLOORS.get(src);
  if (have) return have;
  const m = /house\/([a-z]+)\/([a-z]+)\.webp/.exec(src);
  const t = m ? HOUSE_FLOORS[`${m[1]}/${m[2]}`] ?? (m[1] !== 'nordic' ? HOUSE_FLOORS[`nordic/${m[2]}`] : undefined) : undefined;
  let fl = GUIDE_FLOOR;
  // the table holds the painted floor's four corners as they are (left, back, right, front), so a floor that is not 2:1, or whose side corners differ in height, is carried exactly
  // The floor of every room is a square laid in the same diamond as the empty building spots: so its four corners are made to form a true parallelogram (opposite sides equal and parallel): the left, right and front corners are taken as measured (they are the ends of the lower outline, which is reliable) and the back corner is placed where a parallelogram puts it, however the painter drew the back of the room. It is then carried onto the perfect diamond.
  if (t) fl = { left: [t[0], t[1]], back: [t[0] + t[4] - t[6], t[1] + t[5] - t[7]], right: [t[4], t[5]], front: [t[6], t[7]] };
  FLOORS.set(src, fl);
  return fl;
}
type Pt = [number, number];
/** The perspective map that carries four spots of one flat picture to four spots of another: [h11 h12 h13 h21 h22 h23 h31 h32]. */
function homography(src: Pt[], dst: Pt[]): number[] {
  const A: number[][] = [], b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i], [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  for (let c = 0; c < 8; c++) {
    let p = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
    for (let r = 0; r < 8; r++) { if (r === c) continue; const q = A[r][c] / A[c][c]; for (let k = c; k < 8; k++) A[r][k] -= q * A[c][k]; b[r] -= q * b[c]; }
  }
  return b.map((v, i) => v / A[i][i]);
}

/** The loaded pictures of the rooms (read once, so a floor can be worked out from their pixels). A picture a style does not have yet is the northern one. */
const PICS = new Map<string, HTMLImageElement | null>();
/**
 * A few pictures (the orcish hallway) were painted on a flat grey ground instead of on nothing, so their walls and floor carried a grey block with them. Where all four corners of a picture are opaque and alike, the
 * ground is found from the corners (everything of nearly that colour that reaches the border) and made clear; the cleaned picture stands in for it. The painted file is not touched.
 */
const CLEAN = new Map<string, string>();
function withoutGround(im: HTMLImageElement): HTMLImageElement | null {
  try {
    const W = im.naturalWidth, H = im.naturalHeight, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d', { willReadFrequently: true });
    if (!g) return null;
    g.drawImage(im, 0, 0);
    const id = g.getImageData(0, 0, W, H), d = id.data, at = (x: number, y: number) => (y * W + x) * 4;
    const cs = [at(0, 0), at(W - 1, 0), at(0, H - 1), at(W - 1, H - 1)];
    if (cs.some((i) => d[i + 3] < 250)) return null;
    const bg = [d[cs[0]], d[cs[0] + 1], d[cs[0] + 2]];
    if (cs.some((i) => Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > 24)) return null;
    const near = (i: number) => Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) < 36;
    const seen = new Uint8Array(W * H), st: number[] = [];
    for (let x = 0; x < W; x++) st.push(x, (H - 1) * W + x);
    for (let y = 0; y < H; y++) st.push(y * W, y * W + W - 1);
    let n = 0;
    while (st.length) {
      const p = st.pop() as number;
      if (seen[p] || !near(p * 4)) continue;
      seen[p] = 1; n++;
      const x = p % W, y = (p / W) | 0;
      if (x > 0) st.push(p - 1); if (x < W - 1) st.push(p + 1); if (y > 0) st.push(p - W); if (y < H - 1) st.push(p + W);
    }
    if (n < W * H * 0.04) return null;
    // the ground and a one-pixel fringe of it become clear
    for (let p = 0; p < W * H; p++) { if (seen[p]) { d[p * 4 + 3] = 0; continue; } const x = p % W, y = (p / W) | 0; if ((x > 0 && seen[p - 1]) || (x < W - 1 && seen[p + 1]) || (y > 0 && seen[p - W]) || (y < H - 1 && seen[p + W])) d[p * 4 + 3] = 120; }
    g.putImageData(id, 0, 0);
    const out = new Image(); out.src = cv.toDataURL('image/png');
    return out;
  } catch { return null; }
}
const picAsked = new Set<string>();
function picOf(src: string, done: () => void): HTMLImageElement | null {
  if (PICS.has(src)) return PICS.get(src) ?? null;
  if (!picAsked.has(src)) {
    picAsked.add(src);
    const im = new Image();
    im.onload = () => {
      const cl = /hallway.webp$/.test(src) ? withoutGround(im) : null;
      if (cl) { cl.onload = () => { CLEAN.set(src, cl.src); PICS.set(src, cl); done(); }; return; }
      PICS.set(src, im); done();
    };
    im.onerror = () => { if (/house\/nordic\//.test(src)) { PICS.set(src, null); return; } const fb = new Image(); fb.onload = () => { PICS.set(src, fb); done(); }; fb.onerror = () => PICS.set(src, null); fb.src = src.replace(/house\/[a-z]+\//, 'house/nordic/'); };
    im.src = src;
  }
  return null;
}
/**
 * A floor made ready: the painted picture is carried onto the footprint pixel by pixel, by the true perspective map from the painted floor's four corners to the footprint's four corners (so the bottom edges
 * fit exactly and the back edges are where every room's are, with no seam and nothing that changes as the screen is zoomed). Made once for each picture and footprint; the slab under the front edges is carried too.
 */
interface Baked { url: string; ox: number; oy: number; w: number; h: number }
const BAKED = new Map<string, Baked>();
const BAKE_SC = 3;
function bakeFloor(key: string, img: HTMLImageElement, fl: Floor, dst: { B: Pt; R: Pt; F: Pt; L: Pt }, slab: number): Baked | null {
  const have = BAKED.get(key);
  if (have) return have;
  const xs = [dst.B[0], dst.R[0], dst.F[0], dst.L[0]], ys = [dst.B[1], dst.R[1], dst.F[1], dst.L[1]];
  const ox = Math.floor(Math.min(...xs)) - 2, oy = Math.floor(Math.min(...ys)) - 2, w = Math.ceil(Math.max(...xs)) + 2 - ox, h = Math.ceil(Math.max(...ys) + slab) + 2 - oy;
  const W = Math.round(w * BAKE_SC), H = Math.round(h * BAKE_SC);
  const cv = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight;
  const g0 = cv.getContext('2d', { willReadFrequently: true });
  if (!g0) return null;
  g0.drawImage(img, 0, 0);
  const sw = img.naturalWidth, sh = img.naturalHeight, sp = g0.getImageData(0, 0, sw, sh).data;
  // destination (footprint) to picture
  const Hi = homography([dst.B, dst.R, dst.F, dst.L], [fl.back, fl.right, fl.front, fl.left]);
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const g = out.getContext('2d');
  if (!g) return null;
  const od = g.createImageData(W, H), o = od.data;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const px = ox + (x + 0.5) / BAKE_SC, py = oy + (y + 0.5) / BAKE_SC;
      const wq = Hi[6] * px + Hi[7] * py + 1;
      const sx = (Hi[0] * px + Hi[1] * py + Hi[2]) / wq - 0.5, sy = (Hi[3] * px + Hi[4] * py + Hi[5]) / wq - 0.5;
      if (sx < 0 || sy < 0 || sx >= sw - 1 || sy >= sh - 1) continue;
      const x0 = sx | 0, y0 = sy | 0, fx = sx - x0, fy = sy - y0, i00 = (y0 * sw + x0) * 4, i10 = i00 + 4, i01 = i00 + sw * 4, i11 = i01 + 4;
      const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
      const a00 = sp[i00 + 3] * w00, a10 = sp[i10 + 3] * w10, a01 = sp[i01 + 3] * w01, a11 = sp[i11 + 3] * w11, a = a00 + a10 + a01 + a11;
      if (a < 1) continue;
      const k = (y * W + x) * 4;
      o[k] = (sp[i00] * a00 + sp[i10] * a10 + sp[i01] * a01 + sp[i11] * a11) / a;
      o[k + 1] = (sp[i00 + 1] * a00 + sp[i10 + 1] * a10 + sp[i01 + 1] * a01 + sp[i11 + 1] * a11) / a;
      o[k + 2] = (sp[i00 + 2] * a00 + sp[i10 + 2] * a10 + sp[i01 + 2] * a01 + sp[i11 + 2] * a11) / a;
      o[k + 3] = a;
    }
  }
  g.putImageData(od, 0, 0);
  const res = { url: out.toDataURL('image/webp', 0.92), ox, oy, w, h };
  // the working canvases are given up at once: an iPhone allows only so much canvas at a time, and past it a floor comes out empty
  cv.width = cv.height = 0; out.width = out.height = 0;
  BAKED.set(key, res);
  return res;
}
/** The convex hull of some points. */
function hull(q: Pt[]): Pt[] {
  const p = [...q].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: Pt[] = [], up: Pt[] = [];
  for (const t of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], t) <= 0) lo.pop(); lo.push(t); }
  for (const t of [...p].reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], t) <= 0) up.pop(); up.push(t); }
  return [...lo.slice(0, -1), ...up.slice(0, -1)];
}
/** How thick the slab under a floor looks on the screen. */
const SLAB = 0.1 * 0.5 * 2 * CELL;
/** How far in the camera may go: on a computer (a mouse, a big window) the painted rooms go soft past this, so it stops sooner; on a phone the picture is dense enough for more. */
const MAX_K = typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches && !window.matchMedia('(pointer: coarse)').matches ? 3.6 : 5.4;
/**
 * How a painted doorway stands in its own picture: the slope of its bottom edge (the nordic and hlaalu doorways are painted already slanted along the wall, the others face the viewer) and how far its lowest painted
 * point at the middle is above the picture's bottom edge. The doorway is then sheared by what the wall still needs (not the whole slant again) and set so that lowest point is on the floor line.
 */
interface DoorLook { slope: number; gap: number }
const DOORS = new Map<string, DoorLook>();
const doorAsked = new Set<string>();
function doorMeasure(src: string, done: () => void): DoorLook {
  const have = DOORS.get(src);
  if (have) return have;
  if (!doorAsked.has(src)) {
    doorAsked.add(src);
    const im = new Image();
    im.onload = () => {
      try {
        const W = im.naturalWidth, H = im.naturalHeight, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
        const g = cv.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
        g.drawImage(im, 0, 0);
        const px = g.getImageData(0, 0, W, H).data, xs: number[] = [], ys: number[] = [];
        for (let x = Math.round(W * 0.1); x < W * 0.9; x += 2) { let b = -1; for (let y = H - 1; y >= 0; y--) if (px[(y * W + x) * 4 + 3] > 100) { b = y; break; } if (b >= 0) { xs.push(x); ys.push(b); } }
        const n = xs.length;
        if (n < 8) { DOORS.set(src, { slope: 0, gap: 0 }); done(); return; }
        const mx = xs.reduce((p, c) => p + c, 0) / n, my = ys.reduce((p, c) => p + c, 0) / n;
        let nu = 0, de = 0; for (let i = 0; i < n; i++) { nu += (xs[i] - mx) * (ys[i] - my); de += (xs[i] - mx) ** 2; }
        const slope = Math.abs(nu / de) < 0.06 ? 0 : nu / de, atMid = my + slope * (W / 2 - mx);
        DOORS.set(src, { slope, gap: Math.max(0, (H - 1 - atMid) / H) });
        done();
      } catch { DOORS.set(src, { slope: 0, gap: 0 }); }
    };
    im.onerror = () => DOORS.set(src, { slope: 0, gap: 0 });
    im.src = src;
  }
  return { slope: 0, gap: 0 };
}
const FOOT = new Map<string, number>();
const footAsked = new Set<string>();
function footOf(src: string, done: () => void): number {
  const have = FOOT.get(src);
  if (have !== undefined) return have;
  if (!footAsked.has(src)) {
    footAsked.add(src);
    const im = new Image();
    im.onload = () => {
      try {
        const W = 160, H = Math.max(8, Math.round((160 * im.naturalHeight) / im.naturalWidth));
        const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
        const g = cv.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
        g.drawImage(im, 0, 0, W, H);
        const px = g.getImageData(0, 0, W, H).data;
        let bottom = H - 1;
        for (; bottom > 0; bottom--) { let hit = false; for (let x = 0; x < W && !hit; x++) if (px[(bottom * W + x) * 4 + 3] > 40) hit = true; if (hit) break; }
        const a = (bottom + 1) / H - 0.26 * (W / H);
        FOOT.set(src, Math.max(0.35, Math.min(0.95, a)));
        done();
      } catch { FOOT.set(src, 0.7); }
    };
    im.onerror = () => FOOT.set(src, 0.7);
    im.src = src;
  }
  return 0.7;
}
const fallback = (e: React.SyntheticEvent<HTMLImageElement>): void => { const im = e.currentTarget; if (!im.dataset.fb) { im.dataset.fb = '1'; im.src = im.src.replace(/house\/[a-z]+\//, 'house/nordic/'); } };
interface Answer { ok?: boolean; /** Experience this paid (a room or a piece made for the first time). */ xp?: number; reason?: string; vault?: VaultHome; version?: number; refund?: LootBag; error?: string; /** Wards who have left, and loot that went missing, while the house was left alone. */ left?: { kind: string; name?: string }[]; stolen?: string[] }

/** The house: each level seen whole (the rooms side by side, the way WastelandMaps lays out its vault), the rooms (painted, with their furniture placed by dragging), and building more of both out of loot. */
/** The way to make and move vacation hearths, from the top of a house (the twin of WastelandMaps' vacation vault flow). */
export interface VacationApi {
  /** The vacation hearths now. */
  mine: { placeId: string; name: string }[];
  count: number;
  /** Twelve rooms are built in the home house. */
  ready: boolean;
  /** The places that can take a new hearth (or take over `replace`), nearest first. */
  choicesFor: (replace?: string) => { placeId: string; name: string; miles: number }[];
  /** The one mix of loot that makes a hearth anywhere, as the server has it now. */
  mix: () => Promise<{ recipe: LootBag; window: number } | null>;
  /** Makes the hearth at a place (taking over `replace` with its house); answers with a message if it did not work. */
  unlock: (placeId: string, replace: string | undefined, window: number | undefined) => Promise<string | null>;
}
export default function House({ account, onClose, local, vaultKey, title, vacation, onSwitch }: {
  vacation?: VacationApi; onSwitch?: (key: string | null) => void; account: Account; onClose: () => void; local?: boolean; /** A vacation hearth's house: the id of its place (the home house when it is not given). */ vaultKey?: string; title?: string }) {
  const [vault, setVault] = useState<VaultHome | null>(null);
  /** A house kept in the page alone, with the same rules and no loot needed (the ?housetest page, for trying the screen without an account). */
  const mine = useRef<VaultHome | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  /** The styles open to this traveller: the district's and the imperial free; the rest are bought (400 septims each); one free choice when home and shield are both imperial. */
  const [styles, setStyles] = useState<{ owned: string[]; home: string; needsChoice: boolean; cost: number }>({ owned: ['imperial'], home: 'imperial', needsChoice: false, cost: 4 });
  const [offer, setOffer] = useState<Style | null>(null);
  const [naming, setNaming] = useState(false);
  /** Past the last hearth, the way to make another shows (the arrows flip through the houses). */
  const [slotNew, setSlotNew] = useState(false);
  /** The list of places for a new hearth (or, with `replace`, for the one that takes over a hearth's house). */
  const [choose, setChoose] = useState<{ replace?: string } | null>(null);
  const [mix, setMix] = useState<{ recipe: LootBag; window: number } | null>(null);
  const [chooseNote, setChooseNote] = useState('');
  const [flash, setFlash] = useState('');
  const flashTimer = useRef<number | undefined>(undefined);
  const tell = (text: string) => { setFlash(text); window.clearTimeout(flashTimer.current); flashTimer.current = window.setTimeout(() => setFlash(''), 4600); };
  const [renameWard, setRenameWard] = useState<{ id: number; name: string } | null>(null);
  const [moodTick, setMoodTick] = useState(0);
  useEffect(() => { const t = window.setInterval(() => setMoodTick((c) => c + 1), 30000); return () => window.clearInterval(t); }, []);
  const [draft, setDraft] = useState('');
  /** The styles the district's name is drawn from: the district's own and the land round it (both, when they differ). */
  const [districtStyle, setDistrictStyle] = useState<string | null>(null);
  const [level, setLevel] = useState(() => (typeof window !== 'undefined' ? Number(new URLSearchParams(window.location.search).get('level') || 0) || 0 : 0));
  // The style new rooms are built in: the one the person last picked or built in (kept between visits); until they have picked one, the entrance hall's own style.
  const [picked, setPicked] = useState<Style | null>(() => {
    const saved = (import.meta.env.DEV && new URLSearchParams(window.location.search).get('style')) || localStorage.getItem('eldermaps:housestyle-last');
    return STYLE_LIST.some(([id]) => id === saved) ? (saved as Style) : null;
  });
  const entryStyle = (vault?.rooms.find((r) => r.type === 'entry')?.style ?? styles.home) as Style;
  const style: Style = picked ?? (STYLE_LIST.some(([id]) => id === entryStyle) ? entryStyle : 'imperial');
  const chooseStyle = (s: Style) => { setPicked(s); try { localStorage.setItem('eldermaps:housestyle-last', s); } catch { /* fine */ } };
  // the entrance hall made over in another style: that is the style the person is now building in
  // (told by the count of times it has been made over, so the first loading of the house, or of the styles, is not taken for one)
  const lastEntryChanges = useRef<number | null>(null);
  const entryChanges = vault?.entryChanges ?? 0;
  useEffect(() => {
    if (!vault) return;
    if (lastEntryChanges.current !== null && entryChanges > lastEntryChanges.current && STYLE_LIST.some(([id]) => id === entryStyle)) chooseStyle(entryStyle);
    lastEntryChanges.current = entryChanges;
  }, [entryChanges, vault]); // eslint-disable-line react-hooks/exhaustive-deps

  const call = useCallback(async (body: Record<string, unknown>): Promise<Answer> => {
    if (local) {
      const now = Date.now();
      const cur = (mine.current ??= (import.meta.env.DEV && new URLSearchParams(window.location.search).has('seedhouse') ? (() => { const sv = seedHouse(now); const st = new URLSearchParams(window.location.search).get('style'); if (st) sv.rooms.forEach((r) => { r.style = st; }); return sv; })() : null) ?? newVault(now, 424242));
      let r: { ok: boolean; vault?: VaultHome; reason?: string } = { ok: false, reason: 'bad_action' };
      if (body.action === 'visit') r = { ok: true, vault: checkIn(cur, now) };
      else if (body.action === 'build') r = applyBuild(checkIn(cur, now), String(body.type) as RoomType, Number(body.level), Number(body.col), Number(body.row), now, body.dir === 'up' ? 'up' : 'down', body.shape === 'u' ? 'u' : 'straight', typeof body.side === 'string' ? (body.side as Face) : undefined);
      else if (body.action === 'furnish') r = applyFurnish(checkIn(cur, now), Number(body.room), String(body.item), now, body.at);
      else if (body.action === 'place') r = applyPlace(cur, Number(body.room), String(body.item), body.at);
      else if (body.action === 'demolish') r = applyDemolish(checkIn(cur, now), Number(body.room), now);
      else if (body.action === 'settler') r = applySettler(cur, String(body.kind), body.name, body.race);
      else if (body.action === 'rename') r = applyRename(cur, Number(body.id), body.name);
      else if (body.action === 'entry_style') r = applyEntryStyle(cur, String(body.style));
      if (r.ok && r.vault) mine.current = r.vault;
      return r as Answer;
    }
    const { data, error } = await db().functions.invoke('house', { body: vaultKey ? { ...body, vault: vaultKey } : body });
    if (error || !data) return { ok: false, reason: 'The house could not be reached: try again in a moment.' };
    const a = data as Answer;
    if (a.ok && a.xp) showXp(a.xp);
    return a;
  }, [local, vaultKey]);
  const loadStyles = useCallback(async () => {
    if (local) { setStyles({ owned: STYLE_LIST.map(([id]) => id), home: 'nordic', needsChoice: false, cost: 4 }); return; }
    const { data } = await db().functions.invoke('house', { body: vaultKey ? { action: 'styles', vault: vaultKey } : { action: 'styles' } });
    const d = data as { ok?: boolean; owned?: string[]; home?: string; needsChoice?: boolean; cost?: number } | null;
    if (d?.ok && d.owned) { setStyles({ owned: d.owned, home: d.home ?? 'imperial', needsChoice: !!d.needsChoice, cost: d.cost ?? 4 }); }
  }, [local, vaultKey]);
  useEffect(() => { void loadStyles(); }, [loadStyles]);
  const owns = (id: string): boolean => styles.owned.includes(id);
  const stepStyle = (d: number) => { const i = STYLE_LIST.findIndex(([id]) => id === style); tapStyle(STYLE_LIST[(i + d + STYLE_LIST.length) % STYLE_LIST.length][0]); };
  const shownName = vaultKey ? (title ? title.toUpperCase() : 'YOUR HOUSE') : (account.home?.hearthName || 'Hearthstile').toUpperCase();
  // the houses are flipped through with the arrows (the home first; the up arrow is dimmed on it, the down arrow on the last, where the way to make another is offered)
  const houses = [null as string | null, ...(vacation?.mine ?? []).map((v) => v.placeId)];
  const hereAt = Math.max(0, houses.findIndex((k) => k === (vaultKey ?? null)));
  const canMore = !!vacation && vacation.count < MAX_VACATIONS;
  const canMake = !!vacation && vacation.ready && vacation.choicesFor().length > 0;
  const upOff = !slotNew && hereAt === 0;
  const downOff = slotNew || (hereAt === houses.length - 1 && !canMore);
  const goUp = () => { if (slotNew) { setSlotNew(false); return; } if (hereAt > 0) onSwitch?.(houses[hereAt - 1]); };
  const goDown = () => { if (slotNew) return; if (hereAt < houses.length - 1) onSwitch?.(houses[hereAt + 1]); else if (canMore) setSlotNew(true); };
  const askNew = () => {
    if (!canMake) { tell(vacation && !vacation.ready ? 'BUILD TWELVE ROOMS IN YOUR HOME HOUSE FIRST.' : 'DISCOVER AND PURGE A PLACE FAR FROM YOUR HOME REALM IN ORDER TO ESTABLISH A VACATION HEARTH.'); return; }
    setChooseNote(''); setChoose({});
  };
  useEffect(() => { if (choose && vacation) void vacation.mix().then(setMix); }, [choose]); // eslint-disable-line react-hooks/exhaustive-deps
  const nameStyles = [...new Set([styles.home, districtStyle].filter((x): x is string => !!x))];
  useEffect(() => { const h = account.home; if (!h || h.lat === undefined || h.lng === undefined) return; void loadStyleMap().then((sm) => { const st = styleOfSpot(sm, { id: '', lat: h.lat as number, lng: h.lng as number }); if (st) setDistrictStyle(st); }); }, [account.home?.lat, account.home?.lng]); // eslint-disable-line react-hooks/exhaustive-deps
  const inscribe = async () => {
    const who = account.session?.user.id; if (!who) return;
    setBusy(true);
    const clean = draft.trim().slice(0, 40);
    const { error } = await db().from('user_home').update({ hearth_name: clean || null }).eq('user_id', who);
    setBusy(false);
    if (error) { setNote('THE NAME COULD NOT BE SAVED. TRY AGAIN.'); return; }
    await account.refresh(); setNaming(false); buzz('success');
  };

  /** Taps a style in the menu: an open one is chosen for the next room; a closed one offers to be bought (or, once, chosen free). */
  const tapStyle = (id: Style) => { chooseStyle(id); setOffer(null); };
  const buyStyle = async (id: Style, free: boolean) => {
    setBusy(true);
    const { data, error } = await db().functions.invoke('house', { body: { action: free ? 'style_choose' : 'style_buy', style: id } });
    setBusy(false);
    const d = data as { ok?: boolean; reason?: string } | null;
    if (error || !d?.ok) { setNote(d?.reason === 'no_credits' ? 'YOU NEED 400 SEPTIMS FOR A STYLE' : 'THAT DID NOT GO THROUGH: NOTHING WAS TAKEN'); return; }
    await loadStyles(); void account.refresh(); chooseStyle(id); setOffer(null); setNote('');
  };
  const apply = useCallback((a: Answer): boolean => {
    if (a.ok && a.vault) {
      setVault(normalize(a.vault)); void account.refresh();
      const told = [...(a.left ?? []).map((w) => `${(w.name ?? 'A ward').toUpperCase()} HAS LEFT THE HOUSE: TOO FEW ROOMS AND TOO LITTLE CHEER`), ...(a.stolen ?? []).map(() => 'A PIECE OF LOOT HAS GONE MISSING: YOU SUSPECT ONE OF YOUR WARDS, WHO HAVE BEEN GRUMBLING')];
      setNote(told.join(' · '));
      return true;
    }
    if (a.reason === 'stale') void call({ action: 'visit' }).then((r) => { if (r.vault) setVault(normalize(r.vault)); });
    const why = REASONS[a.reason ?? ''] ?? a.reason ?? 'That did not work.';
    setNote(why); tell(why.toUpperCase());   // (said where it cannot be missed, and fading away)
    return false;
  }, [account, call]);
  useEffect(() => { void call({ action: 'visit' }).then((a) => { if (!apply(a)) setVault(null); }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (body: Record<string, unknown>): Promise<boolean> => {
    setBusy(true);
    const ok = apply(await call(body));
    setBusy(false);
    buzz(ok ? 'tap' : 'warn');
    return ok;
  };

  const moodNow = vault && vault.settlers.length > 0 ? (() => { void moodTick; return moodAt(vault, Date.now()); })() : null;
  if (!vault) {
    return (
      <div className="em-house" role="dialog" aria-modal="true" aria-label="Your house">
        <header className="em-house-head"><h2>{title ? title.toUpperCase() : 'YOUR HOUSE'}</h2><button type="button" className="em-depart" onClick={onClose}>DEPART</button></header>
        <p className="em-fine em-house-note">{note || 'OPENING THE DOOR…'}</p>
      </div>
    );
  }

  return (
    <div className="em-house" role="dialog" aria-modal="true" aria-label="Your house">
      <header className="em-house-head">
        {slotNew
          ? <div className="em-house-title"><button type="button" className={'em-btn em-vac-btn' + (canMake ? '' : ' em-subdued')} aria-disabled={!canMake} onClick={askNew}>VACATION HEARTH</button></div>
          : (
            <div className="em-house-title">
              <h2>{shownName}</h2>
              <span className="em-house-addr">
                {!local && (vaultKey ? !!vacation : true) && <button type="button" className="em-quill em-quill-small" aria-label={vaultKey ? 'Give this hearth to a different place' : 'Rename your hearthstile'} title={vaultKey ? 'Give this hearth to a different place' : 'Name your hearthstile'} onClick={() => { if (vaultKey) { setChooseNote(''); setChoose({ replace: vaultKey }); } else { setDraft(account.home?.hearthName ?? ''); setNaming(true); } }}><Quill size={13} /></button>}
                <em>{vaultKey ? 'A VACATION HEARTH' : (account.home?.address ?? '')}</em>
              </span>
            </div>
          )}
        {onSwitch && vacation && !local && (
          <div className="em-vault-arrows" role="group" aria-label="Switch house">
            <button type="button" className={upOff ? 'em-subdued' : undefined} aria-disabled={upOff} aria-label="Previous house" onClick={goUp}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
            <button type="button" className={downOff ? 'em-subdued' : undefined} aria-disabled={downOff} aria-label="Next house" onClick={goDown}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
          </div>
        )}
        <button type="button" className="em-depart" onClick={onClose} title="Leave your hearth">DEPART</button>
      </header>
      {flash && <p className="em-house-flash" role="status">{flash}</p>}
      {choose && vacation && (() => {
        const list = vacation.choicesFor(choose.replace);
        const can = !!mix && Object.entries(mix.recipe).every(([k, n]) => (account.loot[k] ?? 0) >= (n ?? 0));
        const close = () => { setChoose(null); setChooseNote(''); };
        return (
          <div className="em-namer em-vac" role="dialog" aria-label="Vacation hearth" onClick={close}>
            <div className="em-namer-card em-vac-card" onClick={(e) => e.stopPropagation()}>
              <p>{choose.replace ? 'GIVE THIS HEARTH TO WHICH PLACE?' : 'ESTABLISH A VACATION HEARTH'}</p>
              <div className={'em-mix' + (can ? ' can' : '')} aria-label={mix ? 'What a vacation hearth costs: ' + describe(mix.recipe) : 'Looking up the cost'}>{mix ? describe(mix.recipe).toUpperCase() : '…'}</div>
              {list.length === 0
                ? <p className="em-fine">NOTHING YET: DISCOVER AND PURGE PLACES AT LEAST 50 MILES FROM HOME, IN A CITY WHERE YOU HAVE NO HOUSE.</p>
                : (
                  <ul className="em-vac-list">
                    {list.map((c) => (
                      <li key={c.placeId}><button type="button" className="em-btn em-btn-ghost" disabled={busy || !can} onClick={async () => {
                        setBusy(true); setChooseNote('');
                        const msg = await vacation.unlock(c.placeId, choose.replace, mix?.window);
                        setBusy(false);
                        if (msg) setChooseNote(msg); else close();
                      }}><span>{c.name.toUpperCase()}</span><i>{c.miles} MI</i></button></li>
                    ))}
                  </ul>
                )}
              {chooseNote && <p className="em-note">{chooseNote}</p>}
              <div className="em-namer-row"><button type="button" className="em-btn em-btn-ghost" onClick={close}>CLOSE</button></div>
            </div>
          </div>
        );
      })()}
      {vault && <WardBar vault={vault} mood={moodNow} onRename={(w) => setRenameWard({ id: w.id, name: w.name ?? '' })} />}
      {vault && settlersWaiting(vault) > 0 && <WardArrival busy={busy} taken={vault.settlers.map((w) => w.name)} onWelcome={(race, sex, nm) => void act({ action: 'settler', kind: sex, race, name: nm })} />}
      {renameWard && (
        <div className="em-namer" role="dialog" aria-label="Rename a ward" onClick={() => setRenameWard(null)}>
          <div className="em-namer-card" onClick={(e) => e.stopPropagation()}>
            <p>WHAT SHOULD THEY BE CALLED?</p>
            <input value={renameWard.name} maxLength={20} autoFocus autoComplete="off" spellCheck={false} onChange={(e) => setRenameWard({ ...renameWard, name: e.target.value })} />
            <div className="em-namer-row">
              <button type="button" className="em-btn em-btn-ghost" onClick={() => setRenameWard(null)}>CANCEL</button>
              <button type="button" className="em-btn" disabled={busy || !renameWard.name.trim()} onClick={async () => { const ok = await act({ action: 'rename', id: renameWard.id, name: renameWard.name.trim() }); if (ok) setRenameWard(null); }}>INSCRIBE</button>
            </div>
          </div>
        </div>
      )}
      {naming && (
        <div className="em-namer" role="dialog" aria-label="Name your hearthstile" onClick={() => setNaming(false)}>
          <div className="em-namer-card" onClick={(e) => e.stopPropagation()}>
            <p>NAME YOUR HEARTHSTILE</p>
            <input value={draft} maxLength={40} autoFocus autoComplete="off" spellCheck={false} placeholder="Hearthstile" onChange={(e) => setDraft(e.target.value)} />
            <div className="em-namer-row">
              <button type="button" className="em-btn em-btn-ghost" onClick={() => setDraft(concoctHouseName(nameStyles))}>CONCOCT</button>
              <button type="button" className="em-btn" disabled={busy} onClick={() => void inscribe()}>INSCRIBE</button>
            </div>
          </div>
        </div>
      )}
      {note && <p className="em-note em-house-note">{note}</p>}
      {offer && (
        <div className="em-styleoffer">
          {styles.needsChoice
            ? <><b>{offer.toUpperCase()}</b><span>Your home and your shield are both of the imperial lands, so you may choose ONE style free. The others then cost 400 septims each.</span><button type="button" className="em-btn" disabled={busy} onClick={() => void buyStyle(offer, true)}>CHOOSE IT FREE</button></>
            : <><b>{offer.toUpperCase()}</b><span>Build rooms in this style: 400 septims, once.</span><button type="button" className="em-btn" disabled={busy || account.septims < 400} onClick={() => void buyStyle(offer, false)}>{account.septims < 400 ? 'NEED 400 SEPTIMS' : 'UNLOCK FOR 400 SEPTIMS'}</button></>}
          <button type="button" className="em-btn em-btn-ghost" onClick={() => setOffer(null)}>LATER</button>
        </div>
      )}

      <Scene reload={async () => { const r = await call({ action: 'visit' }); if (!r.vault) return null; const v = normalize(r.vault); setVault(v); return v; }} styleNode={<div className="em-stylebar" role="group" aria-label="Style for the next room"><span className="em-stylelabel">STYLE:</span><button type="button" className={'em-stylebox' + (owns(style) ? '' : ' locked')} onClick={() => tapStyle(style)} title="The style of the next room">{STYLE_LIST.find(([id]) => id === style)?.[1] ?? ''}{owns(style) ? '' : <small>🔒 400</small>}</button><div className="em-stylemenu-arrows"><button type="button" aria-label="Previous style" onClick={() => stepStyle(-1)}>▲</button><button type="button" aria-label="Next style" onClick={() => stepStyle(1)}>▼</button></div></div>} style={style} homeStyle={styles.home as Style} ownsStyle={owns(style)} owns={owns} septims={account.septims} onBuyStyle={async (id) => { await buyStyle(id as Style, false); return owns(id) || true; }} vault={vault} level={level} setLevel={setLevel} loot={account.loot} busy={busy} act={act} />
    </div>
  );
}

// ---- the house, whole ----

/** Where a piece stands in a room until its owner moves it, as a part of the floor (the same spots as inside the room). */
/** The places a room of two slots can take when a cell was tapped (the tapped cell is one of its two): along the row either way, or down the column either way. */
const placementsOf = (col: number, row: number): { col: number; row: number; vertical: boolean }[] => [{ col, row, vertical: false }, { col: col - 1, row, vertical: false }, { col, row, vertical: true }, { col, row: row - 1, vertical: true }];
/** The first place a room can be built with this cell as one of its cells (a room of one slot only has the cell itself). */
function bestPlacement(probe: VaultHome, type: RoomType, level: number, col: number, row: number): { col: number; row: number; vertical: boolean } | undefined {
  const list = roomDef(type).slots > 1 ? placementsOf(col, row) : [{ col, row, vertical: false }];
  return list.find((p) => whyNotBuild(probe, type, level, p.col, p.row, undefined, undefined, undefined, p.vertical) === null);
}
function spotFor(room: VaultRoom, item: string): { u: number; v: number; swap: boolean } {
  const p = room.put?.[item];
  if (p) return { u: p.u, v: p.v, swap: !!p.swap };
  const d = SPOT[item] ?? { u: 0.5, v: 0.5 };
  let u = stretch(d.u), v = stretch(d.v);
  if (d.wall === 'x') u = Math.max(u, 0.1);
  if (d.wall === 'y') v = Math.max(v, 0.1);
  // a turned room lies down its column: what was along its length is now along y
  if (room.vertical) return { u: v, v: u, swap: false };
  return { u, v, swap: false };
}
// ---- doorways and furniture ----
// A doorway is cut where two rooms touch, in the wall of the room that owns it; a piece of furniture standing in the way (a ward needs a body's room round it to pass) shuts that doorway: the wall is
// then plain and the two rooms are not joined there. That is allowed so long as every room can still be reached from the entrance hall through the doorways that are open (and a ward can still walk from
// every open doorway of a room to every other). Moving the piece opens the doorway again by itself. The same count says which rooms can be built (the new one must be reachable) and torn down.
const hasIn = (v: VaultHome) => (lv: number, col: number, row: number, fc?: number, fr?: number): boolean => {
  const rm = roomAt(v, lv, col, row);
  if (!rm) return false;
  if (rm.type === 'stairs' && fc !== undefined) { const oc = openCell(rm); return !!oc && oc[0] === fc && oc[1] === fr; }
  return true;
};
const spotIn = (rm: VaultRoom, item: string): { u: number; v: number } => { const p = rm.put?.[item]; if (p) return { u: p.u, v: p.v }; if (rm.type === 'hallway') return { u: 0.5, v: 0.5 }; return spotFor(rm, item); };
/** Styles whose hallway floor has a striped border along each arm (Khajiit's woven rug): at a turn the two arms' stripes meet in a straight seam, so the corner square is covered with the floor's own plain colour. */
const STRIPED_FLOOR = new Set(['khajiit']);
const FLOOR_TINT = new Map<string, string | null>();
/** The plain colour of the middle of a hallway picture's floor (read once from the picture itself); null until it has been read (done is called then). */
function floorTint(src: string, at: [number, number], done: () => void): string | null {
  if (FLOOR_TINT.has(src)) return FLOOR_TINT.get(src) ?? null;
  FLOOR_TINT.set(src, null);
  const im = new Image();
  im.onload = () => {
    try {
      const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height;
      const g = cv.getContext('2d', { willReadFrequently: true }); if (!g) return;
      g.drawImage(im, 0, 0);
      const d = g.getImageData(Math.max(0, Math.round(at[0] - 30)), Math.max(0, Math.round(at[1] - 12)), 60, 24).data;   // (the middle of the floor: where the plain colour is)
      let r = 0, gr = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { r += d[i]; gr += d[i + 1]; b += d[i + 2]; n++; }
      if (n) { FLOOR_TINT.set(src, `rgb(${Math.round(r / n)},${Math.round(gr / n)},${Math.round(b / n)})`); done(); }
    } catch { /* the picture cannot be read: the seam stays */ }
  };
  im.src = src;
  return null;
}
interface DoorState { links: { side: 'L' | 'R'; pos: number; other: VaultRoom; free: boolean }[]; /** Every open doorway can be walked to from every other inside the room. */ joined: boolean }
function doorState(v: VaultHome, rm: VaultRoom): DoorState {
  const has = hasIn(v), at = (c: number, r: number) => roomAt(v, rm.level, c, r);
  const { links } = doorsOf(rm, at, has);
  if (links.length === 0 || rm.furniture.length === 0) return { links: links.map((l) => ({ ...l, free: true })), joined: true };
  const rc = armsOf(rm, has)[0];
  const list = rm.furniture.map((i) => ({ i, p: spotIn(rm, i) }));
  const boxes = list.map(({ i, p }) => { const sd = sideOf(i, SMALL.has(rm.type)) / 2; return { x: rc.x + (p.u - sd) * rc.w, y: rc.y + (p.v - sd) * rc.d, w: 2 * sd * rc.w, d: 2 * sd * rc.d }; });
  const BODY = 7, step = 4, x0 = rc.x + 8, y0 = rc.y + 8;
  const nx = Math.max(2, Math.floor((rc.w - 16) / step) + 1), ny = Math.max(2, Math.floor((rc.d - 16) / step) + 1);
  const free = (i: number, j: number): boolean => {
    if (i < 0 || j < 0 || i >= nx || j >= ny) return false;
    const x = x0 + i * step, y = y0 + j * step;
    return !boxes.some((bx) => x > bx.x - BODY && x < bx.x + bx.w + BODY && y > bx.y - BODY && y < bx.y + bx.d + BODY);
  };
  const cell = (p: { x: number; y: number }): [number, number] => [Math.max(0, Math.min(nx - 1, Math.round((p.x - x0) / step))), Math.max(0, Math.min(ny - 1, Math.round((p.y - y0) / step)))];
  const out = links.map((l) => { const [i, j] = cell(l.side === 'L' ? { x: rc.x + 9, y: l.pos } : { x: l.pos, y: rc.y + 9 }); return { ...l, free: free(i, j), i, j }; });
  const open = out.filter((l) => l.free);
  let joined = true;
  if (open.length > 1) {
    const seen = new Set<number>(), q: [number, number][] = [[open[0].i, open[0].j]];
    seen.add(open[0].j * nx + open[0].i);
    while (q.length) {
      const [i, j] = q.pop() as [number, number];
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ii = i + di, jj = j + dj; if (!free(ii, jj) || seen.has(jj * nx + ii)) continue; seen.add(jj * nx + ii); q.push([ii, jj]); }
    }
    joined = open.every((l) => seen.has(l.j * nx + l.i));
  }
  return { links: out.map(({ side, pos, other, free: f }) => ({ side, pos, other, free: f })), joined };
}
/** Is every room of this house reachable from the entrance hall through its open doorways (and stairwells)? */
function houseHolds(v: VaultHome): boolean {
  const cuts = new Map<VaultRoom, Set<VaultRoom>>();
  for (const rm of v.rooms) {
    if (rm.type === 'hallway' || rm.type === 'stairs' || rm.furniture.length === 0) continue;
    for (const l of doorState(v, rm).links) if (!l.free) { if (!cuts.has(rm)) cuts.set(rm, new Set()); cuts.get(rm)?.add(l.other); }
  }
  const cut = (a: VaultRoom, b: VaultRoom): boolean => !!cuts.get(a)?.has(b) || !!cuts.get(b)?.has(a);
  return reachable(v, [], cut).size >= v.rooms.length;
}

/** The painted walls are taller than the walls of the vault diorama, so they are cut down to this share of their height, with a stone cap along the cut. */
const WALL_KEEP = 0.4929;   // (the walls of rooms and hallways stand 58 pixels: between the corridor stairwell pictures' 54 and the U-shaped ones' 62, so all the back walls read as one height)

/** The floor space a piece takes, as a square of this side in floor units (0 to 1 of the floor), from how wide it is drawn. */
const sideOf = (item: string, small: boolean): number => ((WIDTH[item] ?? 120) * (small ? 0.86 : 1)) / 1000;
type Placing = { item: string; isNew: boolean; u: number; v: number; swap: boolean };
type Cam = { cx: number; cy: number; k: number; oy: number };

/**
 * The house, the way the vault works in WastelandMaps: one picture of the floor, seen through a camera that slides and scales.
 *   - the whole floor (the rooms side by side, joined by doorways and by hallways that run and turn, with no places to build drawn);
 *   - tap a room: the camera slides onto it, centred above the furnishing menu that opens at the foot of the screen (the menu scrolls inside itself), and the places beside it where a room can be built show as outlines;
 *   - close the menu (or tap empty space): the camera comes in on the room, close up, and the whole picture can be dragged about;
 *   - tap another room: the camera recentres on it, pulls back to the middle view and its menu opens; tap empty space: back out to the whole floor.
 */
function Scene({ styleNode, style, homeStyle, ownsStyle, owns, septims, onBuyStyle, vault, level, setLevel, loot, busy, act, reload }: {
  styleNode: React.ReactNode; style: Style; homeStyle: Style; ownsStyle: boolean; /** Is this style open for this house? */ owns: (id: string) => boolean; septims: number; onBuyStyle: (id: string) => Promise<boolean>; vault: VaultHome; level: number; setLevel: (l: number) => void; loot: Record<string, number>; busy: boolean; act: (b: Record<string, unknown>) => Promise<boolean>; /** Asks the house again what it holds now (and shows it). */ reload: () => Promise<VaultHome | null>;
}) {
  const decon = hasDecon(vault);
  /** The style picked in the entrance hall's own menu (null: its present one). */
  const [entryPick, setEntryPick] = useState<string | null>(null);
  const canUp = hasWayDown(vault, level);
  const canDown = level > 0 && hasWayUp(vault, level);
  const entryIdx = vault.rooms.findIndex((r) => r.type === 'entry');
  const has = useCallback((lv: number, col: number, row: number, fc?: number, fr?: number) => {
    const rm = roomAt(vault, lv, col, row);
    if (!rm) return false;
    // (asked from a cell: the side of a stairwell is a wall, only its open end joins)
    if (rm.type === 'stairs' && fc !== undefined) { const oc = openCell(rm); return !!oc && oc[0] === fc && oc[1] === fr; }
    return true;
  }, [vault]);
  const at = useCallback((col: number, row: number) => roomAt(vault, level, col, row), [vault, level]);

  const [mode, setMode] = useState<'layout' | 'mid' | 'close'>('layout');
  const [focus, setFocus] = useState<number | null>(null);
  // the entrance hall shows a style only while its style list is open: shut, or another room chosen, it is back as it was
  useEffect(() => { if (mode !== 'mid' || (focus !== null && vault.rooms[focus]?.type !== 'entry')) setEntryPick(null); }, [mode, focus]); // eslint-disable-line react-hooks/exhaustive-deps
  const [cell, setCell] = useState<{ col: number; row: number } | null>(null);
  const [placing, setPlacing] = useState<Placing | null>(null);
  const placingRef = useRef<Placing | null>(null);
  placingRef.current = placing;
  const [say, setSay] = useState('');
  const [inst, setInst] = useState<string>('guitar');
  const [sure, setSure] = useState(false);
  /** A room being tried before it is built: its kind and the cell. Flipping the style menu shows it in each style; setting it asks for the plans if the style is not yet theirs. */
  const [preview, setPreview] = useState<{ type: RoomType; col: number; row: number; extra: Record<string, unknown> } | null>(null);
  const [plans, setPlans] = useState(false);
  /** A word under the room being tried (why it cannot be built yet). */
  const [pNote, setPNote] = useState('');
  useEffect(() => { setPNote(''); }, [preview?.type, preview?.col, preview?.row]);
  /** The question when a thing is short of loot: pay 400 septims for each missing piece. */
  const [ex, setEx] = useState<{ cost: LootBag; run: (pay: boolean) => Promise<boolean> } | null>(null);
  const ask = (cost: LootBag, run: (pay: boolean) => Promise<boolean>): Promise<boolean> => {
    if (shortOf(cost as Record<string, number>, loot).length === 0) return run(false);
    setEx({ cost, run }); return Promise.resolve(false);
  };
  // a floor with no way up to it any more (its stairwell was torn down): back down to the highest floor there still is a way to, not all the way to the ground
  useEffect(() => {
    // a floor that can no longer be reached (its stairwell was torn down): go to the highest floor that still can be, one at a time from the ground (the 3rd storey after the top one goes, not the 1st)
    if (level > 0 && !hasWayUp(vault, level)) { let l = 0; while (l + 1 < level && hasWayUp(vault, l + 1)) l++; setLevel(l); }
  }, [vault, level, setLevel]);
  useEffect(() => { setMode('layout'); setFocus(null); setCell(null); setPlacing(null); }, [level]);

  const buildable = useMemo(() => {
    const list: { col: number; row: number }[] = [];
    const probe = decon ? vault : { ...vault, legacy: true };
    for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
      if (roomAt(vault, level, col, row) || isDoorCell(vault, level, col, row)) continue;
      // a place to build is a cell beside a room that is already there (a room of two slots can reach on from it, either way)
      if (![[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dc, dr]) => roomAt(vault, level, col + dc, row + dr))) continue;
      if (ROOM_DEFS.some((d) => d.buildable !== false && (d.slots > 1 ? !!bestPlacement(probe, d.id, level, col, row) : whyNotBuild(probe, d.id, level, col, row) === null))) list.push({ col, row });
    }
    return list;
  }, [vault, level, decon]);

  // ---- the window onto the floor, and the camera ----
  const wrap = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 360, h: 520 });
  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const measure = () => setSize({ w: el.clientWidth || 360, h: el.clientHeight || 520 });
    measure();
    const ro = new ResizeObserver(measure); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // the menus (the furnishings, and the list of rooms to build) rise to the same height: room for four lines and the tear-down button, and they scroll inside themselves
  const sheetH = Math.round(Math.min(size.h * 0.52, 350));
  const cam = useRef<Cam | null>(null);
  const flight = useRef(0);
  const apply = (c: Cam) => {
    cam.current = c;
    if (layer.current) layer.current.style.transform = `translate(${size.w / 2 - c.cx * c.k}px, ${size.h / 2 + c.oy - c.cy * c.k}px) scale(${c.k})`;
  };

  const shaped = vault.rooms.map((r, idx) => ({ r, idx, arms: armsOf(r, has) })).filter((x) => x.r.level === level);
  const boxOf = (rects: Rect[]) => {
    const pts = rects.flatMap((rc) => [P(rc.x, rc.y, 70), P(rc.x + rc.w, rc.y), P(rc.x, rc.y + rc.d), P(rc.x + rc.w, rc.y + rc.d, -4)]);
    const x0 = Math.min(...pts.map((q) => q[0])), x1 = Math.max(...pts.map((q) => q[0])), y0 = Math.min(...pts.map((q) => q[1])), y1 = Math.max(...pts.map((q) => q[1]));
    return { x0, x1, y0, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  };
  const allRects: Rect[] = shaped.flatMap((x) => x.arms);
  const world = boxOf([...allRects, ...buildable.map((c) => ({ x: c.col * CELL, y: c.row * CELL, w: CELL, d: CELL }))]);

  /** Where the camera should be for the mode: the whole floor, the middle view on a room (above the menu), or close up on it. */
  const targetFor = (): Cam => {
    const room = focus !== null ? vault.rooms[focus] : undefined;
    if (preview) {
      const pe = preview.extra as { shape?: StairShape; side?: Face | null; vertical?: boolean } | undefined;
      const gh = armsOf({ type: preview.type, level, col: preview.col, row: preview.row, furniture: [], style, ...(pe?.vertical && roomDef(preview.type).slots > 1 ? { vertical: true } : {}), ...(preview.type === 'stairs' ? { face: pe?.side ?? 'l', ...(pe?.shape === 'u' ? { shape: 'u' as const, entry: 0 as const } : {}) } : {}) } as VaultRoom, (lv, c, r2) => has(lv, c, r2) || (lv === level && c === preview.col && r2 === preview.row));
      const gb = boxOf(gh); const usable = Math.max(140, size.h - 90);
      return { cx: gb.cx, cy: gb.cy, k: Math.min(size.w / (gb.w + 40), usable / (gb.h + 40), 3.4), oy: -45 };
    }
    if (mode === 'layout' || !room) {
      const b = boxOf(allRects.length ? allRects : [{ x: ENTRY_AT.col * CELL, y: ENTRY_AT.row * CELL, w: CELL, d: CELL }]);
      const pad = 16;
      const free = cell ? Math.max(140, size.h - sheetH) : size.h;   // (above the list of rooms to build, when it is open)
      return { cx: b.cx, cy: b.cy, k: Math.min(size.w / (b.w + 2 * pad), free / (b.h + 2 * pad), 2.4), oy: -(size.h - free) / 2 };
    }
    const b = boxOf(armsOf(room, has));
    const usable = Math.max(140, size.h - sheetH);
    const pad = 22;
    // (asking 'tear it down?' sends the view back to the middle of the room, above the menu that stays open, and the question is put over the room)
    const kMid = Math.min(size.w / (b.w + 2 * pad), usable / (b.h + 2 * pad), 3.2);
    // (a piece taken up or set down keeps the middle view: the camera does not come in closer)
    if (mode === 'mid') return { cx: b.cx, cy: b.cy, k: kMid, oy: -(size.h - usable) / 2 };
    return { cx: b.cx, cy: b.cy, k: Math.min(kMid * 1.7, MAX_K), oy: 0 };
  };
  const [settled, setSettled] = useState(0);
  const [, setFeet] = useState(0);   // (a picture's foot has been measured: the pieces are drawn again, standing on it)
  // the pictures of the style being looked at are read ahead, so a room being placed (or the style changed while placing) has its floor and walls the moment it is shown, not a floor-less shell until they arrive
  useEffect(() => { for (const t of ['hallway', 'living', 'bedroom', 'kitchen', 'dining', 'bathroom', 'study', 'laundry', 'entertainment', 'game', 'workshop', 'garden', 'entry']) picOf(`${BASE}house/${style}/${t}.webp`, () => setFeet((n) => n + 1)); }, [style]);
  /** The room just set down: once the house has it, the camera stays on it (it would otherwise go back to the room that was open before). */
  const justBuilt = useRef<{ level: number; col: number; row: number } | null>(null);
  useEffect(() => {
    const j = justBuilt.current; if (!j) return;
    const i = vault.rooms.findIndex((r) => r.level === j.level && r.col === j.col && r.row === j.row);
    if (i >= 0) { justBuilt.current = null; setFocus(i); setMode('close'); }
  }, [vault]);
  const roomCount = shaped.length;
  const first = useRef(true);
  useLayoutEffect(() => {
    const to = targetFor();
    const from = cam.current;
    cancelAnimationFrame(flight.current);
    if (!from || first.current) { first.current = false; apply(to); return; }
    const t0 = performance.now();
    const step = (t: number) => {
      const e = 1 - Math.pow(1 - Math.min(1, (t - t0) / 520), 3);
      apply({ cx: from.cx + (to.cx - from.cx) * e, cy: from.cy + (to.cy - from.cy) * e, k: from.k * Math.pow(to.k / from.k, e), oy: from.oy + (to.oy - from.oy) * e });
      if (placingRef.current) setSettled((n) => n + 1);   // (the ticks beside a piece in hand are placed from the camera: they follow it as it comes in)
      if (t - t0 < 520) flight.current = requestAnimationFrame(step); else setSettled((n) => n + 1);
    };
    flight.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(flight.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, focus, level, roomCount, size.w, size.h, !!placing, preview?.type, preview?.col, preview?.row, sure, cell?.col, cell?.row]);

  // ---- touching: a finger drags the whole picture about (or, with a piece in hand, the piece); a tap on a room, on a +, or on empty space is read below ----
  const pan = useRef<{ x: number; y: number; cx: number; cy: number; id: number; moved: boolean } | null>(null);
  const dragged = useRef(false);
  const dragging = useRef<number | null>(null);
  const hold = useRef<{ x: number; y: number; id: number; timer: number } | null>(null);
  /** The fingers down, for a pinch: with the furnishing menu closed (and no piece in hand) two fingers zoom the floor from the whole house down to the closest view. */
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; k: number } | null>(null);
  const freeZoom = () => (mode === 'layout' || mode === 'close') && !placingRef.current && !preview;
  const zoomTo = (k: number) => {
    const c = cam.current; if (!c) return;
    const b = boxOf(allRects.length ? allRects : [{ x: ENTRY_AT.col * CELL, y: ENTRY_AT.row * CELL, w: CELL, d: CELL }]);
    const kMin = Math.min(size.w / (b.w + 32), size.h / (b.h + 32), 2.4) * 0.9;
    cancelAnimationFrame(flight.current);
    apply({ ...c, k: Math.max(kMin, Math.min(MAX_K, k)) });
  };
  const pieces = (room: VaultRoom | undefined) => (room ? furnitureOf(room.type) : []);
  const room = focus !== null ? vault.rooms[focus] : undefined;
  const rc0 = room ? armsOf(room, has)[0] : undefined;
  const small = room ? SMALL.has(room.type) : false;
  const canMove = !!room && room.type !== 'hallway';
  const spotOf = (rm: VaultRoom, item: string): { u: number; v: number; swap: boolean } => {
    const p = rm.put?.[item];
    if (p) return { u: p.u, v: p.v, swap: !!p.swap };
    if (rm.type === 'hallway') return { u: 0.5, v: 0.5, swap: false };
    return spotFor(rm, item);
  };
  /** The spot of the floor of the room in focus under a finger (the piece is held by its middle, a little above the finger). */
  const toFloor = (e: { clientX: number; clientY: number }): { u: number; v: number } | null => {
    const el = wrap.current, c = cam.current;
    if (!el || !c || !rc0) return null;
    const r = el.getBoundingClientRect();
    const sx = (e.clientX - r.left - size.w / 2) / c.k + c.cx, sy = (e.clientY - r.top - size.h / 2 - c.oy - 18) / c.k + c.cy;
    const x = (sx / KX + sy / KY) / 2, y = (sy / KY - sx / KX) / 2;
    return { u: Math.max(0, Math.min(1, (x - rc0.x) / rc0.w)), v: Math.max(0, Math.min(1, (y - rc0.y) / rc0.d)) };
  };
  /** A piece close to a wall settles right against it. */
  const snapOf = (item: string, f: { u: number; v: number }): { u: number; v: number } => {
    const s = sideOf(item, small) / 2, near = 0.045;
    let u = f.u, v = f.v;
    if (u - s < near) u = s; else if (u + s > 1 - near) u = 1 - s;
    if (v - s < near) v = s; else if (v + s > 1 - near) v = 1 - s;
    return { u, v };
  };
  /** Why a piece set down here would not do for the doorways (null if it is fine): a ward must still be able to walk between the open doorways of the room, and every room must still be reachable from the entrance hall through the doorways left open; a doorway the piece stands in is simply shut. */
  const doorNo = (p: Placing): string | null => {
    if (!room) return null;
    const next: VaultRoom = { ...room, furniture: room.furniture.includes(p.item) ? room.furniture : [...room.furniture, p.item], put: { ...(room.put ?? {}), [p.item]: { u: p.u, v: p.v, ...(p.swap ? { swap: true } : {}) } } };
    const probe: VaultHome = { ...vault, rooms: vault.rooms.map((r) => (r === room ? next : r)) };
    if (!doorState(probe, next).joined) return 'A ward could not walk between the doorways of the room';
    if (!houseHolds(probe)) return 'That would seal a doorway the house needs to reach all of its rooms';
    return null;
  };
  const fits = (p: Placing): boolean => {
    if (!room) return false;
    const s = sideOf(p.item, small) / 2;
    if (p.u - s < -0.04 || p.u + s > 1.04 || p.v - s < -0.04 || p.v + s > 1.04) return false;
    // a doorway already cut stays open: a ward must still be able to get round the pieces (this one included)
    if (doorNo(p)) return false;
    return room.furniture.every((other) => {
      if (other === p.item) return true;
      const o = spotOf(room, other), os = sideOf(other, small) / 2;
      return Math.abs(p.u - o.u) >= (s + os) * 0.8 || Math.abs(p.v - o.v) >= (s + os) * 0.8;
    });
  };
  const startNew = (item: string) => {
    if (busy || placingRef.current || !room) return;
    const d = spotOf(room, item);
    setPlacing({ item, isNew: true, u: d.u, v: d.v, swap: d.swap });
    setSay('Drag it where you want it, turn it if you like, then tick it into place. Nothing is spent until you tick.');
  };
  const pickUp = (item: string, pointer: number) => {
    if (busy || placingRef.current || !canMove || !room) return;
    const d = spotOf(room, item);
    setPlacing({ item, isNew: false, u: d.u, v: d.v, swap: d.swap });
    dragging.current = pointer;
    try { wrap.current?.setPointerCapture?.(pointer); } catch { /* the pointer ended */ }
    buzz('success');   // (a piece taken up again is felt)
    setSay('Drag it to its new place, then tick it down.');
  };
  const confirm = async () => {
    const p = placingRef.current;
    if (!p || busy || focus === null) return;
    if (!fits(p)) { setSay(doorNo(p) ?? 'It does not fit there: it is over another piece or off the floor.'); return; }
    const at2 = { u: p.u, v: p.v, ...(p.swap ? { swap: true } : {}) };
    const run = async (pay: boolean) => {
      let ok = await act(p.isNew ? { action: 'furnish', room: focus, item: p.item, at: at2, ...(pay ? { payShort: true } : {}) } : { action: 'place', room: focus, item: p.item, at: at2 });
      if (!ok && p.isNew) {
        // the answer may have been lost or late while the house had taken the piece: look again, and if it is in the room, it is set down (and moved to where it was put), not left in the hand as a second copy
        const again = await reload();
        if (again?.rooms[focus]?.furniture.includes(p.item)) {
          await act({ action: 'place', room: focus, item: p.item, at: at2 });
          ok = true;
        }
      }
      if (ok) { setPlacing(null); setSay(''); }
      return ok;
    };
    if (p.isNew) await ask(furnishRecipe(vault, focus, p.item), run); else await run(false);
  };
  const cancel = () => { setPlacing(null); dragging.current = null; setSay(''); };

  const onDown = (e: React.PointerEvent) => {
    dragged.current = false;
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.current.size === 2 && freeZoom() && cam.current) {
      const [a, b2] = [...fingers.current.values()];
      pinch.current = { d: Math.max(20, Math.hypot(a.x - b2.x, a.y - b2.y)), k: cam.current.k }; pan.current = null; dragged.current = true;
      return;
    }
    if (placingRef.current) { dragging.current = e.pointerId; try { wrap.current?.setPointerCapture?.(e.pointerId); } catch { /* the pointer ended */ } const f = toFloor(e); if (f) setPlacing({ ...placingRef.current, ...snapOf(placingRef.current.item, f) }); return; }
    // a finger held still on a piece of furniture picks it up (the outline of the floor lies over the pieces, so what is under the finger is looked for, not just what was touched)
    if (mode !== 'layout' && room && canMove && !placingRef.current) {
      const hit = document.elementsFromPoint(e.clientX, e.clientY).find((n) => n instanceof HTMLElement && !!n.dataset.piece && n.classList.contains('live')) as HTMLElement | undefined;
      if (hit?.dataset.piece) { const item = hit.dataset.piece, pid = e.pointerId; if (hold.current) window.clearTimeout(hold.current.timer); hold.current = { x: e.clientX, y: e.clientY, id: pid, timer: window.setTimeout(() => { hold.current = null; pickUp(item, pid); }, 520) }; }
    }
    const c = cam.current; if (!c) return;
    pan.current = { x: e.clientX, y: e.clientY, cx: c.cx, cy: c.cy, id: e.pointerId, moved: false };
  };
  const onMove = (e: React.PointerEvent) => {
    if (fingers.current.has(e.pointerId)) fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current) {
      const [a, b2] = [...fingers.current.values()];
      if (a && b2) { dragged.current = true; zoomTo(pinch.current.k * Math.hypot(a.x - b2.x, a.y - b2.y) / pinch.current.d); }
      return;
    }
    if (hold.current && Math.hypot(e.clientX - hold.current.x, e.clientY - hold.current.y) > 14) { window.clearTimeout(hold.current.timer); hold.current = null; }
    if (dragging.current === e.pointerId && placingRef.current) { const f = toFloor(e); if (f) setPlacing({ ...placingRef.current, ...snapOf(placingRef.current.item, f) }); return; }
    const p = pan.current, c = cam.current;
    if (!p || !c || p.id !== e.pointerId) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (!p.moved && Math.hypot(dx, dy) < 7) return;
    p.moved = true; dragged.current = true;
    cancelAnimationFrame(flight.current);
    apply({ ...c, cx: p.cx - dx / c.k, cy: p.cy - dy / c.k });
  };
  const onUp = (e: React.PointerEvent) => {
    fingers.current.delete(e.pointerId);
    if (fingers.current.size === 0) window.setTimeout(() => { dragged.current = false; }, 150);   // (a pinch must not leave its mark: the next tap would be ignored)
    if (pinch.current) { if (fingers.current.size < 2) pinch.current = null; pan.current = null; return; }
    if (hold.current) { window.clearTimeout(hold.current.timer); hold.current = null; }
    if (dragging.current === e.pointerId) dragging.current = null;
    pan.current = null;
  };
  /** A tap on empty space: the menu closes and the camera comes in; from close up it goes back out to the whole floor. */
  const blank = () => {
    if (dragged.current) { dragged.current = false; return; }
    if (placingRef.current) return;
    if (cell) { setCell(null); return; }
    if (mode === 'mid') setMode('close');
    else if (mode === 'close') { setMode('layout'); setFocus(null); }
  };
  const tapRoom = (idx: number) => {
    if (dragged.current) { dragged.current = false; return; }
    if (placingRef.current) return;
    setFocus(idx); setMode('mid'); setCell(null); setSure(false);
  };

  // ---- the picture: the rooms from the back forward, each with its doorways and its furniture ----
  const S = (x: number, y: number, z = 0): [number, number] => P(x, y, z);
  /**
   * Where a point of a room's floor (or a point up its wall, z) really is on the screen: the painted floor of the room's own picture (measured, see floorOf), not the guide's diamond. The point is found as a
   * fraction of the way across the footprint, put at the same fraction of the painted floor, and carried to the screen the way the picture itself is (the same fit as art()). Hallways and stairwells are not
   * painted rooms: for them it is the plain projection.
   */
  const fitOf = (_rm: VaultRoom, _rc: Rect): ((x: number, y: number, z?: number) => [number, number]) => S;
  const pts = (list: [number, number][]) => list.map((q) => q.map((n) => Math.round(n * 10) / 10).join(',')).join(' ');
  const order = [...shaped].sort((a, b) => (a.arms[0].x + a.arms[0].y + (a.arms[0].w + a.arms[0].d) / 2) - (b.arms[0].x + b.arms[0].y + (b.arms[0].w + b.arms[0].d) / 2));
  const keep = 280 * WALL_KEEP;
  const WS = 0.42; // how tall a painted pixel of wall stands in the picture: the same for every room
  /**
   * A painted picture laid on a footprint. The picture's own painted floor (found in the table: its four corners) is carried onto the footprint corner for corner by a perspective map, so the floor lines up with the
   * footprint exactly and the floor line where the walls meet it is the footprint's back edge; each wall then hangs from its own painted floor edge and rises the same height in every room. A room turned to lie down
   * its column is the same painted room mirrored.
   */
  const place = (src: string, rc: Rect, vertical: boolean) => {
    const fl = floorOf(src);
    const pB = fl.back, pR = fl.right, pL = fl.left;
    const u = (pR[0] - pL[0]) / 2, k = u / 400;
    const B = S(rc.x, rc.y), R = S(rc.x + rc.w, rc.y), L = S(rc.x, rc.y + rc.d), Fr = S(rc.x + rc.w, rc.y + rc.d);
    const scrR = vertical ? L : R, scrL = vertical ? R : L;
    const WSp = WS / k, kp = keep * k;
    const style = (t: string, clip: string) => ({ left: 0, top: 0, transformOrigin: '0 0', transform: t, clipPath: clip });
    const img = (t: string, clip: string, key: string) => <img key={key} className="em-bldg-img" src={CLEAN.get(src) ?? src} onError={fallback} alt="" draggable={false} style={style(t, clip)} />;
    const wallM = (pEnd: Pt, sEnd: Pt): string => { const ex = pEnd[0] - pB[0], ey = pEnd[1] - pB[1], a = (sEnd[0] - B[0]) / ex, b = ((sEnd[1] - B[1]) - WSp * ey) / ex; return `matrix(${a},${b},0,${WSp},${B[0] - a * pB[0]},${B[1] - b * pB[0] - WSp * pB[1]})`; };
    // (one polygon for all the spans, joined along the floor line: a path() clip left the walls of a room being placed unseen in the app)
    const wallClip = (pEnd: Pt, spans: [number, number][]): string => spans.flatMap(([t0, t1]) => { const A: Pt = [pB[0] + t0 * (pEnd[0] - pB[0]), pB[1] + t0 * (pEnd[1] - pB[1])], C: Pt = [pB[0] + t1 * (pEnd[0] - pB[0]), pB[1] + t1 * (pEnd[1] - pB[1])]; return [A, [A[0], A[1] - kp], [C[0], C[1] - kp], C, A] as Pt[]; }).map((q) => `${q[0].toFixed(1)}px ${q[1].toFixed(1)}px`).join(', ');
    const whole = [[rc.x, rc.y], [rc.x + rc.w, rc.y], [rc.x + rc.w, rc.y + rc.d], [rc.x, rc.y + rc.d]] as Pt[];
    /** The floor, or a piece of it (a polygon in world measures), with the slab under its front edges straight down on the screen. */
    /** The floor, or a piece of it (a polygon in world measures), carried onto the footprint (see bakeFloor), with the slab under its front edges straight down on the screen. */
    const floorImg = (key: string, poly: Pt[] = whole, trim?: { across: boolean; near: number; far: number }, cut?: [Pt, Pt], over = false) => {
      const pic = picOf(src, () => setFeet((n) => n + 1));
      if (!pic) return null;
      // a hallway's ENDS are laid from just inside the painted floor: the picture's side wall leaves its skirting along that edge, which showed as a slanted ridge at every join
      let from = fl;
      if (trim) {
        const mix = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        const { across, near, far } = trim;
        from = across ? { back: mix(pB, pR, near), left: mix(pL, fl.front, near), right: mix(pR, pB, far), front: mix(fl.front, pL, far) }
          : { back: mix(pB, pL, near), right: mix(pR, fl.front, near), left: mix(pL, pB, far), front: mix(fl.front, pR, far) };
      }
      const rel = (q: Pt): Pt => [q[0] - B[0], q[1] - B[1]];   // (the floor is made in the footprint's own measures, from its back corner, and set down wherever that corner is)
      const baked = bakeFloor(`${src}|${rc.w}x${rc.d}|${vertical ? 1 : 0}|${trim ? (trim.across ? 'a' : 'd') : ''}`, pic, from, { B: [0, 0], R: rel(scrR), F: rel(Fr), L: rel(scrL) }, SLAB);
      if (!baked) return null;
      const sc = poly.map(([x, y]) => S(x, y));
      const shown = (k: string, shape: Pt[], mask?: string) => <img key={k} className="em-bldg-img" src={baked.url} alt="" draggable={false} style={{ WebkitMaskImage: mask, maskImage: mask, left: B[0] + baked.ox, top: B[1] + baked.oy, width: baked.w, height: baked.h, maxWidth: 'none', clipPath: `polygon(${shape.map((q) => `${(q[0] - B[0] - baked.ox).toFixed(1)}px ${(q[1] - B[1] - baked.oy).toFixed(1)}px`).join(', ')})` }} />;
      if (!cut) return shown(key, hull([...sc, ...sc.map(([a2, b2]) => [a2, b2 + SLAB] as Pt)]));
      // A mitred piece (a turn): the floor's thickness hangs only under its outside edges. Hung under the diagonal cut as well, it lay over the other piece like a raised step.
      const mid: Pt = [sc.reduce((n, q) => n + q[0], 0) / sc.length, sc.reduce((n, q) => n + q[1], 0) / sc.length];
      const onCut = (q: Pt) => cut.some((c) => c[0] === q[0] && c[1] === q[1]);
      const slabs = poly.map((a, i) => {
        const j = (i + 1) % poly.length;
        if (onCut(a) && onCut(poly[j])) return null;
        const p1 = sc[i], p2 = sc[j];
        if ((p1[1] + p2[1]) / 2 <= mid[1]) return null;   // (a back edge: nothing of its thickness is seen)
        return shown(`${key}s${i}`, [p1, p2, [p2[0], p2[1] + SLAB], [p1[0], p1[1] + SLAB]]);
      });
      // The piece laid on top reaches a little past the diagonal and fades out there, so the two floors run into each other instead of meeting at a hard line in different light.
      let top = sc, mask: string | undefined;
      if (over) {
        const i0 = poly.findIndex((q) => q[0] === cut[0][0] && q[1] === cut[0][1]), end = poly[0], REACH = 18;
        const along: Pt = Math.abs(end[1] - cut[0][1]) < 0.5 ? [Math.sign(cut[0][0] - end[0]) * REACH, 0] : [0, Math.sign(cut[0][1] - end[1]) * REACH];
        const inner: Pt = [cut[0][0] + along[0], cut[0][1] + along[1]];
        top = sc.map((q, i) => (i === i0 ? S(inner[0], inner[1]) : q));
        const local = (q: Pt): Pt => [q[0] - B[0] - baked.ox, q[1] - B[1] - baked.oy];
        const a = local(S(cut[0][0], cut[0][1])), b = local(S(cut[1][0], cut[1][1]));
        let n: Pt = [-(b[1] - a[1]), b[0] - a[0]];
        const len = Math.hypot(n[0], n[1]), m = local(mid);
        n = (m[0] - a[0]) * n[0] + (m[1] - a[1]) * n[1] < 0 ? [-n[0] / len, -n[1] / len] : [n[0] / len, n[1] / len];
        const turn = Math.atan2(n[0], -n[1]), run = Math.abs(baked.w * Math.sin(turn)) + Math.abs(baked.h * Math.cos(turn)), at = run / 2 + (a[0] - baked.w / 2) * n[0] + (a[1] - baked.h / 2) * n[1];
        mask = `linear-gradient(${((turn * 180) / Math.PI).toFixed(1)}deg, rgba(0,0,0,0) ${(at - 7).toFixed(1)}px, rgba(0,0,0,1) ${(at + 7).toFixed(1)}px)`;
      }
      return <Fragment key={key}>{slabs}{shown(key + 'top', top, mask)}</Fragment>;
    };
    /** The wall at the picture's left (its spans as fractions of the edge), and the one at its right. */
    const leftImg = (key: string, spans: [number, number][] = [[0, 1]]) => spans.length ? img(wallM(pL, scrL), `polygon(${wallClip(pL, spans)})`, key) : null;
    const rightImg = (key: string, spans: [number, number][] = [[0, 1]]) => spans.length ? img(wallM(pR, scrR), `polygon(${wallClip(pR, spans)})`, key) : null;
    return { floorImg, leftImg, rightImg };
  };
  const art = (type: string, rc: Rect, key: string, rs: string, vertical = false) => {
    const p = place(`${BASE}house/${rs}/${type}.webp`, rc, vertical);
    return [p.floorImg(key + 'f'), p.leftImg(key + 'l'), p.rightImg(key + 'r')].filter((e): e is React.ReactElement => !!e);
  };
  /**
   * A hallway drawn the way the rooms are: the style's painted hallway picture, laid on two full-length corridors in each hallway cell (one along x, one along y), each painted the same way wherever it is used. The floor
   * and the walls shown are pieces cut from them: a straight hallway keeps its floor through a T, a side hallway's floor begins where its side wall stood, a corner is mitred like the corner of a picture frame, and
   * the walls are left out where another arm or a room joins.
   */
  const hallParts = (col: number, row: number, harms: Rect[], nbs: { l: boolean; r: boolean; b: boolean; f: boolean }, rs: string, key: string): React.ReactElement[] => {
    const X0 = col * CELL, Y0 = row * CELL, cx = X0 + CELL / 2, cy = Y0 + CELL / 2, hw = HALL_W / 2;
    const src = `${BASE}house/${rs}/hallway.webp`;
    const horiz = harms.find((a) => a.d === HALL_W && a.w >= HALL_W), vert = harms.find((a) => a.w === HALL_W && a.d > HALL_W);
    const HR: Rect = { x: X0, y: cy - hw, w: CELL, d: HALL_W }, VR: Rect = { x: cx - hw, y: Y0, w: HALL_W, d: CELL };
    const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    interface Layer { h: boolean; poly: Pt[]; /** The diagonal where two pieces are mitred. */ cut?: [Pt, Pt] }
    const layers: Layer[] = [];
    const hl = !!horiz && horiz.x === X0, hr = !!horiz && horiz.x + horiz.w === X0 + CELL, vb = !!vert && vert.y === Y0, vf = !!vert && vert.y + vert.d === Y0 + CELL;
    if (horiz && vert) {
      if (hl && hr) {
        layers.push({ h: true, poly: rect(X0, cy - hw, X0 + CELL, cy + hw) });
        if (vb) layers.push({ h: false, poly: rect(cx - hw, Y0, cx + hw, cy - hw) });
        if (vf) layers.push({ h: false, poly: rect(cx - hw, cy + hw, cx + hw, Y0 + CELL) });
      } else if (vb && vf) {
        layers.push({ h: false, poly: rect(cx - hw, Y0, cx + hw, Y0 + CELL) });
        if (hl) layers.push({ h: true, poly: rect(X0, cy - hw, cx - hw, cy + hw) });
        if (hr) layers.push({ h: true, poly: rect(cx + hw, cy - hw, X0 + CELL, cy + hw) });
      } else {
        const sx = hl ? -1 : 1, sy = vb ? -1 : 1, I: Pt = [cx + sx * hw, cy + sy * hw], O: Pt = [cx - sx * hw, cy - sy * hw], end = hl ? X0 : X0 + CELL, vend = vb ? Y0 : Y0 + CELL;
        layers.push({ h: true, poly: [[end, I[1]], I, O, [end, O[1]]], cut: [I, O] });
        layers.push({ h: false, poly: [[I[0], vend], I, O, [O[0], vend]], cut: [I, O] });
      }
    } else if (horiz) layers.push({ h: true, poly: rect(horiz.x, horiz.y, horiz.x + horiz.w, horiz.y + horiz.d) });
    else if (vert) layers.push({ h: false, poly: rect(vert.x, vert.y, vert.x + vert.w, vert.y + vert.d) });
    const depth = (l: Layer) => l.poly.reduce((a, q) => a + q[0] + q[1], 0) / l.poly.length;
    layers.sort((a, b) => depth(a) - depth(b));
    const hBack: [number, number][] = [], vLeft: [number, number][] = [];
    if (horiz) { const a = horiz.x, b = horiz.x + horiz.w; if (vert && vb) { if (cx - hw > a) hBack.push([a, cx - hw]); if (b > cx + hw) hBack.push([cx + hw, b]); } else hBack.push([a, b]); }
    if (vert) { const a = vert.y, b = vert.y + vert.d; if (horiz && hl) { if (cy - hw > a) vLeft.push([a, cy - hw]); if (b > cy + hw) vLeft.push([cy + hw, b]); } else vLeft.push([a, b]); }
    const out: React.ReactElement[] = [];
    layers.forEach((L, i) => {
      const rc = L.h ? HR : VR, p = place(src, rc, false);
      const xs = L.poly.map((q) => q[0]), ys = L.poly.map((q) => q[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const clipTo = (spans: [number, number][], lo: number, hi: number, start: number, len: number) => spans.map(([a, b]) => [Math.max(a, lo), Math.min(b, hi)] as [number, number]).filter(([a, b]) => b - a > 0.5).map(([a, b]) => [(a - start) / len, (b - start) / len] as [number, number]);
      { const fi = p.floorImg(`${key}${i}f`, L.poly, { across: L.h, near: 0.1, far: 0.035 }, L.cut, i === 1); if (fi) out.push(fi); }
      // a turn, a tee or a crossing in a style with a striped floor: the corner square gets the plain floor colour over the seam
      if (horiz && vert && i === layers.length - 1 && STRIPED_FLOOR.has(rs)) {
        const fl0 = floorOf(src), tint = floorTint(src, [(fl0.left[0] + fl0.right[0]) / 2, (fl0.left[1] + fl0.right[1]) / 2], () => setFeet((n) => n + 1));
        if (tint) {
          const sq = ([[cx - hw + 5, cy - hw + 5], [cx + hw - 5, cy - hw + 5], [cx + hw - 5, cy + hw - 5], [cx - hw + 5, cy + hw - 5]] as [number, number][]).map(([x, y]) => S(x, y));
          const bx = Math.min(...sq.map((q) => q[0])) - 2, by = Math.min(...sq.map((q) => q[1])) - 2, bw = Math.max(...sq.map((q) => q[0])) - bx + 4, bh = Math.max(...sq.map((q) => q[1])) - by + 4;
          out.push(<svg key={`${key}tint`} className="em-bldg-deco" style={{ left: bx, top: by, filter: "blur(1.6px)" }} width={bw} height={bh} viewBox={`${bx} ${by} ${bw} ${bh}`} aria-hidden="true"><polygon points={pts(sq)} fill={tint} /></svg>);
        }
      }
      let lw: [number, number][] = [], rw: [number, number][] = [];
      if (L.h) {
        rw = clipTo(hBack, x0, x1, rc.x, rc.w);
        if (x0 === X0 && hl && !nbs.l) lw = [[0, 1]];
      } else {
        lw = clipTo(vLeft, y0, y1, rc.y, rc.d);
        if (y0 === Y0 && vb && !nbs.b) rw = [[(cx - hw - rc.x) / rc.w, (cx + hw - rc.x) / rc.w]];
      }
      const l = p.leftImg(`${key}${i}l`, lw), r = p.rightImg(`${key}${i}r`, rw);
      if (l) out.push(l);
      if (r) out.push(r);
    });
    return out;
  };
  /** A painted stairwell: the picture of its kind, put with its floor's back corner on the back corner of the stairwell's floor; a stairwell that opens to the back or the right is the mirror picture of one that opens to the left or front. */
  const stairPicture = (rs: string, rc: Rect, face: Face, shape: 'straight' | 'u', climbing: boolean, key: string): React.ReactElement => {
    // (a spiral's pictures are given out shifted by the style's turn, so its bottom and top steps lie on the side it is entered from)
    const turned: Face = shape === 'u' && W_STYLES.has(rs) && SPIRAL_TURN[rs] ? FACE_RING[(FACE_RING.indexOf(face) - SPIRAL_TURN[rs] + 8) % 4] : face;
    const swapped: Face = shape === 'u' && W_STYLES.has(rs) && SPIRAL_LOWER_SWAP.has(rs) ? (turned === 'r' ? 'f' : turned === 'f' ? 'r' : turned) : turned;
    // the bottom views: the upper-left stairwell shares the lower-left one's picture, and the upper-right the lower-right one's (the painted bottom steps lie on the lower edges)
    const pface: Face = shape === 'u' && climbing && W_STYLES.has(rs) && SPIRAL_LOWER_SWAP.has(rs) ? (SPIRAL_FLIP.has(rs) ? (turned === 'l' || turned === 'f' ? 'f' : 'r') : (turned === 'l' || turned === 'f' ? 'r' : 'f')) : swapped;
    // the tops: where the stair comes up in the LEFT corner (Nordic's), both left sides use that picture and both right sides its mirror
    const topFace: Face = CORNER_TOPS.has(rs) ? (turned === 'l' || turned === 'f' ? 'r' : 'f') : swapped;
    const handB = shape === 'u' && climbing ? SPIRAL_BOTTOM_BY_HAND[rs]?.[face] : undefined;
    const back = handB ? handB[0] === 'back' : pface === 'l' || pface === 'b', mirror = handB ? handB[1] : pface === 'b' || pface === 'f';
    if (shape === 'u' && !climbing && PAINTED_TOPS.has(rs)) {
      const handT = SPIRAL_TOP_BY_HAND[rs]?.[face];
      const tb = handT ? handT[0] === 'back' : topFace === 'l' || topFace === 'b', tm = handT ? handT[1] : topFace === 'b' || topFace === 'f';
      const g3 = STAIR_PIC.u, k3 = 1 / g3.s, [bx3, by3] = S(rc.x, rc.y);
      const topPic = <img key={key} className="em-bldg-img" src={`${BASE}house/${rs}/stair-${W_STYLES.has(rs) ? 'w' : 'u'}d-${tb ? 'back' : 'front'}.webp`} alt="" draggable={false}
        style={{ left: bx3 - g3.A[0], top: by3 - g3.A[1], transformOrigin: `${g3.A[0]}px ${g3.A[1]}px`, transform: `scale(${tm ? -k3 : k3}, ${k3})` }} />;
      // A painted picture often has only ONE back wall (see src/lib/stairWalls.ts, made by _tools/stair-wall-audit.mjs): on a bare edge the style's own wall is put, behind the stairwell, so both back walls always show like every other room
      { const bare = BARE_WALLS[rs]?.[`${W_STYLES.has(rs) ? 'wd' : 'ud'}-${tb ? 'back' : 'front'}`];
        const bl = !!bare && (tm ? bare.right : bare.left), br = !!bare && (tm ? bare.left : bare.right);   // (a mirrored picture has its walls the other way round)
        if (bl || br) { const hall = place(`${BASE}house/${rs}/hallway.webp`, { x: rc.x, y: rc.y, w: CELL, d: CELL }, false); return <Fragment key={key}>{bl && hall.leftImg(key + 'wl')}{br && hall.rightImg(key + 'wr')}{topPic}</Fragment>; } }
      return topPic;
    }
    if (shape === 'u' && !climbing) {
      // A U or W stairwell seen from the floor ABOVE. It is the very same stairwell as the one seen from below (the same camera), so its picture is made from that one: the floor above (the style's own floor, as in
      // the hallways) has a long opening in it, and what is seen through the opening is the picture of the stairwell from below, a floor lower and fading into the dark; the two walls are the style's own, and the
      // end where the stairs come up is left open, with a flat landing across it level with the floor.
      const g2 = STAIR_PIC.u, sg = g2.s, k2 = 1 / sg, WALLZ = 62, RIM = 6, LANDTOP = 28, FAR = 24;
      const pic = (x: number, y: number, z = 0): [number, number] => [g2.A[0] + (x - y) * KX * sg, g2.A[1] + (x + y) * KY * sg - z * sg];
      const x0 = back ? LANDTOP : RIM, x1 = back ? CELL - RIM : CELL - LANDTOP, y0 = RIM, y1 = CELL - RIM;
      const hole = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
      const toWorld = ([x, y]: number[]): [number, number] => (mirror ? [rc.x + y, rc.y + x] : [rc.x + x, rc.y + y]);
      const clip = 'polygon(' + hole.map(([x, y]) => pic(x, y, WALLZ).map((n) => n.toFixed(1) + 'px').join(' ')).join(', ') + ')';
      // the dark grows with the way down: clearest at the end where the stairs come up, nearly black at the far end
      const L = 1024 * Math.sin(Math.PI * 2 / 3) + 820 * Math.abs(Math.cos(Math.PI * 2 / 3));
      const tAt = (x: number): number => { const [px, py] = pic(x, CELL / 2, WALLZ); return L / 2 + (px - 512) * KX + (py - 410) * KY; };
      const nearX = back ? LANDTOP : CELL - LANDTOP, farX = back ? CELL - FAR : FAR;
      const stops = [[tAt(nearX), 1], [tAt(farX), 0.1]].sort((p, q) => p[0] - q[0]).map(([t, o]) => 'rgba(0,0,0,' + o + ') ' + t.toFixed(0) + 'px').join(', ');
      const mask = 'linear-gradient(120deg, ' + stops + ')';
      const [ax, ay] = S(rc.x, rc.y);
      const wp = hole.map((q) => toWorld(q));
      const pts2 = wp.map(([x, y]) => S(x, y));
      const bx = Math.min(...pts2.map((q) => q[0])) - 4, by = Math.min(...pts2.map((q) => q[1])) - 4;
      const bw = Math.max(...pts2.map((q) => q[0])) - bx + 8, bh = Math.max(...pts2.map((q) => q[1])) - by + 8;
      const hall = place(`${BASE}house/${rs}/hallway.webp`, { x: rc.x, y: rc.y, w: CELL, d: CELL }, false);
      const wallL = !(face === 'l'), wallR = !(face === 'b');
      return <Fragment key={key}>
        {hall.floorImg(key + 'f')}
        <svg key={key + 'h'} className="em-bldg-deco" style={{ left: bx, top: by }} width={bw} height={bh} viewBox={`${bx} ${by} ${bw} ${bh}`} aria-hidden="true">
          <polygon points={pts(pts2)} fill="#0a0908" />
        </svg>
        <img key={key + 's'} className="em-bldg-img" src={`${BASE}house/${rs}/stair-${W_STYLES.has(rs) ? 'w' : 'u'}-${back ? 'back' : 'front'}.webp`} alt="" draggable={false}
          style={{ left: ax - g2.A[0], top: ay - g2.A[1] + WALLZ, transformOrigin: `${g2.A[0]}px ${g2.A[1]}px`, transform: `scale(${mirror ? -k2 : k2}, ${k2})`, clipPath: clip, WebkitMaskImage: mask, maskImage: mask }} />
        {wallL && hall.leftImg(key + 'l')}
        {wallR && hall.rightImg(key + 'r')}
      </Fragment>;
    }
    const kind = shape === 'u' ? 'u' : 'corridor', g = STAIR_PIC[kind], k = 1 / g.s;
    // (a U or W stairwell is seen from below on the lower level, and from above, looking down into it, on the upper one: where that picture is painted)
    const name = shape === 'u' ? (W_STYLES.has(rs) ? 'w' : 'u') : climbing ? 'su' : 'sd';
    const [ax, ay] = S(rc.x, rc.y);
    const pic = <img key={key} className="em-bldg-img" src={`${BASE}house/${rs}/stair-${name}-${back ? 'back' : 'front'}.webp`} alt="" draggable={false}
      style={{ left: ax - g.A[0], top: ay - g.A[1], transformOrigin: `${g.A[0]}px ${g.A[1]}px`, transform: `scale(${mirror ? -k : k}, ${k})` }} />;
    // A painted bottom picture can have a bare back edge too (the "back" ones are painted open on the upper-left edge, the upper-right when turned about): the style's own wall is put there, behind the stairs
    if (shape === 'u' && climbing) {
      const bare = BARE_WALLS[rs]?.[`${W_STYLES.has(rs) ? 'w' : 'u'}-${back ? 'back' : 'front'}`];
      const bl = !!bare && (mirror ? bare.right : bare.left), br = !!bare && (mirror ? bare.left : bare.right);
      if (bl || br) { const hall = place(`${BASE}house/${rs}/hallway.webp`, { x: rc.x, y: rc.y, w: CELL, d: CELL }, false); return <Fragment key={key}>{bl && hall.leftImg(key + 'wl')}{br && hall.rightImg(key + 'wr')}{pic}</Fragment>; }
    }
    return pic;
  };
  const capOf = (rc: Rect): [number, number][] => {
    const z = WS * keep;
    return [S(rc.x, rc.y + rc.d, z), S(rc.x, rc.y, z), S(rc.x + rc.w, rc.y, z)];
  };

  /** The side a stairwell being tried opens onto: the one turned to, else the first that works, else the left. */
  const pextra = preview?.extra as { dir?: StairDir; shape?: StairShape; side?: Face | null; vertical?: boolean } | undefined;
  const ghostFace: Face | undefined = preview?.type === 'stairs' ? (pextra?.side ?? stairOptions(vault, level, preview.col, preview.row, pextra?.dir ?? 'down', pextra?.shape ?? 'straight')[0] ?? 'l') : undefined;
  const ghost = preview ? ({ type: preview.type, level, col: preview.col, row: preview.row, furniture: [], style, ...(pextra && (pextra as { vertical?: boolean }).vertical && roomDef(preview.type).slots > 1 ? { vertical: true } : {}), ...(preview.type === 'stairs' ? { face: ghostFace, ...(pextra?.shape === 'u' ? { shape: 'u' as const, entry: 0 as const } : {}) } : {}) } as VaultRoom) : null;
  /** Is there a room in that cell, counting the one being tried? (Asked from a cell, a stairwell counts only where it opens into that cell.) */
  const has2 = (lv: number, c: number, r2: number, fc?: number, fr?: number): boolean => {
    if (preview && lv === level && c === preview.col && r2 === preview.row) {
      if (preview.type === 'stairs' && fc !== undefined && ghostFace) { const oc = openCell({ type: 'stairs', level, col: c, row: r2, furniture: [], face: ghostFace } as VaultRoom); return !!oc && oc[0] === fc && oc[1] === fr; }
      return true;
    }
    return has(lv, c, r2, fc, fr);
  };
  const ghostArms = ghost ? armsOf(ghost, has2) : [];
  const scene: React.ReactElement[] = [];
  for (const { r, idx, arms } of order) {
    const type = r.type;
    const rc = arms[0];
    const parts: React.ReactElement[] = [];
    // (stepping through the styles the entrance hall can be changed to shows the hall in the style being looked at, as a room being placed shows in its style)
    const rs = type === 'entry' && entryPick ? entryPick : r.style ?? homeStyle;
    if (type === 'stairs') {
      // a stairwell is drawn the way WastelandMaps draws one (a corridor with a flight of steps, a pit where it goes down), in this style's colours
      const pal = stairPal(rs), face = r.face ?? 'l', up = stairDir(vault, r) === 'down'; // (the rules call a flight to the floor above "down"; where it climbs, the steps are seen going up)
      if (PAINTED_STAIRS.has(rs)) {
        // the doorways in the stairwell's own walls (where a room lies behind a wall), in the stairwell's style, set flat in the wall
        const sds = doorState(vault, r), sdoors = sds.links.filter((l) => l.free);
        const doorEls: React.ReactElement[] = [];
        if (sdoors.length) {
          const dsrc = `${BASE}house/${rs}/door.webp`, dm = doorMeasure(dsrc, () => setFeet((n) => n + 1)), Wh = WS * keep, hw = DOOR_W / 2;
          const all = sdoors.flatMap((l) => (l.side === 'L' ? [S(rc.x, l.pos - hw, -2), S(rc.x, l.pos + hw, Wh)] : [S(l.pos - hw, rc.y, -2), S(l.pos + hw, rc.y, Wh)]));
          const bx = Math.min(...all.map((q) => q[0])) - 8, by = Math.min(...all.map((q) => q[1])) - 8, bw = Math.max(...all.map((q) => q[0])) - bx + 16, bh = Math.max(...all.map((q) => q[1])) - by + 16;
          doorEls.push(
            <svg key={`sd${idx}`} className="em-bldg-deco" style={{ left: bx, top: by }} width={bw} height={bh} viewBox={`${bx} ${by} ${bw} ${bh}`} aria-hidden="true">
              {sdoors.map((l, i) => {
                const [ox, oy] = l.side === 'L' ? S(rc.x, l.pos) : S(l.pos, rc.y), ux = l.side === 'L' ? -KX : KX;
                const wallPt = (u: number, z: number): [number, number] => (l.side === 'L' ? S(rc.x, l.pos + u, z) : S(l.pos + u, rc.y, z));
                const clipId = `sdc${idx}-${i}`;
                return (
                  <g key={i}>
                    <defs><clipPath id={clipId}><polygon points={pts([wallPt(-hw, -1), wallPt(hw, -1), wallPt(hw, Wh), wallPt(-hw, Wh)])} /></clipPath></defs>
                    <g clipPath={`url(#${clipId})`}><image href={dsrc} x={-DOOR_W / 2} y={-DOOR_H + dm.gap * DOOR_H} width={DOOR_W} height={DOOR_H} preserveAspectRatio="xMidYMax meet" transform={`matrix(${ux} ${KY - dm.slope} 0 1 ${ox} ${oy})`} /></g>
                  </g>
                );
              })}
            </svg>,
          );
        }
        scene.push(<div key={`r${idx}`} className="em-bldg-room-g">{stairPicture(rs, rc, face, r.shape === 'u' ? 'u' : 'straight', up, `stairs${idx}`)}{doorEls}</div>);
        continue;
      }
      const xs = [rc.x, rc.x + rc.w], ys = [rc.y, rc.y + rc.d];
      const all = xs.flatMap((x) => ys.flatMap((y) => [S(x, y, -120), S(x, y, 125)]));
      const bx = Math.min(...all.map((q) => q[0])) - 12, by = Math.min(...all.map((q) => q[1])) - 12, bw = Math.max(...all.map((q) => q[0])) - bx + 24, bh = Math.max(...all.map((q) => q[1])) - by + 24;
      parts.push(
        <svg key={`stairs${idx}`} className="em-bldg-deco" style={{ left: bx, top: by }} width={bw} height={bh} viewBox={`${bx} ${by} ${bw} ${bh}`} aria-hidden="true">
          <StairDefs style={rs} />
          {r.shape === 'u' ? <UStairShell col={r.col} row={r.row} level={r.level} face={face} way={up ? 'up' : 'down'} entry={r.entry ?? 0} pal={pal} /> : <StairShell col={r.col} row={r.row} level={r.level} face={face} way={up ? 'up' : 'down'} pal={pal} />}
        </svg>,
      );
      scene.push(<div key={`r${idx}`} className="em-bldg-room-g">{parts}</div>);
      continue;
    }
    if (type === 'hallway') {
      // a hallway is a plain corridor in the style's own material: it has no doorway of its own, only the ones cut where a room joins it
      const lv = r.level, nb = { l: has2(lv, r.col - 1, r.row, r.col, r.row), r: has2(lv, r.col + 1, r.row, r.col, r.row), b: has2(lv, r.col, r.row - 1, r.col, r.row), f: has2(lv, r.col, r.row + 1, r.col, r.row) };
      parts.push(...hallParts(r.col, r.row, armsOf(r, has2), nb, rs, `hall${idx}-`));
    } else arms.forEach((arm, i) => parts.push(...art(type, arm, `a${idx}-${i}`, rs, !!r.vertical)));
    // the doorways: an opening in the wall where this room joins the one beside it, framed and lit in the style of the room whose wall it is cut in
    const ds = doorState(vault, r), doorsL = ds.links.filter((l) => l.side === 'L' && l.free).map((l) => l.pos), doorsR = ds.links.filter((l) => l.side === 'R' && l.free).map((l) => l.pos);
    const look = doorLook(rs);
    const DH = 46, DW = 19;
    const F = fitOf(r, rc);
    const doorAt = (wall: 'L' | 'R', pos: number) => {
      const to = (u: number, z: number): [number, number] => (wall === 'L' ? F(rc.x, pos + u, z) : F(pos + u, rc.y, z));
      return {
        outer: doorOutline(look.kind, DW + 3.5, DH + 4).map(([u, z]) => to(u, z)),
        inner: doorOutline(look.kind, DW - 1.2, DH - 2).map(([u, z]) => to(u, z + 0.5)),
        lit: doorOutline(look.kind, DW - 5, DH * 0.55).map(([u, z]) => to(u, z + 0.5)),
      };
    };
    const doors = [...doorsL.map((y) => ({ ...doorAt('L', y), wall: 'L' as const, pos: y })), ...doorsR.map((x) => ({ ...doorAt('R', x), wall: 'R' as const, pos: x }))];
    const caps = type === 'hallway' ? [] : arms.map(capOf);
    /** The middle of the cell a position falls in (where a hallway runs). */
    const r2Centre = (v: number): number => Math.floor(v / CELL) * CELL + CELL / 2;
    // the short passages: where a smaller room leaves black space between its wall and the next room's, a short corridor in this room's style runs from the doorway across the gap to the wall of the next room
    if (type !== 'hallway') {
      const pal = stairPal(rs), CW = 23, CH = Math.max(52, Math.min(keep * 0.55, 62));
      const links: { along: 'x' | 'y'; lo: number; hi: number; pos: number; /** The hallway's style, when it is a hallway on the other side. */ hall?: Style }[] = [];
      const joined = (o: VaultRoom | undefined, c: number, r2: number): o is VaultRoom => { if (!o) return false; if (o.type !== 'stairs') return true; const oc = openCell(o); return !!oc && oc[0] === c && oc[1] === r2; };
      const slotsN = roomDef(type).slots;
      for (let r2 = r.row; r2 < (r.vertical ? r.row + slotsN : r.row + 1); r2++) {
        const lft = at(r.col - 1, r2);
        if (joined(lft, r.col, r2)) { const l = armsOf(lft, has)[0]; if (rc.x - (l.x + l.w) > 2) links.push({ along: 'x', lo: l.x + l.w, hi: rc.x, hall: lft.type === 'hallway' ? (lft.style ?? homeStyle) as Style : undefined, pos: l.yc ?? (Math.max(rc.y, l.y) + Math.min(rc.y + rc.d, l.y + l.d)) / 2 }); }
      }
      for (let c = r.col; c < (r.vertical ? r.col + 1 : r.col + slotsN); c++) {
        const bk = at(c, r.row - 1); if (!joined(bk, c, r.row)) continue;
        const b = armsOf(bk, has)[0];
        if (rc.y - (b.y + b.d) > 2) links.push({ along: 'y', lo: b.y + b.d, hi: rc.y, hall: bk.type === 'hallway' ? (bk.style ?? homeStyle) as Style : undefined, pos: b.xc ?? (Math.max(rc.x, b.x, c * CELL) + Math.min(rc.x + rc.w, b.x + b.w, (c + 1) * CELL)) / 2 });
      }
      links.forEach((k, i) => {
        if (k.hall) {
          const ax = k.along === 'x', mid = r2Centre(k.pos), hw = HALL_W / 2;
          const hr: Rect = ax ? { x: k.hi - CELL, y: mid - hw, w: CELL, d: HALL_W } : { x: mid - hw, y: k.hi - CELL, w: HALL_W, d: CELL };
          const p = place(`${BASE}house/${k.hall}/hallway.webp`, hr, false);
          const poly: Pt[] = ax ? [[k.lo, mid - hw], [k.hi, mid - hw], [k.hi, mid + hw], [k.lo, mid + hw]] : [[mid - hw, k.lo], [mid + hw, k.lo], [mid + hw, k.hi], [mid - hw, k.hi]];
          const span: [number, number][] = [[(k.lo - (ax ? hr.x : hr.y)) / CELL, 1]];
          const floor = p.floorImg(`link${idx}-${i}f`, poly, { across: ax, near: 0.1, far: 0.035 });
          const wall = ax ? p.rightImg(`link${idx}-${i}w`, span) : p.leftImg(`link${idx}-${i}w`, span);
          parts.unshift(<Fragment key={`link${idx}-${i}`}>{floor}{wall}</Fragment>);
          return;
        }
        const X = (a: number, v: number): number => (k.along === 'x' ? a : k.pos + v), Y = (a: number, v: number): number => (k.along === 'x' ? k.pos + v : a);
        const q = (a: number, v: number, z: number) => S(X(a, v), Y(a, v), z);
        const all = [k.lo, k.hi].flatMap((a) => [-CW, CW].flatMap((v) => [q(a, v, -9), q(a, v, CH)]));
        const bx = Math.min(...all.map((p) => p[0])) - 6, by = Math.min(...all.map((p) => p[1])) - 6, bw = Math.max(...all.map((p) => p[0])) - bx + 12, bh = Math.max(...all.map((p) => p[1])) - by + 12;
        parts.unshift(
          <svg key={`link${idx}-${i}`} className="em-bldg-deco" style={{ left: bx, top: by }} width={bw} height={bh} viewBox={`${bx} ${by} ${bw} ${bh}`} aria-hidden="true">
            <StairDefs style={rs} />
            <polygon points={pts([q(k.lo, CW, 0), q(k.hi, CW, 0), q(k.hi, CW, -9), q(k.lo, CW, -9)])} fill={pal.slab} stroke={pal.ink} strokeWidth="1" strokeLinejoin="round" />
            <polygon points={pts([q(k.lo, -CW, 0), q(k.hi, -CW, 0), q(k.hi, CW, 0), q(k.lo, CW, 0)])} fill={pal.floor} stroke={pal.ink} strokeWidth="1.1" strokeLinejoin="round" />
            <polygon points={pts([q(k.lo, -CW, 0), q(k.hi, -CW, 0), q(k.hi, -CW, CH), q(k.lo, -CW, CH)])} fill={k.along === 'x' ? pal.faceR : pal.faceL} stroke={pal.dim} strokeWidth="0.8" strokeLinejoin="round" />
            <polygon points={pts([q(k.lo, -CW, 0), q(k.hi, -CW, 0), q(k.hi, -CW, 12), q(k.lo, -CW, 12)])} fill="rgba(0,0,0,0.34)" />
          </svg>,
        );
      });
    }
    // the grand door of the house: in the middle of the entrance hall's lower-left side (the side with no wall, where the house is entered from), standing on the floor line
    const entryDoor = type === 'entry' ? { at: [rc.x + rc.w / 2, rc.y + rc.d] as [number, number], w: ENTRY_DOOR_W, h: ENTRY_DOOR_H } : null;
    const entryPts: [number, number][] = entryDoor ? [S(entryDoor.at[0] - entryDoor.w / 2, entryDoor.at[1], -4), S(entryDoor.at[0] + entryDoor.w / 2, entryDoor.at[1], entryDoor.h)] : [];
    const allPts = [...caps.flat(), ...doors.flatMap((d) => d.outer), ...entryPts, ...(caps.length ? [] : [S(rc.x, rc.y), S(rc.x + rc.w, rc.y + rc.d)])];
    const bx = Math.min(...allPts.map((q) => q[0])) - 8, by = Math.min(...allPts.map((q) => q[1])) - 8;
    const bw = Math.max(...allPts.map((q) => q[0])) - bx + 16, bh = Math.max(...allPts.map((q) => q[1])) - by + 16;
    parts.push(
      <svg key={`d${idx}`} className="em-bldg-deco" style={{ left: bx, top: by }} width={bw} height={bh} viewBox={`${bx} ${by} ${bw} ${bh}`} aria-hidden="true">
        {caps.map((cp, i) => <polyline key={`c${i}`} points={pts(cp)} fill="none" stroke="#3a3128" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />)}
        {entryDoor && (() => { const [ox, oy] = S(entryDoor.at[0], entryDoor.at[1]); return <image href={`${BASE}house/${rs}/entrydoor.webp`} onError={(e) => { const im = e.currentTarget; if (!im.dataset.fb) { im.dataset.fb = '1'; im.setAttribute('href', `${BASE}house/nordic/entrydoor.webp`); } }} x={-entryDoor.w / 2} y={-entryDoor.h} width={entryDoor.w} height={entryDoor.h} preserveAspectRatio="xMidYMax meet" transform={`matrix(${KX} ${KY} 0 1 ${ox} ${oy})`} />; })()}
        {doors.map((d, i) => {
          // the style's own painted doorway, set flat in the wall where the rooms join (its foot on the floor line, its middle on the doorway's place); only the part inside the wall is shown
          const [ox, oy] = d.wall === 'L' ? F(rc.x, d.pos) : F(d.pos, rc.y);
          const ux = d.wall === 'L' ? -KX : KX, dsrc = `${BASE}house/${rs}/door.webp`, dm = doorMeasure(dsrc, () => setFeet((n) => n + 1));
          const Wh = WS * keep, hw = DOOR_W / 2;
          const wallPt = (u: number, z: number): [number, number] => (d.wall === 'L' ? F(rc.x, d.pos + u, z) : F(d.pos + u, rc.y, z));
          const clipId = `dc${idx}-${i}`;
          return (
            <g key={`o${i}`}>
              <defs><clipPath id={clipId}><polygon points={pts([wallPt(-hw, -1), wallPt(hw, -1), wallPt(hw, Wh), wallPt(-hw, Wh)])} /></clipPath></defs>
              <g clipPath={`url(#${clipId})`}>
                <image href={dsrc} x={-DOOR_W / 2} y={-DOOR_H + dm.gap * DOOR_H} width={DOOR_W} height={DOOR_H} preserveAspectRatio="xMidYMax meet" transform={`matrix(${ux} ${KY - dm.slope} 0 1 ${ox} ${oy})`} />
              </g>
            </g>
          );
        })}
      </svg>,
    );
    // the furniture: each piece where it stands in the room (a piece in hand is drawn where the finger has it)
    if (r.furniture.length || (placing && idx === focus)) {
      const w = rc.w, d = rc.d, k = KX * (w + d) / 2 / 400;
      const sm = SMALL.has(type);
      const mine = idx === focus ? placing : null;
      const items = [...r.furniture.filter((i) => !(mine && !mine.isNew && mine.item === i)), ...(mine ? [mine.item] : [])];
      const placed = items.map((item) => {
        // (a hallway's pieces stand in a row along it, against its back wall, unless the owner has put them somewhere)
        const hi = items.indexOf(item), hf = (hi + 1) / (items.length + 1);
        const p = mine && mine.item === item ? mine : type === 'hallway' && !r.put?.[item] ? (rc.w >= rc.d ? { u: hf, v: 0.3, swap: false } : { u: 0.3, v: hf, swap: false }) : spotOf(r, item);
        const [px, py] = S(rc.x + p.u * w, rc.y + p.v * d);
        return { item, p, px, py, held: !!mine && mine.item === item };
      }).sort((q, z) => q.py - z.py);
      const live = idx === focus && mode !== 'layout' && canMove && !placing;
      for (const { item, p, px, py, held } of placed) {
        const wd = (WIDTH[item] ?? 120) * (sm ? 0.88 : 1) * k * 1.06;
        const pic = `${BASE}house/${rs}/f/${item}.webp`, foot = Math.round(footOf(pic, () => setFeet((n) => n + 1)) * 1000) / 10;
        parts.push(
          <img key={`f${idx}-${item}-${settled}`} data-piece={item} className={'em-bldg-piece' + (held ? ' held' : '') + (live ? ' live' : '')} src={`${BASE}house/${rs}/f/${item}.webp`} onError={fallback} alt="" draggable={false}
            style={{ left: 0, top: 0, width: wd, transformOrigin: `50% ${foot}%`, willChange: held ? 'transform' : undefined, transform: `translate(${px}px, ${py - (held ? 15 : 0)}px) translate(-50%, -${foot}%) scaleY(${TALL[item] ?? 1})${p.swap ? ' scaleX(-1)' : ''}` }} />,
        );
      }
    }
    scene.push(<div key={`r${idx}`} className="em-bldg-room-g">{parts}</div>);
  }

  if (ghost) {
    const gx = preview?.extra as { dir?: StairDir; shape?: StairShape; side?: Face | null } | undefined;
    const gl = ghost.level;
    const gnb = { l: has2(gl, ghost.col - 1, ghost.row, ghost.col, ghost.row), r: has2(gl, ghost.col + 1, ghost.row, ghost.col, ghost.row), b: has2(gl, ghost.col, ghost.row - 1, ghost.col, ghost.row), f: has2(gl, ghost.col, ghost.row + 1, ghost.col, ghost.row) };
    if (ghost.type === 'hallway') {
      scene.push(<div key="ghost" className="em-bldg-room-g em-bldg-ghost">{hallParts(ghost.col, ghost.row, ghostArms, gnb, style, 'gh-hall')}</div>);
    } else if (ghost.type === 'stairs') {
      const pal = stairPal(style), face = ghostFace ?? 'l', rc = ghostArms[0], up = gx?.dir !== 'up';   // (a flight that goes up a floor is seen climbing)
      if (PAINTED_STAIRS.has(style)) { scene.push(<div key="ghost" className="em-bldg-room-g em-bldg-ghost">{stairPicture(style, rc, face, gx?.shape === 'u' ? 'u' : 'straight', up, 'gh-stairs')}</div>); } else {
      const xs = [rc.x, rc.x + rc.w], ys = [rc.y, rc.y + rc.d];
      const all = xs.flatMap((x) => ys.flatMap((y) => [S(x, y, -120), S(x, y, 125)]));
      const bx = Math.min(...all.map((q) => q[0])) - 12, by = Math.min(...all.map((q) => q[1])) - 12, bw = Math.max(...all.map((q) => q[0])) - bx + 24, bh = Math.max(...all.map((q) => q[1])) - by + 24;
      scene.push(<div key="ghost" className="em-bldg-room-g em-bldg-ghost"><svg className="em-bldg-deco" style={{ left: bx, top: by }} width={bw} height={bh} viewBox={`${bx} ${by} ${bw} ${bh}`} aria-hidden="true"><StairDefs style={style} />{gx?.shape === 'u' ? <UStairShell col={ghost.col} row={ghost.row} level={gl} face={face} way={up ? 'up' : 'down'} entry={0} pal={pal} /> : <StairShell col={ghost.col} row={ghost.row} level={gl} face={face} way={up ? 'up' : 'down'} pal={pal} />}</svg></div>);
      }
    } else scene.push(<div key="ghost" className="em-bldg-room-g em-bldg-ghost">{ghostArms.flatMap((arm, i) => art(ghost.type, arm, `gh-${i}`, style, !!ghost.vertical))}</div>);
  }

  // the place a piece in hand would fill, and the ticks beside it
  let footprint: React.ReactElement | null = null;
  let bar: { x: number; y: number } | null = null;
  if (placing && rc0) {
    const s = sideOf(placing.item, small) / 2;
    const corner = (u: number, v: number) => S(rc0.x + u * rc0.w, rc0.y + v * rc0.d);
    const ok = fits(placing);
    const quad = pts([corner(placing.u - s, placing.v - s), corner(placing.u + s, placing.v - s), corner(placing.u + s, placing.v + s), corner(placing.u - s, placing.v + s)]);
    // the shadow on the floor is the place the piece will take; the piece itself hovers a little above it
    footprint = <g><defs><filter id="em-fpblur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.4" /></filter></defs><polygon points={quad} fill={ok ? 'rgba(0,0,0,0.5)' : 'rgba(120,20,16,0.55)'} filter="url(#em-fpblur)" /><polygon points={quad} fill="none" stroke={ok ? 'rgba(127,224,160,0.5)' : 'rgba(240,128,112,0.75)'} strokeWidth="1" strokeDasharray="3 5" /></g>;
    const [bx, by] = corner(placing.u, placing.v);
    const c = cam.current;
    if (c) bar = { x: size.w / 2 + (bx - c.cx) * c.k, y: size.h / 2 + c.oy + (by - c.cy) * c.k };
  }
  const okNow = placing ? fits(placing) : false;
  // the places to build are shown at the middle view only (a room tapped, its menu open): not on the whole floor, and not close up
  const showCells = mode === 'mid' && !placing;
  const pad = 80;
  const hb = { x: world.x0 - pad, y: world.y0 - pad, w: world.w + 2 * pad, h: world.h + 2 * pad };

  /** Would a doorway cut by the room being tried (in the wall of a room that has furniture, beside it) run into a piece? */
  const doorwayObstructed = (): boolean => {
    if (!preview || preview.type === 'stairs' || !ghost) return false;
    // the room is allowed so long as it can be reached from the entrance hall through a doorway that is open: where a piece of furniture stands in the way, that wall simply gets no doorway
    return !houseHolds({ ...vault, rooms: [...vault.rooms, ghost as VaultRoom] });
  };
  /** Why the stairwell being tried cannot be set down the way it faces (null when it can, and for anything that is not a stairwell). */
  const stairNo = preview?.type === 'stairs' ? whyNotBuild(decon ? vault : { ...vault, legacy: true }, 'stairs', level, preview.col, preview.row, pextra?.dir, pextra?.shape, ghostFace) : null;
  /** Turns the stairwell a quarter, to the next side whether or not it works there (the check stays subdued until it is turned to a side where it does). */
  /** Why the room being tried cannot be built the way it lies (a room of two slots may be turned). */
  const roomNo = preview && preview.type !== 'stairs' ? whyNotBuild(decon ? vault : { ...vault, legacy: true }, preview.type, level, preview.col, preview.row, undefined, undefined, undefined, !!pextra?.vertical) : null;
  const turnRoom = () => {
    if (!preview) return;
    const cellAt = (preview.extra as { cell?: [number, number] }).cell ?? [preview.col, preview.row];
    const list = placementsOf(cellAt[0], cellAt[1]), probe = decon ? vault : { ...vault, legacy: true };
    const at0 = Math.max(0, list.findIndex((p) => p.col === preview.col && p.row === preview.row && p.vertical === !!pextra?.vertical));
    const rest = [1, 2, 3].map((k) => list[(at0 + k) % 4]);
    const next = rest.find((p) => whyNotBuild(probe, preview.type, level, p.col, p.row, undefined, undefined, undefined, p.vertical) === null) ?? rest[0];
    setPreview({ ...preview, col: next.col, row: next.row, extra: { ...preview.extra, vertical: next.vertical } });
  };
  const turnStairs = () => {
    if (!preview) return;
    const order: Face[] = ['l', 'b', 'r', 'f'], at0 = order.indexOf(ghostFace ?? 'l');
    setPreview({ ...preview, extra: { ...preview.extra, side: order[(at0 + 1) % 4] } });
  };
  const whyNo = focus !== null ? (whyNotDemolish(vault, focus) ?? (() => { const rm = vault.rooms[focus]; if (!rm) return null; const gone = [rm, ...twinsOf(vault, rm)]; return houseHolds({ ...vault, rooms: vault.rooms.filter((r) => !gone.includes(r)) }) ? null : 'Connecting rooms must be destroyed first: other rooms can only be reached through the doorways of this one'; })()) : null;
  const sheetOpen = mode === 'mid' && !!room && !placing && !cell;

  return (
    <div className="em-house-body em-scene-body">
      {(canUp || canDown || level > 0) && (
        <div className="em-floorbar" role="group" aria-label="Floors">
          {canDown ? <button type="button" className="em-lv" onClick={() => setLevel(level - 1)} aria-label="Down one floor">▼</button> : <span className="em-lv-gap" />}
          <span>{level === 0 ? 'GROUND FLOOR' : `${level + 1}${['', '', 'ND', 'RD'][level + 1] ?? 'TH'} STOREY`}<i>OF {LEVELS}</i></span>
          {canUp ? <button type="button" className="em-lv" onClick={() => setLevel(level + 1)} aria-label="Up one floor">▲</button> : <span className="em-lv-gap" />}
        </div>
      )}
      <div className="em-bldg" ref={wrap} onContextMenu={(e) => e.preventDefault()} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onClick={blank} onWheel={(e) => { if (freeZoom() && cam.current) zoomTo(cam.current.k * Math.exp(-e.deltaY * 0.0015)); }}>
        <div className="em-bldg-in" ref={layer}>
          {showCells && (
            <svg className="em-bldg-hit em-bldg-cells" style={{ left: hb.x, top: hb.y }} width={hb.w} height={hb.h} viewBox={`${hb.x} ${hb.y} ${hb.w} ${hb.h}`}>
            {showCells && buildable.map((c) => {
              const on = !!cell && cell.col === c.col && cell.row === c.row;
              const m = 14, rc = { x: c.col * CELL + m, y: c.row * CELL + m, w: CELL - 2 * m, d: CELL - 2 * m };
              const [mx, my] = S(rc.x + rc.w / 2, rc.y + rc.d / 2);
              return (
                <g key={`b${c.col},${c.row}`} className={'em-bldg-free' + (on ? ' on' : '')} onClick={(e) => { e.stopPropagation(); if (dragged.current) { dragged.current = false; return; } if (!placingRef.current) setCell({ col: c.col, row: c.row }); }} role="button" aria-label="Build a room here">
                  <polygon points={pts([S(rc.x, rc.y), S(rc.x + rc.w, rc.y), S(rc.x + rc.w, rc.y + rc.d), S(rc.x, rc.y + rc.d)])} />
                  <g transform={`translate(${mx} ${my}) scale(0.092) translate(-484 -481)`} className="em-dig"><path d={DIG_PATH} /></g>
                </g>
              );
            })}
            </svg>
          )}
          {scene}
          <WardLayer vault={vault} level={level} has={has} toPx={S} boxesOf={(rm) => { const rc = armsOf(rm, has)[0]; const small = SMALL.has(rm.type); return rm.type === 'hallway' || rm.type === 'stairs' ? [] : rm.furniture.map((item) => { const p = spotOf(rm, item); const sd = sideOf(item, small) / 2; return { id: slotOf(item), box: { x: rc.x + (p.u - sd) * rc.w, y: rc.y + (p.v - sd) * rc.d, w: 2 * sd * rc.w, d: 2 * sd * rc.d } }; }); }} />
          <svg className="em-bldg-hit" style={{ left: hb.x, top: hb.y }} width={hb.w} height={hb.h} viewBox={`${hb.x} ${hb.y} ${hb.w} ${hb.h}`}>
            {shaped.map(({ r, idx, arms }) => arms.map((rc, i) => (
              <polygon key={`h${idx}-${i}`} className="em-bldg-room" points={pts((() => { const F = fitOf(r, rc); return [F(rc.x, rc.y), F(rc.x + rc.w, rc.y), F(rc.x + rc.w, rc.y + rc.d), F(rc.x, rc.y + rc.d)]; })())} onClick={(e) => { e.stopPropagation(); tapRoom(idx); }}><title>{roomDef(r.type).name}</title></polygon>
            )))}
            {footprint}
          </svg>
        </div>
        {placing && bar && (
          <div className="em-placebar" style={{ left: Math.min(size.w - 90, Math.max(90, bar.x)), top: Math.min(size.h - 50, bar.y + 22) }} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
            <button type="button" className="em-placebar-x" onClick={cancel} disabled={busy} aria-label="Cancel: nothing is spent" title="Cancel (nothing is spent)">×</button>
            <button type="button" className="em-placebar-turn" onClick={() => setPlacing({ ...placing, swap: !placing.swap })} disabled={busy} aria-label="Turn it" title="Turn it">⟳</button>
            <button type="button" className={`em-placebar-ok${okNow ? '' : ' blocked'}`} onClick={() => void confirm()} disabled={busy} aria-label="Set it down" title="Set it down">✓</button>
            {busy && <span className="em-busybar" role="progressbar" aria-label="Setting it down"><i /></span>}
          </div>
        )}
        {say && placing && <p className="em-bldg-say">{say}</p>}
        {preview && !plans && (
          <div className="em-previewbar" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
            <b>{roomDef(preview.type).name.toUpperCase()} · {style.toUpperCase()}</b>
            {styleNode}
            {busy && <div className="em-buildbar" role="progressbar" aria-label="Building"><i /></div>}
            {(stairNo || roomNo || pNote) && <small className="em-fine">{(stairNo || roomNo || pNote || '').toUpperCase()}</small>}
            <div>
              <button type="button" className="em-placebar-x" onClick={() => setPreview(null)} aria-label="Cancel: nothing is spent">×</button>
              {roomDef(preview.type).slots > 1 && <button type="button" className="em-placebar-turn" onClick={turnRoom} disabled={busy} aria-label="Turn the room" title="Turn it a quarter">⟳</button>}
              {preview.type === 'stairs' && <button type="button" className="em-placebar-turn" onClick={turnStairs} disabled={busy} aria-label="Turn the stairwell" title="Turn it to the next side">⟳</button>}
              <button type="button" className={'em-placebar-ok' + (ownsStyle ? '' : ' em-buy') + (stairNo || roomNo ? ' blocked' : '')} disabled={busy || !!stairNo || !!roomNo} onClick={async () => { if (!ownsStyle) { setPlans(true); return; } if (doorwayObstructed()) { setPNote('The new doorway is obstructed, clear furnishings so that construction may resume'); return; } await ask(buildRecipe(vault, preview.type), async (pay) => { justBuilt.current = { level, col: preview.col, row: preview.row }; const ok = await act({ action: 'build', type: preview.type, level, col: preview.col, row: preview.row, style, ...(pay ? { payShort: true } : {}), ...preview.extra }); if (ok) setPreview(null); else justBuilt.current = null; return ok; }); }} aria-label={ownsStyle ? 'Set it: build the room' : 'Buy the plans of this style for 400 septims'}>{ownsStyle ? '✓' : <><Coin size={20} />400</>}</button>
            </div>
          </div>
        )}
        {ex && (() => {
          const short = shortOf(ex.cost as Record<string, number>, loot);
          const price = short.reduce((n, x) => n + x.n, 0) * 400;
          return (
            <div className="em-previewbar em-plansask" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
              <b>EXCHANGE {price.toLocaleString('en-US')} SEPTIMS FOR {short.map((x) => `${x.n} ${(LOOT.find((l) => l.id === x.id)?.name ?? x.id).toUpperCase()}`).join(', ')}?</b>
              <small>You hold {septims.toLocaleString('en-US')} septims. Each missing piece costs 400.</small>
              <div>
                <button type="button" className="em-btn em-btn-ghost" onClick={() => setEx(null)}>NOT NOW</button>
                <button type="button" className="em-btn" disabled={busy || septims < price} onClick={async () => { const run = ex.run; setEx(null); await run(true); }}>{septims < price ? 'NEED ' + price.toLocaleString('en-US') + ' SEPTIMS' : 'EXCHANGE'}</button>
              </div>
            </div>
          );
        })()}
        {preview && plans && (
          <div className="em-previewbar em-plansask" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
            <b>PURCHASE {style.toUpperCase()} BUILDING PLANS?</b>
            <div className="em-price"><Coin size={30} /><b>400</b></div>
            <small>Once: every room you build can then be in this style. You hold {septims.toLocaleString('en-US')} septims.</small>
            <div>
              <button type="button" className="em-btn em-btn-ghost" onClick={() => setPlans(false)}>NOT NOW</button>
              <button type="button" className="em-btn" disabled={busy || septims < 400} onClick={async () => { await onBuyStyle(style); setPlans(false); }}>{septims < 400 ? 'NEED 400 SEPTIMS' : 'PURCHASE'}</button>
            </div>
          </div>
        )}
        {mode === 'layout' && <p className="em-bldg-hint">Tap a room to go in.</p>}
        {sheetOpen && room && focus !== null && (
          <div className="em-bldg-menu" style={{ height: sheetH }} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
            <div className="em-bldg-menu-head"><b>{roomDef(room.type).name.toUpperCase()}</b><button type="button" className="em-card-x" onClick={() => setMode('close')} aria-label="Close the menu">×</button></div>
            <div className="em-bldg-menu-body">
              <div className="em-build-scroll">
              <ul className="em-build-list">
                {pieces(room).map((f) => {
                  const placedItem = room.furniture.find((x) => slotOf(x) === f.id);
                  const have = !!placedItem;
                  const makeItem = f.id === 'instrument' ? inst : f.id;
                  const recipe = furnishRecipe(vault, focus, makeItem);
                  const full = room.type === 'hallway' && room.furniture.length >= 1;
                  const name = placedItem && f.id === 'instrument' ? INSTRUMENT_NAMES[placedItem] ?? f.name : f.name;
                  return (
                    <li key={f.id} className={have ? 'em-shop-owned' : ''}>
                      <div className="em-build-text">
                        <b>{name.toUpperCase()}</b>
                        <small>{have ? 'IN THE ROOM' : full ? 'A HALLWAY HOLDS ONE PIECE' : describe(recipe)}</small>
                        {!have && f.id === 'instrument' && (
                          <div className="em-seg em-inst">{INSTRUMENTS.map((k) => <button key={k} type="button" className={inst === k ? 'on' : ''} onClick={() => setInst(k)}>{INSTRUMENT_NAMES[k].toUpperCase()}</button>)}</div>
                        )}
                      </div>
                      <img className="em-build-thumb" src={`${BASE}house/${room.style ?? homeStyle}/f/${makeItem}.webp`} onError={fallback} alt="" draggable={false} />
                      {!have && (
                        room.type === 'hallway'
                          ? <button type="button" className="em-btn" disabled={busy || full} onClick={() => void ask(recipe, (pay) => act({ action: 'furnish', room: focus, item: makeItem, ...(pay ? { payShort: true } : {}) }))}>CRAFT</button>
                          : <button type="button" className="em-btn" disabled={busy || full || !!placing} onClick={() => startNew(makeItem)}>CRAFT</button>
                      )}
                    </li>
                  );
                })}
              </ul>
              {room.type === 'entry' && (() => {
                const cur = (room.style ?? homeStyle) as Style, pick = (entryPick ?? cur) as Style, same = pick === cur, rec = entryStyleRecipe(vault, pick);
                const stepEntry = (d: number) => { const i = STYLE_LIST.findIndex(([id]) => id === pick); setEntryPick(STYLE_LIST[(i + d + STYLE_LIST.length) % STYLE_LIST.length][0]); };
                const change = async () => {
                  if (!owns(pick)) { if (septims < 400) return; if (!(await onBuyStyle(pick))) return; }
                  void ask(rec, async (pay) => { const ok = await act({ action: 'entry_style', style: pick, ...(pay ? { payShort: true } : {}) }); if (ok) setEntryPick(null); return ok; });
                };
                return (
                  <div className="em-entrystyle">
                    <div className="em-stylebar" role="group" aria-label="Style of the entrance hall"><span className="em-stylelabel">STYLE:</span><button type="button" className={'em-stylebox' + (owns(pick) ? '' : ' locked')} onClick={() => setEntryPick(pick)} title="The style of the entrance hall">{STYLE_LIST.find(([id]) => id === pick)?.[1] ?? ''}{owns(pick) ? '' : <small>🔒 400</small>}</button><div className="em-stylemenu-arrows"><button type="button" aria-label="Previous style" onClick={() => stepEntry(-1)}>▲</button><button type="button" aria-label="Next style" onClick={() => stepEntry(1)}>▼</button></div></div>
                    {same ? <small className="em-fine">THE ENTRANCE HALL IS IN THIS STYLE.</small> : <>
                      <small className="em-fine">CHANGE ENTRANCE HALL STYLE? {describe(rec)}.</small>
                      <button type="button" className="em-btn" disabled={busy} onClick={() => void change()}>{owns(pick) ? 'CHANGE THE STYLE' : 'BUY THE STYLE (400) AND CHANGE'}</button>
                    </>}
                  </div>
                );
              })()}
              </div>
              {room.type !== 'entry' && (
                <div className="em-house-demolish">
                  <button type="button" className="em-btn em-btn-ghost em-danger" disabled={!!whyNo || busy} title={whyNo ?? ''} onClick={() => setSure(true)}>{whyNo ? `CANNOT TEAR DOWN: ${whyNo.toUpperCase()}` : 'TEAR THIS ROOM DOWN'}</button>
                </div>
              )}
            </div>
          </div>
        )}
        {sure && mode === 'mid' && room && focus !== null && (
          <div className="em-bldg-confirm" style={{ top: Math.max(100, (size.h - sheetH) / 2) }} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
            <b>TEAR DOWN THE {roomDef(room.type).name.toUpperCase()}?</b>
            <p className="em-fine">Half of what it cost comes back, picked at random. The furniture goes with it.</p>
            <div className="em-card-buttons">
              <button type="button" className="em-btn em-danger" disabled={busy} onClick={async () => { const ok = await act({ action: 'demolish', room: focus }); if (ok) { setMode('layout'); setFocus(null); } setSure(false); }}>TEAR IT DOWN</button>
              <button type="button" className="em-btn em-btn-ghost" onClick={() => setSure(false)}>KEEP IT</button>
            </div>
          </div>
        )}
        {cell && (
          <div className="em-bldg-modal" style={{ height: sheetH }} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
            <BuildSheet styleNode={styleNode} onPreview={(type, extra, at2) => { setPreview({ type, col: at2?.col ?? cell!.col, row: at2?.row ?? cell!.row, extra: { ...extra, cell: [cell!.col, cell!.row], ...(at2?.vertical ? { vertical: true } : {}) } }); setCell(null); setMode('close'); }} style={style} ownsStyle={ownsStyle} vault={vault} level={level} cell={cell} loot={loot} busy={busy} act={act} done={() => setCell(null)} toHearth={entryIdx >= 0 ? () => { setCell(null); setFocus(entryIdx); setMode('mid'); } : undefined} />
          </div>
        )}
      </div>
    </div>
  );
}

/** The order the rooms are offered in: the ways through first, then the rooms of a home, the two-slot halls last. */
/** The painted doorway in the wall, in world units: the most it may fill (its own shape is kept). */
const DOOR_W = 56, DOOR_H = 58;
/** The grand entrance door of the house: a little bigger than a doorway between rooms. */
const ENTRY_DOOR_W = 70, ENTRY_DOOR_H = 70;
const BUILD_ORDER = ['stairs', 'hallway', 'bedroom', 'living', 'dining', 'kitchen', 'bathroom', 'laundry', 'study', 'garden', 'game', 'entertainment', 'workshop'];
function BuildSheet({ styleNode, onPreview, vault, level, cell, loot, busy, done, toHearth }: { styleNode: React.ReactNode; onPreview: (type: RoomType, extra: Record<string, unknown>, at?: { col: number; row: number; vertical: boolean }) => void; style: string; ownsStyle: boolean; toHearth?: () => void; vault: VaultHome; level: number; cell: { col: number; row: number }; loot: Record<string, number>; busy: boolean; act: (b: Record<string, unknown>) => Promise<boolean>; done: () => void }) {
  const [, setDir] = useState<StairDir>(level + 1 < LEVELS ? 'down' : 'up');
  const [shape, setShape] = useState<StairShape>('straight');
  // a stairwell is asked for in steps, the way WastelandMaps asks: which kind (straight or U-shaped) and which way it goes (the side its open end is on is turned to on the preview)
  const [step, setStep] = useState<null | 'shape' | 'dir'>(null);
  const stairWhy = (d: StairDir, sh: StairShape): string | null => whyNotBuild(vault, 'stairs', level, cell.col, cell.row, d, sh);
  const goes = (d: StairDir, sh: StairShape, sd: Face | null) => onPreview('stairs', { dir: d, shape: sh, side: sd });
  if (step) {
    const shapeWhy = (sh: StairShape): string | null => (stairWhy('down', sh) === null || stairWhy('up', sh) === null ? null : stairWhy('down', sh));
    return (
      <div className="em-sheet" role="dialog" aria-label="Build a stairwell">
        <button type="button" className="em-card-x" onClick={done} aria-label="Close">×</button>
        {step === 'shape' && (
          <>
            <h3>WHICH KIND OF STAIRWELL?</h3>
            <p className="em-fine">A STRAIGHT ONE IS A SINGLE FLIGHT. A SPIRAL ONE WINDS UP AROUND ITS COLUMN AND RETURNS YOU IN THE DIRECTION WHENCE YOU CAME. AT THE VERY EDGE OF THE HOUSE IT HAS TO BE A SPIRAL.</p>
            <ul className="em-build-list">
              {([['straight', 'STRAIGHT', 'ONE FLIGHT, ONE CELL'], ['u', 'SPIRAL', 'RETURNS YOU WHENCE YOU CAME']] as const).map(([id, name, note]) => { const why = shapeWhy(id); return (
                <li key={id}><div><b>{name}</b><small>{why ?? note}</small></div><button type="button" className="em-btn" disabled={!!why} onClick={() => { setShape(id); setStep('dir'); }}>CHOOSE</button></li>
              ); })}
            </ul>
            <div className="em-card-buttons"><button type="button" className="em-btn em-btn-ghost" onClick={() => setStep(null)}>BACK</button></div>
          </>
        )}
        {step === 'dir' && (
          <>
            <h3>WHICH WAY DOES IT GO?</h3>
            <p className="em-fine">A STAIRWELL MAKES ITS OTHER END ON THE FLOOR IT GOES TO. TO CHANGE YOUR MIND LATER, YOU HAVE TO DEMOLISH IT.</p>
            <ul className="em-build-list">
              {([['down', 'UP A FLOOR', level + 1], ['up', 'DOWN A FLOOR', level - 1]] as const).map(([d, name, to]) => { const why = stairWhy(d, shape); return (
                <li key={d}><div><b>{name}</b><small>{why ?? `TO FLOOR ${to + 1}`}</small></div><button type="button" className="em-btn" disabled={!!why} onClick={() => { setDir(d); const fs2 = stairOptions(vault, level, cell.col, cell.row, d, shape); goes(d, shape, fs2[0] ?? null); }}>BUILD</button></li>
              ); })}
            </ul>
            <div className="em-card-buttons"><button type="button" className="em-btn em-btn-ghost" onClick={() => setStep('shape')}>BACK</button></div>
          </>
        )}
      </div>
    );
  }
  return (
    <div className="em-sheet" role="dialog" aria-label="Build a room">
      <button type="button" className="em-card-x" onClick={done} aria-label="Close">×</button>
      <h3>BUILD HERE</h3>
      {styleNode}
      {!hasDecon(vault) && (
        <div className="em-house-banner">
          <b>THE HEARTHSTONE IS NOT LIT.</b> The house will not let you build until it is: make the Hearthstone in the entrance hall first.
          {toHearth && <button type="button" className="em-btn" onClick={toHearth}>GO TO THE ENTRANCE HALL</button>}
        </div>
      )}
      <ul className="em-build-list">
        {[...ROOM_DEFS.filter((d) => d.buildable !== false)].sort((p, q) => BUILD_ORDER.indexOf(p.id) - BUILD_ORDER.indexOf(q.id)).map((d) => {
          const stairs = d.id === 'stairs';
          const why = stairs ? (['straight', 'u'] as StairShape[]).some((sh) => (['down', 'up'] as StairDir[]).some((dr) => stairWhy(dr, sh) === null)) ? null : stairWhy('down', 'straight') : (() => { const h = whyNotBuild(vault, d.id, level, cell.col, cell.row); if (d.slots < 2) return h; return bestPlacement(vault, d.id, level, cell.col, cell.row) ? null : h; })();
          const recipe = buildRecipe(vault, d.id);
          const affordable = canPay(recipe, loot);
          return (
            <li key={d.id}>
              <div><b>{d.name.toUpperCase()}</b><small>{d.slots > 1 ? `${d.slots} SLOTS · ` : ''}{why ? why : describe(recipe)}</small></div>
              <button type="button" className="em-btn" disabled={!!why || !affordable || busy} title={why ?? (affordable ? '' : 'Not enough loot')}
                onClick={() => (stairs ? (setShape('straight'), setStep('shape')) : onPreview(d.id, {}, d.slots > 1 ? bestPlacement(vault, d.id, level, cell.col, cell.row) : undefined))}>
                {why ? '—' : stairs ? 'BUILD' : 'PREVIEW'}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The house with a made-up bag of loot and no server (dev page: ?housetest). */
/** (development: ?housetest&seedhouse) a house with hallways, rooms and a stairwell already built, to look at. */
function seedHouse(now: number): VaultHome {
  let v = newVault(now, 424242);
  const take = (r: { ok: boolean; vault?: VaultHome }) => { if (r.ok && r.vault) v = r.vault; };
  take(applyFurnish(checkIn(v, now), 0, 'decon', now, undefined));
  const b = (type: RoomType, col: number, row: number, side?: Face) => take(applyBuild(checkIn(v, now), type, 0, col, row, now, 'down', 'straight', side));
  const { col: ec, row: er } = ENTRY_AT;
  const q = new URLSearchParams(window.location.search).get('seedhouse');
  if (q === '13') { b('hallway', ec + 1, er); b('bathroom', ec + 2, er); b('hallway', ec, er - 1); b('laundry', ec, er - 2); v.rooms.forEach((r) => { r.style = r.type === 'hallway' ? 'nordic' : 'orcish'; }); return v; }
  if (q === '11' || q === '12') {
    // hallways that turn in an L between two rooms, one of each of the four turns (11: two of them, 12: the other two); the halls orcish and the rooms telvanni, so a wall of the wrong style shows
    if (q === '11') { b('hallway', ec + 1, er); b('hallway', ec + 2, er); b('hallway', ec + 2, er - 1); b('living', ec + 2, er - 2); b('hallway', ec, er - 1); b('hallway', ec, er - 2); b('hallway', ec - 1, er - 2); b('living', ec - 2, er - 2); }
    else { b('hallway', ec - 1, er); b('hallway', ec - 2, er); b('hallway', ec - 2, er + 1); b('living', ec - 2, er + 2); b('living', ec + 1, er); b('hallway', ec + 2, er); b('hallway', ec + 3, er); b('hallway', ec + 3, er + 1); b('living', ec + 3, er + 2); }
    v.rooms.forEach((r) => { r.style = r.type === 'hallway' ? 'orcish' : 'telvanni'; });
    return v;
  }
  if (new URLSearchParams(window.location.search).get('seedhouse') === '10') {
    // a room with a CORRIDOR stairwell built off each of its free sides (the back, the right and the front), to see which way each one is drawn
    b('living', ec + 1, er);
    take(applyBuild(checkIn(v, now), 'stairs', 0, ec + 1, er - 1, now, 'down', 'straight', 'f'));
    take(applyBuild(checkIn(v, now), 'stairs', 0, ec + 2, er, now, 'down', 'straight', 'l'));
    take(applyBuild(checkIn(v, now), 'stairs', 0, ec + 1, er + 1, now, 'down', 'straight', 'b'));
    return v;
  }
  if (new URLSearchParams(window.location.search).get('seedhouse') === '9') {
    // a spiral stairwell opening onto a room, with a BEDROOM behind its wall and another beside it (the doorways into the stairwell's own walls, from rooms)
    b('bedroom', ec + 1, er); b('bedroom', ec, er + 1); b('hallway', ec + 2, er); b('living', ec + 2, er + 1);
    take(applyBuild(checkIn(v, now), 'stairs', 0, ec + 1, er + 1, now, 'down', 'u', 'r'));
    return v;
  }
  if (new URLSearchParams(window.location.search).get('seedhouse') === '8') {
    // a spiral stairwell opening onto a room, with a hallway behind its wall and one beside it (to see the doorways in its walls)
    b('hallway', ec + 1, er); b('hallway', ec + 2, er); b('living', ec + 2, er + 1); b('hallway', ec, er + 1);
    take(applyBuild(checkIn(v, now), 'stairs', 0, ec + 1, er + 1, now, 'down', 'u', 'r'));
    return v;
  }
  if (new URLSearchParams(window.location.search).get('seedhouse') === '7') {
    // a hall with a spiral stairwell built onto each of its four sides (to see which picture each side gets)
    b('hallway', ec + 1, er); b('hallway', ec + 2, er); b('hallway', ec + 2, er + 1); b('living', ec + 2, er + 2); b('hallway', ec + 1, er + 2); b('hallway', ec + 3, er + 2);
    for (const [dc, dr, side] of [[0, 1, 'r'], [1, 0, 'f'], [-1, 0, 'l'], [0, -1, 'b']] as const) { void dc; void dr; void side; }
    const tryStair = (col: number, row: number, face: Face) => take(applyBuild(checkIn(v, now), 'stairs', 0, col, row, now, 'down', 'u', face));
    tryStair(ec + 4, er + 2, 'l'); tryStair(ec + 2, er + 3, 'b'); tryStair(ec, er + 2, 'r'); tryStair(ec + 2, er + 4, 'f');
    return v;
  }
  if (new URLSearchParams(window.location.search).get('seedhouse') === '2') {
    // hallways joined every way: a straight run, a tee, a crossing and an elbow
    b('hallway', ec + 1, er); b('hallway', ec + 2, er); b('hallway', ec + 3, er); b('hallway', ec + 2, er + 1); b('hallway', ec + 2, er + 2); b('hallway', ec + 3, er + 2); b('hallway', ec + 2, er - 1); b('living', ec + 4, er);
    return v;
  }
  if (new URLSearchParams(window.location.search).get('seedhouse') === '3') {
    // small rooms (bathhouse, washhouse) set against bigger ones with no hallway between: the doorways get short passages across the gap
    b('bathroom', ec + 1, er); b('living', ec + 2, er); b('laundry', ec + 2, er - 1); b('bedroom', ec + 1, er - 1); b('bathroom', ec + 3, er);
    return v;
  }
  if (new URLSearchParams(window.location.search).get('seedhouse') === '5') {
    // two stairwells (a corridor opening to the right and a U-shaped one opening to the left) on either side of a great hall, to look at their pictures
    b('living', ec + 2, er + 1); b('hallway', ec + 1, er); b('hallway', ec + 2, er); b('hallway', ec + 2, er);
    take(applyBuild(checkIn(v, now), 'stairs', 0, ec + 1, er + 1, now, 'down', 'straight', 'r'));
    take(applyBuild(checkIn(v, now), 'stairs', 0, ec + 3, er + 1, now, 'down', 'u', 'l'));
    return v;
  }
  if (new URLSearchParams(window.location.search).get('seedhouse') === '6') {
    // a U stairwell with rooms built beside its top on the floor above (to look at the top view with neighbours)
    b('hallway', ec + 1, er); b('hallway', ec + 2, er); b('living', ec + 2, er + 1);
    take(applyBuild(checkIn(v, now), 'stairs', 0, ec + 1, er + 1, now, 'down', 'u', 'r'));
    const up = (type: RoomType, col: number, row: number) => take(applyBuild(checkIn(v, now), type, 1, col, row, now, 'down', 'straight', undefined));
    up('hallway', ec + 2, er + 1); up('bedroom', ec + 2, er + 2); up('kitchen', ec + 3, er + 1); up('study', ec + 2, er);
    return v;
  }
  if (new URLSearchParams(window.location.search).get('seedhouse') === '4') {
    // every kind of room, every piece of furniture in it: to judge the sizes of the pieces against the one floor
    b('bathroom', ec + 1, er); b('living', ec + 2, er); b('bedroom', ec + 3, er); b('kitchen', ec + 4, er); b('study', ec + 5, er); b('dining', ec + 1, er - 1); b('laundry', ec + 2, er - 1);
    b('entertainment', ec + 1, er + 1); b('game', ec + 3, er + 1); b('workshop', ec + 1, er + 2); b('garden', ec + 3, er + 2);
    v.rooms.forEach((rm, i) => { for (const p of roomDef(rm.type).furniture) take(applyFurnish(checkIn(v, now), i, p.id, now, undefined)); });
    return v;
  }
  b('hallway', ec + 1, er); b('hallway', ec + 2, er); b('living', ec + 3, er); b('hallway', ec, er - 1); b('bedroom', ec, er - 2); b('hallway', ec + 1, er + 1); b('stairs', ec + 1, er + 2, 'b'); if (new URLSearchParams(window.location.search).has('wards')) { b('kitchen', ec + 3, er + 1); b('dining', ec + 3, er - 1); }
  return v;
}

export function HouseTest({ onClose }: { onClose: () => void }) {
  const account = { loot: Object.fromEntries(['wood', 'stone', 'leather', 'iron', 'dwarven', 'gold', 'ebony'].map((k) => [k, 99])), refresh: async () => undefined, profile: { sigilIso: 'US' } } as unknown as Account;
  return <House account={account} onClose={onClose} local />;
}

export type { RoomType };
