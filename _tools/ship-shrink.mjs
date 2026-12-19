// Shrinks the ships the painting added to the water for show (a river or harbour ship that is NOT a real pier or moored ship of the city and is too big beside the bridges and buildings):
//   node _tools/ship-shrink.mjs <final.png> <guide.png> S W N E <out.png> [--maxm=110] [--to=75] [--dry]
// A ship is a piece of picture that is not water-coloured, floats clear of everything (water all round it, no bank, pier or bridge touching it), lies over water in the GUIDE (so it is not an island or a pier of the real map),
// and is not within 90 m of a real pier or moored ship (<guide>.piers.json). One longer than --maxm metres is shrunk to --to metres, and the water it stood on is filled with water taken from beside it.
import fs from 'node:fs';
import sharp from 'sharp';
const args = process.argv.slice(2), pos = args.filter((a) => !a.startsWith('--')), opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const [k, v] = a.slice(2).split('='); return [k, v ?? true]; }));
const [finalF, guideF, S, W, N, E, outF] = pos; const [s, w, n, e] = [S, W, N, E].map(Number);
const MAXM = Number(opt.maxm ?? 110), TOM = Number(opt.to ?? 75);
const img = sharp(finalF).ensureAlpha(), meta = await img.metadata(), width = meta.width, height = meta.height;
const px = await img.raw().toBuffer();
const gpx = await sharp(guideF).ensureAlpha().resize(width, height, { fit: 'fill' }).raw().toBuffer();
const mpp = ((e - w) * 111320 * Math.cos(((s + n) / 2) * Math.PI / 180)) / width;
const isWater = (b, i) => b[i + 3] < 128 || (b[i + 2] - b[i] > 18 && b[i + 2] >= b[i + 1] * 0.8);
const N_ = width * height, water = new Uint8Array(N_), gwater = new Uint8Array(N_);
for (let i = 0; i < N_; i++) { water[i] = isWater(px, i * 4) ? 1 : 0; gwater[i] = isWater(gpx, i * 4) ? 1 : 0; }
// the real piers and moored ships: a mask 90 m wide round them
const near = new Uint8Array(N_);
try {
  const pj = JSON.parse(fs.readFileSync(guideF + '.piers.json', 'utf8')), K = 90 / mpp;
  const mx = (lng) => ((lng - w) / (e - w)) * width, my = (lat) => ((n - lat) / (n - s)) * height;
  const polys = (pj.elements ?? []).filter((el) => el.geometry).map((el) => el.geometry.map((p) => [mx(p.lon), my(p.lat)]));
  for (const pg of polys) for (const [x, y] of pg) { const x0 = Math.max(0, Math.floor(x - K)), x1 = Math.min(width - 1, Math.ceil(x + K)), y0 = Math.max(0, Math.floor(y - K)), y1 = Math.min(height - 1, Math.ceil(y + K)); for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) if ((xx - x) ** 2 + (yy - y) ** 2 <= K * K) near[yy * width + xx] = 1; }
} catch { /* no real piers in this cell */ }
// the not-water pieces, joined across small gaps (a mast, a wake, a shadow)
const R = 7, non = new Uint8Array(N_); for (let i = 0; i < N_; i++) non[i] = water[i] ? 0 : 1;
const box = (src, r) => { const t = new Uint8Array(N_), o = new Uint8Array(N_); for (let y = 0; y < height; y++) { let c = 0; const row = y * width; for (let x = -r; x < width; x++) { if (x + r < width) c += src[row + x + r]; if (x - r - 1 >= 0) c -= src[row + x - r - 1]; if (x >= 0) t[row + x] = c > 0 ? 1 : 0; } } for (let x = 0; x < width; x++) { let c = 0; for (let y = -r; y < height; y++) { if (y + r < height) c += t[(y + r) * width + x]; if (y - r - 1 >= 0) c -= t[(y - r - 1) * width + x]; if (y >= 0) o[y * width + x] = c > 0 ? 1 : 0; } } return o; };
const joined = box(non, R);
const label = new Int32Array(N_).fill(-1), comps = [];
for (let i0 = 0; i0 < N_; i0++) {
  if (!joined[i0] || label[i0] >= 0) continue;
  const id = comps.length, st = [i0]; label[i0] = id; let area = 0, x0 = width, y0 = height, x1 = 0, y1 = 0, edge = false, sx = 0, sy = 0;
  while (st.length) { const i = st.pop(), x = i % width, y = (i / width) | 0; area++; sx += x; sy += y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (x === 0 || y === 0 || x === width - 1 || y === height - 1) edge = true;
    for (const j of [i - 1, i + 1, i - width, i + width]) { if (j < 0 || j >= N_) continue; if ((j === i - 1 && x === 0) || (j === i + 1 && x === width - 1)) continue; if (joined[j] && label[j] < 0) { label[j] = id; st.push(j); } } }
  comps.push({ id, area, x0, y0, x1, y1, edge, cx: sx / area, cy: sy / area });
}
const blur1 = async (m, bw, bh, sg) => { const { data, info } = await sharp(Buffer.from(m), { raw: { width: bw, height: bh, channels: 1 } }).blur(sg).raw().toBuffer({ resolveWithObject: true }); if (info.channels === 1) return data; const o = new Uint8Array(bw * bh); for (let q = 0; q < bw * bh; q++) o[q] = data[q * info.channels]; return o; };
const out = Buffer.from(px);
let shrunk = 0; const report = [];
for (const c of comps) {
  if (c.edge || c.area > 400000 || c.area < 400) continue;
  const bw = c.x1 - c.x0 + 1, bh = c.y1 - c.y0 + 1, len = Math.max(bw, bh) * mpp;
  // the real (unjoined) not-water pixels of this piece
  const core = []; for (let y = c.y0; y <= c.y1; y++) for (let x = c.x0; x <= c.x1; x++) { const i = y * width + x; if (label[i] === c.id && non[i]) core.push(i); }
  if (core.length < 150) continue;
  const overG = core.filter((i) => gwater[i]).length / core.length, nearPier = core.some((i) => near[i]);
  // water all round it: the ring just outside the joined piece
  let ring = 0, ringW = 0; for (let y = Math.max(0, c.y0 - 6); y <= Math.min(height - 1, c.y1 + 6); y++) for (let x = Math.max(0, c.x0 - 6); x <= Math.min(width - 1, c.x1 + 6); x++) { const i = y * width + x; if (label[i] === c.id) continue; let adj = false; for (const j of [i - 1, i + 1, i - width, i + width]) if (j >= 0 && j < N_ && label[j] === c.id) { adj = true; break; } if (adj) { ring++; if (water[i]) ringW++; } }
  const floating = ring > 0 && ringW / ring > 0.97;
  const tag = `${Math.round(c.cx)},${Math.round(c.cy)} ${len.toFixed(0)} m`;
  if (!floating || overG < 0.9 || nearPier) { if (len > MAXM) report.push(`kept   ${tag} (${!floating ? 'touches something' : overG < 0.9 ? 'over land in the guide' : 'at a real pier'})`); continue; }
  if (len <= MAXM) { report.push(`fine   ${tag}`); continue; }
  const k = TOM / len; report.push(`SHRINK ${tag} -> ${TOM} m`);
  if (opt.dry) continue;
  shrunk++;
  // 1. the ship's own picture (the core, softened) is cut out
  const pad = 6, ax = Math.max(0, c.x0 - pad), ay = Math.max(0, c.y0 - pad), aw = Math.min(width, c.x1 + pad + 1) - ax, ah = Math.min(height, c.y1 + pad + 1) - ay;
  const shipM = new Uint8Array(aw * ah); for (const i of core) shipM[((i / width | 0) - ay) * aw + (i % width) - ax] = 255;
  const shipRGBA = Buffer.alloc(aw * ah * 4); for (let y = 0; y < ah; y++) for (let x = 0; x < aw; x++) { const i = ((ay + y) * width + ax + x) * 4, o = (y * aw + x) * 4; shipRGBA[o] = px[i]; shipRGBA[o + 1] = px[i + 1]; shipRGBA[o + 2] = px[i + 2]; }
  const alphaSoft = await blur1(shipM, aw, ah, 1.4);
  for (let q = 0; q < aw * ah; q++) shipRGBA[q * 4 + 3] = alphaSoft[q];
  const nw = Math.max(8, Math.round(aw * k)), nh = Math.max(8, Math.round(ah * k));
  const small = await sharp(shipRGBA, { raw: { width: aw, height: ah, channels: 4 } }).resize(nw, nh, { kernel: 'lanczos3' }).raw().toBuffer();
  // 2. the water it stood on: the joined area, grown a little, is filled from a patch of clear water of the same shape beside it
  const fillM = new Uint8Array(N_); for (let y = c.y0; y <= c.y1; y++) for (let x = c.x0; x <= c.x1; x++) if (label[y * width + x] === c.id) fillM[y * width + x] = 1;
  const lum = (j) => px[j * 4] * 0.3 + px[j * 4 + 1] * 0.59 + px[j * 4 + 2] * 0.11;
  { const ls = []; for (let y = Math.max(0, c.y0 - 90); y <= Math.min(height - 1, c.y1 + 90); y += 3) for (let x = Math.max(0, c.x0 - 90); x <= Math.min(width - 1, c.x1 + 90); x += 3) { const j = y * width + x; if (water[j] && !joined[j] && !near[j] && px[j * 4 + 3] > 250) ls.push(lum(j)); } ls.sort((p, q) => p - q); const med = ls.length ? ls[ls.length >> 1] : 0;
    if (med) for (let y = Math.max(0, c.y0 - 70); y <= Math.min(height - 1, c.y1 + 70); y++) for (let x = Math.max(0, c.x0 - 70); x <= Math.min(width - 1, c.x1 + 70); x++) { const j = y * width + x; if (water[j] && !joined[j] && !near[j] && lum(j) < med * 0.94) fillM[j] = 1; } }
  // loose rigging and flotsam: small not-water pieces round the ship go too
  for (let y = Math.max(0, c.y0 - 90); y <= Math.min(height - 1, c.y1 + 90); y++) for (let x = Math.max(0, c.x0 - 90); x <= Math.min(width - 1, c.x1 + 90); x++) { const j = y * width + x; if (non[j] && label[j] >= 0 && label[j] !== c.id && comps[label[j]].area < 3000 && !near[j]) fillM[j] = 1; }
  const fill = box(fillM, 7); const fx = []; for (let y = Math.max(0, c.y0 - 90); y <= Math.min(height - 1, c.y1 + 90); y++) for (let x = Math.max(0, c.x0 - 90); x <= Math.min(width - 1, c.x1 + 90); x++) if (fill[y * width + x]) fx.push(y * width + x);
  // a donor: the same shape of picture, moved sideways, that is clear water (a few stray pixels allowed); nearer ones first, round and round
  let donor = null; const D0 = Math.max(bw, bh) + 30, sample = fx.filter((_, q) => q % 3 === 0);
  search: for (let m = 1; m <= 8; m += 0.5) for (let t = 0; t < 16; t++) {
    const ang = (t / 16) * Math.PI * 2 + m, dx = Math.round(Math.cos(ang) * D0 * m * 0.8), dy = Math.round(Math.sin(ang) * D0 * m * 0.8); let bad = 0;
    for (const i of sample) { const x = (i % width) + dx, y = ((i / width) | 0) + dy; if (x < 0 || y < 0 || x >= width || y >= height) { bad = 1e9; break; } const j = y * width + x; if (!water[j] || joined[j]) { bad = 1e9; break; } if (near[j] || px[j * 4 + 3] < 250) { bad++; if (bad > sample.length * 0.04) break; } }
    if (bad <= sample.length * 0.04) { donor = [dx, dy]; break search; }
  }
  // no donor of that shape: a clear block of water is tiled (mirrored) over the place and matched to the water round it
  let tile = null;
  if (!donor) {
    const TS = 160; let best = null;
    for (let y = Math.max(0, c.y0 - 700); y + TS < Math.min(height, c.y1 + 700) && !best; y += 40) for (let x = Math.max(0, c.x0 - 700); x + TS < Math.min(width, c.x1 + 700); x += 40) {
      let ok = true; for (let yy = y; yy < y + TS && ok; yy += 8) for (let xx = x; xx < x + TS; xx += 8) { const j = yy * width + xx; if (!water[j] || near[j] || joined[j] || px[j * 4 + 3] < 250) { ok = false; break; } }
      if (ok) { best = [x, y]; break; }
    }
    if (best) tile = { x: best[0], y: best[1], TS };
  }
  // QUILTING (used before the shifted donor and the tile): the place is covered with overlapping 96 px blocks of clean water of about the same brightness, taken from round about, blended with a soft window
  let quilt = null;
  { const BS = 96, ST = 64; let fx0 = 1e9, fy0 = 1e9, fx1 = -1, fy1 = -1; for (const i of fx) { const x = i % width, y = (i / width) | 0; if (x < fx0) fx0 = x; if (x > fx1) fx1 = x; if (y < fy0) fy0 = y; if (y > fy1) fy1 = y; }
    const ls2 = []; for (let y = Math.max(0, c.y0 - 200); y <= Math.min(height - 1, c.y1 + 200); y += 4) for (let x = Math.max(0, c.x0 - 200); x <= Math.min(width - 1, c.x1 + 200); x += 4) { const j = y * width + x; if (water[j] && !joined[j] && !near[j] && !fill[j] && px[j * 4 + 3] > 250) ls2.push(px[j * 4] * 0.3 + px[j * 4 + 1] * 0.59 + px[j * 4 + 2] * 0.11); } ls2.sort((p, q) => p - q);
    const medL = ls2.length ? ls2[ls2.length >> 1] : 0, cand = [];
    if (medL) for (let y = Math.max(0, fy0 - 900); y + BS < Math.min(height, fy1 + 900); y += 48) for (let x = Math.max(0, fx0 - 900); x + BS < Math.min(width, fx1 + 900); x += 48) {
      let ok = true, sum = 0, cnt = 0; for (let yy = y; yy < y + BS && ok; yy += 6) for (let xx = x; xx < x + BS; xx += 6) { const j = yy * width + xx; if (!water[j] || joined[j] || near[j] || fill[j] || px[j * 4 + 3] < 250) { ok = false; break; } sum += px[j * 4] * 0.3 + px[j * 4 + 1] * 0.59 + px[j * 4 + 2] * 0.11; cnt++; }
      if (ok && Math.abs(sum / cnt - medL) < medL * 0.05) cand.push([x, y]);
    }
    if (cand.length >= 4) {
      const qw = fx1 - fx0 + 1 + BS, qh = fy1 - fy0 + 1 + BS, acc = new Float32Array(qw * qh * 3), wt = new Float32Array(qw * qh), hann = (k) => 0.5 - 0.5 * Math.cos((2 * Math.PI * (k + 0.5)) / BS);
      let hsh = 12345; for (let oy = fy0 - BS / 2; oy < fy1 + BS / 2; oy += ST) for (let ox = fx0 - BS / 2; ox < fx1 + BS / 2; ox += ST) {
        hsh = (hsh * 1103515245 + 12345) & 0x7fffffff; const [dx0, dy0] = cand[hsh % cand.length];
        for (let yy = 0; yy < BS; yy++) for (let xx = 0; xx < BS; xx++) { const X = ox + xx - fx0 + BS / 2, Y = oy + yy - fy0 + BS / 2; if (X < 0 || Y < 0 || X >= qw || Y >= qh) continue; const wv = hann(xx) * hann(yy), j = ((dy0 + yy) * width + dx0 + xx) * 4, q = Y * qw + X; acc[q * 3] += px[j] * wv; acc[q * 3 + 1] += px[j + 1] * wv; acc[q * 3 + 2] += px[j + 2] * wv; wt[q] += wv; }
      }
      quilt = { acc, wt, qw, fx0, fy0, BS };
    }
  }
  // a soft edge: the fill's mask blurred
  const fw = c.x1 - c.x0 + 201, fh = c.y1 - c.y0 + 201, fm = new Uint8Array(fw * fh); for (const i of fx) fm[((i / width | 0) - c.y0 + 100) * fw + (i % width) - c.x0 + 100] = 255; const fillSoft = await blur1(fm, fw, fh, 5);
  let wr = 0, wg = 0, wb = 0, wn = 0;
  if (!donor && !tile) for (let y = Math.max(0, c.y0 - 30); y <= Math.min(height - 1, c.y1 + 30); y++) for (let x = Math.max(0, c.x0 - 30); x <= Math.min(width - 1, c.x1 + 30); x++) { const i = y * width + x; if (water[i] && !joined[i] && px[i * 4 + 3] > 200) { wr += px[i * 4]; wg += px[i * 4 + 1]; wb += px[i * 4 + 2]; wn++; } }
  // (the water round the place, 20 to 60 px outside it, and the donor's own mean: the difference is taken out)
  let tr = 0, tg = 0, tb = 0, tn = 0, dr = 0, dg = 0, db = 0, dn = 0; { const inF = new Set(fx); for (let y = Math.max(0, c.y0 - 130); y <= Math.min(height - 1, c.y1 + 130); y += 3) for (let x = Math.max(0, c.x0 - 130); x <= Math.min(width - 1, c.x1 + 130); x += 3) { const j = y * width + x; if (water[j] && !joined[j] && !near[j] && !inF.has(j) && px[j * 4 + 3] > 250) { tr += px[j * 4]; tg += px[j * 4 + 1]; tb += px[j * 4 + 2]; tn++; } } for (let q = 0; q < fx.length; q += 5) { const i = fx[q], x = i % width, y = (i / width) | 0; let sx = x, sy = y; if (donor) { sx += donor[0]; sy += donor[1]; } else if (tile) { sx = tile.x + 80; sy = tile.y + 80; } const j = (sy * width + sx) * 4; if (j >= 0 && j < px.length) { dr += px[j]; dg += px[j + 1]; db += px[j + 2]; dn++; } } }
  const sh = tn && dn ? [Math.max(-25, Math.min(25, tr / tn - dr / dn)), Math.max(-25, Math.min(25, tg / tn - dg / dn)), Math.max(-25, Math.min(25, tb / tn - db / dn))] : [0, 0, 0];
  for (const i of fx) {
    const x = i % width, y = (i / width) | 0, a = fillSoft[(y - c.y0 + 100) * fw + (x - c.x0 + 100)] / 255; if (a <= 0) continue;
    let r, g, b;
    if (quilt) { const q = ((y - quilt.fy0 + quilt.BS / 2) * quilt.qw + (x - quilt.fx0 + quilt.BS / 2)); if (!(quilt.wt[q] > 0)) continue; r = quilt.acc[q * 3] / quilt.wt[q]; g = quilt.acc[q * 3 + 1] / quilt.wt[q]; b = quilt.acc[q * 3 + 2] / quilt.wt[q]; } else if (donor) { const j = ((y + donor[1]) * width + x + donor[0]) * 4; [r, g, b] = [px[j], px[j + 1], px[j + 2]]; } else if (tile) { const mir = (v) => { const p = v % (2 * tile.TS); return p < tile.TS ? p : 2 * tile.TS - 1 - p; }; const j = ((tile.y + mir(y - c.y0 + 4000)) * width + tile.x + mir(x - c.x0 + 4000)) * 4; [r, g, b] = [px[j], px[j + 1], px[j + 2]]; } else if (wn) { r = wr / wn; g = wg / wn; b = wb / wn; } else continue;
    if (!quilt) { r += sh[0]; g += sh[1]; b += sh[2]; }
    const o = i * 4; out[o] = out[o] * (1 - a) + r * a; out[o + 1] = out[o + 1] * (1 - a) + g * a; out[o + 2] = out[o + 2] * (1 - a) + b * a; out[o + 3] = 255;
  }
  // 3. the small ship, on the middle of where the big one was
  const ox = Math.round(c.cx - nw / 2), oy = Math.round(c.cy - nh / 2);
  for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
    const X = ox + x, Y = oy + y; if (X < 0 || Y < 0 || X >= width || Y >= height) continue;
    const q = (y * nw + x) * 4, a = small[q + 3] / 255; if (a <= 0) continue; const o = (Y * width + X) * 4;
    out[o] = out[o] * (1 - a) + small[q] * a; out[o + 1] = out[o + 1] * (1 - a) + small[q + 1] * a; out[o + 2] = out[o + 2] * (1 - a) + small[q + 2] * a; out[o + 3] = 255;
  }
}
console.log(`${finalF.split(/[\\/]/).pop()}: ${mpp.toFixed(2)} m/px, ${shrunk} ship(s) shrunk`); for (const r of report) console.log('  ' + r);
if (!opt.dry) await sharp(out, { raw: { width, height, channels: 4 } }).png().toFile(outF);
