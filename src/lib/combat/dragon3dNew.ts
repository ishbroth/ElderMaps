// The NEW sleek dragon: a model made from a fresh concept sheet by the image-to-3D modeler (public/combat/dragon3d/dragon2.glb, see _tools/gen-dragon-v2-*.mjs), rigged here in code.
// It takes the SAME pose the old dragon takes (yaw, pitch, roll, flap, tail, neck, thrust, headYaw: see dragon3d.ts targetPose), plus a jaw. The old dragon is untouched; the game picks between them in dragonSwitch.ts
// (the old one is the default; ?dragon=new, or localStorage 'eldermaps:dragon' = 'new', shows this one).
// The model's own units: x across (the wings), y up, z forward (the head at +z, the tail at -z); about one unit across.
type THREE = typeof import('three');
export interface Pose2 { yaw: number; pitch: number; roll: number; flap: number; flap2: number; tail: number; neck: number; thrust: number; headYaw: number; scale: number; jaw: number; legs: number }
export const REST2: Pose2 = { yaw: 0, pitch: 0.15, roll: 0, flap: 0.2, flap2: 0.2, tail: 0, neck: 0, thrust: 0, headYaw: 0, scale: 0.8, jaw: 0, legs: 0 };
// ---- where the joints are (read from plots of the model: _tools/glb-plot.mjs) ----
const SH = { x: 0.085, y: 0.09, z: 0.12 };      // the shoulder: where the arm leaves the chest
const NECK = { y: 0.02, z: 0.12 };               // the neck turns here (the base of the neck)
const HEAD = { z: 0.29, y: 0.2 };                // the jaw hinge
const TAILBASE = { z: -0.04, y: -0.1 };          // where the tail leaves the body
const HIP = { x: 0.07, y: -0.11, z: 0.13 }, KNEE = { y: -0.27 }, ANKLE = { y: -0.38 };
const sm = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const mouthY = (z: number): number => 0.215 - 0.22 * (z - HEAD.z);   // (the line of the mouth along the head, seen from the side)
interface Parts { T: THREE; renderer: import('three').WebGLRenderer; scene: import('three').Scene; camera: import('three').PerspectiveCamera; root: import('three').Group; model: import('three').Object3D; base: number; meshes: { m: import('three').Mesh; orig: Float32Array; w: Float32Array; extra: Uint8Array }[]; SIZE: number }
let parts: Parts | null = null, loading = false, failed = false;
const SIZE = 640;
export const dragon2Ready = (): boolean => !!parts;
export const dragon2Failed = (): boolean => failed;

/** Per-vertex weights of the rig, from where each vertex lies in the rest pose: [wing, wingOuter, neck, tail, jaw, hip, knee, ankle, torsoGuard]. */
function weightsOf(x: number, y: number, z: number): number[] {
  const ax = Math.abs(x);
  const leg = ax > 0.02 && ax < 0.14 && y < -0.09 && z > 0.04 && z < 0.27 ? 1 : 0;   // (the hanging legs and feet)
  const wing = (1 - leg) * sm(0.075, 0.13, ax) * (y > -0.03 || ax > 0.14 ? 1 : sm(-0.12, -0.03, y));
  const wingOuter = wing * sm(0.16, 0.3, ax);
  const neck = (1 - leg) * (1 - wing) * sm(0.12, 0.4, z) * sm(-0.05, 0.08, y);
  const tail = (1 - leg) * (1 - wing) * sm(-0.02, -0.5, z) * (y < 0.06 ? 1 : sm(0.14, 0.06, y));
  const jaw = z > HEAD.z && y < mouthY(z) ? sm(HEAD.z, HEAD.z + 0.05, z) : 0;
  return [wing, wingOuter, neck, tail, jaw, leg, leg * sm(KNEE.y + 0.04, KNEE.y - 0.04, y), leg * sm(ANKLE.y + 0.03, ANKLE.y - 0.03, y), 0];
}

export async function loadDragon2(): Promise<void> {
  if (loading || parts || failed) return;
  loading = true;
  try {
    const T = (await import('three')) as THREE;
    const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
    const { mergeVertices, mergeGeometries } = await import('three/examples/jsm/utils/BufferGeometryUtils.js');
    const canvas = document.createElement('canvas'); canvas.width = SIZE; canvas.height = SIZE;
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true });
    renderer.setPixelRatio(1); renderer.setSize(SIZE, SIZE, false); renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.35;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, 0.1, 100); camera.position.set(0, 0, 6.4);
    scene.add(new T.HemisphereLight(0xffe8d0, 0x6a5a78, 3.0));
    const sun = new T.DirectionalLight(0xfff0dd, 4.0); sun.position.set(-2, 3, 3); scene.add(sun);
    const rim = new T.DirectionalLight(0x9fb4ff, 1.0); rim.position.set(3, 1, -2); scene.add(rim);
    const root = new T.Group(); scene.add(root);
    const gltf = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}combat/dragon3d/dragon2.glb`);
    const meshes: Parts['meshes'] = [];
    gltf.scene.traverse((o) => {
      const m = o as import('three').Mesh; if (!m.isMesh) return;
      let g = m.geometry; g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4);
      // the colours the added parts (teeth, the inside of the mouth) wear: the whitest and the darkest point of the model's own picture
      const mat = m.material as import('three').MeshStandardMaterial, img = mat.map?.image as (CanvasImageSource & { width: number; height: number }) | undefined;
      const uvOf = (white: boolean): [number, number] => {
        if (!img) return [0.5, 0.5];
        const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const c2 = cv.getContext('2d', { willReadFrequently: true }); if (!c2) return [0.5, 0.5];
        c2.drawImage(img, 0, 0, 256, 256); const d = c2.getImageData(0, 0, 256, 256).data; let best = 0, bs = white ? -1 : 1e9;
        for (let i = 0; i < 256 * 256; i++) { const r = d[i * 4], gg = d[i * 4 + 1], b = d[i * 4 + 2], l = (r + gg + b) / 3, sat = Math.max(r, gg, b) - Math.min(r, gg, b); const sc = white ? l - sat * 0.8 : l + sat * 0.5; if (white ? sc > bs : sc < bs) { bs = sc; best = i; } }
        return [((best % 256) + 0.5) / 256, 1 - (Math.floor(best / 256) + 0.5) / 256];
      };
      const bone = uvOf(true), dark = uvOf(false);
      const add: import('three').BufferGeometry[] = [];
      const cone = (x: number, y: number, z: number, h: number, r: number, rx: number, rz: number, uv: [number, number]): void => {
        const c = new T.ConeGeometry(r, h, 6, 1); c.translate(0, h / 2, 0);   // (base at the origin, the point up)
        c.rotateX(rx); c.rotateZ(rz); c.translate(x, y, z);
        c.deleteAttribute('normal'); const n = c.attributes.position.count, u = new Float32Array(n * 2); for (let i = 0; i < n; i++) { u[i * 2] = uv[0]; u[i * 2 + 1] = uv[1]; } c.setAttribute('uv', new T.BufferAttribute(u, 2)); c.setIndex(c.index); add.push(c);
      };
      // the teeth: a row along the upper jaw (the points down) and the lower jaw (the points up), a pair of long fangs in front; and two curved claws on each foot
      for (let k = 0; k < 7; k++) { const z = 0.335 + k * 0.021, y = mouthY(z); for (const sd of [-1, 1]) { const x = sd * (0.013 - k * 0.0006); cone(x, y + 0.004, z, k === 0 ? 0.034 : 0.02, 0.0042, Math.PI, 0, bone); cone(x, y - 0.004, z + 0.006, 0.016, 0.0038, 0, 0, bone); } }
      for (const sd of [-1, 1]) for (const fx of [-1, 0, 1]) cone(sd * (HIP.x + 0.012 + fx * 0.014), ANKLE.y - 0.045, 0.2 + fx * 0.002, 0.04, 0.006, Math.PI * 0.62, 0, bone);
      // the inside of the mouth: a dark wedge between the jaws (hidden while it is shut)
      { const e = new T.SphereGeometry(0.03, 10, 8); e.scale(0.55, 0.55, 2.1); e.translate(0, mouthY(0.4) - 0.002, 0.4); e.deleteAttribute('normal'); const n = e.attributes.position.count, u = new Float32Array(n * 2); for (let i = 0; i < n; i++) { u[i * 2] = dark[0]; u[i * 2 + 1] = dark[1]; } e.setAttribute('uv', new T.BufferAttribute(u, 2)); add.push(e); }
      const extraFrom = g.attributes.position.count;
      for (const a of add) for (const nm of Object.keys(a.attributes)) if (!['position', 'uv'].includes(nm)) a.deleteAttribute(nm);
      for (const nm of Object.keys(g.attributes)) if (!['position', 'uv'].includes(nm)) g.deleteAttribute(nm);
      const merged = mergeGeometries([g, ...add.map((a) => (a.index ? a.toNonIndexed() : a))].map((a) => (a.index ? a.toNonIndexed() : a)));
      if (!merged) return;
      const g2 = mergeVertices(merged, 1e-5); g2.computeVertexNormals(); m.geometry = g2;
      mat.side = T.DoubleSide; mat.metalness = 0.15; mat.roughness = 0.62;
      const pos = g2.attributes.position, orig = Float32Array.from(pos.array as ArrayLike<number>), w = new Float32Array(pos.count * 9), extra = new Uint8Array(pos.count);
      for (let i = 0; i < pos.count; i++) { const wv = weightsOf(orig[i * 3], orig[i * 3 + 1], orig[i * 3 + 2]); for (let k = 0; k < 9; k++) w[i * 9 + k] = wv[k]; }
      void extraFrom;
      meshes.push({ m, orig, w, extra });
    });
    const box = new T.Box3().setFromObject(gltf.scene), sz = box.getSize(new T.Vector3()), c = box.getCenter(new T.Vector3());
    gltf.scene.position.sub(c); const base = 2.2 / Math.max(sz.x, sz.y, sz.z); root.scale.setScalar(base); root.add(gltf.scene);
    parts = { T, renderer, scene, camera, root, model: gltf.scene, base, meshes, SIZE };
  } catch (e) { failed = true; if (import.meta.env.DEV) console.error('dragon2', e); }
  loading = false;
}

/** Bends the rest pose into the pose: the wings (shoulder, then elbow and hand a beat later), the neck and head, the jaw, the tail, the body's wave, the hanging legs. */
export function poseDragon2(q: Pose2, time: number, flapBase = q.flap): void {
  const p = parts; if (!p) return;
  const [w0] = [0];
  void w0;
  for (const { m, orig, w } of p.meshes) {
    const pa = m.geometry.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      let x = orig[i * 3], y = orig[i * 3 + 1], z = orig[i * 3 + 2];
      const wing = w[i * 9], wingO = w[i * 9 + 1], neck = w[i * 9 + 2], tail = w[i * 9 + 3], jaw = w[i * 9 + 4], hip = w[i * 9 + 5], knee = w[i * 9 + 6], ank = w[i * 9 + 7];
      const side = x >= 0 ? 1 : -1;
      // -- the wings: turned about the shoulder (the whole arm, with the shoulder), and the outer wing a beat later (the flap runs out along it)
      if (wing > 0.001) {
        const a1 = -side * q.flap * 0.9 * wing, a2 = -side * (q.flap2 - q.flap) * 0.9 * wingO;
        let dx = x - side * SH.x, dy = y - SH.y; let c = Math.cos(a1), s = Math.sin(a1);
        [dx, dy] = [dx * c - dy * s, dx * s + dy * c];
        if (wingO > 0.001) { const ex = side * 0.19, ey = 0.27; const ox = dx - (ex - side * SH.x), oy = dy - (ey - SH.y); c = Math.cos(a2); s = Math.sin(a2); const nx = ox * c - oy * s, ny = ox * s + oy * c; dx = nx + (ex - side * SH.x); dy = ny + (ey - SH.y); }
        x = side * SH.x + dx; y = SH.y + dy;
        // the wing also sweeps back a little on the down stroke
        z -= 0.05 * wing * Math.max(0, -(q.flap - flapBase) * 0.8) * (Math.abs(x) - SH.x);
      }
      // -- the tail: it swings about its base, more toward the tip; the body's wave runs down it
      if (q.tail && tail > 0.001) { const th = q.tail * tail; const dx = x, dz = z - TAILBASE.z; x = dx * Math.cos(th) + dz * Math.sin(th); z = TAILBASE.z - dx * Math.sin(th) + dz * Math.cos(th); }
      if (tail > 0.001) { const ph = time * 5 - z * 8; x += 0.05 * tail * Math.sin(ph); y += 0.012 * tail * Math.sin(ph + 1.2); }
      // -- the neck and head: pitch about the base of the neck, and a thrust forward; the head turns to the side
      if ((q.neck || q.thrust || q.headYaw) && neck > 0.001) {
        const th = (q.neck || 0) * neck, dy = y - NECK.y, dz = z - NECK.z;
        y = NECK.y + dy * Math.cos(th) - dz * Math.sin(th); z = NECK.z + dy * Math.sin(th) + dz * Math.cos(th); z += q.thrust * neck * 0.6;
        const hy = (q.headYaw || 0) * neck; if (hy) { const nx = x * Math.cos(hy) + (z - NECK.z) * Math.sin(hy); z = NECK.z - x * Math.sin(hy) + (z - NECK.z) * Math.cos(hy); x = nx; }
      }
      // -- the jaw: the lower jaw swings down about the hinge (the head has already been moved, so the hinge is where the neck put it)
      if (q.jaw > 0.001 && jaw > 0.001) {
        const th = q.jaw * jaw * 0.75; let hz = HEAD.z, hy2 = HEAD.y;
        if (q.neck || q.thrust) { const t0 = (q.neck || 0) * sm(0.12, 0.4, HEAD.z); const dy0 = HEAD.y - NECK.y, dz0 = HEAD.z - NECK.z; hy2 = NECK.y + dy0 * Math.cos(t0) - dz0 * Math.sin(t0); hz = NECK.z + dy0 * Math.sin(t0) + dz0 * Math.cos(t0) + q.thrust * 0.6 * sm(0.12, 0.4, HEAD.z); }
        const dy = y - hy2, dz = z - hz; y = hy2 + dy * Math.cos(th) + dz * Math.sin(th); z = hz - dy * Math.sin(th) + dz * Math.cos(th);
      }
      // -- the legs: they hang from the hip and swing with the body (forward with a lunge, behind in a climb, a little with each beat), the knee folding the shin back, the foot kicking out
      if (hip > 0.001) {
        const beat = (q.flap - flapBase), swing = q.legs + 0.35 * q.thrust + 0.5 * q.pitch - 0.5 * beat + 0.06 * Math.sin(time * 3 + side);
        let dy = y - HIP.y, dz = z - HIP.z; const kneeBend = knee * (0.5 + 0.9 * Math.max(0, swing)) , t1 = -swing * 0.9 * 0.7;
        // the shin folds about the knee
        if (knee > 0.001) { const ky = KNEE.y - HIP.y, kz = 0.0; const sy = dy - ky, sz = dz - kz, tk = kneeBend * 0.55 + 0.25 * knee * Math.sin(time * 2.2); dy = ky + sy * Math.cos(tk) - sz * Math.sin(tk); dz = kz + sy * Math.sin(tk) + sz * Math.cos(tk); }
        if (ank > 0.001) { const ay = ANKLE.y - HIP.y, az = 0.0; const sy = dy - ay, sz = dz - az, ta = -0.35 * ank * (0.4 + Math.max(0, swing)); dy = ay + sy * Math.cos(ta) - sz * Math.sin(ta); dz = az + sy * Math.sin(ta) + sz * Math.cos(ta); }
        const th = t1; y = HIP.y + dy * Math.cos(th) - dz * Math.sin(th); z = HIP.z + dy * Math.sin(th) + dz * Math.cos(th);
        x += side * 0.012 * hip * Math.sin(time * 2.6 + side * 1.1);
      }
      // -- the body heaves a little with each beat
      y += 0.02 * (q.flap - flapBase) * (1 - wing) * sm(-0.3, 0.2, z) * (1 - hip);
      pa.setXYZ(i, x, y, z);
    }
    pa.needsUpdate = true; m.geometry.computeVertexNormals();
  }
  p.root.rotation.set(q.pitch, q.yaw, q.roll, 'YXZ'); p.root.scale.setScalar(p.base * q.scale);
}
/** Draws what is posed to the canvas the model keeps, and returns that canvas. */
export function renderDragon2(): HTMLCanvasElement | null { if (!parts) return null; parts.renderer.render(parts.scene, parts.camera); return parts.renderer.domElement; }

/** Where the mouth is on the canvas the model keeps (0..1 across, 0..1 down): the foremost point of the head as it is posed now. */
export function mouthDragon2(): [number, number] {
  const p = parts; if (!p) return [0.5, 0.5];
  let best: [number, number, number] | null = null, bz = -1e9;
  for (const { m } of p.meshes) { const pa = m.geometry.attributes.position; for (let i = 0; i < pa.count; i += 2) { const z = pa.getZ(i); if (z > bz && Math.abs(pa.getX(i)) < 0.06 && pa.getY(i) > -0.1) { bz = z; best = [pa.getX(i), pa.getY(i), z]; } } }
  if (!best) return [0.5, 0.5];
  const v = new p.T.Vector3(best[0], best[1], best[2]); p.root.updateMatrixWorld(true); p.model.updateMatrixWorld(true);
  const w = p.model.localToWorld(v); w.project(p.camera);
  return [w.x * 0.5 + 0.5, -w.y * 0.5 + 0.5];
}
