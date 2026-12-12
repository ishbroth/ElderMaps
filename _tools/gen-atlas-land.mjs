// Paints the open-land "wallpaper" and the plazas of the Town Atlas for one style (one repeating cloth of land with its trees, rocks and shrubs, laid under every open area), and makes them seamless.
//   node _tools/gen-atlas-land.mjs <style> [name ...]     names: land-0..3 dusty-0 forest-0..1 plaza-0..3     -> _data/atlas-art/<style>/land/<name>.png
//   node _tools/gen-atlas-land.mjs <style> --pack         -> public/atlas/<style>/land/<name>.webp (the wallpapers made seamless) + land.json   (the old ground textures are kept in _data/art-backups/)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const [style, ...rest] = process.argv.slice(2);
const STYLE = { hlaalu: 'a sun-baked coastal trading land: dry golden grass, pale sandy earth, scrub, warm sandstone rocks, olive and fig trees, cypress, flowering shrubs, a few palms; sun-warmed, lived-in' }[style];
if (!STYLE) { console.log('usage: <style> [name...|--pack]'); process.exit(1); }
const OUT = path.join(ROOT, '_data', 'atlas-art', style, 'land'); fs.mkdirSync(OUT, { recursive: true });
const LOOK = 'Realistic painted video-game concept art, a perfectly straight-down orthographic aerial view (no perspective), rich believable detail, natural materials, soft light from the upper left with soft shadows, no buildings, no roads, no paths, no people, no vehicles, no text.';
const WALL = (what) => `A top-down picture of ${what} in ${STYLE}. It fills the whole square picture edge to edge and is an even, seamless repeating cloth of land: the same kind of detail everywhere, nothing large in the middle, nothing standing out, so it can be laid down again and again like wallpaper. ${LOOK}`;
const JOBS = {
  'land-0': WALL('open land of dry golden grass and pale earth with scattered small olive trees, shrubs, a few stones and rocks'),
  'land-1': WALL('open meadow-scrub: tufts of grass, low thorny shrubs, wildflowers, flat stones, and the odd fig tree and cypress'),
  'land-2': WALL('a loose grove of mixed trees (olive, fig, cypress, a few palms) with grass and fallen leaves between them, soft shadows'),
  'land-3': WALL('sun-baked open ground: sandy earth with patches of dry grass, small rocks, low shrubs and a few scattered trees'),
  'dusty-0': WALL('a dusty rocky waste lot: packed pale dirt, gravel, scattered stones and rocks, a little dry weed, ash-coloured patches, no trees'),
  'forest-0': WALL('dense woodland seen from above: the closed canopy of many trees (olive, oak, cypress) in many greens with dark gaps and soft shadows'),
  'forest-1': WALL('a thick palm and broadleaf grove seen from above: overlapping canopies and fronds in many greens with dark gaps and soft shadows'),
  'plaza-0': `A top-down picture of a paved town plaza in ${STYLE}: a ring of large sandstone flagstones round a carved stone fountain basin in the middle, with a pattern of lighter and darker stone laid in rings, worn and weathered, moss in the joints. It fills the whole square picture edge to edge. ${LOOK}`,
  'plaza-1': `A top-down picture of a paved market square in ${STYLE}: elaborate stonework of tiles in a geometric star and diamond pattern in cream, ochre and terracotta, worn and weathered, with a small low stone well in the middle. It fills the whole square picture edge to edge. ${LOOK}`,
  'plaza-2': `A top-down picture of a paved courtyard in ${STYLE}: large irregular flagstones with moss and weeds in the joints, four small trees in square stone planters near the corners and a worn paved cross pattern. It fills the whole square picture edge to edge. ${LOOK}`,
  'plaza-3': `A top-down picture of a stone terrace in ${STYLE}: herringbone brick and sandstone paving in bands, a central circular medallion of dark and pale stone, small potted shrubs at the edges. It fills the whole square picture edge to edge. ${LOOK}`,
};
const S = 1024;
if (rest.includes('--pack')) {
  const dst = path.join(ROOT, 'public', 'atlas', style, 'land'); fs.mkdirSync(dst, { recursive: true });
  const names = [];
  for (const name of Object.keys(JOBS)) {
    const f = path.join(OUT, `${name}.png`); if (!fs.existsSync(f)) continue;
    if (name.startsWith('plaza')) { await sharp(f).resize(768, 768).webp({ quality: 88 }).toFile(path.join(dst, `${name}.webp`)); names.push(name); continue; }
    // seamless: the picture is blended with a copy of itself shifted half way across and down, so its own edges are replaced by what lay in the middle
    const { data } = await sharp(f).resize(S, S, { fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const out = Buffer.alloc(S * S * 3), h = S / 2;
    const m1 = (t) => Math.min(1, Math.max(0, (1 - Math.abs((2 * t) / S - 1)) * 2.4));
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const w = m1(x) * m1(y), sx = (x + h) % S, sy = (y + h) % S;
      for (let k = 0; k < 3; k++) out[(y * S + x) * 3 + k] = data[(y * S + x) * 3 + k] * w + data[(sy * S + sx) * 3 + k] * (1 - w);
    }
    await sharp(out, { raw: { width: S, height: S, channels: 3 } }).webp({ quality: 86 }).toFile(path.join(dst, `${name}.webp`)); names.push(name);
  }
  fs.writeFileSync(path.join(ROOT, 'public', 'atlas', style, 'land.json'), JSON.stringify({ names }));
  console.log('packed', names.length); process.exit(0);
}
const only = rest.filter((x) => !x.startsWith('--'));
for (const [name, prompt] of Object.entries(JOBS)) {
  if (only.length && !only.some((o) => name.startsWith(o))) continue;
  const file = path.join(OUT, `${name}.png`); if (fs.existsSync(file) && !process.env.REDO) continue;
  let ok = false;
  for (let a = 0; a < 3 && !ok; a++) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseModalities: ['IMAGE'] } }) });
    const j = await r.json(); const img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
    if (!img) { console.log(name, 'no image, retrying'); continue; }
    fs.writeFileSync(file, Buffer.from(img.inlineData.data, 'base64')); ok = true; console.log('wrote', name);
  }
}
