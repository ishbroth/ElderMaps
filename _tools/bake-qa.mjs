// Checks and colour match for a finished Viviograph picture (all free: no image-model call).
//   node _tools/bake-qa.mjs stats <final.png>  [out.json]                       the measured look of a picture (its colour tone, greenery, detail ...)
//   node _tools/bake-qa.mjs qa    <dir> <final.png> <ref-stats.json> [S W N E]  the checks, against the reference look of the style (and the cell's own guide and piers)
//   node _tools/bake-qa.mjs grade <in.png> <ref-stats.json> <out.png> [strength=0.6]   the picture's colour tone moved toward the reference (land only; the sea stays see-through)
// The reference look of a style is made from the pictures the owner approved (node _tools/bake-qa.mjs stats approved.png _data/style-refs/<style>.json).
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..'), BK = path.join(ROOT, '_data', 'atlas-bake');
// ---- colour: sRGB <-> Lab ----
const lin = new Float32Array(256); for (let i = 0; i < 256; i++) { const c = i / 255; lin[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }
const fT = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
function toLab(r, g, b, out, o) {
  const R = lin[r], G = lin[g], B = lin[b];
  const x = (0.4124564 * R + 0.3575761 * G + 0.1804375 * B) / 0.95047, y = 0.2126729 * R + 0.7151522 * G + 0.072175 * B, z = (0.0193339 * R + 0.119192 * G + 0.9503041 * B) / 1.08883;
  const fx = fT(x), fy = fT(y), fz = fT(z);
  out[o] = 116 * fy - 16; out[o + 1] = 500 * (fx - fy); out[o + 2] = 200 * (fy - fz);
}
const gam = (c) => { c = Math.max(0, Math.min(1, c)); return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)); };
function fromLab(L, a, b2) {
  const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b2 / 200;
  const inv = (t) => (t ** 3 > 216 / 24389 ? t ** 3 : (116 * t - 16) / (24389 / 27));
  const x = inv(fx) * 0.95047, y = inv(fy), z = inv(fz) * 1.08883;
  return [gam(3.2404542 * x - 1.5371385 * y - 0.4985314 * z), gam(-0.969266 * x + 1.8760108 * y + 0.041556 * z), gam(0.0556434 * x - 0.2040259 * y + 1.0572252 * z)];
}
// ---- the measured look of a picture (its land: the pixels that are painted, not see-through) ----
// (guideFile: ground that is bare in the map guide itself, a canyon, an airfield, a field, is rightly bare in the painting: it is not counted as blank)
async function statsOf(file, guideFile) {
  const { data, info } = await sharp(file).ensureAlpha().resize({ width: 1600 }).raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, n = W * H, lab = new Float32Array(n * 3);
  let cnt = 0, sL = 0, sa = 0, sb = 0, sC = 0, green = 0, sLL = 0, saa = 0, sbb = 0;
  const land = new Uint8Array(n);
  const bare = guideFile && fs.existsSync(guideFile) ? await sharp(guideFile).resize(W, H, { fit: 'fill' }).greyscale().raw().toBuffer() : null;
  const bareBlock = (bx, by) => { let s = 0, ss = 0; for (let y = by; y < by + 12; y++) for (let x = bx; x < bx + 12; x++) { const v = bare[y * W + x] / 2.55; s += v; ss += v * v; } return ss / 144 - (s / 144) ** 2 < 8; };
  for (let i = 0; i < n; i++) {
    const o = i * 4; if (data[o + 3] < 230) continue;
    land[i] = 1; toLab(data[o], data[o + 1], data[o + 2], lab, i * 3);
    const L = lab[i * 3], a = lab[i * 3 + 1], b = lab[i * 3 + 2];
    cnt++; sL += L; sa += a; sb += b; sLL += L * L; saa += a * a; sbb += b * b; sC += Math.hypot(a, b);
    if (data[o + 1] > data[o] + 8 && data[o + 1] > data[o + 2] + 8) green++;
  }
  const mL = sL / cnt, ma = sa / cnt, mb = sb / cnt;
  // detail: the mean absolute Laplacian of the lightness, and the share of 12 px blocks that are flat (nothing painted in them)
  let lap = 0, lc = 0; const BS = 12; let flat = 0, blocks = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (!land[i] || !land[i - 1] || !land[i + 1] || !land[i - W] || !land[i + W]) continue; lap += Math.abs(4 * lab[i * 3] - lab[(i - 1) * 3] - lab[(i + 1) * 3] - lab[(i - W) * 3] - lab[(i + W) * 3]); lc++; }
  for (let by = 0; by + BS <= H; by += BS) for (let bx = 0; bx + BS <= W; bx += BS) {
    let all = true, s = 0, ss = 0; for (let y = by; y < by + BS && all; y++) for (let x = bx; x < bx + BS; x++) { const i = y * W + x; if (!land[i]) { all = false; break; } s += lab[i * 3]; ss += lab[i * 3] ** 2; }
    if (!all) continue;
    // (a flat block of WATER is a river or a pool, not a blank roof: it is not counted)
    let bl = 0, rr = 0; for (let y = by; y < by + BS; y += 3) for (let x = bx; x < bx + BS; x += 3) { const o = (y * W + x) * 4; bl += data[o + 2]; rr += data[o]; }
    if (bl > rr + 9 * 16) continue;
    blocks++; const v = ss / (BS * BS) - (s / (BS * BS)) ** 2; if (v < 6 && !(bare && bareBlock(bx, by))) flat++;
  }
  return { landShare: +(cnt / n).toFixed(3), L: +mL.toFixed(2), Lsd: +Math.sqrt(sLL / cnt - mL * mL).toFixed(2), a: +ma.toFixed(2), asd: +Math.sqrt(saa / cnt - ma * ma).toFixed(2), b: +mb.toFixed(2), bsd: +Math.sqrt(sbb / cnt - mb * mb).toFixed(2), chroma: +(sC / cnt).toFixed(2), green: +(green / cnt).toFixed(3), detail: +(lap / Math.max(1, lc)).toFixed(2), flat: +(flat / Math.max(1, blocks)).toFixed(3) };
}
const mode = process.argv[2];
if (mode === 'stats') { const s = await statsOf(process.argv[3]); console.log(JSON.stringify(s)); if (process.argv[4]) { fs.mkdirSync(path.dirname(process.argv[4]), { recursive: true }); fs.writeFileSync(process.argv[4], JSON.stringify(s, null, 1)); } }
else if (mode === 'grade') {
  const [, , , inF, refF, outF, st = '0.6'] = process.argv; const ref = JSON.parse(fs.readFileSync(refF, 'utf8')), k = Number(st);
  const cur = await statsOf(inF);
  const { data, info } = await sharp(inF).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const clampR = (r) => Math.max(0.8, Math.min(1.25, r));
  const kL = clampR(ref.Lsd / cur.Lsd), ka = clampR(ref.asd / cur.asd), kb = clampR(ref.bsd / cur.bsd), tmp = new Float32Array(3);
  for (let i = 0; i < info.width * info.height; i++) {
    const o = i * 4; if (data[o + 3] < 8) continue;
    toLab(data[o], data[o + 1], data[o + 2], tmp, 0);
    const L = tmp[0] + k * (((tmp[0] - cur.L) * kL + ref.L) - tmp[0]), a = tmp[1] + k * (((tmp[1] - cur.a) * ka + ref.a) - tmp[1]), b = tmp[2] + k * (((tmp[2] - cur.b) * kb + ref.b) - tmp[2]);
    const rgb = fromLab(Math.max(0, Math.min(100, L)), a, b); data[o] = rgb[0]; data[o + 1] = rgb[1]; data[o + 2] = rgb[2];
  }
  await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toFile(outF);
  console.log('graded', inF, '->', outF, 'strength', k, 'from', JSON.stringify({ L: cur.L, a: cur.a, b: cur.b, chroma: cur.chroma }), 'toward', JSON.stringify({ L: ref.L, a: ref.a, b: ref.b, chroma: ref.chroma }));
}
else if (mode === 'qa') {
  const [, , , dir, fin, refF, S, W, N, E] = process.argv; const ref = JSON.parse(fs.readFileSync(refF, 'utf8')), s = await statsOf(fin, path.join(BK, `${dir}-guide.png`));
  const res = []; const chk = (name, val, ok, note) => res.push({ name, val, ok, note });
  const dL = Math.abs(s.L - ref.L), dChroma = Math.abs(s.chroma - ref.chroma) / Math.max(1, ref.chroma), dHue = Math.hypot(s.a - ref.a, s.b - ref.b);
  chk('tone: lightness', s.L, dL <= 6, `ref ${ref.L} (within 6)`);
  chk('tone: colourfulness', s.chroma, dChroma <= 0.22, `ref ${ref.chroma} (within 22%)`);
  chk('tone: hue', +dHue.toFixed(1), dHue <= 5, 'distance of the average colour from the reference (within 5)');
  chk('greenery', s.green, s.green >= ref.green * 0.7, `ref ${ref.green} (at least 70% of it)`);
  chk('detail', s.detail, s.landShare < 0.4 || s.detail >= ref.detail * (process.env.THIN ? 0.6 : 0.8), `ref ${ref.detail} (at least ${process.env.THIN ? 60 : 80}%)`);
  chk('blank areas', s.flat, s.flat <= ref.flat + (process.env.THIN ? 0.22 : 0.05), `ref ${ref.flat} (at most +${process.env.THIN ? 0.22 : 0.05})`);
  // WATER: the painting may not invent water where the guide has none (a highway read as a river, a park as a harbour), and must keep the water the guide has
  { const gF = path.join(BK, `${dir}-guide.png`), gsF = path.join(BK, `${dir}-guide-shore.png`);
    if (fs.existsSync(gF)) {
      const Z = 1024, rd = async (p) => sharp(p).ensureAlpha().resize(Z, Z, { fit: 'fill' }).raw().toBuffer(), fb = await rd(fin), gb = await rd(gF), sb = fs.existsSync(gsF) ? await rd(gsF) : null;
      const blue = (b, i) => b[i + 3] >= 128 && b[i + 2] - b[i] > 18 && b[i + 2] >= b[i + 1] * 0.8;
      // IN ARGONIAN LAND (MARSH): the water is dark green-grey swamp water, and pools among the stilt houses are part of the style: kept water is recognised in that colour, and extra water is not held against it (the streets are checked as strictly as anywhere)
      const marsh = !!process.env.MARSH, murky = (b, i) => b[i + 3] >= 128 && b[i + 1] >= b[i] && b[i + 2] >= b[i] - 2 && Math.max(b[i], b[i + 1], b[i + 2]) < 140;
      const n = Z * Z, gw = new Uint8Array(n), fw = new Uint8Array(n); let solid = 0, gCount = 0, gKept = 0;
      for (let i = 0; i < n; i++) { const o = i * 4; if (fb[o + 3] >= 128) solid++; fw[i] = blue(fb, o) || (marsh && murky(fb, o)) ? 1 : 0; gw[i] = blue(gb, o) || (sb && sb[o + 3] < 128) ? 1 : 0; }
      const R = 8, dil = new Uint8Array(n), tmp = new Uint8Array(n);   // (the guide's water, grown by 8 px = about 30 m: shores may differ a little)
      for (let y = 0; y < Z; y++) { let cnt = 0; for (let x = -R; x < Z; x++) { if (x + R < Z) cnt += gw[y * Z + x + R]; if (x - R - 1 >= 0) cnt -= gw[y * Z + x - R - 1]; if (x >= 0) tmp[y * Z + x] = cnt > 0 ? 1 : 0; } }
      for (let x = 0; x < Z; x++) { let cnt = 0; for (let y = -R; y < Z; y++) { if (y + R < Z) cnt += tmp[(y + R) * Z + x]; if (y - R - 1 >= 0) cnt -= tmp[(y - R - 1) * Z + x]; if (y >= 0) dil[y * Z + x] = cnt > 0 ? 1 : 0; } }
      // ONLY THE MAIN WATER HAS TO BE KEPT: rivers, creeks, lakes, harbours and coast. A body is main when it is large (0.2% of the picture or more) or long (a sixth of the picture or more);
      // a pond or a pool may be left out, or drawn somewhere else in its block, without failing the picture.
      const main = new Uint8Array(n);
      { const done = new Uint8Array(n);
        for (let i0 = 0; i0 < n; i0++) { if (!dil[i0] || done[i0]) continue; const st = [i0], pix = []; done[i0] = 1; let x0 = Z, x1 = 0, y0 = Z, y1 = 0, wet = 0;   // (bodies are found on the grown water, so a creek cut by its bridges is still one creek)
          while (st.length) { const i = st.pop(), x = i % Z, y = (i / Z) | 0; pix.push(i); if (gw[i]) { wet++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } for (const j of [x > 0 ? i - 1 : -1, x < Z - 1 ? i + 1 : -1, i - Z, i + Z]) if (j >= 0 && j < n && dil[j] && !done[j]) { done[j] = 1; st.push(j); } }
          if (wet / n >= 0.002 || Math.max(x1 - x0, y1 - y0) >= Z / 6) for (const i of pix) main[i] = 1; } }
      // (and it may run a little to one side of its mapped line, within about 75 m: a creek painted beside its line is still that creek)
      // (for this test only, a greyed or sunlit blue-green counts too: water under warm light or bridges' shade is still water)
      const near = new Uint8Array(n), wet = new Uint8Array(n);
      for (let i = 0; i < n; i++) { const o = i * 4; wet[i] = fw[i] || (fb[o + 3] >= 128 && fb[o + 1] - fb[o] > 3 && fb[o + 2] - fb[o] > 0 && fb[o + 2] >= fb[o + 1] * 0.86) || (fb[o + 3] >= 128 && fb[o + 2] - fb[o] >= 4 && fb[o + 1] >= fb[o] && fb[o + 2] >= fb[o + 1]) ? 1 : 0; }   // (slate water under an ash sky counts as well)
      { const K = 20, row = new Uint8Array(n);
        for (let y = 0; y < Z; y++) { let cnt = 0; for (let x = -K; x < Z; x++) { if (x + K < Z) cnt += wet[y * Z + x + K]; if (x - K - 1 >= 0) cnt -= wet[y * Z + x - K - 1]; if (x >= 0) row[y * Z + x] = cnt > 0 ? 1 : 0; } }
        for (let x = 0; x < Z; x++) { let cnt = 0; for (let y = -K; y < Z; y++) { if (y + K < Z) cnt += row[(y + K) * Z + x]; if (y - K - 1 >= 0) cnt -= row[(y - K - 1) * Z + x]; if (y >= 0) near[y * Z + x] = cnt > 0 ? 1 : 0; } } }
      let gone = 0; for (let i = 0; i < n; i++) { if (fb[i * 4 + 3] < 128) gone++; if (gw[i] && main[i] && fb[i * 4 + 3] >= 128 && gb[i * 4 + 3] >= 128) { gCount++; if (near[i]) gKept++; } }
      // invented water: only a LARGE connected body counts (ponds, park pools and water between buildings are fine): 0.5% of the picture, about 125 m square
      // A POND NEVER FAILS A PICTURE (the owner's rule), in a park or on open land: a body of painted water that stays clear of the edge and is pond-shaped
      // (not a long ribbon, as a road read as a river would be) does not count. All such ponds together up to 8% of the picture, which no pond reaches and a field turned into a sea does.
      const inv = new Uint8Array(n); for (let i = 0; i < n; i++) inv[i] = fw[i] && !dil[i] ? 1 : 0;
      { const done = new Uint8Array(n), ponds = []; let pondSum = 0;
        for (let i0 = 0; i0 < n; i0++) { if (!inv[i0] || done[i0]) continue; const st = [i0], pix = []; done[i0] = 1; let x0 = Z, x1 = 0, y0 = Z, y1 = 0, edge = false;
          while (st.length) { const i = st.pop(), x = i % Z, y = (i / Z) | 0; pix.push(i); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); if (x < 3 || x >= Z - 3 || y < 3 || y >= Z - 3) edge = true; for (const j of [x > 0 ? i - 1 : -1, x < Z - 1 ? i + 1 : -1, i - Z, i + Z]) if (j >= 0 && j < n && inv[j] && !done[j]) { done[j] = 1; st.push(j); } }
          const w = x1 - x0 + 1, h = y1 - y0 + 1;
          if (!edge && pix.length / (w * h) >= 0.35 && Math.max(w, h) <= 3 * Math.min(w, h)) { ponds.push(pix); pondSum += pix.length; } }
        if (solid && pondSum / solid <= 0.08) for (const p of ponds) for (const i of p) inv[i] = 0; }
      const seen = new Uint8Array(n), bigM = new Uint8Array(n); let bigSum = 0, bigMax = 0;
      for (let i0 = 0; i0 < n; i0++) { if (!inv[i0] || seen[i0]) continue; const st = [i0], pix = []; seen[i0] = 1; let area = 0; while (st.length) { const i = st.pop(); area++; pix.push(i); const x = i % Z; for (const j of [x > 0 ? i - 1 : -1, x < Z - 1 ? i + 1 : -1, i - Z, i + Z]) if (j >= 0 && j < n && inv[j] && !seen[j]) { seen[j] = 1; st.push(j); } } if (area / n >= 0.005) { for (const i of pix) bigM[i] = 1; bigSum += area; if (area > bigMax) bigMax = area; } }
      const ex = solid ? bigSum / solid : 0;
      if (process.env.DEBUG_WATER) { const ov = Buffer.from(fb); for (let i = 0; i < n; i++) if (bigM[i]) { ov[i * 4] = 255; ov[i * 4 + 1] = 0; ov[i * 4 + 2] = 255; } await sharp(ov, { raw: { width: Z, height: Z, channels: 4 } }).flatten({ background: '#333' }).jpeg({ quality: 80 }).toFile(path.join(BK, dir + '-water-debug.jpg')); }
      // AND NONE THAT RUNS OFF THE EDGE, however small: the neighbour's picture will not carry it on, and it is left cut off (the owner's rule). About 45 m square and up, or a tenth of that along the edge
      let cutOff = 0;
      { const done = new Uint8Array(n), all = new Uint8Array(n); for (let i = 0; i < n; i++) all[i] = fw[i] && !dil[i] ? 1 : 0;
        for (let i0 = 0; i0 < n; i0++) { if (!all[i0] || done[i0]) continue; const st = [i0]; done[i0] = 1; let area = 0, edge = 0; while (st.length) { const i = st.pop(), x = i % Z, y = (i / Z) | 0; area++; if (x < 3 || x >= Z - 3 || y < 3 || y >= Z - 3) edge++; for (const j of [x > 0 ? i - 1 : -1, x < Z - 1 ? i + 1 : -1, i - Z, i + Z]) if (j >= 0 && j < n && all[j] && !done[j]) { done[j] = 1; st.push(j); } } if (area / n >= 0.0007 && edge >= 3 * 12) cutOff++; } }
      if (!marsh) chk('water cut off at the edge', cutOff, cutOff === 0, 'no water the map does not have running off the picture');
      if (!marsh) chk('invented water', +ex.toFixed(4), ex === 0, 'no large body of painted water where the guide has none (ponds and pools are fine)');
      if (gCount > 2000 && gone / n < 0.03) chk('water kept', +(gKept / gCount).toFixed(2), gKept / gCount >= 0.6, 'the rivers, creeks, lakes and coast of the guide are painted as water: at least 60% of them (ponds do not count)');
    }
  }
  const pf = path.join(BK, `${dir}-guide.png.piers.json`);
  if (fs.existsSync(pf) && S) {
    const south = Number(S), west = Number(W), north = Number(N), east = Number(E), WORLD = 256 * 2 ** 18;
    const wx = (lng) => ((lng + 180) / 360) * WORLD, wy = (lat) => { const q = Math.sin((lat * Math.PI) / 180); return (0.5 - Math.log((1 + q) / (1 - q)) / (4 * Math.PI)) * WORLD; };
    const x0 = Math.floor(wx(west)), y0 = Math.floor(wy(north));
    const { data, info } = await sharp(fin).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const els = JSON.parse(fs.readFileSync(pf, 'utf8')).elements.filter((x) => x.geometry && x.geometry.length >= 2);
    const alphaAt = (x, y) => (x < 0 || y < 0 || x >= info.width || y >= info.height ? 0 : data[(y * info.width + x) * 4 + 3]);
    // piers: a painted pier is there (the picture is not see-through along its length)
    // (where piers run on past an edge of the cell the renderer sinks them into the water over the last 60 m, see render-worker.mjs: that strip is not asked about)
    const all = els.filter((e) => e.tags?.man_made === 'pier').flatMap((e) => e.geometry), sunk = Math.round(70 / ((40075016.686 * Math.cos((north * Math.PI) / 180)) / WORLD));
    const left = all.some((g) => g.lon < west) ? sunk : 0, top = all.some((g) => g.lat > north) ? sunk : 0, right = info.width - (all.some((g) => g.lon > east) ? sunk : 0), foot = info.height - (all.some((g) => g.lat < south) ? sunk : 0);
    let piers = 0, pierOk = 0;
    for (const e of els) { if (e.tags?.historic === 'ship') continue; const pts = e.geometry.map((p) => [wx(p.lon) - x0, wy(p.lat) - y0]); if (pts.every((p) => p[0] < -5 || p[0] > info.width + 5 || p[1] < -5 || p[1] > info.height + 5)) continue; let n = 0, ok = 0; for (let i = 0; i + 1 < pts.length; i++) { const steps = Math.max(2, Math.round(Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) / 6)); for (let t = 0; t <= steps; t++) { const x = Math.round(pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t / steps), y = Math.round(pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t / steps); if (x < left || y < top || x >= right || y >= foot) continue; n++; if (alphaAt(x, y) > 200) ok++; } } if (n >= 4) { piers++; if (ok / n >= 0.8) pierOk++; } }
    chk('piers painted', `${pierOk}/${piers}`, piers === 0 || pierOk / piers >= 0.9, 'every pier is there (at least 90% of them)');
    // ships: whole = nothing painted touches the top, left or bottom edge of the ship's room (a cut-off mast or hull ends in a straight edge)
    for (const e of els.filter((x) => x.tags?.historic === 'ship')) {
      const lats = e.geometry.map((p) => p.lat), lons = e.geometry.map((p) => p.lon), lenM = Math.max((Math.max(...lats) - Math.min(...lats)) * 111000, (Math.max(...lons) - Math.min(...lons)) * 93000);
      if (lenM < 120) continue;   // (only the big ships are held to this)
      const midX = wx((Math.min(...lons) + Math.max(...lons)) / 2) - x0, midY = wy((Math.min(...lats) + Math.max(...lats)) / 2) - y0;
      if (midX < 0 || midY < 0 || midX >= info.width || midY >= info.height) continue;   // (a ship moored outside this cell is its neighbour's: the list reaches past the edges)
      const up = Math.min(100, lenM / 2.4) / 111000, pad = 40 / 111000, padLon = 80 / 93000;
      const rx0 = Math.round(wx(Math.min(...lons) - padLon) - x0), rx1 = Math.round(wx(Math.max(...lons) + padLon) - x0), ry0 = Math.round(wy(Math.max(...lats) + up + pad) - y0), ry1 = Math.round(wy(Math.min(...lats) - pad) - y0);
      let edge = 0, len = 0; for (let x = rx0; x <= rx1; x += 2) { for (const y of [ry0 + 3, ry1 - 3]) { len++; if (alphaAt(x, y) > 200) edge++; } } for (let y = ry0; y <= ry1; y += 2) { len++; if (alphaAt(rx0 + 3, y) > 200) edge++; }
      // the ship must also be there at all
      let inside = 0, tot = 0; for (let y = ry0; y <= ry1; y += 4) for (let x = rx0; x <= rx1; x += 4) { tot++; if (alphaAt(x, y) > 200) inside++; }
      chk(`ship ${e.tags?.name ?? e.id}`, `painted ${(inside / tot * 100).toFixed(0)}%, touching its edge ${(edge / Math.max(1, len) * 100).toFixed(1)}%`, true, 'noted only: a docked ship never fails a picture (another realm)');
    }
  }
  const bad = res.filter((r) => !r.ok);
  for (const r of res) console.log((r.ok ? 'ok  ' : 'FAIL') + ' ' + r.name.padEnd(30) + String(r.val).padEnd(34) + r.note);
  console.log(bad.length ? `QA FAIL (${bad.length}): ${bad.map((r) => r.name).join(', ')}` : 'QA PASS');
}
else console.log('usage: stats | qa | grade');
