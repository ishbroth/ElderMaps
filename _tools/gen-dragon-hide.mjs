// Paints the photo-real hide textures of the dragon (Gemini image model; the key is GEMINI_API_KEY in .env.local). Raw pictures go to _data/hide/<name>.png;
// _tools/build-dragon-hide.mjs turns them into the tiling maps in public/combat/dragon3d/. Usage: node _tools/gen-dragon-hide.mjs [names...]
import fs from 'node:fs';
const env = Object.fromEntries(fs.readFileSync('.env.local', 'utf8').split(/\r?\n/).map((l) => /^([A-Z_]+)=(.*)$/.exec(l)).filter(Boolean).map((m) => [m[1], m[2].trim().replace(/^["']|["']$/g, '')]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY, model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const MOUTH = ' Photorealistic extreme close-up texture photograph, flat and straight on, the material filling the whole square frame edge to edge, soft even lighting, sharp, natural colour, no background, no text, seamless repeating texture.';
const COMMON = ' Photorealistic extreme close-up texture photograph, shot perfectly straight on (flat, orthographic, no perspective), the surface filling the whole square frame edge to edge. Soft even lighting from the top of the frame, no light gradient, no vignette, no colour cast: neutral charcoal grey to near black, medium exposure with clearly readable detail. Tack sharp everywhere. No eyes, no body parts, no background, no text. It must work as a repeating texture: the same size of detail everywhere.';
const WHAT = {
  back: 'The hide on the back of an enormous real reptile like a dragon: overlapping, thick, pointed, keeled scales in staggered rows, all pointing toward the bottom of the frame, about 7 scales across the width. Each scale has a raised central ridge, fine growth lines, pits, scratches and chipped edges; deep dark creases between them with tiny granular skin.',
  flank: 'The side of an enormous real lizard: crisp, hard, clearly separate OVERLAPPING scales in neat diagonal staggered rows like roof tiles, each scale a rounded diamond with its point toward the bottom of the frame and a sharp central keel, each lapping over the ones below with a distinct dark shadow under its edge, about 9 scales across the width, all about the same size.',
  face: 'The skin of the face of a large real monitor lizard or crocodile: many small, irregular, polygonal, pebbled scales of slightly varying size fitted tightly together, about 14 across the width, each with a domed rough surface and pores, fine dark grooves between.',
  belly: 'The belly of an enormous real crocodile-like dragon: broad horizontal overlapping ventral plates (scutes) running the full width, 5 plates from top to bottom, each lapping over the one below it, with fine wrinkles, pits, scuffs and small cracks, a dark crease under each lower edge.',
  flesh: 'A material swatch for a fantasy video game: dusky rose-pink moist leather with soft raised ridges running side to side and tiny rounded bumps, gently glossy.',
  tongue: 'A material swatch for a fantasy video game: deep raspberry-red soft leather densely covered in tiny rounded pimples like a fine pebble grain, gently glossy.',
  tooth: 'The surface of an old predator tooth, very close: yellowed ivory enamel with fine lengthwise cracks, brown staining in streaks and tiny pits.',
  web: 'The stretched wing membrane of a giant bat-like reptile: thin leathery skin with a fine network of wrinkles, creases, tiny pores and faint branching veins, matte, no scales, no holes, mid grey-brown.',
};
for (const name of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(WHAT)) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: WHAT[name] + (['flesh', 'tongue', 'tooth'].includes(name) ? MOUTH : COMMON) }] }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '1:1' } } }) });
  const j = await r.json(), img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
  if (!img) { console.log(name, 'FAILED', JSON.stringify(j).slice(0, 300)); continue; }
  fs.writeFileSync(`_data/hide/${name}.png`, Buffer.from(img.inlineData.data, 'base64')); console.log(name, 'ok');
}
