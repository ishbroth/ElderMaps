// Paints a whole stairwell SET for one style, as ONE staircase seen four ways (bottom from the back and the front, top from the back and the front), in Gemini.
//   node _tools/gen-stair-set.mjs <style> <switchback|spiral> [bb bf tb tf]       bb = bottom back (the hero), bf = bottom front, tb = top back, tf = top front
// The hero (bb) is painted first from an exact guide; every later picture is given the hero (and the earlier ones) as the SAME staircase to repeat from its own angle, with its own exact guide, then cut to the guide's outline.
// Files: switchback -> stair-u-back/front, stair-ud-back/front;  spiral -> stair-w-back/front, stair-wd-back/front (the names the game reads for that style). The earlier pictures are kept in _data/house/old-stairs.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { renderStair } from './stair-render.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const RAW = path.join(ROOT, '_data', 'house', 'raw'); fs.mkdirSync(RAW, { recursive: true });
const OLD = path.join(ROOT, '_data', 'house', 'old-stairs'); fs.mkdirSync(OLD, { recursive: true });
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const src = fs.readFileSync(path.join(ROOT, '_tools', 'gen-house-batch.mjs'), 'utf8');
const STYLES = new Function('return ' + src.slice(src.indexOf('const STYLES = {') + 'const STYLES = '.length, src.indexOf('\n};', src.indexOf('const STYLES = {')) + 2))();
const [style, kind, ...which] = process.argv.slice(2);
if (!KEY || !STYLES[style] || !['switchback', 'spiral', 'continuous'].includes(kind)) { console.log('usage: <style> <switchback|spiral> [bb bf tb tf]'); process.exit(1); }
const todo = which.length ? which : ['bb', 'bf', 'tb', 'tf'];

const NAME = { switchback: ['u', 'ud'], spiral: ['w', 'wd'], continuous: ['u', 'ud'] }[kind];
const SPEC = { bb: { top: false, open: 'back' }, bf: { top: false, open: 'front' }, tb: { top: true, open: 'back' }, tf: { top: true, open: 'front' } };
const fileOf = (k) => path.join(ROOT, 'public', 'house', style, `stair-${SPEC[k].top ? NAME[1] : NAME[0]}-${SPEC[k].open}.webp`);
const rawOf = (k) => path.join(RAW, `${style}-${kind}-${k}.png`);
const pngOf = async (f, w = 900) => (await sharp(f).flatten({ background: '#202020' }).resize(w, w, { fit: 'inside' }).png().toBuffer()).toString('base64');

const WHAT = {
  continuous: {
    bottom: (open) => `It is a staircase that goes CONTINUOUSLY up, with NO landing and no flat platform: one unbroken run of steps starting from the floor at the open end (${open === 'back' ? 'the upper-left edge' : 'the lower-right edge'}, no wall there) and climbing steadily, bending around in a U so that it comes back toward where it started and ends at the very top of the walls above the entrance, where it leaves through the ceiling. EVERY step of BOTH halves is drawn as its own clearly separate stone slab with its own edge, and BOTH halves climb. The first picture is a clay render of the exact shape.`,
    top: (open) => `It is the SAME continuous U-shaped staircase seen from the FLOOR ABOVE, looking down: the floor covers the room except for one opening, with a small landing at the open end (${open === 'back' ? 'the upper-left' : 'the lower-right'} edge) where the top step meets the floor; the steps go down into the opening and fade into black shadow.`,
  },
  switchback: {
    bottom: (open) => `It is a castle COMPANIONWAY: a stone switchback stair passage (two straight flights joined by a landing, the way a castle companionway winds up inside its tower wall) filling a square room, cut away. The first picture is a lit clay render of its EXACT shape: you come in at the open end (${open === 'back' ? 'the upper-left edge' : 'the lower-right edge'}, no wall there) and climb the first flight along one side of the room, away from the open end, up to a landing across the far end half way up the wall; there the staircase switches back and the second flight climbs the other side of the room, parallel to the first, to the very top of the walls at the open end, where it leaves through the ceiling to the next floor. BOTH flights go UP.`,
    top: (open) => `It is the SAME switchback staircase seen from the FLOOR ABOVE, looking down. The floor of the upper level covers the room except for one large rectangular opening; the only floor beside it is a small landing at the open end (${open === 'back' ? 'the upper-left' : 'the lower-right'} edge) where the TOP step of the staircase meets the floor and starts to go DOWN. The first steps below the landing go down into the opening and then the stairs descend, switching back at the half-way landing, into darkness: paint just a few of the top steps and let the rest fade into black shadow.`,
  },
  spiral: {
    bottom: (open) => `It is a SPIRAL staircase (a stair winding around a central column in one turn) filling a square cut-away room: you enter at floor level at the open end (${open === 'back' ? 'the upper-left edge' : 'the lower-right edge'}, no wall there) and the steps wind around the central column, climbing one full storey up to the very top of the walls, arriving at the top directly above where you entered, at the same open end, where the stair leaves through the ceiling to the next floor. The spiral makes ONE single turn only, and it ENDS at the top of the walls: nothing continues above it, no second flight, no extra steps, no balcony and no stair leaving the picture at the top; the top step simply meets the top edge of the room's walls right above where you came in. In the first picture the clay render already shows the EXACT spiral staircase: its lowest step lies on the middle of the open edge of the floor and the steps wind up around the central column, the top step ending just beside the lowest one. Keep every step, the column and the foot of the stair exactly where the render has them, and paint them in the style's materials; the lowest step must stay on the open edge. The first picture is a clay render of the EMPTY room: put the spiral staircase inside it.`,
    top: (open) => `It is the SAME spiral staircase seen from the FLOOR ABOVE, looking down. The floor of the upper level covers the room except for one large opening; the only floor beside it is a small landing at the open end (${open === 'back' ? 'the upper-left' : 'the lower-right'} edge) where the TOP step of the spiral meets the floor and starts to go DOWN. Looking down through the opening you see the top steps winding down around the central column and fading into black shadow.`,
  },
};

async function mask(png) {
  const { data, info } = await sharp(png).resize(1024, 820, { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const m = Buffer.alloc(info.width * info.height);
  for (let i = 0; i < m.length; i++) m[i] = Math.min(data[i * 4], data[i * 4 + 2]) - data[i * 4 + 1] > 120 ? 0 : 255;
  return sharp(m, { raw: { width: info.width, height: info.height, channels: 1 } }).blur(2).threshold(80).extractChannel(0).raw().toBuffer();
}
async function cut(buf, guidePng) {
  const m = await mask(guidePng);
  const { data, info } = await sharp(buf).resize(1024, 820, { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < m.length; i++) {
    data[i * 4 + 3] = m[i];
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2], mag = Math.min(r, b) - g;   // (the magenta that bleeds into the edge pixels is pulled back to the neighbouring colour)
    if (mag > 40) { data[i * 4] = Math.min(r, g + 25); data[i * 4 + 2] = Math.min(b, g + 25); }
  }
  return sharp(data, { raw: info }).webp({ quality: 90, alphaQuality: 95 }).toBuffer();
}

for (const k of todo) {
  const { top, open } = SPEC[k];
  const shape = top ? 'top' : kind === 'switchback' ? 'u' : kind === 'continuous' ? 'cu' : process.env.SPG ? 'sp' : 'room';
  const guide = (await renderStair(shape, open)).png;
  fs.writeFileSync(path.join(RAW, `guide3-${style}-${kind}-${k}.png`), guide);
  // the pictures of THIS staircase already painted (the hero first)
  const done = process.env.REFK && k === 'bb' ? [process.env.REFK] : k === 'bb' ? [] : ['bb', 'bf', 'tb', 'tf'].filter((q) => q !== k && fs.existsSync(rawOf(q)));
  const refs = [];
  for (const q of done.slice(0, 3)) refs.push({ q, d: await pngOf(rawOf(q)) });
  const noun = kind === 'continuous' ? 'continuous U-shaped staircase (no landing)' : kind === 'switchback' ? 'switchback staircase' : 'spiral staircase';
  const sameLine = refs.length ? `The OTHER picture${refs.length > 1 ? 's' : ''} (${refs.map((r) => ({ bb: 'the finished bottom view from the back', bf: 'the finished bottom view from the front', tb: 'the finished top view from the back', tf: 'the finished top view from the front' }[r.q])).join('; ')}) show THE VERY SAME ${noun}, already painted, from other angles. This view is from the OPPOSITE corner of the room: the same staircase turned half way round, so the open end where you enter is the other edge, the column stands in the same middle of the room, and the steps wind the other way as seen from here; it must NOT be the same picture again. This view is from the OPPOSITE corner of the room: the same staircase turned half way round, so the open end where you enter is the other edge, the column stands in the same middle of the room, and the steps wind the other way as seen from here; it must NOT be the same picture again. Paint THIS view as that exact staircase, not merely the same style: the same number of steps, the same step shape, stone and wood, the same balustrade or rail design, the same column, the same carvings, glow and lamps in the same places, the same colours, lighting and level of detail. Only the viewpoint differs; follow the FIRST picture's exact layout and keep what it shows where it shows it. ` : '';
  const prompt = `The FIRST picture is an exact clay guide (geometry fixed: do not move, add or remove any wall, floor edge, step, flight or opening). ${sameLine}${WHAT[kind][top ? 'top' : 'bottom'](open)} Paint it as the inside of a ${noun} in ${STYLES[style]}. ${process.env.EXTRA ?? ''} Realistic high-fantasy video game render, rich detailed textures, soft warm light, painterly realism, no outline, the same quality and lighting as the painted rooms of the house. The walls are PLAIN SOLID WALLS of the style, plain marble with only thin gold inlay lines like the other picture (NO windows, NO glass, NO curtains, NO pit or dark hole in the floor): NO doorways, NO arches, NO openings, NO alcoves, no balconies, no extra posts, no floor strips or ledges on the walls, no furniture, no people, no text. Keep the flat magenta background flat magenta. Do not add anything outside the guide's outline.`;
  const parts = [{ text: prompt }, { inlineData: { mimeType: 'image/png', data: guide.toString('base64') } }, ...refs.map((r) => ({ inlineData: { mimeType: 'image/png', data: r.d } }))];
  const out = fileOf(k), keep = path.join(OLD, `${style}-${path.basename(out)}`);
  if (fs.existsSync(out) && !fs.existsSync(keep)) fs.copyFileSync(out, keep);
  let ok = false;
  for (let a = 0; a < 3 && !ok; a++) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseModalities: ['IMAGE'] } }) });
    const j = await r.json();
    const img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
    if (!img) { console.log(k, 'no image, retrying', JSON.stringify(j).slice(0, 160)); continue; }
    const raw = Buffer.from(img.inlineData.data, 'base64');
    fs.writeFileSync(rawOf(k), raw);
    fs.writeFileSync(out, await cut(raw, guide));
    console.log('wrote', style, kind, k); ok = true;
  }
}
