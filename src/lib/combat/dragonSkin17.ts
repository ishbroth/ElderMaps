// The twelfth dragon's hide, laid on in the shader from the rest pose (so it stays put on him as he moves), out of painted photo-real maps (public/combat/dragon3d/hide-*.webp): keeled scales over back,
// sides, neck, tail, legs and wing arms, smaller on the limbs and finer and finer to the face, lapped plates underneath, and bare, lighter, outstretched skin on the wings between the bones.
type THREE = typeof import('three');
const sm = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** How thick the body is at a point, measured straight inward along its normal: thin is wing membrane, thick is bone. */
function thickness(pos: ArrayLike<number>): (x: number, y: number, z: number, nx: number, ny: number, nz: number) => number {
  const C = 0.01, cells = new Map<string, number[]>(), memo = new Map<string, number>();
  for (let t = 0; t + 8 < pos.length; t += 9) {
    if (Math.abs(pos[t]) < 0.03) continue;
    const x0 = Math.min(pos[t], pos[t + 3], pos[t + 6]), x1 = Math.max(pos[t], pos[t + 3], pos[t + 6]), z0 = Math.min(pos[t + 2], pos[t + 5], pos[t + 8]), z1 = Math.max(pos[t + 2], pos[t + 5], pos[t + 8]);
    for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) for (let k = Math.floor(z0 / C); k <= Math.floor(z1 / C); k++) { const key = `${i},${k}`; let l = cells.get(key); if (!l) cells.set(key, (l = [])); l.push(t); }
  }
  return (x, y, z, nx, ny, nz) => {
    const id = `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`, have = memo.get(id); if (have !== undefined) return have;
    const dx = -nx, dy = -ny, dz = -nz, REACH = 0.035; let best = REACH;
    const seen = new Set<number>();
    for (let i = Math.floor((x + Math.min(0, dx * REACH)) / C); i <= Math.floor((x + Math.max(0, dx * REACH)) / C); i++) for (let k = Math.floor((z + Math.min(0, dz * REACH)) / C); k <= Math.floor((z + Math.max(0, dz * REACH)) / C); k++) for (const t of cells.get(`${i},${k}`) ?? []) {
      if (seen.has(t)) continue; seen.add(t);
      const ax = pos[t], ay = pos[t + 1], az = pos[t + 2], ux = pos[t + 3] - ax, uy = pos[t + 4] - ay, uz = pos[t + 5] - az, vx = pos[t + 6] - ax, vy = pos[t + 7] - ay, vz = pos[t + 8] - az;
      const px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, det = ux * px + uy * py + uz * pz; if (Math.abs(det) < 1e-12) continue;
      const sx = x - ax, sy = y - ay, sz = z - az, a = (sx * px + sy * py + sz * pz) / det; if (a < -0.02 || a > 1.02) continue;
      const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, b = (dx * qx + dy * qy + dz * qz) / det; if (b < -0.02 || a + b > 1.04) continue;
      const d = (vx * qx + vy * qy + vz * qz) / det; if (d > 0.0006 && d < best) best = d;
    }
    memo.set(id, best); return best;
  };
}

/** How thick a web may be and still be bare skin: thicker close to the body, where the membrane is rooted, so it runs right down to the flank. */
const nearRoot = (x: number): number => 0.024 - 0.0145 * sm(0.062, 0.095, Math.abs(x));

/** Gives a mesh that wears the hide what the shader needs to know of each point. `bare` marks a web that is all membrane. */
export function hideAttributes(T: THREE, geo: import('three').BufferGeometry, orig: Float32Array, w: Float32Array, thick: ReturnType<typeof thickness> | null): void {
  const n = orig.length / 3, zone = new Float32Array(n * 3), rn = new Float32Array(n * 3), sum = new Map<string, number[]>(), key = (i: number): string => `${orig[i * 3].toFixed(4)},${orig[i * 3 + 1].toFixed(4)},${orig[i * 3 + 2].toFixed(4)}`;
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  for (let t = 0; t + 2 < n; t += 3) {
    a.fromArray(orig, t * 3); b.fromArray(orig, t * 3 + 3).sub(a); c.fromArray(orig, t * 3 + 6).sub(a); b.cross(c);
    for (let k = 0; k < 3; k++) { const s = sum.get(key(t + k)) ?? [0, 0, 0]; s[0] += b.x; s[1] += b.y; s[2] += b.z; sum.set(key(t + k), s); }
  }
  for (let i = 0; i < n; i++) {
    const s = sum.get(key(i)) ?? [0, 1, 0], len = Math.hypot(s[0], s[1], s[2]) || 1; rn.set([s[0] / len, s[1] / len, s[2] / len], i * 3);
    const x = orig[i * 3], y = orig[i * 3 + 1], z = orig[i * 3 + 2], wing = w[i * 5];
    zone[i * 3] = !thick ? 1 : wing > 0.01 && Math.abs(x) > 0.04 ? sm(0.02, 0.25, wing) * sm(0.042, 0.056, Math.abs(x)) * (1 - sm(nearRoot(x), nearRoot(x) + 0.007, thick(x, y, z, rn[i * 3], rn[i * 3 + 1], rn[i * 3 + 2]))) : 0;
    zone[i * 3 + 1] = w[i * 5 + 4]; zone[i * 3 + 2] = wing;
  }
  if (thick) {
    const ids = new Map<string, number>(), at = new Int32Array(n); for (let i = 0; i < n; i++) { const k = key(i); let id = ids.get(k); if (id === undefined) { id = ids.size; ids.set(k, id); } at[i] = id; }
    let v = new Float32Array(ids.size); for (let i = 0; i < n; i++) v[at[i]] = zone[i * 3];
    for (let pass = 0; pass < 4; pass++) { const to = new Float32Array(ids.size), c = new Float32Array(ids.size); for (let t = 0; t + 2 < n; t += 3) for (let k = 0; k < 3; k++) { const m = (v[at[t]] + v[at[t + 1]] + v[at[t + 2]]) / 3; to[at[t + k]] += m; c[at[t + k]]++; } for (let i = 0; i < to.length; i++) to[i] = c[i] ? to[i] / c[i] : 0; v = to; }
    for (let i = 0; i < n; i++) if (Math.abs(orig[i * 3]) > 0.045) zone[i * 3] = Math.min(1, v[at[i]] * 1.35);
  }
  geo.setAttribute('rest', new T.BufferAttribute(Float32Array.from(orig), 3)); geo.setAttribute('restN', new T.BufferAttribute(rn, 3)); geo.setAttribute('zone', new T.BufferAttribute(zone, 3));
}
export { thickness };

/** THE TWO FACES OF A WING MATCH: what the front (the belly side) wears, scaled or bare, is drawn into a plan of the wing, and both faces read it from there. */
export function wingPlan(T: THREE, geo: import('three').BufferGeometry): import('three').DataTexture {
  const W = 512, H = 256, data = new Uint8Array(W * H * 4), rest = geo.attributes.rest.array, rn = geo.attributes.restN.array, zone = geo.attributes.zone.array;
  const gx = (x: number): number => ((x - PLAN.x0) / PLAN.w) * W, gz = (z: number): number => ((z - PLAN.z0) / PLAN.h) * H;
  for (let t = 0; t + 2 < rest.length / 3; t += 3) {
    if ((rn[t * 3 + 1] + rn[t * 3 + 4] + rn[t * 3 + 7]) / 3 > -0.2 || (zone[t * 3 + 2] + zone[t * 3 + 5] + zone[t * 3 + 8]) / 3 < 0.5) continue;   // (only the front face of the wings)
    const x = [0, 1, 2].map((k) => gx(rest[(t + k) * 3])), y = [0, 1, 2].map((k) => gz(rest[(t + k) * 3 + 2])), v = [0, 1, 2].map((k) => zone[(t + k) * 3]);
    const det = (y[1] - y[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y[0] - y[2]); if (Math.abs(det) < 1e-9) continue;
    for (let j = Math.max(0, Math.floor(Math.min(...y))); j <= Math.min(H - 1, Math.ceil(Math.max(...y))); j++) for (let i = Math.max(0, Math.floor(Math.min(...x))); i <= Math.min(W - 1, Math.ceil(Math.max(...x))); i++) {
      const a = ((y[1] - y[2]) * (i + 0.5 - x[2]) + (x[2] - x[1]) * (j + 0.5 - y[2])) / det, b = ((y[2] - y[0]) * (i + 0.5 - x[2]) + (x[0] - x[2]) * (j + 0.5 - y[2])) / det, c = 1 - a - b;
      if (a < -0.02 || b < -0.02 || c < -0.02) continue;
      const o = (j * W + i) * 4; data[o] = Math.round(255 * Math.max(0, Math.min(1, a * v[0] + b * v[1] + c * v[2]))); data[o + 1] = 255; data[o + 3] = 255;
    }
  }
  const tex = new T.DataTexture(data, W, H, T.RGBAFormat); tex.magFilter = tex.minFilter = T.LinearFilter; tex.needsUpdate = true;
  return tex;
}
const PLAN = { x0: -0.52, w: 1.04, z0: -0.27, h: 0.58 };

/** The three colourings, over the same scales: how far the hide is turned, to what, and how light. 0 = the charcoal of the shock dragon (as painted). */
export const TINTS = {
  shock: { hideMix: 0, hideTint: [1, 1, 1], hideGain: 1, hideLift: 0, skinTint: [1, 1, 1] },
  fire: { hideMix: 0.85, hideTint: [1.75, 0.6, 0.42], hideGain: 1.25, hideLift: 0.004, skinTint: [1.28, 0.78, 0.66] },
  frost: { hideMix: 0.85, hideTint: [0.93, 1.0, 1.08], hideGain: 2.7, hideLift: 0.055, skinTint: [1.12, 1.3, 1.45] },
};

/** WING FINGERS. The model's finger bones stop part of the way down the wing; each is carried on, thinning, through the membrane to its lower edge: scaled like the bone above it, and raised. Each line is
 *  [x, z] on the right wing seen from above, starting inside the model's own stub (the left wing mirrors it). To take them out again, set FINGER_BONES to false. */
const FINGER_BONES = true;
const FINGERS: [number, number][][] = [
  [[0.37, 0.11], [0.418, 0.043], [0.45, -0.028], [0.471, -0.09], [0.495, -0.155]],
  [[0.315, 0.135], [0.342, 0.075], [0.361, 0.0], [0.36, -0.08], [0.346, -0.16], [0.326, -0.243]],
  [[0.25, 0.14], [0.262, 0.085], [0.274, 0.02], [0.279, -0.065], [0.277, -0.155]],
  [[0.212, 0.14], [0.215, 0.085], [0.212, 0.0], [0.204, -0.09], [0.19, -0.19]],
];
const num = (v: number): string => v.toFixed(4);
const BONES = FINGERS.map((line) => {
  const len = line.slice(1).map((p, i) => Math.hypot(p[0] - line[i][0], p[1] - line[i][1])), all = len.reduce((a, b) => a + b, 0);
  let gone = 0;
  return line.slice(1).map((p, i) => { const s = `  b = max(b, fingerPart(q, vec2(${num(line[i][0])}, ${num(line[i][1])}), vec2(${num(p[0])}, ${num(p[1])}), ${num(gone / all)}, ${num((gone + len[i]) / all)}));\n`; gone += len[i]; return s; }).join('');
}).join('');

const PATTERN = /* glsl */ `
varying vec3 vRest; varying vec3 vRestN; varying vec3 vZone;
// how far up the round of a finger bone this point is (0 off it, 1 along its middle): u runs 0 at the stub to 1 at the edge, and the bone thins along it
float fingerPart(vec2 q, vec2 a, vec2 c, float ua, float uc) {
  vec2 d = c - a; float k = clamp(dot(q - a, d) / dot(d, d), 0.0, 1.0), u = mix(ua, uc, k), wide = mix(0.0078, 0.0014, u), off = length(q - a - d * k) / wide;
  return off < 1.0 ? sqrt(1.0 - off * off) : 0.0;
}
float fingerBones(vec2 q) {
  float b = 0.0;
${BONES}  return b;
}
uniform sampler2D wingFront; uniform float hideMix; uniform vec3 hideTint; uniform float hideGain; uniform float hideLift; uniform vec3 skinTint;
uniform sampler2D hideBack; uniform sampler2D hideFlank; uniform sampler2D hideFace; uniform sampler2D hideBelly; uniform sampler2D hideWeb;
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec4 h = fract(sin(vec4(dot(i, vec2(41.7, 289.3)), dot(i + vec2(1.0, 0.0), vec2(41.7, 289.3)), dot(i + vec2(0.0, 1.0), vec2(41.7, 289.3)), dot(i + vec2(1.0, 1.0), vec2(41.7, 289.3)))) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
// one map at one size, laid on from the sides that face it; "along" runs toward the head, so the scales' points lie back toward the tail. (Only the sides that count are read, and only
// the maps a point actually wears: this runs for every dot of him, every frame, on a phone.)
vec3 dpx, dpy;
float hideAt(sampler2D map, float tile, vec3 w, float leg) {
  float along = mix(vRest.z, -vRest.y, leg), ax = mix(dpx.z, -dpx.y, leg), ay = mix(dpy.z, -dpy.y, leg), sum = 0.0, total = 0.0;
  if (w.x > 0.12) { sum += w.x * textureGrad(map, vec2(vRest.y + leg * vRest.z, along) / tile, vec2(dpx.y + leg * dpx.z, ax) / tile, vec2(dpy.y + leg * dpy.z, ay) / tile).r; total += w.x; }
  if (w.y > 0.12) { sum += w.y * textureGrad(map, vec2(vRest.x, along) / tile, vec2(dpx.x, ax) / tile, vec2(dpy.x, ay) / tile).r; total += w.y; }
  if (w.z > 0.12) { sum += w.z * textureGrad(map, vRest.xy / tile, dpx.xy / tile, dpy.xy / tile).r; total += w.z; }
  return sum / max(total, 0.001);
}
`;

const COLOUR = /* glsl */ `
#include <map_fragment>
  vec3 nr = normalize(vRestN), wt = pow(abs(nr), vec3(6.0)); wt /= wt.x + wt.y + wt.z;
  float leg = vZone.y, wing = vZone.z, zoneX = vZone.x;
  float onWing = smoothstep(0.5, 0.85, wing) * smoothstep(0.055, 0.085, abs(vRest.x));
  { vec4 front = texture2D(wingFront, (vRest.xz - vec2(${PLAN.x0.toFixed(3)}, ${PLAN.z0.toFixed(3)})) / vec2(${PLAN.w.toFixed(3)}, ${PLAN.h.toFixed(3)}));
    if (front.g > 0.5) zoneX = mix(zoneX, front.r / front.g, onWing); }
  float membrane = smoothstep(0.25, 0.75, zoneX);
  float nearHead = smoothstep(0.2, 0.3, vRest.z) * smoothstep(0.07, 0.13, vRest.y) * (1.0 - wing);
  float face = smoothstep(0.31, 0.4, vRest.z) * smoothstep(0.13, 0.17, vRest.y);
  float belly = smoothstep(-0.25, -0.65, nr.y) * smoothstep(0.07, 0.042, abs(vRest.x)) * (1.0 - leg) * (1.0 - wing) * (1.0 - face);
  dpx = dFdx(vRest) * 1.2; dpy = dFdy(vRest) * 1.2;   // (read a little softer than the screen dot, so the scales do not sparkle as he moves)
  float spine = smoothstep(0.25, 0.7, nr.y) * smoothstep(0.075, 0.04, abs(vRest.x)) * (1.0 - leg) * (1.0 - wing) * (1.0 - face);
  float small = clamp(max(leg, wing) + smoothstep(-0.2, -0.45, vRest.z), 0.0, 1.0);
  // how much of each this point wears: belly plates, spine ridge, face, neck, then the flank scales in two sizes
  float kBelly = belly, kSpine = spine * (1.0 - kBelly), kFace = face * (1.0 - kBelly - kSpine), left = max(0.0, 1.0 - kBelly - kSpine - kFace);
  float kNeck = left * nearHead, kSmall = (left - kNeck) * small, kBig = left - kNeck - kSmall;
  float h = 0.5, web = 0.5;
  float bone = ${FINGER_BONES ? 'wing > 0.5 ? fingerBones(vec2(abs(vRest.x), vRest.z)) : 0.0' : '0.0'}, onBone = smoothstep(0.0, 0.45, bone);
  membrane *= 1.0 - onBone;
  if (membrane < 0.98) {
    h = 0.0;
    if (kBig > 0.02) h += kBig * hideAt(hideFlank, 0.25, wt, leg);
    if (kSmall > 0.02) h += kSmall * hideAt(hideFlank, 0.165, wt, leg);      // smaller on the limbs and the far tail
    if (kNeck > 0.02) h += kNeck * hideAt(hideFlank, 0.135, wt, 0.0);        // smaller again up the neck
    if (kFace > 0.02) h += kFace * hideAt(hideFace, 0.075, wt, 0.0);         // and fine on the face
    if (kSpine > 0.02) h += kSpine * textureGrad(hideBack, vec2(vRest.x, vRest.z) / 0.15 + vec2(0.5, 0.0), dpx.xz / 0.15, dpy.xz / 0.15).r;   // the ridged armour along the spine
    if (kBelly > 0.02) h += kBelly * textureGrad(hideBelly, vec2(vRest.x, vRest.z + 0.35 * vRest.y + vRest.x * vRest.x * 7.0) / 0.17, dpx.xz / 0.17, dpy.xz / 0.17).r;
  }
  if (membrane > 0.02) web = textureGrad(hideWeb, vRest.xz / 0.16, dpx.xz / 0.16, dpy.xz / 0.16).r;
  float lum = mix(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)), 0.075, onBone);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lum), onBone);
  vec3 hide = mix(diffuseColor.rgb, vec3(lum) * vec3(0.93, 0.96, 1.06), 0.82) * 0.66 + vec3(0.004, 0.005, 0.008);
  hide = mix(hide, vec3(lum) * vec3(1.35, 1.2, 1.0) + vec3(0.035, 0.03, 0.024), belly);
  float blotch = vnoise(vRest.xz * 38.0 + vRest.y * 23.0) * 0.86 + vnoise(vRest.zx * 120.0 - vRest.y * 70.0) * 0.14;   // (no two patches of him quite the same tone)
  hide *= (0.3 + 1.5 * smoothstep(0.12, 0.93, h)) * (0.78 + 0.44 * blotch);
  hide = mix(hide, hide * vec3(1.16, 0.98, 0.84), smoothstep(0.55, 0.8, vnoise(vRest.zy * 55.0 + 7.0)) * 0.7);        // (a little brown worn into the charcoal here and there)
  float vein = abs(sin(vRest.x * 95.0 + sin(vRest.z * 70.0) * 1.8)) * abs(sin(vRest.z * 120.0 + sin(vRest.x * 55.0) * 2.0));
  vec3 skin = vec3(0.135, 0.108, 0.098) * (0.75 + lum * 3.2) * (0.82 + 0.24 * smoothstep(0.0, 0.22, vein)) * (0.45 + 1.1 * web);
  // the wing's scaled parts are one tone on both faces, and the whole of him takes his colouring
  hide = mix(hide, hide * clamp(0.075 / max(lum, 0.02), 0.4, 2.0), onWing);
  hide = mix(hide, (vec3(dot(hide, vec3(0.299, 0.587, 0.114))) * hideGain + hideLift * (0.3 + h)) * hideTint, hideMix);
  diffuseColor.rgb = mix(hide, skin * skinTint, membrane);
  float relief = mix((h - 0.5) * mix(mix(0.0105, 0.007, max(leg, wing)), 0.0024, face), (web - 0.5) * 0.0016, membrane) * 0.55 + bone * 0.0032;
`;

const BUMP = /* glsl */ `
#include <normal_fragment_maps>
  {
    vec3 sp = -vViewPosition, sx = dFdx(sp), sy = dFdy(sp), r1 = cross(sy, normal), r2 = cross(normal, sx);
    float det = dot(sx, r1) * faceDirection;
    vec3 grad = sign(det) * (dFdx(relief) * r1 + dFdy(relief) * r2);
    normal = normalize(abs(det) * normal - grad);
  }
`;

/** The painted maps the hide is made of. */
export async function loadHide(T: THREE, renderer: import('three').WebGLRenderer): Promise<Record<string, { value: import('three').Texture }>> {
  const loader = new T.TextureLoader(), one = async (n: string) => { const t = await loader.loadAsync(`${import.meta.env.BASE_URL}combat/dragon3d/hide-${n}.webp`); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return { value: t }; };
  const [hideBack, hideFlank, hideFace, hideBelly, hideWeb] = await Promise.all(['back', 'flank', 'face', 'belly', 'web'].map(one));
  return { hideBack, hideFlank, hideFace, hideBelly, hideWeb };
}

export function wearHide(mat: import('three').MeshStandardMaterial, maps: Record<string, { value: unknown }>): void {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, maps);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest; attribute vec3 restN; attribute vec3 zone; varying vec3 vRest; varying vec3 vRestN; varying vec3 vZone;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vRest = rest; vRestN = restN; vZone = zone;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + PATTERN).replace('#include <map_fragment>', COLOUR).replace('#include <normal_fragment_maps>', BUMP)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(mix(0.84, 0.66, smoothstep(0.35, 0.8, h)), 0.86, membrane);   // (the crowns of the scales catch the light, softly)')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += membrane * vec3(0.022, 0.014, 0.01);   // (light comes a little through the wing)');
  };
  mat.needsUpdate = true;
}
