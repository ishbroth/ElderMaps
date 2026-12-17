// Paints out the dark circular void and curved rail on the floor at the left of the Altmer spiral bottom (stair-w-front): the area is filled from the colour of the floor round it (smooth inpainting), with a fine grain.
//   node _tools/patch-altmer-front.cjs   -> %TEMP%/alt-front-patched.webp
const sharp = require('sharp');
const inF = 'public/house/altmer/stair-w-front.webp', outF = process.env.TEMP + '/alt-front-patched.webp';
(async () => {
  const { data, info } = await sharp(inF).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, OX = 150, OY = 380;
  const poly = [[118, 192], [148, 143], [215, 122], [250, 96], [322, 100], [320, 160], [312, 218], [288, 238], [212, 266], [160, 272], [122, 244]].map(([x, y]) => [x + OX, y + OY]);
  const inside = (x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) if ((poly[i][1] > y) !== (poly[j][1] > y) && x < ((poly[j][0] - poly[i][0]) * (y - poly[i][1])) / (poly[j][1] - poly[i][1]) + poly[i][0]) c = !c; return c; };
  const mask = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (inside(x, y) || inside(x + 7, y) || inside(x - 7, y) || inside(x, y + 7) || inside(x, y - 7)) mask[y * W + x] = 1;
  // diffusion at 1/3 size
  const S = 3, w = Math.ceil(W / S), h = Math.ceil(H / S), col = new Float32Array(w * h * 3), known = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = Math.min(W - 1, x * S + 1), Y = Math.min(H - 1, y * S + 1), i = Y * W + X; let m = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) m |= mask[Math.min(H - 1, Math.max(0, Y + dy * 2)) * W + Math.min(W - 1, Math.max(0, X + dx * 2))]; { const r = data[i * 4], g2 = data[i * 4 + 1], b2 = data[i * 4 + 2], lum = 0.3 * r + 0.59 * g2 + 0.11 * b2, pale = lum > 175 && r - b2 < 70; let near = 0; for (let dy = -6; dy <= 6; dy += 3) for (let dx = -6; dx <= 6; dx += 3) near |= mask[Math.min(H - 1, Math.max(0, Y + dy * 2)) * W + Math.min(W - 1, Math.max(0, X + dx * 2))]; known[y * w + x] = m ? 0 : (near && !pale ? 0 : 1); } for (let k = 0; k < 3; k++) col[(y * w + x) * 3 + k] = data[i * 4 + k]; }
  for (let it = 0; it < 600; it++) for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { if (known[y * w + x]) continue; for (let k = 0; k < 3; k++) col[(y * w + x) * 3 + k] = (col[((y - 1) * w + x) * 3 + k] + col[((y + 1) * w + x) * 3 + k] + col[(y * w + x - 1) * 3 + k] + col[(y * w + x + 1) * 3 + k]) / 4; }
  // the pale floor round the hole, its average colour: the fill leans toward it (the diffusion alone comes out darker, from the shadows at the edge)
  let pr = 0, pg = 0, pb = 0, pn = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (!known[y * w + x]) continue; const i = (y * w + x) * 3, lum = 0.3 * col[i] + 0.59 * col[i + 1] + 0.11 * col[i + 2]; if (lum < 185) continue; let near = false; for (let dy = -14; dy <= 14 && !near; dy += 7) for (let dx = -14; dx <= 14; dx += 7) { const yy = y + dy, xx = x + dx; if (yy >= 0 && xx >= 0 && yy < h && xx < w && !known[yy * w + xx]) { near = true; break; } } if (near) { pr += col[i]; pg += col[i + 1]; pb += col[i + 2]; pn++; } }
  if (pn) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!known[y * w + x]) { const i = (y * w + x) * 3; col[i] = col[i] * 0.25 + (pr / pn) * 0.75; col[i + 1] = col[i + 1] * 0.25 + (pg / pn) * 0.75; col[i + 2] = col[i + 2] * 0.25 + (pb / pn) * 0.75; }
  const out = Buffer.from(data); let n = 0, seed = 5;
  const soft = await sharp(Buffer.from(mask.map((v) => v * 255)), { raw: { width: W, height: H, channels: 1 } }).blur(7).extractChannel(0).raw().toBuffer();
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!soft[y * W + x]) continue;
    const fx = Math.min(w - 2, x / S), fy = Math.min(h - 2, y / S), x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0, i = (y * W + x) * 4, g = (rnd() - 0.5) * 6 + 7 * Math.sin(x * 0.018 + y * 0.011) * Math.sin(y * 0.021 - x * 0.007) + 4 * Math.sin((x - y) * 0.05);
    for (let k = 0; k < 3; k++) { const v = (col[(y0 * w + x0) * 3 + k] * (1 - tx) + col[(y0 * w + x0 + 1) * 3 + k] * tx) * (1 - ty) + (col[((y0 + 1) * w + x0) * 3 + k] * (1 - tx) + col[((y0 + 1) * w + x0 + 1) * 3 + k] * tx) * ty; const nv = Math.max(0, Math.min(255, v + g)), al = soft[y * W + x] / 255; out[i + k] = data[i + k] * (1 - al) + nv * al; }
    out[i + 3] = 255; n++;
  }
  await sharp(out, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 92, alphaQuality: 95 }).toFile(outF);
  console.log('painted', n);
})();
