// One SAMPLE SHEET of houses for each style, CUT from that style's approved downtown painting (nothing is painted): four different ordinary houses on white. For showing the painter the
// neighbour's style along an edge, instead of a slice of the neighbour's own painting (which it once drew into the picture). A small text model only says where single houses are.
//   node _tools/cut-house-sheets.mjs [style ...]     (REDO=1 cuts again)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.join(ROOT, '_tools', 'style-houses'), BK = path.join(ROOT, '_data', 'atlas-bake');
fs.mkdirSync(OUT, { recursive: true });
const key = fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').match(/^GEMINI_API_KEY\s*=\s*"?([^"\r\n]+)/m)[1].trim();
const w = fs.readFileSync(path.join(ROOT, '_tools', 'render-worker.mjs'), 'utf8'), a = w.indexOf('const EXEMPLAR = ') + 'const EXEMPLAR = '.length;
const EXEMPLAR = new Function('return ' + w.slice(a, w.indexOf('};', a) + 1))();
for (const style of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(EXEMPLAR)) {
  const out = path.join(OUT, style + '.webp');
  if (fs.existsSync(out) && !process.env.REDO) continue;
  const ex = [EXEMPLAR[style], EXEMPLAR[style] + '-2km'].map((d) => path.join(BK, d + '-final.png')).find((f) => fs.existsSync(f));
  if (!ex) { console.log(style, 'no painting on this computer'); continue; }
  const m = await sharp(ex).metadata(), S = Math.round(m.width * 0.3), tiles = [];
  // (look at four separate windows round the middle, one house from each, so they differ)
  for (const [fx, fy] of [[0.18, 0.18], [0.52, 0.22], [0.2, 0.55], [0.55, 0.55], [0.36, 0.36]]) {
    if (tiles.length === 4) break;
    const left = Math.round(m.width * fx), top = Math.round(m.height * fy);
    const win = await sharp(ex).extract({ left, top, width: S, height: S }).flatten({ background: '#e4e4e4' }).png().toBuffer();
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${key}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ inlineData: { mimeType: 'image/png', data: win.toString('base64') } }, { text: 'This is part of an aerial painting of a town. Find the ONE ordinary house or shop (not a tower, temple or palace) that best shows the local architecture, stands clear of its neighbours, and is large enough to see its walls, roof and windows. Answer as JSON only: {"box":[ymin,xmin,ymax,xmax]} in 0-1000 coordinates, tight around that one building.' }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0 } }) });
    const j = await r.json();
    let b; try { const t = JSON.parse(j.candidates[0].content.parts.map((p) => p.text ?? '').join('')); b = (Array.isArray(t) ? t[0] : t).box; } catch { continue; }
    const [y0, x0, y1, x1] = b.map((v) => (v / 1000) * S), pad = Math.max(x1 - x0, y1 - y0) * 0.06;
    const l = Math.max(0, Math.round(x0 - pad)), t = Math.max(0, Math.round(y0 - pad)), cw = Math.min(S - l, Math.round(x1 - x0 + pad * 2)), ch = Math.min(S - t, Math.round(y1 - y0 + pad * 2));
    if (cw < 60 || ch < 60 || cw > S * 0.6 || ch > S * 0.6) continue;
    tiles.push(await sharp(win).extract({ left: l, top: t, width: cw, height: ch }).resize(460, 460, { fit: 'contain', background: '#ffffff' }).png().toBuffer());
  }
  if (tiles.length < 3) { console.log(style, 'only', tiles.length, 'houses found'); continue; }
  await sharp({ create: { width: 1024, height: 1024, channels: 3, background: '#ffffff' } }).composite(tiles.map((input, i) => ({ input, left: 34 + (i % 2) * 496, top: 34 + Math.floor(i / 2) * 496 }))).webp({ quality: 92 }).toFile(out);
  console.log(style, tiles.length, 'houses cut from', path.basename(ex));
}
// (a sheet of all the sheets, to look over)
const have = fs.readdirSync(OUT).filter((f) => f.endsWith('.webp')).sort();
const cells = await Promise.all(have.map(async (f, i) => ({ input: await sharp(path.join(OUT, f)).resize(400, 400).composite([{ input: Buffer.from(`<svg width="400" height="400"><rect width="400" height="34" fill="#222"/><text x="10" y="25" font-size="24" fill="#fff" font-family="Arial">${f.replace('.webp', '')}</text></svg>`) }]).png().toBuffer(), left: (i % 4) * 406, top: Math.floor(i / 4) * 406 })));
await sharp({ create: { width: 4 * 406, height: Math.ceil(have.length / 4) * 406, channels: 3, background: '#777' } }).composite(cells).png().toFile(path.join(ROOT, '_data', 'house-sheets.png'));
