// The twelfth dragon's hide, made in the shader from the rest pose (so it stays put on him as he moves): overlapping lizard scales over back, sides, neck, tail, legs and wing arms, finer toward the face,
// plates underneath, and bare, lighter, outstretched skin on the wings between the bones.
type THREE = typeof import('three');
const sm = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** How thick the body is at a point, measured straight inward along its normal: thin is wing membrane, thick is bone. */
function thickness(pos: ArrayLike<number>): (x: number, y: number, z: number, nx: number, ny: number, nz: number) => number {
  const C = 0.01, cells = new Map<string, number[]>(), memo = new Map<string, number>();
  for (let t = 0; t + 8 < pos.length; t += 9) {
    if (Math.abs(pos[t]) < 0.05) continue;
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
    zone[i * 3] = !thick ? 1 : wing > 0.01 && Math.abs(x) > 0.065 ? wing * sm(0.065, 0.09, Math.abs(x)) * (1 - sm(0.0085, 0.014, thick(x, y, z, rn[i * 3], rn[i * 3 + 1], rn[i * 3 + 2]))) : 0;
    zone[i * 3 + 1] = w[i * 5 + 4]; zone[i * 3 + 2] = wing;
  }
  geo.setAttribute('rest', new T.BufferAttribute(Float32Array.from(orig), 3)); geo.setAttribute('restN', new T.BufferAttribute(rn, 3)); geo.setAttribute('zone', new T.BufferAttribute(zone, 3));
}
export { thickness };

const PATTERN = /* glsl */ `
varying vec3 vRest; varying vec3 vRestN; varying vec3 vZone;
float hsh(vec2 p) { return fract(sin(dot(p, vec2(41.7, 289.3))) * 43758.5453); }
// one layer of overlapping scales: u runs toward the head, v across. x = height, y = shade (the shadow under the edge of the scale in front)
vec2 scales(vec2 uv, float s) {
  vec2 p = uv / s; float row = floor(p.x / 0.62);
  for (int k = 2; k >= -1; k--) {
    float r = row + float(k), off = mod(r, 2.0) * 0.5, col = floor(p.y - off + 0.5);
    vec2 d = vec2(p.x - (r + 0.5) * 0.62, p.y - off - col);
    float q = length(vec2(d.x * (d.x < 0.0 ? 1.0 : 1.35), d.y * 1.5)) / 0.74;   // (longer and rounded toward the tail)
    if (q < 1.0) {
      float keel = max(0.0, 1.0 - abs(d.y) * 7.0) * 0.18;
      return vec2((1.0 - q * q * 0.7) * 0.75 + keel - d.x * 0.35, (0.62 + 0.5 * smoothstep(1.0, 0.55, q) + keel) * (0.86 + 0.28 * hsh(vec2(r, col))));
    }
  }
  return vec2(0.0, 0.45);
}
vec2 wrapped(float s, vec3 w, float leg) {
  float along = mix(vRest.z, -vRest.y, leg);
  return scales(vec2(along, vRest.y + leg * vRest.z), s) * w.x + scales(vec2(along, vRest.x), s) * w.y + scales(vec2(vRest.y, vRest.x), s) * w.z;
}
`;

const COLOUR = /* glsl */ `
#include <map_fragment>
  vec3 nr = normalize(vRestN), wt = pow(abs(nr), vec3(5.0)); wt /= wt.x + wt.y + wt.z;
  float membrane = smoothstep(0.25, 0.75, vZone.x), leg = vZone.y, wing = vZone.z;
  float face = smoothstep(0.27, 0.41, vRest.z) * smoothstep(0.13, 0.17, vRest.y);
  float belly = smoothstep(-0.25, -0.65, nr.y) * smoothstep(0.07, 0.042, abs(vRest.x)) * (1.0 - leg) * (1.0 - wing) * (1.0 - face);
  vec2 sc = wrapped(0.026, wt, leg);
  sc = mix(sc, wrapped(0.015, wt, leg), clamp(max(leg, wing) + smoothstep(-0.25, -0.5, vRest.z), 0.0, 1.0));   // (smaller on the limbs and the far tail)
  sc = mix(sc, wrapped(0.0075, wt, 0.0), face);
  // the plates of the underside: broad curved bands, each lapping the next
  float band = fract((vRest.z + 0.35 * vRest.y) / 0.034 + vRest.x * vRest.x * 260.0);
  sc = mix(sc, vec2(0.35 + 0.65 * sin(band * 2.7), 0.45 + 0.75 * smoothstep(0.0, 0.3, band)), belly);
  float fade = 1.0 - smoothstep(0.004, 0.016, length(fwidth(vRest)));   // (too small to see: left smooth, no shimmer)
  float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
  vec3 hide = mix(diffuseColor.rgb, vec3(lum) * vec3(0.93, 0.96, 1.06), 0.78) * 0.66 + vec3(0.004, 0.005, 0.008);
  hide = mix(hide, vec3(lum) * vec3(1.35, 1.2, 1.0) + vec3(0.035, 0.03, 0.024), belly);
  hide *= mix(1.0, sc.y * 1.18, fade);
  float vein = abs(sin(vRest.x * 95.0 + sin(vRest.z * 70.0) * 1.8)) * abs(sin(vRest.z * 120.0 + sin(vRest.x * 55.0) * 2.0));
  vec3 skin = vec3(0.135, 0.108, 0.098) * (0.75 + lum * 3.2) * (0.86 + 0.22 * smoothstep(0.0, 0.22, vein) + 0.1 * hsh(floor(vRest.xz * 420.0)) * fade);
  diffuseColor.rgb = mix(hide, skin, membrane);
  float relief = sc.x * (1.0 - membrane) * fade * mix(mix(0.0042, 0.0022, max(leg, wing)), 0.0012, face) * 1.0;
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

export function wearHide(mat: import('three').MeshStandardMaterial): void {
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest; attribute vec3 restN; attribute vec3 zone; varying vec3 vRest; varying vec3 vRestN; varying vec3 vZone;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vRest = rest; vRestN = restN; vZone = zone;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + PATTERN).replace('#include <map_fragment>', COLOUR).replace('#include <normal_fragment_maps>', BUMP)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(0.55, 0.85, membrane);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += membrane * vec3(0.022, 0.014, 0.01);   // (light comes a little through the wing)');
  };
  mat.needsUpdate = true;
}
