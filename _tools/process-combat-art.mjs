// Cuts the magenta out of the raid art and writes small transparent images for the game:
//   node _tools/process-raid-art.mjs [name ...]
// Input:  _data/raid/<name>.png (enemy sprite sheets, 2x2 frames: walk, walk, attack, dead; and first-person gun views)
// Output: public/raid/enemies/<name>-<0..3>.webp, public/raid/guns/<name>.webp and public/raid/manifest.json
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(import.meta.dirname, '..');
const IN = path.join(ROOT, '_data', 'combat');
const OUT = path.join(ROOT, 'public', 'combat');
fs.mkdirSync(path.join(OUT, 'enemies'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'weapons'), { recursive: true });
const manifestFile = path.join(OUT, 'manifest.json');
const manifest = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')) : { enemies: {}, weapons: {} };

const ENEMY = new Set(['skeleton','wight','bandit','banditmaned','banditscale','brassspider','brasssphere','marshcrab','rathide','troll','sabretiger','mammoth','giant','vampire','sorcerer','dremora','frostspider','gjenganger','vampirelord','stormgolem','colossus','dragon','dragonb','dragonh']);

/** Raw RGBA of an image region with the magenta background made transparent. */
async function keyed(input, region) {
  let img = sharp(input);
  if (region) img = img.extract(region);
  const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    // how magenta a pixel is: both red and blue well above green (skin, fur and metal are not)
    const m = Math.min(r, b) - g;
    let a = 255;
    if (m > 40) a = 0;
    else if (m > 12) a = Math.round(255 * (40 - m) / 28);
    if (a < 255) {
      // the edge keeps no pink: pull red and blue down toward green
      data[i] = Math.min(r, g + 24);
      data[i + 2] = Math.min(b, g + 24);
    }
    data[i + 3] = a;
  }
  return { data, width: info.width, height: info.height };
}

/** The box around the picture: the rows and columns with real substance (a few stray pixels of glow do not count). */
function bounds({ data, width, height }) {
  const cols = new Array(width).fill(0), rows = new Array(height).fill(0);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (data[(y * width + x) * 4 + 3] > 100) { cols[x]++; rows[y]++; }
  }
  const first = (counts, min) => counts.findIndex((n) => n >= min);
  const last = (counts, min) => counts.length - 1 - [...counts].reverse().findIndex((n) => n >= min);
  const x0 = first(cols, 6), x1 = last(cols, 6), y0 = first(rows, 6), y1 = last(rows, 6);
  return x0 < 0 || y0 < 0 || x1 < x0 || y1 < y0 ? null : { left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
}

const names = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(IN).filter((f) => f.endsWith('.png')).map((f) => f.replace('.png', ''));
for (const name of names) {
  const file = path.join(IN, `${name}.png`);
  if (!fs.existsSync(file)) { console.log(name, 'missing'); continue; }
  const meta = await sharp(file).metadata();
  const W = meta.width, H = meta.height;
  if (/^dragonc[0-9]$/.test(name) || /^dragont[0-9]$/.test(name) || /^dragonq[0-9]{1,2}$/.test(name) || /^dragonr[0-9]$/.test(name) || /^dragonf[0-9]$/.test(name) || /^dragonu[0-9]{2}$/.test(name) || /^dragonv[0-9]{2}$/.test(name) || name === 'dragong') {
    // one whole dragon in one picture (head, neck, body and wings together): kept whole, up to 760 px on its longer side
    const k = await keyed(file);
    for (let i = 0; i < k.data.length; i += 4) { const g = k.data[i + 1]; if (k.data[i + 2] > g + 12) k.data[i + 2] = g + 12; if (k.data[i] > g + 90 && k.data[i + 2] > 120) k.data[i] = g + 90; }
    const box = bounds(k);
    if (!box) { console.log(name, 'nothing left'); continue; }
    const scale = Math.min(1, 760 / Math.max(box.width, box.height));
    const w = Math.round(box.width * scale), h = Math.round(box.height * scale), idx = name === 'dragong' ? 0 : name.startsWith('dragonu') ? ({ 1: 0, 2: 1, 6: 2, 7: 3 }[Number(name[7])] ?? 0) * 3 + Number(name[8]) : name.startsWith('dragonv') ? ({ 1: 0, 7: 1, 2: 2, 6: 3 }[Number(name[7])] ?? 0) * 3 + Number(name[8]) : Number(name.slice(7)), key = name === 'dragong' ? 'dragong' : name.startsWith('dragont') ? 'dragont' : name.startsWith('dragonq') ? 'dragonq' : name.startsWith('dragonr') ? 'dragonr' : name.startsWith('dragonf') ? 'dragonf' : name.startsWith('dragonu') ? 'dragonu' : name.startsWith('dragonv') ? 'dragonv' : 'dragonc';
    await sharp(k.data, { raw: { width: k.width, height: k.height, channels: 4 } }).extract(box).resize(w, h).webp({ quality: 88, alphaQuality: 95 }).toFile(path.join(OUT, 'enemies', `${key}-${idx}.webp`));
    manifest.enemies[key] ??= { frames: [] };
    manifest.enemies[key].frames[idx] = { file: `enemies/${key}-${idx}.webp`, w, h };
    console.log(name, `${w}x${h}`);
  } else if (ENEMY.has(name)) {
    // four quadrants, with a margin so the thin dividing lines are left out
    const qw = Math.floor(W / 2), qh = Math.floor(H / 2), pad = 10;
    const frames = [];
    for (let q = 0; q < 4; q++) {
      const region = { left: (q % 2) * qw + pad, top: Math.floor(q / 2) * qh + pad, width: qw - pad * 2, height: qh - pad * 2 };
      const k = await keyed(file, region);
      if (name === 'dragonh' || name === 'dragonb') {
        // no magenta left in the edges: blue is held to the level of green, and the neck of a head fades out before the end of its picture
        for (let i = 0; i < k.data.length; i += 4) { const g = k.data[i + 1]; if (k.data[i + 2] > g + 12) k.data[i + 2] = g + 12; if (k.data[i] > g + 90 && k.data[i + 2] > 120) k.data[i] = g + 90; }
        if (name === 'dragonh') for (let y = Math.floor(k.height * 0.78); y < k.height; y++) { const a = Math.max(0, 1 - (y - k.height * 0.78) / (k.height * 0.17)); for (let x = 0; x < k.width; x++) k.data[(y * k.width + x) * 4 + 3] = Math.round(k.data[(y * k.width + x) * 4 + 3] * a); }
      }
      const box = bounds(k);
      frames.push({ k, box });
    }
    // one scale for the whole sheet: the tallest frame (a walking pose) becomes 340 px high
    const tallest = Math.max(...frames.map((f) => f.box?.height ?? 0));
    const scale = Math.min(1, (name === 'dragonh' ? 500 : 340) / tallest);
    const list = [];
    for (let q = 0; q < 4; q++) {
      const { k, box } = frames[q];
      if (!box) continue;
      const out = path.join(OUT, 'enemies', `${name}-${q}.webp`);
      const w = Math.max(1, Math.round(box.width * scale)), h = Math.max(1, Math.round(box.height * scale));
      await sharp(k.data, { raw: { width: k.width, height: k.height, channels: 4 } }).extract(box).resize(w, h).webp({ quality: 88, alphaQuality: 95 }).toFile(out);
      list.push({ file: `enemies/${name}-${q}.webp`, w, h });
    }
    manifest.enemies[name] = { frames: list };
    console.log(name, 'frames', list.map((f) => `${f.w}x${f.h}`).join(' '));
  } else {
    const k = await keyed(file);
    // a first-person gun has no soft edge worth keeping, and the backdrop has a glow: anything faint goes
    for (let i = 3; i < k.data.length; i += 4) if (k.data[i] < 150) k.data[i] = 0;
    const box = bounds(k);
    if (!box) { console.log(name, 'nothing left'); continue; }
    const scale = Math.min(1, 640 / box.width);
    const w = Math.round(box.width * scale), h = Math.round(box.height * scale);
    await sharp(k.data, { raw: { width: k.width, height: k.height, channels: 4 } }).extract(box).resize(w, h).webp({ quality: 86, alphaQuality: 95 }).toFile(path.join(OUT, 'weapons', `${name}.webp`));
    manifest.weapons[name] = { file: `weapons/${name}.webp`, w, h };
    console.log(name, `${w}x${h}`);
  }
}
fs.writeFileSync(manifestFile, JSON.stringify(manifest));
