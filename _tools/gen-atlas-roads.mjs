// Paints the road pieces of the Town Atlas for one style, each repainted from an exact guide (so its shape is right): straight stretches in three widths, T, four-way and Y junctions, a roundabout and a dead end.
//   node _tools/gen-atlas-roads.mjs <style> [piece ...]       -> _data/atlas-art/<style>/roads/<piece>.png ; then   node _tools/gen-atlas-roads.mjs <style> --pack   -> public/atlas/<style>/roads/*.webp + roads.json
// One picture is 24 m across. The straights are made to repeat top to bottom (the ends blended), so a road is laid by repeating one along it.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const [style, ...rest] = process.argv.slice(2);
const STYLE = { hlaalu: 'a sun-baked coastal trading town: warm sandy cobblestones and setts, packed pale earth, worn flagstones, weeds and dry grass in the joints and along the edges, timber and clay-tile town' }[style];
if (!STYLE) { console.log('usage: <style> [piece...|--pack]'); process.exit(1); }
const OUT = path.join(ROOT, '_data', 'atlas-art', style, 'roads'); fs.mkdirSync(OUT, { recursive: true });
const S = 1024, M = 24, px = (m) => Math.round((m / M) * S);
const W = { lane: 5, road: 9, great: 14 };
const bg = '#7d6d4c', fg = '#4f4f52';
const svg = (inner) => Buffer.from(`<svg width="${S}" height="${S}" xmlns="http://www.w3.org/2000/svg"><rect width="${S}" height="${S}" fill="${bg}"/>${inner}</svg>`);
const bar = (x0, y0, x1, y1, w) => `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" stroke="${fg}" stroke-width="${w}" stroke-linecap="butt"/>`;
const c = S / 2;
const GUIDES = {};
for (const k of Object.keys(W)) { GUIDES[`straight-${k}`] = svg(bar(c, 0, c, S, px(W[k]))); GUIDES[`straight-${k}-avenue`] = GUIDES[`straight-${k}`]; GUIDES[`straight-${k}-sparse`] = GUIDES[`straight-${k}`]; }
GUIDES['tee'] = svg(bar(c, 0, c, c, px(W.road)) + bar(0, c, S, c, px(W.road)));      // a road ending at a cross road (its legs: up, left, right)
GUIDES['cross'] = svg(bar(c, 0, c, S, px(W.road)) + bar(0, c, S, c, px(W.road)));
GUIDES['wye'] = svg(bar(c, c, c, S, px(W.road)) + bar(c, c, 0.12 * S, 0.12 * S, px(W.road)) + bar(c, c, 0.88 * S, 0.12 * S, px(W.road)));
GUIDES['round'] = svg(`<circle cx="${c}" cy="${c}" r="${px(7.5)}" fill="none" stroke="${fg}" stroke-width="${px(5)}"/><circle cx="${c}" cy="${c}" r="${px(2.5)}" fill="#6f8a4a"/>` + bar(c, 0, c, c - px(7.5), px(W.road)) + bar(c, c + px(7.5), c, S, px(W.road)) + bar(0, c, c - px(7.5), c, px(W.road)) + bar(c + px(7.5), c, S, c, px(W.road)));
GUIDES['end'] = svg(bar(c, 0, c, c + px(2), px(W.road)) + `<circle cx="${c}" cy="${c + px(2)}" r="${px(W.road) / 2}" fill="${fg}"/>`);
const VARIANTS = { 'straight-road-avenue': 2, 'straight-great-avenue': 1, 'straight-road-sparse': 2, 'straight-lane-sparse': 2, 'straight-lane': 2, 'straight-road': 2, 'straight-great': 2, tee: 2, cross: 2, wye: 1, round: 1, end: 1 };
const JOBS = [];
for (const [k, n] of Object.entries(VARIANTS)) for (let i = 0; i < n; i++) JOBS.push(`${k}-${i}`);

if (rest.includes('--pack')) {
  const meta = {}; const dst = path.join(ROOT, 'public', 'atlas', style, 'roads'); fs.mkdirSync(dst, { recursive: true });
  for (const name of JOBS) {
    const f = path.join(OUT, `${name}.png`); if (!fs.existsSync(f)) continue;
    let img = sharp(f).resize(S, S, { fit: 'fill' });
    if (name.startsWith('straight')) {
      // made to repeat top to bottom: the last rows are laid over the first rows with a fade, and cut off
      const B = 160, raw = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true }), d = raw.data, H2 = S - B, out = Buffer.alloc(S * H2 * 4);
      for (let y = 0; y < H2; y++) for (let x = 0; x < S; x++) for (let k = 0; k < 4; k++) {
        let v = d[(y * S + x) * 4 + k];
        if (y < B) { const t = y / B, w = d[((H2 + y) * S + x) * 4 + k]; v = w * (1 - t) + v * t; }
        out[(y * S + x) * 4 + k] = v;
      }
      img = sharp(out, { raw: { width: S, height: H2, channels: 4 } });
    }
    await img.webp({ quality: 88 }).toFile(path.join(dst, `${name}.webp`));
    meta[name] = true;
  }
  fs.writeFileSync(path.join(ROOT, 'public', 'atlas', style, 'roads.json'), JSON.stringify({ size: S, metres: M, widths: W, pieces: Object.keys(meta) }));
  console.log('packed', Object.keys(meta).length); process.exit(0);
}
const only = rest.filter((x) => !x.startsWith('--'));
for (const name of JOBS) {
  if (only.length && !only.some((o) => name.startsWith(o))) continue;
  const file = path.join(OUT, `${name}.png`);
  if (fs.existsSync(file) && !process.env.REDO) continue;
  const kind = name.replace(/-\d+$/, '');
  const guide = await sharp(GUIDES[kind]).png().toBuffer();
  const what = kind.startsWith('straight') ? 'a straight stretch of a path running top to bottom' : kind === 'tee' ? 'a T junction: a path running left to right across the picture with another path joining it from the top' : kind === 'cross' ? 'a four-way crossing of two paths' : kind === 'wye' ? 'a Y junction where a path from the bottom splits into two paths going to the upper left and upper right' : kind === 'round' ? 'a small roundabout (a ring path round a grassy island) with four paths joining it' : 'a path that ends in a rounded dead end';
  const prompt = `The picture is a flat guide seen from directly above: the grey is the surface of ${what}, and the brown round it is the verge. Repaint it EXACTLY as a real, realistic top-down aerial picture of this path in ${STYLE}: the path surface is worn cobblestones, setts, flagstones and packed earth with believable wear, a few ruts from carts, small stones and weeds in the joints; the verge is trodden earth, dry grass, weeds and small stones, with a soft uneven edge where the path meets it. Keep the path's shape, width and position exactly as in the guide. ${kind.endsWith('-avenue') ? ' A regular avenue: a row of the same mature broadleaf trees stands along each side of the path at even spacing, their round green canopies overhanging the edges of the path and casting soft dappled shadows across it.' : kind.endsWith('-sparse') ? ' A few trees (three or four, of different sizes) stand here and there at the sides of the path at uneven distances, their canopies overhanging the path in places and casting soft shadows; most of the path is open.' : ''} There are NO buildings, NO vehicles, NO people, NO painted lines, NO modern materials (no asphalt, no concrete kerbs, no road markings), no text. Straight-down orthographic view, soft light from the upper left, soft shadows, fills the whole square edge to edge. ${kind.startsWith('straight') ? 'The top and bottom edges should look alike, as the picture will repeat along the path.' : ''}`;
  let ok = false;
  for (let a = 0; a < 3 && !ok; a++) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType: 'image/png', data: guide.toString('base64') } }] }], generationConfig: { responseModalities: ['IMAGE'] } }) });
    const j = await r.json(); const img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
    if (!img) { console.log(name, 'no image, retrying'); continue; }
    fs.writeFileSync(file, Buffer.from(img.inlineData.data, 'base64')); ok = true; console.log('wrote', name);
  }
}
