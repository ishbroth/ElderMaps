// Repaints a traveller's rider and walker with changes, from the pictures the game has now: one sheet of FOUR figures (astride; walking left foot forward; passing; right foot forward),
// cut into _data/rider4/rider-<set>-0.png and walker-<set>-0..2.png. Then: RIDER_IN=rider4 node _tools/process-rider-v2.mjs <set> ...
//   node _tools/gen-rider-restyle.mjs <race-sex> ...      (about 13 cents each)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.join(ROOT, '_data', 'rider4'); fs.mkdirSync(OUT, { recursive: true });
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
const CHANGE = {
  'scalekin': 'Make the HEAD unmistakably a LIZARD seen from above: a LONG tapering reptile SNOUT sticking well out in front of the skull (toward the top of the picture), with two nostrils at its tip, eye ridges bulging at the sides, and long curved HORNS sweeping back from the brow, with spines down the neck. The snout must change the outline of the head clearly even when very small. The head FACES STRAIGHT AHEAD, the same way the body faces, on ALL FOUR figures (never turned to the side, never seen in profile): the long snout points straight to the TOP of the picture, projecting beyond the crown between the horns. All four figures wear EXACTLY the same clothes as each other (the same wrap over the same shoulder, the same satchel and strap), with clear empty space above each head. Keep the green scales, the tail, the clothes and the build.',
  'gilded': 'Dress this tall golden-skinned high elf in LONG FLOWING ROBES (no armour at all): rich ivory and deep gold robes with wide sleeves, an embroidered collar and a long embroidered panel down the back, the robe tails falling over the saddle and the legs. Keep the golden skin, pointed ears and hair.',
  'greenkin': 'This wood elf wears a leaf-green HOOD pulled up over the head (hiding the hair, the tips of the pointed ears just showing), and wears a BOW and a QUIVER of fletched arrows strapped diagonally across the BACK, clearly visible and large enough to read at a small size; layered leather and leaf-green forest clothes. Keep skin, pointed ears and hair.',
  'emberkin': 'Make the SKIN MUCH DARKER than in the reference: a very dark charcoal slate-blue (dark elf), obviously dark against the white hair, on the neck, ears and both hands. Keep the white hair, pointed ears and the clothes.',
  'tuskborn': 'This orc wears BONE and TUSK ornaments, clearly visible and large enough to read at a small size: a pair of large curved ivory tusks fixed on one shoulder guard of studded hide, bone pins and small bones tied in the hair. Keep the grey-green skin and the broad powerful build.',
  'maned': 'This cat-person has a long striped CAT TAIL, coloured like the fur of the head, coming out from under the tunic at the base of the spine: clearly visible, curving behind, both when riding and when walking. Keep everything else.',
};
for (const set of process.argv.slice(2)) {
  const [race] = set.split('-');
  if (!CHANGE[race]) { console.log('nothing to change for', race); continue; }
  const pics = ['rider2-' + set + '-0', 'walker2-' + set + '-0', 'walker2-' + set + '-1'];
  const cells = await Promise.all(pics.map(async (n, i) => ({ input: await sharp(path.join(ROOT, 'public', 'rider', n + '.webp')).resize(440, 700, { fit: 'contain', background: '#ff00ff' }).flatten({ background: '#ff00ff' }).png().toBuffer(), left: i * 460 + 10, top: 20 })));
  const ref = (await sharp({ create: { width: 1380, height: 740, channels: 3, background: '#ff00ff' } }).composite(cells).png().toBuffer()).toString('base64');
  const text = `The reference picture shows one person of a game three times, seen from STRAIGHT ABOVE: first riding astride (the horse not drawn), then walking, then walking with the feet together. Paint the SAME person again as a sprite sheet of FOUR figures side by side in four equal columns with clear gaps between them, on a perfectly flat solid magenta (#ff00ff) background with nothing else and no shadow on the background: (1) riding astride, exactly the pose of the first figure; (2) walking, LEFT foot forward; (3) walking, feet together passing; (4) walking, RIGHT foot forward. Every figure is seen from straight above and from behind, head to the top of the picture, in the same realistic painted style (not cartoonish), the same size and the same proportions as the reference. THE CHANGE, the same on all four figures: ${CHANGE[race]}`;
  // (REF=<picture>: a second reference showing how the head should look)
  const extra = process.env.REF ? [{ text: "The second picture shows exactly how the lizard head must look from above and behind, snout toward the top. Give all four figures a head like it (keep the person of the first picture otherwise)." }, { inlineData: { mimeType: "image/png", data: (await sharp(process.env.REF).resize(500, 700, { fit: "inside" }).flatten({ background: "#ff00ff" }).png().toBuffer()).toString("base64") } }] : [];
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3-pro-image:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text }, { inlineData: { mimeType: 'image/png', data: ref } }, ...extra] }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '16:9', imageSize: '2K' } } }) });
  const j = await r.json(), img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
  if (!img) { console.log(set, 'no image', JSON.stringify(j).slice(0, 200)); continue; }
  const buf = Buffer.from(img.inlineData.data, 'base64'), m = await sharp(buf).metadata(), w = Math.floor(m.width / 4);
  fs.writeFileSync(path.join(OUT, `sheet-${set}.png`), buf);
  const names = [`rider-${set}-0`, `walker-${set}-0`, `walker-${set}-1`, `walker-${set}-2`];
  for (const [i, name] of names.entries()) await sharp(buf).extract({ left: i * w, top: 0, width: w, height: m.height }).png().toFile(path.join(OUT, name + '.png'));
  console.log('wrote', set, m.width + 'x' + m.height);
}
