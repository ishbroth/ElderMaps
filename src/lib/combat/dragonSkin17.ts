// The twelfth dragon's hide: paintings of him from the side, from above, from below, of his head and of one wing (public/combat/dragon3d/skin-*.webp: painted over straight-on views of this very
// model, _tools/paint-dragon-views.mjs), laid back on in the shader from the rest pose, so it stays put on him as he moves. Over it, the colouring of his kind: fire, frost or shock.
type THREE = typeof import('three');

/** Gives a mesh that wears the hide what the shader needs to know of each point. */
export function hideAttributes(T: THREE, geo: import('three').BufferGeometry, orig: Float32Array, w: Float32Array): void {
  const n = orig.length / 3, zone = new Float32Array(n * 3), rn = new Float32Array(n * 3), sum = new Map<string, number[]>(), key = (i: number): string => `${orig[i * 3].toFixed(4)},${orig[i * 3 + 1].toFixed(4)},${orig[i * 3 + 2].toFixed(4)}`;
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  for (let t = 0; t + 2 < n; t += 3) {
    a.fromArray(orig, t * 3); b.fromArray(orig, t * 3 + 3).sub(a); c.fromArray(orig, t * 3 + 6).sub(a); b.cross(c);
    for (let k = 0; k < 3; k++) { const s = sum.get(key(t + k)) ?? [0, 0, 0]; s[0] += b.x; s[1] += b.y; s[2] += b.z; sum.set(key(t + k), s); }
  }
  for (let i = 0; i < n; i++) {
    const s = sum.get(key(i)) ?? [0, 1, 0], len = Math.hypot(s[0], s[1], s[2]) || 1; if (Math.hypot(s[0], s[1], s[2]) > 1e-12) rn.set([s[0] / len, s[1] / len, s[2] / len], i * 3); else rn.set([orig[i * 3] < 0 ? -1 : 1, 0, 0], i * 3);   // (skin with two faces: they cancel, so it is read from the side)
    zone[i * 3 + 1] = w[i * 5 + 4]; zone[i * 3 + 2] = w[i * 5];
  }
  geo.setAttribute('rest', new T.BufferAttribute(Float32Array.from(orig), 3)); geo.setAttribute('restN', new T.BufferAttribute(rn, 3)); geo.setAttribute('zone', new T.BufferAttribute(zone, 3));
}

/** The three colourings over the same dark painting: the hue it is turned toward and how far, and the colour of the flecks scattered through it. */
export const TINTS = {
  shock: { tint: [0.8, 0.82, 0.87], tintMix: 0.93, speck: [0.78, 0.66, 0.2], gain: 0.62 },
  fire: { tint: [1.85, 0.66, 0.4], tintMix: 0.7, speck: [0.62, 0.09, 0.008], gain: 1 },
  frost: { tint: [0.66, 1.02, 1.55], tintMix: 0.72, speck: [0.22, 0.52, 0.82], gain: 1 },
};

/** Where each painting lies on the model (the same numbers as _tools/dragon-views/views.mjs): [start, length] across, then up. */
const PATTERN = /* glsl */ `
varying vec3 vRest; varying vec3 vRestN; varying vec3 vZone;
uniform sampler2D skinSide; uniform sampler2D skinTop; uniform sampler2D skinBelly; uniform sampler2D skinHead; uniform sampler2D skinWing;
uniform vec3 tint; uniform float tintMix; uniform vec3 speck; uniform float gain;
vec3 dpx, dpy;
vec3 lay(sampler2D map, vec2 p, vec2 gx, vec2 gy, vec2 from, vec2 size) { return textureGrad(map, (p - from) / size, gx / size, gy / size).rgb; }
float cell3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  #define H3(o) fract(sin(dot(i + o, vec3(41.7, 289.3, 97.1))) * 43758.5453)
  return mix(mix(mix(H3(vec3(0,0,0)), H3(vec3(1,0,0)), f.x), mix(H3(vec3(0,1,0)), H3(vec3(1,1,0)), f.x), f.y), mix(mix(H3(vec3(0,0,1)), H3(vec3(1,0,1)), f.x), mix(H3(vec3(0,1,1)), H3(vec3(1,1,1)), f.x), f.y), f.z); }
`;

const COLOUR = /* glsl */ `
#include <map_fragment>
  vec3 nr = normalize(vRestN);
  float leg = vZone.y, wing = vZone.z;
  float onWing = smoothstep(0.5, 0.85, wing) * smoothstep(0.055, 0.085, abs(vRest.x));
  dpx = dFdx(vRest); dpy = dFdy(vRest);
  float head = smoothstep(0.27, 0.33, vRest.z) * smoothstep(0.115, 0.15, vRest.y) * (1.0 - wing);
  vec3 paint = vec3(0.0);
  if (onWing < 0.99) {
    // from the side, from above and from below, each by how squarely the skin faced that way; the legs, and the head, are read from the side
    vec3 n4 = nr * nr; n4 *= n4;
    float ws = n4.x + 0.35 * n4.z, wt = step(0.0, nr.y) * (n4.y + 0.2 * n4.z) * (1.0 - leg) * (1.0 - 0.35 * head), wb = step(nr.y, 0.0) * (n4.y + 0.2 * n4.z) * (1.0 - leg) * (1.0 - 0.6 * head);
    ws += 0.02; float all = ws + wt + wb;
    vec2 sp = vRest.zy, sx = dpx.zy, sy = dpy.zy;
    vec3 side = head < 0.999 ? lay(skinSide, sp, sx, sy, vec2(-0.52, -0.277), vec2(1.06, 0.596)) : vec3(0.0);
    if (head > 0.001) side = mix(side, lay(skinHead, sp, sx, sy, vec2(0.255, 0.108), vec2(0.26, 0.194)), head);
    paint = side * ws;
    if (wt > 0.001) paint += lay(skinTop, vec2(vRest.z, vRest.x), dpx.zx, dpy.zx, vec2(-0.52, -0.2925), vec2(1.06, 0.585)) * wt;
    if (wb > 0.001) paint += lay(skinBelly, vec2(vRest.z, -vRest.x), vec2(dpx.z, -dpx.x), vec2(dpy.z, -dpy.x), vec2(-0.52, -0.2925), vec2(1.06, 0.585)) * wb;
    paint /= all;
  }
  if (onWing > 0.01) paint = mix(paint, lay(skinWing, vec2(abs(vRest.x), vRest.z), vec2(dpx.x * sign(vRest.x), dpx.z), vec2(dpy.x * sign(vRest.x), dpy.z), vec2(0.02, -0.265), vec2(0.54, 0.54)), onWing);
  float lum = dot(paint, vec3(0.299, 0.587, 0.114));
  vec3 hide = mix(paint, lum * tint, tintMix * (1.0 - 0.18 * onWing)) * 0.8 * gain;
  // flecks of his kind's colour: small, in loose drifts, and fewer on the wing
  float drift = smoothstep(0.52, 0.76, cell3(vRest * 34.0)), fleck = smoothstep(0.76, 0.87, cell3(vRest * 360.0)) * drift * (1.0 - 0.6 * onWing) * smoothstep(0.004, 0.05, lum);
  hide = mix(hide, speck * (0.35 + 2.4 * lum), fleck * 0.75);
  diffuseColor.rgb = hide;
  float relief = lum * mix(0.012, 0.0035, onWing);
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

/** The paintings. */
export async function loadHide(T: THREE, renderer: import('three').WebGLRenderer): Promise<Record<string, { value: import('three').Texture }>> {
  const loader = new T.TextureLoader(), one = async (n: string) => { const t = await loader.loadAsync(`${import.meta.env.BASE_URL}combat/dragon3d/skin-${n}.webp`); t.colorSpace = T.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return { value: t }; };
  const [skinSide, skinTop, skinBelly, skinHead, skinWing] = await Promise.all(['side', 'top', 'belly', 'head', 'wing'].map(one));
  return { skinSide, skinTop, skinBelly, skinHead, skinWing };
}

export function wearHide(mat: import('three').MeshStandardMaterial, maps: Record<string, { value: unknown }>): void {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, maps);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest; attribute vec3 restN; attribute vec3 zone; varying vec3 vRest; varying vec3 vRestN; varying vec3 vZone;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vRest = rest; vRestN = restN; vZone = zone;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + PATTERN).replace('#include <map_fragment>', COLOUR).replace('#include <normal_fragment_maps>', BUMP)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(0.7, 0.86, onWing);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance = hide * 0.06 + speck * fleck * 0.12 + onWing * vec3(0.01, 0.006, 0.004);   // (the flecks hold their colour in shadow; light comes a little through the wing)');
  };
  mat.needsUpdate = true;
}
