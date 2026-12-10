// Paints the straight (corridor) stairwells again, from a guide that has the REAL stair shape in it: one straight flight, the whole width of the corridor, climbing the whole length to the top of the
// walls (where it passes out through the ceiling onto the next floor), or, for the other floor, the same flight going down into the floor. The guide is drawn here in code (flat grey, only the SHAPE
// matters); the painter repaints it in the style's real art and is told to keep every step where the guide has it. The picture is then cut to the guide's outline, so the shape cannot drift.
//   node _tools/gen-corridor-stairs.mjs <style> [variant ...]      variants: sd-back su-back sd-front su-front   (REDO=1 paints again; the first picture is kept in _data/house/old-stairs)
// Same placement as before (the game's STAIR_PIC.corridor: s 4.3, A [311,232]), so no game code changes. Needs GEMINI_API_KEY in .env.local
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const RAW = path.join(ROOT, '_data', 'house', 'raw'); fs.mkdirSync(RAW, { recursive: true });
const OLD = path.join(ROOT, '_data', 'house', 'old-stairs'); fs.mkdirSync(OLD, { recursive: true });
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const src = fs.readFileSync(path.join(ROOT, '_tools', 'gen-house-batch.mjs'), 'utf8');
const STYLES = new Function('return ' + src.slice(src.indexOf('const STYLES = {') + 'const STYLES = '.length, src.indexOf('\n};', src.indexOf('const STYLES = {')) + 2))();
const [style, ...only] = process.argv.slice(2);
if (!KEY || !STYLES[style]) { console.log('usage: <style> [variant ...]'); process.exit(1); }

const KX = 0.866, KY = 0.5, S = 4.3, [OX, OY] = [311, 232];
const W = 168, D = 60, WALL = 54, N = 14, LAND = 10, M = 3;     // the corridor, the wall height, the number of steps, the landing, the rail at each side
const P = (x, y, z = 0) => `${(OX + (x - y) * KX * S).toFixed(1)},${(OY + (x + y) * KY * S - z * S).toFixed(1)}`;
const poly = (pts, fill) => `<polygon points="${pts.map((p) => P(...p)).join(' ')}" fill="${fill}" stroke="#333" stroke-width="2.2" stroke-linejoin="round"/>`;
const TOP = '#d8d4cc', SIDE = '#8f8c86', FRONT = '#a8a49e';

/** The guide: kind 'u' climbs, 'd' goes down; open 'back' = the open end is x = 0, 'front' = the open end is x = W (with a solid dead-end wall at x = 0). */
function guide(kind, open) {
  const out = [];
  // the walls: the back wall along y = 0 at the full height, the dead-end wall at x = 0 for the front variants
  out.push(poly([[0, 0, 0], [W, 0, 0], [W, 0, WALL], [0, 0, WALL]], '#b9bcc2'));
  if (open === 'front') out.push(poly([[0, 0, 0], [0, D, 0], [0, D, WALL], [0, 0, WALL]], '#9a9da4'));
  // the slab under the floor
  out.push(poly([[W, 0, 0], [W, D, 0], [W, D, -9], [W, 0, -9]], '#3a3530'));
  out.push(poly([[0, D, 0], [W, D, 0], [W, D, -9], [0, D, -9]], '#4a4540'));
  const xs = (i) => (open === 'back' ? LAND + (i * (W - LAND)) / N : W - LAND - (i * (W - LAND)) / N);   // the near edge of step i (nearest the open end)
  if (kind === 'u') {
    out.push(poly([[0, 0, 0], [W, 0, 0], [W, D, 0], [0, D, 0]], '#6b5b4a'));
    // steps, far ones first: the far end is at small x
    const order = open === 'back' ? [...Array(N).keys()] : [...Array(N).keys()].reverse();
    for (const i of order) {
      const a = xs(i), b = xs(i + 1), x0 = Math.min(a, b), x1 = Math.max(a, b), zt = (WALL * (i + 1)) / N;
      out.push(poly([[x0, D - M, 0], [x1, D - M, 0], [x1, D - M, zt], [x0, D - M, zt]], SIDE));                 // the side you see (y = D)
      out.push(poly([[x1, M, 0], [x1, D - M, 0], [x1, D - M, zt], [x1, M, zt]], FRONT));                       // the face toward +x
      out.push(poly([[x0, M, zt], [x1, M, zt], [x1, D - M, zt], [x0, D - M, zt]], TOP));                       // the tread
    }
  } else {
    // going down: the floor round an opening (a rim along each side and the landing), and inside the opening, seen through it, the pit's far wall and the treads going down toward the far end
    const px0 = open === 'back' ? LAND : 0, px1 = open === 'back' ? W : W - LAND;
    out.push(poly([[0, 0, 0], [W, 0, 0], [W, D, 0], [0, D, 0]], '#6b5b4a'));
    const HM = process.env.TOPFIX ? 0 : M;   // (TOPFIX=1: the opening is as wide as the whole corridor, no rim of floor along its long sides)
    const hole = [[px0, HM, 0], [px1, HM, 0], [px1, D - HM, 0], [px0, D - HM, 0]];
    const inner = [];
    inner.push(poly(hole, '#1b1a18'));
    inner.push(poly([[px0, M, 0], [px1, M, 0], [px1, M, -WALL], [px0, M, -WALL]], '#34312d'));                  // the pit's far wall
    const order = open === 'back' ? [...Array(N).keys()].reverse() : [...Array(N).keys()];
    for (const i of order) {
      const a2 = xs(i), b2 = xs(i + 1), x0 = Math.min(a2, b2), x1 = Math.max(a2, b2), zt = -(WALL * (i + 1)) / N;
      if (open === 'back') inner.push(poly([[x1, M, zt], [x1, D - M, zt], [x1, D - M, zt + WALL / N], [x1, M, zt + WALL / N]], FRONT));
      inner.push(poly([[x0, M, zt], [x1, M, zt], [x1, D - M, zt], [x0, D - M, zt]], TOP));
    }
    out.push(`<clipPath id="hole"><polygon points="${hole.map((p) => P(...p)).join(' ')}"/></clipPath><g clip-path="url(#hole)">${inner.join('')}</g>`);
    out.push(`<polygon points="${hole.map((p) => P(...p)).join(' ')}" fill="none" stroke="#333" stroke-width="2.2"/>`);
  }
  return Buffer.from(`<svg width="1024" height="820" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#FF00FF"/>${out.join('')}</svg>`);
}

const WHAT = {
  u: (open) => `This is a straight stairwell corridor seen cut away, and the grey guide shows its EXACT shape: ONE straight flight of ${N} steps that runs the WHOLE length of the corridor and the WHOLE width of it (only a thin stone rail at each side), climbing steadily from ${open === 'back' ? 'the open upper-left end (which has no wall and opens onto the next room, with a short flat landing)' : 'the open lower-right end (which has no wall and opens onto the next room, with a short flat landing)'} up to the very top of the walls at the far end, where the stairs go up and out through the ceiling to the next floor. There is NO landing or platform in the middle, the stairs do NOT stop half way, they do NOT cover only half of the width. Paint every step of the guide as a real, richly detailed step in the style, with its own tread and riser texture, a carved stringer and a handrail along the open side.`,
  d: (open) => `This is a straight stairwell corridor seen cut away, and the grey guide shows its EXACT shape: a short flat landing at ${open === 'back' ? 'the open upper-left end (no wall there: it opens onto the next room)' : 'the open lower-right end (no wall there: it opens onto the next room)'} then ONE straight flight of ${N} steps that goes DOWN through an opening in the floor, the WHOLE width of the corridor (only a thin stone rim at each side), descending steadily the whole length into the dark below, each step lower than the last, the pit's walls visible. Paint every step of the guide as a real, richly detailed step in the style, with a stone rim round the opening and a handrail.`,
};

async function maskOf(tpl) {
  const { data, info } = await sharp(tpl).resize(1024, 820, { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const m = Buffer.alloc(info.width * info.height);
  for (let i = 0; i < m.length; i++) m[i] = Math.min(data[i * 4], data[i * 4 + 2]) - data[i * 4 + 1] > 120 ? 0 : 255;
  return sharp(m, { raw: { width: info.width, height: info.height, channels: 1 } }).blur(5).threshold(40).extractChannel(0).raw().toBuffer();
}
async function cut(buf, tpl) {
  const mask = await maskOf(tpl);
  const { data, info } = await sharp(buf).resize(1024, 820, { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < mask.length; i++) if (!mask[i]) { data[i * 4] = 255; data[i * 4 + 1] = 0; data[i * 4 + 2] = 255; }
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2], mag = Math.min(r, b) - g;
    if (mag > 90) data[i + 3] = 0;
    else if (mag > 50) { data[i + 3] = Math.round((255 * (90 - mag)) / 40); data[i] = Math.min(r, g + 40); data[i + 2] = Math.min(b, g + 40); }
  }
  return sharp(data, { raw: info }).webp({ quality: 90, alphaQuality: 95 }).toBuffer();
}

const VARIANTS = { 'sd-back': ['d', 'back'], 'su-back': ['u', 'back'], 'sd-front': ['d', 'front'], 'su-front': ['u', 'front'] };
for (const id of only.length ? only : Object.keys(VARIANTS)) {
  const [kind, open] = VARIANTS[id];
  const out = path.join(ROOT, 'public', 'house', style, `stair-${id}.webp`);
  const tpl = await sharp(guide(kind, open)).png().toBuffer();
  fs.writeFileSync(path.join(RAW, `guide2-${id}.png`), tpl);
  if (process.env.GUIDE_ONLY) { console.log('guide', id); continue; }
  const keep = path.join(OLD, `${style}-stair-${id}.webp`);
  if (fs.existsSync(out) && !fs.existsSync(keep)) fs.copyFileSync(out, keep);
  // MATCH=1: a front picture is painted from the finished back picture of the same kind, so the two are plainly one staircase
  const backPic = path.join(ROOT, 'public', 'house', style, `stair-${id.split('-')[0]}-back.webp`);
  const match = process.env.MATCH && open === 'front' && fs.existsSync(backPic) ? await sharp(fs.readFileSync(backPic)).flatten({ background: '#202020' }).resize(900, 720, { fit: 'inside' }).png().toBuffer() : null;
  // TOPFIX=1: the top view of the stairwell is painted with the style's own hallway (its walls and floor) and the stairs as seen from below as references: the stairs fill the corridor, the walls are the plain hallway walls
  const hallPic = path.join(ROOT, 'public', 'house', style, 'hallway.webp'), upPic = path.join(ROOT, 'public', 'house', style, `stair-su-${open}.webp`);
  const refs = process.env.TOPFIX && kind === 'd' && fs.existsSync(hallPic) && fs.existsSync(upPic) ? [await sharp(fs.readFileSync(hallPic)).flatten({ background: '#202020' }).resize(700, 560, { fit: 'inside' }).png().toBuffer(), ...(process.env.HALLONLY ? [] : [await sharp(fs.readFileSync(upPic)).flatten({ background: '#202020' }).resize(700, 560, { fit: 'inside' }).png().toBuffer()])] : [];
  const prompt = (refs.length ? `The SECOND picture is this style's plain hallway: paint the walls of this stairwell with EXACTLY that wall design (the same plain wall, no pillars, no posts, no columns, no carved uprights, no windows added) and the floor around the stairwell with EXACTLY that floor material. ${process.env.HALLONLY ? 'Paint the steps in the same material as that floor. ' : 'The THIRD picture is the stairs of this same stairwell seen from below: paint the steps going down with the same stone or timber and the same step shapes. '}This is a plain, narrow service stairwell in a corridor, NOT a grand staircase: no balusters, no banisters, no arches, no banners, no ornaments. The grey guide gives the shape: the opening in the floor is as wide as the WHOLE corridor, so there is NO floor, balcony, ledge or rail on either long side of the stairs: the steps run wall to wall; only a short flat landing at the open end. ` : '') + (match ? `The SECOND picture is the finished painting of this very stairwell seen from the opposite side. The FIRST picture (the grey guide) is the shape and the viewpoint wanted now. Paint it as the SAME staircase in the SAME corridor: the very same stone or timber, step shapes, thickness and edges, railings, carvings, glowing details, colours, lighting and level of detail as the second picture; only the viewpoint differs. Follow the guide's layout exactly. ` : '') + `${process.env.ONEFLIGHT ? 'IMPORTANT: there is exactly ONE flight of stairs and it fills the WHOLE width of the corridor from wall to wall and the WHOLE length of it; there is no second staircase, no landing flight, no steps or stairs under, beside or beyond it, no side flight and no balcony: below and beside the flight is only the plain solid block it stands on. ' : ''}Repaint this grey guide exactly as it is: keep every shape, step and edge where the guide has it, and keep the flat magenta flat magenta. ${WHAT[kind](open)} Paint it as the inside of a stairwell in ${STYLES[style]}. Realistic high-fantasy video game render, rich detailed textures, soft warm light, painterly realism, no outline, the same quality and lighting as the painted rooms of the house. EMPTY: no furniture, no people, no text. Do not add anything outside the guide's outline.`;
  let done = false;
  for (let attempt = 0; attempt < 3 && !done; attempt++) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ inlineData: { mimeType: 'image/png', data: tpl.toString('base64') } }, ...refs.map((b) => ({ inlineData: { mimeType: 'image/png', data: b.toString('base64') } })), ...(match ? [{ inlineData: { mimeType: 'image/png', data: match.toString('base64') } }] : []), { text: prompt }] }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'] } }) });
    const j = await r.json();
    const img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
    if (!img) { console.log(id, 'no image, retrying', JSON.stringify(j).slice(0, 160)); continue; }
    const raw = Buffer.from(img.inlineData.data, 'base64');
    fs.writeFileSync(path.join(RAW, `${style}-stair2-${id}.png`), raw);
    fs.writeFileSync(out, await cut(raw, tpl));
    console.log('wrote', style, id); done = true;
  }
}
