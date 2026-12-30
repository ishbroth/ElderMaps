// Repaints a room picture with a change asked for in words, keeping everything else, and cuts it to the old picture's outline (the old one is kept in _data/art-backups/repaint):
//   node _tools/repaint-room.mjs <style> <room> "<what to change>"
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const [style, room, change] = process.argv.slice(2);
const file = path.join(ROOT, 'public', 'house', style, `${room}.webp`);
const bk = path.join(ROOT, '_data', 'art-backups', 'repaint'); fs.mkdirSync(bk, { recursive: true });
const bkf = path.join(bk, `${style}-${room}.webp`); if (!fs.existsSync(bkf)) fs.copyFileSync(file, bkf);
const buf = fs.readFileSync(bkf);
const meta = await sharp(buf).metadata();
const input = await sharp(buf).flatten({ background: '#ff00ff' }).png().toBuffer();
const prompt = `Repaint this picture exactly as it is, keeping every shape, colour, piece of lighting and the outline, with this ONE change: ${change} Keep the flat magenta background flat magenta. Do not change the angle or the size of anything else.`;
const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ inlineData: { mimeType: 'image/png', data: input.toString('base64') } }, { text: prompt }] }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'], imageConfig: { aspectRatio: '5:4' } } }) });
const j = await r.json(); const img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
if (!img) { console.log('no image', JSON.stringify(j).slice(0, 200)); process.exit(1); }
const raw = Buffer.from(img.inlineData.data, 'base64');
fs.writeFileSync(path.join(bk, `${style}-${room}-new.png`), raw);
// the new picture takes the old one's outline
const a = await sharp(buf).ensureAlpha().extractChannel(3).raw().toBuffer();
const { data, info } = await sharp(raw).resize(meta.width, meta.height, { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
for (let i = 0; i < a.length; i++) data[i * 4 + 3] = a[i];
fs.writeFileSync(file, await sharp(data, { raw: info }).webp({ quality: 92, alphaQuality: 95 }).toBuffer());
console.log('repainted', style, room);
