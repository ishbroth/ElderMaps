// Paints the stairwells of the house: node _tools/gen-stair-art.mjs <style> [variant ...]
//   variants: sd-back sd-front su-back su-front (the straight corridor, going down or up, open at the back-left end or the front-right end),
//             u-back u-front (the U-shaped stairwell, a full room cell), w-back w-front (the W-shaped one: a middle flight that splits into two side flights)
// Each is painted into its own cutaway guide (the exact isometric shape the game puts it in), magenta is cut away, and the picture goes to public/house/<style>/stair-<variant>.webp.
// The game draws these at one scale (see STAIR_ART in src/House.tsx): the guide's floor corner A sits on the corner of the corridor. Needs GEMINI_API_KEY in .env.local
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const RAW = path.join(ROOT, '_data', 'house', 'raw');
fs.mkdirSync(RAW, { recursive: true });
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
// the style descriptions are the ones the rooms were painted with
const src = fs.readFileSync(path.join(ROOT, '_tools', 'gen-house-batch.mjs'), 'utf8');
const STYLES = new Function('return ' + src.slice(src.indexOf('const STYLES = {') + 'const STYLES = '.length, src.indexOf('\n};', src.indexOf('const STYLES = {')) + 2))();

const KX = 0.866, KY = 0.5, CELL = 168, HALL_W = 60;
export const GUIDE = {
  // px per engine unit, the guide's wall height (engine units), and where the floor's back corner A is in the picture
  corridor: { s: 4.3, wall: 40, w: CELL, d: HALL_W, A: [311, 232] },
  u: { s: 400 / (KX * CELL), wall: 62, w: CELL, d: CELL, A: [512, 330] },
};
const [style, ...only] = process.argv.slice(2);
if (!KEY || !STYLES[style]) { console.log('usage: <style> [variant ...]'); process.exit(1); }

/** The cutaway guide as a picture: the floor (and the slab under it), the back wall along y = 0, and the short wall at x = 0 where there is one. */
function guide(kind, shortWall) {
  const g = GUIDE[kind], { s, w, d, wall } = g, [ox, oy] = g.A;
  const P = (x, y, z = 0) => `${(ox + (x - y) * KX * s).toFixed(1)},${(oy + (x + y) * KY * s - z * s).toFixed(1)}`;
  const poly = (pts, fill) => `<polygon points="${pts.join(' ')}" fill="${fill}" stroke="#444" stroke-width="3"/>`;
  const slab = 9;
  const parts = [
    poly([P(0, 0), P(w, 0), P(w, 0, wall), P(0, 0, wall)], '#a3a8af'),
    shortWall ? poly([P(0, 0), P(0, d), P(0, d, wall), P(0, 0, wall)], '#8a8f96') : '',
    poly([P(w, 0), P(w, d), P(w, d, -slab), P(w, 0, -slab)], '#3a3530'),
    poly([P(0, d), P(w, d), P(w, d, -slab), P(0, d, -slab)], '#4a4540'),
    poly([P(0, 0), P(w, 0), P(w, d), P(0, d)], '#6b5b4a'),
  ];
  return Buffer.from(`<svg width="1024" height="820" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#FF00FF"/>${parts.join('')}</svg>`);
}

const FLIGHT = {
  'sd-back': ['corridor', false, 'A narrow straight stairwell corridor, seen cut away. The open end is the upper-left short end of the floor, which has NO wall (it opens onto the next room): there is a short flat landing there, then a rectangular opening in the floor with a straight flight of wide stone steps going DOWN, away from that open end toward the lower-right end, each step lower than the one before, down into a dark pit, the stepped side-walls of the pit visible, a stone rim around it. Nothing else in the floor.'],
  'su-back': ['corridor', false, 'A narrow straight stairwell corridor, seen cut away. The open end is the upper-left short end of the floor, which has NO wall (it opens onto the next room): there is a short flat landing there, then a straight flight of wide steps CLIMBING, away from that open end toward the lower-right end, each step higher than the one before, rising up toward the ceiling and disappearing into the dark above at the end, with a handrail or carved stringer along the steps. The steps are solid blocks you see from above-front.'],
  'sd-front': ['corridor', true, 'A narrow straight stairwell corridor, seen cut away. The upper-left short end is a solid dead-end wall; the open end is the lower-right short end of the floor, which has no wall (it opens onto the next room): a short flat landing there, then a rectangular opening in the floor with a straight flight of wide stone steps going DOWN, away from that open end toward the upper-left dead end, each step lower than the one before, down into a dark pit, the stepped side-walls of the pit visible, a stone rim around it.'],
  'su-front': ['corridor', true, 'A narrow straight stairwell corridor, seen cut away. The upper-left short end is a solid dead-end wall; the open end is the lower-right short end of the floor, which has no wall (it opens onto the next room): a short flat landing there, then a straight flight of wide steps CLIMBING away from that open end toward the upper-left dead end, each step higher than the one before, rising up into the dark above at the end, with a handrail or carved stringer along the steps. The steps are solid blocks you see from above-front.'],
  'u-back': ['u', false, 'A U-shaped stairwell filling the whole square room, seen cut away. The upper-left back wall has an open arched passage in its middle (the way in from the next room). From it a flat landing leads to TWO parallel straight flights of wide steps side by side, running from that wall across the room toward the far lower-right side, going DOWN into a dark pit, with a landing across the far end joining them, so you can walk down one flight, turn at the far landing and come back on the other flight. A low stone wall or railing divides the two flights. Both flights and the turning landing are clearly visible.'],
  'u-front': ['u', false, 'A U-shaped stairwell filling the whole square room, seen cut away. Both back walls are solid. The way in is the lower-right front edge of the floor, which has no wall: a flat landing there leads to TWO parallel straight flights of wide steps side by side, running from that edge across the room toward the solid upper-left back wall, going DOWN into a dark pit, with a landing across the far end joining them at the back wall, so you can walk down one flight, turn at the far landing and come back on the other flight. A low stone wall or railing divides the two flights. Both flights and the turning landing are clearly visible.'],
  'w-back': ['u', false, 'A grand W-shaped stairwell filling the whole square room, seen cut away. The upper-left back wall has a wide open arched passage in the middle (the way in from the next room). A single broad central flight of wide steps starts from that opening and runs straight across the room toward the far lower-right side, going DOWN into the dark; at a wide landing in the middle of the far side it splits into two narrower flights that turn right back and run beside the first, one on each side, coming back toward the open wall, like the shape of the letter W, with carved balustrades between the flights. Elegant, symmetrical, clearly readable.'],
  'w-front': ['u', false, 'A grand W-shaped stairwell filling the whole square room, seen cut away. Both back walls are solid. The way in is the lower-right front edge of the floor, which has no wall. A single broad central flight of wide steps starts from that edge and runs straight across the room toward the solid upper-left back wall, going DOWN into the dark; at a wide landing in the middle by the back wall it splits into two narrower flights that turn right back and run beside the first, one on each side, coming back toward the front edge, like the shape of the letter W, with carved balustrades between the flights. Elegant, symmetrical, clearly readable.'],
};

/** Anything the painter put outside the guide's shape is dropped (a black block where a wall was not drawn): the guide, grown a little, is the mask. */
async function maskOf(tpl) {
  const { data, info } = await sharp(tpl).resize(1024, 820, { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const m = Buffer.alloc(info.width * info.height);
  for (let i = 0; i < m.length; i++) { const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2]; m[i] = Math.min(r, b) - g > 120 ? 0 : 255; }
  return sharp(m, { raw: { width: info.width, height: info.height, channels: 1 } }).blur(7).threshold(24).extractChannel(0).raw().toBuffer();
}
async function cut(buf, tpl) {
  const mask = await maskOf(tpl);
  const { data, info } = await sharp(buf).resize(1024, 820, { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < mask.length; i++) if (!mask[i]) { data[i * 4] = 255; data[i * 4 + 1] = 0; data[i * 4 + 2] = 255; }
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const mag = Math.min(r, b) - g;
    if (mag > 90) data[i + 3] = 0;
    else if (mag > 50) { data[i + 3] = Math.round(255 * (90 - mag) / 40); data[i] = Math.min(r, g + 40); data[i + 2] = Math.min(b, g + 40); }
  }
  return sharp(data, { raw: info }).resize(1024, 820, { fit: 'fill' }).webp({ quality: 88, alphaQuality: 95 }).toBuffer();
}

const ids = only.length ? only : Object.keys(FLIGHT);
for (const id of ids) {
  const [kind, shortWall, what] = FLIGHT[id];
  const out = path.join(ROOT, 'public', 'house', style, `stair-${id}.webp`);
  if (fs.existsSync(out) && !process.env.REDO && !process.env.RECUT) { console.log('have', id); continue; }
  const tpl = await sharp(guide(kind, shortWall)).png().toBuffer();
  fs.writeFileSync(path.join(RAW, `guide-${kind}-${shortWall ? 'wall' : 'open'}.png`), tpl);
  // RECUT=1: the painting already made is cut again (no new picture is asked for)
  const have = path.join(RAW, `${style}-stair-${id}.png`);
  if (process.env.RECUT && fs.existsSync(have)) { fs.writeFileSync(out, await cut(fs.readFileSync(have), tpl)); console.log('recut', style, id); continue; }
  const prompt = `Keep this exact isometric cutaway silhouette (the floor and the walls, the magenta stays flat magenta) and paint it as the inside of a stairwell in ${STYLES[style]}. ${what} Realistic high-fantasy video game render, rich detailed textures, soft warm light, painterly realism, no outline, the same quality and lighting as the painted rooms of the house. The stairwell is EMPTY: no furniture, no people, no rugs, no doors; the walls are plain finished wall of the style, with at most a torch or lantern.${kind === 'corridor' ? ' ABSOLUTELY NO door, doorway, arch, gate or opening is painted in ANY wall (the doorways are added later by the game): the wall at the dead end is plain, solid, finished wall from edge to edge.' : ''} Keep the silhouette exactly: do not add walls, floor or anything outside it.`;
  let done = false;
  for (let attempt = 0; attempt < 3 && !done; attempt++) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ inlineData: { mimeType: 'image/png', data: tpl.toString('base64') } }, { text: prompt }] }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'] } }) });
    const j = await r.json();
    const img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
    if (!img) { console.log(id, 'no image, retrying', JSON.stringify(j).slice(0, 160)); continue; }
    const raw = Buffer.from(img.inlineData.data, 'base64');
    fs.writeFileSync(path.join(RAW, `${style}-stair-${id}.png`), raw);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, await cut(raw, tpl));
    console.log('wrote', style, id);
    done = true;
  }
}
