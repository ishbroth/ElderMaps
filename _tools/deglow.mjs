// Takes the "sunrise" out of the upper left corner of a painting. The painter, told the light comes from the upper left, often lays a
// golden patch there; one picture hides it, but where four meet it reads as a quarter circle of light against three dark neighbours.
// The corner is measured ring by ring against the rest of the same picture and brought back to it. Nothing is ever made brighter,
// water is left alone, and a picture without the patch comes through unchanged.
const REACH = 0.6, RINGS = 15; // (how far from the corner, as a share of the square's side, and in how many steps)
const water = (r, g, b) => b > r + 15;
const lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b;

/** Measures a picture. corner: where the square's upper left corner is in it, and the square's side, in pixels.
 *  -> { peak: how many times as bright the corner is, fix: what to do about it, or null when there is nothing to do } */
export function measureGlow(data, W, H, { x0 = 0, y0 = 0, side = Math.min(W, H) } = {}, least = 1.15) {
  const ring = Array.from({ length: RINGS }, () => ({ n: 0, s: [0, 0, 0], q: [0, 0, 0] }));
  const ref = { n: 0, s: [0, 0, 0], q: [0, 0, 0] };
  const add = (to, i) => { to.n++; for (let c = 0; c < 3; c++) { to.s[c] += data[i + c]; to.q[c] += data[i + c] ** 2; } };
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
    const i = (y * W + x) * 4; if (data[i + 3] < 250 || water(data[i], data[i + 1], data[i + 2])) continue;
    const r = Math.hypot(x - x0, y - y0) / side;
    if (r < REACH) add(ring[Math.floor((r / REACH) * RINGS)], i); else if (r < 1.1) add(ref, i);
  }
  if (ref.n < 200) return { peak: 1, fix: null };
  const stat = (a) => { const m = a.s.map((v) => v / a.n); return { m, d: a.q.map((v, c) => Math.sqrt(Math.max(1, v / a.n - m[c] ** 2))) }; };
  const want = stat(ref);
  // (an empty ring takes its outer neighbour's; then the rings are smoothed, and may only fade going outward: a dark park in the corner is not "glow")
  let last = want; const got = [];
  for (let k = RINGS - 1; k >= 0; k--) { last = ring[k].n > 40 ? stat(ring[k]) : last; got[k] = last; }
  const ratio = got.map((g) => lum(...g.m) / lum(...want.m));
  const smooth = ratio.map((v, k) => (v + (ratio[k - 1] ?? v) + (ratio[k + 1] ?? v)) / 3);
  for (let k = RINGS - 2; k >= 0; k--) smooth[k] = Math.max(smooth[k], smooth[k + 1]);
  const peak = smooth[0];
  if (peak < least) return { peak, fix: null };
  const fix = got.map((g, k) => {
    const w = Math.min(1, Math.max(0, (smooth[k] - 1.02) / 0.08)) * Math.min(1, (1 - (k + 0.5) / RINGS) * 3);
    const own = lum(...g.m), to = own / Math.max(1, smooth[k]); // (the brightness this ring should have)
    return [0, 1, 2].map((c) => {
      const mean = (g.m[c] / own) * to * 0.4 + want.m[c] * (to / lum(...want.m)) * 0.6; // (mostly the rest of the picture's colour, so the gold goes too)
      const gain = Math.min(1.25, Math.max(0.8, want.d[c] / g.d[c]));
      const even = (gain + mean / g.m[c]) / 2; // (half a stretch, half a shift: a shift alone crushed the shadows black)
      return { a: 1 + w * (even - 1), b: w * (mean - g.m[c] * gain) / 2 };
    });
  });
  return { peak, fix };
}

/** Applies a measured fix to the picture, or to any tile of it (the corner and side given in that tile's own pixels). Returns whether anything changed. */
export function applyGlow(data, W, H, { x0 = 0, y0 = 0, side = Math.min(W, H) }, fix) {
  let changed = false;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4; if (!data[i + 3] || water(data[i], data[i + 1], data[i + 2])) continue;
    const t = (Math.hypot(x - x0, y - y0) / side / REACH) * RINGS - 0.5; if (t >= RINGS) continue;
    changed = true;
    const k = Math.max(0, Math.floor(t)), f = Math.max(0, Math.min(1, t - k)), n = fix[k + 1];
    for (let c = 0; c < 3; c++) {
      const a = fix[k][c].a * (1 - f) + (n ? n[c].a : 1) * f, b = fix[k][c].b * (1 - f) + (n ? n[c].b : 0) * f;
      data[i + c] = Math.max(0, Math.min(255, Math.round(data[i + c] * a + b)));
    }
  }
  return changed;
}

/** data: RGBA, changed in place. */
export function deglow(data, W, H, at = {}) {
  const { peak, fix } = measureGlow(data, W, H, at);
  if (fix) applyGlow(data, W, H, at, fix);
  return peak;
}

// node _tools/deglow.mjs in.png out.png
if (process.argv[1]?.endsWith('deglow.mjs')) {
  const { default: sharp } = await import('sharp');
  const { data, info } = await sharp(process.argv[2]).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const peak = deglow(data, info.width, info.height);
  await sharp(data, { raw: info }).png().toFile(process.argv[3]);
  console.log('corner was', peak.toFixed(2), 'times as bright as the rest');
}
