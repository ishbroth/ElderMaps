// The game-style city (a trial, /citytrial.html): the real streets and footprints of one square drawn live, at the viewing angle of the paintings
// (the ground seen straight down, everything standing up leaning up the screen), with people, carts, trees, banners and water that move.
import * as THREE from 'three';
import { WALK_SHEETS } from '../lib/walkSheets';
import { Batch, hash, newKit, raise, type Bldg, type P } from './build';

const BASE = import.meta.env.BASE_URL, DIR = 'us-ca-san-diego-downtown';
const LEAN = 0.85, SIDE = 0.16;            // how far up and across the screen one metre of height goes
const PERSON = 3.2;                        // the one height of a grown person, everywhere (drawn a little large, as the rooms draw them)
const CAMZ = 2000;
interface City { size: P; bldg: Bldg[]; roads: { p: P[]; k: string }[]; parks: P[][]; water: P[][]; piers: { p: P[]; area: boolean }[]; rail: P[][]; trees: P[] }

const q = new URLSearchParams(location.search);
const note = document.getElementById('note') as HTMLDivElement;
const loader = new THREE.TextureLoader();
const load = async (url: string, repeat = true): Promise<THREE.Texture> => { const t = await loader.loadAsync(BASE + url); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const time = { value: 0 };

interface Painted { l: number; r: number; b: number; t: number; foot: number }
/** The test block of painted buildings (/citytrial.html?painted): each building is one painting set upright on its spot, like a piece on a
 * game board; four real towers painted from their own shapes, and six houses repeated over the other real lots. */
async function board(city: City, scene: THREE.Scene): Promise<void> {
  const dir = 'city3d/hlaalu/painted/', index = (await (await fetch(BASE + dir + 'index.json', { cache: 'no-cache' })).json()) as Record<string, Painted>;
  const mats = new Map(await Promise.all(Object.keys(index).map(async (n) => [n, new THREE.MeshBasicMaterial({ map: await load(`${dir}${n}.webp`, false), alphaTest: 0.5, side: THREE.DoubleSide })] as const)));
  const soft = document.createElement('canvas'); soft.width = soft.height = 64; const sg = soft.getContext('2d') as CanvasRenderingContext2D, fade = sg.createRadialGradient(32, 32, 8, 32, 32, 32);
  fade.addColorStop(0, 'rgba(20,12,4,0.55)'); fade.addColorStop(1, 'rgba(20,12,4,0)'); sg.fillStyle = fade; sg.fillRect(0, 0, 64, 64);
  const shade = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(soft), transparent: true, depthWrite: false });
  const place = (name: string, x: number, y: number, s: number): void => {
    const m = index[name], y0 = y + m.foot * s, g = new THREE.BufferGeometry();
    const at = (X: number, Y: number): number[] => { const z = (Y - y0) / LEAN + 0.3; return [X - SIDE * z, y0, z]; };
    const x0 = x + m.l * s, x1 = x + m.r * s, lo = y + m.b * s, hi = y + m.t * s;
    g.setAttribute('position', new THREE.Float32BufferAttribute([...at(x0, lo), ...at(x1, lo), ...at(x1, hi), ...at(x0, hi)], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
    scene.add(new THREE.Mesh(g, mats.get(name)!));
    const w = (x1 - x0) * 0.86, shadow = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.35, Math.min(w, 14) * 0.85), shade);
    shadow.position.set((x0 + x1) / 2 + 1.6, y0 + Math.min(w, 14) * 0.3, 0.16); scene.add(shadow);
  };
  city.bldg.forEach((b, i) => {
    const xs = b.p.map((p) => p[0]), ys = b.p.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    if (Math.abs(cx - 900) > 110 || Math.abs(cy - 1500) > 150) return;
    if (index[`tower-${i}`]) { place(`tower-${i}`, b.p.reduce((a, p) => a + p[0], 0) / b.p.length, b.p.reduce((a, p) => a + p[1], 0) / b.p.length, 1); return; }
    if ((x1 - x0) * (y1 - y0) < 30) return;
    const inside = (x: number, y: number): boolean => b.p.reduce((c, [ax, ay], k) => { const [bx, by] = b.p[(k + 1) % b.p.length]; return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !c : c; }, false);
    const cols = Math.max(1, Math.round((x1 - x0) / 13)), rows = Math.max(1, Math.round((y1 - y0) / 12)), cw = (x1 - x0) / cols, ch = (y1 - y0) / rows;
    for (let r = rows - 1; r >= 0; r--) for (let c = 0; c < cols; c++) {
      const x = x0 + (c + 0.5) * cw, y = y0 + (r + 0.5) * ch; if (cols * rows > 1 && !inside(x, y)) continue;
      const pick = hash(i * 7.3 + r * 3.1 + c), name = cw > 17 ? 'house-row' : ['house-cottage', 'house-twostorey', 'house-manor', 'house-stair', 'house-windtower', 'house-cottage', 'house-twostorey'][Math.floor(pick * 7)];
      const m = index[name]; place(name, x, y, Math.max(0.7, Math.min(1.15, cw / (m.r - m.l))));
    }
  });
}

async function main(): Promise<void> {
  const city = (await (await fetch(`${BASE}city3d/${DIR}.json`)).json()) as City;
  const [W, H] = city.size;
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x2a2118);
  scene.add(new THREE.HemisphereLight(0xfffaf0, 0xc0a88a, 3.1));
  const sun = new THREE.DirectionalLight(0xffe4bc, 2.0); sun.position.set(-260, 120, 300); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.6; scene.add(sun, sun.target);

  // ---- the art
  const hl = 'city3d/hlaalu/';
  const [stucco, roofing, flagstones, footing, waterMask, grass] = await Promise.all([load(hl + 'skin0.webp'), load(hl + 'skin1.webp'), load(hl + 'skin2.webp'), load(hl + 'skin3.webp'), load(`city3d/${DIR}-water.png`, false), load('ground/hlaalu/grass.webp')]);
  const atlas = await (async (): Promise<THREE.Texture> => {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d') as CanvasRenderingContext2D;
    await Promise.all(['ground', 'upper'].flatMap((row, j) => [0, 1, 2, 3].map(async (i) => { const im = (await load(`${hl}${row}${i}.webp`, false)).image as HTMLImageElement; g.drawImage(im, i * 512, j * 512, 512, 512); })));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  })();
  const mat = (map: THREE.Texture | null, colour = 0xffffff, extra: THREE.MeshLambertMaterialParameters = {}): THREE.MeshLambertMaterial => new THREE.MeshLambertMaterial({ map, color: colour, vertexColors: true, side: THREE.DoubleSide, ...extra });

  /** Breaks up the repeat of a ground texture: a second, much wider reading of it, turned, lightens and darkens the first. */
  const broken = <T extends THREE.Material>(m: T): T => { m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n float wide=texture2D(map,vMapUv.yx*.137+.31).g, wider=texture2D(map,vMapUv*.029).g; diffuseColor.rgb*=clamp(1.+(wide-texture2D(map,vec2(.5),9.).g)*.9+(wider-texture2D(map,vec2(.5),9.).g)*.8,.7,1.25);'); }; return m; };
  for (const t of [roofing, flagstones]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  // ---- the ground: paving, the parks' grass, the cobbled streets, the water
  const ground = (p: P[], z: number, every: number, batch = new Batch(), k = new THREE.Color(1, 1, 1)): Batch => {
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(p.map(([x, y]) => new THREE.Vector2(x, y)), [])) {
      const t = [p[a], p[b], p[c]]; if ((t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0]) < 0) t.reverse();
      batch.tri([t[0][0], t[0][1], z], [t[1][0], t[1][1], z], [t[2][0], t[2][1], z], [t[0][0] / every, t[0][1] / every], [t[1][0] / every, t[1][1] / every], [t[2][0] / every, t[2][1] / every], k);
    }
    return batch;
  };
  const flatMesh = (b: Batch, m: THREE.Material): void => { if (b.pos.length) scene.add(b.mesh(m, false)); };
  flatMesh(ground([[0, 0], [W, 0], [W, H], [0, H]], 0, 22), broken(q.has('painted') ? mat(roofing, 0xfff0d4, { emissive: 0xffe8c0, emissiveMap: roofing, emissiveIntensity: 0.3 }) : mat(roofing, 0xb4bcae, { emissive: 0xdde4d4, emissiveMap: roofing, emissiveIntensity: 0.14 })));
  const lawns = new Batch(); for (const p of city.parks) if (p.length > 2) ground(p, 0.03, 16, lawns); flatMesh(lawns, mat(grass, 0xd8e0b0));
  const ROAD: Record<string, number> = { motorway: 18, trunk: 17, primary: 14, secondary: 12, tertiary: 11, residential: 9, unclassified: 9, living_street: 8, pedestrian: 7, service: 5, footway: 2.6, path: 2.6, cycleway: 2.6, steps: 2.6, track: 3 };
  const ribbon = (b: Batch, p: P[], w: number, z: number, every: number, k: THREE.Color): void => {
    const put = (t: P[]): void => b.tri([t[0][0], t[0][1], z], [t[1][0], t[1][1], z], [t[2][0], t[2][1], z], [t[0][0] / every, t[0][1] / every], [t[1][0] / every, t[1][1] / every], [t[2][0] / every, t[2][1] / every], k);
    for (let i = 0; i + 1 < p.length; i++) {
      const [x, y] = p[i], [u, v] = p[i + 1], len = Math.hypot(u - x, v - y); if (len < 0.1) continue;
      const nx = (-(v - y) / len) * w / 2, ny = ((u - x) / len) * w / 2;
      put([[x - nx, y - ny], [u - nx, v - ny], [u + nx, v + ny]]); put([[x - nx, y - ny], [u + nx, v + ny], [x + nx, y + ny]]);
    }
    for (const [x, y] of p) for (let a = 0; a < 8; a++) put([[x, y], [x + Math.cos((a * Math.PI) / 4) * w / 2, y + Math.sin((a * Math.PI) / 4) * w / 2], [x + Math.cos(((a + 1) * Math.PI) / 4) * w / 2, y + Math.sin(((a + 1) * Math.PI) / 4) * w / 2]]);
  };
  const kerb = new Batch(), lanes = new Batch(), street = new Batch(), white = new THREE.Color(1, 1, 1);
  for (const r of city.roads) { const w = ROAD[r.k]; if (!w) continue; if (w >= 5) { ribbon(kerb, r.p, w + 1.3, 0.05, 8, white); ribbon(street, r.p, w, 0.09 + w / 2000, 9, white); } else ribbon(lanes, r.p, w, 0.07, 6, white); }
  flatMesh(kerb, mat(footing, 0xb4aa98)); flatMesh(lanes, broken(mat(flagstones, 0xfff0d8, { emissive: 0xfff0d0, emissiveMap: flagstones, emissiveIntensity: 0.35 }))); flatMesh(street, broken(mat(flagstones, 0xf4ece0, { emissive: 0xe8e4dc, emissiveMap: flagstones, emissiveIntensity: 0.22 })));
  const tracks = new Batch(); for (const p of city.rail) ribbon(tracks, p, 0.8, 0.14, 4, white); flatMesh(tracks, mat(null, 0x52463a));
  // water, with slow moving swell and glints, only where the sea is
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.ShaderMaterial({
    transparent: true, uniforms: { mask: { value: waterMask }, time },
    vertexShader: 'varying vec2 u; varying vec2 w; void main(){ u=uv; w=(modelMatrix*vec4(position,1.)).xy; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D mask; uniform float time; varying vec2 u; varying vec2 w;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ float m=texture2D(mask,u).r; if(m<.5) discard;
        float swell=n(w*.022+vec2(time*.05,time*.03)), chop=n(w*vec2(.11,.28)+vec2(time*.35,-time*.22))+n(w*vec2(.17,.37)-vec2(time*.27,time*.3));
        vec3 c=mix(vec3(.07,.24,.33),vec3(.15,.41,.50),swell*.75+chop*.14); c+=vec3(.6,.75,.78)*smoothstep(1.42,1.75,chop)*.45;
        float shore=1.-texture2D(mask,u+vec2(.004*sin(time+w.y*.1),.004)).r*texture2D(mask,u-vec2(.004,.004)).r;
        gl_FragColor=vec4(mix(c,vec3(.85,.92,.9),shore*.45),1.); }`,
  }));
  sea.position.set(W / 2, H / 2, 0.2); scene.add(sea);
  const planks = new Batch(); for (const p of city.piers) if (p.area) ground(p.p, 0.5, 5, planks); else ribbon(planks, p.p, 5, 0.5, 5, white); flatMesh(planks, mat(flagstones, 0xc4ad8c));

  // ---- the buildings
  const BLOCK = 260, kits = new Map<string, ReturnType<typeof newKit>>();
  const afloat = (b: Bldg): boolean => b.t === 'ship' || /^(USS|HMS) /.test(b.n ?? '');   // (museum ships are ships, not houses)
  const painted = q.has('painted');
  city.bldg.forEach((b, i) => { if (painted || afloat(b)) return; const k = Math.floor(b.p[0][0] / BLOCK) + ':' + Math.floor(b.p[0][1] / BLOCK); raise(kits.get(k) ?? kits.set(k, newKit()).get(k)!, b, i * 1.37 + 1); });
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64; const cg = canvas.getContext('2d') as CanvasRenderingContext2D;
  for (let i = 0; i < 4; i++) { cg.fillStyle = i % 2 ? '#e8d9b4' : '#b0533c'; cg.fillRect(i * 16, 0, 16, 64); }
  const stripes = new THREE.CanvasTexture(canvas); stripes.wrapS = stripes.wrapT = THREE.RepeatWrapping; stripes.colorSpace = THREE.SRGBColorSpace;
  const smooth = ((): THREE.Texture => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d') as CanvasRenderingContext2D; g.filter = 'blur(5px)'; g.drawImage(stucco.image as HTMLImageElement, -12, -12, 152, 152); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const skin = { trim: mat(smooth, 0xfff6e4, { emissive: 0xfff0d8, emissiveMap: smooth, emissiveIntensity: 0.16 }), wall: mat(atlas, 0xffffff, { emissive: 0xffffff, emissiveMap: atlas, emissiveIntensity: 0.14 }), stucco: mat(stucco, 0xfff2dc, { emissive: 0xfff2dc, emissiveMap: stucco, emissiveIntensity: 0.1 }), roof: broken(mat(roofing, 0xfff4e0, { emissive: 0xffffff, emissiveMap: roofing, emissiveIntensity: 0.42 })), footing: mat(footing), wood: mat(null, 0x74513a), cloth: mat(stripes) };
  for (const kit of kits.values()) for (const [name, m] of Object.entries(skin)) { const batch = kit[name as keyof typeof kit]; if (batch.n) scene.add(batch.mesh(m)); }

  if (painted) await board(city, scene);

  // ---- trees that sway
  const leaf = new THREE.IcosahedronGeometry(1, 0), trunk = new THREE.CylinderGeometry(0.22, 0.34, 1, 5).rotateX(Math.PI / 2);
  const wind = (m: THREE.Material): THREE.Material => { m.onBeforeCompile = (s) => { s.uniforms.time = time; s.vertexShader = 'uniform float time;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n float ph=instanceMatrix[3].x*.21+instanceMatrix[3].y*.17; transformed.x+=sin(time*1.6+ph)*.09*(position.z+1.); transformed.y+=cos(time*1.2+ph)*.05*(position.z+1.);'); }; return m; };
  const spots: P[] = [...city.trees];
  for (const p of city.parks) { if (p.length < 3) continue; const xs = p.map((a) => a[0]), ys = p.map((a) => a[1]); const inside = (x: number, y: number): boolean => p.reduce((c, [ax, ay], i) => { const [bx, by] = p[(i + 1) % p.length]; return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !c : c; }, false); for (let y = Math.min(...ys); y < Math.max(...ys); y += 9) for (let x = Math.min(...xs); x < Math.max(...xs); x += 9) { const jx = x + hash(x * 3 + y) * 6, jy = y + hash(y * 5 + x) * 6; if (hash(x + y * 7) < 0.55 && inside(jx, jy)) spots.push([jx, jy]); } }
  const m4 = new THREE.Matrix4(), col = new THREE.Color(), GREENS = [0x6f8a3a, 0x7d9a44, 0x5c7a36, 0x8a9a4a, 0x66853f];
  const leaves = wind(new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true })) as THREE.MeshLambertMaterial, bark = new THREE.MeshLambertMaterial({ color: 0x5b4028 });
  const groves = new Map<string, P[]>(); for (const p of spots) { const k = Math.floor(p[0] / BLOCK) + ':' + Math.floor(p[1] / BLOCK); (groves.get(k) ?? groves.set(k, []).get(k)!).push(p); }
  for (const grove of groves.values()) {
    const canopy = new THREE.InstancedMesh(leaf, leaves, grove.length * 3), stems = new THREE.InstancedMesh(trunk, bark, grove.length);
    grove.forEach(([x, y], i) => {
      const r = 1.5 + hash(x + y) * 1.4;
      stems.setMatrixAt(i, m4.makeScale(1, 1, 3.2).setPosition(x, y, 1.6));
      [[0, 0, 0, 1], [r * 0.65, r * 0.2, -0.5, 0.72], [-r * 0.55, -r * 0.3, -0.2, 0.66]].forEach(([dx, dy, dz, s], j) => { canopy.setMatrixAt(i * 3 + j, m4.makeScale(r * s, r * s, r * s * 0.9).setPosition(x + dx, y + dy, 3.4 + r * 0.5 + dz)); canopy.setColorAt(i * 3 + j, col.setHex(GREENS[(i + j) % GREENS.length])); });
    });
    canopy.castShadow = stems.castShadow = true; canopy.computeBoundingSphere(); stems.computeBoundingSphere(); scene.add(canopy, stems);
  }

  // ---- banners that ripple on their poles, along the wider streets
  const cloth = new THREE.PlaneGeometry(2.4, 3.6, 10, 6).rotateX(Math.PI / 2).translate(1.3, 0, 0);
  const flag = (hex: number): THREE.ShaderMaterial => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { time, c: { value: new THREE.Color(hex) } },
    vertexShader: 'uniform float time; varying vec2 u; varying float s; void main(){ u=uv; vec3 p=position; vec4 w=instanceMatrix*vec4(p,1.); float k=u.x; s=sin(u.x*7.-time*5.+w.x); w.y+=s*.45*k; w.z+=sin(u.x*4.-time*3.)*.18*k; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: 'uniform vec3 c; varying vec2 u; varying float s; void main(){ if(u.y<abs(u.x-.5)*.0+ (u.x>.85? abs(u.y-.5)*0.:0.)) discard; vec3 k=c*(.82+.22*s*u.x); if(abs(u.y-.5)<.13&&abs(u.x-.5)<.2) k=vec3(.92,.78,.45); if(u.y<.08||u.y>.92) k=vec3(.85,.68,.3); gl_FragColor=vec4(k,1.); }' });
  const poles: P[] = [];
  for (const r of city.roads) { if (!/primary|secondary|tertiary|pedestrian/.test(r.k)) continue; let run = 20; for (let i = 0; i + 1 < r.p.length; i++) { const [x, y] = r.p[i], [u, v] = r.p[i + 1], len = Math.hypot(u - x, v - y); for (; run < len; run += 55) { const t = run / len, o = (ROAD[r.k] ?? 10) / 2 + 1; const p: P = [x + (u - x) * t - ((v - y) / len) * o, y + (v - y) * t + ((u - x) / len) * o]; if (!poles.some((a) => Math.hypot(a[0] - p[0], a[1] - p[1]) < 28)) poles.push(p); } run -= len; } }
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.2, 9, 5).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x4a3222 }), poles.length);
  const flags = [0x9b2f26, 0x2f5f7a, 0xb8792a].map((h) => new THREE.InstancedMesh(cloth, flag(h), poles.length));
  const count = [0, 0, 0];
  poles.forEach(([x, y], i) => { pole.setMatrixAt(i, m4.identity().setPosition(x, y, 4.5)); const c = i % 3; flags[c].setMatrixAt(count[c]++, m4.identity().setPosition(x, y, 7)); });
  flags.forEach((f, i) => { f.count = count[i]; f.frustumCulled = false; }); pole.castShadow = true; scene.add(pole, ...flags);

  // ---- everything that walks: flat figures standing upright in the city, hidden by whatever is in front of them
  interface Art { tex: THREE.Texture; n: number; h: number; w: number; cycle: number }
  const art = async (url: string, n: number, high: number, cycle: number): Promise<Art> => { const tex = await load(url, false); const im = tex.image as HTMLImageElement; return { tex, n, h: high, w: (high * (im.width / n)) / im.height, cycle }; };
  const people = await Promise.all(Object.keys(WALK_SHEETS).map((who) => art(`wards/small/${who}-walking.webp`, WALK_SHEETS[who].n, PERSON, WALK_SHEETS[who].cycle * PERSON)));
  const extra = { cart: await art('city3d/cart.webp', 1, 4.6, 0), vendor: await art('city3d/vendor.webp', 1, 4.2, 0), child: await art('city3d/child.webp', 1, 3.6, 0), dog: await art('city3d/dog.webp', 1, 1.6, 0), cat: await art('city3d/cat.webp', 1, 1.1, 0), stall: await art('city3d/stall.webp', 1, 6, 0) };
  // the streets joined where they share a point
  const key = (p: P): string => p[0].toFixed(0) + ',' + p[1].toFixed(0);
  const graph = (want: RegExp): { at: Map<string, P>; to: Map<string, string[]> } => { const at = new Map<string, P>(), to = new Map<string, string[]>(); for (const r of city.roads) if (want.test(r.k)) for (let i = 0; i + 1 < r.p.length; i++) { const a = key(r.p[i]), b = key(r.p[i + 1]); if (a === b) continue; at.set(a, r.p[i]); at.set(b, r.p[i + 1]); (to.get(a) ?? to.set(a, []).get(a)!).push(b); (to.get(b) ?? to.set(b, []).get(b)!).push(a); } return { at, to }; };
  const walkways = graph(/footway|pedestrian|path|residential|service|tertiary|secondary|living/), wheels = graph(/primary|secondary|tertiary|residential/);
  interface Mover { art: number; g: typeof walkways; from: string; to: string; t: number; speed: number; dist: number; face: number; off: number; hop: number }
  const arts: Art[] = [...people, extra.cart, extra.vendor, extra.child, extra.dog, extra.cat, extra.stall], N = people.length, movers: Mover[] = [];
  const add = (a: number, g: typeof walkways, speed: number, seed: number, off: number, hop = 0): Mover => { const ids = [...g.to.keys()], from = ids[Math.floor(hash(seed) * ids.length)]; const m = { art: a, g, from, to: g.to.get(from)![0], t: hash(seed + 2), speed, dist: hash(seed + 3) * 9, face: 1, off, hop }; movers.push(m); return m; };
  for (let i = 0; i < 700; i++) add(Math.floor(hash(i + 500) * N), walkways, 1.7 + hash(i) * 0.9, i + 1, (hash(i + 9) - 0.5) * 4);
  for (let i = 0; i < 45; i++) add(N, wheels, 4.2 + hash(i) * 1.5, i + 700, 2.4);
  for (let i = 0; i < 45; i++) add(N + 1, walkways, 1.1, i + 900, 2, 0.06);
  for (let i = 0; i < 40; i++) add(N + 2, walkways, 3.2, i + 1100, 1, 0.45);
  for (let i = 0; i < 14; i++) { const cat = add(N + 4, walkways, 7, i + 1300, 0.5, 0.25); movers.push({ ...cat, art: N + 3, t: Math.max(0, cat.t - 0.02), dist: 3, speed: 7, hop: 0.3 }); }
  // stalls stand still, on the plazas and beside the walking streets
  const stalls: P[] = []; for (const r of city.roads) if (/pedestrian|living_street|footway/.test(r.k)) for (let i = 0; i < r.p.length; i += 3) { const p = r.p[i]; if (!stalls.some((s) => Math.hypot(s[0] - p[0], s[1] - p[1]) < 16)) stalls.push([p[0] + 3, p[1] + 3]); }
  for (const p of stalls.filter((_, i) => i % 3 === 0).slice(0, 260)) movers.push({ art: N + 5, g: walkways, from: '', to: '', t: 0, speed: 0, dist: 0, face: hash(p[0]) < 0.5 ? 1 : -1, off: 0, hop: 0 }), walkways.at.set(key(p), p), (movers[movers.length - 1].from = movers[movers.length - 1].to = key(p));
  const layers = arts.map((a, i) => {
    const most = movers.filter((m) => m.art === i).length || 1, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(most * 12), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(most * 8), 2).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(Array.from({ length: most }, (_, k) => [k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3]).flat());
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: a.tex, alphaTest: 0.4, side: THREE.DoubleSide, color: 0xfff4e4 })); mesh.frustumCulled = false; scene.add(mesh); return mesh;
  });
  const view = { x: 0, y: 0, w: 0, h: 0 };
  const BIN = 60, bins = new Map<typeof walkways, Map<string, string[]>>();
  for (const g of [walkways, wheels]) { const m = new Map<string, string[]>(); for (const id of g.to.keys()) { const p = g.at.get(id)!, k = Math.floor(p[0] / BIN) + ':' + Math.floor(p[1] / BIN); (m.get(k) ?? m.set(k, []).get(k)!).push(id); } bins.set(g, m); }
  let near = new Map<typeof walkways, string[]>(), seen = [1e9, 1e9, 0];
  /** Whoever is far out of sight is set down again on a street in sight, so there is always a town's worth of people here. */
  const gather = (): void => {
    if (Math.hypot(view.x - seen[0], view.y - seen[1]) < view.w * 0.25 && Math.abs(view.w - seen[2]) < seen[2] * 0.2) return;
    seen = [view.x, view.y, view.w];
    const rx = view.w / 2 + 50, ry = view.h / 2 + 50;
    near = new Map([...bins].map(([g, m]) => { const ids: string[] = []; for (let i = Math.floor((view.x - rx) / BIN); i <= Math.floor((view.x + rx) / BIN); i++) for (let j = Math.floor((view.y - ry) / BIN); j <= Math.floor((view.y + ry) / BIN); j++) ids.push(...(m.get(i + ':' + j) ?? [])); return [g, ids]; }));
    for (const v of movers) {
      if (!v.speed) continue;
      const p = v.g.at.get(v.from)!; if (Math.abs(p[0] - view.x) < rx && Math.abs(p[1] - view.y) < ry) continue;
      const ids = near.get(v.g)!; if (!ids.length) continue;
      v.from = ids[Math.floor(Math.random() * ids.length)]; v.to = v.g.to.get(v.from)![0]; v.t = Math.random();
    }
  };
  const used = new Array<number>(arts.length);
  const walk = (dt: number): void => {
    used.fill(0); gather();
    for (const m of movers) {
      const a = m.g.at.get(m.from)!; let b = m.g.at.get(m.to)!;
      let x = a[0], y = a[1];
      if (m.speed) {
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; m.t += (m.speed * dt) / len; m.dist += m.speed * dt;
        if (m.t >= 1) { const next = m.g.to.get(m.to)!.filter((n) => n !== m.from); const pick = next.length ? next[Math.floor(Math.random() * next.length)] : m.from; m.from = m.to; m.to = pick; m.t = 0; continue; }
        const dx = (b[0] - a[0]) / len, dy = (b[1] - a[1]) / len; if (Math.abs(dx) > 0.25) m.face = dx < 0 ? -1 : 1;
        x = a[0] + (b[0] - a[0]) * m.t - dy * m.off; y = a[1] + (b[1] - a[1]) * m.t + dx * m.off;
      }
      const s = arts[m.art], i = used[m.art]++, f = s.cycle ? Math.floor((m.dist / s.cycle) * s.n) % s.n : 0;
      const bob = m.hop ? Math.abs(Math.sin(m.dist * 2.2)) * m.hop : m.speed && !s.cycle ? Math.abs(Math.sin(m.dist * 3)) * 0.08 : 0;
      const z0 = (0.2 + bob) / LEAN, z1 = z0 + s.h / LEAN, x0 = x - (s.w / 2) * m.face, x1 = x + (s.w / 2) * m.face, lean = SIDE * (s.h / LEAN);   // (the shear would tip a figure sideways: its head is set back over its feet)
      const g = layers[m.art].geometry, pos = g.attributes.position.array as Float32Array, uv = g.attributes.uv.array as Float32Array;
      pos.set([x0, y, z0, x1, y, z0, x1 - lean, y, z1, x0 - lean, y, z1], i * 12);
      uv.set([f / s.n, 0, (f + 1) / s.n, 0, (f + 1) / s.n, 1, f / s.n, 1], i * 8);
    }
    layers.forEach((l, i) => { l.geometry.setDrawRange(0, used[i] * 6); l.geometry.attributes.position.needsUpdate = true; l.geometry.attributes.uv.needsUpdate = true; });
  };

  // ---- ships: the museum ships lie at their real moorings, others sail slow rounds of the bay
  const VIEWS: [string, boolean][] = [['e', false], ['se', false], ['s', false], ['se', true], ['e', true], ['ne', true], ['n', false], ['ne', false]];
  const hulls = new Map(await Promise.all(['e', 'se', 's', 'ne', 'n'].map(async (v) => [v, await load(`ships/galleon-${v}.webp`, false)] as const)));
  interface Ship { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; long: number; at: (t: number) => [number, number, number] }
  const ship = (long: number, at: Ship['at']): Ship => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(8), 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: hulls.get('e'), alphaTest: 0.4, side: THREE.DoubleSide, color: 0xfff4e4 })); mesh.frustumCulled = false; scene.add(mesh); return { mesh, long, at };
  };
  const ships: Ship[] = city.bldg.filter(afloat).map((b) => {
    const x = b.p.reduce((a, p) => a + p[0], 0) / b.p.length, y = b.p.reduce((a, p) => a + p[1], 0) / b.p.length;
    let far: P = [1, 0], best = 0; for (const a of b.p) for (const c of b.p) { const d = Math.hypot(c[0] - a[0], c[1] - a[1]); if (d > best) { best = d; far = [c[0] - a[0], c[1] - a[1]]; } }
    const way = Math.atan2(far[1], far[0]);
    return ship(Math.min(110, Math.max(34, best)), () => [x, y, way]);
  });
  // (the rounds are kept to the open water of this square: west of the quays, clear of the long pier)
  for (const [ox, oy, rx, ry, pace, start] of [[120, 1420, 70, 420, 0.016, 0], [130, 1400, 75, 400, 0.016, 3.1], [105, 420, 60, 250, 0.022, 1.4]]) ships.push(ship(58, (t) => { const a = start + t * pace; return [ox + Math.cos(a) * rx, oy + Math.sin(a) * ry, Math.atan2(Math.cos(a) * ry, -Math.sin(a) * rx)]; }));
  const sail = (t: number): void => ships.forEach((s, i) => {
    const [x, y, way] = s.at(t), [view, turned] = VIEWS[((Math.round(-way / (Math.PI / 4)) % 8) + 8) % 8], tex = hulls.get(view)!, im = tex.image as HTMLImageElement;
    s.mesh.material.map = tex;
    const w = s.long, h = (w * im.height) / hulls.get('e')!.image.width, wide = (w * im.width) / hulls.get('e')!.image.width, roll = Math.sin(t * 1.3 + i * 4);
    const base = y - h * 0.16, z0 = (0.4 + roll * 0.25) / LEAN, z1 = z0 + h / LEAN, lean = SIDE * (h / LEAN), tip = roll * 0.012 * wide;
    (s.mesh.geometry.attributes.position.array as Float32Array).set([x - wide / 2, base, z0, x + wide / 2, base, z0, x + wide / 2 - lean + tip, base, z1, x - wide / 2 - lean + tip, base, z1]);
    const [u0, u1] = turned ? [1, 0] : [0, 1];
    (s.mesh.geometry.attributes.uv.array as Float32Array).set([u0, 0, u1, 0, u1, 1, u0, 1]);
    s.mesh.geometry.attributes.position.needsUpdate = s.mesh.geometry.attributes.uv.needsUpdate = true;
  });

  // ---- the view: straight down, with height leaning up the screen; drag to move, pinch or wheel to come closer
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 4000);
  let cx = Number(q.get('x') ?? (painted ? 900 : W * 0.45)), cy = Number(q.get('y') ?? (painted ? 1500 : H * 0.5)), mpp = Number(q.get('mpp') ?? 0.24);   // (metres of ground per screen point)
  let shadowAt = [1e9, 1e9, 0];
  const place = (): void => {
    mpp = Math.max(0.08, Math.min(2.2, mpp)); cx = Math.max(0, Math.min(W, cx)); cy = Math.max(0, Math.min(H, cy));
    const hw = (innerWidth * mpp) / 2, hh = (innerHeight * mpp) / 2;
    camera.left = -hw; camera.right = hw; camera.top = hh; camera.bottom = -hh; camera.position.set(cx, cy, CAMZ); camera.updateProjectionMatrix();
    // shear: seen from the camera, a point z metres up is shifted by SIDE*z across and LEAN*z up
    camera.projectionMatrix.multiply(new THREE.Matrix4().set(1, 0, SIDE, SIDE * CAMZ, 0, 1, LEAN, LEAN * CAMZ, 0, 0, 1, 0, 0, 0, 0, 1));
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    const reach = Math.min(1500, Math.max(hw, hh) * 1.3 + 60);
    if (Math.hypot(cx - shadowAt[0], cy - shadowAt[1]) > reach * 0.25 || Math.abs(reach - shadowAt[2]) > shadowAt[2] * 0.25) {
      shadowAt = [cx, cy, reach]; sun.target.position.set(cx, cy, 0); sun.position.set(cx - 560, cy - 330, 720);
      Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 10, far: 2600 }); sun.shadow.camera.updateProjectionMatrix();
    }
  };
  const fingers = new Map<number, [number, number]>(), el = renderer.domElement;
  el.addEventListener('pointerdown', (e) => { fingers.set(e.pointerId, [e.clientX, e.clientY]); el.setPointerCapture(e.pointerId); });
  const up = (e: PointerEvent): void => void fingers.delete(e.pointerId);
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('pointermove', (e) => {
    const was = fingers.get(e.pointerId); if (!was) return;
    if (fingers.size === 1) { cx -= (e.clientX - was[0]) * mpp; cy += (e.clientY - was[1]) * mpp; }
    else { const o = [...fingers].find(([id]) => id !== e.pointerId)![1], a = Math.hypot(was[0] - o[0], was[1] - o[1]), b = Math.hypot(e.clientX - o[0], e.clientY - o[1]); if (a > 10 && b > 10) mpp *= a / b; }
    fingers.set(e.pointerId, [e.clientX, e.clientY]); place();
  });
  el.addEventListener('wheel', (e) => { mpp *= Math.exp(e.deltaY * 0.0012); place(); }, { passive: true });
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); place(); });
  place();
  note.textContent = 'Downtown San Diego, live city trial. Drag to move, pinch to zoom.';
  let last = performance.now(), frames = 0;
  renderer.setAnimationLoop((now: number) => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now; time.value += dt; view.x = cx; view.y = cy; view.w = innerWidth * mpp; view.h = innerHeight * mpp; walk(dt); sail(time.value);
    renderer.render(scene, camera);
    if (++frames === 3) (window as unknown as { __city: object }).__city = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, cityMB: Math.round(Batch.bytes / 1e6), textures: renderer.info.memory.textures };
  });
}
void main().catch((e: unknown) => { note.textContent = 'The city would not load: ' + String(e); console.error(e); });
