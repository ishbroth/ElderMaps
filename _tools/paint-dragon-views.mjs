// The painter (Gemini image model; key GEMINI_API_KEY in .env.local) paints over the straight-on clay views of the dragon (_data/skin/clay-<view>-0.png). The side view is painted first and
// the others are given it, so they agree. Raw paintings: _data/skin/paint-<view>.png. Usage: node _tools/paint-dragon-views.mjs [views...]
import fs from 'node:fs';
import sharp from 'sharp';
const env = Object.fromEntries(fs.readFileSync('.env.local', 'utf8').split(/\r?\n/).map((l) => /^([A-Z_]+)=(.*)$/.exec(l)).filter(Boolean).map((m) => [m[1], m[2].trim().replace(/^["']|["']$/g, '')]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY, model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const RULES = ' Keep every outline EXACTLY where it is: same position, same size, same proportions, same framing; do not move, zoom, crop, add or remove any limb, horn or spike, and keep the plain flat grey background untouched. Flat even lighting with no light direction, no cast shadows, no highlights of the sky: only the darkness in creases and under scale edges. Dark weathered iron-brown, muted and low in colour, a little rust and ash worn in here and there; big calm forms, not busy. Highly detailed realistic creature painting, not cartoon. No text.';
const STYLE = ' The LAST image shows the look to match (materials, scale shapes, colour); take only the look from it, never its pose or outline.';
const WHAT = {
  side: 'Image 1 is a plain clay model of a dragon body seen exactly from the side, head to the right, its wings left out on purpose. Paint this model: heavy armoured plates on the brow and snout, a small deep-set dim amber eye under a heavy brow, small pebbled scales on the face, large overlapping scales down the neck and flank, broad belly plates along the underside, dark rough hide on the legs, scaled tail.',
  head: 'Image 1 is a plain clay model of a dragon head and upper neck seen exactly from the side. Paint this model: cracked heavy armour plates over brow and snout, one small deep-set dim amber eye under a heavy brow, a firm dark lip line along the mouth with small teeth edges, fine pebbled scales on cheek and jaw, the spikes as weathered horn, ragged leathery skin where the spikes root, larger overlapping scales down the neck.',
  top: 'Image 1 is a plain clay model of the same dragon seen exactly from straight above, head to the right, wings left out on purpose. Paint this model: a ridge of dark armoured plates down the middle of the back from head to tail, overlapping scales falling away to both sides, symmetrical.',
  belly: 'Image 1 is a plain clay model of the same dragon seen exactly from underneath, head to the right, wings left out on purpose. Paint this model: broad overlapping ventral plates running across the throat, chest, belly and tail, somewhat paler and warmer than the back, rough scales on the legs and feet, symmetrical.',
  wing: 'Image 1 is a plain clay model of one wing of a dragon, seen flat on; the shoulder is at the upper left. Paint it: smooth thin dark leather membrane with fine veins and wrinkles, and raised scaled finger bones running from the leading edge (the upper right side) down to each point of the scalloped lower edge. No holes, no scales on the bare membrane.',
};
const part = (buf) => ({ inlineData: { mimeType: 'image/png', data: buf.toString('base64') } });
fs.writeFileSync('_data/skin/style.png', await sharp('_data/look/over-head.png').extract({ left: 1005, top: 0, width: 1005, height: 800 }).png().toBuffer());
for (const v of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(WHAT)) {
  const refs = [part(fs.readFileSync(`_data/skin/clay-${v}-0.png`))];
  if (v !== 'side' && fs.existsSync('_data/skin/paint-side.png')) refs.push(part(await sharp('_data/skin/paint-side.png').resize(1400).png().toBuffer()));
  refs.push(part(fs.readFileSync('_data/skin/style.png')));
  const extra = v !== 'side' ? ' Image 2 is the same dragon already painted from the side: use exactly its colours and kind of scales.' : '';
  const ratio = v === 'wing' ? '1:1' : v === 'head' ? '4:3' : '16:9';
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: WHAT[v] + RULES + extra + STYLE }, ...refs] }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: ratio, imageSize: '2K' } } }) });
  const j = await r.json(), img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
  if (!img) { console.log(v, 'FAILED', JSON.stringify(j).slice(0, 300)); continue; }
  fs.writeFileSync(`_data/skin/paint-${v}.png`, await sharp(Buffer.from(img.inlineData.data, 'base64')).png().toBuffer()); console.log(v, 'ok');
}
