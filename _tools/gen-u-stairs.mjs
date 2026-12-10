// Paints the U- and W-shaped stairwells again, from a guide with the REAL shape in it (drawn in code; only the shape matters), and cuts the painting to the guide's outline. See gen-corridor-stairs.mjs.
//   U: you come in at the open end on one lane, climb the first flight away from the open end to a landing at the far end (half way up), turn, and climb the second flight back along the other lane to the top
//      of the walls at the open end: the next floor, on the same side you came in from.
//   W: a single broad flight up the middle to a landing at the far end (half way up) which then splits into two flights, one down each side back to the open end at the top.
//   The same stairwell seen from the floor ABOVE (ud / wd: looking down into the opening, the two flights going down and round): variants ud-back ud-front wd-back wd-front.
//   node _tools/gen-u-stairs.mjs <style> [variant ...]      variants: u-back u-front w-back w-front ud-back ud-front wd-back wd-front   (GUIDE_ONLY=1 draws only the guides; the first picture is kept in _data/house/old-stairs)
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
const [style, ...only] = process.argv.slice(2);
if (!KEY || !STYLES[style]) { console.log('usage: <style> [variant ...]'); process.exit(1); }

const KX = 0.866, KY = 0.5, CELL = 168, S = 400 / (KX * CELL), [OX, OY] = [512, 330];
const LANDTOP = 28;   // the flat landing at the open end seen from above (floor level, the whole width): where the wards walk in from the sides to the doorway in the middle
const WALL = 62, M = 3, LAND = 12, FAR = 24, NF = 8;      // the wall height (the climb), the rail, the landing at the open end, the landing at the far end, the steps in a flight
const P = (x, y, z = 0) => `${(OX + (x - y) * KX * S).toFixed(1)},${(OY + (x + y) * KY * S - z * S).toFixed(1)}`;
const poly = (pts, fill) => `<polygon points="${pts.map((p) => P(...p)).join(' ')}" fill="${fill}" stroke="#333" stroke-width="2" stroke-linejoin="round"/>`;
const TOP = '#d8d4cc', SIDE = '#8f8c86', FRONT = '#a8a49e';

function guideDown(shape, open) {
  const out = [];
  const X = (x) => (open === 'front' ? CELL - x : x);
  const pl = (pts, fill) => out.push(poly(pts.map(([x, y, z]) => [X(x), y, z]), fill));
  out.push(poly([[0, 0, 0], [CELL, 0, 0], [CELL, 0, WALL], [0, 0, WALL]], '#b9bcc2'));
  if (open === 'front') out.push(poly([[0, 0, 0], [0, CELL, 0], [0, CELL, WALL], [0, 0, WALL]], '#9a9da4'));
  out.push(poly([[CELL, 0, 0], [CELL, CELL, 0], [CELL, CELL, -9], [CELL, 0, -9]], '#3a3530'));
  out.push(poly([[0, CELL, 0], [CELL, CELL, 0], [CELL, CELL, -9], [0, CELL, -9]], '#4a4540'));
  // the floor of the upper level, with the opening in it (the whole cell but a rim and the landing at the open end)
  out.push(poly([[0, 0, 0], [CELL, 0, 0], [CELL, CELL, 0], [0, CELL, 0]], '#6b5b4a'));
  const hx0 = LANDTOP, hx1 = CELL - 2, hy0 = M, hy1 = CELL - M;
  const hole = [[hx0, hy0, 0], [hx1, hy0, 0], [hx1, hy1, 0], [hx0, hy1, 0]].map(([x, y, z]) => [X(x), y, z]);
  const inner = [];
  const ip = (pts, fill) => inner.push(poly(pts.map(([x, y, z]) => [X(x), y, z]), fill));
  ip([[hx0, hy0, 0], [hx1, hy0, 0], [hx1, hy1, 0], [hx0, hy1, 0]], '#1b1a18');
  ip([[hx0, hy0, 0], [hx1, hy0, 0], [hx1, hy0, -WALL], [hx0, hy0, -WALL]], '#34312d');
  const x0 = LANDTOP, x1 = CELL - FAR, half = WALL / 2;
  const lanes = shape === 'ud' ? { a: [M, CELL / 2 - 2], b: [CELL / 2 + 2, CELL - M] } : { a: [M, 50], mid: [56, CELL - 56], b: [CELL - 50, CELL - M] };
  // a flight going down away from the open end (its risers face the viewer), and one coming back down toward the open end (only its treads show)
  const downAway = (ya, yb, z0, z1) => { for (let i = 0; i < NF; i++) { const xa = x0 + ((x1 - x0) * i) / NF, xb = x0 + ((x1 - x0) * (i + 1)) / NF, zt = z0 + ((z1 - z0) * (i + 1)) / NF; ip([[xb, ya, zt], [xb, yb, zt], [xb, yb, zt - (half / NF)], [xb, ya, zt - (half / NF)]], FRONT); ip([[xa, ya, zt], [xb, ya, zt], [xb, yb, zt], [xa, yb, zt]], TOP); } };
  const downBack = (ya, yb, z0, z1) => { for (let i = 0; i < NF; i++) { const xb = x1 - ((x1 - x0) * i) / NF, xa = x1 - ((x1 - x0) * (i + 1)) / NF, zt = z0 + ((z1 - z0) * (i + 1)) / NF; ip([[xa, ya, zt], [xb, ya, zt], [xb, yb, zt], [xa, yb, zt]], TOP); } };
  const landing = (ya, yb) => ip([[x1, ya, -half], [CELL - 2, ya, -half], [CELL - 2, yb, -half], [x1, yb, -half]], TOP);
  if (shape === 'ud') {
    downBack(lanes.a[0], lanes.a[1], -half, -WALL);
    landing(M, CELL - M);
    downAway(lanes.b[0], lanes.b[1], 0, -half);
  } else {
    downAway(lanes.a[0], lanes.a[1], 0, -half);
    landing(M, CELL - M);
    downBack(lanes.mid[0], lanes.mid[1], -half, -WALL);
    downAway(lanes.b[0], lanes.b[1], 0, -half);
  }
  out.push(`<clipPath id="hole"><polygon points="${hole.map((p) => P(...p)).join(' ')}"/></clipPath><g clip-path="url(#hole)">${inner.join('')}</g>`);
  out.push(`<polygon points="${hole.map((p) => P(...p)).join(' ')}" fill="none" stroke="#333" stroke-width="2"/>`);
  return Buffer.from(`<svg width="1024" height="820" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#FF00FF"/>${out.join('')}</svg>`);
}

function guide(shape, open) {
  if (shape === 'ud' || shape === 'wd') return guideDown(shape, open);
  const out = [];
  // mirror in x for the front variants: the open end is then at x = CELL, and the dead-end walls are at x = 0 and y = 0
  const X = (x) => (open === 'front' ? CELL - x : x);
  const pl = (pts, fill) => out.push(poly(pts.map(([x, y, z]) => [X(x), y, z]), fill));
  out.push(poly([[0, 0, 0], [CELL, 0, 0], [CELL, 0, WALL], [0, 0, WALL]], '#b9bcc2'));
  if (open === 'front') out.push(poly([[0, 0, 0], [0, CELL, 0], [0, CELL, WALL], [0, 0, WALL]], '#9a9da4'));
  out.push(poly([[CELL, 0, 0], [CELL, CELL, 0], [CELL, CELL, -9], [CELL, 0, -9]], '#3a3530'));
  out.push(poly([[0, CELL, 0], [CELL, CELL, 0], [CELL, CELL, -9], [0, CELL, -9]], '#4a4540'));
  out.push(poly([[0, 0, 0], [CELL, 0, 0], [CELL, CELL, 0], [0, CELL, 0]], '#6b5b4a'));
  // lanes across the cell (y); the flights run along x (before the mirror)
  const lanes = shape === 'u' ? { a: [M, CELL / 2 - 2], b: [CELL / 2 + 2, CELL - M] } : { a: [M, 50], mid: [56, CELL - 56], b: [CELL - 50, CELL - M] };
  const x0 = LAND, x1 = CELL - FAR;                              // the flights run between the landing at the open end and the landing at the far end
  const half = WALL / 2;
  const box = (xa, xb, ya, yb, zt) => {
    pl([[xa, yb, 0], [xb, yb, 0], [xb, yb, zt], [xa, yb, zt]], SIDE);
    pl([[xb, ya, 0], [xb, yb, 0], [xb, yb, zt], [xb, ya, zt]], FRONT);
    pl([[xa, ya, zt], [xb, ya, zt], [xb, yb, zt], [xa, yb, zt]], TOP);
  };
  const upFirst = (ya, yb, z0, z1) => { for (let i = 0; i < NF; i++) { const xa = x0 + ((x1 - x0) * i) / NF, xb = x0 + ((x1 - x0) * (i + 1)) / NF; box(xa, xb, ya, yb, z0 + ((z1 - z0) * (i + 1)) / NF); } };      // climbing away from the open end
  const upBack = (ya, yb, z0, z1) => { for (let i = NF - 1; i >= 0; i--) { const xa = x0 + ((x1 - x0) * i) / NF, xb = x0 + ((x1 - x0) * (i + 1)) / NF; box(xa, xb, ya, yb, z1 - ((z1 - z0) * i) / NF); } };   // climbing toward the open end
  const landingFar = (ya, yb) => box(x1, CELL, ya, yb, half);
  const landingNear = (ya, yb, zt) => box(0, x0, ya, yb, zt);
  if (shape === 'u') {
    // the far lane first (small y): the first flight; then the landing across; the near lane: the second flight back to the top
    upFirst(lanes.a[0], lanes.a[1], 0, half);
    landingFar(M, CELL - M);
    upBack(lanes.b[0], lanes.b[1], half, WALL);
    landingNear(lanes.b[0], lanes.b[1], WALL);
  } else {
    upBack(lanes.a[0], lanes.a[1], half, WALL);
    landingNear(lanes.a[0], lanes.a[1], WALL);
    upFirst(lanes.mid[0], lanes.mid[1], 0, half);
    landingFar(M, CELL - M);
    upBack(lanes.b[0], lanes.b[1], half, WALL);
    landingNear(lanes.b[0], lanes.b[1], WALL);
  }
  return Buffer.from(`<svg width="1024" height="820" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#FF00FF"/>${out.join('')}</svg>`);
}

const WHAT = {
  ud: (open) => `This is the same U-shaped stairwell as seen from the FLOOR ABOVE it, looking down into the stairwell opening, cut away, and the grey guide shows its EXACT shape: the floor of the upper level has a large opening, and inside it the stairs go DOWN and round: from the open end (${open === 'back' ? 'the upper-left edge' : 'the lower-right edge'}, no wall there) a first flight of steps goes down along one side of the opening, away from the open end, to a wide landing across the far end, half way down; there the stairs turn around and a second flight goes down along the other side, back toward the open end, to the floor below. Both flights go DOWN into the dark of the floor below. Between the open end and the opening there is a flat stone landing strip, level with the upper floor, running the whole width of the cell, where the stairs arrive and people step off and walk sideways. A low stone rim and a handrail run round the opening.`,
  wd: (open) => `This is the same grand W-shaped stairwell as seen from the FLOOR ABOVE it, looking down into the stairwell opening, cut away, and the grey guide shows its EXACT shape: the floor of the upper level has a large opening, and inside it the stairs go DOWN and round: from the open end (${open === 'back' ? 'the upper-left edge' : 'the lower-right edge'}, no wall there) TWO flights of steps go down, one along each side wall of the opening, away from the open end, to a wide landing across the far end, half way down; there they join and ONE broad central flight goes down back toward the open end, to the floor below. All flights go DOWN into the dark of the floor below. Between the open end and the opening there is a flat stone landing strip, level with the upper floor, running the whole width of the cell, where the stairs arrive and people step off and walk sideways. A low stone rim and handrails run round the opening.`,
  u: (open) => `This is a U-shaped stairwell filling a square room, seen cut away, and the grey guide shows its EXACT shape: you come in at the open end (${open === 'back' ? 'the upper-left edge' : 'the lower-right edge'}, which has no wall) and climb the FIRST flight of steps along one side of the room, away from the open end, up to a wide landing across the far end of the room, half way up; there the stairs turn around, and the SECOND flight climbs back along the other side of the room, parallel to the first, up to the very top of the walls at the open end, where it goes on up out through the ceiling to the next floor. Both flights go UP: the second flight is higher than the landing, it does NOT go back down. The two flights are side by side, each about half the width of the room.`,
  w: (open) => `This is a grand W-shaped stairwell filling a square room, seen cut away, and the grey guide shows its EXACT shape: you come in at the open end (${open === 'back' ? 'the upper-left edge' : 'the lower-right edge'}, which has no wall) onto ONE broad central flight of steps that climbs away from the open end to a wide landing across the far end of the room, half way up; there it splits and TWO flights, one along each side wall of the room, climb back toward the open end, side by side with the central flight, up to the very top of the walls at the open end, where they go on up out through the ceiling to the next floor. All three flights go UP (the two side flights are higher than the landing, they do NOT go back down).`,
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

const VARIANTS = { 'u-back': ['u', 'back'], 'u-front': ['u', 'front'], 'w-back': ['w', 'back'], 'w-front': ['w', 'front'], 'ud-back': ['ud', 'back'], 'ud-front': ['ud', 'front'], 'wd-back': ['wd', 'back'], 'wd-front': ['wd', 'front'] };
for (const id of only.length ? only : ['u-back', 'u-front', 'w-back', 'w-front']) {
  const [shape, open] = VARIANTS[id];
  const out = path.join(ROOT, 'public', 'house', style, `stair-${id}.webp`);
  const rendered = !process.env.OLDGUIDE && (shape === 'u' || shape === 'w');
  const tpl = rendered ? (await renderStair(shape, open)).png : await sharp(guide(shape, open)).png().toBuffer();
  fs.writeFileSync(path.join(RAW, `guide2-${id}.png`), tpl);
  if (process.env.GUIDE_ONLY) { console.log('guide', id); continue; }
  if (fs.existsSync(out) && /^[uw]d-/.test(id)) { const v1 = path.join(ROOT, '_data', 'house', 'top-v1'); fs.mkdirSync(v1, { recursive: true }); const bk = path.join(v1, `${style}-stair-${id}.webp`); if (!fs.existsSync(bk)) fs.copyFileSync(out, bk); }
  const keep = path.join(OLD, `${style}-stair-${id}.webp`);
  if (fs.existsSync(out) && !fs.existsSync(keep)) fs.copyFileSync(out, keep);
  const bottom = path.join(ROOT, 'public', 'house', style, `stair-${shape.replace(/d$/, '')}-${open}.webp`);
  const ref = process.env.REF && shape.endsWith('d') && fs.existsSync(bottom) ? await (async () => { const im = await sharp(fs.readFileSync(bottom)).flatten({ background: '#202020' }).png().toBuffer(); const c = (l, t, w, h) => sharp(im).extract({ left: l, top: t, width: w, height: h }).resize(360, 270).png().toBuffer(); const parts = await Promise.all([c(470, 430, 260, 195), c(300, 380, 260, 195), c(720, 330, 260, 195)]); return sharp({ create: { width: 1080, height: 270, channels: 3, background: '#202020' } }).composite(parts.map((input, i) => ({ input, left: i * 360, top: 0 }))).png().toBuffer(); })() : null;
  // MATCH=1: a front picture is painted from the finished back picture of the same stairwell, so the two are plainly ONE staircase (same stone, steps, rails, carvings, colours and light)
  const backPic = path.join(ROOT, 'public', 'house', style, `stair-${shape}-back.webp`);
  const match = process.env.MATCH && open === 'front' && !shape.endsWith('d') && fs.existsSync(backPic) ? await sharp(fs.readFileSync(backPic)).flatten({ background: '#202020' }).resize(900, 720, { fit: 'inside' }).png().toBuffer() : null;
  const prompt = (match ? `The SECOND picture is the finished painting of this very stairwell seen from the opposite side. The FIRST picture (the grey guide) is the shape and the viewpoint wanted now. Paint it as the SAME staircase in the SAME room: the very same stone, the same step shapes, thickness and edges, the same railings or balustrades, carvings, glowing details, colours, lighting and level of detail as the second picture; only the viewpoint differs. Do NOT copy the second picture's layout: follow the guide's layout exactly. ` : '') + (ref ? `The SECOND picture is three close-up swatches cut from the finished painting of this stairwell (its steps and stone), for MATERIALS ONLY: copy its stone, colours, lighting, soft rounded step edges and level of realism exactly (the same soft, thick, rounded stone steps), so the two are plainly one staircase. Do NOT copy the swatches as a layout. The FIRST picture (the grey guide) is the composition and the viewpoint: it is a cutaway of the floor ABOVE, seen from above and from the corner, with a flat floor around a rectangular opening, and you look DOWN through that opening at steps descending into darkness. Paint ONLY what the guide shows: a flat upper floor surface, a raised rim round the opening, steps seen from their top faces going down. There are NO arches, no alcoves, no wall niches and no hanging plants. ` : '') + `${process.env.NODOORS ? 'IMPORTANT: the walls are PLAIN SOLID WALLS with panelling or paintings only: NO doorways, NO arches, NO openings, NO alcoves and no dark recesses anywhere in the walls. ' : ''}${rendered ? 'The first picture is a lit, shaded 3D clay render of the EXACT stairwell: treat its geometry as fixed and exact. Do NOT move, add, remove, resize, reshape or re-angle any step, landing, wall or edge; every step edge, the outline and the proportions stay exactly where they are. Only REPLACE the grey clay surfaces with the real materials of the style (stone, wood, plaster), adding surface detail, worn edges, rails and lamps ON the existing edges. No new doors, furniture, openings or extra flights. ' : ''}Repaint this grey guide exactly as it is: keep every shape, step, landing and edge where the guide has it, and keep the flat magenta flat magenta. ${WHAT[shape](open)} Paint it as the inside of a stairwell in ${STYLES[style]}. Realistic high-fantasy video game render, rich detailed textures, soft warm light, painterly realism, no outline, the same quality and lighting as the painted rooms of the house. EMPTY: no furniture, no people, no text. Do not add anything outside the guide's outline.`;
  let done = false;
  for (let attempt = 0; attempt < 3 && !done; attempt++) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ inlineData: { mimeType: 'image/png', data: tpl.toString('base64') } }, ...(ref ? [{ inlineData: { mimeType: 'image/png', data: ref.toString('base64') } }] : []), ...(match ? [{ inlineData: { mimeType: 'image/png', data: match.toString('base64') } }] : []), { text: prompt }] }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'] } }) });
    const j = await r.json();
    const img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
    if (!img) { console.log(id, 'no image, retrying', JSON.stringify(j).slice(0, 160)); continue; }
    const raw = Buffer.from(img.inlineData.data, 'base64');
    fs.writeFileSync(path.join(RAW, `${style}-stair2-${id}.png`), raw);
    fs.writeFileSync(out, await cut(raw, tpl));
    console.log('wrote', style, id); done = true;
  }
}
