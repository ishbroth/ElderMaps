// Moving clips of the wards, made by the video model from their own stills:
//   walk  (from standing)      sit / lie / raise (standing → the sit, lie or work still)      busy (work → work, so it loops)
// node _tools/gen-actions.mjs <act,act|all> <race-sex ...|all>      (a clip already made is left alone; delete it to redo it)
import fs from 'node:fs';
import sharp from 'sharp';

const env = Object.fromEntries(fs.readFileSync('.env.local', 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const TOKEN = process.env.REPLICATE_API_TOKEN || env.REPLICATE_API_TOKEN;
const RACES = ['aurelian', 'emberkin', 'frostkin', 'gilded', 'greenkin', 'highmarcher', 'maned', 'scalekin', 'sunblade', 'tuskborn'];
const ALL = RACES.flatMap((r) => [r + '-m', r + '-f']), ACTS = ['walk', 'sit', 'lie', 'raise', 'busy'];
const OUT = '_data/walker/clips';
const S = 720, GROUND = 660;

/** A still on the green screen, at the one scale all of a ward's stills share (standing height 600), feet on the ground line. */
async function screen(who, pose) {
  const stand = await sharp(`public/wards/${who}-stand.webp`).metadata(), k = 600 / stand.height;
  const src = sharp(`public/wards/${who}-${pose}.webp`), meta = await src.metadata();
  let w = Math.round(meta.width * k), h = Math.round(meta.height * k);
  const fit = Math.min(1, (S - 20) / w, (GROUND - 10) / h);
  w = Math.round(w * fit); h = Math.round(h * fit);
  const fig = await src.resize(w, h).png().toBuffer();
  const png = await sharp({ create: { width: S, height: S, channels: 4, background: '#00b140' } }).composite([{ input: fig, left: Math.round((S - w) / 2), top: GROUND - h }]).flatten().png().toBuffer();
  return 'data:image/png;base64,' + png.toString('base64');
}

const KEEP = 'The camera is completely static, no zoom, no pan, no cuts. The plain flat green background does not change. Only the one person, no furniture, no objects appear. Same face, hair, clothes and painted realistic style throughout.';
function ask(who, act) {
  const [n, S_, p] = who.endsWith('-f') ? ['woman', 'She', 'her'] : ['man', 'He', 'his'];
  if (act === 'walk') return { from: 'stand', prompt: `The ${n} turns slightly to ${p} left of the screen's right side and walks steadily toward the right, in place as if on a treadmill, staying in the centre of the frame. A natural relaxed human walk: ${p} two legs step forward alternately, knees bending, heel to toe, arms swinging opposite to the legs, clothes moving. Three-quarter side view. ${KEEP}` };
  if (act === 'sit') return { from: 'stand', to: 'sit', prompt: `The ${n} sits down smoothly and naturally onto an unseen seat: ${p} knees bend, hips lower and move back, ${p} hands come to rest on ${p} thighs, and ${S_.toLowerCase()} settles. One continuous unhurried motion. ${KEEP}` };
  if (act === 'lie') return { from: 'stand', to: 'lie', prompt: `The ${n} lies down smoothly and naturally on ${p} back on an unseen bed: ${S_.toLowerCase()} bends ${p} knees, sits, leans back and stretches out, then rests. One continuous unhurried motion. ${KEEP}` };
  if (act === 'raise') return { from: 'stand', to: 'work', prompt: `The ${n} smoothly lifts ${p} hands in front of ${p} waist and looks down at them, ready to work, leaning very slightly forward. ${p[0].toUpperCase() + p.slice(1)} feet stay planted. One continuous unhurried motion. ${KEEP}` };
  return { from: 'work', to: 'work', prompt: `The ${n} is busy working with ${p} hands in front of ${p} waist, as if washing, sorting and handling small things: the hands and forearms move continuously and naturally, the fingers work, the head follows, the shoulders shift. ${p[0].toUpperCase() + p.slice(1)} feet stay planted. Smooth, calm, continuous motion. ${KEEP}` };
}

const wait = (ms) => new Promise((z) => setTimeout(z, ms));
async function call(url, init) {
  for (let i = 0; ; i++) {
    const res = await fetch(url, { ...init, headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(90_000) });
    const json = await res.json();
    if (res.status !== 429 || i > 30) return json;
    await wait(1000 * (json.retry_after ?? 10) + 1000);
  }
}

async function make(who, act) {
  const file = `${OUT}/${who}-${act}.mp4`;
  if (fs.existsSync(file)) return true;
  if (act === 'walk' && fs.existsSync(`_data/walker/vid-${who}.mp4`)) { fs.copyFileSync(`_data/walker/vid-${who}.mp4`, file); return true; }
  const a = ask(who, act);
  const input = { image: await screen(who, a.from), resolution: '720p', num_frames: 81, frames_per_second: 16, prompt: a.prompt };
  if (a.to) input.last_image = await screen(who, a.to);
  let r = await call('https://api.replicate.com/v1/models/wan-video/wan-2.2-i2v-fast/predictions', { method: 'POST', body: JSON.stringify({ input }) });
  if (!r.urls) { console.log(who, act, JSON.stringify(r).slice(0, 300)); return false; }
  for (let i = 0; i < 200 && !['succeeded', 'failed', 'canceled'].includes(r.status); i++) { await wait(4000); r = await call(r.urls.get); }
  if (r.status !== 'succeeded') { console.log(who, act, r.status, r.error); return false; }
  fs.writeFileSync(file, Buffer.from(await (await fetch([].concat(r.output)[0])).arrayBuffer()));
  console.log(who, act, 'made');
  return true;
}

const [acts, ...names] = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
const queue = (names[0] === 'all' ? ALL : names).flatMap((who) => (acts === 'all' ? ACTS : acts.split(',')).map((act) => [who, act]));
let failed = 0;
await Promise.all(Array.from({ length: 6 }, async () => {
  while (queue.length) { const [who, act] = queue.shift(); if (!(await make(who, act).catch((e) => { console.log(who, act, e.message); return false; }))) failed++; }
}));
console.log('done, failed', failed);
