// The Viviograph's bridges over water: painted parts (the roadway seen from above, the arched side, a lantern: _tools/art/) laid along the real line of each bridge at its true size,
// so they have painted detail and can never stray from the map. ways = lists of [x, y] in picture pixels; M = pixels to a metre; returns an RGBA layer W x H.
import path from 'node:path';
import sharp from 'sharp';
const ART = path.join(import.meta.dirname, 'art');
const BAYS_M = 110, DECK_M = 18, SIDE_M = 27;   // (five bays; the width of one carriageway as mapped; the height of the side)
export async function bridgeLayer(ways, W, H, M) {
  const load = async (f, w, h) => ({ w, h, d: await sharp(path.join(ART, f)).resize(w, h, { fit: 'fill' }).ensureAlpha().raw().toBuffer() });
  const L = Math.round(BAYS_M * M), deck = await load('bridge-deck.webp', L, Math.round(DECK_M * M)), side = await load('bridge-side.webp', L, Math.round(SIDE_M * M)), lamp = await load('bridge-lamp.webp', Math.max(3, Math.round(3.4 * M)), Math.max(5, Math.round(6.4 * M)));
  const out = Buffer.alloc(W * H * 4), half = deck.h / 2;
  const put = (x, y, t, j) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 4, a = t.d[j + 3] / 255; if (a <= 0) return; for (let c = 0; c < 3; c++) out[i + c] = out[i + 3] ? out[i + c] * (1 - a) + t.d[j + c] * a : t.d[j + c]; out[i + 3] = Math.max(out[i + 3], t.d[j + 3]); };
  const runs = ways.map((p) => { let u = 0; return p.slice(0, -1).map((a, i) => { const b = p[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / len, ty = (b[1] - a[1]) / len; let nx = -ty, ny = tx; if (ny < 0) { nx = -nx; ny = -ny; } const s = { a, len, tx, ty, nx, ny, u }; u += len; return s; }); });
  // the sides first, hanging from the nearer edge of the roadway
  for (const run of runs) for (const s of run) for (let d = 0; d <= s.len; d += 0.6) {
    const x = Math.round(s.a[0] + s.tx * d + s.nx * (half - 1)), y = Math.round(s.a[1] + s.ty * d + s.ny * (half - 1)), col = Math.floor(s.u + d) % L;
    for (let r = 0; r < side.h; r++) { put(x, y + r, side, (r * L + col) * 4); put(x + 1, y + r, side, (r * L + col) * 4); }
  }
  // then the roadways over them: each pixel belongs to the nearest centre line, so the two carriageways of one bridge meet cleanly instead of being laid over one another
  const best = new Float32Array(W * H).fill(half);
  for (const run of runs) for (const s of run) {
    const b = [s.a[0] + s.tx * s.len, s.a[1] + s.ty * s.len];
    for (let y = Math.max(0, Math.floor(Math.min(s.a[1], b[1]) - half)); y <= Math.min(H - 1, Math.ceil(Math.max(s.a[1], b[1]) + half)); y++) for (let x = Math.max(0, Math.floor(Math.min(s.a[0], b[0]) - half)); x <= Math.min(W - 1, Math.ceil(Math.max(s.a[0], b[0]) + half)); x++) {
      const d = Math.max(0, Math.min(s.len, (x - s.a[0]) * s.tx + (y - s.a[1]) * s.ty)), dx = x - s.a[0] - s.tx * d, dy = y - s.a[1] - s.ty * d, far = Math.hypot(dx, dy);
      if (far >= best[y * W + x]) continue;
      best[y * W + x] = far;
      const v = Math.min(deck.h - 1, Math.max(0, Math.round(half + (dx * s.nx + dy * s.ny >= 0 ? far : -far))));
      put(x, y, deck, (v * L + (Math.floor(s.u + d) % L)) * 4);
    }
  }
  // and the lanterns standing along both parapets
  const posts = [];
  for (const run of runs) for (const s of run) for (let d = (L / 5 - (s.u % (L / 5))) % (L / 5); d < s.len; d += L / 5) for (const k of [-0.82, 0.82]) posts.push([s.a[0] + s.tx * d + s.nx * half * k, s.a[1] + s.ty * d + s.ny * half * k]);
  // (none down the middle of a bridge: a post that stands well inside another carriageway is left out)
  const outer = posts.filter(([px, py]) => { const x = Math.round(px), y = Math.round(py); return x < 0 || y < 0 || x >= W || y >= H || best[y * W + x] >= half * 0.7; });
  for (const [px, py] of outer.sort((a, b) => a[1] - b[1])) for (let r = 0; r < lamp.h; r++) for (let c = 0; c < lamp.w; c++) put(Math.round(px - lamp.w / 2 + c), Math.round(py - lamp.h + r), lamp, (r * lamp.w + c) * 4);
  return out;
}
