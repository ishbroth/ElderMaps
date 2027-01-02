// The enemies' walking toward the player and attacking: two short clips from each painted still (video model), cut into strips by build-enemy-anim.mjs.
//   node _tools/gen-enemy-anim.mjs [id ...]   -> _data/enemy-anim/<id>-walk.mp4, <id>-attack.mp4 (a clip already there is kept)
import fs from 'node:fs';
import sharp from 'sharp';
const env = Object.fromEntries(fs.readFileSync('.env.local', 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/"/g, '')]));
const TOKEN = process.env.REPLICATE_API_TOKEN || env.REPLICATE_API_TOKEN, DIR = '_data/enemy-anim/', S = 720;
fs.mkdirSync(DIR, { recursive: true });
// [the walk, the attack]
const ASK = {
  skeleton: ['The skeleton warrior marches', 'raises its sword high and chops it down toward the viewer'],
  wight: ['The armoured undead warrior strides', 'makes one short chop with the same small axe, held in the same hand, the axe head always visible'],
  bandit: ['The bandit swordsman stalks', 'makes one short chopping cut with the same single straight sword, held in the same hand'],
  banditmaned: ['The lion-maned raider prowls', 'lunges and slashes with the curved blades toward the viewer'],
  banditscale: ['The lizard warrior walks', 'draws the spear back and thrusts it straight at the viewer'],
  brassspider: ['The mechanical brass spider scuttles on all its legs', 'dips low and then hops forward, raising its two front legs and stabbing them toward the viewer'],
  brasssphere: ['The brass mechanical ball rolls, spinning over and over,', 'stays one closed brass ball, spins hard and lunges forward toward the viewer, then rolls back'],
  marshcrab: ['The giant crab scuttles on all its legs', 'raises both claws and snaps them toward the viewer'],
  rathide: ['The giant rat scampers on all four legs', 'rears up and snaps its teeth and claws at the viewer'],
  troll: ['The huge white troll lumbers', 'heaves the club overhead and smashes it down toward the viewer'],
  sabretiger: ['The sabre-toothed tiger pads on all four legs', 'crouches, roars and pounces with claws out toward the viewer'],
  mammoth: ['The woolly mammoth plods on its four huge legs', 'swings its head and tusks up and drives them toward the viewer, trunk raised'],
  giant: ['The giant trudges', 'heaves the great log overhead and smashes it down toward the viewer'],
  vampire: ['The vampire glides in slow deliberate steps', 'raises both clawed hands and hurls crimson blood magic at the viewer'],
  sorcerer: ['The hooded sorcerer walks, staff in hand,', 'thrusts the staff forward and casts a burst of blue magic at the viewer'],
  dremora: ['The horned black-armoured demon warrior strides', 'makes one short heavy chop with the same jagged greatsword, both hands on the grip, the whole blade always visible'],
  frostspider: ['The giant pale spider scuttles on all its eight legs', 'rears up, raising its two front legs, and lunges with its fangs toward the viewer'],
  gjenganger: ['The black armoured undead champion strides', 'makes one short chop with the same great axe, both hands on the haft, the axe head always visible'],
  colossus: ['The huge brass automaton stomps', 'raises the hammer fist and smashes it down toward the viewer'],
  vampirelord: ['The winged vampire lord stalks, wings stirring,', 'spreads the wings wide and hurls crimson magic at the viewer with both hands'],
  stormgolem: ['The stone storm golem stomps, lightning crackling,', 'raises both fists and blasts lightning at the viewer'],
};
const MAGENTA = new Set(['banditscale', 'brassspider', 'brasssphere', 'marshcrab']);   // (green or verdigris creatures: keyed out of magenta instead)
const wait = (ms) => new Promise((z) => setTimeout(z, ms));
async function call(url, init) {
  for (let i = 0; ; i++) {
    const res = await fetch(url, { ...init, headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(120_000) });
    const json = await res.json();
    if (res.status !== 429 || i > 40) return json;
    await wait(1000 * (json.retry_after ?? 10) + 1000);
  }
}
// (said to every attack: the first films changed weapons, grew parts and added effects)
const HOLD = 'The creature keeps exactly the same body, head, face and limbs, and the same weapon held the same way, from the first moment to the last: nothing new appears, nothing disappears, nothing changes shape. No magic, smoke, sparks, debris, splashes or projectiles.';
async function clip(id, kind) {
  const out = `${DIR}${id}-${kind}.mp4`; if (fs.existsSync(out)) return;
  const bg = MAGENTA.has(id) ? '#ff00ff' : '#00b140';
  // (room round the figure for a raised weapon or a lunge)
  const fig = await sharp(`public/combat/enemies/${id}-0.webp`).resize({ width: 520, height: 480, fit: 'inside' }).png().toBuffer(), m = await sharp(fig).metadata();
  const still = await sharp({ create: { width: S, height: S, channels: 4, background: bg } }).composite([{ input: fig, left: Math.round((S - m.width) / 2), top: 640 - m.height }]).flatten().png().toBuffer();
  const [walk, attack] = ASK[id];
  const ask = kind === 'walk'
    ? `${walk} steadily straight toward the viewer, in place as if on a treadmill, staying in the centre of the frame and keeping exactly the same size: a natural, realistic, weighty gait.`
    : `Standing where it is, facing the viewer, the creature ${attack}: one fast, powerful, realistic attack, then it returns to its starting stance. ${HOLD}`;
  const input = { image: 'data:image/png;base64,' + still.toString('base64'), resolution: '720p', num_frames: 81, frames_per_second: 16, prompt: `${ask} The camera is completely static, no zoom, no pan, no cuts. The plain flat ${MAGENTA.has(id) ? 'magenta' : 'green'} background does not change. Nothing else appears. The same painted realistic style, shapes and colours throughout.` };
  let r = await call('https://api.replicate.com/v1/models/wan-video/wan-2.2-i2v-fast/predictions', { method: 'POST', body: JSON.stringify({ input }) });
  if (!r.urls) { console.log(id, kind, JSON.stringify(r).slice(0, 200)); return; }
  for (let i = 0; i < 300 && !['succeeded', 'failed', 'canceled'].includes(r.status); i++) { await wait(4000); r = await call(r.urls.get); }
  if (r.status !== 'succeeded') { console.log(id, kind, r.status, r.error); return; }
  fs.writeFileSync(out, Buffer.from(await (await fetch([].concat(r.output)[0])).arrayBuffer()));
  console.log(id, kind, 'made');
}
const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(ASK);
const jobs = ids.flatMap((id) => [[id, 'walk'], [id, 'attack']]);
await Promise.all([0, 1, 2].map(async () => { for (let j; (j = jobs.shift());) await clip(...j).catch((e) => console.log(j[0], j[1], 'error', e.message)); }));
console.log('CLIPS FINISHED');
