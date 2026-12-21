// The THIRD dragon: a model made from a concept sheet asked for realism (one tail, a long tapered snout, real bat-wing anatomy; public/combat/dragon3d/dragon8.glb, see _tools/gen-dragon-v2-concept.mjs 3 and gen-dragon-v2-3d.mjs trellis 3 11), rigged here in code.
// It takes the SAME game pose as the old dragon (yaw, pitch, roll, flap, flap2, tail, neck, thrust, headYaw, scale; dragon3d.ts targetPose) plus a jaw and the legs' tuck.
// The model's own units: x across (the wings), y up, z forward (the head at +z, the tail at -z); about one unit across.
// The wings leave the shoulder swept back and raised about 51 degrees; the flap turns each whole wing about the shoulder, kept between a level-and-below downstroke and an upstroke that stops well short of the back (the elbows never meet behind it),
// with the outer wing following a beat later. The legs hang from the hips and fold up under the belly when the dragon swoops (legs = 1), shin and foot tucking.
type THREE = typeof import('three');
export interface Pose3 { yaw: number; pitch: number; roll: number; flap: number; flap2: number; tail: number; neck: number; thrust: number; headYaw: number; scale: number; jaw: number; legs: number; straight: number }
export const REST3: Pose3 = { yaw: 0, pitch: 0.15, roll: 0, flap: -0.85, flap2: -0.85, tail: 0, neck: 0, thrust: 0, headYaw: 0, scale: 0.8, jaw: 0, legs: 0, straight: 0 };
// ---- where the joints are (read from plots of the model: _tools/glb-plot.mjs) ----
const SH = { x: 0.08, y: 0.0, z: 0.0 };          // the shoulder: where the arm leaves the chest
const NECK = { y: 0.0, z: 0.2 };                 // the neck turns here (the base of the neck)
const HEAD = { z: Number(((globalThis as unknown as { __d3flags?: Record<string, string> }).__d3flags ?? {}).hz ?? 0.3), y: -0.04 };                  // the jaw hinge
const TAILBASE = { z: -0.12, y: -0.12 };            // where the tail leaves the body
const HIP = { x: 0.07, y: -0.15, z: 0.0 }, KNEE = { y: -0.24 }, ANKLE = { y: -0.3 };
/** Half the width of the snout at the mouth line (measured on the model), so the teeth stand at the edge of the lips and show from the side. */
const SNOUT_HW: [number, number][] = [[0.34, 0.023], [0.36, 0.026], [0.38, 0.028], [0.4, 0.037], [0.42, 0.036], [0.44, 0.029], [0.46, 0.024], [0.48, 0.021], [0.5, 0.012], [0.52, 0.006]];
const snoutHW = (z: number): number => { for (let i = 1; i < SNOUT_HW.length; i++) if (z <= SNOUT_HW[i][0]) { const [z0, w0] = SNOUT_HW[i - 1], [z1, w1] = SNOUT_HW[i]; return w0 + (w1 - w0) * Math.max(0, (z - z0) / (z1 - z0)); } return 0.005; };
const sm = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const mouthY = (z: number): number => -0.04 - 0.06 * (z - 0.4);   // (the line of the mouth along the head, seen from the side)
interface Parts { T: THREE; renderer: import('three').WebGLRenderer; scene: import('three').Scene; camera: import('three').PerspectiveCamera; root: import('three').Group; model: import('three').Object3D; base: number; meshes: { m: import('three').Mesh; orig: Float32Array; w: Float32Array }[]; SIZE: number }
let parts: Parts | null = null, loading = false, failed = false, tries = 0;
let skin: { mat: import('three').MeshStandardMaterial; base: HTMLCanvasElement } | null = null, skinElement = '';
const SIZE = 896;
export const dragon3Ready = (): boolean => !!parts;
export const dragon3Failed = (): boolean => failed;

/** Per-vertex weights of the rig, from where each vertex lies in the rest pose: [wing, wingOuter, neck, tail, jaw, hip, knee, ankle]. */
function weightsOf(x: number, y: number, z: number): number[] {
  const ax = Math.abs(x);
  const leg = (1 - sm(0.11, 0.16, ax)) * sm(-0.13, -0.09, z) * (1 - sm(0.11, 0.17, z)) * sm(-0.16, -0.2, y);   // (soft on every side: a hard edge here tore the hip when the leg moved)
  const wing = (1 - leg) * sm(0.08, 0.15, ax) * sm(-0.14, -0.07, y);
  const wingOuter = wing * sm(0.2, 0.34, ax);
  const neck = (1 - leg) * (1 - wing) * sm(0.12, 0.24, z) * sm(-0.14, -0.03, y);
  const tail = (1 - leg) * (1 - wing) * sm(-0.1, -0.2, z);
  const jaw = sm(mouthY(z) + 0.012, mouthY(z) - 0.014, y) * (1 - sm(mouthY(z) - 0.045, mouthY(z) - 0.08, y)) * sm(HEAD.z + 0.03, HEAD.z + 0.1, z);   // (the lower jaw is the thin slab just under the mouth line)
  return [wing, wingOuter, neck, tail, jaw, leg, leg * sm(KNEE.y + 0.04, KNEE.y - 0.04, y), leg * sm(ANKLE.y + 0.03, ANKLE.y - 0.03, y)];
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
    renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.6;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, 0.1, 100); camera.position.set(0, 0, 8.2);
    { const FLc = ((globalThis as unknown as { __d3flags?: Record<string, string> }).__d3flags) ?? {}; if (FLc.camz) camera.position.set(Number(FLc.camx ?? 0), Number(FLc.camy ?? 0), Number(FLc.camz)); if (FLc.lookz !== undefined) camera.lookAt(Number(FLc.lookx ?? 0), Number(FLc.looky ?? 0), Number(FLc.lookz)); }   // (development: a close-up camera)
    scene.add(new T.HemisphereLight(0xffe8d0, 0x4a3c58, 2.0));
    const sun = new T.DirectionalLight(0xfff0dd, 4.0); sun.position.set(-2, 3, 3); scene.add(sun);
    const rim = new T.DirectionalLight(0x9fb4ff, 1.4); rim.position.set(3, 1, -2); scene.add(rim);
    const root = new T.Group(); scene.add(root);
    const gltf = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}combat/dragon3d/dragon8.glb`);
    const meshes: Parts['meshes'] = [], outlined: [import('three').Mesh, import('three').BufferGeometry][] = [];
    gltf.scene.traverse((o) => {
      const m = o as import('three').Mesh; if (!m.isMesh) return;
      let g = m.geometry; g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4);
      const mat = m.material as import('three').MeshStandardMaterial, img = mat.map?.image as (CanvasImageSource & { width: number; height: number }) | undefined;
      // the colours the added parts (teeth, the inside of the mouth) wear: the whitest and the darkest point of the model's own picture
      const uvOf = (white: boolean): [number, number] => {
        if (!img) return [0.5, 0.5];
        const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const c2 = cv.getContext('2d', { willReadFrequently: true }); if (!c2) return [0.5, 0.5];
        c2.drawImage(img, 0, 0, 256, 256); const d = c2.getImageData(0, 0, 256, 256).data; let best = 0, bs = white ? -1 : 1e9;
        for (let i = 0; i < 256 * 256; i++) { const r = d[i * 4], gg = d[i * 4 + 1], b = d[i * 4 + 2], l = (r + gg + b) / 3, sat = Math.max(r, gg, b) - Math.min(r, gg, b); const sc = white ? l - sat * 0.8 : l + sat * 0.5; if (white ? sc > bs : sc < bs) { bs = sc; best = i; } }
        return [((best % 256) + 0.5) / 256, 1 - (Math.floor(best / 256) + 0.5) / 256];
      };
      { const gp = g.attributes.position; for (let i = 0; i < gp.count; i++) { const x = gp.getX(i), y = gp.getY(i), z = gp.getZ(i), ax = Math.abs(x); if (ax > 0.015 && ax < 0.12 && y < -0.283 && z > -0.06 && z < 0.06) { const sd = x < 0 ? -1 : 1; gp.setXYZ(i, sd * 0.053 + (x - sd * 0.053) * 0.25, -0.285 + (y + 0.285) * 0.15, -0.004 + z * 0.25); } } }   // (the old paw, folded to a small heel)
      const legUV = ((): [number, number] => { const gp = g.attributes.position, gu = g.attributes.uv; for (let i = 0; i < gp.count; i++) if (gp.getY(i) > -0.27 && gp.getY(i) < -0.2 && Math.abs(gp.getX(i)) > 0.03 && Math.abs(gp.getX(i)) < 0.09 && gu) return [gu.getX(i), gu.getY(i)]; return [0.5, 0.5]; })();
      const bone = uvOf(true), dark = uvOf(false), add: import('three').BufferGeometry[] = [], kinds: ('bone' | 'dark' | 'tongue' | 'skin')[] = [];
      const cone = (x: number, y: number, z: number, h: number, r: number, rx: number, rz: number, uv: [number, number]): void => {
        const c = new T.ConeGeometry(r, h, 6, 1); c.translate(0, h / 2, 0); c.rotateX(rx); c.rotateZ(rz); c.translate(x, y, z);
        c.deleteAttribute('normal'); const n = c.attributes.position.count, u = new Float32Array(n * 2); for (let i = 0; i < n; i++) { u[i * 2] = uv[0]; u[i * 2 + 1] = uv[1]; } c.setAttribute('uv', new T.BufferAttribute(u, 2)); add.push(c); kinds.push('bone');
      };
      // teeth: a row of long sharp teeth along the upper jaw (pointing down, their roots above the mouth line so they stay with the head) and the lower jaw (pointing up, their roots under the line so they swing with the jaw); two long curved fangs in front above; two claws on each foot
      for (let k = 0; k < 10; k++) { const z = 0.382 + k * 0.0125, y = mouthY(z), hw = snoutHW(z) * 0.8, t = 1 - k / 16, r1 = 0.6 + 0.4 * Math.abs(Math.sin(k * 12.9898)), r2 = 0.6 + 0.4 * Math.abs(Math.sin(k * 7.233 + 1)); for (const sd of [-1, 1]) { const x = sd * hw; cone(x, y + 0.012, z, (0.02 * t + 0.008) * r1, 0.0032, Math.PI, 0, bone); cone(x, y - 0.012, z + 0.005, (0.016 * t + 0.006) * r2, 0.0029, 0, 0, bone); } }
      // (a pair of longer fangs at the front above)
      for (const sd of [-1, 1]) cone(sd * snoutHW(0.382) * 0.85, mouthY(0.382) + 0.013, 0.382, 0.04, 0.0042, Math.PI, 0, bone);
      // the feet: a ball at the heel, three long toes forward (each with two knuckles) and one back, a dark curved claw at the end of every toe
      { const V = (x: number, y: number, z: number) => new T.Vector3(x, y + 0.02, 0.008 + (z - 0.008) * 0.68);   // (seen from the side the toes were long flat flippers: shorter, and the foot sits higher on the leg)
        const flat = (geo: import('three').BufferGeometry, uv: [number, number]) => { geo.deleteAttribute('normal'); const n = geo.attributes.position.count, u = new Float32Array(n * 2); for (let i = 0; i < n; i++) { u[i * 2] = uv[0]; u[i * 2 + 1] = uv[1]; } geo.setAttribute('uv', new T.BufferAttribute(u, 2)); };
        const limb = (a: import('three').Vector3, b: import('three').Vector3, r0: number, r1: number, uv: [number, number], kind: 'skin' | 'bone'): void => { const d = b.clone().sub(a), len = d.length(); const c = new T.CylinderGeometry(r1, r0, len, 7, 1, kind === 'bone'); c.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); const m = a.clone().add(b).multiplyScalar(0.5); c.translate(m.x, m.y, m.z); flat(c, uv); add.push(c); kinds.push(kind); };
        const ball = (p: import('three').Vector3, r: number, sx: number, sy: number, sz: number): void => { const e = new T.SphereGeometry(r, 8, 6); e.scale(sx, sy, sz); e.translate(p.x, p.y, p.z); flat(e, legUV); add.push(e); kinds.push('skin'); };
        for (const sd of [-1, 1]) {
          const X = (v: number): number => sd * (0.053 + v);
          ball(V(X(0), -0.292, 0.006), 0.014, 1.15, 0.8, 1.2);
          for (const ox of [-0.02, 0, 0.02]) { const f = ox / 0.02 * sd;   // (the outer toes splay outward)
            const p0 = V(X(ox * 0.45), -0.291, 0.008), p1 = V(X(ox * 0.95 + f * 0.004 * sd), -0.303, 0.032), p2 = V(X(ox * 1.25 + f * 0.007 * sd), -0.317, 0.052), tip = V(X(ox * 1.45 + f * 0.010 * sd), -0.338, 0.066);
            limb(p0, p1, 0.0108, 0.0090, legUV, 'skin'); ball(p1, 0.0092, 1, 1, 1); limb(p1, p2, 0.0090, 0.0075, legUV, 'skin'); ball(p2, 0.0077, 1, 1, 1); limb(p2, tip, 0.0070, 0.0004, bone, 'bone'); }
          { const p0 = V(X(0), -0.293, -0.004), p1 = V(X(0), -0.303, -0.026), tip = V(X(0), -0.322, -0.040); limb(p0, p1, 0.0085, 0.0065, legUV, 'skin'); ball(p1, 0.0068, 1, 1, 1); limb(p1, tip, 0.0056, 0.0004, bone, 'bone'); }
        } }
      // the inside of the mouth: a black hollow (it shows only when the jaw is open) and a tongue in the lower jaw
      { const e = new T.SphereGeometry(0.026, 10, 8); e.scale(0.55, 0.5, 2.2); e.translate(0, mouthY(0.4) - 0.001, 0.405); e.deleteAttribute('normal'); const n = e.attributes.position.count, u = new Float32Array(n * 2); for (let i = 0; i < n; i++) { u[i * 2] = dark[0]; u[i * 2 + 1] = dark[1]; } e.setAttribute('uv', new T.BufferAttribute(u, 2)); add.push(e); kinds.push('dark'); }
      { const e = new T.SphereGeometry(1, 10, 8); e.scale(0.0105, 0.0042, 0.04); e.translate(0, mouthY(0.4) - 0.016, 0.412); e.deleteAttribute('normal'); const n = e.attributes.position.count, u = new Float32Array(n * 2); for (let i = 0; i < n; i++) { u[i * 2] = dark[0]; u[i * 2 + 1] = dark[1]; } e.setAttribute('uv', new T.BufferAttribute(u, 2)); add.push(e); kinds.push('tongue'); }
      for (const a of add) for (const nm of Object.keys(a.attributes)) if (!['position', 'uv'].includes(nm)) a.deleteAttribute(nm);
      for (const nm of Object.keys(g.attributes)) if (!['position', 'uv'].includes(nm)) g.deleteAttribute(nm);
      const merged = mergeGeometries([g, ...add.map((a) => (a.index ? a.toNonIndexed() : a))].map((a) => (a.index ? a.toNonIndexed() : a)), true);   // (one group for the body and one for each tooth, claw and the inside of the mouth)
      if (!merged) return;
      const g2 = mergeVertices(merged, 1e-5); g2.computeVertexNormals(); m.geometry = g2;
      // (teeth and claws are bone, the inside of the mouth a dark red: materials of their own, not the skin's picture)
      const boneMat = new T.MeshStandardMaterial({ color: 0x5a4e3a, roughness: 0.55, metalness: 0 }), darkMat = new T.MeshStandardMaterial({ color: 0x000000, roughness: 0.9, metalness: 0 }), tongueMat = new T.MeshStandardMaterial({ color: 0x6a2026, roughness: 0.6, metalness: 0 });
      const skinMat = m.material as import('three').Material; if (g2.groups.length === kinds.length + 1) m.material = [skinMat, ...kinds.map((k) => (k === 'bone' ? boneMat : k === 'tongue' ? tongueMat : k === 'skin' ? skinMat : darkMat))];
      mat.side = T.DoubleSide; mat.metalness = 0.12; mat.roughness = 0.55;
      // THE PAINTING of the skin: the model's own picture, softened (its speckle and gaps cleaned), richer in colour, a little brighter and more contrasty (an illustrated look), and a fine overlapping-scale relief over all of it
      const FL = ((globalThis as unknown as { __d3flags?: Record<string, string> }).__d3flags) ?? {};   // (development: ?nobump ?nofilter ?nooutline in the test page)
      if (img && !FL.nofilter) {
        const tw = Math.min(2048, img.width), cvt = document.createElement('canvas'); cvt.width = tw; cvt.height = tw; const tg = cvt.getContext('2d');
        if (tg) {
          tg.filter = 'blur(1px) saturate(1.0) contrast(1.1) brightness(0.92)'; tg.drawImage(img, 0, 0, tw, tw); tg.filter = 'none';
          // the horns came out nearly white: every pale, colourless patch of the picture is pulled to a muddy bone (browner, darker, a little grey)
          { const id = tg.getImageData(0, 0, tw, tw), d = id.data; for (let k = 0; k < d.length; k += 4) { const r = d[k], gg = d[k + 1], b = d[k + 2], l = (r + gg + b) / 3, sat = Math.max(r, gg, b) - Math.min(r, gg, b); const f = Math.max(0, Math.min(1, (l - 135) / 50)) * Math.max(0, 1 - sat / 70); if (f > 0) { d[k] = r + (l * 0.56 - r) * f; d[k + 1] = gg + (l * 0.46 - gg) * f; d[k + 2] = b + (l * 0.32 - b) * f; } } tg.putImageData(id, 0, 0); }
          if (!skin) skin = { mat, base: cvt };
          const sk = new T.CanvasTexture(cvt); sk.flipY = false; sk.colorSpace = T.SRGBColorSpace; sk.anisotropy = 4; sk.wrapS = sk.wrapT = T.RepeatWrapping; mat.map = sk;
        }
      }
      if (!FL.noshade) mat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_fragment>', 'float fr = pow(1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 2.0); diffuseColor.rgb *= mix(1.0, 0.5, fr); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.1, 0.88, 0.84), fr * 0.55);\n#include <lights_physical_fragment>'); };
      if (img && !FL.nobump) {
        const S2 = 256, sc = document.createElement('canvas'); sc.width = S2; sc.height = S2; const g3 = sc.getContext('2d');
        if (g3) {
          g3.fillStyle = '#707070'; g3.fillRect(0, 0, S2, S2);
          const R = 22, stepX = 32, stepY = 24;
          for (let row = -1; row <= S2 / stepY + 1; row++) for (let col = -1; col <= S2 / stepX + 1; col++) {
            const cx = col * stepX + (row % 2 ? stepX / 2 : 0), cy = row * stepY;
            for (const [ox, oy] of [[0, 0], [S2, 0], [-S2, 0], [0, S2], [0, -S2]]) {
              const gr = g3.createRadialGradient(cx + ox, cy + oy - 4, 2, cx + ox, cy + oy, R); gr.addColorStop(0, '#d8d8d8'); gr.addColorStop(0.6, '#b0b0b0'); gr.addColorStop(1, '#4a4a4a');
              g3.fillStyle = gr; g3.beginPath(); g3.arc(cx + ox, cy + oy, R, 0, Math.PI * 2); g3.fill();
            }
          }
          const st = new T.CanvasTexture(sc); st.wrapS = st.wrapT = T.RepeatWrapping; st.repeat.set(26, 26); st.anisotropy = 4; mat.bumpMap = st; mat.bumpScale = 1.4;
        }
      }
      const pos = g2.attributes.position, orig = Float32Array.from(pos.array as ArrayLike<number>), w = new Float32Array(pos.count * 8);
      for (let i = 0; i < pos.count; i++) { const wv = weightsOf(orig[i * 3], orig[i * 3 + 1], orig[i * 3 + 2]); for (let k = 0; k < 8; k++) w[i * 8 + k] = wv[k]; }
      // the tail: the model's own thickness (measured: z, height, width) drops sharply behind the body and then runs on thin; each point is scaled about the tail's centre line so the tail tapers smoothly from a thick base to a fine tip
      { const MEAS = [[-0.10, 0.090, 0.046], [-0.15, 0.100, 0.051], [-0.20, 0.082, 0.046], [-0.25, 0.056, 0.039], [-0.30, 0.047, 0.038], [-0.35, 0.045, 0.034], [-0.40, 0.046, 0.030], [-0.45, 0.047, 0.025], [-0.50, 0.028, 0.009]];
        const at = (zz: number, k: 1 | 2): number => { if (zz >= MEAS[0][0]) return MEAS[0][k]; for (let m = 1; m < MEAS.length; m++) if (zz >= MEAS[m][0]) { const t = (zz - MEAS[m][0]) / (MEAS[m - 1][0] - MEAS[m][0]); return MEAS[m][k] + (MEAS[m - 1][k] - MEAS[m][k]) * t; } return MEAS[MEAS.length - 1][k]; };
        const want = (zz: number, k: 1 | 2): number => { const t = Math.min(1, Math.max(0, (-0.1 - zz) / 0.4)); return (k === 1 ? 0.092 : 0.050) * (1 - t) + (k === 1 ? 0.026 : 0.012) * t; };   // (a straight run from the base to the tip)
        for (let i = 0; i < pos.count; i++) { const z = orig[i * 3 + 2]; if (w[i * 8 + 3] < 0.2 || z > -0.09 || z < -0.5) continue; const kh = Math.min(1.45, Math.max(0.7, want(z, 1) / at(z, 1))), kw = Math.min(1.45, Math.max(0.7, want(z, 2) / at(z, 2))), blend = sm(-0.09, -0.13, z); orig[i * 3] *= 1 + (kw - 1) * blend; orig[i * 3 + 1] = -0.155 + (orig[i * 3 + 1] + 0.155) * (1 + (kh - 1) * blend); } }
      { const col = new Float32Array(pos.count * 3).fill(1); for (let i = 0; i < pos.count; i++) { const jw = w[i * 8 + 4], f = Math.min(1, 4 * jw * (1 - jw) * 2.2); if (f > 0) { const c = 1 - 0.985 * f; col[i * 3] = c; col[i * 3 + 1] = c; col[i * 3 + 2] = c; } } g2.setAttribute('color', new T.BufferAttribute(col, 3)); (m.material instanceof Array ? m.material[0] : m.material as import('three').MeshStandardMaterial).vertexColors = true; }
      // the legs came out flat (thin from the side): each leg is thickened in z about its own centre line, height by height
      { for (let i = 0; i < pos.count; i++) if (false) orig[i * 3 + 1] = orig[i * 3 + 1];   // (the shin and foot, a fifth shorter, before anything else is read from them)
        const bins = new Map<string, [number, number]>(); const key = (i: number): string => `${orig[i * 3] >= 0 ? 1 : 0}|${Math.round(orig[i * 3 + 1] / 0.02)}`;
        for (let i = 0; i < pos.count; i++) if (w[i * 8 + 5] > 0.5) { const k = key(i), b = bins.get(k) ?? [0, 0]; b[0] += orig[i * 3 + 2]; b[1]++; bins.set(k, b); }
        for (let i = 0; i < pos.count; i++) { const lw = w[i * 8 + 5] * sm(-0.2, -0.25, orig[i * 3 + 1]); if (lw < 0.01) continue;   // (only the shin and the foot: the thigh joins the belly) const b = bins.get(key(i)); if (!b || !b[1]) continue; const zc = b[0] / b[1]; orig[i * 3 + 2] = zc + (orig[i * 3 + 2] - zc) * (1 + 0.6 * lw);
          // and a little rounder across, so it reads as a limb and not a plank
          const xc = orig[i * 3] >= 0 ? HIP.x : -HIP.x; orig[i * 3] = xc + (orig[i * 3] - xc) * (1 + 0.12 * lw); } }
      if (!((globalThis as unknown as { __d3flags?: Record<string, string> }).__d3flags ?? {}).nooutline) outlined.push([m, g2]);
      meshes.push({ m, orig, w });
    });
    // the outline: a slightly fattened dark copy seen from behind (it shares the posed geometry buffer; added AFTER the walk over the meshes, or the walk would find it and add another)
    for (const [m, g2] of outlined) for (const [grow, op, col] of [[0.0018, 0.4, 0x120a08]] as [number, number, number][]) { const mt = new T.MeshBasicMaterial({ color: col, side: T.BackSide, transparent: true, opacity: op, depthWrite: false }); mt.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal) * ${grow.toFixed(4)};`); }; const ol = new T.Mesh(g2, mt); ol.frustumCulled = false; m.add(ol); }
    const box = new T.Box3().setFromObject(gltf.scene), sz = box.getSize(new T.Vector3()), c = box.getCenter(new T.Vector3());
    gltf.scene.position.sub(c); const base = 2.2 / Math.max(sz.x, sz.y, sz.z); root.scale.setScalar(base); root.add(gltf.scene);
    parts = { T, renderer, scene, camera, root, model: gltf.scene, base, meshes, SIZE };
  } catch (e) {
    failed = true; console.error('dragon3', e);
    if (++tries < 4) window.setTimeout(() => { failed = false; loading = false; void loadDragon3(); }, 2500 * tries);   // (a dropped connection: tried again)
  }
  loading = false;
}

/** The game's flap number (about -1.8 for the lowest downstroke to -0.3 for the highest upstroke; -0.85 is the outstretched glide) as the angle the whole wing is turned from the model's raised rest, kept in a real range:
 *  the downstroke ends a little below level, the upstroke stops well short of the back. */
export const wingAngle = (flap: number): number => Math.max(-1.1, Math.min(0.55, -0.38 + (flap + 0.85) * 0.74));

/** Bends the rest pose into the pose. */
export function poseDragon3(q: Pose3, time: number): void {
  const p = parts; if (!p) return;
  const a1 = wingAngle(q.flap), a2 = wingAngle(q.flap2) - a1;   // (the outer wing's extra turn, from the beat it lags)
  const glide = -0.38, stroke = a1 - glide;                       // (how far from the glide the wing is: the down and up strokes)
  const tuck = Math.max(0, Math.min(1, q.legs));
  const facing = Math.cos(q.yaw) ** 2;                    // (1 facing the viewer, 0 side-on)
  const nkEff = (q.neck || 0) < 0 ? (q.neck || 0) * (1 - 0.8 * facing) : (q.neck || 0) * (1 - 0.45 * facing);   // (facing you, the head stays level so the snout does not rise over the eyes: the mouth opens instead)
  const DF = ((globalThis as unknown as { __d3flags?: Record<string, string> }).__d3flags) ?? {};   // (development: ?sp ?dr ?jx ?jy try other wing joints in the test page)
  const droop = Number(DF.dr ?? 0) * facing;   // (facing you the arm of each wing, from the shoulder to the bend, sits lower: a '/-' and not a '/')
  const drop = 0, stretch = 1 + 0.06 * facing, spread = Number(DF.sp ?? 0.54) * facing;   // (facing you the outer wing is bent at the elbow until it runs straight on from the upper arm that leaves the chest, and the whole straightened wing then beats from the base of that upper arm)   // (facing you: the shoulder and the whole wing sit lower on the chest, and the wings reach further out, as the swept-back wing is seen end-on)
  for (const { m, orig, w } of p.meshes) {
    const pa = m.geometry.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      let x = orig[i * 3], y = orig[i * 3 + 1], z = orig[i * 3 + 2];
      const wing = w[i * 8], wingO = w[i * 8 + 1], neck = w[i * 8 + 2], tail = w[i * 8 + 3], jaw = w[i * 8 + 4], hip = w[i * 8 + 5], knee = w[i * 8 + 6], ank = w[i * 8 + 7];
      const side = x >= 0 ? 1 : -1;
      // -- the wings: the whole wing turned about the shoulder (tip up for a positive angle), the outer wing turned further by the beat it lags; the tip comes forward on the downstroke and goes back on the upstroke
      if (wing > 0.001) {
        { const ax = Math.abs(x); x = side * (SH.x + (ax - SH.x) * (1 + (stretch - 1) * wing)); y -= drop * wing; }
        if (spread > 0.01) {   // (the elbow, measured on the model at x 0.225, y 0.23: everything beyond it is turned about it, with a short blend, so the outer arm lines up with the upper arm)
          const ew = wing * sm(0.215, 0.27, Math.abs(x));
          if (ew > 0.001) { const jx = side * Number(DF.jx ?? 0.225), jy = Number(DF.jy ?? 0.23), th = side * spread * ew, c0 = Math.cos(th), s0 = Math.sin(th), rx = x - jx, ry = y - jy; x = jx + rx * c0 - ry * s0; y = jy + rx * s0 + ry * c0; }
        }
        const th = side * (a1 * wing + a2 * wingO * 0.8 * (1 - facing) - droop * wing);   // (facing you the straightened wing swings as one piece from the shoulder)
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
        const th = q.jaw * jaw * (0.26 + Number(((globalThis as unknown as { __d3flags?: Record<string, string> }).__d3flags ?? {}).jf ?? 0.06) * facing); let hz = HEAD.z, hy2 = HEAD.y;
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
