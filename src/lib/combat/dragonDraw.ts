// How the dragon is drawn: a gliding body whose wings flap on pivots (smoothly, then glide), a tilted head that comes close to bite, a turn and tail whip, a steady stream of fire or frost
// (down onto the city while it circles, and into the player's face when it attacks). Every move is a continuous blend, not a swap of pictures.

import type { CombatAssets } from './art';
import { ATTACK, type Enemy, type Game } from './engine';
import { drawSkyFlight } from './skyFlight';
import { drawRig, RIG } from './dragonRig';

const ease = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x));
const seg = (t: number, a: number, b: number): number => ease((t - a) / (b - a));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const hash = (n: number): number => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// ---- the rig: a glide picture cut into the left wing, the right wing and the body, so each wing can turn on its shoulder
interface Rig { w: number; h: number; left: HTMLCanvasElement; right: HTMLCanvasElement; body: HTMLCanvasElement }
const rigs = new WeakMap<HTMLImageElement, Rig>();
/** Where the shoulders are (as shares of the picture) and where the wings and the body are cut from each other. */
const SHOULDER = { lx: 0.37, rx: 0.6, y: 0.41 };
const CUT = { left: [0.4, 0.45] as const, right: [0.55, 0.6] as const, body: [0.3, 0.4, 0.58, 0.68] as const };

function layer(img: HTMLImageElement, stops: [number, number][]): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.drawImage(img, 0, 0);
  const mask = g.createLinearGradient(0, 0, c.width, 0);
  for (const [at, a] of stops) mask.addColorStop(at, `rgba(0,0,0,${a})`);
  g.globalCompositeOperation = 'destination-in'; g.fillStyle = mask; g.fillRect(0, 0, c.width, c.height);
  return c;
}
function rigOf(img: HTMLImageElement): Rig {
  let r = rigs.get(img);
  if (!r) {
    r = {
      w: img.naturalWidth, h: img.naturalHeight,
      left: layer(img, [[0, 1], [CUT.left[0], 1], [CUT.left[1], 0], [1, 0]]),
      right: layer(img, [[0, 0], [CUT.right[0], 0], [CUT.right[1], 1], [1, 1]]),
      body: layer(img, [[0, 0], [CUT.body[0], 0], [CUT.body[1], 1], [CUT.body[2], 1], [CUT.body[3], 0], [1, 0]]),
    };
    rigs.set(img, r);
  }
  return r;
}

/** How the wings beat: the glide angle, the size of the beat, where in the beat it is, and how late the beat reaches the wing tip (so the wing bends, the tip trailing the shoulder). */
interface Flap { glide: number; amp: number; phase: number; lag: number }
const STRIPS = 30;
/** One beat's shape: a strong down-stroke and a slower recovery, not a plain sine. */
const stroke = (p: number): number => Math.sin(p) + 0.22 * Math.sin(2 * p + 0.7);

/** A glide picture drawn with each wing as a chain of narrow strips (the shoulder end hardly turning, the tip turning most and a little late), so the wing bends as it beats. Bottom centre at the origin. */
function drawRigged(ctx: CanvasRenderingContext2D, img: HTMLImageElement, w: number, dh: number, flap: Flap, alpha: number) {
  const r = rigOf(img);
  ctx.save(); ctx.globalAlpha *= alpha;
  const f = w / r.w;
  const side = (cv: HTMLCanvasElement, px: number, sign: 1 | -1) => {
    // sign 1: the left wing (it reaches toward -x and turns clockwise to lift its tip); -1: the right wing
    const shoulderX = px * r.w, span = sign === 1 ? shoulderX : r.w - shoulderX, sw = span / STRIPS;
    let x = px * w - w / 2, y = SHOULDER.y * dh - dh;
    for (let i = 0; i < STRIPS; i++) {
      const sN = (i + 0.5) / STRIPS;
      const pp = flap.phase - flap.lag * sN, st = stroke(pp), vel = Math.cos(pp) + 0.44 * Math.cos(2 * pp + 0.7);   // (vel > 0: rising)
      const up = Math.max(0, Math.min(1, vel / 1.2)) * flap.amp / 0.5, hand = Math.max(0, (sN - 0.4) / 0.6);
      // cocked back: on the rise the hand folds in behind the arm (the tip drops and the wing shortens), on the fall it opens and sweeps through
      const ang = (flap.glide * (0.45 + 0.9 * sN) + flap.amp * st * (0.2 + 0.8 * sN) - 0.55 * up * hand * hand) * sign;
      const sx = sign === 1 ? shoulderX - (i + 1) * sw : shoulderX + i * sw;
      ctx.save();
      ctx.translate(x, y); ctx.rotate(ang);
      const dw = sw * f * (1 - 0.3 * Math.max(0, Math.min(1, vel / 1.2)) * (flap.amp / 0.5) * sN);
      // (a hair of overlap, so no seam shows between strips)
      if (sign === 1) ctx.drawImage(cv, sx, 0, sw + 2.5, r.h, -dw - 1.2, -SHOULDER.y * dh, dw + 2.4 * f + 0.8, dh);
      else ctx.drawImage(cv, sx, 0, sw + 2.5, r.h, -1.2, -SHOULDER.y * dh, dw + 2.4 * f + 0.8, dh);
      ctx.restore();
      const step = sign === 1 ? -dw : dw;
      x += Math.cos(ang) * step; y += Math.sin(ang) * step;
    }
  };
  side(r.left, SHOULDER.lx, 1); side(r.right, SHOULDER.rx, -1);
  ctx.drawImage(r.body, -w / 2, -dh, w, dh);
  ctx.restore();
}

// ---- the pictures of the dragon, brought to one colour and one contrast, so no pose looks lit or painted differently from the next
const evened = new WeakMap<object, HTMLImageElement[]>();
function stats(img: HTMLImageElement): { m: number[]; sd: number[] } | null {
  const w = Math.min(256, img.naturalWidth), h = Math.round(img.naturalHeight * (w / img.naturalWidth));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  g.drawImage(img, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data;
  const sum = [0, 0, 0], sq = [0, 0, 0]; let n = 0;
  for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 200) continue; n++; for (let k = 0; k < 3; k++) { sum[k] += d[i + k]; sq[k] += d[i + k] * d[i + k]; } }
  if (n < 50) return null;
  const m = sum.map((x) => x / n), sd = sq.map((x, k) => Math.sqrt(Math.max(1, x / n - m[k] * m[k])));
  return { m, sd };
}
/** The frames of the dragon (every body and close-up picture) matched to their common average colour and contrast. */
export function evenOut(sets: HTMLImageElement[][]): HTMLImageElement[][] {
  const key = sets[0];
  const have = evened.get(key);
  if (have) { let o = 0; return sets.map((x) => { const r = have.slice(o, o + x.length); o += x.length; return r; }); }
  const all = sets.flat();
  const st = all.map(stats);
  const ok = st.filter((x): x is { m: number[]; sd: number[] } => !!x);
  if (!ok.length) return sets;
  const tm = [0, 1, 2].map((k) => ok.reduce((a, x) => a + x.m[k], 0) / ok.length), ts = [0, 1, 2].map((k) => ok.reduce((a, x) => a + x.sd[k], 0) / ok.length);
  const out = all.map((img, i) => {
    const sti = st[i];
    if (!sti) return img;
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
    g.drawImage(img, 0, 0);
    const id = g.getImageData(0, 0, c.width, c.height), d = id.data;
    const gain = [0, 1, 2].map((k) => Math.min(1.3, Math.max(0.77, ts[k] / sti.sd[k])));
    for (let p = 0; p < d.length; p += 4) { if (d[p + 3] === 0) continue; for (let k = 0; k < 3; k++) { const v = (d[p + k] - sti.m[k]) * gain[k] + tm[k]; d[p + k] = v < 0 ? 0 : v > 255 ? 255 : v; } }
    g.putImageData(id, 0, 0);
    const cc = c as unknown as HTMLImageElement; // (a canvas draws like a picture; it is given the picture's size names)
    Object.defineProperty(cc, 'naturalWidth', { value: c.width }); Object.defineProperty(cc, 'naturalHeight', { value: c.height });
    return cc;
  });
  evened.set(key, out);
  let o = 0; return sets.map((x) => { const r = out.slice(o, o + x.length); o += x.length; return r; });
}

/** A value along a smooth curve through keyframes [time, value] (a monotone cubic: no overshoot, and the speed never drops to nothing between keys). */
function curve(keys: [number, number][], t: number): number {
  if (t <= keys[0][0]) return keys[0][1];
  const n = keys.length;
  if (t >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 0; while (t > keys[i + 1][0]) i++;
  const slope = (j: number) => (keys[j + 1][1] - keys[j][1]) / (keys[j + 1][0] - keys[j][0]);
  const tan = (j: number): number => {
    if (j === 0) return slope(0); if (j === n - 1) return slope(n - 2);
    const a = slope(j - 1), b = slope(j);
    return a * b <= 0 ? 0 : 2 / (1 / a + 1 / b);
  };
  const [t0, v0] = keys[i], [t1, v1] = keys[i + 1], h = t1 - t0, u = (t - t0) / h;
  const m0 = tan(i) * h, m1 = tan(i + 1) * h;
  const u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * v0 + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * v1 + (u3 - u2) * m1;
}

// ---- the colours of the flames
const mix = (a: number[], b: number[], t: number): number[] => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const FIRE = [[255, 240, 180], [255, 185, 60], [255, 105, 20], [150, 35, 8]];
const ICE = [[255, 255, 255], [205, 240, 255], [115, 195, 255], [40, 100, 215]];
const SHOCK = [[255, 255, 250], [255, 252, 218], [255, 240, 165], [205, 188, 112]];   // (pale yellow-white)
/** One stroke of lightning from (x0, y0) to (x1, y1): a jagged white-hot channel that forks as it goes, every fork thinner than what it left, in a soft glow. `seed` picks its shape. */
function lightning(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, width: number, seed: number, alpha: number, forks: number): void {
  let n = seed; const rnd = (): number => { const v = Math.sin(++n * 91.7) * 43758.5453; return v - Math.floor(v); };
  // the line is halved again and again, each new middle thrown to one side: sharp corners at every size, as real lightning has
  const jag = (ax: number, ay: number, bx: number, by: number, rough: number, depth: number): [number, number][] => {
    let p: [number, number][] = [[ax, ay], [bx, by]];
    for (let d = 0; d < depth; d++) { const q: [number, number][] = [p[0]]; for (let i = 1; i < p.length; i++) { const [px, py] = p[i - 1], [cx, cy] = p[i], off = (rnd() - 0.5) * rough; q.push([(px + cx) / 2 - (cy - py) * off, (py + cy) / 2 + (cx - px) * off], p[i]); } p = q; }
    return p;
  };
  const paths: { p: [number, number][]; w: number; a: number }[] = [];
  const main = jag(x0, y0, x1, y1, 0.62, 6); paths.push({ p: main, w: width, a: 1 });
  const len = Math.hypot(x1 - x0, y1 - y0);
  for (let b = 0; b < forks; b++) {
    const i = 3 + Math.floor(rnd() * (main.length * 0.72)), [sx, sy] = main[i], [tx, ty] = main[Math.min(main.length - 1, i + 6)];
    const ang = Math.atan2(ty - sy, tx - sx) + (rnd() < 0.5 ? -1 : 1) * (0.35 + rnd() * 0.65), long = len * (0.14 + rnd() * 0.3) * (1 - (i / main.length) * 0.55);
    const br = jag(sx, sy, sx + Math.cos(ang) * long, sy + Math.sin(ang) * long, 0.7, 4); paths.push({ p: br, w: width * 0.42, a: 0.7 });
    if (rnd() < 0.6) { const j = 3 + Math.floor(rnd() * 9), [qx, qy] = br[j], a2 = ang + (rnd() < 0.5 ? -1 : 1) * (0.4 + rnd() * 0.5); paths.push({ p: jag(qx, qy, qx + Math.cos(a2) * long * 0.4, qy + Math.sin(a2) * long * 0.4, 0.75, 3), w: width * 0.2, a: 0.55 }); }
  }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [wide, tone, a] of [[6.5, '190,172,96', 0.1], [2.8, '255,234,140', 0.3], [1, '255,255,250', 1]] as const) {
    for (const path of paths) {
      ctx.strokeStyle = `rgba(${tone},${a * path.a * alpha})`;
      const q = path.p, part = wide > 1 ? q.length - 1 : Math.max(1, Math.floor((q.length - 1) / 5));   // (the glow is one unbroken line, or its joints bead)
      for (let i = 0; i < q.length - 1; i += part) {   // (drawn in lengths, each narrower than the last: it tapers to a point)
        ctx.lineWidth = Math.max(0.6, path.w * wide * (1 - (i / q.length) * 0.72));
        ctx.beginPath(); ctx.moveTo(q[i][0], q[i][1]); for (let j = i + 1; j <= Math.min(q.length - 1, i + part); j++) ctx.lineTo(q[j][0], q[j][1]); ctx.stroke();
      }
    }
  }
}
/** How bright the lightning is this instant, and which shape it has: it strikes, stutters and strikes again about nine times a second. */
function strike(time: number): { seed: number; light: number } {
  const t = time * 9, seed = Math.floor(t), f = t - seed;
  return { seed: seed * 131, light: f < 0.18 ? 1 : f < 0.3 ? 0.3 : f < 0.45 ? 0.9 : 0.75 - f * 0.6 };
}
function flash(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, a: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(255,255,250,${a})`); g.addColorStop(0.25, `rgba(255,240,165,${a * 0.5})`); g.addColorStop(1, 'rgba(205,188,112,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}
function flameColour(kind: 'fire' | 'ice' | 'shock', s: number, a: number): string {
  const ramp = kind === 'fire' ? FIRE : kind === 'shock' ? SHOCK : ICE;
  const f = Math.min(2.999, Math.max(0, s * 3)); const i = Math.floor(f);
  const c = mix(ramp[i], ramp[i + 1], f - i);
  return `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${Math.max(0, Math.min(1, a))})`;
}

/** A steady stream of fire or frost from (x0, y0) to (x1, y1): a tapering, wavering body of flame with turbulent puffs along it, a glow at the mouth and a splash where it lands. */
export function drawJet(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, kind: 'fire' | 'ice' | 'shock', time: number, k: number, width: number) {
  if (k <= 0.01) return;
  const dx = x1 - x0, dy = y1 - y0, len0 = Math.hypot(dx, dy) || 1, len = len0 * (0.25 + 0.75 * k);
  const ux = dx / len0, uy = dy / len0, nx = -uy, ny = ux;
  const w0 = width * 0.7, w1 = width * 4.6;
  const at = (s: number) => ({ x: x0 + ux * len * s, y: y0 + uy * len * s });
  const half = (s: number) => lerp(w0, w1, Math.pow(s, 0.85)) * 0.5;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round';
  if (kind === 'shock') {   // not a stream but a bolt, out of his mouth to where it lands
    const { seed, light } = strike(time), end = at(1), thick = Math.max(2, width * 0.42);
    lightning(ctx, x0, y0, end.x, end.y, thick, seed, light * k, 6);
    if (light > 0.8) lightning(ctx, x0, y0, end.x + nx * width * 3, end.y + ny * width * 3, thick * 0.45, seed + 57, 0.7 * k, 2);
    flash(ctx, x0, y0, width * 2.6, 0.85 * light * k);
    if (k > 0.5) flash(ctx, end.x, end.y, width * 5.5, 0.8 * light * Math.min(1, (k - 0.5) * 2));
    ctx.restore(); return;
  }
  // the body: three nested tongues, wide and faint to narrow and white
  for (const [scale, a, tone] of [[1.6, 0.34, 0.5], [1, 0.55, 0.28], [0.5, 0.7, 0.08]] as const) {
    const top: [number, number][] = [], bottom: [number, number][] = [];
    const N = 26;
    for (let i = 0; i <= N; i++) {
      const s = i / N, p = at(s), wob = Math.sin(s * 8 - time * 13 + scale * 3) * half(s) * 0.22 + Math.sin(s * 19 - time * 21) * half(s) * 0.09;
      const hw = half(s) * scale;
      top.push([p.x + nx * (hw + wob), p.y + ny * (hw + wob)]); bottom.push([p.x - nx * (hw - wob), p.y - ny * (hw - wob)]);
    }
    const end = at(1);
    const gr = ctx.createLinearGradient(x0, y0, end.x, end.y);
    gr.addColorStop(0, flameColour(kind, tone, a * k)); gr.addColorStop(0.35, flameColour(kind, tone + 0.25, a * k * 0.85)); gr.addColorStop(0.75, flameColour(kind, tone + 0.55, a * k * 0.45)); gr.addColorStop(1, flameColour(kind, 0.95, 0));
    ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(top[0][0], top[0][1]);
    for (const [x, y] of top) ctx.lineTo(x, y);
    { const tN = top[top.length - 1], bN = bottom[bottom.length - 1], reach = half(1) * scale * 1.5; ctx.quadraticCurveTo((tN[0] + bN[0]) / 2 + ux * reach, (tN[1] + bN[1]) / 2 + uy * reach, bN[0], bN[1]); }
    for (let i = bottom.length - 2; i >= 0; i--) ctx.lineTo(bottom[i][0], bottom[i][1]);
    ctx.closePath(); ctx.fill();
  }
  // the turbulence: puffs carried along the stream, spreading as they go
  const puffs = 64;
  for (let i = 0; i < puffs; i++) {
    const s = (i / puffs + time * (0.9 + hash(i) * 0.5)) % 1, p = at(s), off = (hash(i * 3.1) - 0.5) * 2 * half(s) * 1.15 + Math.sin(time * 9 + i) * half(s) * 0.15;
    const r = Math.max(2.5, half(s) * (0.55 + hash(i * 7.3) * 0.5)), x = p.x + nx * off, y = p.y + ny * off;
    const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, flameColour(kind, 0.1 + s * 0.8, 0.5 * (1 - s * 0.6) * k)); gr.addColorStop(1, flameColour(kind, 0.3 + s * 0.7, 0));
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  // the glow at the mouth
  const gm = ctx.createRadialGradient(x0, y0, 0, x0, y0, width * 1.6);
  gm.addColorStop(0, flameColour(kind, 0, 0.9 * k)); gm.addColorStop(1, flameColour(kind, 0.3, 0));
  ctx.fillStyle = gm; ctx.beginPath(); ctx.arc(x0, y0, width * 1.6, 0, Math.PI * 2); ctx.fill();
  // and the splash where it lands
  if (k > 0.5) {
    const end = at(1), r = width * (2.4 + 0.5 * Math.sin(time * 18)), a = Math.min(1, (k - 0.5) * 2);
    const gs = ctx.createRadialGradient(end.x, end.y, 0, end.x, end.y, r * 1.6);
    gs.addColorStop(0, flameColour(kind, 0.05, 0.75 * a)); gs.addColorStop(0.5, flameColour(kind, 0.5, 0.35 * a)); gs.addColorStop(1, flameColour(kind, 0.8, 0));
    ctx.fillStyle = gs; ctx.beginPath(); ctx.ellipse(end.x, end.y, r * 1.7, r * 0.8, 0, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 16; i++) { // embers (sparks of ice)
      const s = (time * (0.6 + hash(i) * 0.7) + hash(i * 5)) % 1, ex = end.x + (hash(i * 2.2) - 0.5) * r * 2.6, ey = end.y - s * r * 2.4;
      ctx.fillStyle = flameColour(kind, 0.1 + s * 0.4, (1 - s) * 0.9 * a); ctx.fillRect(ex, ey, 2.5, 2.5);
    }
    if (kind === 'fire') {
      // where it lands the city burns: tongues of flame lick up and flicker, and a dark smoke climbs from them and thins
      for (let i = 0; i < 9; i++) {
        // soft tongues of flame leaping off where it lands: each a glowing blob stretched upward, flickering
        const bx = end.x + (i - 4) * r * 0.42, hgt = r * (0.9 + hash(i * 1.9) * 0.8 + 0.45 * Math.sin(time * 12 + i * 2.1)), wd = r * (0.3 + hash(i * 4.1) * 0.16);
        const lx = bx + Math.sin(time * 5 + i) * wd * 0.6, ly = end.y - hgt * 0.45;
        ctx.save(); ctx.translate(lx, ly); ctx.scale(wd, hgt * 0.62);
        const gr2 = ctx.createRadialGradient(0, 0.35, 0, 0, 0, 1);
        gr2.addColorStop(0, 'rgba(255,235,170,' + (0.75 * a) + ')'); gr2.addColorStop(0.45, 'rgba(255,125,25,' + (0.45 * a) + ')'); gr2.addColorStop(1, 'rgba(170,25,0,0)');
        ctx.fillStyle = gr2; ctx.beginPath(); ctx.arc(0, 0, 1, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 9; i++) {
        const sm = (time * (0.16 + hash(i * 1.7) * 0.18) + hash(i * 9.3)) % 1, sx = end.x + (hash(i * 3.3) - 0.5) * r * 2 + Math.sin(time * 1.6 + i) * r * 0.5 * sm, sy = end.y - r * 0.8 - sm * r * 5.5, sr = r * (0.5 + sm * 1.7);
        const gs2 = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr);
        gs2.addColorStop(0, 'rgba(34,28,26,' + (0.3 * a * (1 - sm)) + ')'); gs2.addColorStop(1, 'rgba(34,28,26,0)');
        ctx.fillStyle = gs2; ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalCompositeOperation = 'lighter';
    }
  }
  ctx.restore();
}

/** The breath straight into the player's face: a steady roar from the mouth that grows to fill the whole screen. `t` is the seconds the blast has been going (it lasts 1.4). */
export function drawCloseBreath(ctx: CanvasRenderingContext2D, mx: number, my: number, kind: 'fire' | 'ice' | 'shock', t: number, W: number, H: number, time: number) {
  const env = seg(t, 0, 0.25) * (1 - seg(t, 1.15, 1.4));
  if (env <= 0.01) return;
  const R = Math.hypot(W, H) * 0.75;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const grow = 0.25 + 0.75 * seg(t, 0, 0.55);
  if (kind === 'shock') {   // bolts from his mouth straight at you, and the whole sky lighting with each
    const { seed, light } = strike(time), thick = Math.max(3, H * 0.008) * (0.6 + 0.4 * grow), a = light * env;
    lightning(ctx, mx, my, mx + (hash(seed) - 0.5) * W * 0.35, my + (H * 1.05 - my) * grow, thick, seed, a, 8);
    for (const sd of [-1, 1]) if (hash(seed + sd * 3.7) < 0.7) lightning(ctx, mx, my, mx + sd * W * (0.35 + 0.3 * hash(seed + sd)), my + (H - my) * (0.35 + 0.6 * hash(seed - sd)) * grow, thick * 0.55, seed + sd * 997, a * 0.85, 4);
    flash(ctx, mx, my, 40 + 90 * grow, 0.9 * a);
    ctx.fillStyle = `rgba(255,248,205,${0.2 * env * Math.max(0, light - 0.55)})`; ctx.fillRect(0, 0, W, H);
    ctx.restore(); return;
  }
  for (let i = 0; i < 70; i++) {
    const s = (i / 70 + time * (1.1 + hash(i * 1.7) * 0.5)) % 1;
    const ang = (hash(i) - 0.5) * 2.6 + Math.sin(time * 3 + i) * 0.08, run = Math.pow(s, 1.35) * R * grow;
    const x = mx + Math.sin(ang) * run * 1.15, y = my + (Math.cos(ang) * 0.25 - 0.1) * run + (hash(i * 3.3) - 0.5) * run * 0.5;
    const r = 8 + Math.pow(s, 1.1) * 150 * grow;
    const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, flameColour(kind, s * 0.85, 0.3 * (1 - s * 0.7) * env)); gr.addColorStop(1, flameColour(kind, 0.5 + s * 0.5, 0));
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  // the hot core at the mouth
  const rc = 50 + 130 * grow;
  const gc = ctx.createRadialGradient(mx, my, 0, mx, my, rc);
  gc.addColorStop(0, flameColour(kind, 0, 0.65 * env)); gc.addColorStop(0.45, flameColour(kind, 0.3, 0.32 * env)); gc.addColorStop(1, flameColour(kind, 0.6, 0));
  ctx.fillStyle = gc; ctx.beginPath(); ctx.arc(mx, my, rc, 0, Math.PI * 2); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = kind === 'fire' ? `rgba(255,110,20,${0.09 * env * seg(t, 0.3, 1.1)})` : `rgba(150,215,255,${0.09 * env * seg(t, 0.3, 1.1)})`;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

// where the mouth is in each picture (as shares of its width and height)
const MOUTH_FAR = { x: 0.33, y: 0.68 };
/** The open mouth of the dragon that is about to breathe (its picture's own shares of width and height). */
const MOUTH_BREATH = { x: 0.669, y: 0.718 };

/** Which pictures of the whole dragon show during an attack, and how it is placed: 'r' is the flapping body, 0 the dragon reared back, 1 lunging at you with the jaws open, 2 the bite shut, 3 the head lowered to breathe. */
interface AttackPose { w: { r: number; c0: number; c1: number; c2: number; c3: number; c4: number; c5: number }; scale: number; toward: number; rot: number }
function attackPose(kind: 'bite' | 'breath', t: number): AttackPose {
  const w = { r: 0, c0: 0, c1: 0, c2: 0, c3: 0, c4: 0, c5: 0 };
  let scale = 1, toward = 0, rot = 0;
  if (kind === 'bite') {
    // it rears back, then the whole body comes forward at you, the face turned to you and tilting as the jaws open, and bites. Every picture melts into the next quickly (two different poses shown together look like a ghost, so it is only a moment)
    // and the movement (how big, how near, how tilted) runs along one smooth curve, so nothing starts or stops between the stances.
    // reared back (c0) -> the neck going forward, the jaws beginning to open (c4) -> the lunge, jaws wide (c1) -> the jaws closing (c5) -> the bite (c2) -> back
    const into = seg(t, 0, 0.3), a4 = seg(t, 0.8, 0.86), a1 = seg(t, 0.86, 0.97), a5 = seg(t, 1.04, 1.11), a2 = seg(t, 1.11, 1.18), out = seg(t, 1.45, 1.63), home = seg(t, 1.8, 1.96);
    w.r = (1 - into) + home; w.c0 = into * (1 - a4) + out * (1 - home); w.c4 = a4 * (1 - a1); w.c1 = a1 * (1 - a5); w.c5 = a5 * (1 - a2); w.c2 = a2 * (1 - out);
    scale = curve([[0, 1], [0.3, 0.95], [0.86, 0.95], [0.98, 1.5], [1.12, 1.6], [1.3, 1.45], [1.6, 1.12], [2, 1.05]], t);
    toward = curve([[0, 0], [0.86, 0], [0.98, 1], [1.2, 1], [1.62, 0.05], [2, 0]], t);
    rot = curve([[0, 0], [0.86, 0], [0.95, -0.1], [1.12, 0.16], [1.6, 0.02], [2, 0]], t);
  } else {
    // it stays reared back, and only the head comes forward a little and drops as the mouth opens to breathe
    const into = seg(t, 0, 0.3), open = seg(t, 0.45, 0.75), close = seg(t, 2.3, 2.55), home = seg(t, 2.65, 2.9);
    w.r = (1 - into) + home; w.c0 = into * (1 - open) + close * (1 - home); w.c3 = open * (1 - close);
    scale = curve([[0, 1], [0.35, 0.96], [0.95, 1.08], [2.3, 1.08], [2.75, 0.99], [3, 1.01]], t);
    toward = curve([[0, 0], [0.4, 0], [0.95, 0.18], [2.3, 0.18], [2.8, 0], [3, 0]], t);
  }
  return { w, scale, toward, rot };
}

/** Where the mouth is on screen when the dragon breathes down onto the city from far off (for pictures made outside the game, such as the store banners). */
export function farMouth(e: Enemy, g: Game, art: CombatAssets, W: number, H: number): { x: number; y: number } | null {
  const body1 = art.enemies.dragonb?.frames?.[1], old = art.enemies.dragon?.frames?.[0];
  if (!body1 || !old || !e.sky) return null;
  const k = ((g.heightOf(e) * H) / old.naturalHeight) * 1.1, bw = body1.naturalWidth * k, bh = body1.naturalHeight * k;
  const tilt = e.sky.mode === 'circle' && e.sky.ph !== undefined ? -Math.sin(e.sky.ph) * 0.15 : 0;
  const lx = (MOUTH_FAR.x - 0.5) * bw, ly = -bh + MOUTH_FAR.y * bh;
  return { x: e.u * W + lx * Math.cos(tilt) - ly * Math.sin(tilt), y: (e.v - e.lift) * H + lx * Math.sin(tilt) + ly * Math.cos(tilt) };
}

export const glideState = new WeakMap<object, { k: number; dir: number; last: number; /** Which way it faces (1: left, -1: right) when it is not turning. */ face: number; /** A turn about, 0 to 1: the profile narrows, the dragon shows its front, and the profile opens out the other way. */ turn?: { t: number; from: number; to: number } }>();
/** Which picture of the dragon is on show, and the change to another: the one on show folds in (the wings tuck, the body narrows and sinks), the next one is put in its place at the narrowest moment, and it opens out again. Two paintings are never seen over each other. */
const director = new WeakMap<object, { pose: string; next: string | null; phase: 'idle' | 'close' | 'open'; q: number; t: number; /** Where the last picture stood on screen and how tall it was, and the carry-over that moves the next one from there to its own place. */ since?: number; lp?: [number, number]; lh?: number; carry?: { dx: number; dy: number; sc: number; t: number } | null }>();

/** Draws the dragon. Returns false when its pictures are not there (the caller then draws the old way). */
export function drawDragon(ctx: CanvasRenderingContext2D, e: Enemy, g: Game, art: CombatAssets, W: number, H: number, time: number): boolean {
  const body0 = art.enemies.dragonb?.frames, big0 = art.enemies.dragonc?.frames, old = art.enemies.dragon?.frames, glide0 = art.enemies.dragong?.frames;
  const s = e.sky; if (!s || !body0 || body0.length < 4 || !big0 || big0.length < 4 || !old) return false;
  if (!s.atk && drawSkyFlight(ctx, e, g, art, W, H, time)) return true;
  const qraw = art.enemies.dragonq?.frames;
  const [body, big, glidePic, qf] = evenOut([body0.slice(0, 4), big0.slice(0, Math.min(6, big0.length)), glide0 ? glide0.slice(0, 1) : [], qraw && qraw.length >= 8 ? qraw.slice(0, 8) : []]);
  const hgt = g.heightOf(e) * H;
  const k = (hgt / old[0].naturalHeight) * 1.1;                       // one scale for the whole dragon
  const gw = body[0].naturalWidth * k, gh = body[0].naturalHeight * k;
  const x = e.u * W, base = (e.v - e.lift) * H;
  const t = time + e.id * 1.37;

  // ---- the wings: they flap in bursts and then glide, and every change of the beat is eased
  const mode = s.mode;
  const cycle = 6.4, ph = t % cycle;
  const burst = mode === 'hover' || mode === 'retreat' ? 1 : mode === 'swoop' ? 0 : seg(ph, 0, 0.6) * (1 - seg(ph, 3.2, 3.9));
  // big, slow, sweeping beats (a stronger, slower one on the way up out of an attack)
  const phase = t * Math.PI * 2 * (mode === 'retreat' ? 0.95 : mode === 'hover' ? 1.05 : 0.8);
  const beat = stroke(phase);
  const dive = mode === 'swoop' ? -0.3 * Math.min(1, s.t / 0.6) : 0;
  // the wings sit below the level of the shoulders and sweep from a little above it to far below it: the tips never go high
  const flap: Flap = { glide: -0.2 + Math.sin(t * 0.55) * 0.04 + dive, amp: (mode === 'retreat' ? 0.62 : 0.5) * burst, phase, lag: 0.85 };
  const bob = -beat * burst * gh * (mode === 'retreat' ? 0.05 : 0.03) + Math.sin(t * 0.9) * gh * 0.008;
  // it banks into its turns: leaning in at the ends of the circle, level as it passes across
  const bank = mode === 'circle' && s.ph !== undefined ? -Math.sin(s.ph) * 0.15 : mode === 'swoop' ? 0 : mode === 'retreat' ? Math.sin(t * 0.9) * 0.05 : 0;

  const atk = mode === 'hover' ? s.atk : null, at = s.atkT ?? 0;
  const farK = s.far ? seg(s.far.t, 0, 0.45) * (1 - seg(s.far.t, 2.35, 2.8)) : 0;

  ctx.save();
  if (e.hurt > 0 && Math.floor(e.hurt * 40) % 2 === 0) ctx.globalAlpha = 0.65;

  // ---- the body (and, when it turns for the tail, the sideways pictures)
  let a0 = 1, a2 = 0, a3 = 0, a4t = 0, sx = 1, cx = x, cy = base + bob, boost = 1, tilt = bank;
  if (atk === 'tail') {
    // it turns by going edge-on (squeezed narrow) and coming out as the sideways picture, and turns back the same way: two pictures are never shown over each other, except for the quick lash
    const T = at;
    // (the painted turn-away picture stands between the hover and the side-on ones, in and out: nothing is squeezed to an edge-on sliver any more)
    const haveTurn = !!art.enemies.dragont?.frames?.[4];
    if (T < 0.12) { a0 = 1; }
    else if (T < 0.45) { if (haveTurn) { a0 = 0; a4t = 1; } else { a0 = 0; a2 = 1; } }
    else if (T < 0.95) { a0 = 0; a2 = 1; }
    else if (T < 1.08) { a0 = 0; const w3 = seg(T, 0.95, 1.08); a2 = 1 - w3; a3 = w3; }
    else if (T < 1.45) { a0 = 0; a3 = 1; }
    else if (T < 1.75) { if (haveTurn) { a0 = 0; a4t = 1; } else { a0 = 0; a3 = 1; } }
    else { a0 = 1; }
    const near = seg(T, 0.2, 0.6) * (1 - seg(T, 1.5, 1.9)), lash = seg(T, 0.95, 1.2) * (1 - seg(T, 1.45, 1.85));
    boost = 1 + 0.35 * near + 0.25 * lash; cx = lerp(x, W * 0.5, 0.65 * near); cy = base + bob + H * 0.1 * near;
    tilt = lerp(bank, lerp(-0.1, 0.2, seg(T, 0.95, 1.2)), near);
  }
  const flipOf = (): number => (mode === 'circle' && gs.dir < 0 ? -1 : 1);
  const place = (img: HTMLImageElement, alpha: number, rigged: boolean) => {
    if (alpha <= 0.005) return;
    const sideK = img === body[2] || img === body[3] ? 0.55 : 1;
    const w = img.naturalWidth * k * boost * sideK, dh = img.naturalHeight * k * boost * sideK;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(tilt); ctx.scale(sx * (img === body[0] || img === body[1] ? flipOf() : 1), 1);
    if (rigged) drawRigged(ctx, img, w, dh, flap, alpha); else { ctx.globalAlpha *= alpha; ctx.drawImage(img, -w / 2, -dh, w, dh); }
    ctx.restore();
  };
  // a shadow on the ground
  if (!(e as { noShadow?: boolean }).noShadow) { ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.ellipse(x, e.v * H, gw * 0.4, hgt * 0.06, 0, 0, Math.PI * 2); ctx.fill(); }
  const ap = atk === 'bite' || atk === 'breath' ? attackPose(atk, at) : null;
  const rw = ap ? ap.w.r : 1;
  // the downward glide: circling and swooping the dragon is drawn in its gliding picture (the body long and level, the wings swept down); it flaps in the rigged picture. The change melts over a few tenths of a second,
  // and the glide picture turns to face the way it flies by going edge-on.
  const gs = glideState.get(e) ?? { k: 0, dir: 1, last: time, face: 1 };
  const dtG = Math.min(0.1, Math.max(0, time - gs.last)); gs.last = time;
  const lateral = mode === 'circle' && s.ph !== undefined ? Math.cos(s.ph) : mode === 'swoop' ? (0.5 - e.u) : 0;
  const lateralNow = lateral;
  // the way it is going across the screen: the ring's speed round times where it is on the ring (so a dragon that has turned about faces the new way, and one at the end of the ring is going toward or away from you)
  const heading = mode === 'circle' && s.ph !== undefined ? (s.vel ?? 0.4) * Math.cos(s.ph) : mode === 'swoop' ? (0.5 - e.u) : 0;
  const faceDir = heading > 0.06 ? -1 : heading < -0.06 ? 1 : gs.face;   // (the picture's head points left: flying right shows it turned about)
  // the painted flight (circling and swooping): a glide, the beats of the wings, a banking turn, the dive, the swoop in and the braking
  const haveQ = qf.length >= 8 && !ap && !atk && !s.far;
  const qCircle = haveQ && mode === 'circle';
  /** How far round the end of the ring it is, 0 across the front or the back to 1 at the very end (going toward or away from you): there it is banked hard, and there it changes the way it faces. */
  const bankAmt = qCircle && s.ph !== undefined ? ease(1 - Math.abs(Math.cos(s.ph)) / 0.45) : 0;
  if (qCircle) {
    // circling: it turns about in the bank at the end of the ring (seen going away or coming on, its side is not shown), never in mid-flight
    if (bankAmt > 0.85) gs.face = faceDir;
    gs.turn = undefined;
  } else {
    // otherwise turning about is a turn, not a flip: the profile narrows, the dragon shows its front for a moment, and the profile opens out facing the other way (a second, never a frame)
    if (mode === 'hover' || mode === 'swoop') gs.turn = undefined;
    if (!gs.turn && mode !== 'hover' && mode !== 'swoop' && !s.far && !ap && !atk && faceDir !== gs.face) gs.turn = { t: 0, from: gs.face, to: faceDir };
    if (gs.turn) { gs.turn.t += dtG / 1.0; if (gs.turn.t >= 1 || s.far || ap || atk) { gs.face = gs.turn.to; gs.turn = undefined; } }
  }
  const tt = gs.turn ? gs.turn.t : 0;
  const frontal = !qCircle && !!gs.turn && tt >= 0.36 && tt < 0.64;
  gs.dir = qCircle ? gs.dir + (gs.face - gs.dir) * Math.min(1, dtG * 8) : gs.turn ? (tt < 0.36 ? gs.turn.from * (1 - 0.78 * ease(tt / 0.36)) : tt < 0.64 ? gs.turn.to * 0.22 : gs.turn.to * (0.22 + 0.78 * ease((tt - 0.64) / 0.36))) : gs.face;
  const wantGlide = glidePic.length > 0 && !ap && !atk && !s.far && !frontal && ((mode === 'circle' && burst < 0.5) || mode === 'swoop');
  gs.k += ((wantGlide ? 1 : 0) - gs.k) * Math.min(1, dtG * (frontal ? 12 : 5));
  glideState.set(e, gs);
  // the poses of the dragon's moves through the air (painted for the purpose): launching, stooping in a dive, flaring out of it, banking at the ends of its circle and gliding side-on across it.
  // They are all drawn facing left; flying to the right shows them turned about (through edge-on, like the glide).
  const tf = art.enemies.dragont?.frames ?? [];
  const atkNow = !!atk;
  const qSwoop = haveQ && mode === 'swoop';   // (hovering in front of the player, between attacks, it is always the bobbing front pose with its wings gently beating)
  const qOff = qCircle || qSwoop;   // (the painted flight takes the place of the old poses)
  const diveW = !qOff && tf[1] && mode === 'swoop' && e.p < 0.74 ? 1 : 0;
  // (the wings stay flared the whole wait before its first attack, so the pose is cut once, into the attack, not flare then flap then rear back)
  const flareW = !qOff && tf[2] && !atkNow && !frontal && ((mode === 'swoop' && e.p >= 0.74) || (mode === 'hover' && (s.hit ?? 0) === 0)) ? 1 : 0;
  const launchW = tf[0] && mode === 'retreat' && s.t < 0.6 ? 1 : 0;
  const gliding = !qOff && !!tf[5] && mode === 'circle' && !ap && !atkNow && !s.far && !frontal && burst < 0.5;
  const profW = gliding && Math.abs(lateralNow) > 0.5 ? 1 : 0;
  const bankW = gliding && Math.abs(lateralNow) <= 0.5 && !!tf[3] ? 1 : 0;
  const tw = Math.max(diveW, flareW, launchW, profW, bankW, qOff ? 1 : 0);
  const nk = 1 - tw;
  const glideW = a0 * gs.k * nk;
  const parts: { key: string; w: number; draw: (a: number) => void }[] = [];
  const placeT = (img: HTMLImageElement, alpha: number, wide: number, turn: number) => {
    const sc = (gw * wide) / img.naturalWidth, w2 = img.naturalWidth * sc, h2 = img.naturalHeight * sc;
    ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(cx, cy + h2 * 0.04); ctx.rotate(tilt * turn); ctx.scale(gs.dir, 1); ctx.drawImage(img, -w2 / 2, -h2, w2, h2); ctx.restore();
  };
  if (diveW) parts.push({ key: 'dive', w: 1, draw: (al) => placeT(tf[1], al, 0.95, 0.4) });
  if (flareW) parts.push({ key: 'flare', w: 1, draw: (al) => placeT(tf[2], al, 1.0, 0) });
  if (launchW) parts.push({ key: 'launch', w: 1, draw: (al) => placeT(tf[0], al, 0.8, 0) });
  if (profW) parts.push({ key: 'prof', w: 1, draw: (al) => placeT(tf[5], al, 0.95, 0.6) });
  if (bankW) parts.push({ key: 'bank', w: 1, draw: (al) => placeT(tf[3], al, 0.9, 0.5) });
  // close up, waiting to strike, the wings beat on the jointed wing rig (see dragonRig.ts: the wing is cut in strips that bend like a real wing, so it no longer clips and shreds)
  const uAll = art.enemies.dragonu?.frames;
  const drawCloseFlap = (al: number) => {
    const img = uAll && uAll.length >= 8 ? uAll[4] : null;
    if (!img || mode !== 'hover') { place(body[0], al, true); return; }
    const sc = (body[0].naturalWidth * k * boost * 1.02) / img.naturalWidth;
    ctx.save(); ctx.globalAlpha *= al; ctx.translate(cx, cy); ctx.rotate(tilt); ctx.scale(sc * sx, sc);
    drawRig(ctx, img, RIG.T, phase, Math.max(0.35, burst), 0.06);
    ctx.restore();
  };
  parts.push({ key: 'flap', w: a0 * (1 - farK) * rw * (1 - gs.k) * nk, draw: drawCloseFlap });
  parts.push({ key: 'far', w: a0 * farK * rw * (1 - gs.k) * nk, draw: (al) => place(body[1], al, true) });
  parts.push({ key: 'side', w: a2, draw: (al) => place(body[2], al, false) });
  parts.push({ key: 'whip', w: a3, draw: (al) => place(body[3], al, false) });
  if (a4t > 0 && art.enemies.dragont?.frames?.[4]) { const timg = art.enemies.dragont.frames[4]; parts.push({ key: 'turn', w: a4t, draw: (al) => { const w = body[0].naturalWidth * k * boost * 0.7, dh = w * (timg.naturalHeight / timg.naturalWidth); ctx.save(); ctx.globalAlpha *= al; ctx.translate(cx, cy); ctx.rotate(tilt * 0.5); ctx.drawImage(timg, -w / 2, -dh, w, dh); ctx.restore(); } }); }
  if (glideW > 0.005 && glidePic[0]) {
    const gimg = glidePic[0];
    parts.push({ key: 'glide', w: glideW, draw: (al) => {
      const gk = (gh * 0.82) / gimg.naturalHeight, gw2 = gimg.naturalWidth * gk, gh2 = gimg.naturalHeight * gk;
      ctx.save(); ctx.globalAlpha *= al; ctx.translate(cx, cy + gh2 * 0.06); ctx.rotate(tilt * 1.6); ctx.scale(gs.dir * (mode === 'swoop' ? 1.06 : 1), 1);
      ctx.drawImage(gimg, -gw2 / 2, -gh2, gw2, gh2); ctx.restore();
    } });
  }
  // ---- the painted flight
  const placeQ = (img: HTMLImageElement, alpha: number, wide: number, mirror: boolean) => {
    if (alpha <= 0.01) return;
    const sc = (gw * wide) / img.naturalWidth, w2 = img.naturalWidth * sc, h2 = img.naturalHeight * sc;
    ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(cx, cy + h2 * 0.04); if (mirror) { ctx.rotate(tilt * 0.3); ctx.scale(gs.dir, 1); } ctx.drawImage(img, -w2 / 2, -h2, w2, h2); ctx.restore();
  };
  if (qCircle) {
    parts.push({ key: 'qc', w: 1, draw: (al) => {
      // the wings: a glide (level, and sinking a little now and then) or the beat (up, level, down: the pictures are laid over each other in a blend, since they are all the same dragon from the same side), and at the ends of the ring the bank
      const fl = burst >= 0.5 ? Math.sin(phase) : 0, up = Math.max(0, fl), down = Math.max(0, -fl), sink = 0.5 + 0.5 * Math.sin(t * 0.45);
      placeQ(qf[0], al, 0.98, true);
      if (burst < 0.5) placeQ(qf[1], al * sink * 0.75, 0.98, true);
      placeQ(qf[3], al * up * 0.85, 0.98, true); placeQ(qf[4], al * down * 0.85, 0.98, true);
      placeQ(qf[2], al * bankAmt, 0.98, true);
    } });
  }
  if (qSwoop) {
    // the swoop in: it stoops out of the sky (the glide, nose down), dives straight at you, comes in close with its claws out, and brakes in the air in front of you
    const p0 = s.p0 ?? 0.12, prog = Math.min(1, Math.max(0, (e.p - p0) / (0.86 - p0)));
    // (the braking picture shrinks as it comes in so that it reaches the size of the hovering dragon, and the last stretch is the painted flare, the hover's own size: the cut into the hover is then a cut between two pictures of the same size)
    const flareImg = tf[2], endFlare = !!flareImg && prog >= 0.9;
    const key = prog < 0.3 ? 'qs1' : prog < 0.64 ? 'qs5' : endFlare ? 'qsf' : 'qs6';
    const idx = key === 'qs1' ? 1 : key === 'qs5' ? 5 : key === 'qs6' ? 6 : 7;
    if (key === 'qsf') parts.push({ key, w: 1, draw: (al) => placeT(flareImg, al, 0.8, 0) });
    else parts.push({ key, w: 1, draw: (al) => placeQ(qf[idx], al, key === 'qs1' ? 0.98 : key === 'qs6' ? 0.92 * (1 - 0.2 * ease((prog - 0.64) / 0.26)) : 0.92, key === 'qs1') });
  }
  const kc = gw / big[0].naturalWidth;                                       // one scale for every picture of the whole dragon
  const px = ap ? lerp(x, W * 0.5, ap.toward) : x, py = ap ? lerp(base - gh * 0.5, H * 0.52, ap.toward) : base;
  if (ap) {
    const wts = [ap.w.c0, ap.w.c1, ap.w.c2, ap.w.c3, ap.w.c4, ap.w.c5];
    for (let i = 0; i < Math.min(6, big.length); i++) {
      const img = big[i];
      parts.push({ key: 'c' + i, w: wts[i], draw: (alpha) => { const w = img.naturalWidth * kc * ap.scale, h2 = img.naturalHeight * kc * ap.scale; ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(px, py); ctx.rotate(ap.rot); ctx.drawImage(img, -w / 2, -h2 / 2, w, h2); ctx.restore(); } });
    }
  }
  {
    const pivotOf = (key: string): { x: number; y: number; h: number } => key.startsWith('c') ? { x: px, y: py, h: (big[0].naturalHeight * kc * (ap ? ap.scale : 1)) } : { x: cx, y: cy, h: gh * boost };
    const live = parts.filter((p) => p.w > 0.005).sort((p, q) => q.w - p.w);
    const want = live[0]?.key ?? 'flap';
    const ds = director.get(e) ?? { pose: want, next: null, phase: 'idle' as const, q: 0, t: time };
    const dtd = Math.min(0.1, Math.max(0, time - ds.t)); ds.t = time;
    if (atk === 'tail') {
      // the tail's turn already goes edge-on and out again by itself: its pictures are simply followed (the two that meet at the lash melt into each other quickly)
      ds.pose = want; ds.next = null; ds.phase = 'idle'; ds.q = 0;
      // one picture at a time even here (two painted poses melted together look like a ghost): the wind-up is cut to the lash, with a small punch of scale to carry the cut
      const top = live[0];
      if (top) { const punch = top.key === 'whip' ? 1 + 0.05 * (1 - seg(at, 0.95, 1.2)) : 1; ctx.save(); ctx.translate(cx, cy); ctx.scale(punch, punch); ctx.translate(-cx, -cy); top.draw(1); ctx.restore(); }
    } else {
      const close = (a: string, b2: string) => a.startsWith('c') && b2.startsWith('c');
      const dur = (_a: string, _b: string) => 0.001;   // (a change of pose is instant, like a frame of a film: no squeezing, no fading)
      void close;
      const may = time - (ds.since ?? 0) > 0.6 || ds.pose.startsWith('c') || want.startsWith('c') || want.startsWith('q') || ds.pose.startsWith('q') || want === 'dive' || want === 'flare' || want === 'launch';
      if (ds.phase === 'idle' && want !== ds.pose && may) { ds.phase = 'close'; ds.next = want; ds.q = 0; }
      else if (ds.phase === 'open' && want !== ds.pose && may) { ds.phase = 'close'; ds.next = want; }
      if (ds.phase === 'close') {
        ds.q += dtd / dur(ds.pose, ds.next ?? want);
        if (ds.q >= 1) {
          ds.q = 1; ds.pose = ds.next ?? want; ds.next = null; ds.phase = 'open'; ds.since = time;
          // the new picture starts where the old one stood, as big as it was, and flies to its own place: a rearing dragon that is done breathing wheels up and away, not cut to a small one somewhere else
          const np = pivotOf(ds.pose);
          void np;
        }
      } else if (ds.phase === 'open') {
        ds.q -= dtd / dur(ds.pose, want);
        if (ds.q <= 0) { ds.q = 0; ds.phase = 'idle'; }
      }
      director.set(e, ds);
      const part = parts.find((p) => p.key === ds.pose) ?? live[0];
      if (ds.carry) { ds.carry.t += dtd; if (ds.carry.t >= 0.6) ds.carry = null; }
      if (part) {
        // folding in: the dragon narrows (the wings tuck against it), sinks a little and leans toward the way it is going; the narrower it gets the less the picture shows
        const fold = ease(ds.q), cl = ds.pose.startsWith('c') && (ds.next ?? want).startsWith('c');
        const tx = lerp(1, cl ? 0.8 : 0.5, fold), ty = lerp(1, cl ? 0.97 : 0.93, fold), lean = fold * (cl ? 0 : 0.1) * (s.dir ?? 1);
        const [pvx, pvy] = ds.pose.startsWith('c') ? [px, py] : [cx, cy];
        const cr = ds.carry, ce = cr ? 1 - ease(cr.t / 0.6) : 0;
        ctx.save();
        if (cr) { ctx.translate(pvx, pvy); ctx.translate(cr.dx * ce, cr.dy * ce); ctx.scale(lerp(1, cr.sc, ce), lerp(1, cr.sc, ce)); ctx.translate(-pvx, -pvy); }
        ctx.translate(pvx, pvy); ctx.rotate(lean); ctx.scale(tx, ty); ctx.translate(-pvx, -pvy + fold * gh * 0.02);
        part.draw(1);
        ctx.restore();
        // (where it stands now, for the next change)
        const here = pivotOf(ds.pose); ds.lp = [here.x + (cr ? cr.dx * ce : 0), here.y + (cr ? cr.dy * ce : 0)]; ds.lh = here.h * (cr ? lerp(1, cr.sc, ce) : 1);
      }
    }
  }
  if (a3 > 0.4 && sx === 1) { ctx.save(); ctx.translate(-22 * a3, 0); place(body[3], 0.14 * a3, false); ctx.restore(); } // a streak behind the lash

  // ---- breathing fire or frost down onto the city (for show)
  if (s.far && farK > 0 && !(e as { noJet?: boolean }).noJet) {
    const bw = body[1].naturalWidth * k, bh = body[1].naturalHeight * k;
    const lx = (MOUTH_FAR.x - 0.5) * bw * flipOf(), ly = -bh + MOUTH_FAR.y * bh;
    const mx = x + lx * Math.cos(tilt) - ly * Math.sin(tilt), my = base + bob + lx * Math.sin(tilt) + ly * Math.cos(tilt);
    drawJet(ctx, mx, my, mx - gw * 0.7 * flipOf(), Math.min(H * 0.97, my + gw * 1.05), s.far.kind, time, farK, Math.max(4, Math.min(H * 0.03, gw * 0.05)));
  }

  // ---- the attacks close up: the stream of breath, from the open mouth
  if (ap) {
    // the stream of breath, from its open mouth
    if (atk === 'breath' && g.breath && ap.w.c3 > 0.5) {
      const img = big[3], w = img.naturalWidth * kc * ap.scale, h2 = img.naturalHeight * kc * ap.scale;
      const mouthX = px + (MOUTH_BREATH.x - 0.5) * w, mouthY = py + (MOUTH_BREATH.y - 0.5) * h2;
      ctx.restore();
      ctx.save();
      drawCloseBreath(ctx, mouthX, mouthY, g.breath.kind, g.breath.t, W, H, time);
      ctx.restore();
      return true;
    }
  }
  ctx.restore();
  // keep the timings referenced so the draw and the game agree on them
  void ATTACK;
  return true;
}
