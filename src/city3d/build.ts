// The standing things of the game-style city: every real footprint becomes a building made of the style's wall pieces, at one uniform scale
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

export interface Kit { cloth: Batch; wall: Batch; flat: Batch; tile: Batch; wood: Batch; stone: Batch; plaster: Batch; bronze: Batch }
export const newKit = (): Kit => ({ cloth: new Batch(), wall: new Batch(), flat: new Batch(), tile: new Batch(), wood: new Batch(), stone: new Batch(), plaster: new Batch(), bronze: new Batch() });

// the wall atlas is 4 wide, 2 high: ground bays on top (door, windows, plain, shop), upper bays below (window, three small, plain, balcony)
const cell = (upper: boolean, i: number): number[] => { const u = i / 4, v = upper ? 0 : 0.5; return [u + 0.002, v + 0.002, u + 0.248, v + 0.498]; };
const tone = (s: number, lo = 0.9, hi = 1.08): THREE.Color => { const k = lo + hash(s) * (hi - lo); return new THREE.Color(k, k * (0.97 + hash(s + 1) * 0.05), k * (0.93 + hash(s + 2) * 0.1)); };
const WHITE = new THREE.Color(1, 1, 1);

/** The walls of one tier: whole bays, never stretched by more than a little. */
function walls(k: Kit, p: P[], z0: number, storeys: number, seed: number, shop: boolean, tint: THREE.Color): void {
  let doorEdge = -1, best = 0;
  p.forEach(([x, y], i) => { const [u, v] = p[(i + 1) % p.length], len = Math.hypot(u - x, v - y), south = -(u - x) / (len || 1); if (south > 0.3 && len * south > best) { best = len * south; doorEdge = i; } });
  p.forEach(([x, y], i) => {
    const [u, v] = p[(i + 1) % p.length], len = Math.hypot(u - x, v - y); if (len < 0.6) return;
    const n = Math.max(1, Math.round(len / BAY));
    for (let j = 0; j < n; j++) {
      const ax = x + ((u - x) * j) / n, ay = y + ((v - y) * j) / n, bx = x + ((u - x) * (j + 1)) / n, by = y + ((v - y) * (j + 1)) / n;
      for (let f = 0; f < storeys; f++) {
        const ground = f === 0 && z0 === 0, col = hash(seed + i * 31 + j * 7), r = ground || storeys < 4 ? hash(seed + i * 31 + j * 7 + f * 3) : hash(seed + i + f * 13 + j * 0.01) < 0.05 ? 0.95 : col;
        const c = ground ? (i === doorEdge && j === Math.floor(n / 2) ? 0 : shop && r < 0.45 ? 3 : r < 0.12 ? 0 : r < 0.62 ? 1 : 2) : r < 0.3 ? 0 : r < 0.58 ? 1 : r < 0.92 ? 2 : 3;
        const a = z0 + f * STOREY, b = a + STOREY, t = cell(!ground, c), w = len / n < 2.2 ? [t[0] + 0.06, t[1], t[2] - 0.06, t[3]] : t;
        k.wall.quad([ax, ay, a], [bx, by, a], [bx, by, b], [ax, ay, b], w, tint);
      }
    }
  });
}

/** A box laid along a line: a moulding, a parapet, a beam. */
function bar(b: Batch, a: P, c: P, out: number, z0: number, z1: number, k: THREE.Color, inset = 0): void {
  const dx = c[0] - a[0], dy = c[1] - a[1], len = Math.hypot(dx, dy); if (len < 0.3) return;
  const nx = dy / len, ny = -dx / len;                       // (outward, for an anticlockwise ring)
  const o = (q: P, d: number, z: number): number[] => [q[0] + nx * d, q[1] + ny * d, z];
  const i0 = -inset, t = [0, 0, len / 4, (z1 - z0) / 4];
  b.quad(o(a, out, z0), o(c, out, z0), o(c, out, z1), o(a, out, z1), t, k);
  b.quad(o(a, out, z1), o(c, out, z1), o(c, i0, z1), o(a, i0, z1), t, k);
  b.quad(o(c, i0, z0), o(a, i0, z0), o(a, i0, z1), o(c, i0, z1), t, k);
  b.quad(o(c, out, z0), o(c, i0, z0), o(c, i0, z1), o(c, out, z1), t, k);
  b.quad(o(a, i0, z0), o(a, out, z0), o(a, out, z1), o(a, i0, z1), t, k);
}

/** The swooping raised front of a Hlaalu parapet: low at the ends, lifting into a rounded crown, with a dark timber coping. */
function swoop(k: Kit, a: P, c: P, z: number, rise: number, tint: THREE.Color): void {
  const dx = c[0] - a[0], dy = c[1] - a[1], len = Math.hypot(dx, dy), nx = dy / len, ny = -dx / len, N = 14;
  const h = (t: number): number => { const m = Math.max(0, 1 - Math.abs(t - 0.5) / 0.36); return 0.35 + rise * m * m * (3 - 2 * m); };
  const q = (t: number, d: number, zz: number): number[] => [a[0] + dx * t + nx * d, a[1] + dy * t + ny * d, zz];
  for (let i = 0; i < N; i++) {
    const s = i / N, e = (i + 1) / N, hs = h(s), he = h(e), tx = [s * len / 4, 0, e * len / 4, 1];
    k.plaster.quad(q(s, 0.12, z), q(e, 0.12, z), q(e, 0.12, z + he), q(s, 0.12, z + hs), tx, tint);
    k.plaster.quad(q(e, -0.35, z), q(s, -0.35, z), q(s, -0.35, z + hs), q(e, -0.35, z + he), tx, tint);
    k.wood.quad(q(s, 0.34, z + hs), q(e, 0.34, z + he), q(e, -0.5, z + he), q(s, -0.5, z + hs), tx, WHITE);
    k.wood.quad(q(s, 0.34, z + hs - 0.28), q(e, 0.34, z + he - 0.28), q(e, 0.34, z + he), q(s, 0.34, z + hs), tx, WHITE);
  }
}

/** A flared buttress beside a door or at a corner: the curved "rib" of the rooms, on the outside. */
function fin(k: Kit, at: P, dir: P, n: P, tall: number, tint: THREE.Color): void {
  const prof: [number, number][] = [[1.5, 0], [0.95, tall * 0.18], [0.55, tall * 0.5], [0.36, tall * 0.82], [0.55, tall + 0.35]], w = 0.28;
  const q = (s: number, d: number, z: number): number[] => [at[0] + dir[0] * s + n[0] * d, at[1] + dir[1] * s + n[1] * d, z];
  for (let i = 0; i + 1 < prof.length; i++) {
    const [d0, z0] = prof[i], [d1, z1] = prof[i + 1], t = [0, z0 / 4, 0.3, z1 / 4];
    k.wood.quad(q(-w, d0, z0), q(w, d0, z0), q(w, d1, z1), q(-w, d1, z1), t, WHITE);
    k.plaster.quad(q(w, d0, z0), q(w, 0, z0), q(w, 0, z1), q(w, d1, z1), t, tint);
    k.plaster.quad(q(-w, 0, z0), q(-w, d0, z0), q(-w, d1, z1), q(-w, 0, z1), t, tint);
  }
}

function pier(k: Kit, at: P, d: P, n: P, z0: number, tall: number, tint: THREE.Color): void {
  const prof: [number, number][] = [[1.3, 0], [0.7, Math.min(5, tall * 0.2)], [0.45, tall * 0.6], [0.45, tall - 1.5], [0.85, tall + 0.6]], w = 0.45;
  const q = (s: number, o: number, z: number): number[] => [at[0] + d[0] * s + n[0] * o, at[1] + d[1] * s + n[1] * o, z0 + z];
  const pale = tint.clone().multiplyScalar(1.18);
  for (let i = 0; i + 1 < prof.length; i++) {
    const [o0, h0] = prof[i], [o1, h1] = prof[i + 1], t = [0, h0 / 6, 0.2, h1 / 6];
    k.plaster.quad(q(-w, o0, h0), q(w, o0, h0), q(w, o1, h1), q(-w, o1, h1), t, pale);
    k.wood.quad(q(w, o0, h0), q(w, 0, h0), q(w, 0, h1), q(w, o1, h1), t, WHITE);
    k.wood.quad(q(-w, 0, h0), q(-w, o0, h0), q(-w, o1, h1), q(-w, 0, h1), t, WHITE);
  }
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

/** A rounded tiled vault over a long hall, with timber ribs. */
function vault(k: Kit, c: P, u: P, v: P, L: number, W: number, z: number, high: number, tint: THREE.Color): void {
  const N = 10, q = (s: number, a: number, grow = 1): number[] => { const o = Math.cos(a) * W * grow, up = Math.sin(a) * high * grow; return [c[0] + u[0] * s + v[0] * o, c[1] + u[1] * s + v[1] * o, z + up]; };
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI, b = ((i + 1) / N) * Math.PI;
    k.tile.quad(q(L, a), q(L, b), q(-L, b), q(-L, a), [0, (i * W) / 14, L / 4, ((i + 1) * W) / 14], tint);
    for (let s = -L; s <= L + 0.1; s += (2 * L) / Math.max(1, Math.round(L / 3))) k.wood.quad(q(s + 0.3, a, 1.07), q(s + 0.3, b, 1.07), q(s - 0.3, b, 1.07), q(s - 0.3, a, 1.07), [0, 0, 0.2, 0.2], WHITE);
    for (const s of [L, -L]) { const m: number[] = [c[0] + u[0] * s, c[1] + u[1] * s, z]; if (s > 0) k.plaster.tri(m, q(s, a), q(s, b), [0, 0], [1, 0], [1, 1], tint); else k.plaster.tri(m, q(s, b), q(s, a), [0, 0], [1, 1], [1, 0], tint); }
  }
}

/** A dome, or (with few sides) the faceted cap of a tower. */
function dome(b: Batch, c: P, r: number, z: number, high: number, sides: number, k: THREE.Color): void {
  const R = 4, q = (i: number, j: number): number[] => { const a = (i / sides) * Math.PI * 2 + Math.PI / sides, t = (j / R) * (Math.PI / 2); return [c[0] + Math.cos(a) * Math.cos(t) * r, c[1] + Math.sin(a) * Math.cos(t) * r, z + Math.sin(t) * high]; };
  for (let i = 0; i < sides; i++) for (let j = 0; j < R; j++) b.quad(q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1), [i / 2, j / 4, (i + 1) / 2, (j + 1) / 4], k);
}
const ring = (c: P, r: number, sides: number): P[] => Array.from({ length: sides }, (_, i) => { const a = (i / sides) * Math.PI * 2; return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r] as P; });
function finial(k: Kit, c: P, z: number, h: number): void { dome(k.bronze, c, 0.7, z, 0.9, 8, WHITE); bar(k.bronze, [c[0] - 0.12, c[1]], [c[0] + 0.12, c[1]], 0.12, z + 0.6, z + h, WHITE); }

/** A tower of its own, round or many-sided, with a tiled or bronze crown. */
function turret(k: Kit, c: P, r: number, storeys: number, seed: number, tint: THREE.Color, crown: 'tile' | 'bronze' = 'tile'): void {
  const p = ring(c, r, 8); walls(k, p, 0, storeys, seed, false, tint);
  const z = storeys * STOREY; p.forEach((a, i) => bar(k.wood, a, p[(i + 1) % 8], 0.5, z - 0.2, z + 0.5, WHITE, 0.3));
  dome(crown === 'tile' ? k.tile : k.bronze, c, r + 0.9, z + 0.5, r * 0.95 + 1.5, 8, WHITE); finial(k, c, z + r * 0.95 + 1.8, 3.5);
}

const inset = (p: P[], by: number): P[] => { const c = centre(p); return p.map(([x, y]) => { const d = Math.hypot(x - c[0], y - c[1]) || 1, f = Math.max(0.5, 1 - by / d); return [c[0] + (x - c[0]) * f, c[1] + (y - c[1]) * f] as P; }); };

const within = (p: P[], x: number, y: number): boolean => p.reduce((c, [ax, ay], i) => { const [bx, by] = p[(i + 1) % p.length]; return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !c : c; }, false);

/** A broad roof is a little town of its own: rooms, vaults, domes, gardens, awnings and jars, set out on a grid that follows the building. */
function crowd(k: Kit, p: P[], z: number, seed: number, tint: THREE.Color): void {
  const bx = box(p), S = 11;
  for (let s = -bx.L + S / 2; s < bx.L; s += S) for (let t = -bx.W + S / 2; t < bx.W; t += S) {
    const jx = (hash(seed + s * 3.1 + t) - 0.5) * 3, jy = (hash(seed + t * 2.7 + s) - 0.5) * 3;
    const at = (ds: number, dt: number): P => [bx.c[0] + bx.u[0] * (s + jx + ds) + bx.v[0] * (t + jy + dt), bx.c[1] + bx.u[1] * (s + jx + ds) + bx.v[1] * (t + jy + dt)];
    const h = S * (0.3 + hash(seed + s + t * 9) * 0.1), corners = [at(-h, -h), at(h, -h), at(h, h), at(-h, h)];
    if (!corners.every(([x, y]) => within(p, x, y))) continue;
    const r = hash(seed * 3 + s * 17 + t * 5), c = at(0, 0);
    if (r < 0.2) { walls(k, corners, z, 1, seed + s, false, tint); const top = z + STOREY, mid: number[] = [c[0], c[1], top + 2.6]; corners.forEach((a, i) => { const e = corners[(i + 1) % 4]; k.tile.tri([a[0], a[1], top], [e[0], e[1], top], mid, [0, 0], [1.6, 0], [0.8, 1], WHITE); bar(k.wood, a, e, 0.35, top - 0.15, top + 0.15, WHITE, 0.2); }); }
    else if (r < 0.34) vault(k, c, bx.u, bx.v, h, h * 0.75, z, 2.8, WHITE);
    else if (r < 0.46) { walls(k, ring(c, h * 0.8, 8), z, 1, seed + t, false, tint); dome(r < 0.37 ? k.bronze : k.tile, c, h * 0.95, z + STOREY, h * 0.7, 12, WHITE); finial(k, c, z + STOREY + h * 0.65, 2); }
    else if (r < 0.6) for (let i = 0; i < 4; i++) { const q = at((hash(seed + i + s) - 0.5) * h * 1.6, (hash(seed + i + t) - 0.5) * h * 1.6); dome(k.stone, q, 1.1, z, 0.9, 8, WHITE); dome(k.wood, q, 0.95, z + 0.8, 1.5, 7, new THREE.Color(0.5, 1.6, 0.45)); }
    else if (r < 0.66) { const dye = [new THREE.Color(1, 0.62, 0.55), new THREE.Color(0.62, 0.82, 1), new THREE.Color(1, 0.9, 0.6)][Math.floor(r * 97) % 3]; corners.forEach((a, i) => bar(k.wood, a, [a[0] + 0.3, a[1]], 0.15, z, z + (i < 2 ? 2 : 2.8), WHITE)); k.cloth.quad([corners[0][0], corners[0][1], z + 2], [corners[1][0], corners[1][1], z + 2], [corners[2][0], corners[2][1], z + 2.8], [corners[3][0], corners[3][1], z + 2.8], [0, 0, 2, 1], dye); }
    else if (r < 0.88) for (let i = 0; i < 5; i++) { const q = at((hash(seed + i * 3 + s) - 0.5) * h * 1.7, (hash(seed + i * 5 + t) - 0.5) * h * 1.7); dome(k.tile, q, 0.6 + hash(i + s) * 0.4, z, 1 + hash(i + t), 8, WHITE); }
  }
}

/** One tier: walls, the timber cornice, the parapet and the roof. */
function tier(k: Kit, p: P[], z0: number, storeys: number, seed: number, shop: boolean, tint: THREE.Color, dress = true): number {
  const z = z0 + storeys * STOREY;
  walls(k, p, z0, storeys, seed, shop, tint);
  for (let f = 4; f < storeys - 1; f += 4) p.forEach((a, i) => bar(k.wood, a, p[(i + 1) % p.length], 0.75, z0 + f * STOREY - 0.35, z0 + f * STOREY + 0.35, WHITE, 0));
  if (storeys >= 5) p.forEach((a, i) => {
    const e = p[(i + 1) % p.length], dx = e[0] - a[0], dy = e[1] - a[1], len = Math.hypot(dx, dy); if (len < 3) return;
    const d: P = [dx / len, dy / len], n: P = [dy / len, -dx / len], many = Math.max(1, Math.round(len / (BAY * 3)));
    for (let j = 0; j < many; j++) { const s = (len * j) / many + 0.3; pier(k, [a[0] + d[0] * s, a[1] + d[1] * s], d, n, z0, z - z0, tint); }
  });
  p.forEach((a, i) => { const c = p[(i + 1) % p.length]; bar(k.wood, a, c, 0.35, z - 0.15, z + 0.3, WHITE); bar(k.plaster, a, c, 0.1, z + 0.3, z + 0.95, tint, 0.45); bar(k.wood, a, c, 0.22, z + 0.95, z + 1.15, WHITE, 0.55); });
  roof(k.flat, p, z + 0.28, 17, tone(seed + 4, 0.8, 1.06));
  if (dress && Math.abs(area(p)) > 420) crowd(k, p, z + 0.3, seed, tint);
  return z;
}

/** Puts one real footprint up. */
export function raise(k: Kit, b: Bldg, seed: number): void {
  let p = b.p.filter((q, i) => { const n = b.p[(i + 1) % b.p.length]; return Math.hypot(q[0] - n[0], q[1] - n[1]) > 0.4; });
  if (p.length < 3) return;
  if (area(p) < 0) p = [...p].reverse();
  const A = area(p); if (A < 14) return;
  const tint = tone(seed, 0.88, 1.1), r = hash(seed + 9), bx = box(p), c = centre(p), name = b.n ?? '';
  const storeys = b.h ? Math.max(1, Math.round(b.h / STOREY)) : A < 90 ? 1 : A < 500 ? 1 + Math.floor(hash(seed + 5) * 2.4) : 2 + Math.floor(hash(seed + 5) * 2);
  const shop = /commercial|retail|hotel/.test(b.t) || hash(seed + 7) < 0.3;
  const simple = p.length <= 8 && bx.fill > 0.78;

  // ---- landmarks, recognised by their real names
  if (/Central Library/i.test(name)) { const z = tier(k, p, 0, 4, seed, false, tint); const R = Math.min(bx.W, 24); walls(k, ring(c, R, 12), z, 2, seed, false, tint); dome(k.bronze, c, R + 1.5, z + 2 * STOREY, R * 0.85, 12, WHITE); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; fin(k, [c[0] + Math.cos(a) * R, c[1] + Math.sin(a) * R], [-Math.sin(a), Math.cos(a)], [Math.cos(a), Math.sin(a)], 2 * STOREY + R * 0.5, tint); } finial(k, c, z + 2 * STOREY + R * 0.85, 6); return; }
  if (/Santa Fe Depot|Santa Fe Station|Union Station/i.test(name)) { const z = tier(k, p, 0, 2, seed, false, tint); vault(k, bx.c, bx.u, bx.v, bx.L * 0.82, bx.W * 0.6, z + 0.3, bx.W * 0.45, tint); for (const s of [-4.5, 4.5]) turret(k, [bx.c[0] + bx.u[0] * bx.L * 0.86 + bx.v[0] * s, bx.c[1] + bx.u[1] * bx.L * 0.86 + bx.v[1] * s], 3.6, 7, seed + s, tint, 'bronze'); return; }

  // ---- towers: they step in as they climb, with their real height
  if (storeys >= 8) {
    const a = Math.round(storeys * 0.5), bb = Math.round(storeys * 0.3), cc = storeys - a - bb;
    let z = tier(k, p, 0, a, seed, true, tint); const p2 = inset(p, 3); z = tier(k, p2, z + 0.3, bb, seed + 1, false, tint); const p3 = inset(p2, 3); z = tier(k, p3, z + 0.3, Math.max(1, cc), seed + 2, false, tone(seed + 3));
    const top = box(p3), R = Math.max(3, Math.min(top.W, top.L) * 0.8);
    for (const q of p.filter((_, i) => i % Math.max(1, Math.floor(p.length / 4)) === 0)) fin(k, q, [1, 0], [(q[0] - c[0]) / (Math.hypot(q[0] - c[0], q[1] - c[1]) || 1), (q[1] - c[1]) / (Math.hypot(q[0] - c[0], q[1] - c[1]) || 1)], a * STOREY * 0.7, tint);
    if (/Symphony|America Plaza|Electra/i.test(name) || r < 0.3) { walls(k, ring(top.c, R * 0.7, 8), z, 2, seed, false, tint); dome(k.bronze, top.c, R * 0.85, z + 2 * STOREY, R * 1.6, 8, WHITE); finial(k, top.c, z + 2 * STOREY + R * 1.55, 9); }
    else if (r < 0.65) { dome(k.tile, top.c, R * 1.15, z + 0.4, R * 0.9, 4, WHITE); finial(k, top.c, z + R * 0.9, 4); }
    else vault(k, top.c, top.u, top.v, top.L * 0.8, top.W * 0.7, z + 0.3, Math.min(9, top.W * 0.6), tint);
    return;
  }

  // ---- ordinary houses, shops and halls: a dozen shapes on the same wall pieces
  const kind = simple && A > 120 && bx.L > bx.W * 1.7 && r < 0.45 ? 'hall' : simple && A > 90 && A < 700 && r < 0.16 ? 'dome' : simple && A > 70 && r < 0.46 ? 'tiled' : A > 140 && r < 0.62 ? 'loft' : A > 260 && r < 0.7 ? 'tower' : A > 500 && r < 0.82 ? 'garden' : 'plain';
  const z = tier(k, p, 0, kind === 'hall' ? Math.max(1, storeys - 1) : storeys, seed, shop, tint, kind !== 'hall' && kind !== 'tiled' && kind !== 'dome');
  if (kind === 'hall') vault(k, bx.c, bx.u, bx.v, bx.L * 0.92, bx.W * 0.8, z + 0.35, Math.min(8, bx.W * 0.65), tint);
  else if (kind === 'dome') { const R = bx.W * 0.72; walls(k, ring(bx.c, R, 8), z, 1, seed, false, tint); dome(r < 0.08 ? k.bronze : k.tile, bx.c, R + 0.6, z + STOREY, R * 0.75, 12, WHITE); finial(k, bx.c, z + STOREY + R * 0.7, 2.5); }
  else if (kind === 'tiled') { const q = inset(p, 1.2), top: number[] = [bx.c[0], bx.c[1], z + Math.min(5, bx.W * 0.55)]; q.forEach((a, i) => { const e = q[(i + 1) % q.length], len = Math.hypot(e[0] - a[0], e[1] - a[1]); k.tile.tri([a[0], a[1], z + 0.45], [e[0], e[1], z + 0.45], top, [0, 0], [len / 5, 0], [len / 10, 1.2], WHITE); bar(k.wood, a, e, 0.2, z + 0.35, z + 0.6, WHITE, 0.2); }); }
  else if (kind === 'loft') { const q = inset(p, Math.max(2.5, bx.W * 0.4)); tier(k, q, z + 0.3, 1, seed + 11, false, tone(seed + 12)); }
  else if (kind === 'tower') { const q = p[Math.floor(hash(seed + 13) * p.length)], d = Math.hypot(q[0] - c[0], q[1] - c[1]) || 1; turret(k, [q[0] - ((q[0] - c[0]) / d) * 3.5, q[1] - ((q[1] - c[1]) / d) * 3.5], 3.2, storeys + 2, seed, tint); }
  else if (kind === 'garden') for (let i = 0; i < 7; i++) { const s = (hash(seed + i) - 0.5) * bx.L * 1.2, t = (hash(seed + i + 40) - 0.5) * bx.W * 1.2, q: P = [bx.c[0] + bx.u[0] * s + bx.v[0] * t, bx.c[1] + bx.u[1] * s + bx.v[1] * t]; dome(k.stone, q, 1.3, z + 0.3, 1, 8, WHITE); dome(k.wood, q, 0.9, z + 1.1, 1.3, 6, new THREE.Color(0.55, 1.5, 0.5)); }
  if (kind === 'plain' || kind === 'loft') for (let i = 0; i < 1 + Math.floor(hash(seed + 21) * 3); i++) { const s = (hash(seed + i + 22) - 0.5) * bx.L, t = (hash(seed + i + 30) - 0.5) * bx.W, q: P = [bx.c[0] + bx.u[0] * s + bx.v[0] * t, bx.c[1] + bx.u[1] * s + bx.v[1] * t]; if (i % 2) dome(k.tile, q, 0.9, z + 0.3, 0.9, 10, WHITE); else { bar(k.plaster, [q[0] - 0.8, q[1]], [q[0] + 0.8, q[1]], 0.8, z + 0.3, z + 1.7, tint); bar(k.wood, [q[0] - 1, q[1]], [q[0] + 1, q[1]], 1, z + 1.7, z + 1.95, WHITE); } }
  // the street fronts (those that face us): a swooping crown, and flared ribs beside the door
  let done = false;
  p.forEach((a, i) => {
    const e = p[(i + 1) % p.length], dx = e[0] - a[0], dy = e[1] - a[1], len = Math.hypot(dx, dy), south = -dx / (len || 1);
    if (south < 0.6 || len < 7 || done || kind === 'hall' || kind === 'tiled') return;
    done = true; const d: P = [dx / len, dy / len], n: P = [dy / len, -dx / len];
    if (hash(seed + 31) < 0.7) swoop(k, a, e, z + 0.9, Math.min(3.2, len * 0.16), tint);
    if (A < 900) for (const s of [0.6, len - 0.6]) fin(k, [a[0] + d[0] * s, a[1] + d[1] * s], d, n, Math.min(z, 2 * STOREY), tint);
  });
}
