// The FOURTH dragon: a model made from a concept sheet in the style of the reference pictures the owner chose (a heavy, charcoal-armoured Nordic dragon with a crown of horns and spines; public/combat/dragon3d/dragon9.glb, from _tools/gen-dragon-v2-concept.mjs and gen-dragon-v2-3d.mjs).
// The rig is the same as the third dragon's (dragon3dV8.ts): it takes the SAME game pose, with the joints placed for this model.
// It takes the SAME game pose as the old dragon (yaw, pitch, roll, flap, flap2, tail, neck, thrust, headYaw, scale; dragon3d.ts targetPose) plus a jaw and the legs' tuck.
// The model's own units: x across (the wings), y up, z forward (the head at +z, the tail at -z); about one unit across.
// The wings leave the shoulder swept back and raised about 51 degrees; the flap turns each whole wing about the shoulder, kept between a level-and-below downstroke and an upstroke that stops well short of the back (the elbows never meet behind it),
// with the outer wing following a beat later. The legs hang from the hips and fold up under the belly when the dragon swoops (legs = 1), shin and foot tucking.
type THREE = typeof import('three');
export interface Pose3 { yaw: number; pitch: number; roll: number; flap: number; flap2: number; tail: number; neck: number; thrust: number; headYaw: number; scale: number; jaw: number; legs: number; straight: number }
export const REST3: Pose3 = { yaw: 0, pitch: 0.15, roll: 0, flap: -0.85, flap2: -0.85, tail: 0, neck: 0, thrust: 0, headYaw: 0, scale: 0.8, jaw: 0, legs: 0, straight: 0 };
// ---- where the joints are (read from plots of the model: _tools/glb-plot.mjs) ----
const SH = { x: 0.09, y: 0.2, z: 0.12 };          // the shoulder: where the arm leaves the chest
const NECK = { y: 0.13, z: 0.22 };                 // the neck turns here (the base of the neck)
const HEAD = { z: 0.37, y: 0.14 };                  // the jaw hinge
const TAILBASE = { z: -0.15, y: -0.05 };            // where the tail leaves the body
const HIP = { x: 0.09, y: -0.12, z: 0.2 }, KNEE = { y: -0.25 }, ANKLE = { y: -0.37 };
const sm = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const mouthY = (z: number): number => 0.13 - 0.25 * (z - 0.4);   // (the line of the mouth along the head, seen from the side)
interface Parts { T: THREE; renderer: import('three').WebGLRenderer; scene: import('three').Scene; camera: import('three').PerspectiveCamera; root: import('three').Group; model: import('three').Object3D; base: number; meshes: { m: import('three').Mesh; orig: Float32Array; w: Float32Array }[]; SIZE: number }
let parts: Parts | null = null, loading = false, failed = false;
let skin: { mat: import('three').MeshStandardMaterial; base: HTMLCanvasElement } | null = null, skinElement = '';
const SIZE = 896;
export const dragon3Ready = (): boolean => !!parts;
export const dragon3Failed = (): boolean => failed;

/** Per-vertex weights of the rig, from where each vertex lies in the rest pose: [wing, wingOuter, neck, tail, jaw, hip, knee, ankle]. */
function weightsOf(x: number, y: number, z: number): number[] {
  const ax = Math.abs(x);
  const leg = (1 - sm(0.14, 0.2, ax)) * sm(-0.02, 0.06, z) * (1 - sm(0.34, 0.42, z)) * sm(-0.1, -0.15, y);
  const wing = (1 - leg) * sm(0.11, 0.18, ax) * (ax > 0.25 ? 1 : sm(-0.12, -0.02, y));
  const wingOuter = wing * sm(0.22, 0.34, ax);
  const neck = (1 - leg) * (1 - wing) * sm(0.2, 0.3, z) * sm(0.0, 0.1, y);
  const tail = (1 - leg) * (1 - wing) * sm(-0.12, -0.22, z);
  const jaw = sm(mouthY(z) + 0.012, mouthY(z) - 0.014, y) * sm(HEAD.z + 0.02, HEAD.z + 0.1, z);
  return [wing, wingOuter, neck, tail, jaw, leg, leg * sm(KNEE.y + 0.04, KNEE.y - 0.04, y), leg * sm(ANKLE.y + 0.03, ANKLE.y - 0.03, y)];
}

/** The head a little smaller and the crown of horns much smaller (about the jaw hinge), applied to the model's points and to the teeth alike. */
function reshape(x0: number, y0: number, z0: number): [number, number, number] {
  let x = x0, y = y0, z = z0;
  const h = sm(0.26, 0.34, z) * sm(-0.02, 0.08, y);
  if (h > 0) { const k = 1 - 0.16 * h, cx = 0, cy = 0.13, cz = 0.37; x = cx + (x - cx) * k; y = cy + (y - cy) * k; z = cz + (z - cz) * k; }
  const hornY = sm(0.19, 0.24, y) * sm(0.2, 0.3, z);
  if (hornY > 0) { const k = 1 - 0.36 * hornY; y = 0.19 + (y - 0.19) * k; z = 0.34 + (z - 0.34) * (1 - 0.2 * hornY); x *= 1 - 0.22 * hornY; }
  return [x, y, z];
}
export async function loadDragon3(): Promise<void> {
  if (loading || parts || failed) return;
  loading = true;
  try {
    const T = (await import('three')) as THREE;
    const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
    const { mergeVertices, mergeGeometries } = await import('three/examples/jsm/utils/BufferGeometryUtils.js');
    const canvas = document.createElement('canvas'); canvas.width = SIZE; canvas.height = SIZE;
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true });
    renderer.setPixelRatio(1); renderer.setSize(SIZE, SIZE, false); renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.2;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, 0.1, 100); camera.position.set(0, 0, 8.6);
    { const FLc = ((globalThis as unknown as { __d3flags?: Record<string, string> }).__d3flags) ?? {}; if (FLc.camz) { camera.position.set(Number(FLc.camx ?? 0), Number(FLc.camy ?? 0), Number(FLc.camz)); if (FLc.lookz !== undefined) camera.lookAt(Number(FLc.lookx ?? 0), Number(FLc.looky ?? 0), Number(FLc.lookz)); } }   // (development: a closer camera)
    scene.add(new T.HemisphereLight(0xffe8d0, 0x4a4458, 2.0));
    const sun = new T.DirectionalLight(0xfff0dd, 3.6); sun.position.set(-2, 3, 3); scene.add(sun);
    const rim = new T.DirectionalLight(0x9fb4ff, 1.0); rim.position.set(3, 1, -2); scene.add(rim);
    const root = new T.Group(); scene.add(root);
    const gltf = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}combat/dragon3d/dragon9.glb`);
    const meshes: Parts['meshes'] = [], outlined: [import('three').Mesh, import('three').BufferGeometry][] = [];
    const box0 = new T.Box3().setFromObject(gltf.scene), c0 = box0.getCenter(new T.Vector3());
    gltf.scene.position.sub(c0);   // (centred first: the joints above are read from the centred model)
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((o) => {
      const m = o as import('three').Mesh; if (!m.isMesh) return;
      const g = m.geometry.clone(); g.applyMatrix4(m.matrixWorld); m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1); m.updateMatrix();   // (the model's own placement baked in, so the weights read true positions)
      g.deleteAttribute('normal'); for (const nm of Object.keys(g.attributes)) if (!['position', 'uv'].includes(nm)) g.deleteAttribute(nm);
      const g2 = mergeVertices(g, 1e-5);
      { // smoothing: each point moves toward the average of its neighbours (the body, neck, head, tail and legs; the wings' outer membranes are left alone). Points at the same place (the two sides of a texture seam) move together, so nothing tears.
        const P = g2.attributes.position, idx = g2.index, n = P.count, canon = new Int32Array(n), seen = new Map<string, number>();
        for (let i = 0; i < n; i++) { const k = Math.round(P.getX(i) * 20000) + ',' + Math.round(P.getY(i) * 20000) + ',' + Math.round(P.getZ(i) * 20000); const c = seen.get(k); if (c === undefined) { seen.set(k, i); canon[i] = i; } else canon[i] = c; }
        const nb: Set<number>[] = Array.from({ length: n }, () => new Set<number>());
        if (idx) for (let t = 0; t < idx.count; t += 3) { const a = canon[idx.getX(t)], b = canon[idx.getX(t + 1)], c = canon[idx.getX(t + 2)]; nb[a].add(b).add(c); nb[b].add(a).add(c); nb[c].add(a).add(b); }
        for (let round = 0; round < 3; round++) {
          const nx = new Float32Array(n * 3);
          for (let i = 0; i < n; i++) {
            if (canon[i] !== i) continue;
            const ax = Math.abs(P.getX(i)), set = nb[i];
            if (ax > 0.2 || !set.size) { nx[i * 3] = P.getX(i); nx[i * 3 + 1] = P.getY(i); nx[i * 3 + 2] = P.getZ(i); continue; }
            let sx = 0, sy = 0, sz = 0; for (const j of set) { sx += P.getX(j); sy += P.getY(j); sz += P.getZ(j); }
            const k = set.size, l = 0.4; nx[i * 3] = P.getX(i) + (sx / k - P.getX(i)) * l; nx[i * 3 + 1] = P.getY(i) + (sy / k - P.getY(i)) * l; nx[i * 3 + 2] = P.getZ(i) + (sz / k - P.getZ(i)) * l;
          }
          for (let i = 0; i < n; i++) { const c = canon[i]; P.setXYZ(i, nx[c * 3], nx[c * 3 + 1], nx[c * 3 + 2]); }
        }
      }
      g2.computeVertexNormals(); m.geometry = g2;
      const mat = m.material as import('three').MeshStandardMaterial; mat.side = T.DoubleSide; mat.metalness = 0.1; mat.roughness = 0.62; mat.emissive = new T.Color(0x16161a); mat.emissiveIntensity = 1; mat.color = new T.Color(0xa6a6b2);   // (a faint glow of its own, so the shaded wings are never pure black)
      { const img = mat.map?.image as (CanvasImageSource & { width: number; height: number }) | undefined;
        if (img) {
          const tw = Math.min(2048, img.width), cvt = document.createElement('canvas'); cvt.width = tw; cvt.height = tw; const tg = cvt.getContext('2d');
          if (tg) {
            tg.filter = 'blur(0.8px) brightness(1.12) contrast(1.08) saturate(0.6)'; tg.drawImage(img, 0, 0, tw, tw); tg.filter = 'none';
            tg.globalCompositeOperation = 'lighten'; tg.fillStyle = '#3a3836'; tg.fillRect(0, 0, tw, tw);   // (no part of the skin or the wings is blacker than a dark charcoal: the membranes were pits of black)
            tg.globalCompositeOperation = 'soft-light'; tg.fillStyle = 'rgba(96,88,84,0.2)'; tg.fillRect(0, 0, tw, tw); tg.globalCompositeOperation = 'source-over';
            const tex = new T.CanvasTexture(cvt); tex.flipY = false; tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4; tex.wrapS = tex.wrapT = T.RepeatWrapping; mat.map = tex;
            const S2 = 256, sc = document.createElement('canvas'); sc.width = S2; sc.height = S2; const g3 = sc.getContext('2d');
            if (g3) {
              g3.fillStyle = '#707070'; g3.fillRect(0, 0, S2, S2);
              const R = 22, stepX = 32, stepY = 24;
              for (let row = -1; row <= S2 / stepY + 1; row++) for (let col = -1; col <= S2 / stepX + 1; col++) {
                const cx = col * stepX + (row % 2 ? stepX / 2 : 0), cy = row * stepY;
                for (const [ox, oy] of [[0, 0], [S2, 0], [-S2, 0], [0, S2], [0, -S2]]) { const gr = g3.createRadialGradient(cx + ox, cy + oy - 4, 2, cx + ox, cy + oy, R); gr.addColorStop(0, '#d8d8d8'); gr.addColorStop(0.6, '#b0b0b0'); gr.addColorStop(1, '#4a4a4a'); g3.fillStyle = gr; g3.beginPath(); g3.arc(cx + ox, cy + oy, R, 0, Math.PI * 2); g3.fill(); }
              }
              const st = new T.CanvasTexture(sc); st.wrapS = st.wrapT = T.RepeatWrapping; st.repeat.set(34, 34); st.anisotropy = 4; mat.bumpMap = st; mat.bumpScale = 0.45;
            }
          }
        } else if (mat.map) { mat.map.colorSpace = T.SRGBColorSpace; mat.map.anisotropy = 4; } }
      { const gp = g2.attributes.position; for (let i = 0; i < gp.count; i++) { const x = gp.getX(i), y = gp.getY(i), z = gp.getZ(i), ax = Math.abs(x); if (ax > 0.0 && ax < 0.26 && y < -0.3 && z > -0.08 && z < 0.52) { const sd = x < 0 ? -1 : 1, f = sm(-0.3, -0.35, y), k = 1 - 0.8 * f; gp.setXYZ(i, sd * 0.1 + (x - sd * 0.1) * k, y + (-0.345 - y) * f * 0.85, 0.2 + (z - 0.2) * k); } } }   // (the old flat paw tapers away to a small heel, gradually, so no fan of torn triangles is left)
      const pos = g2.attributes.position, orig = Float32Array.from(pos.array as ArrayLike<number>), w = new Float32Array(pos.count * 8);
      for (let i = 0; i < pos.count; i++) { const wv = weightsOf(orig[i * 3], orig[i * 3 + 1], orig[i * 3 + 2]); for (let k = 0; k < 8; k++) w[i * 8 + k] = wv[k]; }
      // the head a little smaller and the crown of horns much smaller, about the jaw hinge
      for (let i = 0; i < pos.count; i++) {
        let x = orig[i * 3], y = orig[i * 3 + 1], z = orig[i * 3 + 2];
        [x, y, z] = reshape(x, y, z);
        orig[i * 3] = x; orig[i * 3 + 1] = y; orig[i * 3 + 2] = z;
      }
      for (let i = 0; i < 0; i++) {
        let x = 0, y = 0, z = 0;
        const h = sm(0.26, 0.34, z) * sm(-0.02, 0.08, y);   // (how much this point belongs to the head)
        if (h > 0) { const k = 1 - 0.16 * h, cx = 0, cy = 0.13, cz = 0.37; x = cx + (x - cx) * k; y = cy + (y - cy) * k; z = cz + (z - cz) * k; }
        const hornY = sm(0.19, 0.24, y) * sm(0.2, 0.3, z);   // (the horns and the crest of spikes above the brow)
        if (hornY > 0) { const k = 1 - 0.36 * hornY; y = 0.19 + (y - 0.19) * k; z = 0.34 + (z - 0.34) * (1 - 0.2 * hornY); x *= 1 - 0.22 * hornY; }
        orig[i * 3] = x; orig[i * 3 + 1] = y; orig[i * 3 + 2] = z;
      }
      // the stretched skin where the jaw opens is the inside of the mouth: black
      { const col = new Float32Array(pos.count * 3).fill(1); for (let i = 0; i < pos.count; i++) { const jw = w[i * 8 + 4], f = Math.min(1, 4 * jw * (1 - jw) * 2.2); if (f > 0) { const c = 1 - 0.985 * f; col[i * 3] = c; col[i * 3 + 1] = c; col[i * 3 + 2] = c; } } g2.setAttribute('color', new T.BufferAttribute(col, 3)); mat.vertexColors = true; }
      skin ??= { mat, base: document.createElement('canvas') };
      if (!((globalThis as unknown as { __d3flags?: Record<string, string> }).__d3flags ?? {}).nooutline) outlined.push([m, g2]);
      meshes.push({ m, orig, w });
    });
    gltf.scene.position.set(0, 0, 0);   // (the centring is already in the vertices)
    // teeth: two rows of sharp, varied teeth along the mouth line (the upper ones point down, the lower ones up), kept inside the lips until the jaw opens
    { const cones: import('three').BufferGeometry[] = [];
      const cone = (x: number, y: number, z: number, h: number, r: number, rx: number): void => { const c = new T.ConeGeometry(r, h, 6, 1); c.translate(0, h / 2, 0); c.rotateX(rx); c.translate(x, y, z); c.deleteAttribute('normal'); c.deleteAttribute('uv'); cones.push(c.index ? c.toNonIndexed() : c); };
      for (let k = 0; k < 9; k++) { const z = 0.4 + k * 0.0125, y = mouthY(z) + 0.004, hw = Math.max(0.006, 0.034 - (z - 0.4) * 0.3), t = 1 - k / 14, r1 = 0.6 + 0.4 * Math.abs(Math.sin(k * 12.9898)), r2 = 0.6 + 0.4 * Math.abs(Math.sin(k * 7.233 + 1));
        for (const sd of [-1, 1]) { cone(sd * hw, y + 0.01, z, (0.016 * t + 0.006) * r1, 0.0028, Math.PI); cone(sd * hw, y - 0.01, z + 0.004, (0.013 * t + 0.005) * r2, 0.0026, 0); } }
      const merged = mergeGeometries(cones, false);
      if (merged) {
        merged.computeVertexNormals();
        const tm = new T.Mesh(merged, new T.MeshStandardMaterial({ color: 0x4a4034, roughness: 0.55, metalness: 0 })); tm.frustumCulled = false; gltf.scene.add(tm);
        const tp = merged.attributes.position, to = Float32Array.from(tp.array as ArrayLike<number>), tw = new Float32Array(tp.count * 8);
        for (let i = 0; i < tp.count; i++) { const wv = weightsOf(to[i * 3], to[i * 3 + 1], to[i * 3 + 2]); for (let k = 0; k < 8; k++) tw[i * 8 + k] = wv[k]; }
        for (let i = 0; i < tp.count; i++) { const [x, y, z] = reshape(to[i * 3], to[i * 3 + 1], to[i * 3 + 2]); to[i * 3] = x; to[i * 3 + 1] = y; to[i * 3 + 2] = z; }   // (the teeth go with the smaller head)
        meshes.push({ m: tm, orig: to, w: tw });
      } }
    { // the feet (the same design as the clawed feet of the previous dragon, set on this one's ankles)
      const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
      const skinG: import('three').BufferGeometry[] = [], clawG: import('three').BufferGeometry[] = [];
      const bare = (geo: import('three').BufferGeometry): import('three').BufferGeometry => { geo.deleteAttribute('normal'); geo.deleteAttribute('uv'); return geo.index ? geo.toNonIndexed() : geo; };
      const limb = (a: import('three').Vector3, b: import('three').Vector3, r0: number, r1: number, claw: boolean): void => { const d = b.clone().sub(a), len = d.length(); const c = new T.CylinderGeometry(r1, r0, len, 7, 1, claw); c.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); const m = a.clone().add(b).multiplyScalar(0.5); c.translate(m.x, m.y, m.z); (claw ? clawG : skinG).push(bare(c)); };
      const ball = (p: import('three').Vector3, r: number, sx: number, sy: number, sz: number): void => { const e = new T.SphereGeometry(r, 8, 6); e.scale(sx, sy, sz); e.translate(p.x, p.y, p.z); skinG.push(bare(e)); };
      const OY = -0.055, OZ = 0.19, OX = 0.047;   // (from the previous dragon's ankle to this one's)
      for (const sd of [-1, 1]) {
        const X = (v: number): number => sd * (0.053 + OX + v);
        ball(V(X(0), -0.292 + OY, 0.006 + OZ), 0.016, 1.15, 0.8, 1.2);
        for (const ox of [-0.02, 0, 0.02]) { const fo = (ox / 0.02) * sd;
          const p0 = V(X(ox * 0.45), -0.291 + OY, 0.008 + OZ), p1 = V(X(ox * 0.95 + fo * 0.004 * sd), -0.303 + OY, 0.032 + OZ), p2 = V(X(ox * 1.25 + fo * 0.007 * sd), -0.317 + OY, 0.052 + OZ), tip = V(X(ox * 1.45 + fo * 0.010 * sd), -0.338 + OY, 0.066 + OZ);
          limb(p0, p1, 0.0118, 0.0098, false); ball(p1, 0.0100, 1, 1, 1); limb(p1, p2, 0.0098, 0.0082, false); ball(p2, 0.0084, 1, 1, 1); limb(p2, tip, 0.0076, 0.0004, true); }
        { const p0 = V(X(0), -0.293 + OY, -0.004 + OZ), p1 = V(X(0), -0.303 + OY, -0.026 + OZ), tip = V(X(0), -0.322 + OY, -0.040 + OZ); limb(p0, p1, 0.0092, 0.0072, false); ball(p1, 0.0074, 1, 1, 1); limb(p1, tip, 0.0062, 0.0004, true); }
      }
      for (const [list, color, rough] of [[skinG, 0x3e3b3c, 0.7], [clawG, 0x2a241c, 0.5]] as [import('three').BufferGeometry[], number, number][]) {
        const mg = mergeGeometries(list, false); if (!mg) continue; mg.computeVertexNormals();
        const fm = new T.Mesh(mg, new T.MeshStandardMaterial({ color, roughness: rough, metalness: 0.05 })); fm.frustumCulled = false; gltf.scene.add(fm);
        const fp = mg.attributes.position, fo2 = Float32Array.from(fp.array as ArrayLike<number>), fw = new Float32Array(fp.count * 8);
        for (let i = 0; i < fp.count; i++) { const wv = weightsOf(fo2[i * 3], fo2[i * 3 + 1], fo2[i * 3 + 2]); for (let k = 0; k < 8; k++) fw[i * 8 + k] = wv[k]; }
        meshes.push({ m: fm, orig: fo2, w: fw });
      }
    }
    for (const [m, g2] of outlined) for (const [grow, op, col] of [[0.0018, 0.4, 0x120a08]] as [number, number, number][]) { const mt = new T.MeshBasicMaterial({ color: col, side: T.BackSide, transparent: true, opacity: op, depthWrite: false }); mt.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += normalize(normal) * ' + grow.toFixed(4) + ';'); }; const o = new T.Mesh(g2, mt); o.frustumCulled = false; m.add(o); }
    const box = new T.Box3().setFromObject(gltf.scene), sz = box.getSize(new T.Vector3());
    const base = 2.2 / Math.max(sz.x, sz.y, sz.z); root.scale.setScalar(base); root.add(gltf.scene);
    parts = { T, renderer, scene, camera, root, model: gltf.scene, base, meshes, SIZE };
  } catch (e) { failed = true; if (import.meta.env.DEV) console.error('dragon9', e); }
  loading = false;
}

/** The game's flap number (about -1.8 for the lowest downstroke to -0.3 for the highest upstroke; -0.85 is the outstretched glide) as the angle the whole wing is turned from the model's raised rest, kept in a real range:
 *  the downstroke ends a little below level, the upstroke stops well short of the back. */
export const wingAngle = (flap: number): number => Math.max(-0.95, Math.min(0.6, -0.25 + (flap + 0.85) * 0.74));

/** Bends the rest pose into the pose. */
export function poseDragon3(q: Pose3, time: number): void {
  const p = parts; if (!p) return;
  const a1 = wingAngle(q.flap), a2 = wingAngle(q.flap2) - a1;   // (the outer wing's extra turn, from the beat it lags)
  const glide = -0.25, stroke = a1 - glide;                       // (how far from the glide the wing is: the down and up strokes)
  const tuck = Math.max(0, Math.min(1, q.legs));
  const facing = Math.cos(q.yaw) ** 2;                    // (1 facing the viewer, 0 side-on)
  const nkEff = (q.neck || 0) < 0 ? (q.neck || 0) * (1 - 0.8 * facing) : (q.neck || 0) * (1 - 0.45 * facing);   // (facing you, the head stays level so the snout does not rise over the eyes: the mouth opens instead)
  const droop = 0.12 * facing;   // (facing you the arm of each wing, from the shoulder to the bend, sits lower: a '/-' and not a '/')
  const drop = 0, stretch = 1 + 0.22 * facing, spread = 0.3 * facing;   // (facing you: the shoulder and the whole wing sit lower on the chest, and the wings reach further out, as the swept-back wing is seen end-on)
  for (const { m, orig, w } of p.meshes) {
    const pa = m.geometry.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      let x = orig[i * 3], y = orig[i * 3 + 1], z = orig[i * 3 + 2];
      const wing = w[i * 8], wingO = w[i * 8 + 1], neck = w[i * 8 + 2], tail = w[i * 8 + 3], jaw = w[i * 8 + 4], hip = w[i * 8 + 5], knee = w[i * 8 + 6], ank = w[i * 8 + 7];
      const side = x >= 0 ? 1 : -1;
      // -- the wings: the whole wing turned about the shoulder (tip up for a positive angle), the outer wing turned further by the beat it lags; the tip comes forward on the downstroke and goes back on the upstroke
      if (wing > 0.001) {
        { const ax = Math.abs(x); x = side * (SH.x + (ax - SH.x) * (1 + (stretch - 1) * wing)); y -= drop * wing; }
        if (spread > 0.01 && wingO > 0.001) {   // (the outer arm and its membrane turned outward about the wing's joint, and flattened: a wider, thinner wing)
          const jx = side * 0.3, jy = 0.38, th = side * spread * wingO, c0 = Math.cos(th), s0 = Math.sin(th), rx = x - jx, ry = y - jy;
          x = jx + rx * c0 - ry * s0; y = jy + rx * s0 + ry * c0;
          y = SH.y + (y - SH.y) * (1 - 0.3 * facing * wingO);
        }
        const th = side * (a1 * wing + a2 * wingO * 0.8 - droop * wing);
        let dx = x - side * SH.x, dy = y - (SH.y - drop); const c = Math.cos(th), s = Math.sin(th);
        [dx, dy] = [dx * c - dy * s, dx * s + dy * c];
        x = side * SH.x + dx; y = SH.y - drop + dy;
        z -= 0.22 * stroke * wing * Math.min(1, Math.abs(x - side * SH.x) / 0.3);
      }
      // -- the tail: it swings about its base, more toward the tip; a wave runs down it
      if (q.tail && tail > 0.001) { const th = q.tail * tail * (0.2 + 0.8 * Math.min(1, Math.max(0, (TAILBASE.z - z) / 0.4)) ** 1.15); const dx = x, dz = z - TAILBASE.z; x = dx * Math.cos(th) + dz * Math.sin(th); z = TAILBASE.z - dx * Math.sin(th) + dz * Math.cos(th); }
      if (q.straight > 0.001 && tail > 0.001) { const t = Math.min(1, Math.max(0, (TAILBASE.z - z) / 0.4)), line = TAILBASE.y - 0.04 - 0.1 * t; y += (line - (-0.15 + 0.05 * t)) * q.straight * Math.min(1, t * 2.2); }
      if (q.straight > 0.001 && tail > 0.001) { const t = Math.min(1, Math.max(0, (TAILBASE.z - z) / 0.4)); x += 0.075 * q.straight * t * Math.sin(time * 3.2 - z * 9); }
      if (tail > 0.001) { const ph = time * 4 - z * 7; x += 0.035 * tail * Math.sin(ph); y += 0.01 * tail * Math.sin(ph + 1.2); }
      // -- the neck and head: pitch about the base of the neck, a thrust forward; the head turns to the side
      if ((q.neck || q.thrust || q.headYaw) && neck > 0.001) {
        const th = nkEff * neck, dy = y - NECK.y, dz = z - NECK.z;
        y = NECK.y + dy * Math.cos(th) - dz * Math.sin(th); z = NECK.z + dy * Math.sin(th) + dz * Math.cos(th); z += q.thrust * neck * 0.6;
        const hy = (q.headYaw || 0) * neck; if (hy) { const nx = x * Math.cos(hy) + (z - NECK.z) * Math.sin(hy); z = NECK.z - x * Math.sin(hy) + (z - NECK.z) * Math.cos(hy); x = nx; }
      }
      // -- the jaw: the lower jaw swings down about the hinge (the head has already been moved, so the hinge is where the neck put it)
      if (q.jaw > 0.001 && jaw > 0.001) {
        const th = q.jaw * jaw * (0.55 + 0.45 * facing); let hz = HEAD.z, hy2 = HEAD.y;
        if (q.neck || q.thrust) { const t0 = nkEff * sm(0.14, 0.26, HEAD.z); const dy0 = HEAD.y - NECK.y, dz0 = HEAD.z - NECK.z; hy2 = NECK.y + dy0 * Math.cos(t0) - dz0 * Math.sin(t0); hz = NECK.z + dy0 * Math.sin(t0) + dz0 * Math.cos(t0) + q.thrust * 0.6 * sm(0.14, 0.26, HEAD.z); }
        const dy = y - hy2, dz = z - hz; y = hy2 + dy * Math.cos(th) - dz * Math.sin(th); z = hz + dy * Math.sin(th) + dz * Math.cos(th);   // (the lower jaw swings DOWN about the hinge: it was turned the other way, up through the snout, which read as the snout rising over the eyes)
      }
      // -- the legs: they hang from the hip and swing a little with the body; with the tuck they fold up under the belly: the thigh comes back and up, the shin folds forward at the knee, the foot curls
      if (hip > 0.001) {
        const swing = 0.35 * q.thrust + 0.4 * q.pitch - 0.25 * stroke + 0.05 * Math.sin(time * 3 + side);
        let dy = y - HIP.y, dz = z - HIP.z;
        if (knee > 0.001) { const ky = KNEE.y - HIP.y, sy = dy - ky, sz = dz, tk = (0.25 + 1.7 * tuck) * knee; dy = ky + sy * Math.cos(tk) - sz * Math.sin(tk); dz = sy * Math.sin(tk) + sz * Math.cos(tk); }
        if (ank > 0.001) { const ay = ANKLE.y - HIP.y, sy = dy - ay, sz = dz, ta = -(0.15 + 0.55 * tuck) * ank; dy = ay + sy * Math.cos(ta) - sz * Math.sin(ta); dz = sy * Math.sin(ta) + sz * Math.cos(ta); }
        const th = -swing * 0.5 + 0.4 * tuck;   // (positive: the foot goes back and up)
        const ny = dy * Math.cos(th) - dz * Math.sin(th) * -1, nz = dz * Math.cos(th) + dy * Math.sin(th);
        y = HIP.y + ny; z = HIP.z + nz; x += side * 0.01 * hip * Math.sin(time * 2.6 + side * 1.1) + side * 0.018 * tuck * hip;
      }
      // -- the body heaves a little with each beat
      y += 0.015 * stroke * (1 - wing) * sm(-0.3, 0.2, z) * (1 - hip);
      y *= 1.08;   // (a little taller: the model came out squat)
      pa.setXYZ(i, x, y, z);
    }
    pa.needsUpdate = true; m.geometry.computeVertexNormals();
  }
  p.root.rotation.set(q.pitch, q.yaw, q.roll, 'YXZ'); p.root.scale.setScalar(p.base * q.scale);
}
/** Draws what is posed to the canvas the model keeps, and returns that canvas. */
export function renderDragon3(): HTMLCanvasElement | null { if (!parts) return null; parts.renderer.render(parts.scene, parts.camera); return parts.renderer.domElement; }
/** Where the mouth is on the canvas the model keeps (0..1 across, 0..1 down): the foremost point of the head as it is posed now. */
export function mouthDragon3(): [number, number] {
  const p = parts; if (!p) return [0.5, 0.5];
  let best: [number, number, number] | null = null, bz = -1e9;
  for (const { m } of p.meshes) { const pa = m.geometry.attributes.position; for (let i = 0; i < pa.count; i += 2) { const z = pa.getZ(i); if (z > bz && Math.abs(pa.getX(i)) < 0.06 && pa.getY(i) > -0.1) { bz = z; } } }
  let lowY = 9;
  for (const { m } of p.meshes) { const pa = m.geometry.attributes.position; for (let i = 0; i < pa.count; i += 2) { const z = pa.getZ(i), y = pa.getY(i); if (z > bz - 0.05 && z < bz + 0.001 && Math.abs(pa.getX(i)) < 0.05 && y > -0.1 && y < lowY) { lowY = y; best = [pa.getX(i), y, z]; } } }
  if (!best) return [0.5, 0.5];
  const v = new p.T.Vector3(best[0], best[1], best[2]); p.root.updateMatrixWorld(true); p.model.updateMatrixWorld(true);
  const w = p.model.localToWorld(v); w.project(p.camera);
  return [w.x * 0.5 + 0.5, -w.y * 0.5 + 0.5];
}

// ---- the three element dragons: the same dark, scaled dragon, with a very slight tinge of colour and thin glowing cracks in the scales and skin (frost: blue; fire: red); the shock dragon is white ----
const SKINS: Record<string, { tint: string | null; white: boolean; crack: number; cracks: number; strength: number }> = {
  frost: { tint: 'rgba(90,140,255,0.055)', white: false, crack: 0x3a9cff, cracks: 1, strength: 0.75 },
  fire: { tint: 'rgba(255,90,60,0.05)', white: false, crack: 0xff4a1a, cracks: 1, strength: 0.8 },
  shock: { tint: 'rgba(255,236,150,0.055)', white: false, crack: 0xffe9a0, cracks: 1, strength: 0.45 },
};
const skinCache = new Map<string, import('three').CanvasTexture>();
let crackTex: import('three').CanvasTexture | null = null;
/** A tileable web of thin cracks and a few flecks, white on black (it lights, in the element's colour, where it is white). */
function makeCracks(T: THREE): import('three').CanvasTexture {
  const S = 512, cv = document.createElement('canvas'); cv.width = S; cv.height = S; const g = cv.getContext('2d') as CanvasRenderingContext2D;
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round';
  let seed = 7; const rnd = (): number => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const draw = (x: number, y: number, ang: number, steps: number, w: number, depth: number): void => {
    const pts: [number, number][] = [[x, y]];
    for (let i = 0; i < steps; i++) { ang += (rnd() - 0.5) * 1.3; x += Math.cos(ang) * (10 + rnd() * 16); y += Math.sin(ang) * (10 + rnd() * 16); pts.push([x, y]); if (depth < 1 && rnd() < 0.22) draw(x, y, ang + (rnd() < 0.5 ? 1 : -1) * (0.5 + rnd() * 0.6), 2 + Math.floor(rnd() * 4), w * 0.7, depth + 1); }
    for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) { g.lineWidth = w; g.beginPath(); pts.forEach(([px, py], i) => { if (i === 0) g.moveTo(px + ox, py + oy); else g.lineTo(px + ox, py + oy); }); g.stroke(); }
  };
  for (let i = 0; i < 11; i++) draw(rnd() * S, rnd() * S, rnd() * Math.PI * 2, 4 + Math.floor(rnd() * 8), 0.8 + rnd() * 0.7, 0);
  for (let i = 0; i < 22; i++) { const x = rnd() * S, y = rnd() * S, r = 0.5 + rnd() * 1.1; for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) { g.beginPath(); g.arc(x + ox, y + oy, r, 0, Math.PI * 2); g.fill(); } }
  const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(7, 7); t.anisotropy = 4; return t;
}
/** Which dragon this is: 'frost', 'fire', 'shock' (anything else: the plain dark one). Cheap to call every frame. */
export function setDragon3Element(_el: string | undefined): void {
  const p = parts; if (!p || !skin) return;
  const key = '';   // (no element skins for now: the one plain dragon)
  if (key === skinElement) return;
  skinElement = key; const T = p.T, m = skin.mat;
  if (!key) { m.map = skinCache.get('') ?? m.map; m.emissiveMap = null; m.emissiveIntensity = 0; m.needsUpdate = true; return; }
  if (!skinCache.has('')) skinCache.set('', m.map as import('three').CanvasTexture);   // (the plain picture, kept)
  let tex = skinCache.get(key);
  if (!tex) {
    const d = SKINS[key], c2 = document.createElement('canvas'); c2.width = skin.base.width; c2.height = skin.base.height; const g = c2.getContext('2d') as CanvasRenderingContext2D;
    if (d.white) g.filter = 'grayscale(0.9) brightness(3.1) contrast(0.7)';
    g.drawImage(skin.base, 0, 0); g.filter = 'none';
    if (d.tint) { g.globalCompositeOperation = 'soft-light'; g.fillStyle = d.tint; g.fillRect(0, 0, c2.width, c2.height); g.globalCompositeOperation = 'source-over'; }
    tex = new T.CanvasTexture(c2); tex.flipY = false; tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4; tex.wrapS = tex.wrapT = T.RepeatWrapping; skinCache.set(key, tex);
  }
  crackTex ??= makeCracks(T);
  m.map = tex; m.emissiveMap = crackTex; m.emissive = new T.Color(SKINS[key].crack); m.emissiveIntensity = SKINS[key].strength; m.needsUpdate = true;
}
/** (development) the height range of the snout in the model as the rig sees it, per bin of z */
