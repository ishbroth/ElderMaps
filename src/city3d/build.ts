// The standing things of the game-style city, after House Hlaalu's Balmora (Morrowind): smooth ash stucco, raised curved parapet fronts, flared
// buttresses beside arched doors, rooftop pavilions, outside stairs and square wind towers; no timber framing, no tiles. One uniform scale
// (a storey is STOREY metres and a wall bay BAY metres everywhere, so no street has bigger doors than the next).
import * as THREE from 'three';

export const STOREY = 4, BAY = 4;
export type P = [number, number];
export interface Bldg { p: P[]; h: number; n?: string; t: string }

export const hash = (n: number): number => { const t = Math.sin(n * 127.1 + 311.7) * 43758.5453; return t - Math.floor(t); };
const area = (p: P[]): number => p.reduce((a, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return a + x * v - u * y; }, 0) / 2;
const centre = (p: P[]): P => [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length];

/** Triangles gathered for one material, made into one mesh at the end (a block of the city is a handful of draw calls). */
export class Batch {
  pos: number[] = []; uv: number[] = []; col: number[] = []; ix: number[] = []; n = 0;
  private put(p: number[], t: number[], k: THREE.Color): number { this.pos.push(p[0], p[1], p[2]); this.uv.push(t[0], t[1]); this.col.push(k.r, k.g, k.b); return this.n++; }
  tri(a: number[], b: number[], c: number[], ta: number[], tb: number[], tc: number[], k: THREE.Color): void { this.ix.push(this.put(a, ta, k), this.put(b, tb, k), this.put(c, tc, k)); }
  /** a b c d anticlockwise seen from outside; uv box [u0 v0 u1 v1]. */
  quad(a: number[], b: number[], c: number[], d: number[], t: number[], k: THREE.Color): void {
    const i = this.put(a, [t[0], t[1]], k); this.put(b, [t[2], t[1]], k); this.put(c, [t[2], t[3]], k); this.put(d, [t[0], t[3]], k); this.ix.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  mesh(m: THREE.Material, cast = true): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float16BufferAttribute(this.col.map((v) => THREE.DataUtils.toHalfFloat(v)), 3)); g.setIndex(this.ix);
    g.computeVertexNormals();   // (kept small: a byte to each direction)
    const nm = g.getAttribute('normal').array as Float32Array; g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(nm, (v) => Math.round(v * 127)), 3, true));
    g.computeBoundingSphere();
    for (const a of [...Object.values(g.attributes), g.index!]) (a as THREE.BufferAttribute).onUpload(function (this: THREE.BufferAttribute) { (this as { array: unknown }).array = null; });
    Batch.bytes += this.n * 29 + this.ix.length * 4; this.pos = []; this.uv = []; this.col = []; this.ix = [];
    const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o;
  }
  static bytes = 0;
}

export interface Kit { trim: Batch; wall: Batch; stucco: Batch; roof: Batch; footing: Batch; wood: Batch; cloth: Batch }
export const newKit = (): Kit => ({ trim: new Batch(), wall: new Batch(), stucco: new Batch(), roof: new Batch(), footing: new Batch(), wood: new Batch(), cloth: new Batch() });

// the wall atlas is 4 wide, 2 high: ground bays on top (door, small window, plain, shop door), upper bays below (window, square panels, plain, niche)
const cell = (upper: boolean, i: number): number[] => { const u = i / 4, v = upper ? 0 : 0.5; return [u + 0.002, v + 0.002, u + 0.248, v + 0.498]; };
/** The shades of Balmora's ash: olive grey, sand, tan, a warmer ochre. */
const SHADES = [[1.02, 1, 0.94], [1.12, 1.04, 0.9], [0.94, 0.94, 0.9], [1.16, 1.02, 0.84], [1.06, 0.99, 0.9]];
const tone = (n: number): THREE.Color => { const [r, g, b] = SHADES[Math.floor(hash(n) * SHADES.length)], k = 0.95 + hash(n + 1) * 0.1; return new THREE.Color(r * k, g * k, b * k); };
const pale = (c: THREE.Color): THREE.Color => c.clone().multiplyScalar(1.22);
const WHITE = new THREE.Color(1, 1, 1), DARK = new THREE.Color(0.22, 0.2, 0.18), CLAY = new THREE.Color(0.95, 0.6, 0.42), LEAF = new THREE.Color(0.5, 1.6, 0.45);

interface Edge { a: P; e: P; len: number; d: P; n: P; south: number }
const edges = (p: P[]): Edge[] => p.map((a, i) => { const e = p[(i + 1) % p.length], dx = e[0] - a[0], dy = e[1] - a[1], len = Math.hypot(dx, dy) || 1; return { a, e, len, d: [dx / len, dy / len] as P, n: [dy / len, -dx / len] as P, south: dx / len }; });   // (how squarely it faces us: the outward side of an anticlockwise wall is (dy, -dx))
const on = (g: Edge, s: number, out = 0): P => [g.a[0] + g.d[0] * s + g.n[0] * out, g.a[1] + g.d[1] * s + g.n[1] * out];
/** The front of a house: the longest wall that looks toward us. */
const front = (p: P[]): Edge | null => edges(p).reduce<Edge | null>((b, g) => (g.south > 0.3 && g.len > 4 && (!b || g.len * g.south > b.len * b.south) ? g : b), null);

/** The walls of one tier: whole bays, never stretched by more than a little. `only` makes every bay the same panel. */
function walls(k: Kit, p: P[], z0: number, storeys: number, seed: number, shop: boolean, tint: THREE.Color, only = -1): void {
  const f0 = front(p);
  edges(p).forEach(({ a, e, len, south }, i) => {
    if (len < 0.6) return;
    const n = Math.max(1, Math.round(len / BAY)), isFront = !!f0 && f0.a === a;
    for (let j = 0; j < n; j++) {
      const ax = a[0] + ((e[0] - a[0]) * j) / n, ay = a[1] + ((e[1] - a[1]) * j) / n, bx = a[0] + ((e[0] - a[0]) * (j + 1)) / n, by = a[1] + ((e[1] - a[1]) * (j + 1)) / n;
      for (let f = 0; f < storeys; f++) {
        const ground = f === 0 && z0 === 0, column = hash(seed + i * 31 + j * 7), r = storeys >= 4 ? column : hash(seed + i * 31 + j * 7 + f * 3);
        let c: number;
        if (ground) c = isFront && doorBays(len).includes(j) ? 0 : (shop && south > 0 && r < 0.3) ? 3 : r < 0.45 ? 1 : 2;
        else c = only >= 0 ? only : r < 0.34 ? 0 : r < 0.42 ? 3 : f === storeys - 1 && r > 0.8 ? 1 : 2;
        const z = z0 + f * STOREY, t = cell(!ground, c), w = len / n < 2.4 ? [t[0] + 0.05, t[1], t[2] - 0.05, t[3]] : t;
        k.wall.quad([ax, ay, z], [bx, by, z], [bx, by, z + STOREY], [ax, ay, z + STOREY], w, tint);
      }
    }
  });
}

/** A box laid along a line: a moulding, a step, a parapet. */
function bar(b: Batch, a: P, c: P, out: number, z0: number, z1: number, k: THREE.Color, inset = 0): void {
  const dx = c[0] - a[0], dy = c[1] - a[1], len = Math.hypot(dx, dy); if (len < 0.3) return;
  const nx = dy / len, ny = -dx / len;                       // (outward, for an anticlockwise ring)
  const o = (q: P, d: number, z: number): number[] => [q[0] + nx * d, q[1] + ny * d, z];
  const i0 = -inset, t = [0, 0, len / 8, (z1 - z0) / 8];
  b.quad(o(a, out, z0), o(c, out, z0), o(c, out, z1), o(a, out, z1), t, k);
  b.quad(o(a, out, z1), o(c, out, z1), o(c, i0, z1), o(a, i0, z1), t, k);
  b.quad(o(c, i0, z0), o(a, i0, z0), o(a, i0, z1), o(c, i0, z1), t, k);
  b.quad(o(c, out, z0), o(c, i0, z0), o(c, i0, z1), o(c, out, z1), t, k);
  b.quad(o(a, i0, z0), o(a, out, z0), o(a, out, z1), o(a, i0, z1), t, k);
}

/** The Hlaalu front: level shoulders that sweep up in an S to a broad, gently rounded crown. */
function crown(k: Kit, g: Edge, z: number, rise: number, tint: THREE.Color): void {
  const N = 16, lip = pale(tint);
  const h = (t: number): number => { const m = Math.max(0, Math.min(1, (Math.min(t, 1 - t) - 0.1) / 0.2)); return 0.8 + rise * (m * m * (3 - 2 * m)) * (0.82 + 0.18 * Math.sin(Math.PI * t)); };
  const q = (t: number, out: number, zz: number): number[] => { const [x, y] = on(g, t * g.len, out); return [x, y, zz]; };
  for (let i = 0; i < N; i++) {
    const s = i / N, e = (i + 1) / N, a = h(s), b = h(e), tx = [(s * g.len) / 8, 0, (e * g.len) / 8, 0.4];
    k.stucco.quad(q(s, 0.14, z), q(e, 0.14, z), q(e, 0.14, z + b), q(s, 0.14, z + a), tx, tint);
    k.stucco.quad(q(e, -0.5, z), q(s, -0.5, z), q(s, -0.5, z + a), q(e, -0.5, z + b), tx, tint);
    k.trim.quad(q(s, 0.36, z + a), q(e, 0.36, z + b), q(e, -0.7, z + b), q(s, -0.7, z + a), tx, lip);
    k.trim.quad(q(s, 0.36, z + a - 0.34), q(e, 0.36, z + b - 0.34), q(e, 0.36, z + b), q(s, 0.36, z + a), tx, lip);
  }
}

/** The heavy stone moulding under the roof line, the parapet, and the flat roof. Long walls toward us (or all long walls) get the raised curve. */
function cap(k: Kit, p: P[], z: number, tint: THREE.Color, rise: number, all = false, top: Batch = k.roof, light = 1.3): void {
  const f0 = front(p);
  for (const g of edges(p)) {
    bar(k.trim, g.a, g.e, 0.45, z - 0.35, z + 0.12, pale(tint));
    if (rise > 0 && g.len > 6 && (all || (f0 && g.a === f0.a))) crown(k, g, z + 0.12, Math.min(rise, g.len * 0.2), tint);
    else { bar(k.stucco, g.a, g.e, 0.1, z + 0.12, z + 0.85, tint, 0.45); bar(k.trim, g.a, g.e, 0.24, z + 0.85, z + 1.08, pale(tint), 0.6); }
  }
  roof(top, p, z + 0.1, 21, tint.clone().multiplyScalar(light));
}

/** A buttress sweeping out of the wall to the ground, as beside every Balmora door. */
function buttress(k: Kit, at: P, d: P, n: P, z0: number, tall: number, tint: THREE.Color, deep = 1, w = 0.42): void {
  const prof: [number, number][] = [[2.1 * deep, 0], [1.25 * deep, tall * 0.14], [0.65 * deep, tall * 0.45], [0.42 * deep, tall * 0.8], [0.7 * deep, tall + 0.3]];
  const q = (s: number, o: number, z: number): number[] => [at[0] + d[0] * s + n[0] * o, at[1] + d[1] * s + n[1] * o, z0 + z];
  const lip = pale(tint), side = tint.clone().multiplyScalar(0.92);
  for (let i = 0; i + 1 < prof.length; i++) {
    const [o0, h0] = prof[i], [o1, h1] = prof[i + 1], t = [0, h0 / 8, 0.15, h1 / 8];
    k.stucco.quad(q(-w, o0, h0), q(w, o0, h0), q(w, o1, h1), q(-w, o1, h1), t, lip);
    k.stucco.quad(q(w, o0, h0), q(w, 0, h0), q(w, 0, h1), q(w, o1, h1), t, side);
    k.stucco.quad(q(-w, 0, h0), q(-w, o0, h0), q(-w, o1, h1), q(-w, 0, h1), t, side);
  }
  const [o, h] = prof[prof.length - 1];
  k.stucco.quad(q(-w, o, h), q(w, o, h), q(w, -0.1, h), q(-w, -0.1, h), [0, 0, 0.1, 0.1], lip);
}

/** Which bays of a front have a door: one in the middle, or one every fourth bay along a long one. */
const doorBays = (len: number): number[] => { const n = Math.max(1, Math.round(len / BAY)); if (n < 6) return [Math.floor(n / 2)]; const many = Math.floor(n / 4); return Array.from({ length: many }, (_, i) => Math.floor(((i + 0.5) * n) / many)); };

/** Buttresses either side of each door and the steps up to it. */
function doorway(k: Kit, g: Edge, tall: number, tint: THREE.Color): void {
  const n = Math.max(1, Math.round(g.len / BAY)), w = g.len / n;
  for (const bay of doorBays(g.len)) {
    const mid = (bay + 0.5) * w, side = Math.min(2.3, w * 0.58);
    for (const s of [-1, 1]) buttress(k, on(g, mid + s * side), g.d, g.n, 0, tall, tint, 1.25, 0.5);
    [[2, 0.2], [1.4, 0.4], [0.8, 0.6]].forEach(([out, h]) => bar(k.trim, on(g, mid - side + 0.5), on(g, mid + side - 0.5), out, 0, h, tint));
  }
}

/** A stone stair climbing the outside of a wall to the roof, with its solid cheek. */
function stair(k: Kit, g: Edge, z: number, tint: THREE.Color): boolean {
  const run = z * 1.15; if (g.len < run + 1) return false;
  const N = Math.ceil(z / 0.45), from = g.len - run - 0.5;
  for (let i = 0; i < N; i++) bar(k.stucco, on(g, from + (run * i) / N), on(g, from + (run * (i + 1)) / N), 1.9, 0, (z * (i + 1)) / N, i % 2 ? tint : pale(tint));
  return true;
}

/** A tall square wind tower: tapering shaft, dark slots high up, heavy cornice and cap. */
function windtower(k: Kit, c: P, u: P, half: number, z0: number, high: number, tint: THREE.Color): void {
  const v: P = [-u[1], u[0]];
  const square = (h: number): P[] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [c[0] + (u[0] * i + v[0] * j) * h, c[1] + (u[1] * i + v[1] * j) * h] as P);
  const low = square(half), up = square(half * 0.84), z = z0 + high;
  low.forEach((a, i) => {
    const e = low[(i + 1) % 4], A = up[i], E = up[(i + 1) % 4];
    k.stucco.quad([a[0], a[1], z0], [e[0], e[1], z0], [E[0], E[1], z], [A[0], A[1], z], [0, 0, (half * 2) / 8, high / 8], tint);
    const at = (s: number, h: number): number[] => { const t = (h - z0) / high, x = a[0] + (A[0] - a[0]) * t, y = a[1] + (A[1] - a[1]) * t, X = e[0] + (E[0] - e[0]) * t, Y = e[1] + (E[1] - e[1]) * t, len = Math.hypot(X - x, Y - y) || 1; return [x + (X - x) * s + ((Y - y) / len) * 0.07, y + (Y - y) * s - ((X - x) / len) * 0.07, h]; };
    for (const s of [0.24, 0.5, 0.76]) k.wood.quad(at(s - 0.07, z - 3.6), at(s + 0.07, z - 3.6), at(s + 0.07, z - 1.1), at(s - 0.07, z - 1.1), [0, 0, 1, 1], DARK);
  });
  for (const [ring, a, b, out] of [[up, z - 4.4, z - 4, 0.3], [up, z - 0.5, z + 0.25, 0.55], [square(half * 0.6), z + 0.25, z + 1.3, 0]] as [P[], number, number, number][]) ring.forEach((q, i) => bar(k.trim, q, ring[(i + 1) % 4], out, a, b, pale(tint), 0.25));
  roof(k.roof, square(half * 0.6), z + 1.28, 12, WHITE); roof(k.roof, up, z + 0.2, 12, WHITE);
}

const roof = (b: Batch, p: P[], z: number, scale: number, k: THREE.Color): void => {
  const v = p.map(([x, y]) => new THREE.Vector2(x, y));
  for (const [i, j, l] of THREE.ShapeUtils.triangulateShape(v, [])) b.tri([p[i][0], p[i][1], z], [p[j][0], p[j][1], z], [p[l][0], p[l][1], z], [p[i][0] / scale, p[i][1] / scale], [p[j][0] / scale, p[j][1] / scale], [p[l][0] / scale, p[l][1] / scale], k);
};

/** The smallest upright box round a footprint: its middle, long axis and half sizes, and how much of it the footprint fills. */
function box(p: P[]): { c: P; u: P; v: P; L: number; W: number; fill: number } {
  let best = { c: [0, 0] as P, u: [1, 0] as P, v: [0, 1] as P, L: 0, W: 0, fill: 0 }, small = Infinity;
  p.forEach(([x, y], i) => {
    const [a, b] = p[(i + 1) % p.length], len = Math.hypot(a - x, b - y); if (len < 1) return;
    let u: P = [(a - x) / len, (b - y) / len], v: P = [-u[1], u[0]];
    const us = p.map((q) => q[0] * u[0] + q[1] * u[1]), vs = p.map((q) => q[0] * v[0] + q[1] * v[1]);
    let L = (Math.max(...us) - Math.min(...us)) / 2, W = (Math.max(...vs) - Math.min(...vs)) / 2;
    if (L * W * 4 >= small) return;
    small = L * W * 4; const mu = (Math.max(...us) + Math.min(...us)) / 2, mv = (Math.max(...vs) + Math.min(...vs)) / 2, c: P = [u[0] * mu + v[0] * mv, u[1] * mu + v[1] * mv];
    if (W > L) { [L, W] = [W, L]; [u, v] = [v, [-u[0], -u[1]]]; }
    best = { c, u, v, L, W, fill: Math.abs(area(p)) / small };
  });
  return best;
}

function dome(b: Batch, c: P, r: number, z: number, high: number, sides: number, k: THREE.Color): void {
  const R = 4, q = (i: number, j: number): number[] => { const a = (i / sides) * Math.PI * 2 + Math.PI / sides, t = (j / R) * (Math.PI / 2); return [c[0] + Math.cos(a) * Math.cos(t) * r, c[1] + Math.sin(a) * Math.cos(t) * r, z + Math.sin(t) * high]; };
  for (let i = 0; i < sides; i++) for (let j = 0; j < R; j++) b.quad(q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1), [i / 2, j / 4, (i + 1) / 2, (j + 1) / 4], k);
}
const inset = (p: P[], by: number): P[] => { const c = centre(p); return p.map(([x, y]) => { const d = Math.hypot(x - c[0], y - c[1]) || 1, f = Math.max(0.5, 1 - by / d); return [c[0] + (x - c[0]) * f, c[1] + (y - c[1]) * f] as P; }); };

const within = (p: P[], x: number, y: number): boolean => p.reduce((c, [ax, ay], i) => { const [bx, by] = p[(i + 1) % p.length]; return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !c : c; }, false);

/** A small flat-roofed room on a roof: the upper pavilion with its row of square recesses. */
function pavilion(k: Kit, p: P[], z: number, seed: number, tint: THREE.Color, rise = 0, panels = 1): number {
  walls(k, p, z, 1, seed, false, tint, panels);
  cap(k, p, z + STOREY, tint, rise);
  return z + STOREY;
}

const jar = (k: Kit, q: P, z: number, r: number): void => dome(k.stucco, q, r, z, r * 1.7, 7, CLAY);
const shrub = (k: Kit, q: P, z: number): void => { dome(k.stucco, q, 1.1, z, 0.9, 8, CLAY); dome(k.wood, q, 0.95, z + 0.8, 1.5, 7, LEAF); };

/** A broad roof is a quarter of its own: houses stacked on it, as Balmora stacks them, with wind towers, planters and jars between. */
function crowd(k: Kit, p: P[], z: number, seed: number): void {
  const bx = box(p), S = 13;
  for (let s = -bx.L + S / 2; s < bx.L; s += S) for (let t = -bx.W + S / 2; t < bx.W; t += S) {
    const jx = (hash(seed + s * 3.1 + t) - 0.5) * 2.4, jy = (hash(seed + t * 2.7 + s) - 0.5) * 2.4;
    const at = (ds: number, dt: number): P => [bx.c[0] + bx.u[0] * (s + jx + ds) + bx.v[0] * (t + jy + dt), bx.c[1] + bx.u[1] * (s + jx + ds) + bx.v[1] * (t + jy + dt)];
    const h = S * (0.32 + hash(seed + s + t * 9) * 0.12), w = h * (0.72 + hash(s - t) * 0.25);
    let corners = [at(-h, -w), at(h, -w), at(h, w), at(-h, w)];
    if (area(corners) < 0) corners = corners.reverse();
    if (!corners.every(([x, y]) => within(p, x, y))) continue;
    const r = hash(seed * 3 + s * 17 + t * 5), c = at(0, 0), tint = tone(seed + s * 5 + t), f = front(corners);
    if (r < 0.66) {
      const high = r < 0.2 ? 2 : 1, top = z + high * STOREY;
      walls(k, corners, z, high, seed + s + t, false, tint); cap(k, corners, top, tint, r < 0.5 ? 2.2 : 0, false, k.stucco, 1.12);
      if (f) { const mid = f.len / 2; for (const side of [-1.9, 1.9]) buttress(k, on(f, mid + side), f.d, f.n, z, 3.4, tint, 0.8); k.wall.quad([...on(f, mid - 1.8, 0.06), z], [...on(f, mid + 1.8, 0.06), z], [...on(f, mid + 1.8, 0.06), z + 3.7], [...on(f, mid - 1.8, 0.06), z + 3.7], cell(false, 0), tint); }
    } else if (r < 0.73) windtower(k, c, bx.u, h * 0.5, z, 8 + hash(t + s) * 3, tint);
    else if (r < 0.82) for (let i = 0; i < 3; i++) shrub(k, at((hash(seed + i + s) - 0.5) * h * 1.6, (hash(seed + i + t) - 0.5) * w * 1.6), z);
    else if (r < 0.85) { const dye = [new THREE.Color(1, 0.62, 0.55), new THREE.Color(0.62, 0.82, 1), new THREE.Color(1, 0.9, 0.6)][Math.floor(r * 970) % 3]; corners.forEach((q, i) => bar(k.wood, q, [q[0] + 0.3, q[1]], 0.15, z, z + (i < 2 ? 2 : 2.8), WHITE)); k.cloth.quad([corners[0][0], corners[0][1], z + 2], [corners[1][0], corners[1][1], z + 2], [corners[2][0], corners[2][1], z + 2.8], [corners[3][0], corners[3][1], z + 2.8], [0, 0, 2, 1], dye); }
    else for (let i = 0; i < 5; i++) jar(k, at((hash(seed + i * 3 + s) - 0.5) * h * 1.7, (hash(seed + i * 5 + t) - 0.5) * w * 1.7), z, 0.5 + hash(i + s) * 0.35);
  }
}

/** Puts one real footprint up. */
export function raise(k: Kit, b: Bldg, seed: number): void {
  let p = b.p.filter((q, i) => { const n = b.p[(i + 1) % b.p.length]; return Math.hypot(q[0] - n[0], q[1] - n[1]) > 0.4; });
  if (p.length < 3) return;
  if (area(p) < 0) p = [...p].reverse();
  const A = area(p); if (A < 14) return;
  const tint = tone(seed), r = hash(seed + 9), bx = box(p), c = centre(p), name = b.n ?? '', f0 = front(p);
  const storeys = b.h ? Math.max(1, Math.round(b.h / STOREY)) : A < 90 ? 1 : A < 500 ? 1 + Math.floor(hash(seed + 5) * 2.4) : 2 + Math.floor(hash(seed + 5) * 2);
  const shop = /commercial|retail|hotel/.test(b.t) || hash(seed + 7) < 0.3;
  const simple = p.length <= 8 && bx.fill > 0.78;
  const footing = (): void => { for (const g of edges(p)) if (g.len > 2) bar(k.footing, g.a, g.e, 0.22, 0, 0.55, new THREE.Color(1.35, 1.3, 1.22)); };
  const tier = (q: P[], z0: number, n: number, s: number, t: THREE.Color, rise: number, dress = true): number => {
    const z = z0 + n * STOREY;
    walls(k, q, z0, n, s, shop, t); cap(k, q, z, t, rise);
    if (dress && Math.abs(area(q)) > 420) crowd(k, q, z + 0.12, s);
    return z;
  };

  // ---- the depot, known by its real name: a long hall crowned on every side, its two square towers at the end
  if (/Santa Fe Depot|Santa Fe Station|Union Station/i.test(name)) {
    footing(); const z = tier(p, 0, 2, seed, tint, 0, false); if (f0) doorway(k, f0, z - 1, tint);
    const hw = bx.W * 0.55, hl = bx.L * 0.8, hall = [[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]].map(([s, t]) => [bx.c[0] + bx.u[0] * s + bx.v[0] * t, bx.c[1] + bx.u[1] * s + bx.v[1] * t] as P);
    walls(k, hall, z, 2, seed, false, tint, 1); cap(k, hall, z + 2 * STOREY, tint, 5, true);
    for (const s of [-6, 6]) windtower(k, [bx.c[0] + bx.u[0] * bx.L * 0.88 + bx.v[0] * s, bx.c[1] + bx.u[1] * bx.L * 0.88 + bx.v[1] * s], bx.u, 3.6, 0, 30, tint);
    return;
  }

  // ---- towers: they step in as they climb, with their real height, ribbed with buttresses and crowned with wind towers
  if (storeys >= 8) {
    const a = Math.round(storeys * 0.5), bb = Math.round(storeys * 0.3), cc = Math.max(1, storeys - a - bb);
    footing();
    let q = p, z = 0;
    [a, bb, cc].forEach((n, step) => {
      if (step) q = inset(q, 3);
      const z0 = z; walls(k, q, z0, n, seed + step, shop && !step, tint); z = z0 + n * STOREY;
      for (const g of edges(q)) {
        for (let f = 5; f < n - 2; f += 5) bar(k.trim, g.a, g.e, 0.55, z0 + f * STOREY - 0.3, z0 + f * STOREY + 0.3, pale(tint));
        if (g.len < 5) continue;
        const many = Math.max(1, Math.round(g.len / (BAY * 3)));
        for (let j = 0; j < many; j++) buttress(k, on(g, (g.len * j) / many + 0.5), g.d, g.n, z0, n * STOREY, tint, step ? 0.7 : 1.5, 0.55);
      }
      cap(k, q, z, tint, 4);
    });
    if (f0) doorway(k, f0, 2 * STOREY, tint);
    const t = box(q), R = Math.max(2.5, Math.min(t.W, t.L) * 0.34);
    if (r < 0.55) { windtower(k, t.c, t.u, R, z, 10 + R, tint); if (t.L > t.W * 1.4) for (const s of [-0.62, 0.62]) windtower(k, [t.c[0] + t.u[0] * t.L * s, t.c[1] + t.u[1] * t.L * s], t.u, R * 0.7, z, 7, tint); }
    else { const top = inset(q, Math.max(3, t.W * 0.45)); const zz = pavilion(k, top, z, seed, tint, 3); if (r < 0.8) pavilion(k, inset(top, 2.5), zz, seed + 1, tint); }
    return;
  }

  // ---- ordinary houses, shops and halls
  const kind = A > 120 && r < 0.16 ? 'manor' : A > 70 && r < 0.3 ? 'stair' : A > 220 && r < 0.4 ? 'wind' : A > 140 && r < 0.62 ? 'loft' : simple && bx.L > bx.W * 1.7 && r < 0.75 ? 'hall' : A > 120 && r < 0.84 ? 'terrace' : 'house';
  footing();
  const rise = kind === 'hall' ? 4 : hash(seed + 31) < 0.8 ? 2.6 : 0;
  const z = tier(p, 0, storeys, seed, tint, kind === 'manor' ? 0 : rise, kind !== 'manor' && kind !== 'loft');
  if (kind === 'hall') for (const g of edges(p)) if (g.len > 10 && (!f0 || g.a !== f0.a)) crown(k, g, z + 0.12, Math.min(3.5, g.len * 0.15), tint);
  if (kind === 'manor') { const q = inset(p, Math.max(2, bx.W * 0.35)); pavilion(k, q, z + 0.12, seed, tint); }
  else if (kind === 'loft') { const q = inset(p, Math.max(2.5, bx.W * 0.4)); tier(q, z + 0.12, 1, seed + 11, tint, 2.2); }
  else if (kind === 'wind') { const q = p[Math.floor(hash(seed + 13) * p.length)], d = Math.hypot(q[0] - c[0], q[1] - c[1]) || 1; windtower(k, [q[0] - ((q[0] - c[0]) / d) * 3.4, q[1] - ((q[1] - c[1]) / d) * 3.4], bx.u, 2.4, 0, z + 7, tint); }
  else if (kind === 'terrace') { for (let i = 0; i < 5; i++) { const s = (hash(seed + i) - 0.5) * bx.L * 1.1, t = (hash(seed + i + 40) - 0.5) * bx.W * 1.1, q: P = [bx.c[0] + bx.u[0] * s + bx.v[0] * t, bx.c[1] + bx.u[1] * s + bx.v[1] * t]; if (within(p, q[0], q[1])) (i % 2 ? shrub(k, q, z + 0.12) : jar(k, q, z + 0.12, 0.6)); } }
  if (kind === 'stair') { const side = edges(p).filter((g) => g.south > -0.5 && (!f0 || g.a !== f0.a)).sort((a, b) => b.len - a.len)[0]; if (side) stair(k, side, z, tint); }
  // the front: the door between its buttresses, more buttresses along a long wall, a jar or two
  if (f0) {
    doorway(k, f0, Math.min(z - 0.4, 2 * STOREY), tint);
    for (const s of [0.55, f0.len - 0.55]) buttress(k, on(f0, s), f0.d, f0.n, 0, Math.min(z - 0.4, 2 * STOREY), tint, 0.75);
    if (hash(seed + 33) < 0.35) for (let i = 0; i < 3; i++) jar(k, on(f0, 1.6 + i * 0.9, 1), 0, 0.42);
  }
}
