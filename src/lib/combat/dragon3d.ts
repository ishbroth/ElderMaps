// The dragon as a 3D model, posed live from the game's own flight (src/lib/combat/engine.ts, flyDragon): where it is on its ring, which way it is going, its beat, the swoop, and each attack. three.js and the
// model (public/combat/dragon3d/dragon.glb, made from our own pictures: see _tools/gen-dragon-3d.mjs and _tools/dragon3d/) are fetched the first time a dragon is on screen; until they are there, or if they
// cannot be, the painted dragon (dragonDraw.ts) is drawn as before. To go back to the painted dragon altogether: set DRAGON_3D to false, or open the game with ?dragon3d=0.
import type { CombatAssets } from './art';
import type { Enemy, Game } from './engine';
import { ATTACK } from './engine';
import { drawCloseBreath, drawDragon, drawJet } from './dragonDraw';

export const DRAGON_3D = true;
const enabled = (): boolean => DRAGON_3D && !(typeof location !== 'undefined' && /[?&]dragon3d=0/.test(location.search));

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
const SHOULDER = { x0: 0.07, xm: 0.42, y0: 0.05 };
const HIDE = new Set([1]);   // the floating fragments of the model

async function load(): Promise<void> {
  if (loading || parts || failed) return;
  loading = true;
  try {
    const T = (await import('three')) as THREE;
    const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
    const { mergeVertices } = await import('three/examples/jsm/utils/BufferGeometryUtils.js');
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
      g.setIndex(keep); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); g.computeVertexNormals(); m.geometry = g;
      { const P = g.attributes.position, col = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const ax = Math.abs(P.getX(i)); const t = Math.min(1, Math.max(0, (ax - 0.2) / 0.22)), u = t * t * (3 - 2 * t); col[i * 3] = 0.6 + 0.5 * u; col[i * 3 + 1] = 0.56 + 0.34 * u; col[i * 3 + 2] = 0.62 + 0.2 * u; } g.setAttribute('color', new T.BufferAttribute(col, 3)); }
      const mat = m.material as import('three').MeshStandardMaterial; mat.side = T.DoubleSide; mat.metalness = 0.12; mat.vertexColors = true;
      const img = mat.map?.image as CanvasImageSource & { width: number; height: number } | undefined;
      if (img) { const v = detail(T, mat, img); if (v) SKINS.set(m, v); }
    }
    const box = new T.Box3().setFromObject(gltf.scene), sz = box.getSize(new T.Vector3()), c = box.getCenter(new T.Vector3());
    gltf.scene.position.sub(c); const base = 2.2 / Math.max(sz.x, sz.y, sz.z); root.scale.setScalar(base); root.add(gltf.scene);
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

interface Pose { yaw: number; pitch: number; roll: number; flap: number; tail: number; neck: number; thrust: number; headYaw: number; scale: number }
const REST: Pose = { yaw: 0, pitch: 0.15, roll: 0, flap: 0.2, tail: 0, neck: 0, thrust: 0, headYaw: 0, scale: 0.8 };
let lastDeformKey = 'none';
/** Bends the wings, tail, neck and head into the pose, and draws it (to the spare canvas). */
function render(p: Parts, q: Pose, element: 'fire' | 'ice', time: number): void {
  for (const { m } of p.flap) { const v = SKINS.get(m); if (v) { const mm = element === 'ice' ? v.ice : v.fire; m.material = mm; mm.emissiveIntensity = 0.85 + 0.25 * Math.sin(time * 1.7); } }
  const key = [q.flap, q.tail, q.neck, q.thrust, q.headYaw, time * 30].map((v) => v.toFixed(3)).join() + (lastDeformKey === 'none' ? 'first' : '');
  if (key !== lastDeformKey) {
    lastDeformKey = key;
    const sm = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    for (const { m, orig } of p.flap) {
      const pa = m.geometry.attributes.position;
      for (let i = 0; i < pa.count; i++) {
        let x = orig[i * 3], y = orig[i * 3 + 1], zz = orig[i * 3 + 2];
        const z = zz, side = x >= 0 ? 1 : -1, w0 = Math.min(1, Math.max(0, (Math.abs(x) - SHOULDER.x0) / (SHOULDER.xm - SHOULDER.x0))), w = w0 * w0 * (3 - 2 * w0);
        if (w > 0 && q.flap !== 0) { const th = q.flap * w * side, dx = x - side * SHOULDER.x0, dy = y - SHOULDER.y0; x = side * SHOULDER.x0 + dx * Math.cos(th) - dy * Math.sin(th); y = SHOULDER.y0 + dx * Math.sin(th) + dy * Math.cos(th); }
        if (q.tail) { const wt = sm(-0.08, -0.5, z); if (wt > 0) { const th2 = q.tail * wt, dz = z + 0.08; const nx = x * Math.cos(th2) + dz * Math.sin(th2), nz = -x * Math.sin(th2) + dz * Math.cos(th2); x = nx; zz = nz - 0.08; } }
        if (q.neck || q.thrust || q.headYaw) { const wn = sm(0.12, 0.42, z); if (wn > 0) { const th3 = (q.neck || 0) * wn, dy = y - 0.1, dz2 = z - 0.12; y = 0.1 + dy * Math.cos(th3) - dz2 * Math.sin(th3); zz = 0.12 + dy * Math.sin(th3) + dz2 * Math.cos(th3) + (q.thrust || 0) * wn; const th4 = (q.headYaw || 0) * wn, nx2 = x * Math.cos(th4) + (zz - 0.12) * Math.sin(th4); zz = -x * Math.sin(th4) + (zz - 0.12) * Math.cos(th4) + 0.12; x = nx2; } }
        // the body snakes: a wave runs from the shoulders down the spine and the tail (the further back, the wider), the body heaving a little with it, as a flying dragon's does
        { const back = sm(0.2, -0.55, z), mid = 0.18 + 0.82 * back, head = 1 - sm(0.3, 0.45, z), ph = time * 5.2 - z * 7.5; x += 0.085 * mid * head * Math.sin(ph) * (z < 0.3 ? 1 : 0.3); y += 0.035 * mid * head * Math.sin(ph - 1.1) + 0.02 * back * Math.sin(time * 5.2 * 2 - 0.6); }
        // the middle of the body is slimmed a little (the front legs are not in the model any more: see where it is loaded)
        
        if (Math.abs(x) < 0.26 && y < 0.07) x *= 1 - 0.07 * sm(-0.32, -0.05, zz) * sm(0.34, 0.1, zz) * (1 - sm(0.12, 0.26, Math.abs(x)));
        pa.setXYZ(i, x, y, zz);
      }
      pa.needsUpdate = true; m.geometry.computeVertexNormals();
    }
  }
  p.root.rotation.set(q.pitch, q.yaw, q.roll, 'YXZ'); p.root.scale.setScalar(p.base * q.scale);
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
    q.yaw = lerpAngle(ringYaw, 0.1, ease(k * 1.4)); q.pitch = 0.2 + 0.25 * ease(k); q.roll = lerp(-0.4 * d, 0, ease(k * 1.5)) + 0.5 * Math.sign(Math.sin(ringYaw - 0.1) || 1) * Math.sin(Math.PI * Math.min(1, k * 1.4)); q.scale = 0.78; q.flap = -0.8 + 0.5 * Math.sin(t * 5) * (1 - k); q.neck = 0.12 * ease(k); rate = 4;
  } else if (mode === 'hover') {
    const at = s.atkT ?? 0, atk = s.atk;
    q.yaw = 0.1 + 0.08 * Math.sin(t * 1.2); q.pitch = 0.15; q.scale = 0.95; q.flap = -0.8 + 0.6 * burst * beat; rate = 8; lift = 0;
    if (atk === 'bite') {
      const u = at / ATTACK.bite.total, sn = Math.sin(Math.PI * Math.min(1, u));
      q.neck = -0.18 * (1 - seg(u, 0.2, 0.5)) + 0.4 * seg(u, 0.3, 0.55) * (1 - seg(u, 0.7, 1)); q.thrust = 0.3 * sn * sn; q.scale += 0.18 * sn; q.headYaw = 0.08 * sn; rate = 14;
    } else if (atk === 'breath') {
      const u = at / ATTACK.breath.total, back = seg(u, 0, 0.22), fwd = seg(u, 0.26, 0.34), end = seg(u, 0.85, 1);
      q.pitch = 0.1 - 0.25 * back + 0.35 * fwd; q.flap = -0.6 - 0.2 * back; q.scale += 0.3 * seg(u, 0, 0.3); q.neck = (-0.28 * back + 0.6 * fwd) * (1 - end); q.thrust = 0.1 * fwd * (1 - end); rate = 12;
    } else if (atk === 'tail') {
      // the tail whip: the body wheels away quickly (the tail comes round toward you), the tail is cocked, then it SNAPS across the screen as the body comes back, and settles
      const u = at / ATTACK.tail.total, out = (x: number): number => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;
      const wind = out(u / 0.3), snap = out((u - 0.3) / 0.26), back = ease((u - 0.58) / 0.38);
      q.yaw = lerp(0.1, 2.5, wind) - 0.5 * snap + (0.1 - 2.0) * back;
      q.roll = 0.35 * wind * (1 - snap) - 0.25 * snap * (1 - back);
      q.pitch = 0.15 - 0.1 * wind + 0.12 * snap * (1 - back);
      q.tail = -1.15 * wind + 2.6 * snap - 1.45 * back;
      q.scale = 0.95 + 0.12 * wind + 0.22 * snap * (1 - back); rate = 16;
    }
  } else {
    // away and up, back to the ring (it is turned toward the way it will go as it joins)
    const k = Math.min(1, s.t / 2.5);
    q.yaw = lerpAngle(0.1, ringYaw, ease(k)); q.pitch = lerp(-0.1, 0.18, ease(k)); q.roll = lerp(0, -0.4 * d, ease(k)) + 0.5 * Math.sign(Math.sin(0.1 - ringYaw) || 1) * Math.sin(Math.PI * k); q.scale = 0.8; q.flap = -0.8 + 0.6 * beat; rate = 4;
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
  { const dy = wrap(want.pose.yaw - cur.yaw), lim = (s.mode === 'circle' ? 1.6 : 4) * dt; cur.yaw += Math.max(-lim, Math.min(lim, dy * k)); }
  for (const f of ['pitch', 'roll', 'flap', 'tail', 'neck', 'thrust', 'headYaw', 'scale'] as const) cur[f] += (want.pose[f] - cur[f]) * Math.min(1, dt * (f === 'flap' ? 14 : want.rate));
  render(p, cur, s.element ?? 'fire', time);
  const hgt = g.heightOf(e) * H, D = hgt * (s.mode === 'hover' || s.mode === 'swoop' ? 2.0 : 2.1) * (6.4 / 4.6), x = e.u * W, base = (e.v - e.lift) * H;
  ctx.save();
  if (e.hurt > 0 && Math.floor(e.hurt * 40) % 2 === 0) ctx.globalAlpha = 0.65;
  const cx = x, cy = base - hgt * 0.5;
  ctx.drawImage(p.renderer.domElement, cx - D / 2, cy - D / 2, D, D);
  ctx.restore();
  // the breath, from the mouth of the head as it is drawn now
  const [mu, mv] = mouthOf(p), mx = cx + (mu - 0.5) * D, my = cy + (mv - 0.5) * D;
  if (s.far && !(e as { noJet?: boolean }).noJet && s.far.t > 0.5) {
    const farK = seg(s.far.t, 0.45, 0.9) * (1 - seg(s.far.t, 2.35, 2.8)), facing = Math.cos(s.ph ?? 0) * (s.dir ?? 1) >= 0 ? 1 : -1;
    drawJet(ctx, mx, my, mx + facing * D * 0.35, Math.min(H * 0.97, my + D * 0.55), s.far.kind, time, farK, Math.max(4, Math.min(H * 0.03, D * 0.03)));
  }
  if (s.mode === 'hover' && s.atk === 'breath' && g.breath) drawCloseBreath(ctx, mx, my, g.breath.kind, g.breath.t, W, H, time);
  return true;
}

/** The sky dragon: the 3D model when it is ready, the painted dragon otherwise. */
export function drawSkyDragon(ctx: CanvasRenderingContext2D, e: Enemy, g: Game, art: CombatAssets, W: number, H: number, time: number): boolean {
  if (draw3d(ctx, e, g, W, H, time)) return true;
  return drawDragon(ctx, e, g, art, W, H, time);
}
/** Start fetching the model (a fight with a dragon in it is about to begin). */
export function preloadDragon3d(): void { if (enabled()) void load(); }
