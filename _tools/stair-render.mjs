// A small ray-casting renderer for the stairwell shapes: real solid geometry, lit by a sun with cast shadows and ambient occlusion, drawn in plain clay-grey stone on magenta (the cut-out colour).
// The painter is given THIS picture to put a skin on, so the shape it sees is exact (steps with lit treads, shadowed risers, landings, walls) and not an outline of boxes.
//   import { renderStair } from './stair-render.mjs';  const { png, depth } = await renderStair('u', 'back');   (shapes: u w ud wd; open: back front)
import sharp from 'sharp';

const KX = 0.866, KY = 0.5, CELL = 168, S = 400 / (KX * CELL), OX = 512, OY = 330, W = 1024, H = 820;
const WALL = 62, M = 3, LAND = 12, FAR = 24, NF = 8, LANDTOP = 28;

/** boxes are [x0,x1,y0,y1,z0,z1, tone] in the room's units (x, y along the floor, z up). */
function geometry(shape, open) {
  const X = (x0, x1) => (open === 'front' ? [CELL - x1, CELL - x0] : [x0, x1]);
  const B = [];
  const box = (xa, xb, ya, yb, za, zb, tone = 0.8) => { const [a, b] = X(xa, xb); B.push([a, b, ya, yb, za, zb, tone]); };
  const cu = shape === 'cu', NFx = cu ? 10 : NF, half = WALL / 2, x0 = LAND, x1 = CELL - (cu ? 9 : FAR);   // (cu: a continuous U, no wide landing: the far end is only a single wide step)
  const lanes = shape === 'u' || shape === 'cu' || shape === 'ud' ? { a: [M, CELL / 2 - 2], b: [CELL / 2 + 2, CELL - M] } : { a: [M, 50], mid: [56, CELL - 56], b: [CELL - 50, CELL - M] };
  const down = shape === 'ud' || shape === 'wd';
  if (shape === 'room' || shape === 'top' || shape === 'topc') { /* handled below */ }
  if (shape === 'sp') {
    // a spiral stair of one turn round a central column: its lowest step lies on the middle of the open edge (x = 0, mirrored for the front), it winds up round the column, and its top step ends just beside where it began (the exit is above the entry)
    box(0, CELL, -9, CELL, -9, 0, 0.5);
    box(0, CELL, 0, 6, 0, WALL, 0.9);
    if (open === 'front') B.push([0, 6, 0, CELL, 0, WALL, 0.85]);
    const mid = CELL / 2, cell = 4, NS = 20;
    box(mid - 8, mid + 8, mid - 8, mid + 8, 0, WALL + 4, 0.92);   // the column
    for (let gx = 0; gx < CELL; gx += cell) for (let gy = 0; gy < CELL; gy += cell) {
      const cx = gx + cell / 2, cy = gy + cell / 2, dx = cx - mid, dy = cy - mid, r = Math.hypot(dx, dy);
      if (r < 11 || r > 46) continue;
      const a = Math.atan2(dy, dx), t = (((a - Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) / (2 * Math.PI), i = Math.min(NS - 1, Math.floor(t * NS));
      { const zt = (WALL * (i + 1)) / NS; box(gx, gx + cell, gy, gy + cell, Math.max(0, zt - 3.2), zt, i % 2 ? 0.8 : 0.96); }
    }
  } else if (!down && shape !== 'room' && shape !== 'top' && shape !== 'topc') {
    box(0, CELL, -9, CELL + 0, -9, 0, 0.5); // the floor slab
    box(0, CELL, 0, 6, 0, WALL, 0.9);       // the back wall (y = 0 side)
    if (open === 'front') B.push([0, 6, 0, CELL, 0, WALL, 0.85]); // the wall at x = 0 stands only when the open end is the other one
    const up = (ya, yb, z0, z1, first) => {
      const tn = first ? 0.62 : 0.85;   // (the first flight a darker stone than the way back, so the two read as two flights)
      for (let i = 0; i < NFx; i++) {
        const j = first ? i : NFx - 1 - i;
        const xa = x0 + ((x1 - x0) * j) / NFx, xb = x0 + ((x1 - x0) * (j + 1)) / NFx;
        const top = first ? z0 + ((z1 - z0) * (i + 1)) / NFx : z1 - ((z1 - z0) * j) / NFx;
        box(xa, xb, ya, yb, 0, top, cu ? (i % 2 ? tn * 0.66 : tn * 1.12) : tn);   // (cu: every other step a different stone, so each step reads as its own slab even where only its tread shows)
      }
    };
    if (shape === 'u' || cu) {
      up(lanes.a[0], lanes.a[1], 0, half, true);
      box(x1, CELL, M, CELL - M, 0, half, 0.9);
      up(lanes.b[0], lanes.b[1], half, WALL, false);
      box(0, x0, lanes.b[0], lanes.b[1], 0, WALL, 0.9);
    } else {
      up(lanes.a[0], lanes.a[1], half, WALL, false); box(0, x0, lanes.a[0], lanes.a[1], 0, WALL, 0.9);
      up(lanes.mid[0], lanes.mid[1], 0, half, true);
      box(x1, CELL, M, CELL - M, 0, half, 0.9);
      up(lanes.b[0], lanes.b[1], half, WALL, false); box(0, x0, lanes.b[0], lanes.b[1], 0, WALL, 0.9);
    }
  } else if (down && false) { void 0;
  } else if (shape === 'room') {
    // the empty cutaway room (floor and walls only): the painter puts the staircase in it
    box(0, CELL, -9, CELL, -9, 0, 0.5);
    box(0, CELL, 0, 6, 0, WALL, 0.9);
    if (open === 'front') B.push([0, 6, 0, CELL, 0, WALL, 0.85]);
    box(0, 18, 50, 118, 0, 5, 0.97);   // the foot of the stair: a low flat slab at the middle of the open edge, where the first step goes (the spiral is to begin here)
  } else if (shape === 'topc') {
    // the floor above with the stair coming up out of the LEFT corner: the landing is an L along both left edges (upper-left and lower-left), the opening is the rest
    const hx0 = LANDTOP, hx1 = CELL - 2, hy0 = M, hy1 = CELL - LANDTOP;
    const fl = (xa, xb, ya, yb) => B.push([xa, xb, ya, yb, -9, 0, 0.5]);
    fl(0, LANDTOP, 0, CELL); fl(0, CELL, hy1, CELL); fl(hx1, CELL, 0, CELL); fl(0, CELL, 0, hy0);
    box(0, CELL, 0, 6, 0, WALL, 0.9);
    const dark = (xa, xb, ya, yb, za, zb) => B.push([xa, xb, ya, yb, za, zb, 0.12, [hx0, hx1, hy0, hy1]]);
    dark(hx0, hx1, hy0, hy1, -WALL - 9, -WALL); dark(hx0, hx1, hy0, hy0 + 3, -WALL, 0); dark(hx0, hx0 + 3, hy0, hy1, -WALL, 0);
  } else {
    // 'top': the floor above, seen from above: a small landing at the open end and a strip of floor round the edge, the rest an opening; the stairs go down into the dark
    const hy0 = M, hy1 = CELL - M, back = open === 'back';
    const hx0 = back ? LANDTOP : 2, hx1 = back ? CELL - 2 : CELL - LANDTOP;   // (the opening, in the room's own x)
    const fl = (xa, xb, ya, yb) => B.push([xa, xb, ya, yb, -9, 0, 0.5]);
    if (back) { fl(0, LANDTOP, 0, CELL); fl(hx1, CELL, hy0, hy1); } else { fl(CELL - LANDTOP, CELL, 0, CELL); fl(0, hx0, hy0, hy1); }
    fl(0, CELL, 0, hy0); fl(0, CELL, hy1, CELL);
    // (the strips along y overlap the ends: fine, the same floor)
    box(0, CELL, 0, 6, 0, WALL, 0.9);
    if (!back) B.push([0, 6, 0, CELL, 0, WALL, 0.85]);
    const dark = (xa, xb, ya, yb, za, zb) => B.push([xa, xb, ya, yb, za, zb, 0.12, [hx0, hx1, hy0, hy1]]);   // (the well is only seen THROUGH the opening)
    dark(hx0, hx1, hy0, hy1, -WALL - 9, -WALL);   // the bottom of the dark well
    dark(hx0, hx1, hy0, hy0 + 3, -WALL, 0);       // the walls of the well that the viewer sees (the far two)
    dark(hx0, hx0 + 3, hy0, hy1, -WALL, 0);
  }
  return B;
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };

function hit(boxes, o, d, tMax = 1e9, skipFace = null) {
  let best = tMax, bi = -1, bn = null;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    let t0 = 1e-4, t1 = best, nx = 0, ny = 0, nz = 0, ok = true;
    for (let a = 0; a < 3; a++) {
      const lo = b[a * 2], hi = b[a * 2 + 1];
      if (Math.abs(d[a]) < 1e-9) { if (o[a] < lo || o[a] > hi) { ok = false; break; } continue; }
      let ta = (lo - o[a]) / d[a], tb = (hi - o[a]) / d[a], sgn = -1;
      if (ta > tb) { const q = ta; ta = tb; tb = q; sgn = 1; }
      if (ta > t0) { t0 = ta; nx = ny = nz = 0; if (a === 0) nx = sgn; else if (a === 1) ny = sgn; else nz = sgn; }
      if (tb < t1) t1 = tb;
      if (t0 > t1) { ok = false; break; }
    }
    if (ok && t0 < best && t0 > 1e-4) { best = t0; bi = i; bn = [nx, ny, nz]; }
  }
  void skipFace;
  return bi < 0 ? null : { t: best, box: bi, n: bn };
}

const hash = (x, y, z) => { let h = (Math.imul(Math.floor(x * 2), 374761393) ^ Math.imul(Math.floor(y * 2), 668265263) ^ Math.imul(Math.floor(z * 2), 2147483647)) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return (h ^ (h >>> 16)) / 4294967295; };

export async function renderStair(shape, open) {
  const boxes = geometry(shape, open);
  const view = norm([-1, -1, -1]);
  const sun = norm([0.55, 0.12, 0.85]);
  // a few directions around the surface for the occlusion (the room's corners and the stairs' undersides go darker)
  const aoDirs = [[0.8, 0, 0.6], [-0.4, 0.7, 0.6], [0, -0.8, 0.6], [0.2, 0.2, 1], [-0.7, -0.3, 0.6], [0.3, 0.8, 0.5]].map(norm);
  const rgb = Buffer.alloc(W * H * 3), dep = Buffer.alloc(W * H);
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const a = (px - OX) / (KX * S), b = (py - OY) / (KY * S);
    const px0 = (a + b) / 2, py0 = (b - a) / 2;
    const o = [px0 + 400, py0 + 400, 400];
    let h = hit(boxes, o, view);
    if (h && boxes[h.box][7]) { const t0 = (o[2] - 0) / 0.5773502691896258 / 1; const [a0, a1, b0, b1] = boxes[h.box][7]; const xx = o[0] + view[0] * t0, yy = o[1] + view[1] * t0; if (xx < a0 || xx > a1 || yy < b0 || yy > b1) h = null; }
    const i = py * W + px;
    if (!h) { rgb[i * 3] = 255; rgb[i * 3 + 1] = 0; rgb[i * 3 + 2] = 255; dep[i] = 0; continue; }
    const p = [o[0] + view[0] * h.t, o[1] + view[1] * h.t, o[2] + view[2] * h.t];
    const n = h.n, bx = boxes[h.box];
    const q = [p[0] + n[0] * 0.05, p[1] + n[1] * 0.05, p[2] + n[2] * 0.05];
    const lam = Math.max(0, dot(n, sun));
    const sh = lam > 0 && hit(boxes, q, sun) ? 0 : 1;
    let ao = 0; for (const d of aoDirs) { const dd = d.map((v, k) => (n[k] !== 0 ? Math.abs(v) * n[k] : v)); if (!hit(boxes, q, norm(dd), 26)) ao += 1; } ao /= aoDirs.length;
    // a faint grain and mottling so the stone is not flat, and a slight edge darkening where two faces meet
    const grain = 0.94 + 0.12 * hash(p[0], p[1], p[2]) + 0.05 * hash(p[0] / 6, p[1] / 6, p[2] / 6);
    const sky = n[2] > 0 ? 0.22 : 0.12;
    let near = 0; for (const d of aoDirs) { const dd = d.map((v, k) => (n[k] !== 0 ? Math.abs(v) * n[k] : v)); if (!hit(boxes, q, norm(dd), 5)) near += 1; } near /= aoDirs.length;   // (a short reach: it darkens the tread where the next step rises and the foot of every wall, so each step edge reads)
    const light = (sky + 0.78 * lam * sh) * (0.45 + 0.55 * ao) * (0.35 + 0.65 * near);
    const v = Math.max(0, Math.min(255, 215 * bx[6] * grain * Math.min(1.15, 0.28 + light)));
    rgb[i * 3] = v; rgb[i * 3 + 1] = v * 0.97; rgb[i * 3 + 2] = v * 0.93;
    dep[i] = Math.max(1, Math.min(255, 255 - Math.round(h.t / 3)));
  }
  const png = await sharp(rgb, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
  const depth = await sharp(dep, { raw: { width: W, height: H, channels: 1 } }).png().toBuffer();
  return { png, depth };
}

if (process.argv[1] && process.argv[1].endsWith('stair-render.mjs')) {
  const [shape = 'u', open = 'back', out = 'stair-render.png'] = process.argv.slice(2);
  const { png } = await renderStair(shape, open);
  (await import('node:fs')).writeFileSync(out, png);
  console.log('wrote', out);
}
