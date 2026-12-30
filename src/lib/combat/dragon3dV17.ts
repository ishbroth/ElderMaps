// The TWELFTH dragon: long, lean and charcoal, with a long bladed tail and heavy three-toed feet (public/combat/dragon3d/dragon17.glb, from _tools/gen-nord-dragon-*.mjs, concept 4), rigged here.
// Each wing moves from ONE pivot, the shoulder. In flight it beats up and down; reared up to attack (pose.rear = 1) the body stands upright, belly to the viewer, and the wings beat forward and back AT the viewer.
// Model units: x across, y up, z forward (head at +z). The model is sculpted chest-up, so it is tipped forward for level flight.
import { hideAttributes, loadHide, wearHide, TINTS } from './dragonSkin17';
type THREE = typeof import('three');
export interface Pose3 { yaw: number; pitch: number; roll: number; flap: number; flap2: number; tail: number; neck: number; thrust: number; headYaw: number; scale: number; jaw: number; legs: number; straight: number; rear?: number; lunge?: number; /** The beat as the wing tip has it, a moment after flap2. */ flap3?: number; /** 0 to 1: wings half closed, and feet swung forward to strike. */ fold?: number; talons?: number }
export const REST3: Pose3 = { yaw: 0, pitch: 0.15, roll: 0, flap: -0.85, flap2: -0.85, tail: 0, neck: 0, thrust: 0, headYaw: 0, scale: 0.8, jaw: 0, legs: 0, straight: 0 };
const SH = { x: 0.055, y: 0.075, z: 0.235 };            // the shoulder
const NECK = { y: 0.04, z: 0.25 };                       // base of the neck
const HINGE = { y: 0.19, z: 0.4 };                       // jaw hinge
const HIP = { x: 0.05, y: -0.045, z: 0.14 };
const TAILZ = 0.08, TAILY = -0.1;                        // where the tail leaves the body
const LEVEL = 0.42, REARED = -0.62;                      // the whole body's tip: forward for level flight, back when reared
const UP = { y: Math.sin(0.72), z: Math.cos(0.72) };     // the line of the spine (upright when reared): the wings sweep round it
const sm = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const mouthY = (z: number): number => 0.183 + (z - 0.4) * 0.04;   // the line of the mouth, seen from the side
// where the parted lips end: behind this the cheek stays whole and stretches, so the jaw is plainly joined to the skull
const CORNER = 0.44, hinged = (z: number): number => sm(0.402, CORNER, z);
/** [wing, neck, tail, jaw, leg] for a point of the rest pose. */
function weightsOf(x: number, y: number, z: number): number[] {
  const ax = Math.abs(x);
  const foot = y < -0.16 && z > 0.07 && ax < 0.14;   // (the whole foot goes with the leg, the inner toes too)
  const leg = foot ? 1 : sm(-0.03, -0.075, y) * sm(0.018, 0.034, ax) * (1 - sm(0.11, 0.14, ax)) * sm(0.04, 0.075, z) * (1 - sm(0.26, 0.3, z));
  const trap = sm(0.072, 0.096, y) * (1 - sm(0.072, 0.1, ax)) * sm(0.15, 0.18, z);   // (the muscle from the back up to the neck, between neck and shoulder: it does not beat with the wing)
  const wing = (1 - leg) * (1 - trap) * sm(0.045, 0.082, ax) * Math.max(sm(-0.055, -0.015, y), sm(0.11, 0.14, ax));
  const along = ((y - NECK.y) * 0.16 + (z - NECK.z) * 0.17) / (0.16 * 0.16 + 0.17 * 0.17);
  const neck = (1 - wing) * (1 - leg) * sm(0.0, 0.055, y) * sm(0.19, 0.23, z) * sm(0.0, 0.75, along);
  const tail = (1 - wing) * (1 - leg) * sm(TAILZ + 0.02, TAILZ - 0.09, z);
  const jaw = ax < 0.045 && z > HINGE.z && y < mouthY(z) && y > mouthY(z) - 0.055 ? 1 : 0;
  return [wing, neck, tail, jaw, leg];
}

// The model was sculpted with TWO upper arms to each wing (one high and to the rear, one low and to the front, open air between): both are drawn onto one straight line, so they are one arm.
const along = (x: number, t: number[]): number => { const X = [0.06, 0.08, 0.1, 0.12, 0.14, 0.16, 0.19]; if (x <= X[0]) return t[0]; for (let i = 1; i < X.length; i++) if (x <= X[i]) return t[i - 1] + ((t[i] - t[i - 1]) * (x - X[i - 1])) / (X[i] - X[i - 1]); return t[t.length - 1]; };
function oneArm(x: number, y: number, z: number): [number, number, number] {
  const ax = Math.abs(x), k = sm(0.052, 0.085, ax) * (1 - sm(0.165, 0.21, ax));
  if (k <= 0 || y < -0.01 || z < 0.05 || z > 0.31) return [x, y, z];
  const zr = along(ax, [0.165, 0.165, 0.16, 0.15, 0.14, 0.155, 0.18]), zf = along(ax, [0.235, 0.235, 0.24, 0.24, 0.24, 0.235, 0.22]);   // (where the rear and the front arm run)
  const yr = along(ax, [0.075, 0.095, 0.105, 0.118, 0.137, 0.16, 0.19]), yf = along(ax, [0.06, 0.065, 0.062, 0.066, 0.073, 0.095, 0.14]);
  const zm = (zr + zf) / 2, ym = 0.07 + (ax - 0.06) * 0.72, f = sm(zr + 0.012, zf - 0.012, z);                                            // (the one line; and which of the two a point goes with)
  const yo = yr + (yf - yr) * f, near = 1 - sm(0.035, 0.06, Math.abs(y - yo));
  const reach = k * near * sm(0.06, zr - 0.012, z) * (1 - sm(zf + 0.012, 0.31, z));                                                       // (the skin behind and before follows, less the farther it is)
  return [x, y + (ym - yo) * reach, z + (zm - (zr + (zf - zr) * f)) * reach];
}
interface Parts { T: THREE; renderer: import('three').WebGLRenderer; scene: import('three').Scene; camera: import('three').PerspectiveCamera; root: import('three').Group; model: import('three').Object3D; base: number; meshes: { m: import('three').Mesh; orig: Float32Array; w: Float32Array }[]; SIZE: number }
let parts: Parts | null = null, loading = false, failed = false;
/** (development: the model itself, for the pictures the painter paints over) */
export const dragon3Parts = (): Parts | null => parts;
let eyeMat: import('three').MeshBasicMaterial | null = null;
let hornMaterial: import('three').MeshStandardMaterial | null = null;
let frillBone: import('three').MeshStandardMaterial | null = null;   // (the bony face's spines; its scales and web wear the hide)
// the colouring now worn (shared by the shader, so it changes without building anything again), and which of the four heads
const look = { head: 0, frill: false, hide: null as null | Record<'tint' | 'tintMix' | 'speck' | 'gain', { value: any }> };
const SIZE = 896;
export const dragon3Ready = (): boolean => !!parts;
export const dragon3Failed = (): boolean => failed;

export async function loadDragon3(): Promise<void> {
  if (loading || parts || failed) return;
  loading = true;
  try {
    const T = (await import('three')) as THREE;
    const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
    const canvas = document.createElement('canvas'); canvas.width = SIZE; canvas.height = SIZE;
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true });
    renderer.setPixelRatio(1); renderer.setSize(SIZE, SIZE, false); renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.2;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, 0.1, 100); camera.position.set(0, 0, 8.6);
    { const f = (globalThis as unknown as { __d3flags?: Record<string, string> }).__d3flags; if (f?.camz) camera.position.set(Number(f.camx ?? 0), Number(f.camy ?? 0), Number(f.camz)); }   // (development: a closer camera for the test pages)
    scene.add(new T.HemisphereLight(0xffe8d0, 0x4a4458, 2.2));
    const sun = new T.DirectionalLight(0xfff0dd, 3.6); sun.position.set(-2, 3, 3); scene.add(sun);
    const rim = new T.DirectionalLight(0xaebbe0, 1.1); rim.position.set(3, 1, -2); scene.add(rim);
    const fill = new T.DirectionalLight(0xe6d8cc, 1.1); fill.position.set(2.5, 0.4, 2.2); scene.add(fill);   // (soft, from the far side, so his shaded flank still shows its scales)
    const root = new T.Group(); scene.add(root);
    const gltf = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}combat/dragon3d/dragon17.glb`);
    const meshes: Parts['meshes'] = [];
    const add = (m: import('three').Mesh): void => {
      const pa = m.geometry.attributes.position, orig = Float32Array.from(pa.array as ArrayLike<number>), w = new Float32Array(pa.count * 5);
      for (let i = 0; i < pa.count; i++) w.set(weightsOf(orig[i * 3], orig[i * 3 + 1], orig[i * 3 + 2]), i * 5);
      m.frustumCulled = false; meshes.push({ m, orig, w });
    };
    let body: import('three').Mesh | null = null;
    gltf.scene.traverse((o) => { const m = o as import('three').Mesh; if (m.isMesh) body = m; });
    if (!body) throw new Error('no mesh');
    const bm = body as import('three').Mesh;
    const g = bm.geometry.toNonIndexed(); bm.geometry = g;   // (each triangle its own, so the jaw parts from the head without stretching skin)
    const p = g.attributes.position;
    for (let t = 0; t < p.count; t += 3) {   // the model's own horns, bent at the ends, are taken off (clean ones are set in their place below)
      let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { x += p.getX(t + k) / 3; y += p.getY(t + k) / 3; z += p.getZ(t + k) / 3; }
      if (y > 0.25 && Math.abs(x) > 0.012 && Math.abs(x) < 0.07 && z > 0.27 && z < 0.43) for (let k = 0; k < 3; k++) p.setXYZ(t + k, 0, 0.215, 0.37);
      // two loose scraps the model was made with, one hanging in the air under each wing: folded away into the chest
      if ([0, 1, 2].every((k) => Math.abs(p.getX(t + k)) > 0.1785 && Math.abs(p.getX(t + k)) < 0.1865 && p.getY(t + k) > 0.0235 && p.getY(t + k) < 0.0405 && p.getZ(t + k) > -0.1985 && p.getZ(t + k) < -0.1885)) for (let k = 0; k < 3; k++) p.setXYZ(t + k, 0, 0, 0.12);
    }
    for (let i = 0; i < p.count; i++) {   // the feet, a fifth smaller, about the ankle
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (y > -0.165 || z < 0.07 || Math.abs(x) > 0.14) continue;
      const k = 1 - 0.2 * sm(-0.165, -0.2, y), cx = Math.sign(x) * 0.068;
      p.setXYZ(i, cx + (x - cx) * k, -0.18 + (y + 0.18) * k, 0.11 + (z - 0.11) * k);
    }
    // the hind legs and feet, a tenth smaller all over, toward the hip (what moves with the leg is judged on the shape before, and blends off the same way)
    const legW = new Float32Array(p.count * 5);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), was = weightsOf(x, y, z); legW.set(was, i * 5);
      const k = 1 - 0.1 * was[4], cx = Math.sign(x) * HIP.x;
      if (was[4] > 0) p.setXYZ(i, cx + (x - cx) * k, HIP.y + (y - HIP.y) * k, HIP.z + (z - HIP.z) * k);
    }
    for (let i = 0; i < p.count; i++) { const [x, y, z] = oneArm(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, x, y, z); }
    // and that muscle is a little less bulky
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = (1 - sm(0.07, 0.095, Math.abs(x))) * sm(0.16, 0.19, z) * (1 - sm(0.29, 0.32, z)) * sm(0.012, 0.028, Math.abs(x));
      if (k > 0 && y > 0.085) p.setXYZ(i, x * (1 - 0.07 * k * sm(0.085, 0.105, y)), y - (y - 0.085) * 0.34 * k, z);
    }
    // the knob and ragged stumps behind the horns (they read as a crown when he comes at you) are pressed down into one line from brow to nape
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(x); if (z < 0.25 || z > 0.39 || ax > 0.085 || weightsOf(x, y, z)[0] > 0.1) continue;
      const top = 0.213 + 0.032 * sm(0.27, 0.385, z) - 0.02 * Math.min(1, (ax / 0.06) ** 2), k = (1 - sm(0.065, 0.085, ax)) * sm(0.25, 0.28, z) * (1 - sm(0.37, 0.39, z));   // (domed across, not cut flat)
      if (y > top) p.setY(i, y - (y - top) * 0.88 * k);
    }
    smoothChest(p, legW);
    taperNape(p);
    const mat = bm.material as import('three').MeshStandardMaterial; mat.side = T.DoubleSide; mat.flatShading = false; mat.metalness = 0.06; mat.roughness = 0.72; mat.emissive = new T.Color(0x14151a);
    add(bm);
    { const { w } = meshes[0]; for (let i = 0; i < p.count; i++) w[i * 5 + 4] = legW[i * 5 + 4]; }
    // ahead of the corner of the mouth the jaw is cut whole, triangle by triangle; behind it each point moves only partly, and the skin stretches unbroken
    { const { orig, w } = meshes[0]; for (let t = 0; t < p.count; t += 3) { let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { x += orig[(t + k) * 3] / 3; y += orig[(t + k) * 3 + 1] / 3; z += orig[(t + k) * 3 + 2] / 3; }
      const below = y < mouthY(z) ? 1 : 0;
      for (let k = 0; k < 3; k++) {
        const i = (t + k) * 3, px = Math.abs(orig[i]), py = orig[i + 1], pz = orig[i + 2], line = mouthY(pz);
        const soft = 0.0002 + 0.004 * (1 - sm(0.42, CORNER, pz)), lip = z > CORNER ? below : 1 - sm(line - soft, line + soft, py);
        w[(t + k) * 5 + 3] = hinged(pz) * lip * sm(line - 0.068, line - 0.052, py) * (1 - sm(0.04, 0.052, px));
      }
    } }
    { const { orig, w } = meshes[0], ids = new Map<string, number>(), weld = new Int32Array(p.count);   // (the jaw and the head are not welded to each other, so the mouth keeps its edge)
      for (let i = 0; i < p.count; i++) { const key = `${orig[i * 3].toFixed(5)},${orig[i * 3 + 1].toFixed(5)},${orig[i * 3 + 2].toFixed(5)},${w[i * 5 + 3]}`; let id = ids.get(key); if (id === undefined) { id = ids.size; ids.set(key, id); } weld[i] = id; }
      bm.userData.weld = weld; }
    eyeMat = new T.MeshBasicMaterial({ color: 0x7a3a12 });
    const hornMat = new T.MeshStandardMaterial({ color: 0x8a8378, roughness: 0.8, metalness: 0.02 });
    for (const sd of [-1, 1]) {   // (each eye is set where a ray from the side first meets the skull, sunk a little into it, with a brow ridge over it)
      const hit = new T.Raycaster(new T.Vector3(sd * 0.5, 0.2202, 0.4195), new T.Vector3(-sd, 0, 0)).intersectObject(bm, false)[0], ex = hit ? Math.abs(hit.point.x) : 0.032;
      const part = (rx: number, ry: number, rz: number, x: number, y: number, z: number, mat: import('three').Material): void => { const g2 = new T.SphereGeometry(1, 12, 8); g2.scale(rx, ry, rz); g2.rotateX(-0.2); g2.translate(sd * x, y, z); const m = new T.Mesh(g2.toNonIndexed(), mat); gltf.scene.add(m); add(m); };
      part(0.0019, 0.0015, 0.0036, ex - 0.0012, 0.2202, 0.4195, eyeMat);   // (small and deep, where the painted eye is)
      // a horn: a smooth taper swept back and up from the back of the skull, curving a little, never hooked
      const path = new T.QuadraticBezierCurve3(new T.Vector3(sd * 0.02, 0.232, 0.383), new T.Vector3(sd * 0.034, 0.263, 0.345), new T.Vector3(sd * 0.041, 0.277, 0.303));
      const tube = new T.TubeGeometry(path, 16, 0.0095, 8, false), tp = tube.attributes.position, c = new T.Vector3();
      for (let r = 0; r <= 16; r++) { path.getPointAt(r / 16, c); const k = 1 - 0.93 * (r / 16); for (let q = 0; q <= 8; q++) { const v = r * 9 + q; tp.setXYZ(v, c.x + (tp.getX(v) - c.x) * k, c.y + (tp.getY(v) - c.y) * k, c.z + (tp.getZ(v) - c.z) * k); } }
      const hm = new T.Mesh(tube.toNonIndexed(), hornMat); hm.userData.heads = [0, 2]; gltf.scene.add(hm); add(hm);
      { const { w } = meshes[meshes.length - 1]; for (let v = 0; v < w.length; v += 5) { w[v] = 0; w[v + 1] = 1; w[v + 2] = 0; w[v + 3] = 0; w[v + 4] = 0; } }   // (rigid with the head)
    }
    hornMaterial = hornMat; await keratin(T, hornMat);
    addHeads(T, bm, hornMat, (m) => { gltf.scene.add(m); add(m); const { w } = meshes[meshes.length - 1]; for (let v = 0; v < w.length; v += 5) { w[v] = 0; w[v + 1] = 1; w[v + 2] = 0; w[v + 3] = 0; w[v + 4] = 0; } });
    frillBone = new T.MeshStandardMaterial({ color: 0x5d5142, roughness: 0.8, metalness: 0.02, vertexColors: true });
    await keratin(T, frillBone);
    await addFrills(T, bm, frillBone, mat, (m, lower) => {
      m.userData.frill = true; gltf.scene.add(m); add(m);
      const { w } = meshes[meshes.length - 1];
      for (let v = 0; v < w.length / 5; v++) { w[v * 5] = 0; w[v * 5 + 1] = 1; w[v * 5 + 2] = 0; w[v * 5 + 3] = lower ? hinged((m.geometry.attributes.rootz ?? m.geometry.attributes.position).getComponent(v, m.geometry.attributes.rootz ? 0 : 2)) : 0; w[v * 5 + 4] = 0; }   // (by its root: weighed corner by corner, a jowl spine was pulled long when the jaw opened)
    });
    // inside the mouth: wet flesh (painted maps), a long ridged tongue, gums and two uneven rows of curved teeth (they show only when the jaws part)
    await buildMouth(T, (geo, mat, lower) => {
      const by = typeof lower === 'function' ? lower : () => lower;
      const m = new T.Mesh(geo.index ? geo.toNonIndexed() : geo, mat); m.userData.mouth = true; gltf.scene.add(m); add(m);
      const { w } = meshes[meshes.length - 1]; for (let i = 0; i < w.length; i += 5) { w[i] = 0; w[i + 2] = 0; w[i + 3] = by(m.geometry, i / 5) * hinged(m.geometry.attributes.position.getZ(i / 5)); w[i + 4] = 0; }
    });
    { // the painted hide, on everything that wears the body's own material
      meshes.forEach(({ m, orig, w }) => { if (m.material === mat) hideAttributes(T, m.geometry, orig, w); });
      const c = TINTS.shock; look.hide = { tint: { value: new T.Vector3(...c.tint) }, tintMix: { value: c.tintMix }, speck: { value: new T.Vector3(...c.speck) }, gain: { value: c.gain } };
      wearHide(mat, { ...(await loadHide(T, renderer)), ...look.hide }); }
    const box = new T.Box3().setFromObject(gltf.scene), sz = box.getSize(new T.Vector3());
    const base = 2.2 / Math.max(sz.x, sz.y, sz.z); root.scale.setScalar(base); root.add(gltf.scene);
    parts = { T, renderer, scene, camera, root, model: gltf.scene, base, meshes, SIZE };
  } catch (e) { failed = true; if (import.meta.env.DEV) console.error('dragon17', e); }
  loading = false;
}

/** Horn and spine: the painted surface, its fibres running along each, its own light and dark raising it a little. */
async function keratin(T: THREE, mat: import('three').MeshStandardMaterial): Promise<void> {
  const loader = new T.TextureLoader(), one = async (colour: boolean) => { const t = await loader.loadAsync(`${import.meta.env.BASE_URL}combat/dragon3d/skin-horn.webp`); if (colour) t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; };
  mat.map = await one(true); mat.bumpMap = await one(false); mat.bumpScale = 1.6; mat.roughness = 0.62; mat.needsUpdate = true;
}

/** THE BONY FACE (goes on three dragons in four; goes with any of the four heads and any colouring): spikes along the brows, a webbed fan of spines at the back of each cheek,
 *  spines down the jowls and under the chin, a low ridge down the snout, and raised scales so the skin is not smooth. Every piece is set on the skull where a ray meets it. */
async function addFrills(T: THREE, skull: import('three').Mesh, bone: import('three').Material, scale: import('three').Material, put: (m: import('three').Mesh, lower: boolean) => void): Promise<void> {
  const V3 = (x: number, y: number, z: number) => new T.Vector3(x, y, z), ray = new T.Raycaster();
  const spikes: Geo[][] = [[], []], plates: Geo[][] = [[], []], webs: Geo[] = [];
  /** Marks every corner of a piece with where along the head it is rooted. */
  const rooted = (g: Geo, z: number): Geo => { g.setAttribute('rootz', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(z), 1)); return g; };
  /** The point of the skull seen from `from` looking at `at`, with the way out of it there. */
  const on = (from: import('three').Vector3, at: import('three').Vector3): { p: import('three').Vector3; out: import('three').Vector3; uv: import('three').Vector2 } | null => {
    ray.set(from, at.clone().sub(from).normalize()); const hit = ray.intersectObject(skull, false)[0];
    return hit ? { p: hit.point.clone(), out: hit.point.clone().sub(at).normalize(), uv: hit.uv?.clone() ?? new T.Vector2() } : null;
  };
  /** A tapering spine from a point of the skin along `dir`, curving a little toward `bend`. */
  const spine = (base: import('three').Vector3, dir: import('three').Vector3, long: number, thick: number, bend: import('three').Vector3, lower: number, uv: import('three').Vector2 = new T.Vector2()): import('three').Vector3 => {
    long *= 0.85; thick *= 1.75;
    const tip = base.clone().addScaledVector(dir, long).addScaledVector(bend, long * 0.25);
    const path = new T.QuadraticBezierCurve3(base, base.clone().addScaledVector(dir, long * 0.55), tip), tube = new T.TubeGeometry(path, 10, thick, 10, false), tp = tube.attributes.position, c = V3(0, 0, 0);
    for (let r = 0; r <= 10; r++) { path.getPointAt(r / 10, c); const k = 1 - 0.94 * (r / 10); for (let q = 0; q <= 10; q++) { const v = r * 11 + q; tp.setXYZ(v, c.x + (tp.getX(v) - c.x) * k, c.y + (tp.getY(v) - c.y) * k, c.z + (tp.getZ(v) - c.z) * k); } }
    const col: number[] = [];
    for (let r = 0; r <= 10; r++) { const k = 0.34 + 0.66 * sm(0.05, 0.75, r / 10); for (let q = 0; q <= 10; q++) col.push(k, k, k); }
    tube.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    tube.computeVertexNormals(); spikes[lower].push(rooted(tube.toNonIndexed(), base.z));
    const collar = new T.TubeGeometry(path, 10, thick, 10, false), cp = collar.attributes.position, st = collar.attributes.uv;
    for (let r = 0; r <= 10; r++) { const u = (r / 10) * 0.3; path.getPointAt(u, c); const centre = c.clone(), k = (1 - 0.94 * u) * (1.75 - 2.5 * u);
      for (let q = 0; q <= 10; q++) { const v = r * 11 + q, a = V3(0, 0, 0).fromBufferAttribute(tp, v); path.getPointAt(r / 10, c); a.sub(c).normalize().multiplyScalar(thick * k).add(centre); cp.setXYZ(v, a.x, a.y, a.z); st.setXY(v, uv.x + (q / 10) * 0.03, uv.y + u * 0.05); } }
    collar.computeVertexNormals(); plates[lower].push(rooted(collar.toNonIndexed(), base.z)); return tip;
  };
  /** One raised scale: a flat pointed plate lying on the skin, its point to the back. */
  const plate = (p: import('three').Vector3, out: import('three').Vector3, uv: import('three').Vector2, size: number, lower: number): void => {
    const back = V3(0, 0, -1).addScaledVector(out, out.z).normalize(), across = V3(0, 0, 0).crossVectors(out, back).normalize();
    const at = (a: number, b: number, h: number) => p.clone().addScaledVector(back, a * size).addScaledVector(across, b * size).addScaledVector(out, h * size);
    const rim = [[-0.75, 0], [-0.45, 0.62], [0.2, 0.82], [0.85, 0.52], [1.4, 0], [0.85, -0.52], [0.2, -0.82], [-0.45, -0.62]];
    const pos: number[] = [], st: number[] = [], idx: number[] = [];
    const add = (i: number, j: number, h: number): void => { const v = at(i, j, h); pos.push(v.x, v.y, v.z); st.push(uv.x + j * size * 0.9, uv.y + i * size * 0.9); };
    for (const [i, j] of rim) add(i, j, -0.14 + 0.36 * Math.max(0, i - 0.6));
    for (const [i, j] of rim) add(0.22 + (i - 0.22) * 0.58, j * 0.58, 0.13 + 0.11 * Math.max(0, i));
    add(0.45, 0, 0.26);
    for (let k = 0; k < 8; k++) { const n = (k + 1) % 8; idx.push(k, 8 + n, n, k, 8 + k, 8 + n, 8 + k, 16, 8 + n); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(st, 2)); g.setIndex(idx); g.computeVertexNormals();
    const out2 = V3(0, 0, 0).fromBufferAttribute(g.attributes.normal as import('three').BufferAttribute, 16);
    if (out2.dot(out) < 0) { for (let k = 0; k < idx.length; k += 3) [idx[k + 1], idx[k + 2]] = [idx[k + 2], idx[k + 1]]; g.setIndex(idx); g.computeVertexNormals(); }
    plates[lower].push(rooted(g.toNonIndexed(), p.z));
  };
  for (const sd of [-1, 1]) {
    const side = (y: number, z: number) => on(V3(sd * 0.3, y, z), V3(0, y, z));
    // the brows: four spines over each eye, longer toward the back
    for (const [y, z, long] of [[0.233, 0.402, 0.009], [0.2365, 0.392, 0.014], [0.238, 0.379, 0.02], [0.236, 0.366, 0.028]]) {
      const h = side(y, z); if (!h) continue;
      spine(h.p.clone().addScaledVector(h.out, -0.0015), V3(sd * 0.45, 0.55, -0.7).normalize(), long, 0.0016 + long * 0.11, V3(0, 0.3, -1), 0, h.uv);
      plate(h.p.clone(), h.out, h.uv, 0.0066, 0);
    }
    // the cheek frill: a fan of spines from the back of the cheek, with a web of skin between them
    const tips: import('three').Vector3[] = [], roots: import('three').Vector3[] = [];
    for (const [y, z, long, up] of [[0.219, 0.373, 0.034, 0.45], [0.209, 0.372, 0.04, 0.12], [0.199, 0.375, 0.037, -0.22], [0.189, 0.381, 0.029, -0.5]]) {
      const h = side(y, z); if (!h) continue;
      const root = h.p.clone().addScaledVector(h.out, -0.002); roots.push(root);
      tips.push(spine(root, V3(sd * 0.55, up, -0.75).normalize(), long, 0.0031, V3(sd * 0.3, up, -0.6), y < mouthY(z) ? 1 : 0, h.uv));
    }
    const webUv = side(0.205, 0.386)?.uv ?? new T.Vector2();
    for (let i = 0; i + 1 < tips.length; i++) {
      const a = roots[i], b = roots[i + 1], c = a.clone().lerp(tips[i], 0.82), d = b.clone().lerp(tips[i + 1], 0.82), mid = c.clone().lerp(d, 0.5).lerp(a.clone().lerp(b, 0.5), 0.28);
      const faces: import('three').Vector3[] = [a, mid, b];
      for (const [from, to, hub, seed] of [[c, mid, a, 1], [mid, d, b, 2]] as const) {
        const rim = [0, 1, 2, 3, 4, 5, 6].map((k) => from.clone().lerp(to, k / 6).lerp(hub, k % 2 ? 0.22 + 0.2 * Math.abs(Math.sin(k * 7.7 + seed * 3 + i * 5)) : 0));
        for (let k = 0; k < 6; k++) faces.push(hub, rim[k], rim[k + 1]);
      }
      const tri = faces.concat(faces.map((_, k) => faces[k - (k % 3) + [0, 2, 1][k % 3]])).flatMap((v) => [v.x, v.y, v.z]);   // (and the same again, facing the other way)
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(tri, 3)); const st: number[] = [];
      for (let k = 0; k < tri.length; k += 3) st.push(webUv.x + tri[k + 2] * 0.9, webUv.y + tri[k + 1] * 0.9);
      g.setAttribute('uv', new T.Float32BufferAttribute(st, 2)); g.computeVertexNormals(); webs.push(g);
    }
    // the jowls: spines along the lower jaw, pointing down and back, and a pair under the chin
    for (const [z, long] of [[0.404, 0.022], [0.418, 0.018], [0.432, 0.014], [0.447, 0.01]]) {
      const h = side(mouthY(z) - 0.0105, z); if (!h) continue;
      spine(h.p.clone().addScaledVector(h.out, -0.0015), V3(sd * 0.5, -0.5, -0.7).normalize(), long, 0.0014 + long * 0.1, V3(0, -0.2, -1), 1, h.uv);
    }
    for (const [z, long] of [[0.452, 0.012], [0.466, 0.008]]) {
      const h = on(V3(sd * 0.012, -0.1, z), V3(sd * 0.006, mouthY(z), z)); if (h) spine(h.p, V3(sd * 0.15, -0.8, -0.6).normalize(), long, 0.0022, V3(0, 0, -1), 1, h.uv);
    }
    // raised scales, thickest over the cheek and thinning toward the muzzle, set unevenly so they never read as rows of studs
    const rnd = (n: number): number => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
    for (let row = 0; row < 5; row++) for (let k = 0; k < 8; k++) {
      const n = row * 17 + k * 3 + 1, z = 0.379 + k * 0.0105 + (row % 2) * 0.005 + (rnd(n) - 0.5) * 0.006, y = mouthY(z) - 0.013 + row * 0.0095 + (rnd(n + 1) - 0.5) * 0.006;
      if (rnd(n + 2) < k / 11 || Math.hypot(y - 0.221, z - 0.386) < 0.011 || Math.abs(y - mouthY(z)) < 0.0045) continue;   // (the eye and the lips are left clear)
      const h = side(y, z); if (h && Math.abs(h.p.x) < 0.075) plate(h.p, h.out, h.uv, (0.0038 + 0.0032 * rnd(n + 3)) * (1 - k / 14), y < mouthY(z) ? 1 : 0);
    }
  }
  // down the middle of the snout and brow: a low ridge of small spines
  for (const [z, long] of [[0.378, 0.02], [0.394, 0.015], [0.412, 0.009], [0.43, 0.007], [0.448, 0.008], [0.466, 0.009]]) {
    const h = on(V3(0, 0.6, z), V3(0, mouthY(z), z)); if (h) spine(h.p.clone().add(V3(0, -0.0015, 0)), V3(0, 0.75, -0.66).normalize(), long, 0.0016 + long * 0.09, V3(0, 0, -1), 0, h.uv);
  }
  const { mergeGeometries } = await import('three/examples/jsm/utils/BufferGeometryUtils.js');
  for (const low of [0, 1]) for (const [list, mat] of [[spikes[low], bone], [plates[low], scale]] as const) {
    if (!list.length) continue;
    for (const g of list) if (!g.attributes.uv) g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    put(new T.Mesh(mergeGeometries(list) as Geo, mat), low === 1);
  }
  if (webs.length) { const m = new T.Mesh(mergeGeometries(webs) as Geo, scale); m.userData.web = true; put(m, false); }
}

/** The underside of the ribcage is evened out, so the chest is one curve with only a hint of its plates (the sculpt had three sharp lumps). Corners at one spot move together. */
function smoothChest(p: import('three').BufferAttribute | import('three').InterleavedBufferAttribute, legW: Float32Array): void {
  const legs = new Map<number, number>();
  const ids = new Map<string, number>(), at = new Int32Array(p.count), pts: number[] = [], near: Set<number>[] = [];
  for (let i = 0; i < p.count; i++) { const key = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`; let id = ids.get(key); if (id === undefined) { id = ids.size; ids.set(key, id); pts.push(p.getX(i), p.getY(i), p.getZ(i)); near.push(new Set()); } at[i] = id; legs.set(id, legW[i * 5 + 4]); }
  for (let t = 0; t + 2 < p.count; t += 3) for (let k = 0; k < 3; k++) { const a = at[t + k], b = at[t + ((k + 1) % 3)]; if (a !== b) { near[a].add(b); near[b].add(a); } }
  const weight = near.map((_, i) => { const x = Math.abs(pts[i * 3]), y = pts[i * 3 + 1], z = pts[i * 3 + 2], s = 0.66 * y + 0.75 * z, d = -0.75 * y + 0.66 * z;   // (s: along the spine; d: out toward the belly)
    return (1 - sm(0.055, 0.085, x)) * sm(-0.01, 0.03, s) * (1 - sm(0.27, 0.32, s)) * sm(0.07, 0.12, d) * (1 - Math.min(1, 4 * (legs.get(i) ?? 0))); });   // (the thighs are left as they are)
  let v = Float32Array.from(pts);
  for (let pass = 0; pass < 24; pass++) { const to = Float32Array.from(v); near.forEach((n, i) => { if (!weight[i] || !n.size) return; for (let k = 0; k < 3; k++) { let sum = 0; for (const j of n) sum += v[j * 3 + k]; to[i * 3 + k] = v[i * 3 + k] + 0.6 * weight[i] * (sum / n.size - v[i * 3 + k]); } }); v = to; }
  for (let i = 0; i < p.count; i++) { const j = at[i] * 3; p.setXYZ(i, pts[j] + (v[j] - pts[j]) * 0.85, pts[j + 1] + (v[j + 1] - pts[j + 1]) * 0.85, pts[j + 2] + (v[j + 2] - pts[j + 2]) * 0.85); }
}

/** The row of spikes up the back of the neck steps down from the shoulders to a very small one at the back of the skull: each corner is drawn part of the way to the same surface smoothed flat, more the higher up it is. */
function taperNape(p: import('three').BufferAttribute | import('three').InterleavedBufferAttribute): void {
  const ids = new Map<string, number>(), at = new Int32Array(p.count), pts: number[] = [], near: Set<number>[] = [];
  for (let i = 0; i < p.count; i++) { const key = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`; let id = ids.get(key); if (id === undefined) { id = ids.size; ids.set(key, id); pts.push(p.getX(i), p.getY(i), p.getZ(i)); near.push(new Set()); } at[i] = id; }
  for (let t = 0; t + 2 < p.count; t += 3) for (let k = 0; k < 3; k++) { const a = at[t + k], b = at[t + ((k + 1) % 3)]; if (a !== b) { near[a].add(b); near[b].add(a); } }
  const span = near.map((_, i) => { const x = Math.abs(pts[i * 3]), y = pts[i * 3 + 1], z = pts[i * 3 + 2], s = 0.66 * y + 0.75 * z, h = 0.75 * y - 0.66 * z;   // (s: along the spine; h: out of the back)
    const centre = -0.135 + (s - 0.214) * 0.2;                                                                                                               // (the middle of the neck)
    return (1 - sm(0.045, 0.065, x)) * sm(0.225, 0.255, s) * (1 - sm(0.43, 0.455, s)) * sm(centre + 0.03, centre + 0.055, h); });
  let v = Float32Array.from(pts);
  for (let pass = 0; pass < 40; pass++) { const to = Float32Array.from(v); near.forEach((n, i) => { if (!span[i] || !n.size) return; for (let k = 0; k < 3; k++) { let sum = 0; for (const j of n) sum += v[j * 3 + k]; to[i * 3 + k] = v[i * 3 + k] + 0.6 * span[i] * (sum / n.size - v[i * 3 + k]); } }); v = to; }
  for (let i = 0; i < p.count; i++) { const j = at[i] * 3, s = 0.66 * pts[j + 1] + 0.75 * pts[j + 2], cut = 0.9 * Math.min(1, Math.max(0, (s - 0.24) / (0.39 - 0.24)));
    p.setXYZ(i, pts[j] + (v[j] - pts[j]) * cut, pts[j + 1] + (v[j + 1] - pts[j + 1]) * cut, pts[j + 2] + (v[j + 2] - pts[j + 2]) * cut); }
}

/** THE OTHER THREE HEADS (head 0 is the pair of swept horns above). 1: addax horns, long, twisted and ringed. 2: the swept horns, with a few small ones stepping down each side of the face to the jaw.
 *  3: no great horns, only the small ones, from one cheek over the top of the skull to the other. */
function addHeads(T: THREE, skull: import('three').Mesh, mat: import('three').Material, put: (m: import('three').Mesh) => void): void {
  const V3 = (x: number, y: number, z: number) => new T.Vector3(x, y, z), ray = new T.Raycaster();
  // a horn run along a line, tapering to a point; `ridge` rings it
  const horn = (path: import('three').Curve<import('three').Vector3>, thick: number, rings: number, ridge: number, heads: number[]): void => {
    const tube = new T.TubeGeometry(path, rings, thick, 9, false), tp = tube.attributes.position, c = V3(0, 0, 0);
    for (let r = 0; r <= rings; r++) { const u = r / rings; path.getPointAt(u, c); const k = (1 - 0.93 * u ** 1.15) * (1 + ridge * Math.max(0, Math.sin(u * 95)) * (1 - sm(0.62, 0.8, u)));
      for (let q = 0; q <= 9; q++) { const v = r * 10 + q; tp.setXYZ(v, c.x + (tp.getX(v) - c.x) * k, c.y + (tp.getY(v) - c.y) * k, c.z + (tp.getZ(v) - c.z) * k); } }
    const geo = tube.toNonIndexed(); geo.computeVertexNormals();
    const m = new T.Mesh(geo, mat); m.userData.heads = heads; put(m);
  };
  for (const sd of [-1, 1]) {
    // addax: swept up and back, winding round its own line, two turns, each horn the mirror of the other
    const spine = new T.CatmullRomCurve3([V3(sd * 0.02, 0.231, 0.383), V3(sd * 0.033, 0.262, 0.352), V3(sd * 0.045, 0.28, 0.31), V3(sd * 0.055, 0.304, 0.276), V3(sd * 0.066, 0.335, 0.252)]);
    const twisted = Array.from({ length: 49 }, (_, i) => { const u = i / 48, c = spine.getPointAt(u), t = spine.getTangentAt(u), a = V3(sd, 0, 0).addScaledVector(t, -t.x * sd).normalize(), b = V3(0, 0, 0).crossVectors(t, a), turn = u * Math.PI * 4.4, out = 0.0085 * Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 0.8;
      return c.addScaledVector(a, out * Math.cos(turn)).addScaledVector(b, sd * out * Math.sin(turn)); });
    horn(new T.CatmullRomCurve3(twisted), 0.0082, 120, 0.2, [1]);
  }
  // a small horn set in the skin: found by looking at the skull from outside, pointing back and out of it, curving up a little
  const small = (from: import('three').Vector3, toward: import('three').Vector3, long: number, heads: number[]): void => {
    ray.set(from, toward.clone().sub(from).normalize()); const hit = ray.intersectObject(skull, false)[0]; if (!hit) return;
    const out = hit.point.clone().sub(toward).normalize(), dir = out.clone().multiplyScalar(0.75).add(V3(0, 0.12, -0.85)).normalize(), base = hit.point.clone().addScaledVector(out, -0.0035);
    horn(new T.QuadraticBezierCurve3(base, base.clone().addScaledVector(dir, long * 0.55), base.clone().addScaledVector(dir, long).add(V3(0, long * 0.22, 0))), long * 0.16, 14, 0, heads);
  };
  for (const sd of [-1, 1]) {
    // down each side of the face, from by the great horns to the jaw, each smaller than the one above: [height, along, length]
    for (const [y, z, long] of [[0.229, 0.366, 0.034], [0.214, 0.362, 0.028], [0.2, 0.367, 0.022], [0.188, 0.378, 0.016]]) small(V3(sd * 0.3, y, z), V3(0, y, z), long, [2, 3]);
    // over the top of the skull (the head with no great horns): the largest at the corners, where those stood
    small(V3(sd * 0.17, 0.42, 0.372), V3(sd * 0.012, 0.21, 0.372), 0.044, [3]);
    small(V3(sd * 0.07, 0.45, 0.368), V3(sd * 0.008, 0.21, 0.368), 0.033, [3]);
  }
  small(V3(0, 0.5, 0.365), V3(0, 0.21, 0.365), 0.027, [3]);
}

type Geo = import('three').BufferGeometry;
/** The inside of the mouth. `put` adds a part; lower = 1 goes with the jaw, 0 stays with the skull. */
async function buildMouth(T: THREE, put: (geo: Geo, mat: import('three').Material, lower: number | ((g: Geo, i: number) => number)) => void): Promise<void> {
  const loader = new T.TextureLoader(), map = async (n: string) => { const t = await loader.loadAsync(`${import.meta.env.BASE_URL}combat/dragon3d/mouth-${n}.webp`); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; };
  const [fleshMap, tongueMap, toothMap] = await Promise.all(['flesh', 'tongue', 'tooth'].map(map));
  const flesh = new T.MeshStandardMaterial({ map: fleshMap, color: 0x5c4444, bumpMap: fleshMap, bumpScale: 1.6, roughness: 0.52, side: T.DoubleSide, emissive: 0x000000 });
  const tongue = new T.MeshStandardMaterial({ map: tongueMap, color: 0x6f5557, bumpMap: tongueMap, bumpScale: 2.2, roughness: 0.55, emissive: 0x020000 });
  const gum = new T.MeshStandardMaterial({ map: fleshMap, color: 0x3c2628, bumpMap: fleshMap, bumpScale: 1.0, roughness: 0.55 });
  const bone = new T.MeshStandardMaterial({ map: toothMap, color: 0xb4b4b2, bumpMap: toothMap, bumpScale: 1.0, roughness: 0.42, vertexColors: true, emissive: 0x0c0b09 });
  const V3 = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
  // a soft shape run along a line, its width and thickness given along the way, with an optional groove down the middle of its top
  const run = (pts: import('three').Vector3[], wide: (t: number) => number, deep: (t: number) => number, groove: number, rings = 20, sides = 14): Geo => {
    const path = new T.CatmullRomCurve3(pts), pos: number[] = [], uv: number[] = [], idx: number[] = [], c = new T.Vector3();
    for (let r = 0; r <= rings; r++) { const t = r / rings; path.getPoint(t, c);
      for (let q = 0; q <= sides; q++) { const a = (q / sides) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a), dip = y > 0 ? groove * Math.max(0, 1 - Math.abs(x) * 3.5) : 0; pos.push(c.x + x * wide(t), c.y + (y - dip) * deep(t), c.z); uv.push(q / sides * 2, t * 2.2); } }
    for (let r = 0; r < rings; r++) for (let q = 0; q < sides; q++) { const a = r * (sides + 1) + q, b = a + sides + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  const floor = (z: number, dy: number) => V3(0, mouthY(z) + dy, z);
  put(run([floor(0.422, 0.004), floor(0.44, 0.0055), floor(0.465, 0.004), floor(0.49, 0.002)], (t) => 0.0155 * (1 - 0.66 * t), () => 0.0022, 0), flesh, 0);                    // the roof of the mouth
  put(run([floor(0.422, -0.006), floor(0.44, -0.0095), floor(0.465, -0.009), floor(0.49, -0.005)], (t) => 0.0155 * (1 - 0.66 * t), () => 0.0028, 0), flesh, 1);              // its floor
  put(run([floor(0.42, -0.008), floor(0.434, -0.002), floor(0.452, -0.004), floor(0.47, -0.005), floor(0.483, -0.002)], (t) => 0.0105 * Math.sqrt(Math.max(0.04, 1 - t * t * t)) * (1 - 0.3 * t), (t) => 0.006 * (1 - 0.6 * t), 0.55), tongue, 1);
  // the back of the throat and the skin of the cheeks: from the upper jaw to the lower, so nothing is seen through the open mouth
  const skin = (pts: [number, number][]): Geo => {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [], rows = 6;
    for (let r = 0; r <= rows; r++) for (const [x, z] of pts) { const u = r / rows; pos.push(x, mouthY(z) - 0.006 + 0.0115 * u, z); uv.push(x * 40 + z * 30, u * 1.5); }
    for (let r = 0; r < rows; r++) for (let q = 0; q + 1 < pts.length; q++) { const a = r * pts.length + q, b = a + pts.length; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  const stretch = (g: Geo, i: number): number => 1 - Math.min(1, Math.max(0, (g.attributes.position.getY(i) - mouthY(g.attributes.position.getZ(i)) + 0.006) / 0.0115));
  put(skin([[-0.015, 0.442], [-0.016, 0.428], [-0.012, 0.42], [-0.007, 0.416], [0, 0.415], [0.007, 0.416], [0.012, 0.42], [0.016, 0.428], [0.015, 0.442]]), flesh, stretch);
  const teeth: Geo[][] = [[], []];
  for (const sd of [-1, 1]) for (const low of [0, 1]) {
    const gx = (z: number) => sd * Math.max(0.006, 0.0245 - (z - 0.42) * 0.27);
    put(run([0.441, 0.45, 0.463, 0.48, 0.492].map((z) => V3(gx(z), mouthY(z) + (low ? -0.005 : 0.0045), z)), () => 0.0036, () => 0.0028, 0, 14, 8), gum, low);
    for (let k = 2; k < 9; k++) {
      const z = 0.414 + k * 0.0093 + low * 0.0045, fang = k === 6 ? 2 : k === 7 ? 1.45 : 1, jitter = 0.82 + 0.36 * Math.abs(Math.sin(k * 7.3 + sd * 2.1 + low * 4));
      const h = 0.0095 * fang * jitter * (low ? 0.85 : 1), rad = 0.0021 * Math.sqrt(fang) * (0.9 + 0.2 * jitter), c = new T.ConeGeometry(rad, h, 9, 6);
      const pa = c.attributes.position, col: number[] = [];
      for (let v = 0; v < pa.count; v++) { const u = pa.getY(v) / h + 0.5; pa.setZ(v, pa.getZ(v) - h * 0.34 * u * u); pa.setX(v, pa.getX(v) * 0.82); const stain = 0.3 + 0.7 * sm(0.05, 0.75, u); col.push(stain, stain * (0.92 + 0.08 * u), stain * (0.84 + 0.16 * u)); }   // (curved back toward the throat, flattened, brown at the root)
      c.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      if (!low) c.rotateZ(Math.PI);
      c.rotateZ((low ? -1 : 1) * sd * 0.14); c.computeVertexNormals();
      c.translate(gx(z), mouthY(z) + (low ? -1 : 1) * (0.0042 - h / 2), z);
      teeth[low].push(c.toNonIndexed());
    }
  }
  const { mergeGeometries } = await import('three/examples/jsm/utils/BufferGeometryUtils.js');
  for (const low of [0, 1]) put(mergeGeometries(teeth[low]) as Geo, bone, low);
}

let armAxis: [number, number, number] | null = null;

/** The game's flap number (about -1.8 lowest downstroke, -0.85 glide, -0.3 highest upstroke) as the turn of the whole wing from the model's raised rest. */
export const wingAngle = (flap: number): number => Math.max(-1.15, Math.min(0.22, -0.38 + (flap + 0.85) * 0.75));

/** THE WING BENDS: besides the shoulder it has an elbow and a wrist, found on the right wing at rest, on its leading edge (the left mirrors them). */
interface Joint { x: number; y: number; z: number; u: number }
let joints: { span: number; elbow: Joint; wrist: Joint } | null = null;
function findJoints(orig: Float32Array, w: Float32Array): void {
  const at: number[] = [], r = (i: number): number => Math.hypot(orig[i * 3] - SH.x, orig[i * 3 + 1] - SH.y);
  for (let i = 0; i < orig.length / 3; i++) if (w[i * 5] > 0.9 && orig[i * 3] > 0) at.push(i);
  if (!at.length) return;
  const span = at.reduce((m, i) => Math.max(m, r(i)), 0.001);
  const joint = (u: number): Joint => { const band = at.filter((i) => Math.abs(r(i) / span - u) < 0.06).sort((a, b) => orig[b * 3 + 2] - orig[a * 3 + 2]); const front = band.slice(0, Math.max(1, Math.round(band.length * 0.15))), mean = (k: number): number => front.reduce((a, i) => a + orig[i * 3 + k], 0) / Math.max(1, front.length); return { x: mean(0), y: mean(1), z: mean(2), u }; };
  joints = { span, elbow: joint(0.38), wrist: joint(0.66) };
}
/** Bends what lies beyond a joint: `lift` turns it up or down, `back` sweeps it toward the tail. */
function bend(p: number[], side: number, j: Joint, weight: number, lift: number, back: number): void {
  const jx = side * j.x;
  let dx = p[0] - jx, dy = p[1] - j.y, dz = p[2] - j.z;
  { const th = side * lift * weight, c = Math.cos(th), s = Math.sin(th); [dx, dy] = [dx * c - dy * s, dx * s + dy * c]; }
  { const th = back * weight, c = Math.cos(th), s = Math.sin(th), out = side * dx; dx = side * (out * c + dz * s); dz = dz * c - out * s; }
  p[0] = jx + dx; p[1] = j.y + dy; p[2] = j.z + dz;
}

export function poseDragon3(q: Pose3, time: number): void {
  const p = parts; if (!p) return;
  // FLYING AWAY AND CIRCLING each wing is turned 15 degrees about its own arm, so the back of the membrane rides lower while the arm, at the front, stays where it was (q.tilt: 0 to 1, set by dragon3d.ts)
  const tilt = Math.max(0, Math.min(1, (q as Pose3 & { tilt?: number }).tilt ?? 0)) * (15 * Math.PI) / 180;
  if (tilt && !armAxis) { const { orig, w } = p.meshes[0]; let top = -1;   // (the arm runs from the shoulder to the highest point of the wing at rest: found once, on the right wing)
    for (let i = 0; i < orig.length / 3; i++) if (w[i * 5] > 0.9 && orig[i * 3] > 0 && (top < 0 || orig[i * 3 + 1] > orig[top * 3 + 1])) top = i;
    if (top >= 0) { const v = [orig[top * 3] - SH.x, orig[top * 3 + 1] - SH.y, orig[top * 3 + 2] - SH.z], n = Math.hypot(v[0], v[1], v[2]) || 1; armAxis = [v[0] / n, v[1] / n, v[2] / n]; } }
  const rear = Math.max(0, Math.min(1, q.rear ?? 0));
  const a = wingAngle(q.flap), stroke = a + 0.38, tuck = Math.max(0, Math.min(1, q.legs)) * (1 - rear), facing = Math.cos(q.yaw) ** 2;
  const nk = (q.neck || 0) * (1 - ((q.neck || 0) < 0 ? 0.8 : 0.45) * facing) * (1 - 0.6 * rear) + 0.75 * rear;   // (reared, the head comes forward and looks at you)
  if (!joints) findJoints(p.meshes[0].orig, p.meshes[0].w);
  // each part of the wing trails the one inside it: how far behind the elbow is the shoulder, and the tip the elbow
  const a2 = wingAngle(q.flap2), a3 = wingAngle(q.flap3 ?? q.flap2), elbowLift = (a2 - a) * 0.95, wristLift = (a3 - a2) * 1.6;
  const rising = Math.max(0, Math.min(1, (q.flap - q.flap2) * 1.5)), fold = Math.max(q.fold ?? 0, rising * 0.55) * (1 - rear);   // (half closed on the way up)
  const pt = [0, 0, 0];
  for (const { m, orig, w } of p.meshes) {
    if (m.userData.frill) { m.visible = look.frill; if (!m.visible) continue; }
    if (m.userData.heads) { m.visible = (m.userData.heads as number[]).includes(look.head); if (!m.visible) continue; }
    if (m.userData.mouth) { m.visible = q.jaw > 0.15; if (!m.visible) continue; }   // (shut: nothing of the mouth is worked out)
    const pa = m.geometry.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      let x = orig[i * 3], y = orig[i * 3 + 1], z = orig[i * 3 + 2];
      const wing = w[i * 5], neck = w[i * 5 + 1], tail = w[i * 5 + 2], jaw = w[i * 5 + 3], leg = w[i * 5 + 4], side = x >= 0 ? 1 : -1;
      if (wing > 0.001 && joints) {
        const u = Math.min(1, Math.hypot(Math.abs(x) - SH.x, y - SH.y) / joints.span), trail = sm(0.17, -0.08, z) * u;
        pt[0] = x; pt[1] = y; pt[2] = z;
        // the skin behind the bones fills like a sail against the stroke, and ripples a little in the glide
        pt[1] += wing * trail * ((a2 - a) * 0.13 + 0.005 * Math.sin(time * 13 - z * 34 + Math.abs(x) * 9)) * (1 - rear);
        const wr = sm(joints.wrist.u - 0.11, joints.wrist.u + 0.11, u) * wing, el = sm(joints.elbow.u - 0.13, joints.elbow.u + 0.13, u) * wing;
        if (wr > 0.001) bend(pt, side, joints.wrist, wr, wristLift * (1 - rear), 0.95 * fold);
        if (el > 0.001) bend(pt, side, joints.elbow, el, elbowLift * (1 - rear), 0.55 * fold);
        x = pt[0]; y = pt[1]; z = pt[2];
      }
      if (wing > 0.001) {
        let dx = x - side * SH.x, dy = y - SH.y, dz = z - SH.z;
        if (tilt && armAxis) {   // (turned about the arm: the left wing's axis is the right's mirrored, and it turns the other way)
          const ux = side * armAxis[0], uy = armAxis[1], uz = armAxis[2], th = -side * tilt * wing, ct = Math.cos(th), st = Math.sin(th), dot = dx * ux + dy * uy + dz * uz;
          [dx, dy, dz] = [dx * ct + (uy * dz - uz * dy) * st + ux * dot * (1 - ct), dy * ct + (uz * dx - ux * dz) * st + uy * dot * (1 - ct), dz * ct + (ux * dy - uy * dx) * st + uz * dot * (1 - ct)];
        }
        const flapT = side * (a * (1 - rear) - 0.12 * rear) * wing, c = Math.cos(flapT), s = Math.sin(flapT);   // up and down (flight)
        [dx, dy] = [dx * c - dy * s, dx * s + dy * c];
        if (rear > 0.001) {   // forward and back, round the upright spine (the attack)
          const sweep = 0.3 + 0.72 * Math.sin(time * 4.6 - 1.25 * Math.min(1, Math.abs(dx) / 0.45));   // (how far forward, at you and back again: the tips come after)
          const t = -side * sweep * rear * wing, ct = Math.cos(t), st = Math.sin(t), dot = dy * UP.y + dz * UP.z;
          [dx, dy, dz] = [dx * ct + (UP.y * dz - UP.z * dy) * st, dy * ct + (UP.z * dx) * st + UP.y * dot * (1 - ct), dz * ct - (UP.y * dx) * st + UP.z * dot * (1 - ct)];
        }
        x = side * SH.x + dx; y = SH.y + dy; z = SH.z + dz;
      }
      if (tail > 0.001) {
        const far = Math.min(1, Math.max(0, (TAILZ - z) / 0.55));
        const th = (q.tail || 0) * tail * (0.2 + 0.8 * far);
        if (th) { const dx = x, dz = z - TAILZ; x = dx * Math.cos(th) + dz * Math.sin(th); z = TAILZ - dx * Math.sin(th) + dz * Math.cos(th); }
        const ph = time * 4 - z * 7, amp = (0.012 + 0.05 * far) * tail;
        x += amp * Math.sin(ph); y += 0.25 * amp * Math.sin(ph + 1.2) - 0.05 * rear * far * tail; y += (TAILY - y) * 0.15 * q.straight * far * tail;
      }
      if (jaw > 0.001 && q.jaw > 0.001) {
        const th = q.jaw * 0.6, dy = y - HINGE.y, dz = z - HINGE.z;
        y = HINGE.y + dy * Math.cos(th) - dz * Math.sin(th); z = HINGE.z + dy * Math.sin(th) + dz * Math.cos(th);
      }
      if (neck > 0.001) {
        const th = nk * neck, dy = y - NECK.y, dz = z - NECK.z;
        y = NECK.y + dy * Math.cos(th) - dz * Math.sin(th); z = NECK.z + dy * Math.sin(th) + dz * Math.cos(th) + (q.thrust || 0) * neck * 0.1;
        if (q.lunge) { const k = 1 + 0.2 * q.lunge * neck * neck; x *= k; y = NECK.y + (y - NECK.y) * k; z = NECK.z + (z - NECK.z) * k; }   // (the neck shoots out, and the head with it, toward your face)
        const hy = (q.headYaw || 0) * neck; if (hy) { const nx = x * Math.cos(hy) + (z - NECK.z) * Math.sin(hy); z = NECK.z - x * Math.sin(hy) + (z - NECK.z) * Math.cos(hy); x = nx; }
      }
      if (leg > 0.001) {   // the legs hang low; they draw up only a little in a swoop
        // in flight and circling the legs and feet are a tenth smaller, about the hip; reared to attack (rear 0.75 for a bite, 1 for fire) they are full size
        const small = 1 - 0.1 * Math.min(1, leg) * (1 - Math.min(1, rear / 0.75)), cx = side * HIP.x;
        x = cx + (x - cx) * small; y = HIP.y + (y - HIP.y) * small; z = HIP.z + (z - HIP.z) * small;
        const th = (-0.22 * (1 - rear) + 0.3 * rear + 0.85 * tuck * (1 - (q.talons ?? 0)) - 0.85 * (q.talons ?? 0) * (1 - rear) + 0.07 * stroke * (1 - rear) + 0.04 * Math.sin(time * 3 + side)) * leg, dy = y - HIP.y, dz = z - HIP.z;
        y = HIP.y + dy * Math.cos(th) - dz * Math.sin(th); z = HIP.z + dy * Math.sin(th) + dz * Math.cos(th);
      }
      y += 0.012 * stroke * (1 - wing) * (1 - rear);
      pa.setXYZ(i, x, y, z);
    }
    pa.needsUpdate = true; m.geometry.computeVertexNormals();
    if (m.userData.weld) smooth(m.geometry, m.userData.weld as Int32Array);
  }
  p.root.rotation.set(q.pitch * (1 - rear) + LEVEL * (1 - rear) + REARED * rear, q.yaw, q.roll * (1 - rear), 'YXZ'); p.root.scale.setScalar(p.base * q.scale);
}
/** Shades the skin smoothly across triangles that each have their own corners: corners at one spot share one normal. */
function smooth(g: import('three').BufferGeometry, weld: Int32Array): void {
  const n = g.attributes.normal.array as Float32Array, sum = new Float32Array(weld.length * 3);
  for (let i = 0; i < weld.length; i++) for (let k = 0; k < 3; k++) sum[weld[i] * 3 + k] += n[i * 3 + k];
  for (let i = 0; i < weld.length; i++) { const j = weld[i] * 3, len = Math.hypot(sum[j], sum[j + 1], sum[j + 2]) || 1; for (let k = 0; k < 3; k++) n[i * 3 + k] = sum[j + k] / len; }
  g.attributes.normal.needsUpdate = true;
}
export function renderDragon3(): HTMLCanvasElement | null { if (!parts) return null; parts.renderer.render(parts.scene, parts.camera); return parts.renderer.domElement; }
/** Where the mouth is on the model's canvas (0..1 across, 0..1 down): the middle of the opening, halfway between the tip of the upper jaw and the tip of the lower, so the breath stays with the mouth as it opens and shuts. */
export function mouthDragon3(): [number, number] {
  const p = parts; if (!p) return [0.5, 0.5];
  const { m, orig, w } = p.meshes[0], pa = m.geometry.attributes.position;
  let tips = m.userData.tips as number[] | undefined;
  if (!tips) {   // (found once, on the shape at rest: the foremost point of each jaw beside the line of the mouth)
    let up = -1, low = -1;
    for (let k = 0; k < pa.count; k++) {
      const x = orig[k * 3], y = orig[k * 3 + 1], z = orig[k * 3 + 2], off = y - mouthY(z);
      if (Math.abs(x) > 0.02 || z < HINGE.z || Math.abs(off) > 0.022) continue;
      if (w[k * 5 + 3] > 0.5) { if (low < 0 || z > orig[low * 3 + 2]) low = k; }
      else if (off > 0 && (up < 0 || z > orig[up * 3 + 2])) up = k;
    }
    if (up < 0 || low < 0) return [0.5, 0.5];
    tips = m.userData.tips = [up, low];
  }
  const [u, l] = tips;
  p.root.updateMatrixWorld(true);
  const v = p.model.localToWorld(new p.T.Vector3((pa.getX(u) + pa.getX(l)) / 2, (pa.getY(u) + pa.getY(l)) / 2, (pa.getZ(u) + pa.getZ(l)) / 2)).project(p.camera);
  return [v.x * 0.5 + 0.5, -v.y * 0.5 + 0.5];
}
/** The element shows in the eyes only, for now (the rust and bone colourings are to come). */
/** (development: the camera brought close to the head, for the preview pictures) */
export function frameHead3(dist: number): void {
  const p = parts; if (!p) return;
  p.root.updateMatrixWorld(true);
  const v = p.model.localToWorld(new p.T.Vector3(0, 0.215, 0.39));
  p.camera.position.set(v.x, v.y, v.z + dist);
}
export function setDragon3Look(element: string | undefined, head = 0, frill = !!(globalThis as unknown as { __d3flags?: Record<string, string> }).__d3flags?.frill): void {
  look.frill = frill;   // (the game gives it to three dragons in four)
  const kind = element === 'ice' || element === 'frost' ? 'frost' : element === 'fire' ? 'fire' : 'shock', tint = TINTS[kind];
  look.head = ((head % 4) + 4) % 4;
  eyeMat?.color.setHex(kind === 'frost' ? 0x1b4766 : kind === 'fire' ? 0x561006 : 0x584a1a);
  hornMaterial?.color.setHex(kind === 'frost' ? 0xaab8c8 : kind === 'fire' ? 0x9c857a : 0x77756f);
  frillBone?.color.setHex(kind === 'frost' ? 0x98a6b6 : kind === 'fire' ? 0x8c746a : 0x6a6864);
  if (look.hide) { look.hide.tint.value.set(...tint.tint); look.hide.tintMix.value = tint.tintMix; look.hide.speck.value.set(...tint.speck); look.hide.gain.value = tint.gain; }
}
