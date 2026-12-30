// The dragon as a 3D model, posed live from the game's own flight (src/lib/combat/engine.ts, flyDragon): where it is on its ring, which way it is going, its beat, the swoop, and each attack. three.js and the
// model (public/combat/dragon3d/dragon.glb, made from our own pictures: see _tools/gen-dragon-3d.mjs and _tools/dragon3d/) are fetched the first time a dragon is on screen; until they are there, or if they
// cannot be, the painted dragon (dragonDraw.ts) is drawn as before. To go back to the painted dragon altogether: set DRAGON_3D to false, or open the game with ?dragon3d=0.
import type { CombatAssets } from './art';
import type { Enemy, Game } from './engine';
import { ATTACK } from './engine';
import * as V3 from './dragon3dV3';
import * as V8 from './dragon3dV8';
import * as V9 from './dragon3dV9';
import * as V10 from './dragon3dV10';
import * as V11 from './dragon3dV11';
import * as V12 from './dragon3dV12';
import * as V13 from './dragon3dV13';
import * as V14 from './dragon3dV14';
import * as V15 from './dragon3dV15';
import * as V16 from './dragon3dV16';
import * as V17 from './dragon3dV17';
import type { Pose3 } from './dragon3dV17';   // (the newest model's pose: the older ones read what they know of it and ignore the rest)
/** The simple new dragon (the eighth model) is the dragon in the game. ?dragon=4 shows the previous one (kept in localStorage 'eldermaps:dragon4'); ?dragon=8 brings the new one back. */
const use8 = (): boolean => { try { if (/[?&]dragon=4/.test(location.search)) localStorage.setItem('eldermaps:dragon4', '1'); if (/[?&]dragon=8/.test(location.search)) localStorage.removeItem('eldermaps:dragon4'); return localStorage.getItem('eldermaps:dragon4') !== '1'; } catch { return true; } };
/** The simple dragon (the eighth model, with the clawed feet) is the dragon in the game again. ?dragon=9 shows the newest one, made from the owner's reference pictures (kept in localStorage 'eldermaps:dragon9'); ?dragon=8 brings the eighth back; ?dragon=4 shows the one before it. */
const use9 = (): boolean => { try { if (/[?&]dragon=9/.test(location.search)) localStorage.setItem('eldermaps:dragon9', '1'); if (/[?&]dragon=[48]/.test(location.search)) localStorage.removeItem('eldermaps:dragon9'); return localStorage.getItem('eldermaps:dragon9') === '1'; } catch { return false; } };
/** The thin sleek dragon made from the reference pictures alone (the tenth model) is the dragon in the game. To go back to the one before it (the eighth, with the clawed feet) open the game with ?dragon=8; ?dragon=9 shows the charcoal one, ?dragon=4 the one before; ?dragon=10 brings the tenth back. The choice is kept in localStorage ('eldermaps:dragon10off'). */
const use10 = (): boolean => { try { if (/[?&]dragon=10/.test(location.search)) localStorage.removeItem('eldermaps:dragon10off'); else if (/[?&]dragon=/.test(location.search)) localStorage.setItem('eldermaps:dragon10off', '1'); return localStorage.getItem('eldermaps:dragon10off') !== '1'; } catch { return true; } };
/** The sixth model (very thin, with bird-like legs and addax horns) is shown only with ?dragon=11 (kept in localStorage 'eldermaps:dragon11'); any other ?dragon= value turns it off. The fifth is the default. */
const use11 = (): boolean => { try { if (/[?&]dragon=11/.test(location.search)) localStorage.setItem('eldermaps:dragon11', '1'); else if (/[?&]dragon=/.test(location.search)) localStorage.removeItem('eldermaps:dragon11'); return localStorage.getItem('eldermaps:dragon11') === '1'; } catch { return false; } };
/** The seventh model (made from one plain request: a fearsome dragon like Skyrim's) is the default. ?dragon=10 (or any other ?dragon= value) turns it off and brings back the fifth (or the one asked for); ?dragon=12 turns it on again. */
const use12 = (): boolean => { try { if (/[?&]dragon=12/.test(location.search)) localStorage.removeItem('eldermaps:dragon12off'); else if (/[?&]dragon=/.test(location.search)) localStorage.setItem('eldermaps:dragon12off', '1'); return localStorage.getItem('eldermaps:dragon12off') !== '1'; } catch { return true; } };
/** The eighth model (made from the pictures of the very first, painted dragon: short tucked legs, broad wings) is the default. ?dragon=10 (or any other ?dragon= value) turns it off and brings back the fifth (or the one asked for); ?dragon=13 turns it on again. */
const use13 = (): boolean => { try { if (/[?&]dragon=13/.test(location.search)) localStorage.removeItem('eldermaps:dragon13off'); else if (/[?&]dragon=/.test(location.search)) localStorage.setItem('eldermaps:dragon13off', '1'); return localStorage.getItem('eldermaps:dragon13off') !== '1'; } catch { return true; } };
/** The ninth model (made from the owner's picture of a slender teal dragon: pale belly, long neck, two hind legs only) is the default. ?dragon=13 (or any other ?dragon= value) turns it off and brings back the eighth (or the one asked for); ?dragon=14 turns it on again. */
const use14 = (): boolean => { try { if (/[?&]dragon=14/.test(location.search)) localStorage.removeItem('eldermaps:dragon14off'); else if (/[?&]dragon=/.test(location.search)) localStorage.setItem('eldermaps:dragon14off', '1'); return localStorage.getItem('eldermaps:dragon14off') !== '1'; } catch { return true; } };
/** The tenth model (smooth and sleek, human-like thighs and a dog-like lower leg, no front limbs, deep-set eyes) is the default. ?dragon=14 (or any other ?dragon= value) turns it off and brings back the ninth (or the one asked for); ?dragon=15 turns it on again. */
const use15 = (): boolean => { try { if (/[?&]dragon=15/.test(location.search)) localStorage.removeItem('eldermaps:dragon15off'); else if (/[?&]dragon=/.test(location.search)) localStorage.setItem('eldermaps:dragon15off', '1'); return localStorage.getItem('eldermaps:dragon15off') !== '1'; } catch { return true; } };
/** The eleventh model (the charcoal Nordic dragon; its wings beat from the shoulder) is the default. ?dragon=15 (or any other ?dragon= value) turns it off and brings back the tenth (or the one asked for); ?dragon=16 turns it on again. */
const use16 = (): boolean => { try { if (/[?&]dragon=16/.test(location.search)) localStorage.removeItem('eldermaps:dragon16off'); else if (/[?&]dragon=/.test(location.search)) localStorage.setItem('eldermaps:dragon16off', '1'); return localStorage.getItem('eldermaps:dragon16off') !== '1'; } catch { return true; } };
/** The twelfth model (long and lean, heavy feet, rears up to attack) is the default. ?dragon=16 (or any other ?dragon= value) turns it off; ?dragon=17 turns it on again. */
const use17 = (): boolean => { try { if (/[?&]dragon=17/.test(location.search)) localStorage.removeItem('eldermaps:dragon17off'); else if (/[?&]dragon=/.test(location.search)) localStorage.setItem('eldermaps:dragon17off', '1'); return localStorage.getItem('eldermaps:dragon17off') !== '1'; } catch { return true; } };
const DM = () => (use17() ? V17 : use16() ? V16 : use15() ? V15 : use14() ? V14 : use13() ? V13 : use12() ? V12 : use11() ? V11 : use10() ? V10 : use9() ? V9 : use8() ? V8 : V3);
import { drawCloseBreath, drawDragon, drawJet } from './dragonDraw';

export const DRAGON_3D = true;
const enabled = (): boolean => DRAGON_3D && !(typeof location !== 'undefined' && /[?&]dragon3d=0/.test(location.search));

/** The hind legs, made again from scratch: the model's own legs (short stubs that splay out of the sides and sweep back) are cut away, and a leg is built under each side of the body the way a person's is hung: a thigh that comes down and forward to the knee, a shin that goes down and back to the ankle (with the dog-leg dewclaw spur behind it), then the foot with three toes, each ending in a curved talon. */
function legsAndClaws(T: THREE, g0: import('three').BufferGeometry, mergeGeometries: (g: import('three').BufferGeometry[]) => import('three').BufferGeometry | null): import('three').BufferGeometry {
  const g = g0, pos = g.attributes.position, uv = g.attributes.uv;
  type V3 = [number, number, number];
  // 1. the old legs away: every triangle of the lower side of the body (below the belly's keel at the sides) goes
  const old = (i: number): boolean => { const x = Math.abs(pos.getX(i)), y = pos.getY(i), z = pos.getZ(i); return x > 0.035 && x < 0.2 && y < -0.262 && z > -0.2 && z < 0.2; };
  const idx = g.index ? Array.from(g.index.array) : null;
  if (idx) { const keep: number[] = []; for (let t = 0; t < idx.length; t += 3) if (!(old(idx[t]) && old(idx[t + 1]) && old(idx[t + 2]))) keep.push(idx[t], idx[t + 1], idx[t + 2]); g.setIndex(keep); }
  // the skin the new legs wear: a point of the belly's own picture
  let near = 0, nd = 1e9; for (let i = 0; i < pos.count; i++) { const d = Math.hypot(pos.getX(i) - 0.12, pos.getY(i) + 0.02, pos.getZ(i) + 0.02); if (d < nd) { nd = d; near = i; } }
  const u0 = uv ? uv.getX(near) : 0.5, v0 = uv ? uv.getY(near) : 0.5;
  // a smooth tube along a path (Catmull-Rom), with its own radius at each point and closed at both ends
  const tube = (pts: V3[], radii: number[], ring = 9, sub = 5): import('three').BufferGeometry => {
    const P: V3[] = [], R: number[] = [];
    for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < sub; k++) { const t = k / sub, p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)]; const cr = (a: number, b: number, c: number, d: number): number => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t); P.push([cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1]), cr(p0[2], p1[2], p2[2], p3[2])]); R.push(radii[i] + (radii[i + 1] - radii[i]) * t); }
    P.push(pts[pts.length - 1]); R.push(radii[radii.length - 1]);
    const pa: number[] = [], ua: number[] = [], ia: number[] = [];
    for (let i = 0; i < P.length; i++) {
      const p = P[i], q = P[Math.min(P.length - 1, i + 1)], r0 = P[Math.max(0, i - 1)];
      let tx = q[0] - r0[0], ty = q[1] - r0[1], tz = q[2] - r0[2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      // two directions across the tube (the side one is the x axis taken out of the tangent)
      let sx = 1 - tx * tx, sy = -tx * ty, sz = -tx * tz; const sl = Math.hypot(sx, sy, sz) || 1; sx /= sl; sy /= sl; sz /= sl;
      const ux = ty * sz - tz * sy, uy = tz * sx - tx * sz, uz = tx * sy - ty * sx;
      const rr = i === 0 || i === P.length - 1 ? R[i] * 0.15 : R[i];
      for (let k = 0; k < ring; k++) { const an = (k / ring) * Math.PI * 2, c = Math.cos(an) * rr, sn = Math.sin(an) * rr * 0.9; pa.push(p[0] + sx * c + ux * sn, p[1] + sy * c + uy * sn, p[2] + sz * c + uz * sn); ua.push(u0, v0); }
    }
    for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < ring; k++) { const a0 = i * ring + k, a1 = i * ring + ((k + 1) % ring), b0 = (i + 1) * ring + k, b1 = (i + 1) * ring + ((k + 1) % ring); ia.push(a0, b0, a1, a1, b0, b1); }
    const tg = new T.BufferGeometry(); tg.setAttribute('position', new T.Float32BufferAttribute(pa, 3)); tg.setAttribute('uv', new T.Float32BufferAttribute(ua, 2)); tg.setIndex(ia); tg.computeVertexNormals(); return tg;
  };
  const legs: import('three').BufferGeometry[] = [], claws: import('three').BufferGeometry[] = [];
  for (const sd of [-1, 1]) {
    const X = (x: number): number => sd * x;
    // the legs are drawn 20% smaller (about the hip) and the feet 40% smaller (about the ankle) than they were first built
    const KL = 0.8, KF = 0.6, hip: V3 = [X(0.074), -0.2, 0.02];
    const L = (p: V3): V3 => [hip[0] + (p[0] - hip[0]) * KL, hip[1] + (p[1] - hip[1]) * KL, hip[2] + (p[2] - hip[2]) * KL];
    const ankle0: V3 = [X(0.082), -0.335, -0.002], ankle = L(ankle0);
    const F = (p: V3): V3 => [ankle[0] + (p[0] - ankle0[0]) * KF, ankle[1] + (p[1] - ankle0[1]) * KF, ankle[2] + (p[2] - ankle0[2]) * KF];
    const knee: V3 = L([X(0.094), -0.245, 0.062]), heel: V3 = F([X(0.082), -0.352, -0.012]), toe: V3 = F([X(0.082), -0.356, 0.058]);
    // ONE tapering limb, hip (inside the body) to knee to ankle to heel, so it has no joints to show
    legs.push(tube([L([X(0.074), -0.2, 0.02]), L([X(0.082), -0.235, 0.045]), knee, L([X(0.09), -0.29, 0.032]), L([X(0.084), -0.32, 0.01]), ankle, heel], [0.042 * KL, 0.036 * KL, 0.03 * KL, 0.021 * KL, 0.018 * KL, 0.016 * KL, 0.015 * KF], 16, 7));
    legs.push(tube([heel, F([X(0.082), -0.357, 0.02]), toe], [0.016 * KF, 0.017 * KF, 0.014 * KF], 12, 5));
    // the toes: three, fanned a little, each ending in a talon that hooks forward and then down
    const talon = (base: V3, fx: number, len: number, r0: number): void => {
      const p = (t: number): V3 => [base[0] + fx * 0.02 * KF * t, base[1] - len * (0.1 * t + 0.85 * t * t) , base[2] + len * 0.78 * (1 - (1 - t) * (1 - t)) * (1 - 0.25 * t)];
      const pts: V3[] = [p(0), p(0.3), p(0.62), p(1)]; claws.push(tube(pts, [r0, r0 * 0.78, r0 * 0.5, r0 * 0.12], 10, 5));
    };
    for (const fx of [-1, 0, 1]) {
      const tb: V3 = [toe[0] + sd * fx * 0.026 * KF, toe[1] + 0.004 * KF, toe[2] + 0.004 * KF];
      legs.push(tube([[toe[0], toe[1] + 0.002 * KF, toe[2] - 0.012 * KF], [toe[0] + sd * fx * 0.014 * KF, toe[1] + 0.004 * KF, toe[2] + 0.006 * KF], tb], [0.012 * KF, 0.011 * KF, 0.01 * KF], 10, 3));
      talon(tb, sd * fx * 0.6, 0.05 * KF, 0.0095 * KF);
    }
    // the dewclaw: the spur behind the ankle that makes the dog-leg, before the foot
    claws.push(tube([[ankle[0], ankle[1] + 0.018 * KF, ankle[2] - 0.008 * KF], [ankle[0], ankle[1] + 0.006 * KF, ankle[2] - 0.034 * KF], [ankle[0], ankle[1] - 0.016 * KF, ankle[2] - 0.052 * KF]], [0.011 * KF, 0.008 * KF, 0.002 * KF], 6, 4));
  }
  g.computeVertexNormals();
  for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
  const legFrom = g.attributes.position.count;
  const from = g.attributes.position.count + legs.reduce((n, x) => n + x.attributes.position.count, 0);
  const merged = mergeGeometries([g, ...legs, ...claws]);
  if (!merged) return g;
  merged.userData.clawFrom = from; merged.userData.legFrom = legFrom;
  return merged;
}
const ease = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x));
const seg = (t: number, a: number, b: number): number => ease((t - a) / (b - a));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Blends two angles the SHORT way round (a plain blend can go nearly half a turn the wrong way: the dragon then spins like a horse on a pole). */
const lerpAngle = (a: number, b: number, t: number): number => a + (((b - a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI) * t;
const wrap = (a: number): number => ((a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;

type THREE = typeof import('three');
interface Parts { T: THREE; renderer: import('three').WebGLRenderer; scene: import('three').Scene; camera: import('three').PerspectiveCamera; root: import('three').Group; model: import('three').Object3D; base: number; flap: { m: import('three').Mesh; orig: Float32Array }[]; SIZE: number }
let parts: Parts | null = null, loading = false, failed = false;
const SIZE = 512;
/** The wing is bent about the shoulder, the tail swings, the neck and head pitch (in the model's own units, before it is centred and scaled). */
const SHOULDER = { x0: 0.065, xm: 0.42, y0: -0.07 };   // (the wing turns on the real shoulder joint, where the upper arm meets the chest)
let flapBase = 0, flapBaseT = 0;
const HIDE = new Set([1]);   // the floating fragments of the model

async function load(): Promise<void> {
  if (loading || parts || failed) return;
  loading = true;
  try {
    const T = (await import('three')) as THREE;
    const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
    const { mergeVertices, mergeGeometries } = await import('three/examples/jsm/utils/BufferGeometryUtils.js');
    const canvas = document.createElement('canvas'); canvas.width = SIZE; canvas.height = SIZE;
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true });
    renderer.setPixelRatio(1); renderer.setSize(SIZE, SIZE, false); renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.5;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, 0.1, 100); camera.position.set(0, 0, 6.4);
    scene.add(new T.HemisphereLight(0xffe8d0, 0x6a5a78, 3.4));
    const sun = new T.DirectionalLight(0xfff0dd, 4.2); sun.position.set(-2, 3, 3); scene.add(sun);
    const rim = new T.DirectionalLight(0x9fb4ff, 0.8); rim.position.set(3, 1, -2); scene.add(rim);
    const root = new T.Group(); scene.add(root);
    const gltf = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}combat/dragon3d/dragon.glb`);
    const meshes: import('three').Mesh[] = []; gltf.scene.traverse((o) => { if ((o as import('three').Mesh).isMesh) meshes.push(o as import('three').Mesh); });
    for (const m of meshes) {
      // the floating fragments are left out, the rest is shaded smooth
      let g = m.geometry; const pos = g.attributes.position, n = pos.count, idx = g.index ? Array.from(g.index.array) : Array.from({ length: n }, (_, i) => i);
      const rep = new Map<string, number>(), parent = new Int32Array(n);
      for (let i = 0; i < n; i++) { const k = Math.round(pos.getX(i) * 4000) + ',' + Math.round(pos.getY(i) * 4000) + ',' + Math.round(pos.getZ(i) * 4000); const r = rep.get(k); if (r !== undefined) parent[i] = r; else { rep.set(k, i); parent[i] = i; } }
      const weld = Int32Array.from(parent);
      const find = (a: number): number => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
      for (let t = 0; t < idx.length; t += 3) { const a = find(idx[t]); for (const o of [idx[t + 1], idx[t + 2]]) { const b = find(o); if (a !== b) parent[b] = a; } }
      const size = new Map<number, number>(); for (let t = 0; t < idx.length; t += 3) { const r = find(idx[t]); size.set(r, (size.get(r) ?? 0) + 1); }
      const order = [...size.entries()].sort((a, b) => b[1] - a[1]), biggest = order[0][1];
      const hideRoots = new Set(order.filter(([, c], i) => HIDE.has(i) || c < biggest * 0.04).map(([r]) => r));
      // the front pair of legs is taken off altogether (a dragon's wings are its arms): the triangles of the lower leg, in front of the middle of the body, and then any scrap left loose by it
      const leg = (v: number): boolean => pos.getY(v) < -0.13 && pos.getZ(v) > 0.03 && pos.getZ(v) < 0.4 && Math.abs(pos.getX(v)) > 0.14;
      let keep: number[] = []; for (let t = 0; t < idx.length; t += 3) if (!hideRoots.has(find(idx[t])) && !(leg(idx[t]) && leg(idx[t + 1]) && leg(idx[t + 2]))) keep.push(idx[t], idx[t + 1], idx[t + 2]);
      { const p2 = Int32Array.from(weld); const f2 = (a: number): number => { while (p2[a] !== a) { p2[a] = p2[p2[a]]; a = p2[a]; } return a; }; for (let t = 0; t < keep.length; t += 3) { const a = f2(keep[t]); for (const o of [keep[t + 1], keep[t + 2]]) { const b = f2(o); if (a !== b) p2[b] = a; } } const sz = new Map<number, number>(); for (let t = 0; t < keep.length; t += 3) { const r = f2(keep[t]); sz.set(r, (sz.get(r) ?? 0) + 1); } const big = Math.max(...sz.values()); const k2: number[] = []; for (let t = 0; t < keep.length; t += 3) if ((sz.get(f2(keep[t])) ?? 0) >= big * 0.04) k2.push(keep[t], keep[t + 1], keep[t + 2]); keep = k2; }
      g.setIndex(keep); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); g = legsAndClaws(T, g, mergeGeometries as never); g.computeVertexNormals(); m.geometry = g;
      { const P = g.attributes.position, col = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const ax = Math.abs(P.getX(i)); const t = Math.min(1, Math.max(0, (ax - 0.2) / 0.22)), u = t * t * (3 - 2 * t); col[i * 3] = 0.6 + 0.5 * u; col[i * 3 + 1] = 0.56 + 0.34 * u; col[i * 3 + 2] = 0.62 + 0.2 * u; } { const cf = g.userData.clawFrom as number | undefined, lf = g.userData.legFrom as number | undefined; if (cf !== undefined && lf !== undefined) { for (let i = lf; i < cf; i++) { col[i * 3] = 1.25; col[i * 3 + 1] = 1.12; col[i * 3 + 2] = 1.25; } for (let i = cf; i < P.count; i++) { col[i * 3] = 0.42; col[i * 3 + 1] = 0.37; col[i * 3 + 2] = 0.33; } } } g.setAttribute('color', new T.BufferAttribute(col, 3)); }
      const mat = m.material as import('three').MeshStandardMaterial; mat.side = T.DoubleSide; mat.metalness = 0.12; mat.vertexColors = true;
      const img = mat.map?.image as CanvasImageSource & { width: number; height: number } | undefined;
      if (img) { const v = detail(T, mat, img); if (v) SKINS.set(m, v); }
    }
    const box = new T.Box3().setFromObject(gltf.scene), sz = box.getSize(new T.Vector3()), c = box.getCenter(new T.Vector3());
    gltf.scene.position.sub(c); const base = 2.2 / Math.max(sz.x, sz.y, sz.z); root.scale.setScalar(base); root.add(gltf.scene);
    if (import.meta.env.DEV) (window as unknown as { __d3dMeshes?: unknown }).__d3dMeshes = meshes;
    parts = { T, renderer, scene, camera, root, model: gltf.scene, base, SIZE, flap: meshes.map((m) => ({ m, orig: Float32Array.from(m.geometry.attributes.position.array as ArrayLike<number>) })) };
  } catch { failed = true; }
  loading = false;
}

/** Detail from the painted texture itself: relief where the paint is light (scales, wing veins), firmer colour, and a shine that follows the scales. */
const SKINS = new WeakMap<object, { fire: import('three').MeshStandardMaterial; ice: import('three').MeshStandardMaterial }>();
function detail(T: THREE, mat: import('three').MeshStandardMaterial, img: CanvasImageSource & { width: number; height: number }): { fire: import('three').MeshStandardMaterial; ice: import('three').MeshStandardMaterial } | null {
  const w = img.width, h = img.height, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d', { willReadFrequently: true }); if (!g) return null;
  g.drawImage(img, 0, 0);
  const src = g.getImageData(0, 0, w, h), lum = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) lum[i] = (0.3 * src.data[i * 4] + 0.59 * src.data[i * 4 + 1] + 0.11 * src.data[i * 4 + 2]) / 255;
  const R = 6, blur = new Float32Array(w * h), soft = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { let acc = 0; for (let x = -R; x <= R; x++) acc += lum[y * w + Math.min(w - 1, Math.max(0, x))]; for (let x = 0; x < w; x++) { blur[y * w + x] = acc / (2 * R + 1); acc += lum[y * w + Math.min(w - 1, x + R + 1)] - lum[y * w + Math.max(0, x - R)]; } }
  for (let x = 0; x < w; x++) { let acc = 0; for (let y = -R; y <= R; y++) acc += blur[Math.min(h - 1, Math.max(0, y)) * w + x]; for (let y = 0; y < h; y++) { soft[y * w + x] = acc / (2 * R + 1); acc += blur[Math.min(h - 1, y + R + 1) * w + x] - blur[Math.max(0, y - R) * w + x]; } }
  const bump = g.createImageData(w, h), rough = g.createImageData(w, h), col = g.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const d = lum[i] - soft[i], v = Math.max(0, Math.min(1, 0.5 + d * 5.5 + (lum[i] - 0.3) * 0.6));
    bump.data[i * 4] = bump.data[i * 4 + 1] = bump.data[i * 4 + 2] = v * 255; bump.data[i * 4 + 3] = 255;
    const r = Math.max(0.28, Math.min(0.95, 0.95 - lum[i] * 1.1)); rough.data[i * 4] = rough.data[i * 4 + 1] = rough.data[i * 4 + 2] = r * 255; rough.data[i * 4 + 3] = 255;
    // more colour: a firmer contrast and a richer tone
    const lm = lum[i];
    const nz = Math.sin(i * 12.9898 + (i % w) * 78.233) * 43758.5453, sp = nz - Math.floor(nz) > 0.965 ? 0.38 : 0;   // (a speckle of lighter grey here and there)
    for (let k = 0; k < 3; k++) { let c = src.data[i * 4 + k] / 255; c = (c - 0.35) * 1.5 + 0.35; c = lm + (c - lm) * 1.3; c = c + (0.72 - c) * sp; col.data[i * 4 + k] = Math.max(0, Math.min(255, c * 255 * 1.12)); } col.data[i * 4 + 3] = 255;
  }
  // the glow under the skin: faint veins in the creases between the scales (where the paint is darker than round about), and the eyes (the red of the paint), in fire or in frost
  const eyeAt = (i: number): boolean => { const r = src.data[i * 4], gg = src.data[i * 4 + 1]; return r > 185 && gg < 115 && r - gg > 85; };
  const glow = (rgb: [number, number, number], iceEyes: boolean) => {
    const em = g.createImageData(w, h), cc = g.createImageData(w, h); cc.data.set(col.data);
    for (let i = 0; i < w * h; i++) {
      const crease = Math.max(0, Math.min(1, (soft[i] - lum[i] - 0.03) * 8));
      const eye = eyeAt(i);
      const k = eye ? 1 : crease * 0.3;
      em.data[i * 4] = rgb[0] * k; em.data[i * 4 + 1] = rgb[1] * k; em.data[i * 4 + 2] = rgb[2] * k; em.data[i * 4 + 3] = 255;
      if (eye && iceEyes) { cc.data[i * 4] = 120; cc.data[i * 4 + 1] = 200; cc.data[i * 4 + 2] = 255; }
    }
    return { em, cc };
  };
  const make = (v: { em: ImageData; cc: ImageData }, m: import('three').MeshStandardMaterial) => { const cm = mk(v.cc); cm.colorSpace = T.SRGBColorSpace; m.map = cm; const e2 = mk(v.em); e2.colorSpace = T.SRGBColorSpace; m.emissiveMap = e2; m.emissive = new T.Color(1, 1, 1); m.emissiveIntensity = 1; m.needsUpdate = true; };
  const mk = (data: ImageData) => { const c2 = document.createElement('canvas'); c2.width = w; c2.height = h; c2.getContext('2d')?.putImageData(data, 0, 0); const t = new T.CanvasTexture(c2); t.flipY = false; t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
  mat.bumpMap = mk(bump); mat.bumpScale = 3.2; mat.roughnessMap = mk(rough); mat.roughness = 1;
  const iceMat = mat.clone();
  make(glow([255, 112, 36], false), mat); make(glow([110, 190, 255], true), iceMat);
  return { fire: mat, ice: iceMat };
}

/** How squarely it faces the player (1 facing, 0 side-on or away): the wing flaps differently then. */
const frontness = (yaw: number): number => Math.min(1, Math.max(0, (Math.cos(yaw) - 0.7) / 0.3));
interface Pose { yaw: number; pitch: number; roll: number; flap: number; /** The same beat a moment later: what the elbow and the tip follow, so the wing bends in one wave from the shoulder out. */ flap2: number; tail: number; neck: number; thrust: number; headYaw: number; scale: number }
const REST: Pose = { yaw: 0, pitch: 0.15, roll: 0, flap: 0.2, flap2: 0.2, tail: 0, neck: 0, thrust: 0, headYaw: 0, scale: 0.8 };
let lastDeformKey = 'none';
/** Bends the wings, tail, neck and head into the pose, and draws it (to the spare canvas). */
function render(p: Parts, q: Pose, element: 'fire' | 'ice' | 'shock', time: number): void {
  for (const { m } of p.flap) { const v = SKINS.get(m); if (v) { const mm = element === 'fire' ? v.fire : v.ice; m.material = mm; mm.emissiveIntensity = 0.85 + 0.25 * Math.sin(time * 1.7); } }
  const key = [q.flap, q.flap2, q.yaw, q.tail, q.neck, q.thrust, q.headYaw, time * 30].map((v) => v.toFixed(3)).join() + (lastDeformKey === 'none' ? 'first' : '');
  if (key !== lastDeformKey) {
    lastDeformKey = key;
    // the slow average of the flap: only the BEAT heaves the shoulder (the held pose of a mode does not)
    { const dtb = Math.min(0.1, Math.max(0, time - flapBaseT)); flapBase = flapBaseT === 0 ? q.flap : flapBase + (q.flap - flapBase) * Math.min(1, dtb * 1.6); flapBaseT = time || 1e-6; }
    const sm = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    for (const { m, orig } of p.flap) {
      const pa = m.geometry.attributes.position, legFromI = (m.geometry.userData.legFrom as number | undefined) ?? Infinity;
      for (let i = 0; i < pa.count; i++) {
        let x = orig[i * 3], y = orig[i * 3 + 1], zz = orig[i * 3 + 2];
        const isLeg = i >= legFromI;   // (a leg or a foot: it moves with the body as one rigid piece, read at the hip, so the wing's turning, the neck and the tail cannot stretch or squeeze it)
        const z = zz, zw = isLeg ? 0 : zz, side = x >= 0 ? 1 : -1, w0 = Math.min(1, Math.max(0, (Math.abs(x) - SHOULDER.x0) / (SHOULDER.xm - SHOULDER.x0))), w = w0 * w0 * (3 - 2 * w0);
        const ws0 = Math.min(1, Math.max(0, (Math.abs(x) - 0.1) / 0.16)), ws = ws0 * ws0 * (3 - 2 * ws0);   // (the wing's root swings with the shoulder, ahead of the rest)
        if (!isLeg && (w > 0 || ws > 0) && (q.flap !== 0 || q.flap2 !== 0)) { const fr = frontness(q.yaw), wsF = sm(0.05, 0.085, Math.abs(x)), weF = sm(0.22, 0.32, Math.abs(x)), thOld = q.flap * 0.72 * ws + q.flap2 * 0.4 * w, thFront = q.flap * 0.95 * wsF + 0.35 * (q.flap - q.flap2) * weF, th = (thOld * (1 - fr) + thFront * fr) * side, dx = x - side * SHOULDER.x0, dy = y - SHOULDER.y0; x = side * SHOULDER.x0 + dx * Math.cos(th) - dy * Math.sin(th); y = SHOULDER.y0 + dx * Math.sin(th) + dy * Math.cos(th); }
        // the shoulder itself heaves with the beat (the muscle of the chest lifts and drops the root of the wing, so the shoulder, the elbow and the tip go up and come down together as ONE flap, not only a hinge at the elbow): the whole wing is carried up or down by it, the more so the nearer the root
        if (false && !isLeg && q.flap !== 0) { const sh0 = Math.min(1, Math.max(0, (Math.abs(x) - 0.05) / 0.12)), sh = sh0 * sh0 * (3 - 2 * sh0); y += 0.2 * (q.flap - flapBase) * sh; }
        if (q.tail) { const wt = sm(-0.08, -0.5, zw); if (wt > 0) { const th2 = q.tail * wt, dz = z + 0.08; const nx = x * Math.cos(th2) + dz * Math.sin(th2), nz = -x * Math.sin(th2) + dz * Math.cos(th2); x = nx; zz = nz - 0.08; } }
        if (q.neck || q.thrust || q.headYaw) { const wn = sm(0.12, 0.42, zw); if (wn > 0) { const th3 = (q.neck || 0) * wn, dy = y - 0.1, dz2 = z - 0.12; y = 0.1 + dy * Math.cos(th3) - dz2 * Math.sin(th3); zz = 0.12 + dy * Math.sin(th3) + dz2 * Math.cos(th3) + (q.thrust || 0) * wn; const th4 = (q.headYaw || 0) * wn, nx2 = x * Math.cos(th4) + (zz - 0.12) * Math.sin(th4); zz = -x * Math.sin(th4) + (zz - 0.12) * Math.cos(th4) + 0.12; x = nx2; } }
        // the body snakes: a wave runs from the shoulders down the spine and the tail (the further back, the wider), the body heaving a little with it, as a flying dragon's does
        { const back = sm(0.2, -0.55, zw), mid = 0.18 + 0.82 * back, head = 1 - sm(0.3, 0.45, zw), ph = time * 5.2 - zw * 7.5; x += 0.085 * mid * head * Math.sin(ph) * (zw < 0.3 ? 1 : 0.3); y += 0.035 * mid * head * Math.sin(ph - 1.1) + 0.02 * back * Math.sin(time * 5.2 * 2 - 0.6); }
        // the middle of the body is slimmed a little (the front legs are not in the model any more: see where it is loaded)
        
        if (Math.abs(x) < 0.26 && y < 0.07) x *= 1 - 0.07 * sm(-0.32, -0.05, zz) * sm(0.34, 0.1, zz) * (1 - sm(0.12, 0.26, Math.abs(x)));
        pa.setXYZ(i, x, y, zz);
      }
      pa.needsUpdate = true; m.geometry.computeVertexNormals();
    }
  }
  p.root.rotation.set(q.pitch, q.yaw, q.roll, 'YXZ'); p.root.scale.setScalar(p.base * q.scale);
  if (import.meta.env.DEV) { // (development: small coloured balls at points of the model, to find the joints: window.__d3dMark = [[x, y, z, 0xff0000], ...])
    const mk = (window as unknown as { __d3dMark?: number[][] }).__d3dMark, dbg = p.model.userData.dbg as import('three').Mesh[] | undefined;
    if (dbg) { for (const m of dbg) m.parent?.remove(m); p.model.userData.dbg = undefined; }
    if (mk) { const list: import('three').Mesh[] = []; for (const [x, y, z, col] of mk) { const m = new p.T.Mesh(new p.T.SphereGeometry(0.012, 8, 8), new p.T.MeshBasicMaterial({ color: col, depthTest: false })); m.position.set(x, y, z); m.renderOrder = 99; p.flap[0].m.add(m); list.push(m); } p.model.userData.dbg = list; }
  }
  p.renderer.render(p.scene, p.camera);
}
/** Where the tip of the head is on the spare canvas (a share of its width and height), for the breath. */
function mouthOf(p: Parts): [number, number] {
  let best: [number, number, number] | null = null, bz = -1e9;
  for (const { m } of p.flap) { const pa = m.geometry.attributes.position; for (let i = 0; i < pa.count; i += 3) { const z = pa.getZ(i); if (z > bz && pa.getY(i) > -0.25) { bz = z; best = [pa.getX(i), pa.getY(i), z]; } } }
  if (!best) return [0.5, 0.5];
  const v = new p.T.Vector3(best[0], best[1], best[2]); p.root.updateMatrixWorld(true); p.model.updateMatrixWorld(true);
  const w = p.model.localToWorld(v); w.project(p.camera);
  return [w.x * 0.5 + 0.5, -w.y * 0.5 + 0.5];
}

/** The pose each moment of the flight asks for, and the pose it has now (eased toward it, so a change of move is never a jump). */
const states = new WeakMap<object, { pose: Pose; at: number }>();
const stroke = (p: number): number => Math.sin(p) + 0.22 * Math.sin(2 * p + 0.7);
function targetPose(e: Enemy, _g: Game, t: number): { pose: Pose; rate: number; lift: number } {
  const s = e.sky as NonNullable<Enemy['sky']>;
  const mode = s.mode, ph = s.ph ?? 0, d = s.dir ?? 1;
  const cycle = 6.4, cp = t % cycle, burst = mode === 'hover' || mode === 'retreat' ? 1 : mode === 'swoop' ? 0 : seg(cp, 0, 0.6) * (1 - seg(cp, 3.2, 3.9));
  const beat = stroke(t * Math.PI * 2 * (mode === 'retreat' ? 0.95 : mode === 'hover' ? 1.05 : 0.8));
  // round the ring: it faces the way it is going and leans in toward the middle of the circle
  const dv = Math.abs(s.vel ?? 0) < 0.06 ? d : Math.sign(s.vel ?? d) || d;
  const ringYaw = Math.atan2(Math.cos(ph) * dv, -Math.sin(ph) * dv);
  const q: Pose = { ...REST };
  let rate = 6, lift = 0;
  if (mode === 'circle') {
    q.yaw = ringYaw; q.roll = -0.4 * d; q.pitch = 0.18; q.scale = 0.78;
    q.flap = -0.85 + 0.7 * burst * beat; q.tail = 0.16 * Math.sin(t * 1.3);
    if (s.far) {
      // rearing back to breathe down on the city: wings lifted, neck back, then the head forward and down (side-on to the player, as the game only starts it there)
      const a = seg(s.far.t, 0, 0.45), b = seg(s.far.t, 0.45, 0.62), z = 1 - seg(s.far.t, 2.35, 2.8);
      q.neck = (-0.3 * a + 0.6 * b) * z; q.thrust = 0.08 * b * z; q.pitch = 0.1 - 0.25 * a * z + 0.3 * b * z; q.flap = -0.35 * z - 0.85 * (1 - z); q.roll *= 0.4;
    }
  } else if (mode === 'swoop') {
    // out of the circle toward you: it comes round to face you, the wings swept up and back, the head down, and it grows as it comes
    const k = Math.min(1, s.t / 3);
    q.yaw = lerpAngle(ringYaw, 0.1, ease(k * 1.4)); q.pitch = 0.18 + 0.07 * ease(k); q.roll = lerp(-0.4 * d, 0, ease(k * 1.5)) + 0.5 * Math.sign(Math.sin(ringYaw - 0.1) || 1) * Math.sin(Math.PI * Math.min(1, k * 1.4)); q.scale = 0.78; q.flap = -0.8 + 0.5 * Math.sin(t * 5) * (1 - k); q.neck = 0.12 * ease(k); rate = 4;
  } else if (mode === 'hover') {
    const at = s.atkT ?? 0, atk = s.atk;
    q.yaw = 0.1 + 0.08 * Math.sin(t * 1.2); q.pitch = 0.15; q.scale = 0.95; q.flap = -1.2 + 0.52 * burst * beat; rate = 8; lift = 0;
    if (atk === 'bite') {
      const u = at / ATTACK.bite.total, sn = Math.sin(Math.PI * Math.min(1, u));
      // drawn back, then shot at you: the jaws are only open for the strike and clap shut on the moment it lands (ATTACK.bite.hit, 1.12 s)
      q.neck = -0.25 * seg(at, 0.3, 0.75) * (1 - seg(at, 0.85, 1.05)) + 0.16 * seg(at, 0.9, 1.1) * (1 - seg(at, 1.35, 1.8)); q.thrust = 0.35 * seg(at, 0.88, 1.08) * (1 - seg(at, 1.3, 1.8)); q.scale += 0.1 * sn; q.headYaw = 0.06 * sn; rate = 14;
    } else if (atk === 'breath') {
      const u = at / ATTACK.breath.total, back = seg(u, 0, 0.22), fwd = seg(u, 0.26, 0.34), end = seg(u, 0.85, 1);
      q.pitch = 0.1 - 0.25 * back + 0.35 * fwd; q.flap = -0.98 - 0.2 * back; q.scale += 0.3 * seg(u, 0, 0.3); q.neck = (-0.28 * back + 0.6 * fwd) * (1 - end); q.thrust = 0.1 * fwd * (1 - end); rate = 12;
    } else if (atk === 'tail') {
      // the tail whip: the body wheels away quickly (the tail comes round toward you), the tail is cocked, then it SNAPS across the screen as the body comes back, and settles
      const u = at / ATTACK.tail.total, out = (x: number): number => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;
      const wind = out(u / 0.3), snap = out((u - 0.3) / 0.26), back = ease((u - 0.58) / 0.38);
      q.yaw = lerp(0.1, 2.5, wind) - 0.5 * snap + (0.1 - 2.0) * back;
      q.roll = 0.35 * wind * (1 - snap) - 0.25 * snap * (1 - back);
      q.pitch = 0.15 - 0.1 * wind + 0.12 * snap * (1 - back);
      q.tail = -1.5 * wind + 3.8 * snap - 2.3 * back;
      q.scale = 0.95 + 0.12 * wind + 0.22 * snap * (1 - back); rate = 16;
    }
  } else {
    // away and up, back to the ring: turned the way it is moving (engine.ts works out the heading along its curve)
    const k = Math.min(1, s.t / 2.5), heading = s.heading ?? ringYaw;
    q.yaw = lerpAngle(0.1, heading, ease(s.t / 0.9)); q.pitch = lerp(-0.1, 0.18, ease(k)); q.roll = lerp(0, -0.4 * d, ease(k)) + 0.5 * Math.sign(Math.sin(0.1 - heading) || 1) * Math.sin(Math.PI * k); q.scale = 0.8; q.flap = -0.8 + 0.6 * beat; rate = 4;
  }
  return { pose: q, rate, lift };
}

/** Draws the sky dragon as the 3D model, or returns false (the painted one is then drawn). */
function draw3d(ctx: CanvasRenderingContext2D, e: Enemy, g: Game, W: number, H: number, time: number): boolean {
  if (!enabled() || !e.sky) return false;
  if (!parts) { void load(); return false; }
  const p = parts, s = e.sky, t = time + e.id * 1.37;
  const want = targetPose(e, g, t);
  let st = states.get(e);
  if (!st) { st = { pose: { ...want.pose }, at: time }; states.set(e, st); }
  const dt = Math.min(0.1, Math.max(0.001, time - st.at)); st.at = time;
  const k = Math.min(1, dt * want.rate);
  const cur = st.pose;
  cur.flap2 += (cur.flap - cur.flap2) * Math.min(1, dt * 9);   // (the elbow and tip follow the shoulder a moment later)
  { const dy = wrap(want.pose.yaw - cur.yaw), lim = (s.mode === 'circle' ? 1.6 : 4) * dt; cur.yaw += Math.max(-lim, Math.min(lim, dy * k)); }
  for (const f of ['pitch', 'roll', 'flap', 'tail', 'neck', 'thrust', 'headYaw', 'scale'] as const) cur[f] += (want.pose[f] - cur[f]) * Math.min(1, dt * (f === 'flap' ? 14 : want.rate));
  if (import.meta.env.DEV) { const f = (window as unknown as { __d3dForce?: Partial<Pose> }).__d3dForce; if (f) Object.assign(cur, f); }   // (development: hold the dragon in a pose, to look at it)
  render(p, cur, s.element ?? 'fire', time);
  const hgt = g.heightOf(e) * H, D = hgt * (s.mode === 'hover' || s.mode === 'swoop' ? 2.0 : 2.1) * (6.4 / 4.6), x = e.u * W, base = (e.v - e.lift) * H;
  ctx.save();
  if (e.hurt > 0 && Math.floor(e.hurt * 40) % 2 === 0) ctx.globalAlpha = 0.65;
  const cx = x;
  // close up (hovering or swooping) the head, when it ducks to bite or to breathe, must stay inside the picture and clear of its bottom edge, so the mouth and the fire or frost it breathes are always seen: the whole dragon is lifted by as much as the mouth would sink below that line
  const [mu, mv] = mouthOf(p);
  let cy = base - hgt * 0.5;
  if (s.mode === 'hover' || s.mode === 'swoop') { const rawMouth = cy + (mv - 0.5) * D + 0.05 * D, lowest = H * 0.7; if (rawMouth > lowest) cy -= rawMouth - lowest; }
  ctx.drawImage(p.renderer.domElement, cx - D / 2, cy - D / 2, D, D);
  ctx.restore();
  // the breath, from the mouth of the head as it is drawn now
  const mx = cx + (mu - 0.5) * D, my = cy + (mv - 0.5) * D;
  if (s.far && !(e as { noJet?: boolean }).noJet && s.far.t > 0.5) {
    const farK = seg(s.far.t, 0.45, 0.9) * (1 - seg(s.far.t, 2.35, 2.8)), facing = Math.cos(s.ph ?? 0) * (s.dir ?? 1) >= 0 ? 1 : -1;
    drawJet(ctx, mx, my, mx + facing * D * 0.35, Math.min(H * 0.97, my + D * 0.55), s.far.kind, time, farK, Math.max(4, Math.min(H * 0.03, D * 0.03)));
  }
  if (s.mode === 'hover' && s.atk === 'breath' && g.breath) drawCloseBreath(ctx, mx, my, g.breath.kind, g.breath.t, W, H, time);
  return true;
}

/** The NEW sleek dragon is the one in the game. ?dragon=old (kept in localStorage 'eldermaps:dragon') puts the old one back, ?dragon=new returns to the new one; the old dragon's code is untouched. */
const useNew = (): boolean => { try { if (/[?&]dragon=old/.test(location.search)) { localStorage.setItem('eldermaps:dragon', 'old'); return false; } if (/[?&]dragon=new/.test(location.search)) { localStorage.removeItem('eldermaps:dragon'); return true; } return localStorage.getItem('eldermaps:dragon') !== 'old'; } catch { return true; } };
const states2 = new WeakMap<object, { pose: Pose3; at: number }>();
/** The new dragon, in the same flight and the same poses as the old one, plus the jaw (open on a bite and on the breath) and the hanging legs. */
function draw3dNew(ctx: CanvasRenderingContext2D, e: Enemy, g: Game, W: number, H: number, time: number): boolean {
  if (!e.sky) return false;
  if (!DM().dragon3Ready()) { void DM().loadDragon3(); return false; }
  const s = e.sky, t = time + e.id * 1.37, want = targetPose(e, g, t);
  if (use17()) V17.setDragon3Look(s.element, s.head, (s.head ?? 0) >= 4); else (DM() as typeof V3).setDragon3Element(s.element);   // (fire: reddish with red eyes, frost: pale with blue eyes, shock: charcoal with pale yellow eyes; and one of the four heads, most with a bony face, some smooth)
  const at = s.atkT ?? 0, hover = s.mode === 'hover';
  const jawWant = hover && s.atk === 'bite' ? seg(at, 0.84, 0.98) * (1 - seg(at, 1.07, 1.12)) :   // (a snap, not a gape)
     hover && s.atk === 'breath' ? seg(at / ATTACK.breath.total, 0.24, 0.34) * (1 - seg(at / ATTACK.breath.total, 0.85, 1)) : 0;
  const farOpen = s.far && !(e as { noJet?: boolean }).noJet ? seg(s.far.t, 0.45, 0.7) * (1 - seg(s.far.t, 2.35, 2.8)) : 0;   // (the jaw open while he breathes from afar)
  const straightWant = hover ? (s.atk === 'tail' ? 0.45 : 0.05) : s.mode === 'swoop' ? 0.45 : s.far ? 0.2 : 0.9;   // (a straight, snaking tail in a glide; curled when he rears up)
  const w2: Pose3 & { tilt?: number } = { ...DM().REST3, ...want.pose, jaw: Math.max(jawWant, farOpen), straight: straightWant, tilt: (s.mode === 'circle' && !s.far) || s.mode === 'retreat' ? 1 : 0, legs: s.mode === 'swoop' ? 0.85 : hover ? (s.atk === 'breath' ? 0.95 : s.atk === 'bite' ? 0.1 : s.atk === 'tail' ? 0.55 : 0.3) : s.mode === 'circle' ? 1 : 0.95 };   // (feet tucked up in a swoop and in flight; let down a little when hovering)
  const air = s.air;
  if (air) {   // (in the air the beat is the fight's own: the wings, the nose, the lean and the feet go with where it is carrying him)
    w2.flap = air.flap; w2.fold = air.fold; w2.talons = air.talons; w2.pitch += air.dip; w2.roll *= air.bank; w2.legs = 1;
    if (s.mode === 'swoop') w2.straight = 1;
  }
  let st = states2.get(e);
  if (!st) { st = { pose: { ...w2 }, at: time }; states2.set(e, st); }
  const dt = Math.min(0.1, Math.max(0.001, time - st.at)); st.at = time;
  const k = Math.min(1, dt * want.rate), cur = st.pose;
  cur.flap2 += (cur.flap - cur.flap2) * Math.min(1, dt * 10);
  cur.flap3 = (cur.flap3 ?? cur.flap2) + (cur.flap2 - (cur.flap3 ?? cur.flap2)) * Math.min(1, dt * 10);   // (the tip follows the elbow, as the elbow follows the shoulder)
  cur.fold = (cur.fold ?? 0) + ((w2.fold ?? 0) - (cur.fold ?? 0)) * Math.min(1, dt * 6);
  cur.talons = (cur.talons ?? 0) + ((w2.talons ?? 0) - (cur.talons ?? 0)) * Math.min(1, dt * 7);
  { const dy = wrap(w2.yaw - cur.yaw), lim = (s.mode === 'circle' ? 1.6 : 4) * dt; cur.yaw += Math.max(-lim, Math.min(lim, dy * k)); }
  { const t = cur as { tilt?: number }, to = (w2 as { tilt?: number }).tilt ?? 0; t.tilt = (t.tilt ?? to) + (to - (t.tilt ?? to)) * Math.min(1, dt * 2.2); }   // (the wings' tilt comes on and off gradually, over about a second, as his motion changes)
  for (const f of ['pitch', 'roll', 'flap', 'tail', 'neck', 'thrust', 'headYaw', 'scale', 'legs'] as const) cur[f] += (w2[f] - cur[f]) * Math.min(1, dt * (f === 'flap' ? 24 : want.rate));
  cur.straight += (w2.straight - cur.straight) * Math.min(1, dt * 2.5);
  cur.jaw += (w2.jaw - cur.jaw) * Math.min(1, dt * (s.atk === 'bite' ? 45 : 18));
  // the strike itself is timed to the clock, not eased after it: out fast, held a moment, drawn back
  cur.lunge = hover && s.atk === 'bite' ? seg(at, 0.86, 1.09) * (1 - seg(at, 1.28, 1.75)) : (cur.lunge ?? 0) * Math.max(0, 1 - dt * 6);
  { const c = cur as { rear?: number }, on = s.mode === 'swoop' ? 0.55 * seg((e.p - (s.p0 ?? 0.12)) / (0.86 - (s.p0 ?? 0.12)), 0.65, 1) : 0, want2 = hover && s.atk !== 'tail' ? (s.atk === 'bite' ? 0.75 : 1) : on; c.rear = (c.rear ?? 0) + (want2 - (c.rear ?? 0)) * Math.min(1, dt * 3.5); }
  const near = cur as { br?: number }; near.br = (near.br ?? 0) + ((hover && s.atk === 'breath' && use17() ? 1 : 0) - (near.br ?? 0)) * Math.min(1, dt * 4);   // (breathing on you from close by, the twelfth dragon draws back: smaller and lower, so his head stays in view)
  const br = near.br;   // (hovering in attack position he rears up, and he begins to as he arrives; only the twelfth model reads this)
  if (import.meta.env.DEV) { const f = (window as unknown as { __d3dForce?: Partial<Pose3> }).__d3dForce; if (f) Object.assign(cur, f); }
  DM().poseDragon3(cur, time);
  const cv = DM().renderDragon3(); if (!cv) return false;
  const hgt = g.heightOf(e) * H, D = hgt * (s.mode === 'hover' || s.mode === 'swoop' ? 2.0 : 2.1) * (8.2 / 4.6) * (1 - 0.18 * br), x = e.u * W, base = (e.v - e.lift) * H;
  const [mu, mv] = DM().mouthDragon3();
  let cy = base - hgt * 0.5;
  const win = s.win ?? { v0: 0, span: 1 }, down = (k: number): number => H * (win.v0 + k * win.span);   // (a share of the way down what is on the screen)
  if (s.mode === 'hover' || s.mode === 'swoop') { const rawMouth = cy + (mv - 0.5) * D + 0.05 * D, lowest = down(0.7); if (rawMouth > lowest) cy -= rawMouth - lowest; }
  if (br > 0.01) { const mouthAt = cy + (mv - 0.5) * D, wanted = down(0.3); if (mouthAt < wanted) cy += (wanted - mouthAt) * br; }
  ctx.save();
  if (e.hurt > 0 && Math.floor(e.hurt * 40) % 2 === 0) ctx.globalAlpha = 0.65;
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';   // (he is often drawn much smaller than he is rendered: shrunk carefully, he does not crawl)
  ctx.drawImage(cv, x - D / 2, cy - D / 2, D, D);
  ctx.restore();
  const mx = x + (mu - 0.5) * D, my = cy + (mv - 0.5) * D;
  if (s.far && !(e as { noJet?: boolean }).noJet && s.far.t > 0.5) {
    const farK = seg(s.far.t, 0.45, 0.9) * (1 - seg(s.far.t, 2.35, 2.8)), facing = Math.cos(s.ph ?? 0) * (s.dir ?? 1) >= 0 ? 1 : -1;
    drawJet(ctx, mx, my, mx + facing * D * 0.35, Math.min(H * 0.97, my + D * 0.55), s.far.kind, time, farK, Math.max(4, Math.min(H * 0.03, D * 0.03)));
  }
  if (hover && s.atk === 'breath' && g.breath) drawCloseBreath(ctx, mx, my, g.breath.kind, g.breath.t, W, H, time);
  return true;
}

/** Can the dragon be shown yet? (Also yes if his model cannot be had at all: the painted one stands in for him.) */
export const skyDragonReady = (): boolean => !useNew() || DM().dragon3Ready() || (use17() && V17.dragon3Failed());
/** The sky dragon: the 3D model when it is ready, the painted dragon otherwise. */
export function drawSkyDragon(ctx: CanvasRenderingContext2D, e: Enemy, g: Game, art: CombatAssets, W: number, H: number, time: number): boolean {
  if (useNew()) {
    if (draw3dNew(ctx, e, g, W, H, time)) return true;
    // (the fight holds him back until the model is here, so the painted dragon stands in only when the model could not be had)
    return drawDragon(ctx, e, g, art, W, H, time);
  }
  if (draw3d(ctx, e, g, W, H, time)) return true;
  return drawDragon(ctx, e, g, art, W, H, time);
}
/** Start fetching the model (a fight with a dragon in it is about to begin). */
export function preloadDragon3d(): void { if (useNew()) { void DM().loadDragon3(); return; } if (enabled()) void load(); }
