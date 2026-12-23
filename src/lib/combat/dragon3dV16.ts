// The ELEVENTH dragon: the charcoal Nordic dragon (public/combat/dragon3d/dragon16.glb, from _tools/gen-nord-dragon-*.mjs and _tools/nord-recolor.mjs), rigged here.
// Two hind legs; the wings are the forelimbs. Each whole wing beats about ONE pivot, the shoulder where the arm leaves the chest: no bend further down the arm.
// It takes the same game pose as the dragons before it. Model units: x across, y up, z forward (head at +z); about one unit long and across.
type THREE = typeof import('three');
export interface Pose3 { yaw: number; pitch: number; roll: number; flap: number; flap2: number; tail: number; neck: number; thrust: number; headYaw: number; scale: number; jaw: number; legs: number; straight: number }
export const REST3: Pose3 = { yaw: 0, pitch: 0.15, roll: 0, flap: -0.85, flap2: -0.85, tail: 0, neck: 0, thrust: 0, headYaw: 0, scale: 0.8, jaw: 0, legs: 0, straight: 0 };
const SH = { x: 0.05, y: -0.03, z: 0.2 };                // the shoulder
const NECK = { y: -0.09, z: 0.24 };                      // base of the neck
const HINGE = { y: -0.035, z: 0.39 };                    // jaw hinge
const HIP = { x: 0.055, y: -0.12, z: 0.09 }, ANKLE = { y: -0.245, z: 0.0 };
const TAILZ = -0.05;                                     // where the tail leaves the body
const sm = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const mouthY = (z: number): number => -0.045 + (0.49 - z) * 0.1;   // the line of the mouth, seen from the side

/** [wing, neck, tail, jaw, leg] for a point of the rest pose. */
function weightsOf(x: number, y: number, z: number): number[] {
  const ax = Math.abs(x);
  const leg = sm(-0.14, -0.185, y) * (1 - sm(0.11, 0.14, ax)) * sm(-0.11, -0.07, z) * (1 - sm(0.14, 0.18, z));
  const wing = (1 - leg) * sm(SH.x - 0.008, SH.x + 0.028, ax) * Math.max(sm(-0.115, -0.07, y), sm(0.13, 0.17, ax)) * (1 - sm(0.27, 0.31, z) * (1 - sm(0.12, 0.15, ax))) * (1 - sm(-0.14, -0.2, z) * (1 - sm(0.09, 0.12, ax)));
  const neck = (1 - wing) * (1 - leg) * sm(0.21, 0.34, z);
  const tail = (1 - wing) * (1 - leg) * sm(TAILZ, TAILZ - 0.09, z);
  const jaw = ax < 0.05 && z > HINGE.z && y < mouthY(z) && y > mouthY(z) - 0.055 ? 1 : 0;
  return [wing, neck, tail, jaw, leg];
}

interface Parts { T: THREE; renderer: import('three').WebGLRenderer; scene: import('three').Scene; camera: import('three').PerspectiveCamera; root: import('three').Group; model: import('three').Object3D; base: number; meshes: { m: import('three').Mesh; orig: Float32Array; w: Float32Array }[]; SIZE: number }
let parts: Parts | null = null, loading = false, failed = false;
let eyeMat: import('three').MeshBasicMaterial | null = null;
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
    const rim = new T.DirectionalLight(0x9fb4ff, 1.4); rim.position.set(3, 1, -2); scene.add(rim);
    const root = new T.Group(); scene.add(root);
    const gltf = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}combat/dragon3d/dragon16.glb`);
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
    for (let i = 0; i < p.count; i++) {   // the thumb claws on the wrists stood out as flat plates: they are drawn back into the wing
      const ax = Math.abs(p.getX(i)), y = p.getY(i), z = p.getZ(i);
      const k = sm(0.19, 0.22, ax) * (1 - sm(0.33, 0.36, ax)) * sm(0.15, 0.18, y);
      if (k > 0 && z > 0.245) p.setZ(i, z - (z - 0.245) * 0.8 * k);
    }
    const mat = bm.material as import('three').MeshStandardMaterial; mat.side = T.DoubleSide; mat.flatShading = false; mat.metalness = 0.06; mat.roughness = 0.72; mat.emissive = new T.Color(0x14151a);
    add(bm);
    // the jaw is cut whole, triangle by triangle
    { const { orig, w } = meshes[0]; for (let t = 0; t < p.count; t += 3) { let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { x += orig[(t + k) * 3] / 3; y += orig[(t + k) * 3 + 1] / 3; z += orig[(t + k) * 3 + 2] / 3; } const j = weightsOf(x, y, z)[3]; for (let k = 0; k < 3; k++) w[(t + k) * 5 + 3] = j; } }
    { const { orig, w } = meshes[0], ids = new Map<string, number>(), weld = new Int32Array(p.count);   // (the jaw and the head are not welded to each other, so the mouth keeps its edge)
      for (let i = 0; i < p.count; i++) { const key = `${orig[i * 3].toFixed(5)},${orig[i * 3 + 1].toFixed(5)},${orig[i * 3 + 2].toFixed(5)},${w[i * 5 + 3]}`; let id = ids.get(key); if (id === undefined) { id = ids.size; ids.set(key, id); } weld[i] = id; }
      bm.userData.weld = weld; }
    eyeMat = new T.MeshBasicMaterial({ color: 0xd8651a });
    for (const sd of [-1, 1]) {   // (each eye is set where a ray from the side first meets the head, so it sits on the skin and not inside it)
      const hit = new T.Raycaster(new T.Vector3(sd * 0.5, 0.0, 0.412), new T.Vector3(-sd, 0, 0)).intersectObject(bm, false)[0];
      const e = new T.SphereGeometry(1, 10, 6); e.scale(0.003, 0.0042, 0.0085); e.rotateX(0.25); e.translate(hit ? hit.point.x : sd * 0.03, 0.0, 0.412);
      const em = new T.Mesh(e, eyeMat); gltf.scene.add(em); add(em);
    }
    // inside the mouth: a dark hollow, a tongue and two rows of teeth above and below (they show only when the jaws part)
    { const inside = (geo: import('three').BufferGeometry, mat: import('three').Material, lower: number): void => {
        const m = new T.Mesh(geo.index ? geo.toNonIndexed() : geo, mat); m.userData.mouth = true; gltf.scene.add(m); add(m);
        const { w } = meshes[meshes.length - 1]; for (let i = 0; i < w.length; i += 5) { w[i] = 0; w[i + 2] = 0; w[i + 3] = lower; w[i + 4] = 0; }
      };
      const blob = (rx: number, ry: number, rz: number, y: number): import('three').BufferGeometry => { const e = new T.SphereGeometry(1, 12, 8); e.scale(rx, ry, rz); e.translate(0, y, 0.435); return e; };
      inside(blob(0.017, 0.005, 0.045, mouthY(0.435) + 0.002), new T.MeshBasicMaterial({ color: 0x1a0406 }), 0);
      inside(blob(0.013, 0.004, 0.04, mouthY(0.435) - 0.006), new T.MeshStandardMaterial({ color: 0x8a2a30, roughness: 0.6 }), 1);
      const bone = new T.MeshStandardMaterial({ color: 0xcfc3a6, roughness: 0.5, emissive: 0x2a261c });
      for (let k = 0; k < 6; k++) for (const sd of [-1, 1]) for (const low of [0, 1]) {
        const z = 0.412 + k * 0.012 + low * 0.005, h = (k === 4 ? 0.02 : 0.012) * (low ? 0.85 : 1), c = new T.ConeGeometry(0.0028, h, 6);
        if (!low) c.rotateX(Math.PI);
        c.translate(sd * Math.max(0.007, 0.024 - k * 0.0032), mouthY(z) + (low ? -1 : 1) * (0.004 - h / 2), z);
        inside(c, bone, low);
      }
    }
    const box = new T.Box3().setFromObject(gltf.scene), sz = box.getSize(new T.Vector3());
    const base = 2.2 / Math.max(sz.x, sz.y, sz.z); root.scale.setScalar(base); root.add(gltf.scene);
    parts = { T, renderer, scene, camera, root, model: gltf.scene, base, meshes, SIZE };
  } catch (e) { failed = true; if (import.meta.env.DEV) console.error('dragon16', e); }
  loading = false;
}

/** The game's flap number (about -1.8 lowest downstroke, -0.85 glide, -0.3 highest upstroke) as the turn of the whole wing from the model's raised rest. */
export const wingAngle = (flap: number): number => Math.max(-0.93, Math.min(0.17, -0.38 + (flap + 0.85) * 0.75));

export function poseDragon3(q: Pose3, time: number): void {
  const p = parts; if (!p) return;
  const a = wingAngle(q.flap), stroke = a + 0.38, tuck = Math.max(0, Math.min(1, q.legs)), facing = Math.cos(q.yaw) ** 2;
  const nk = (q.neck || 0) * (1 - ((q.neck || 0) < 0 ? 0.8 : 0.45) * facing);
  for (const { m, orig, w } of p.meshes) {
    if (m.userData.mouth) m.visible = q.jaw > 0.15;
    const pa = m.geometry.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      let x = orig[i * 3], y = orig[i * 3 + 1], z = orig[i * 3 + 2];
      const wing = w[i * 5], neck = w[i * 5 + 1], tail = w[i * 5 + 2], jaw = w[i * 5 + 3], leg = w[i * 5 + 4], side = x >= 0 ? 1 : -1;
      if (wing > 0.001) {
        const tilt = -(0.22 + 0.42 * facing) * wing, ry = y - SH.y, rz = z - SH.z;   // (the trailing edge dips, so the membrane is seen from the front instead of edge-on)
        y = SH.y + ry * Math.cos(tilt) - rz * Math.sin(tilt); z = SH.z + ry * Math.sin(tilt) + rz * Math.cos(tilt);
        const th = side * a * wing, dx = x - side * SH.x, dy = y - SH.y, c = Math.cos(th), s = Math.sin(th);
        x = side * SH.x + dx * c - dy * s; y = SH.y + dx * s + dy * c;
      }
      if (tail > 0.001) {
        const far = Math.min(1, Math.max(0, (TAILZ - z) / 0.45));
        const th = (q.tail || 0) * tail * (0.2 + 0.8 * far);
        if (th) { const dx = x, dz = z - TAILZ; x = dx * Math.cos(th) + dz * Math.sin(th); z = TAILZ - dx * Math.sin(th) + dz * Math.cos(th); }
        const ph = time * 4 - z * 7, amp = (0.012 + 0.04 * far + 0.02 * q.straight * far) * tail;
        x += amp * Math.sin(ph); y += 0.25 * amp * Math.sin(ph + 1.2);
      }
      if (jaw > 0.001 && q.jaw > 0.001) {   // (opened in the rest pose, before the neck carries the head)
        const th = q.jaw * 0.62, dy = y - HINGE.y, dz = z - HINGE.z;
        y = HINGE.y + dy * Math.cos(th) - dz * Math.sin(th); z = HINGE.z + dy * Math.sin(th) + dz * Math.cos(th);
      }
      if (neck > 0.001) {
        const th = nk * neck, dy = y - NECK.y, dz = z - NECK.z;
        y = NECK.y + dy * Math.cos(th) - dz * Math.sin(th); z = NECK.z + dy * Math.sin(th) + dz * Math.cos(th) + (q.thrust || 0) * neck * 0.12;
        const hy = (q.headYaw || 0) * neck; if (hy) { const nx = x * Math.cos(hy) + (z - NECK.z) * Math.sin(hy); z = NECK.z - x * Math.sin(hy) + (z - NECK.z) * Math.cos(hy); x = nx; }
      }
      if (leg > 0.001) {
        if (y < ANKLE.y && tuck > 0) { const k = 1 - 0.35 * tuck * leg; y = ANKLE.y + (y - ANKLE.y) * k; z = ANKLE.z + (z - ANKLE.z) * k; }
        const th = (0.75 * tuck - 0.15 * (q.thrust || 0) + 0.1 * stroke + 0.05 * Math.sin(time * 3 + side)) * leg, dy = y - HIP.y, dz = z - HIP.z;   // (positive: the foot goes back and up)
        y = HIP.y + dy * Math.cos(th) - dz * Math.sin(th); z = HIP.z + dy * Math.sin(th) + dz * Math.cos(th);
      }
      y += 0.015 * stroke * (1 - wing);
      pa.setXYZ(i, x, y, z);
    }
    pa.needsUpdate = true; m.geometry.computeVertexNormals();
    if (m.userData.weld) smooth(m.geometry, m.userData.weld as Int32Array);
  }
  p.root.rotation.set(q.pitch, q.yaw, q.roll, 'YXZ'); p.root.scale.setScalar(p.base * q.scale);
}
/** Shades the skin smoothly across triangles that each have their own corners: corners at one spot share one normal. */
function smooth(g: import('three').BufferGeometry, weld: Int32Array): void {
  const n = g.attributes.normal.array as Float32Array, sum = new Float32Array(weld.length * 3);
  for (let i = 0; i < weld.length; i++) for (let k = 0; k < 3; k++) sum[weld[i] * 3 + k] += n[i * 3 + k];
  for (let i = 0; i < weld.length; i++) { const j = weld[i] * 3, len = Math.hypot(sum[j], sum[j + 1], sum[j + 2]) || 1; for (let k = 0; k < 3; k++) n[i * 3 + k] = sum[j + k] / len; }
  g.attributes.normal.needsUpdate = true;
}
export function renderDragon3(): HTMLCanvasElement | null { if (!parts) return null; parts.renderer.render(parts.scene, parts.camera); return parts.renderer.domElement; }
/** Where the mouth is on the model's canvas (0..1 across, 0..1 down). */
export function mouthDragon3(): [number, number] {
  const p = parts; if (!p) return [0.5, 0.5];
  const { m, w } = p.meshes[0], pa = m.geometry.attributes.position;
  let best = -1, bz = -1e9;
  for (let k = 0; k < pa.count; k++) if (w[k * 5 + 3] > 0.5 && pa.getZ(k) > bz) { bz = pa.getZ(k); best = k; }
  if (best < 0) return [0.5, 0.5];
  p.root.updateMatrixWorld(true);
  const v = p.model.localToWorld(new p.T.Vector3(pa.getX(best), pa.getY(best) + 0.006, pa.getZ(best))).project(p.camera);
  return [v.x * 0.5 + 0.5, -v.y * 0.5 + 0.5];
}
/** The element shows in the eyes only, for now (the rust and bone colourings are to come). */
export function setDragon3Element(el: string | undefined): void { eyeMat?.color.setHex(el === 'ice' || el === 'frost' ? 0x4aa8ff : el === 'shock' ? 0xe8f0ff : 0xd8651a); }
