// Extra rider art: the riderless horse (4 gallop steps), the rider and the walker WITHOUT a cape (every leg / foot moving). node _tools/gen-rider-extra.cjs [horse|rider|walker]
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY, model = 'gemini-3-pro-image';
const out = path.join(ROOT, '_data', 'rider', 'extra'); fs.mkdirSync(out, { recursive: true });
const MAG = ' Flat solid pure magenta (#FF00FF) background, no ground, no shadow, no text. Same painted style, same scale, same position in the picture and same direction (facing the TOP) as the reference picture.';
const HORSE = ['front legs reaching far forward, back legs pushed far behind', 'all four legs gathered under the body', 'front legs stretched back under the chest, back legs reaching forward', 'legs gathered again, body slightly raised, mane lifted'];
const WALK = ['left boot stepped far forward and right boot behind, right arm forward', 'feet together under him mid-stride, arms at his sides', 'right boot stepped far forward and left boot behind, left arm forward', 'feet together mid-stride, arms at his sides'];
const jobs = {
  horse: (i) => ({ ref: `rider/rider-${i}.png`, name: `horse-${i}`, text: `The reference is a knight on a horse seen from straight above. Paint ONLY THE HORSE, with NO RIDER at all: the same chestnut warhorse, the same saddle and tack with the reins loose, the saddle empty, the same gallop step (${HORSE[i]}). All FOUR legs, including the front right one, must be clearly visible, separate and in motion, each hoof distinct.` + MAG }),
  rider: (i) => ({ ref: `rider/rider-${i}.png`, name: `rider-nc-${i}`, text: `Paint the SAME knight on the SAME horse from the reference, but WITHOUT ANY CAPE OR CLOAK: the armoured back and the horse's rump are fully visible. Same gallop step (${HORSE[i]}); all FOUR legs, including the front right one, clearly visible, separate and in motion, each hoof distinct.` + MAG }),
  walker: (i) => ({ ref: `walker/walker-${i}.png`, name: `walker-nc-${i}`, text: `Paint the SAME knight on foot from the reference, but WITHOUT ANY CAPE OR CLOAK: his armoured back, backplate and the sword at his hip are fully visible. Relaxed unhurried walk: ${WALK[i]}. BOTH boots clearly visible and distinct, the left boot as well as the right.` + MAG }),
};
(async () => {
  const which = process.argv[2] ? [process.argv[2]] : Object.keys(jobs);
  for (const k of which) for (let i = 0; i < 4; i++) {
    const j = jobs[k](i), file = path.join(out, j.name + '.png');
    if (fs.existsSync(file) && !process.env.REDO) continue;
    const ref = fs.readFileSync(path.join(ROOT, '_data', j.ref)).toString('base64');
    const parts2 = []; if (k === 'walker' && process.env.ANCHOR) parts2.push({ inlineData: { mimeType: 'image/png', data: fs.readFileSync(path.join(out, 'walker-nc-1.png')).toString('base64') } });
    for (let a = 0; a < 3; a++) {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: j.text + (parts2.length ? ' The SECOND reference is the same cape-less walker in the exact camera view, size and scale wanted: match its top-down view and its size exactly (the figure no larger than in it), with no hair plume sticking out.' : '') }, { inlineData: { mimeType: 'image/png', data: ref } }, ...parts2] }], generationConfig: { responseModalities: ['IMAGE'] } }) });
      const js = await r.json(), img = js.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
      if (img) { fs.writeFileSync(file, Buffer.from(img.inlineData.data, 'base64')); console.log('wrote', j.name); break; }
      console.log(j.name, 'no image', JSON.stringify(js).slice(0, 160));
    }
  }
})();
