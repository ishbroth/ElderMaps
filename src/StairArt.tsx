// A stairwell, drawn the way WastelandMaps draws one (a dead-end corridor as long and as wide as a hallway; where it goes down, a pit with a steep flight of steps going into the dark, and where it
// goes up, the same flight climbing out of it; a U-shaped one has a landing and two flights side by side), in the colours of the house's style: the floor, the walls and the stone of each style are
// taken from its own painted rooms.
import type { ReactElement } from 'react';
import { CELL, HALL_W, P } from './lib/houseLayout';
import type { Face } from './lib/house';

type V3 = [number, number, number];
const pts = (list: V3[]): string => list.map(([x, y, z]) => P(x, y, z).map((n) => Math.round(n * 10) / 10).join(',')).join(' ');
/** How much to darken a painted surface for a brightness (1 is as painted). */
const dk = (b: number): number => Math.min(0.85, Math.max(0, (1 - b) * 0.8));
const Poly = ({ p, fill, sw = 1.2, stroke = '#000', dark }: { p: V3[]; fill: string; sw?: number; stroke?: string; dark?: number }): ReactElement => (dark === undefined
  ? <polygon points={pts(p)} fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
  : <g><polygon points={pts(p)} fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" /><polygon points={pts(p)} fill={`rgba(0,0,0,${dark.toFixed(2)})`} stroke="none" /></g>);
const Seg = ({ a, b, c = '#000', sw = 0.8, o = 0.6 }: { a: V3; b: V3; c?: string; sw?: number; o?: number }): ReactElement => { const [x1, y1] = P(...a); const [x2, y2] = P(...b); return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={c} strokeWidth={sw} strokeOpacity={o} strokeLinecap="round" />; };
type Rect = { x: number; y: number; w: number; d: number; xc?: number; yc?: number };
type Shape = { rect: Rect };
function stairShape(r: { col: number; row: number; face?: Face }): Shape {
  const face = r.face ?? 'l';
  const X0 = r.col * CELL, Y0 = r.row * CELL, cx = X0 + CELL / 2, cy = Y0 + CELL / 2, h = HALL_W / 2;
  return { rect: face === 'l' || face === 'r' ? { x: X0, y: cy - h, w: CELL, d: HALL_W, xc: cx, yc: cy } : { x: cx - h, y: Y0, w: HALL_W, d: CELL, xc: cx, yc: cy } };
}
const U_LEN = CELL, U_ACROSS = 120, U_LANE = 30;
function uStairShape(r: { col: number; row: number; face?: Face; entry?: 0 | 1 }): Shape {
  const m = (CELL - U_ACROSS) / 2;
  const cx = r.col * CELL + CELL / 2, cy = r.row * CELL + CELL / 2;
  const off = (r.entry ?? 0) === 1 ? U_LANE : -U_LANE;
  const sideways = r.face === 'l' || r.face === 'r';
  return { rect: sideways ? { x: r.col * CELL, y: r.row * CELL + m, w: CELL, d: U_ACROSS, xc: cx, yc: cy + off } : { x: r.col * CELL + m, y: r.row * CELL, w: U_ACROSS, d: CELL, xc: cx + off, yc: cy } };
}

/** The colours of a stairwell in a style. */
export interface StairPal { kDown: (i: number) => number; kUp: (i: number, k: number) => number; floor: string; slab: string; faceL: string; faceR: string; cap: string; ink: string; dim: string; pit: string; pitWall: string; pitWall2: string; down: (i: number) => string; up: (i: number, k: number) => string }
const RAW = {"altmer":{"floor":[210,188,152],"wallL":[196,159,101],"wallR":[123,84,42]},"argonian":{"floor":[27,31,22],"wallL":[55,43,26],"wallR":[56,47,29]},"bosmer":{"floor":[113,72,40],"wallL":[142,114,70],"wallR":[59,40,22]},"breton":{"floor":[83,88,90],"wallL":[56,54,50],"wallR":[76,83,84]},"dwarven":{"floor":[81,88,71],"wallL":[54,49,24],"wallR":[54,49,24]},"hlaalu":{"floor":[109,83,63],"wallL":[118,77,44],"wallR":[121,80,45]},"imperial":{"floor":[152,112,79],"wallL":[89,58,39],"wallR":[91,60,41]},"khajiit":{"floor":[159,105,64],"wallL":[112,65,35],"wallR":[210,156,86]},"nordic":{"floor":[52,36,28],"wallL":[56,33,21],"wallR":[55,33,21]},"oblivion":{"floor":[94,69,42],"wallL":[123,77,22],"wallR":[63,22,28]},"orcish":{"floor":[66,55,48],"wallL":[68,43,32],"wallR":[52,40,32]},"redguard":{"floor":[164,108,65],"wallL":[185,136,86],"wallR":[102,64,39]},"redoran":{"floor":[66,27,14],"wallL":[47,20,14],"wallR":[69,25,14]},"telvanni":{"floor":[161,134,115],"wallL":[116,106,115],"wallR":[154,127,116]},"velothi":{"floor":[97,84,66],"wallL":[65,55,41],"wallR":[68,49,27]}} as Record<string, { floor: number[]; wallL: number[]; wallR: number[] }>;
const mul = (c: number[], k: number): string => `rgb(${Math.round(Math.min(255, c[0] * k))},${Math.round(Math.min(255, c[1] * k))},${Math.round(Math.min(255, c[2] * k))})`;
const lum = (c: number[]): number => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
const cache = new Map<string, StairPal>();
export function stairPal(style: string): StairPal {
  const have = cache.get(style); if (have) return have;
  const raw = RAW[style] ?? RAW.imperial;
  // the dark styles are lifted so the steps can be told apart
  const lift = (c: number[], want: number): number[] => { const k = Math.max(1, want / Math.max(1, lum(c))); return c.map((v) => Math.min(255, v * k)); };
  const step = lift(raw.floor, 92);
  const p: StairPal = {
    // the floor and the two walls wear the painted texture of the style's own rooms (StairDefs), the colours only where that cannot load
    floor: `url(#st-${style}-f)`, slab: mul(step, 0.42), faceL: `url(#st-${style}-l)`, faceR: `url(#st-${style}-r)`, cap: mul(step, 1.05), ink: mul(step, 0.3), dim: mul(step, 0.4),
    kDown: (i) => Math.max(0.12, 1 - i * 0.082), kUp: (i, k) => k * Math.max(0.35, 1 - i * 0.03),
    pit: 'rgb(6,5,4)', pitWall: mul(step, 0.16), pitWall2: mul(step, 0.1),
    down: (i) => mul(step, Math.max(0.12, 1 - i * 0.082)),
    up: (i, k) => mul(step, k * Math.max(0.35, 1 - i * 0.03)),
  };
  cache.set(style, p); return p;
}

/**
 * A stairwell: a corridor as long and as wide as a hallway, a dead end with one open end (where the room or hallway it was built onto joins it). On the level it goes
 * down from it is a flight of steps going down into a black pit, steeply, so the deepest steps are lost in the dark; on the level below it is the same flight seen
 * from the other end, climbing up from the open end into the dark. It has no name, no furniture and no other room can join it.
 */
export function StairShell({ col, row, level, face, way, pal }: { col: number; row: number; level: number; face: Face; way: 'up' | 'down'; pal: StairPal }): ReactElement {
  const X0 = col * CELL, Y0 = row * CELL, cx = X0 + CELL / 2, cy = Y0 + CELL / 2, h = HALL_W / 2;
  const rect = stairShape({ col, row, face }).rect;
  // a spot of the corridor: u along it from the open end, v across, z up
  const at = (u: number, v: number, z = 0): V3 => (face === 'l' ? [X0 + u, cy + v, z] : face === 'r' ? [X0 + CELL - u, cy + v, z] : face === 'b' ? [cx + v, Y0 + u, z] : [cx + v, Y0 + CELL - u, z]);
  const toward = face === 'l' || face === 'b'; // the corridor runs toward the viewer (to larger x or y) away from its open end
  const W = h - 4;
  const H = way === 'up' ? 62 : 18;
  const Tk = 4;
  const x1 = rect.x + rect.w, y1 = rect.y + rect.d;
  const open = face === 'l' ? 'left' : face === 'b' ? 'back' : face === 'r' ? 'right' : 'front';
  const slabs = [
    <Poly key="sr" p={[[x1, rect.y, 0], [x1, y1, 0], [x1, y1, -9], [x1, rect.y, -9]]} fill={pal.slab} />,
    <Poly key="sf" p={[[rect.x, y1, 0], [x1, y1, 0], [x1, y1, -9], [rect.x, y1, -9]]} fill={pal.faceL} />,
  ];
  const walls: ReactElement[] = [];
  if (open !== 'left') walls.push(<g key="wl"><Poly p={[[rect.x, rect.y, 0], [rect.x, y1, 0], [rect.x, y1, H], [rect.x, rect.y, H]]} fill={pal.faceL} /><Poly p={[[rect.x, rect.y, H], [rect.x, y1, H], [rect.x - Tk, y1, H], [rect.x - Tk, rect.y, H]]} fill={pal.cap} sw={1.6} /></g>);
  if (open !== 'back') walls.push(<g key="wb"><Poly p={[[rect.x, rect.y, 0], [x1, rect.y, 0], [x1, rect.y, H], [rect.x, rect.y, H]]} fill={pal.faceR} /><Poly p={[[rect.x, rect.y, H], [x1, rect.y, H], [x1, rect.y - Tk, H], [rect.x, rect.y - Tk, H]]} fill={pal.cap} sw={1.6} /></g>);
  const n = 10;
  let flight: ReactElement[] = [];
  let pit: ReactElement | null = null;
  const clip = `stair${col}_${row}_${level}`;
  if (way === 'down') {
    // a pit in the floor from a third of the way along to the far end, the steps going down it away from the open end
    const u0 = CELL * 0.3, u1 = CELL - 4, run = (u1 - u0) / n, rise = toward ? 9.5 : 4.6, D = n * rise + 10; // looking down a pit whose stairs go away from you, the line of sight stays above steep steps: they are not as steep
    const corners = [at(u0, -W), at(u1, -W), at(u1, W), at(u0, W)];
    const xs = corners.map((p) => p[0]), ys = corners.map((p) => p[1]);
    const px0 = Math.min(...xs), px1 = Math.max(...xs), py0 = Math.min(...ys), py1 = Math.max(...ys);
    const steps = Array.from({ length: n }, (_, i) => {
      const a = u0 + i * run, b = a + run, z = -(i + 1) * rise;
      return (
        <g key={`s${i}`}>
          <Poly p={[at(a, -W, z), at(b, -W, z), at(b, W, z), at(a, W, z)]} fill={pal.floor} dark={dk(pal.kDown(i))} sw={0.9} stroke={i < 6 ? pal.ink : pal.dim} />
          {toward && <Poly p={[at(b, -W, z), at(b, W, z), at(b, W, z - rise), at(b, -W, z - rise)]} fill={pal.pitWall} sw={0.6} stroke={pal.dim} />}
        </g>
      );
    });
    pit = (
      <g>
        <defs><clipPath id={clip}><polygon points={pts(corners)} /></clipPath></defs>
        <Poly p={corners} fill={pal.pit} sw={0} />
        <g clipPath={`url(#${clip})`}>
          {alongX(face) ? <Poly p={[[px0, py0, 0], [px1, py0, 0], [px1, py0, -D], [px0, py0, -D]]} fill={pal.pitWall} sw={0.8} stroke={pal.dim} /> : <Poly p={[[px0, py0, 0], [px0, py1, 0], [px0, py1, -D], [px0, py0, -D]]} fill={pal.pitWall} sw={0.8} stroke={pal.dim} />}
          {(face === 'r' || face === 'f') && (alongX(face) ? <Poly p={[[px0, py0, 0], [px0, py1, 0], [px0, py1, -D], [px0, py0, -D]]} fill={pal.pitWall2} sw={0.8} stroke={pal.dim} /> : <Poly p={[[px0, py0, 0], [px1, py0, 0], [px1, py0, -D], [px0, py0, -D]]} fill={pal.pitWall2} sw={0.8} stroke={pal.dim} />)}
          {toward ? steps : [...steps].reverse()}
        </g>
        <polygon points={pts(corners)} fill="none" stroke={pal.ink} strokeWidth="1.6" strokeLinejoin="round" />
      </g>
    );
  } else {
    // the same flight from the other end: steps climbing from the open end toward the far end, up into the dark
    const u0 = CELL * 0.16, u1 = CELL - 3, run = (u1 - u0) / n, rise = 6.2;
    const boxes = Array.from({ length: n }, (_, i) => {
      const a = u0 + i * run, b = a + run, z = (i + 1) * rise;
      const c0 = at(a, -W), c1 = at(b, W);
      const bx0 = Math.min(c0[0], c1[0]), bx1 = Math.max(c0[0], c1[0]), by0 = Math.min(c0[1], c1[1]), by1 = Math.max(c0[1], c1[1]);
      return {
        depth: bx0 + by0,
        el: (
          <g key={`b${i}`}>
            <Poly p={[[bx0, by1, 0], [bx1, by1, 0], [bx1, by1, z], [bx0, by1, z]]} fill={pal.faceL} dark={dk(pal.kUp(i, 0.8))} sw={0.9} stroke={pal.dim} />
            <Poly p={[[bx1, by0, 0], [bx1, by1, 0], [bx1, by1, z], [bx1, by0, z]]} fill={pal.faceR} dark={dk(pal.kUp(i, 0.7))} sw={0.9} stroke={pal.dim} />
            <Poly p={[[bx0, by0, z], [bx1, by0, z], [bx1, by1, z], [bx0, by1, z]]} fill={pal.floor} dark={dk(pal.kUp(i, 1))} sw={0.9} stroke={i < 6 ? pal.ink : pal.dim} />
          </g>
        ),
      };
    }).sort((p, q) => p.depth - q.depth);
    flight = boxes.map((b) => b.el);
  }
  const outline = [[rect.x, rect.y], [x1, rect.y], [x1, y1], [rect.x, y1]].map(([px, py]) => P(px, py, 0).join(',')).join(' ');
  return (
    <g>
      {slabs}
      <polygon points={outline} fill={pal.floor} stroke={pal.ink} strokeWidth="1.2" strokeLinejoin="round" />
      {pit}
      {walls}
      {flight}
    </g>
  );
}
const alongX = (face: Face): boolean => face === 'l' || face === 'r';

/**
 * A U-shaped stairwell: two flights side by side in two cells, one long, with a landing across the far end. You come in at the open end (through the cell `entry`), climb the
 * first flight away from the room it is built onto to the landing, turn, and the second flight brings you back toward the room, out beside where you came in, on the next
 * level. From the level it goes down from, the whole thing is a pit: the first flight steps down away from the open end, across the landing, and the second flight comes back
 * down into the dark. From the other end it is the same two flights seen climbing. It can open to any side (b, f, l or r): everything is worked out along the way of travel
 * (u, from the open end) and across it (w), and put on the floor the right way round for the side.
 */
export function UStairShell({ col, row, level, face, way, entry, pal }: { col: number; row: number; level: number; face: Face; way: 'up' | 'down'; entry: 0 | 1; pal: StairPal }): ReactElement {
  const sideways = face === 'l' || face === 'r'; // it runs along x: the open end is on the left or right, and the two flights lie side by side along y
  const sgn = face === 'b' || face === 'l' ? 1 : -1; // from the open end, the way of travel is toward larger x or y (b, l) or smaller (f, r)
  const rect = uStairShape({ col, row, face, entry }).rect;
  const x0 = rect.x, x1 = rect.x + rect.w, y0 = rect.y, y1 = rect.y + rect.d;
  const T0 = sideways ? col * CELL : row * CELL;
  const along = (u: number): number => (sgn > 0 ? T0 + u : T0 + U_LEN - u);
  const span = (ua: number, ub: number): [number, number] => [Math.min(along(ua), along(ub)), Math.max(along(ua), along(ub))];
  const W = 26; // half the width of a flight
  const mid = sideways ? row * CELL + CELL / 2 : col * CELL + CELL / 2;
  const c0 = mid - U_LANE, c1 = mid + U_LANE; // the middles of the two flights, across
  const lane = (c: number): [number, number] => [c - W, c + W];
  const eW = lane(entry === 0 ? c0 : c1), oW = lane(entry === 0 ? c1 : c0), aW = lane(c0), bW = lane(c1);
  // like the straight stairwell: from a third of the way along (a floor to stand on at the open end) to the far end when it is a pit, from a sixth when it is climbed; the landing takes the last quarter
  const n = 8;
  const uA = U_LEN * (way === 'down' ? 0.3 : 0.16), uB = U_LEN * 0.76, uEnd = U_LEN - 4;
  const run = (uB - uA) / n;
  type B = { xa: number; xb: number; ya: number; yb: number };
  const box = (ua: number, ub: number, wa: number, wb: number): B => { const [ta, tb] = span(ua, ub); return sideways ? { xa: ta, xb: tb, ya: wa, yb: wb } : { xa: wa, xb: wb, ya: ta, yb: tb }; };
  const flat = (bx: B, z: number): V3[] => [[bx.xa, bx.ya, z], [bx.xb, bx.ya, z], [bx.xb, bx.yb, z], [bx.xa, bx.yb, z]];
  const keyOf = (bx: B, z = 0): number => (bx.xa + bx.xb) / 2 + (bx.ya + bx.yb) / 2 + z * 0.001;
  // a wall across the way of travel, at u, over the across range w: from height zt down (or up) to zb
  const riser = (u: number, w: [number, number], zt: number, zb: number): V3[] => { const t = along(u); return sideways ? [[t, w[0], zt], [t, w[1], zt], [t, w[1], zb], [t, w[0], zb]] : [[w[0], t, zt], [w[1], t, zt], [w[1], t, zb], [w[0], t, zb]]; };
  const riserKey = (u: number, w: [number, number]): number => along(u) + (w[0] + w[1]) / 2;
  const parts: { k: number; el: ReactElement }[] = [];
  const clip = `ustair${col}_${row}_${level}`;
  let pit: ReactElement | null = null;
  if (way === 'down') {
    // the first flight is shallower when it goes away from the viewer (or the near rim would hide it), and the second the other way round
    const rE = sgn > 0 ? 4.2 : 2.4, rO = sgn > 0 ? 2.4 : 4.2, D = n * (rE + rO) + 8;
    const pt = (u: number, w: number): [number, number] => (sideways ? [along(u), w] : [w, along(u)]);
    // one open well across both flights (they are open to each other, as in a plan of a U stair), with a low handrail down the middle between them
    const outline = [pt(uA, aW[0]), pt(uA, bW[1]), pt(uEnd, bW[1]), pt(uEnd, aW[0])];
    const outline3: V3[] = outline.map(([px, py]) => [px, py, 0]);
    // the walls of the pit that the viewer can see: every edge of the outline with the pit on its +x or +y side (the sides of it, the end of the landing, the stone between the flights)
    let area = 0;
    outline.forEach(([px, py], i) => { const [qx, qy] = outline[(i + 1) % outline.length]; area += px * qy - qx * py; });
    outline.forEach(([px, py], i) => {
      const [qx, qy] = outline[(i + 1) % outline.length];
      const dx = qx - px, dy = qy - py;
      const nx = area > 0 ? -dy : dy, ny = area > 0 ? dx : -dx; // pointing into the pit
      if (!(nx > 0 || ny > 0)) return;
      parts.push({ k: (px + qx) / 2 + (py + qy) / 2 - 0.5, el: <Poly key={`pw${i}`} p={[[px, py, 0], [qx, qy, 0], [qx, qy, -D], [px, py, -D]]} fill={pal.pitWall} sw={0.8} stroke={pal.dim} /> });
    });
    // the first flight goes down away from the open end; the landing; the second comes back down
    for (let i = 0; i < n; i++) {
      const bx = box(uA + i * run, uA + (i + 1) * run, eW[0], eW[1]), z = -(i + 1) * rE;
      parts.push({ k: keyOf(bx, z), el: <Poly key={`e${i}`} p={flat(bx, z)} fill={pal.floor} dark={dk(pal.kDown(i))} sw={0.9} stroke={i < 6 ? pal.ink : pal.dim} /> });
    }
    if (sgn > 0) for (let k = 0; k < n; k++) parts.push({ k: riserKey(uA + k * run, eW), el: <Poly key={`er${k}`} p={riser(uA + k * run, eW, -k * rE, -(k + 1) * rE)} fill={pal.pitWall} sw={0.6} stroke={pal.dim} /> });
    const lz = -n * rE;
    const land = box(uB, uEnd, aW[0], bW[1]);
    parts.push({ k: keyOf(land, lz), el: <Poly key="land" p={flat(land, lz)} fill={pal.floor} dark={dk(pal.kDown(n))} sw={0.9} stroke={pal.dim} /> });
    for (let j = 0; j < n; j++) {
      const bx = box(uB - (j + 1) * run, uB - j * run, oW[0], oW[1]), z = lz - (j + 1) * rO;
      parts.push({ k: keyOf(bx, z), el: <Poly key={`o${j}`} p={flat(bx, z)} fill={pal.floor} dark={dk(pal.kDown(n + 1 + j))} sw={0.9} stroke={pal.dim} /> });
    }
    if (sgn < 0) for (let k = 0; k < n; k++) parts.push({ k: riserKey(uB - k * run, oW), el: <Poly key={`or${k}`} p={riser(uB - k * run, oW, lz - k * rO, lz - (k + 1) * rO)} fill={pal.pitWall} sw={0.6} stroke={pal.dim} /> });
    const mid = (aW[1] + bW[0]) / 2;
    // the handrail runs down the middle with the first flight: its top follows the steps down (11 above each), with a post every few steps
    const rz = (u: number): number => -((u - uA) / (uB - uA)) * n * rE; // how far the flight has dropped at u
    const rp = (u: number, z: number): V3 => [...pt(u, mid), z] as V3;
    const posts: ReactElement[] = [];
    for (let k = 0; k <= n; k += Math.max(1, Math.round(n / 4))) { const u = uA + (k / n) * (uB - uA); posts.push(<Seg key={`rp${k}`} a={rp(u, rz(u))} b={rp(u, rz(u) + 11)} c={pal.ink} sw={1.6} o={0.95} />); }
    parts.push({ k: 1e9, el: <g key="rail"><Seg a={rp(uA, 11)} b={rp(uB, rz(uB) + 11)} c={pal.ink} sw={1.6} o={0.95} />{posts}<Seg a={rp(uB, rz(uB))} b={rp(uB, rz(uB) + 11)} c={pal.ink} sw={1.6} o={0.95} /></g> });
    parts.sort((p1, q1) => p1.k - q1.k);
    pit = (
      <g>
        <defs><clipPath id={clip}><polygon points={pts(outline3)} /></clipPath></defs>
        <polygon points={pts(outline3)} fill={pal.pit} stroke="none" />
        <g clipPath={`url(#${clip})`}>{parts.map((q1) => q1.el)}</g>
        <polygon points={pts(outline3)} fill="none" stroke={pal.ink} strokeWidth="1.6" strokeLinejoin="round" />
      </g>
    );
  }
  // the inside of the two back walls (the left one at x0, the back one at y0), with a doorway where the open end is on that side
  const H = way === 'up' ? 100 : 18, Tk = 4;
  const gapE: [number, number] = [Math.max(sideways ? y0 : x0, eW[0] - 4), Math.min(sideways ? y1 : x1, eW[1] + 4)];
  const pieces = (lo: number, hi: number, gap: [number, number] | null): [number, number][] => {
    if (!gap) return [[lo, hi]];
    const out: [number, number][] = [];
    if (gap[0] > lo) out.push([lo, gap[0]]);
    if (gap[1] < hi) out.push([gap[1], hi]);
    return out;
  };
  const walls: ReactElement[] = [];
  pieces(y0, y1, face === 'l' ? gapE : null).forEach(([ya, yb], i) => walls.push(<g key={`wl${i}`}><Poly p={[[x0, ya, 0], [x0, yb, 0], [x0, yb, H], [x0, ya, H]]} fill={pal.faceL} /><Poly p={[[x0, ya, H], [x0, yb, H], [x0 - Tk, yb, H], [x0 - Tk, ya, H]]} fill={pal.cap} sw={1.6} /></g>));
  pieces(x0, x1, face === 'b' ? gapE : null).forEach(([xa, xb], i) => walls.push(<g key={`wb${i}`}><Poly p={[[xa, y0, 0], [xb, y0, 0], [xb, y0, H], [xa, y0, H]]} fill={pal.faceR} /><Poly p={[[xa, y0, H], [xb, y0, H], [xb, y0 - Tk, H], [xa, y0 - Tk, H]]} fill={pal.cap} sw={1.6} /></g>));
  const slabs = [
    <Poly key="sr" p={[[x1, y0, 0], [x1, y1, 0], [x1, y1, -9], [x1, y0, -9]]} fill={pal.slab} />,
    <Poly key="sf" p={[[x0, y1, 0], [x1, y1, 0], [x1, y1, -9], [x0, y1, -9]]} fill={pal.faceL} />,
  ];
  let flight: ReactElement[] = [];
  if (way === 'up') {
    const rise = 6.6;
    const solid = (bx: B, top: number, d: number, id: string) => ({
      k: keyOf(bx),
      el: (
        <g key={id}>
          <Poly p={[[bx.xa, bx.yb, 0], [bx.xb, bx.yb, 0], [bx.xb, bx.yb, top], [bx.xa, bx.yb, top]]} fill={pal.faceL} dark={dk(pal.kUp(d, 0.8))} sw={0.9} stroke={pal.dim} />
          <Poly p={[[bx.xb, bx.ya, 0], [bx.xb, bx.yb, 0], [bx.xb, bx.yb, top], [bx.xb, bx.ya, top]]} fill={pal.faceR} dark={dk(pal.kUp(d, 0.7))} sw={0.9} stroke={pal.dim} />
          <Poly p={flat(bx, top)} fill={pal.floor} dark={dk(pal.kUp(d, 1))} sw={0.9} stroke={d < 8 ? pal.ink : pal.dim} />
        </g>
      ),
    });
    const list: { k: number; el: ReactElement }[] = [];
    for (let i = 0; i < n; i++) list.push(solid(box(uA + i * run, uA + (i + 1) * run, eW[0], eW[1]), (i + 1) * rise, i, `ue${i}`));
    list.push(solid(box(uB, uEnd, aW[0], bW[1]), n * rise, n, 'ul'));
    for (let j = 0; j < n; j++) list.push(solid(box(uB - (j + 1) * run, uB - j * run, oW[0], oW[1]), (n + 1 + j) * rise, n + 1 + j, `uo${j}`));
    flight = list.sort((p1, q1) => p1.k - q1.k).map((q1) => q1.el);
  }
  const outlineFloor = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([px, py]) => P(px, py, 0).join(',')).join(' ');
  return (
    <g>
      {slabs}
      <polygon points={outlineFloor} fill={pal.floor} stroke={pal.ink} strokeWidth="1.2" strokeLinejoin="round" />
      {pit}
      {walls}
      {flight}
    </g>
  );
}


const BASE = import.meta.env.BASE_URL;
/** The textures a hallway or stairwell of a style wears: the painted floor and the two painted walls of the style's own room (the pictures of the rooms have solid walls, so there are no doorways in them to show). */
export function StairDefs({ style }: { style: string }): ReactElement {
  const src = `${BASE}house/${style}/hallway.webp`;
  // a wall tile is the painted piece twice, the second mirrored, so where one tile meets the next the picture carries on (no seam, no block); the floor is the piece as it is
  const tile = (id: string, rx: number, ry: number, rw: number, rh: number, k: number, shade: number, mirror: 'xy' | 'none') => (
    <pattern key={id} id={id} patternUnits="userSpaceOnUse" x="0" y="0" width={rw * k * (mirror === 'xy' ? 2 : 1)} height={rh * k * (mirror === 'xy' ? 2 : 1)}>
      {[0, 1].slice(0, mirror === 'xy' ? 2 : 1).flatMap((i) => [0, 1].slice(0, mirror === 'xy' ? 2 : 1).map((j) => (
        <svg key={`${i}${j}`} x={i * rw * k} y={j * rh * k} width={rw * k} height={rh * k}>
          <g transform={`translate(${i ? rw * k : 0} ${j ? rh * k : 0}) scale(${i ? -1 : 1} ${j ? -1 : 1})`}>
            <image href={src} x={-rx * k} y={-ry * k} width={1024 * k} height={820 * k} preserveAspectRatio="none" />
          </g>
        </svg>
      )))}
      <rect width={rw * k * (mirror === 'xy' ? 2 : 1)} height={rh * k * (mirror === 'xy' ? 2 : 1)} fill="#000" opacity={shade} />
    </pattern>
  );
  return <defs>{tile(`st-${style}-f`, 380, 500, 280, 110, 0.42, 0, 'none')}{tile(`st-${style}-l`, 250, 340, 150, 110, 0.55, 0.08, 'xy')}{tile(`st-${style}-r`, 650, 340, 150, 110, 0.55, 0.02, 'xy')}</defs>;
}

type Pt = [number, number];
/**
 * A hallway, the way WastelandMaps draws one (a corridor with low walls along its sides, open where a neighbour joins, with no doorway but the ones a joined room cuts), in the colours and the
 * material of the house's style. `nb` says which of the four cells around it hold a room or a hallway; `H` is how high the walls stand.
 */
export function HallShell({ col, row, nb, pal, H }: { col: number; row: number; nb: { l: boolean; r: boolean; b: boolean; f: boolean }; pal: StairPal; H: number }): ReactElement {
  let al = nb.l, ar = nb.r, ab = nb.b, af = nb.f;
  const horiz = nb.l || nb.r, vert = nb.b || nb.f;
  if (horiz && !vert) { al = true; ar = true; } else if (vert && !horiz) { ab = true; af = true; } else if (!horiz && !vert) { al = true; ar = true; }
  const X0 = col * CELL, Y0 = row * CELL, cx = X0 + CELL / 2, cy = Y0 + CELL / 2, h = HALL_W / 2;
  const xs = [X0, cx - h, cx + h, X0 + CELL], ys = [Y0, cy - h, cy + h, Y0 + CELL];
  const fill = [[false, ab, false], [al, true, ar], [false, af, false]];
  const filled = (i: number, j: number): boolean => i >= 0 && i < 3 && j >= 0 && j < 3 && fill[j][i];
  const next = new Map<string, Pt>();
  const key = (p: Pt): string => `${p[0]},${p[1]}`;
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
    if (!filled(i, j)) continue;
    if (!filled(i, j - 1)) next.set(key([xs[i], ys[j]]), [xs[i + 1], ys[j]]);
    if (!filled(i + 1, j)) next.set(key([xs[i + 1], ys[j]]), [xs[i + 1], ys[j + 1]]);
    if (!filled(i, j + 1)) next.set(key([xs[i + 1], ys[j + 1]]), [xs[i], ys[j + 1]]);
    if (!filled(i - 1, j)) next.set(key([xs[i], ys[j + 1]]), [xs[i], ys[j]]);
  }
  const start: Pt = next.size ? ([...next.keys()][0].split(',').map(Number) as Pt) : [xs[1], ys[1]];
  const raw: Pt[] = [start];
  for (let p = next.get(key(start)); p && key(p) !== key(start) && raw.length < 40; p = next.get(key(p))) raw.push(p);
  const poly = raw.filter((p, i) => { const a = raw[(i + raw.length - 1) % raw.length], b = raw[(i + 1) % raw.length]; return !((a[0] === p[0] && p[0] === b[0]) || (a[1] === p[1] && p[1] === b[1])); });
  const T = 4;
  const opening = (a: Pt, b: Pt): boolean => (a[0] === X0 && b[0] === X0 && nb.l) || (a[0] === X0 + CELL && b[0] === X0 + CELL && nb.r) || (a[1] === Y0 && b[1] === Y0 && nb.b) || (a[1] === Y0 + CELL && b[1] === Y0 + CELL && nb.f);
  const slabs: ReactElement[] = [], walls: ReactElement[] = [];
  const front: { a: Pt; b: Pt; nx: number }[] = [];
  const base = Math.min(14, H * 0.2);
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const nx = Math.sign(b[1] - a[1]), ny = -Math.sign(b[0] - a[0]);
    if (nx > 0 || ny > 0) front.push({ a, b, nx });
    else if (!opening(a, b)) {
      if (nx < 0) {
        const lo = Math.min(a[1], b[1]), hi = Math.max(a[1], b[1]), x = a[0];
        const lines: ReactElement[] = [];
        for (let y = Math.ceil(lo / 36) * 36; y < hi; y += 36) lines.push(<Seg key={`l${y}`} a={[x, y, base]} b={[x, y, H]} c="#000" sw={1} o={0.2} />);
        walls.push(<g key={`w${i}`}><Poly p={[[x, lo, 0], [x, hi, 0], [x, hi, H], [x, lo, H]]} fill={pal.faceL} stroke={pal.dim} sw={0.8} /><Poly p={[[x, lo, 0], [x, hi, 0], [x, hi, base], [x, lo, base]]} fill="rgba(0,0,0,0.38)" sw={0} />{lines}<Poly p={[[x, lo, H], [x, hi, H], [x - T, hi, H], [x - T, lo, H]]} fill={pal.cap} stroke={pal.ink} sw={1.4} /></g>);
      } else {
        const lo = Math.min(a[0], b[0]), hi = Math.max(a[0], b[0]), y = a[1];
        const lines: ReactElement[] = [];
        for (let x = Math.ceil(lo / 36) * 36; x < hi; x += 36) lines.push(<Seg key={`l${x}`} a={[x, y, base]} b={[x, y, H]} c="#000" sw={1} o={0.2} />);
        walls.push(<g key={`w${i}`}><Poly p={[[lo, y, 0], [hi, y, 0], [hi, y, H], [lo, y, H]]} fill={pal.faceR} stroke={pal.dim} sw={0.8} /><Poly p={[[lo, y, 0], [hi, y, 0], [hi, y, base], [lo, y, base]]} fill="rgba(0,0,0,0.32)" sw={0} />{lines}<Poly p={[[lo, y, H], [hi, y, H], [hi, y - T, H], [lo, y - T, H]]} fill={pal.cap} stroke={pal.ink} sw={1.4} /></g>);
      }
    }
  }
  front.sort((p, q) => p.a[0] + p.a[1] + p.b[0] + p.b[1] - (q.a[0] + q.a[1] + q.b[0] + q.b[1]));
  front.forEach((e, i) => slabs.push(<Poly key={`s${i}`} p={[[e.a[0], e.a[1], 0], [e.b[0], e.b[1], 0], [e.b[0], e.b[1], -9], [e.a[0], e.a[1], -9]]} fill={e.nx > 0 ? pal.slab : pal.faceL} stroke={pal.ink} sw={1} />));
  const outline = poly.map(([px, py]) => P(px, py, 0).join(',')).join(' ');
  return <g>{slabs}<polygon points={outline} fill={pal.floor} stroke={pal.ink} strokeWidth="1.2" strokeLinejoin="round" />{walls}</g>;
}

/** How a doorway looks in a style: the shape of its top, the colour of its frame and of the light beyond it. */
export interface DoorLook { kind: 'round' | 'pointed' | 'square' | 'wide'; frame: string; inner: string; glow: string }
const DOORS: Record<string, { kind: DoorLook['kind']; frame: string; glow: string }> = {
  nordic: { kind: 'square', frame: '#6b4a2c', glow: '#ffb35c' }, imperial: { kind: 'round', frame: '#c79a4a', glow: '#ffd98a' }, breton: { kind: 'pointed', frame: '#8e949a', glow: '#bcd0e8' },
  hlaalu: { kind: 'wide', frame: '#b98a58', glow: '#ffd08a' }, redoran: { kind: 'round', frame: '#7a2a1a', glow: '#ff7a3a' }, telvanni: { kind: 'wide', frame: '#d9c8b4', glow: '#9ae0ff' },
  velothi: { kind: 'square', frame: '#8a7a5e', glow: '#ffbf6a' }, argonian: { kind: 'round', frame: '#4f6a3a', glow: '#9be08a' }, redguard: { kind: 'pointed', frame: '#d9b074', glow: '#ffe2a0' },
  altmer: { kind: 'pointed', frame: '#e0bd6a', glow: '#fff0b8' }, khajiit: { kind: 'round', frame: '#c98e4e', glow: '#ffd08a' }, bosmer: { kind: 'wide', frame: '#7a8a46', glow: '#c8f08a' },
  oblivion: { kind: 'pointed', frame: '#c9822a', glow: '#ff6ac0' }, orcish: { kind: 'square', frame: '#4a4440', glow: '#ff8a3a' }, dwarven: { kind: 'square', frame: '#b08a3a', glow: '#ffd070' },
};
export const doorLook = (style: string): DoorLook => { const d = DOORS[style] ?? DOORS.imperial; return { ...d, inner: '#0a0705' }; };
/** The outline of a doorway of a kind, as (across, up) pairs: a width of 2w and a height of h. */
export function doorOutline(kind: DoorLook['kind'], w: number, h: number): [number, number][] {
  const ww = kind === 'wide' ? w * 1.18 : w;
  const out: [number, number][] = [[-ww, 0], [ww, 0]];
  if (kind === 'square') { out.push([ww, h * 0.96], [-ww, h * 0.96]); return out; }
  const spring = kind === 'pointed' ? h * 0.6 : kind === 'wide' ? h * 0.5 : h * 0.68;
  out.push([ww, spring]);
  const steps = 8;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (kind === 'pointed') out.push([ww * (1 - 2 * t), spring + (h - spring) * (1 - Math.pow(Math.abs(1 - 2 * t), 1.6))]); // two arcs meeting in a point
    else out.push([ww * Math.cos(Math.PI * t), spring + (h - spring) * Math.sin(Math.PI * t)]);
  }
  out.push([-ww, spring]);
  return out;
}
