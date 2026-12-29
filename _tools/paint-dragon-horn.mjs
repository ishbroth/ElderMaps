// The painted surface of the dragon's horns and spines (_data/skin/paint-horn.png), in the manner of the painted head. Usage: node _tools/paint-dragon-horn.mjs
import fs from 'node:fs';
import sharp from 'sharp';
const env = Object.fromEntries(fs.readFileSync('.env.local', 'utf8').split(/\r?\n/).map((l) => /^([A-Z_]+)=(.*)$/.exec(l)).filter(Boolean).map((m) => [m[1], m[2].trim().replace(/^["']|["']$/g, '')]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY, model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const text = 'A flat material swatch, NOT a picture of a horn: the surface of weathered dragon horn filling the whole square edge to edge, painted in the same realistic manner as the horns in the reference picture. Grey-olive bone with fine fibres running HORIZONTALLY, uneven vertical growth rings, small chips, pits and brown staining. Flat even lighting, no shading of a round form, no background, no text, seamless.';
const ref = await sharp('_data/skin/paint-head.png').resize(1200).png().toBuffer();
const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text }, { inlineData: { mimeType: 'image/png', data: ref.toString('base64') } }] }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '16:9' } } }) });
const j = await r.json(), img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
if (!img) { console.log('FAILED', JSON.stringify(j).slice(0, 300)); process.exit(1); }
fs.writeFileSync('_data/skin/paint-horn.png', await sharp(Buffer.from(img.inlineData.data, 'base64')).png().toBuffer()); console.log('horn ok');
