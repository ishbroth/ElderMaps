// The fire of the gate of Oblivion, drawn on a 2D canvas: churning molten fire inside (noise carried round a slow vortex and warped by itself, then coloured as hot metal),
// flames licking up from the rim (hundreds of small hot sprites that rise, flicker and cool), and flexible fingers of electric fire reaching from the sides.

const PERM = new Uint8Array(512);
{
  let s = 1234567;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const a = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  for (let i = 0; i < 512; i++) PERM[i] = a[i & 255];
}
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
/** Smooth value noise, 0 to 1. */
export function noise(x: number, y: number): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const X = xi & 255, Y = yi & 255;
  const aa = PERM[PERM[X] + Y], ab = PERM[PERM[X] + Y + 1], ba = PERM[PERM[X + 1] + Y], bb = PERM[PERM[X + 1] + Y + 1];
  const u = fade(xf), v = fade(yf);
  const l1 = aa + (ba - aa) * u, l2 = ab + (bb - ab) * u;
  return (l1 + (l2 - l1) * v) / 255;
}
const fbm = (x: number, y: number): number => noise(x, y) * 0.5 + noise(x * 2.03 + 5.2, y * 2.03 + 1.3) * 0.25 + noise(x * 4.1 + 9.1, y * 4.1 + 3.7) * 0.15 + noise(x * 8.3 + 2.9, y * 8.3 + 7.7) * 0.1;

/** Hot metal: black, deep red, red, orange, yellow, white. */
const PAL = new Uint8ClampedArray(256 * 3);
{
  const stops: [number, number, number, number][] = [[0, 12, 0, 0], [0.18, 70, 4, 0], [0.38, 170, 20, 0], [0.58, 245, 90, 8], [0.78, 255, 175, 40], [0.92, 255, 235, 150], [1, 255, 255, 235]];
  for (let i = 0; i < 256; i++) {
    const v = i / 255; let k = 0;
    while (k < stops.length - 2 && v > stops[k + 1][0]) k++;
    const [p0, r0, g0, b0] = stops[k], [p1, r1, g1, b1] = stops[k + 1];
    const f = Math.min(1, Math.max(0, (v - p0) / (p1 - p0)));
    PAL[i * 3] = r0 + (r1 - r0) * f; PAL[i * 3 + 1] = g0 + (g1 - g0) * f; PAL[i * 3 + 2] = b0 + (b1 - b0) * f;
  }
}

export type FireFx = {
  /** The churning fire inside the gate, filling the ellipse (A, B) about (cx, cy). The caller clips to the gate's edge. */
  interior: (g: CanvasRenderingContext2D, cx: number, cy: number, A: number, B: number, t: number, alpha: number) => void;
  /** Lets the flames at the rim leap (emit) and draws all that are alive. `rate` 0 emits none. */
  flames: (g: CanvasRenderingContext2D, cx: number, cy: number, A: number, B: number, t: number, dt: number, rate: number, alpha: number) => void;
  /** Fingers of electric fire reaching out of the gate's sides. `grow` is 0 to 1 (how far they have reached). */
  fingers: (g: CanvasRenderingContext2D, cx: number, cy: number, A: number, B: number, W: number, t: number, grow: number, alpha: number) => void;
  alive: () => number;
};

export function createFire(): FireFx {
  // ---- the inside
  const buf = document.createElement('canvas');
  const bg = buf.getContext('2d') as CanvasRenderingContext2D;
  const interior: FireFx['interior'] = (g, cx, cy, A, B, t, alpha) => {
    const w = 110, h = Math.max(40, Math.min(170, Math.round((w * B) / Math.max(A, 1))));
    if (buf.width !== w || buf.height !== h) { buf.width = w; buf.height = h; }
    const img = bg.createImageData(w, h);
    const d = img.data;
    const ts = t * 0.001;
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const u = (i / (w - 1) - 0.5) * 2, v = (j / (h - 1) - 0.5) * 2;
        const r = Math.hypot(u, v);
        // a vortex: the middle turns faster than the rim
        const th = Math.atan2(v, u) + ts * (1.1 - Math.min(1, r) * 0.7) * 1.4;
        const sx = Math.cos(th) * r, sy = Math.sin(th) * r;
        // the fire climbs, and is bent by a second slower noise of its own (warping makes it boil rather than slide)
        const qx = fbm(sx * 1.5 + 3.1, sy * 1.5 - ts * 0.55);
        const qy = fbm(sx * 1.5 + 7.7, sy * 1.5 - ts * 0.4 + 2.2);
        const n = fbm(sx * 2.1 + qx * 2.6, sy * 2.1 + qy * 2.6 - ts * 1.1);
        let heat = (n - 0.36) * 2.9;                      // contrast: dark crust and bright seams
        heat += (1 - Math.min(1, r)) * 0.3 - 0.22;        // a little hotter at the heart
        heat += Math.pow(Math.max(0, qx - 0.55), 2) * 3.5; // the odd bright boil
        heat = heat < 0 ? 0 : heat > 1 ? 1 : heat;
        const idx = Math.floor(heat * 255) * 3, o = (j * w + i) * 4;
        d[o] = PAL[idx]; d[o + 1] = PAL[idx + 1]; d[o + 2] = PAL[idx + 2]; d[o + 3] = 255;
      }
    }
    bg.putImageData(img, 0, 0);
    g.save();
    g.globalAlpha = alpha;
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(buf, cx - A * 1.02, cy - B * 1.02, A * 2.04, B * 2.04);
    g.restore();
  };

  // ---- the flames
  const SPRITES: HTMLCanvasElement[] = [];
  for (let k = 0; k < 14; k++) {
    const c = document.createElement('canvas'); c.width = c.height = 48;
    const x = c.getContext('2d') as CanvasRenderingContext2D;
    const f = k / 13;   // 0 fresh and white-yellow, 1 cooled to dull red
    const col = f < 0.35 ? [255, 235 - f * 150, 150 - f * 250] : f < 0.75 ? [255 - (f - 0.35) * 60, 150 - (f - 0.35) * 260, 20] : [200 - (f - 0.75) * 300, 40 - (f - 0.75) * 100, 0];
    const gr = x.createRadialGradient(24, 24, 0, 24, 24, 24);
    gr.addColorStop(0, `rgba(${col[0]},${col[1]},${Math.max(0, col[2])},0.95)`); gr.addColorStop(0.45, `rgba(${col[0]},${col[1] * 0.6},0,0.4)`); gr.addColorStop(1, 'rgba(120,10,0,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 48, 48);
    SPRITES.push(c);
  }
  type Flame = { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; seed: number };
  const live: Flame[] = [];
  const flames: FireFx['flames'] = (g, cx, cy, A, B, t, dt, rate, alpha) => {
    const step = Math.min(3, dt / 16.7);
    const want = Math.min(520 - live.length, Math.floor(rate * (Math.PI * (A + B)) * 0.07 * step + Math.random()));
    for (let i = 0; i < want; i++) {
      // more of them from the upper half, where flames climb
      const ang = Math.random() < 0.65 ? -Math.PI * (0.05 + Math.random() * 0.9) : Math.random() * Math.PI * 2;
      const wob = 1 + 0.02 * Math.sin(ang * 6 + t * 0.004);
      const x = cx + Math.cos(ang) * A * wob, y = cy + Math.sin(ang) * B * wob;
      live.push({ x, y, vx: Math.cos(ang) * (0.3 + Math.random() * 0.7), vy: Math.sin(ang) * 0.4 - (0.9 + Math.random() * 1.9), age: 0, life: 22 + Math.random() * 34, size: Math.max(5, Math.min(26, A * 0.2)) * (0.7 + Math.random() * 0.8), seed: Math.random() * 100 });
    }
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = live.length - 1; i >= 0; i--) {
      const f = live[i];
      f.age += step;
      if (f.age >= f.life) { live.splice(i, 1); continue; }
      const p = f.age / f.life;
      // a flame is shoved about by a moving air, and speeds up as it climbs
      f.vx += (noise(f.x * 0.018 + 4, f.y * 0.018 - t * 0.0016) - 0.5) * 0.5 * step;
      f.vy -= 0.02 * step;
      f.x += f.vx * step; f.y += f.vy * step;
      const s = f.size * (1 - p * 0.55) * (0.85 + 0.3 * Math.sin(f.seed + t * 0.02));
      g.globalAlpha = Math.min(1, alpha * (1 - p) * 1.4);
      g.drawImage(SPRITES[Math.min(13, Math.floor(p * 13))], f.x - s, f.y - s * 1.35, s * 2, s * 2.7);
    }
    g.restore();
  };

  // ---- the fingers of electric fire
  const fingerSeeds = Array.from({ length: 6 }, (_, i) => ({ side: i % 2 ? 1 : -1, yo: (Math.floor(i / 2) - 1) * 0.3,   /* three on each side, round the middle of the gate: not near its top or bottom */ len: 0.2 + Math.random() * 0.2, seed: Math.random() * 50, curl: (Math.random() - 0.5) * 0.9, thick: 0.8 + Math.random() * 0.7 }));
  const SEG = 16;
  const fingers: FireFx['fingers'] = (g, cx, cy, A, B, W, t, grow, alpha) => {
    if (grow <= 0.01 || alpha <= 0.01) return;
    g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.lineJoin = 'round';
    for (const f of fingerSeeds) {
      const yy = f.yo * B, k = Math.sqrt(Math.max(0, 1 - (yy / B) ** 2));
      let x = cx + f.side * A * k * 0.98, y = cy + yy;
      const total = f.len * W * grow, sl = total / SEG;
      // it leaves the gate level, leaning away from the middle line, then flexes: each joint turns a little, the turns travelling along it like a finger working
      let dir = f.yo * 0.55 - 0.1;
      const pts: [number, number][] = [[x, y]];
      for (let i = 0; i < SEG; i++) {
        const along = i / SEG;
        dir += (Math.sin(t * 0.0042 + f.seed + i * 0.5) * 0.2 + Math.sin(t * 0.0023 + f.seed * 1.7 + i * 0.28) * 0.14) * (0.35 + along) + f.curl * 0.055;
        x += f.side * Math.cos(dir) * sl; y += Math.sin(dir) * sl;
        // electric: the chain is knocked sideways by a fast crackle
        const j = (noise(i * 1.9 + f.seed, t * 0.03) - 0.5) * sl * 1.1 * (0.3 + along);
        pts.push([x - Math.sin(dir) * j * f.side, y + Math.cos(dir) * j]);
      }
      for (const [wm, col, aa] of [[4.2, '255,60,0', 0.16], [2.2, '255,140,20', 0.45], [0.9, '255,235,170', 0.95]] as const) {
        for (let i = 0; i < SEG; i++) {
          const taper = 1 - i / SEG;
          g.beginPath(); g.moveTo(pts[i][0], pts[i][1]); g.lineTo(pts[i + 1][0], pts[i + 1][1]);
          g.strokeStyle = `rgba(${col},${aa * alpha})`; g.lineWidth = Math.max(0.6, W * 0.0105 * f.thick * wm * (0.25 + taper * 0.75));
          g.stroke();
        }
      }
      // forks: short side-bolts that flicker
      for (const at of [5, 10]) {
        if (at >= SEG || Math.sin(t * 0.011 + f.seed * at) < -0.2) continue;
        let fx = pts[at][0], fy = pts[at][1], fd = dir + (at % 2 ? 0.7 : -0.7) + Math.sin(t * 0.006 + f.seed) * 0.3;
        g.beginPath(); g.moveTo(fx, fy);
        for (let q = 0; q < 4; q++) { fd += (Math.random() - 0.5) * 0.9; fx += f.side * Math.cos(fd) * sl * 0.9; fy += Math.sin(fd) * sl * 0.9; g.lineTo(fx, fy); }
        g.strokeStyle = `rgba(255,190,90,${0.6 * alpha})`; g.lineWidth = Math.max(0.6, W * 0.004); g.stroke();
      }
    }
    g.restore();
  };

  return { interior, flames, fingers, alive: () => live.length };
}
