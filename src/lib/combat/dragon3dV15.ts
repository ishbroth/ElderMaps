// The TENTH dragon: made from the owner's picture of a slender teal dragon, with a written brief for its build: smooth and sleek, human-like thighs and a dog-like lower leg ending in a foot of three clawed toes and a small dewclaw, no front limbs (public/combat/dragon3d/dragon15.glb, from _tools/gen-dragon-v2-concept.mjs (REFS) and gen-dragon-v2-3d.mjs, concept 60).
// The rig is the ninth dragon's (dragon3dV14.ts) with this model's own joints. The wings beat from the SHOULDER only, as one rigid piece, at the joint where the arm leaves the body.
// It takes the SAME game pose as the old dragon (yaw, pitch, roll, flap, flap2, tail, neck, thrust, headYaw, scale; dragon3d.ts targetPose) plus a jaw and the legs' tuck.
// The model's own units: x across (the wings), y up, z forward (the head at +z, the tail at -z); about one unit across.
// The wings leave the shoulder swept back and raised about 51 degrees; the flap turns each whole wing about the shoulder, kept between a level-and-below downstroke and an upstroke that stops well short of the back (the elbows never meet behind it),
// with the outer wing following a beat later. The legs hang from the hips and fold up under the belly when the dragon swoops (legs = 1), shin and foot tucking.
type THREE = typeof import('three');
export interface Pose3 { yaw: number; pitch: number; roll: number; flap: number; flap2: number; tail: number; neck: number; thrust: number; headYaw: number; scale: number; jaw: number; legs: number; straight: number }
export const REST3: Pose3 = { yaw: 0, pitch: 0.15, roll: 0, flap: -0.85, flap2: -0.85, tail: 0, neck: 0, thrust: 0, headYaw: 0, scale: 0.8, jaw: 0, legs: 0, straight: 0 };
// ---- where the joints are (read from plots of the model: _tools/glb-plot.mjs) ----
/** The model stands upright: its points are turned forward about the middle by this much (radians) so that it flies level. */
const BASE_PITCH = 0.0;
const SH = { x: 0.062, y: -0.01, z: 0.17 };          // the shoulder: where the arm leaves the chest
const NECK = { y: -0.085, z: 0.2 };                 // the neck turns here (the base of the neck)
const HEAD = { z: 0.32, y: 0.165 };                  // the jaw hinge
const TAILBASE = { z: -0.03, y: -0.2 };            // where the tail leaves the body
const HIP = { x: 0.07, y: -0.26, z: 0.19 }, KNEE = { y: -0.318, z: 0.094 }, ANKLE = { y: -0.358, z: 0.13 };
/** The legs are made this much shorter than the model's own (they dangle at a natural length). */
const LEG_SHRINK = 0.2;
const sm = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const mouthY = (z: number): number => 0.118 + 0.3 * (0.46 - z);   // (the line of the mouth along the head, seen from the side: its tip at z 0.46)
interface Parts { T: THREE; renderer: import('three').WebGLRenderer; scene: import('three').Scene; camera: import('three').PerspectiveCamera; root: import('three').Group; model: import('three').Object3D; base: number; meshes: { m: import('three').Mesh; orig: Float32Array; w: Float32Array }[]; SIZE: number }
let parts: Parts | null = null, loading = false, failed = false;
/** The tips of the toes (where the little claws are set), found as the model is loaded. */
const clawSpots: number[][] = [];
const EYE = { x: 0.03, y: 0.172, z: 0.395, r: 0.0052 };
let eyeMats: import('three').MeshBasicMaterial[] = [];
let skin: { mat: import('three').MeshStandardMaterial; base: HTMLCanvasElement } | null = null, skinElement = '';
const SIZE = 896;
export const dragon3Ready = (): boolean => !!parts;
export const dragon3Failed = (): boolean => failed;

/** Per-vertex weights of the rig, from where each vertex lies in the rest pose: [wing, wingOuter, neck, tail, jaw, hip, knee, ankle]. */
function weightsOf(x: number, y: number, z: number): number[] {
  const ax = Math.abs(x);
  const leg = Math.max(sm(0.035, 0.055, ax), sm(-0.3, -0.34, y)) * (1 - sm(0.12, 0.16, ax)) * sm(-0.255, -0.29, y) * sm(0.0, 0.05, z) * (1 - sm(0.26, 0.31, z));
  const wing = (1 - leg) * sm(0.062, 0.105, ax) * sm(-0.075, -0.03, y) * (1 - sm(0.3, 0.35, z)) * (1 - sm(0.2, 0.26, z) * 0.0) * (1 - (1 - sm(0.085, 0.13, ax)) * sm(0.05, 0.11, y));   // (the head, its horns and its crest, up on either side of the neck, are not the wing)
  const neck = (1 - leg) * (1 - wing) * sm(-0.13, 0.06, y) * sm(0.08, 0.19, z);
  const tail = (1 - leg) * (1 - wing) * sm(0.0, -0.08, z);
  const jaw = sm(mouthY(z) + 0.004, mouthY(z) - 0.004, y) * (1 - sm(mouthY(z) - 0.03, mouthY(z) - 0.045, y)) * sm(HEAD.z + 0.03, HEAD.z + 0.07, z);
  return [wing, 0, neck, tail, jaw, leg, leg * sm(KNEE.y + 0.03, KNEE.y - 0.03, y), leg * sm(ANKLE.y + 0.012, ANKLE.y - 0.012, y)];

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
    const gltf = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}combat/dragon3d/dragon15.glb`);
    const meshes: Parts['meshes'] = [];
    const box0 = new T.Box3().setFromObject(gltf.scene), c0 = box0.getCenter(new T.Vector3());
    gltf.scene.position.sub(c0);   // (centred first: the joints above are read from the centred model)
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((o) => {
      const m = o as import('three').Mesh; if (!m.isMesh) return;
      const g = m.geometry.clone(); g.applyMatrix4(m.matrixWorld); m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1); m.updateMatrix();   // (the model's own placement baked in, so the weights read true positions)
      g.deleteAttribute('normal'); for (const nm of Object.keys(g.attributes)) if (!['position', 'uv'].includes(nm)) g.deleteAttribute(nm);
      g.rotateX(BASE_PITCH);
      let g2 = mergeVertices(g, 1e-5);
      g2.computeVertexNormals(); g2 = g2.toNonIndexed();
            m.geometry = g2;   // (not indexed: each triangle is its own, so the jaw can be cut along the mouth line without stretching any skin)
      const mat = m.material as import('three').MeshStandardMaterial; mat.side = T.DoubleSide; mat.metalness = 0.06; mat.roughness = 0.72; mat.emissive = new T.Color(0x24242a); mat.emissiveIntensity = 1; mat.color = new T.Color(0xeeeef2);   // (a faint glow of its own, so the shaded wings are never pure black)
      { const img = mat.map?.image as (CanvasImageSource & { width: number; height: number }) | undefined;
        if (img) {
          const tw = Math.min(2048, img.width), cvt = document.createElement('canvas'); cvt.width = tw; cvt.height = tw; const tg = cvt.getContext('2d');
          if (tg) {
            tg.filter = 'blur(0.3px) brightness(0.98) contrast(1.16) saturate(1.18)'; tg.drawImage(img, 0, 0, tw, tw); tg.filter = 'none';
            // every pale, colourless patch of the picture (the horns, the spikes, the claws) becomes a dark muddy bone: nothing on the dragon is white
            { const id = tg.getImageData(0, 0, tw, tw), d = id.data; for (let k = 0; k < d.length; k += 4) { const r = d[k], gg = d[k + 1], b = d[k + 2], l = (r + gg + b) / 3, sat = Math.max(r, gg, b) - Math.min(r, gg, b); const pale = Math.max(0, Math.min(1, (l - 175) / 40)) * Math.max(0, 1 - sat / 60); if (pale > 0) { d[k] = r + (l * 0.62 - r) * pale; d[k + 1] = gg + (l * 0.52 - gg) * pale; d[k + 2] = b + (l * 0.4 - b) * pale; } } tg.putImageData(id, 0, 0); }
            tg.globalCompositeOperation = 'lighten'; tg.fillStyle = '#26262a'; tg.fillRect(0, 0, tw, tw);   // (nothing blacker than a dark charcoal: the membranes were pits of black)
            tg.globalCompositeOperation = 'soft-light'; tg.fillStyle = 'rgba(88,84,86,0.25)'; tg.fillRect(0, 0, tw, tw); tg.globalCompositeOperation = 'source-over';
            { // per vertex: how fine the scales are (1 on the body and the arms, up to 3.4 on the face: they shrink gradually up the neck), and whether the point is the wings' smooth membrane (copper in the picture)
              const id2 = tg.getImageData(0, 0, tw, tw), d2 = id2.data, gp2 = g2.attributes.position, gu2 = g2.attributes.uv, nv2 = gp2.count, kArr = new Float32Array(nv2), memArr = new Float32Array(nv2);
              const isSkin = (px: number, py: number): boolean => { const o = (Math.max(0, Math.min(tw - 1, py)) * tw + Math.max(0, Math.min(tw - 1, px))) * 4, r = d2[o], g = d2[o + 1], b = d2[o + 2]; return !(r > g * 1.12 && r > b * 1.25); };
              for (let v = 0; v < nv2; v++) {
                const wv = weightsOf(gp2.getX(v), gp2.getY(v), gp2.getZ(v));
                kArr[v] = 1 + 2.4 * sm(0.0, 0.2, gp2.getY(v)) * sm(0.14, 0.24, gp2.getZ(v)) * (1 - Math.min(1, wv[0] * 3));
                if (gu2) memArr[v] = isSkin(Math.round(gu2.getX(v) * (tw - 1)), Math.round(gu2.getY(v) * (tw - 1))) ? 0 : 1;
              }
              g2.setAttribute('scaleK', new T.Float32BufferAttribute(kArr, 1)); g2.setAttribute('membrane', new T.Float32BufferAttribute(memArr, 1));
              // the scale factor laid out over the picture (a small map of it), to size each scale drawn
              const KM = 512, km = new Float32Array(KM * KM).fill(1);
              if (gu2) for (let t = 0; t + 2 < nv2; t += 3) {
                const ux = [0, 1, 2].map((q) => gu2.getX(t + q) * (KM - 1)), uy = [0, 1, 2].map((q) => gu2.getY(t + q) * (KM - 1)), kk = [kArr[t], kArr[t + 1], kArr[t + 2]];
                const x0 = Math.max(0, Math.floor(Math.min(...ux))), x1 = Math.min(KM - 1, Math.ceil(Math.max(...ux))), y0 = Math.max(0, Math.floor(Math.min(...uy))), y1 = Math.min(KM - 1, Math.ceil(Math.max(...uy)));
                const den = (uy[1] - uy[2]) * (ux[0] - ux[2]) + (ux[2] - ux[1]) * (uy[0] - uy[2]); if (Math.abs(den) < 1e-9) continue;
                for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
                  const l0 = ((uy[1] - uy[2]) * (x - ux[2]) + (ux[2] - ux[1]) * (y - uy[2])) / den, l1 = ((uy[2] - uy[0]) * (x - ux[2]) + (ux[0] - ux[2]) * (y - uy[2])) / den, l2 = 1 - l0 - l1;
                  if (l0 >= -0.05 && l1 >= -0.05 && l2 >= -0.05) km[y * KM + x] = l0 * kk[0] + l1 * kk[1] + l2 * kk[2];
                }
              }
              const hash = (a: number, b: number, c: number): number => { const x = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return x - Math.floor(x); };
              const ell = (x: number, y: number, rx: number, ry: number): void => { tg.beginPath(); tg.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); tg.fill(); };
              // three sizes of scale are laid over the skin; each shows only where the scale factor is near its own, so the scales grow finer by degrees
              for (let pass = 0; pass < 3; pass++) {
                const cw = ((20 * tw) / 2048) / (pass + 1), ch = ((14 * tw) / 2048) / (pass + 1);
                for (let row = 0; row * ch < tw + ch; row++) for (let col = -1; col * cw < tw + cw; col++) {
                  const cx = col * cw + (row % 2 ? cw / 2 : 0), cy = row * ch, px = Math.max(0, Math.min(tw - 1, Math.round(cx))), py = Math.max(0, Math.min(tw - 1, Math.round(cy)));
                  const k = Math.min(3, km[Math.min(KM - 1, Math.round((cy / tw) * (KM - 1))) * KM + Math.min(KM - 1, Math.round((cx / tw) * (KM - 1)))]), wgt = Math.max(0, 1 - Math.abs(k - (pass + 1)));
                  if (wgt < 0.05 || !isSkin(px, py)) continue;
                  const h = hash(row, col, pass);
                  tg.globalAlpha = wgt;
                  tg.fillStyle = 'rgba(0,0,0,0.36)'; ell(cx + 0.4, cy + ch * 0.5, cw * 0.58, ch * 0.62);   // (the dark edge under the scale: the next row overlaps it)
                  tg.fillStyle = h > 0.5 ? `rgba(40,150,125,${(0.03 + 0.06 * h).toFixed(3)})` : `rgba(0,25,20,${(0.04 + 0.08 * (1 - h)).toFixed(3)})`; ell(cx, cy, cw * 0.52, ch * 0.6);   // (its own tint)
                  tg.fillStyle = 'rgba(255,255,255,0.05)'; ell(cx, cy + ch * 0.3, cw * 0.36, ch * 0.14);   // (the free edge catches a little light)
                }
              }
              tg.globalAlpha = 1;
            }
                        const tex = new T.CanvasTexture(cvt); tex.flipY = false; tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4; tex.wrapS = tex.wrapT = T.RepeatWrapping; mat.map = tex;
            const S2 = 256, sc = document.createElement('canvas'); sc.width = S2; sc.height = S2; const g3 = sc.getContext('2d');
            if (g3) {
              g3.fillStyle = '#585858'; g3.fillRect(0, 0, S2, S2);
              const cwb = 32, chb = 22;
              for (let row = Math.ceil(S2 / chb) + 1; row >= -1; row--) for (let col = -1; col <= S2 / cwb + 1; col++) {   // (drawn from the bottom row up: each row's free edge lies over the top of the row below it)
                const cx = col * cwb + (row % 2 ? cwb / 2 : 0), cy = row * chb;
                for (const [ox, oy] of [[0, 0], [S2, 0], [-S2, 0], [0, S2], [0, -S2]]) {
                  const x = cx + ox, y = cy + oy, gr = g3.createLinearGradient(0, y - chb, 0, y + chb * 0.95);
                  gr.addColorStop(0, '#505050'); gr.addColorStop(0.72, '#b0b0b0'); gr.addColorStop(1, '#d4d4d4');
                  g3.fillStyle = gr; g3.beginPath(); g3.ellipse(x, y, cwb * 0.6, chb * 0.95, 0, 0, Math.PI * 2); g3.fill();
                  g3.strokeStyle = '#303030'; g3.lineWidth = 2; g3.beginPath(); g3.ellipse(x, y, cwb * 0.6, chb * 0.95, 0, 0.06 * Math.PI, 0.94 * Math.PI); g3.stroke();   // (the dark line under the free edge)
                }
              }
                            const st = new T.CanvasTexture(sc); st.wrapS = st.wrapT = T.RepeatWrapping; st.repeat.set(13, 13); st.anisotropy = 4; mat.bumpMap = st; mat.bumpScale = 1.5;
              // the relief is made finer by the vertex's scale factor, and is left off the wings' membrane (smooth skin)
              mat.onBeforeCompile = (sh) => {
                sh.vertexShader = 'attribute float scaleK;\nattribute float membrane;\nvarying float vMem;\n' + sh.vertexShader.replace('#include <uv_vertex>', T.ShaderChunk.uv_vertex.replace('vec3( BUMPMAP_UV, 1 )', 'vec3( BUMPMAP_UV * scaleK, 1 )') + '\nvMem = membrane;');
                sh.fragmentShader = 'varying float vMem;\n' + sh.fragmentShader.replace('#include <bumpmap_pars_fragment>', T.ShaderChunk.bumpmap_pars_fragment.replace(/bumpScale \*/g, 'bumpScale * (1.0 - vMem) *'));
              };
            }
          }
        } else if (mat.map) { mat.map.colorSpace = T.SRGBColorSpace; mat.map.anisotropy = 4; } }
      { const lp = g2.attributes.position; for (let v = 0; v < lp.count; v++) { const wl = weightsOf(lp.getX(v), lp.getY(v), lp.getZ(v))[5]; if (wl > 0.001) { const k = 1 - LEG_SHRINK * wl, sx = Math.sign(lp.getX(v)) * HIP.x; lp.setXYZ(v, sx + (lp.getX(v) - sx) * k, HIP.y + (lp.getY(v) - HIP.y) * k, HIP.z + (lp.getZ(v) - HIP.z) * k); } } }   // (shorter legs)
      { // the lower leg (between the knee and the foot) is widened, most from the side
        const wp = g2.attributes.position;
        for (let v = 0; v < wp.count; v++) {
          const x = wp.getX(v), y = wp.getY(v), z = wp.getZ(v), ax = Math.abs(x);
          if (ax < 0.012 || ax > 0.16 || z < 0.0 || z > 0.3) continue;
          const t = (y - (KNEE.y + 0.03)) / (ANKLE.y - 0.0 - (KNEE.y + 0.03)); if (t < -0.2 || t > 1.2) continue;
          const bump = Math.sin(Math.PI * Math.min(1, Math.max(0, (t + 0.2) / 1.4))), kz = 1 + 0.75 * bump, kx = 1 + 0.35 * bump;
          const cz = KNEE.z + (ANKLE.z - KNEE.z) * Math.min(1, Math.max(0, t)), cx = Math.sign(x) * (HIP.x - 0.005);
          wp.setXYZ(v, cx + (x - cx) * kx, y, cz + (z - cz) * kz);
        }
      }
      { // the feet are made shorter (the toes especially) and the jagged tips of the toes are smoothed (from the front, a toe's tip was a cluster of little points that read as a split toe)
        const fp = g2.attributes.position, isFoot = (x: number, y: number, z: number): boolean => Math.abs(x) > 0.012 && Math.abs(x) < 0.16 && z > 0.0 && z < 0.3 && y < ANKLE.y + 0.02;
        for (let v = 0; v < fp.count; v++) {
          const x = fp.getX(v), y = fp.getY(v), z = fp.getZ(v); if (!isFoot(x, y, z)) continue;
          const t = sm(ANKLE.y + 0.01, ANKLE.y - 0.04, y), sd = Math.sign(x), cx = sd * (HIP.x - 0.005);
          fp.setXYZ(v, x + ((cx + (x - cx) * 0.86) - x) * t, y + ((ANKLE.y + (y - ANKLE.y) * 0.68) - y) * t, z + ((ANKLE.z + (z - ANKLE.z) * 0.76) - z) * t);
        }
        const key = (v: number): string => Math.round(fp.getX(v) * 1e4) + ',' + Math.round(fp.getY(v) * 1e4) + ',' + Math.round(fp.getZ(v) * 1e4), gid = new Map<string, number>(), grp = new Int32Array(fp.count), gx: number[] = [], gy: number[] = [], gz: number[] = [], members: number[][] = [];
        for (let v = 0; v < fp.count; v++) { const k = key(v); let g = gid.get(k); if (g === undefined) { g = gx.length; gid.set(k, g); gx.push(fp.getX(v)); gy.push(fp.getY(v)); gz.push(fp.getZ(v)); members.push([]); } grp[v] = g; members[g].push(v); }
        const nb: Set<number>[] = gx.map(() => new Set<number>());
        for (let t = 0; t + 2 < fp.count; t += 3) for (let k = 0; k < 3; k++) { const a = grp[t + k], b = grp[t + (k + 1) % 3]; if (a !== b) { nb[a].add(b); nb[b].add(a); } }
        const toe = gx.map((x, g) => isFoot(x, gy[g], gz[g]) && gy[g] < ANKLE.y - 0.012 ? 1 : 0);
        for (let it = 0; it < 4; it++) {
          const nx = gx.slice(), ny = gy.slice(), nz = gz.slice();
          for (let g = 0; g < gx.length; g++) if (toe[g] && nb[g].size) { let sx = 0, sy = 0, sz = 0; for (const u of nb[g]) { sx += gx[u]; sy += gy[u]; sz += gz[u]; } const n = nb[g].size; nx[g] = gx[g] + (sx / n - gx[g]) * 0.55; ny[g] = gy[g] + (sy / n - gy[g]) * 0.55; nz[g] = gz[g] + (sz / n - gz[g]) * 0.55; }
          for (let g = 0; g < gx.length; g++) { gx[g] = nx[g]; gy[g] = ny[g]; gz[g] = nz[g]; }
        }
        for (let g = 0; g < gx.length; g++) for (const v of members[g]) fp.setXYZ(v, gx[g], gy[g], gz[g]);
      }
      { // the toe tips: for each foot, the three lowest points that are well apart from each other (one to a toe); a small claw is set on each
        const tp = g2.attributes.position;
        for (const sd of [-1, 1]) {
          const cand: number[] = []; for (let v = 0; v < tp.count; v++) { const x = tp.getX(v); if (x * sd > 0.012 && x * sd < 0.16 && tp.getY(v) < ANKLE.y - 0.025 && tp.getZ(v) > 0.0 && tp.getZ(v) < 0.3) cand.push(v); }
          const score = (v: number): number => -tp.getY(v) + 0.5 * tp.getZ(v);
          cand.sort((a, b) => score(b) - score(a));
          const picked: number[] = [];
          for (const v of cand) { if (picked.length >= 3) break; if (picked.every((u) => Math.hypot(tp.getX(u) - tp.getX(v), tp.getZ(u) - tp.getZ(v)) > 0.016)) picked.push(v); }
          for (const v of picked) clawSpots.push([tp.getX(v), tp.getY(v), tp.getZ(v)]);
        }
      }
      { // the thin stray rod the model came with, floating above his head (a black rectangle in the air): every triangle up there, on the middle line, is dropped
        const names = Object.keys(g2.attributes), src = g2.attributes.position, keep: number[] = [];
        for (let t = 0; t + 2 < src.count; t += 3) { let hi = true; for (let k = 0; k < 3; k++) if (!(src.getY(t + k) > 0.4 && Math.abs(src.getX(t + k)) < 0.06 && src.getZ(t + k) > 0.2)) hi = false; if (!hi) keep.push(t, t + 1, t + 2); }
        if (keep.length < src.count) {
          const ng = new T.BufferGeometry();
          for (const nm of names) { const at = g2.attributes[nm], isz = at.itemSize, arr = new Float32Array(keep.length * isz); keep.forEach((v, q) => { for (let c = 0; c < isz; c++) arr[q * isz + c] = (at as import('three').BufferAttribute).array[v * isz + c]; }); ng.setAttribute(nm, new T.BufferAttribute(arr, isz)); }
          g2 = ng; m.geometry = g2;
        }
      }
      const pos = g2.attributes.position, orig = Float32Array.from(pos.array as ArrayLike<number>), w = new Float32Array(pos.count * 8);
      for (let i = 0; i < pos.count; i++) { const wv = weightsOf(orig[i * 3], orig[i * 3 + 1], orig[i * 3 + 2]); for (let k = 0; k < 8; k++) w[i * 8 + k] = wv[k]; }
      // the lower jaw: every triangle whose middle lies in the thin slab under the mouth line belongs to the jaw whole (and every other one not at all): nothing is stretched between them
      for (let t = 0; t < pos.count; t += 3) { let cx = 0, cy = 0, cz = 0; for (let k = 0; k < 3; k++) { cx += orig[(t + k) * 3] / 3; cy += orig[(t + k) * 3 + 1] / 3; cz += orig[(t + k) * 3 + 2] / 3; } const inJaw = cz > HEAD.z + 0.03 && Math.abs(cx) < 0.05 && cy < mouthY(cz) && cy > mouthY(cz) - 0.06 ? 1 : 0; for (let k = 0; k < 3; k++) w[(t + k) * 8 + 4] = inJaw; }
      skin ??= { mat, base: document.createElement('canvas') };
      meshes.push({ m, orig, w });
    });
    gltf.scene.position.set(0, 0, 0);   // (the centring is already in the vertices)
    // teeth: two rows of sharp, varied teeth along the mouth line (the upper ones point down, the lower ones up), kept inside the lips until the jaw opens
    { const cones: import('three').BufferGeometry[] = [];
      const cone = (x: number, y: number, z: number, h: number, r: number, rx: number): void => { const c = new T.ConeGeometry(r, h, 6, 1); c.translate(0, h / 2, 0); c.rotateX(rx); c.translate(x, y, z); c.deleteAttribute('normal'); c.deleteAttribute('uv'); cones.push(c.index ? c.toNonIndexed() : c); };
      for (let k = 0; k < 9; k++) { const z = 0.36 + k * 0.0105, y = mouthY(z) + 0.003, hw = Math.max(0.006, 0.034 - (z - 0.36) * 0.3), t = 1 - k / 14, r1 = 0.6 + 0.4 * Math.abs(Math.sin(k * 12.9898)), r2 = 0.6 + 0.4 * Math.abs(Math.sin(k * 7.233 + 1));
        for (const sd of [-1, 1]) { cone(sd * hw, y + 0.006, z, (0.014 * t + 0.005) * r1, 0.0018, Math.PI); cone(sd * hw, y - 0.006, z + 0.004, (0.011 * t + 0.004) * r2, 0.0016, 0); } }
      // the inside of the mouth: a black hollow between the jaws, and a tongue on the lower jaw (they hide inside the head until the jaw opens)
      const dark = (geo: import('three').BufferGeometry): import('three').BufferGeometry => { geo.deleteAttribute('normal'); geo.deleteAttribute('uv'); return geo.index ? geo.toNonIndexed() : geo; };
      for (const [mk, col] of [[(() => { const e = new T.SphereGeometry(1, 12, 8); e.scale(0.013, 0.007, 0.045); e.translate(0, mouthY(0.41) - 0.001, 0.41); return dark(e); })(), 0x000000], [(() => { const e = new T.SphereGeometry(1, 10, 6); e.scale(0.007, 0.003, 0.04); e.translate(0, mouthY(0.41) - 0.008, 0.41); return dark(e); })(), 0x5a1c20]] as [import('three').BufferGeometry, number][]) {
        mk.computeVertexNormals();
        const hm = new T.Mesh(mk, new T.MeshBasicMaterial({ color: col })); hm.frustumCulled = false; hm.userData.mouth = true; gltf.scene.add(hm);
        const hp = mk.attributes.position, ho = Float32Array.from(hp.array as ArrayLike<number>), hw = new Float32Array(hp.count * 8);
        for (let i = 0; i < hp.count; i++) { const wv = weightsOf(ho[i * 3], ho[i * 3 + 1], ho[i * 3 + 2]); for (let k = 0; k < 8; k++) hw[i * 8 + k] = wv[k]; if (col !== 0) hw[i * 8 + 4] = 1; }
        meshes.push({ m: hm, orig: ho, w: hw });
      }
      const merged = mergeGeometries(cones, false);
      if (merged) {
        merged.computeVertexNormals();
        const tm = new T.Mesh(merged, new T.MeshStandardMaterial({ color: 0x4a4034, roughness: 0.55, metalness: 0 })); tm.frustumCulled = false; gltf.scene.add(tm);
        const tp = merged.attributes.position, to = Float32Array.from(tp.array as ArrayLike<number>), tw = new Float32Array(tp.count * 8);
        for (let i = 0; i < tp.count; i++) { const wv = weightsOf(to[i * 3], to[i * 3 + 1], to[i * 3 + 2]); for (let k = 0; k < 8; k++) tw[i * 8 + k] = wv[k]; }
        meshes.push({ m: tm, orig: to, w: tw });
      } }
    { // the eyes: two small glowing spheres in the head (they ride the neck and head with the rest)
      eyeMats = [];
      for (const sd of [-1, 1]) {
        const e = new T.SphereGeometry(1, 12, 8); e.scale(EYE.r * 0.7, EYE.r * 0.42, EYE.r * 1.0); e.rotateZ(sd * 0.32); e.translate(sd * EYE.x, EYE.y, EYE.z); e.deleteAttribute('uv'); const ee = e.index ? e.toNonIndexed() : e;   // (a narrow, slanted eye, set down into the head)
        { // the brow: a scowling ridge of scaly skin over the eye, covering its upper part
          const br = new T.SphereGeometry(1, 12, 6); br.scale(0.0082, 0.0032, 0.0075); br.rotateZ(sd * 0.34); br.translate(sd * (EYE.x + 0.0012), EYE.y + 0.0042, EYE.z - 0.0012); br.deleteAttribute('uv');
          const brm = new T.Mesh(br.index ? br.toNonIndexed() : br, new T.MeshStandardMaterial({ color: 0x172a27, roughness: 0.9, metalness: 0.03 })); brm.frustumCulled = false; (brm.geometry as import('three').BufferGeometry).computeVertexNormals(); gltf.scene.add(brm);
          const bp = brm.geometry.attributes.position, bo = Float32Array.from(bp.array as ArrayLike<number>), bw = new Float32Array(bp.count * 8);
          for (let i = 0; i < bp.count; i++) { const wv = weightsOf(bo[i * 3], bo[i * 3 + 1], bo[i * 3 + 2]); for (let k = 0; k < 8; k++) bw[i * 8 + k] = wv[k]; bw[i * 8 + 4] = 0; }
          meshes.push({ m: brm, orig: bo, w: bw });
        }
        const mt = new T.MeshBasicMaterial({ color: 0x7a1d0b }); eyeMats.push(mt);
        const em = new T.Mesh(ee, mt); em.frustumCulled = false; gltf.scene.add(em);
        const ep = ee.attributes.position, eo = Float32Array.from(ep.array as ArrayLike<number>), ew = new Float32Array(ep.count * 8);
        for (let i = 0; i < ep.count; i++) { const wv = weightsOf(eo[i * 3], eo[i * 3 + 1], eo[i * 3 + 2]); for (let k = 0; k < 8; k++) ew[i * 8 + k] = wv[k]; ew[i * 8 + 4] = 0; }
        meshes.push({ m: em, orig: eo, w: ew });
      }
    }
    { // small dark claws, one on each toe tip, pointing on down and a little forward (not white)
      const cl: import('three').BufferGeometry[] = [], dir = new T.Vector3(0, -0.72, 0.69).normalize();
      for (const [x, y, z] of clawSpots) { const c = new T.ConeGeometry(0.0054, 0.0185, 8, 1); c.translate(0, 0.00925, 0); c.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir)); c.translate(x - dir.x * 0.003, y - dir.y * 0.003, z - dir.z * 0.003); c.deleteAttribute('uv'); cl.push(c.index ? c.toNonIndexed() : c); }
      clawSpots.length = 0;
      const mg0 = cl.length ? mergeGeometries(cl, false) : null;
      if (mg0) {
        const mg = mergeVertices(mg0, 1e-4); mg.computeVertexNormals();
        const fm = new T.Mesh(mg, new T.MeshStandardMaterial({ color: 0x5a4a3a, roughness: 0.5, metalness: 0.04 })); fm.frustumCulled = false; gltf.scene.add(fm);
        const fp = mg.attributes.position, fo = Float32Array.from(fp.array as ArrayLike<number>), fw = new Float32Array(fp.count * 8);
        for (let i = 0; i < fp.count; i++) { const wv = weightsOf(fo[i * 3], fo[i * 3 + 1], fo[i * 3 + 2]); for (let k = 0; k < 8; k++) fw[i * 8 + k] = wv[k]; }
        meshes.push({ m: fm, orig: fo, w: fw });
      }
    }
    const box = new T.Box3().setFromObject(gltf.scene), sz = box.getSize(new T.Vector3());
    const base = 2.2 / Math.max(sz.x, sz.y, sz.z); root.scale.setScalar(base); root.add(gltf.scene);
    parts = { T, renderer, scene, camera, root, model: gltf.scene, base, meshes, SIZE };
  } catch (e) { failed = true; if (import.meta.env.DEV) console.error('dragon15', e); }
  loading = false;
}

/** The game's flap number (about -1.8 for the lowest downstroke to -0.3 for the highest upstroke; -0.85 is the outstretched glide) as the angle the whole wing is turned from the model's raised rest, kept in a real range:
 *  the downstroke ends a little below level, the upstroke stops well short of the back. */
/** The model's wings stand about 45 degrees above level when it is made; this turns each whole wing about the shoulder: the glide is a little above level, the downstroke below it, the upstroke high. */
export const wingAngle = (flap: number): number => Math.max(-1.25, Math.min(0.1, -0.62 + (flap + 0.85) * 0.74));

/** Bends the rest pose into the pose. */
export function poseDragon3(q: Pose3, time: number): void {
  const p = parts; if (!p) return;
  const a1 = wingAngle(q.flap);   // (the whole wing turns by this one angle from the shoulder: there is no second beat at the elbow)
  const glide = -0.62, stroke = a1 - glide;                       // (how far from the glide the wing is: the down and up strokes)
  const tuck = Math.max(0, Math.min(1, q.legs));
  const facing = Math.cos(q.yaw) ** 2;                    // (1 facing the viewer, 0 side-on)
  const nkEff = (q.neck || 0) < 0 ? (q.neck || 0) * (1 - 0.8 * facing) : (q.neck || 0) * (1 - 0.45 * facing);   // (facing you, the head stays level so the snout does not rise over the eyes: the mouth opens instead)
  const droop = 0;   // (facing you the arm of each wing, from the shoulder to the bend, sits lower: a '/-' and not a '/')
  const drop = 0;   // (facing you: the shoulder and the whole wing sit lower on the chest, and the wings reach further out, as the swept-back wing is seen end-on)
  for (const { m, orig, w } of p.meshes) {
    if (m.userData.mouth) m.visible = q.jaw > 0.2;   // (the black hollow and the tongue show only when the mouth is open)
    const pa = m.geometry.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      let x = orig[i * 3], y = orig[i * 3 + 1], z = orig[i * 3 + 2];
      const wing = w[i * 8], neck = w[i * 8 + 2], tail = w[i * 8 + 3], jaw = w[i * 8 + 4], hip = w[i * 8 + 5], knee = w[i * 8 + 6], ank = w[i * 8 + 7];
      const side = x >= 0 ? 1 : -1;
      // -- the wings: the whole wing turned about the shoulder (tip up for a positive angle), the outer wing turned further by the beat it lags; the tip comes forward on the downstroke and goes back on the upstroke
      if (wing > 0.001) {
        const th = side * (a1 * wing - droop * wing);   // (the whole wing swings as one piece from the shoulder, exactly as the fifth dragon's did)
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
        const th = q.jaw * jaw * (0.17 + 0.04 * facing); let hz = HEAD.z, hy2 = HEAD.y;
        if (q.neck || q.thrust) { const t0 = nkEff * sm(0.14, 0.26, HEAD.z); const dy0 = HEAD.y - NECK.y, dz0 = HEAD.z - NECK.z; hy2 = NECK.y + dy0 * Math.cos(t0) - dz0 * Math.sin(t0); hz = NECK.z + dy0 * Math.sin(t0) + dz0 * Math.cos(t0) + q.thrust * 0.6 * sm(0.14, 0.26, HEAD.z); }
        const dy = y - hy2, dz = z - hz; y = hy2 + dy * Math.cos(th) - dz * Math.sin(th); z = hz + dy * Math.sin(th) + dz * Math.cos(th);   // (the lower jaw swings DOWN about the hinge: it was turned the other way, up through the snout, which read as the snout rising over the eyes)
      }
      // -- the legs: they hang from the hip and swing a little with the body; with the tuck they fold up under the belly: the thigh comes back and up, the shin folds forward at the knee, the foot curls
      if (hip > 0.001) {
        const swing = 0.35 * q.thrust + 0.4 * q.pitch - 0.25 * stroke + 0.05 * Math.sin(time * 3 + side), hipZ = HIP.z;
        if (ank > 0.001) { const fk = 1 - 0.5 * tuck, a = ank; y += (ANKLE.y + (y - ANKLE.y) * fk - y) * a; z += (ANKLE.z + (z - ANKLE.z) * fk - z) * a; }   // (a foot half as long while he flies his circle)
        let dy = y - HIP.y, dz = z - hipZ;
        if (knee > 0.001) { const ky = KNEE.y - HIP.y, kz = KNEE.z - hipZ, sy = dy - ky, sz = dz - kz, tk = (0.2 + 1.35 * tuck) * knee; dy = ky + sy * Math.cos(tk) - sz * Math.sin(tk); dz = kz + sy * Math.sin(tk) + sz * Math.cos(tk); }
        if (ank > 0.001) { const ay = ANKLE.y - HIP.y, az = ANKLE.z - hipZ, sy = dy - ay, sz = dz - az, ta = -(0.04 + 0.1 * tuck) * ank; dy = ay + sy * Math.cos(ta) - sz * Math.sin(ta); dz = az + sy * Math.sin(ta) + sz * Math.cos(ta); }
        const th = -swing * 0.4 + 0.25 * tuck;   // (positive: the foot goes back and up)
        const ny = dy * Math.cos(th) - dz * Math.sin(th) * -1, nz = dz * Math.cos(th) + dy * Math.sin(th);
        y = HIP.y + ny; z = hipZ + nz; x += side * 0.01 * hip * Math.sin(time * 2.6 + side * 1.1) + side * 0.018 * tuck * hip;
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
  for (const { m, w } of p.meshes) { const pa = m.geometry.attributes.position; for (let k = 0; k < pa.count; k++) { if (w[k * 8 + 4] > 0.5 && Math.abs(pa.getX(k)) < 0.06) { const z = pa.getZ(k); if (z > bz) { bz = z; best = [pa.getX(k), pa.getY(k), z]; } } } }
  if (!best) return [0.5, 0.5];
  const v = new p.T.Vector3(best[0], best[1] + 0.006, best[2]); p.root.updateMatrixWorld(true); p.model.updateMatrixWorld(true);
  const wv = p.model.localToWorld(v); wv.project(p.camera);
  return [wv.x * 0.5 + 0.5, -wv.y * 0.5 + 0.5];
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
  { const col = _el === 'ice' || _el === 'frost' ? 0x2c5a82 : _el === 'shock' ? 0x9aa6ab : 0x7a1d0b; for (const mt of eyeMats) mt.color.setHex(col); }   // (red for fire, blue for frost, white for shock)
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
